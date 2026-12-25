import { describe, expect, it } from 'vitest';
import { createPdsEposCaseBuilderHandler } from '../api/_lib/handlers/pds-epos-case-builder.js';
import { createRateLimiter, createSingleFlight } from '../api/_lib/abuseGuard.js';

function createMockDb() {
  const collections = new Map();
  const ensureCol = (name) => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };
  const makeDocRef = (colName, id) => ({
    id,
    get: async () => {
      const col = ensureCol(colName);
      return { exists: col.has(id), id, data: () => col.get(id) };
    },
    set: async (data, opts) => {
      const col = ensureCol(colName);
      if (opts?.merge && col.has(id)) {
        col.set(id, { ...col.get(id), ...data });
      } else {
        col.set(id, { ...data });
      }
    },
  });
  return {
    collection: (name) => ({
      doc: (id) => makeDocRef(name, id),
      limit: () => ({
        get: async () => ({
          docs: Array.from(ensureCol(name).entries()).map(([id, data]) => ({ id, data: () => data })),
        }),
      }),
      where: (field, op, val) => ({
        limit: () => ({
          get: async () => ({
            docs: Array.from(ensureCol(name).entries())
              .filter(([, data]) => (op === '==' ? data[field] === val : true))
              .map(([id, data]) => ({ id, data: () => data })),
          }),
        }),
      }),
      orderBy: () => ({
        limit: () => ({
          get: async () => ({
            docs: Array.from(ensureCol(name).entries()).map(([id, data]) => ({ id, data: () => data })),
          }),
        }),
      }),
    }),
    runTransaction: async (fn) => {
      const tx = {
        get: async (ref) => ref.get(),
        set: (ref, data, opts) => ref.set(data, opts),
      };
      return fn(tx);
    },
    _collections: collections,
  };
}

function invoke(handler, req) {
  return new Promise((resolve) => {
    const headers = {};
    const res = {
      statusCode: 200,
      setHeader: (k, v) => { headers[k.toLowerCase()] = v; },
      status: (code) => {
        res.statusCode = code;
        return res;
      },
      json: (body) => resolve({ status: res.statusCode, headers, body }),
    };
    Promise.resolve(handler({ headers: {}, ...req }, res));
  });
}

describe('pds-epos-case-builder API handler', () => {
  it('returns public catalog with no-store header and live review status', async () => {
    const db = createMockDb();
    const handler = createPdsEposCaseBuilderHandler({
      getStore: async () => db,
      now: () => new Date('2026-12-25T10:00:00Z'),
    });
    const res = await invoke(handler, { method: 'GET', url: '/api/pds-epos-case-builder' });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.liveReviewStatus).toBe('connected');
    expect(res.body.count).toBeGreaterThanOrEqual(15);
  });

  it('validates, rate-limits, and rejects PII on public correction submissions', async () => {
    const db = createMockDb();
    const handler = createPdsEposCaseBuilderHandler({
      getStore: async () => db,
      rateLimiter: createRateLimiter({ limit: 2, windowMs: 60000 }),
      singleFlight: createSingleFlight(),
      now: () => new Date('2026-12-25T10:00:00Z'),
    });

    const pii = await invoke(handler, {
      method: 'POST',
      url: '/api/pds-epos-case-builder/corrections',
      body: {
        recordId: 'PDS-IN-NFSA-001',
        reason: 'other_factual_error',
        note: 'Contact 9876543210 for details',
      },
    });
    expect(pii.status).toBe(400);

    const ok = await invoke(handler, {
      method: 'POST',
      url: '/api/pds-epos-case-builder/corrections',
      body: {
        recordId: 'PDS-IN-NFSA-001',
        reason: 'broken_or_redirected_url',
        note: 'Directory sub-link redirects unexpectedly.',
      },
    });
    expect(ok.status).toBe(201);
    expect(ok.body.receiptCode).toMatch(/^PDS-COR-/);

    const limited = await invoke(handler, {
      method: 'POST',
      url: '/api/pds-epos-case-builder/corrections',
      body: {
        recordId: 'PDS-IN-NFSA-001',
        reason: 'broken_or_redirected_url',
        note: 'Third call should hit limiter.',
      },
    });
    expect(limited.status).toBe(429);
  });

  it('enforces server-side RBAC ignoring admin-like email addresses', async () => {
    const db = createMockDb();
    const unauth = createPdsEposCaseBuilderHandler({
      getStore: async () => db,
      verifyActor: async () => null,
    });
    expect((await invoke(unauth, { method: 'GET', url: '/api/pds-epos-case-builder/reviews' })).status).toBe(401);

    const citizenWithAdminEmail = createPdsEposCaseBuilderHandler({
      getStore: async () => db,
      verifyActor: async () => ({ id: 'u-1', email: 'admin@civic.gov.in', role: 'citizen' }),
    });
    expect((await invoke(citizenWithAdminEmail, { method: 'GET', url: '/api/pds-epos-case-builder/reviews' })).status).toBe(403);
    expect((await invoke(citizenWithAdminEmail, { method: 'POST', url: '/api/pds-epos-case-builder/review', body: {} })).status).toBe(403);
  });

  it('enforces jurisdiction scope, optimistic concurrency (409), and writes append-only audit logs', async () => {
    const db = createMockDb();
    const scopedAdmin = createPdsEposCaseBuilderHandler({
      getStore: async () => db,
      verifyActor: async () => ({ id: 'admin-dl', role: 'admin', jurisdiction: 'Delhi' }),
      now: () => new Date('2026-12-25T10:00:00Z'),
    });

    const outOfScope = await invoke(scopedAdmin, {
      method: 'POST',
      url: '/api/pds-epos-case-builder/review',
      body: {
        recordId: 'PDS-MH-FCS-001',
        action: 'approve',
        reason: 'Outside jurisdiction test',
        expectedRevision: 0,
      },
    });
    expect(outOfScope.status).toBe(403);

    const first = await invoke(scopedAdmin, {
      method: 'POST',
      url: '/api/pds-epos-case-builder/review',
      body: {
        recordId: 'PDS-DL-FCS-001',
        action: 'approve',
        reason: 'Verified Delhi portal live status',
        expectedRevision: 0,
      },
    });
    expect(first.status).toBe(200);
    expect(first.body.review.revision).toBe(1);

    const conflict = await invoke(scopedAdmin, {
      method: 'POST',
      url: '/api/pds-epos-case-builder/review',
      body: {
        recordId: 'PDS-DL-FCS-001',
        action: 'retire',
        reason: 'Stale revision attempt',
        expectedRevision: 0,
      },
    });
    expect(conflict.status).toBe(409);

    const audit = await invoke(scopedAdmin, {
      method: 'GET',
      url: '/api/pds-epos-case-builder/audit',
    });
    expect(audit.status).toBe(200);
    expect(audit.body.entries.length).toBe(1);
    expect(audit.body.entries[0].reviewer).toBe('admin-dl');
  });
});
