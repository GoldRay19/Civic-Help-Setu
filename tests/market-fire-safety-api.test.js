import { describe, expect, it } from 'vitest';
import { createMarketFireSafetyHandler } from '../api/_lib/handlers/market-fire-safety.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';
import { createApiDispatcher } from '../api/[...path].js';

function createMockDb() {
  const collections = new Map();
  const ensureCol = (name) => {
    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };

  const makeDocRef = (colName, id) => ({
    id,
    parentCol: colName,
    get: async () => {
      const col = ensureCol(colName);
      return col.has(id)
        ? { id, exists: true, data: () => col.get(id) }
        : { id, exists: false, data: () => undefined };
    },
    set: async (data, opts) => {
      const col = ensureCol(colName);
      const prev = opts?.merge && col.has(id) ? col.get(id) : {};
      col.set(id, { ...prev, ...data });
    },
  });

  const makeColRef = (colName) => ({
    doc: (id) => makeDocRef(colName, id),
    limit: () => ({
      get: async () => {
        const col = ensureCol(colName);
        return {
          docs: [...col.entries()].map(([id, data]) => ({ id, exists: true, data: () => data })),
        };
      },
    }),
    where: (field, _op, val) => ({
      limit: () => ({
        get: async () => {
          const col = ensureCol(colName);
          return {
            docs: [...col.entries()]
              .filter(([, data]) => data?.[field] === val)
              .map(([id, data]) => ({ id, exists: true, data: () => data })),
          };
        },
      }),
    }),
    orderBy: () => ({
      limit: () => ({
        get: async () => {
          const col = ensureCol(colName);
          return {
            docs: [...col.entries()]
              .map(([id, data]) => ({ id, exists: true, data: () => data }))
              .reverse(),
          };
        },
      }),
    }),
  });

  return {
    collection: (name) => makeColRef(name),
    getAll: async (...refs) => Promise.all(refs.map((r) => r.get())),
    runTransaction: async (fn) => {
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data, opts) => {
          const col = ensureCol(ref.parentCol || 'marketFireSafetyReviews');
          col.set(ref.id, opts?.merge && col.has(ref.id) ? { ...col.get(ref.id), ...data } : data);
        },
      };
      return fn(tx);
    },
  };
}

function invokeHandler(
  handler,
  { method = 'GET', url = '/api/market-fire-safety/catalog', body, headers = {} } = {}
) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(data) {
        resolve({ status: this.statusCode, data, headers: this.headers });
        return this;
      },
    };
    handler({ method, url, body, headers }, res);
  });
}

describe('/api/market-fire-safety endpoints (#4335)', () => {
  it('serves bundled catalog & non-PII aggregates gracefully when Firestore is unavailable', async () => {
    const handler = createMarketFireSafetyHandler({ getStore: async () => null });
    const res = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/market-fire-safety/catalog',
    });
    expect(res.status).toBe(200);
    expect(res.data.liveReviewStatus).toBe('unavailable');
    expect(res.data.aggregates.containsPersonalIdentifiers).toBe(false);
    expect(res.data.items.length).toBeGreaterThanOrEqual(15);
  });

  it('rejects PII in public corrections/appeals, issues receipt, and enforces rate limiting', async () => {
    const db = createMockDb();
    const rateLimiter = createRateLimiter({ limit: 3, windowMs: 60_000 });
    const handler = createMarketFireSafetyHandler({
      getStore: async () => db,
      rateLimiter,
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    const piiRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'MFS-DL-DFSP-005',
        reason: 'broken_official_link',
        note: 'Contact trader at 9876543210 for gate access details',
      },
      headers: { 'x-real-ip': '203.0.113.44' },
    });
    expect(piiRes.status).toBe(400);

    const appealRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/corrections',
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        reason: 'wrong_authority_mapping',
        note: 'Market shed sits inside wholesale mandi yard rather than MCD retail zone.',
      },
      headers: { 'x-real-ip': '203.0.113.44' },
    });
    expect(appealRes.status).toBe(201);
    expect(appealRes.data.receiptCode).toMatch(/^MFS-COR-[A-F0-9]{4}-[A-F0-9]{4}$/);

    const corrRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'MFS-DL-DFSP-005',
        reason: 'outdated_inspection_rule',
        note: 'Updated DFS inspection circular URL published.',
      },
      headers: { 'x-real-ip': '203.0.113.44' },
    });
    expect(corrRes.status).toBe(201);

    const limitedRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'MFS-DL-DFSP-005',
        reason: 'outdated_inspection_rule',
        note: 'Third rapid submission should trigger rate limiting.',
      },
      headers: { 'x-real-ip': '203.0.113.44' },
    });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers['Retry-After']).toBeTruthy();
  });

  it('enforces server-side Clerk RBAC, jurisdiction scoping, optimistic concurrency, and audit logs', async () => {
    const db = createMockDb();
    const handler = createMarketFireSafetyHandler({
      getStore: async () => db,
      verifyActor: async (req) => {
        const token = req.headers?.authorization;
        if (!token) return { ok: false, status: 401, error: 'Missing bearer token' };
        if (token === 'Bearer citizen-spoof') {
          return {
            ok: true,
            actorId: 'usr-cit',
            role: 'citizen',
            email: 'admin@civic.local',
            jurisdiction: '*',
          };
        }
        if (token === 'Bearer mh-admin') {
          return { ok: true, actorId: 'usr-mh', role: 'admin', jurisdiction: 'MH' };
        }
        if (token === 'Bearer root-admin') {
          return { ok: true, actorId: 'usr-root', role: 'admin', jurisdiction: '*' };
        }
        return { ok: false, status: 401 };
      },
      now: () => new Date('2026-12-28T11:30:00Z'),
    });

    expect(
      (await invokeHandler(handler, { method: 'GET', url: '/api/market-fire-safety/reviews' })).status
    ).toBe(401);
    expect(
      (
        await invokeHandler(handler, {
          method: 'GET',
          url: '/api/market-fire-safety/reviews',
          headers: { authorization: 'Bearer citizen-spoof' },
        })
      ).status
    ).toBe(403);

    const crossState = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/review',
      headers: { authorization: 'Bearer mh-admin' },
      body: {
        recordId: 'MFS-DL-DFSP-005',
        action: 'approve',
        reason: 'Cross-state review attempt must be denied.',
        expectedRevision: 0,
      },
    });
    expect(crossState.status).toBe(403);

    const updated = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/review',
      headers: { authorization: 'Bearer root-admin' },
      body: {
        recordId: 'MFS-IN-STAL-017',
        action: 'approve',
        reason: 'Re-verified National Portal link.',
        expectedRevision: 0,
        correctedLastVerifiedDate: '2026-12-28',
      },
    });
    expect(updated.status).toBe(200);
    expect(updated.data.review.revision).toBe(1);

    const conflict = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/market-fire-safety/review',
      headers: { authorization: 'Bearer root-admin' },
      body: {
        recordId: 'MFS-IN-STAL-017',
        action: 'flag_stale',
        reason: 'Stale revision check.',
        expectedRevision: 0,
      },
    });
    expect(conflict.status).toBe(409);

    const audit = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/market-fire-safety/audit',
      headers: { authorization: 'Bearer root-admin' },
    });
    expect(audit.status).toBe(200);
    expect(audit.data.entries.length).toBeGreaterThanOrEqual(1);
    expect(audit.data.entries[0].recordId).toBe('MFS-IN-STAL-017');
  });

  it('delegates sub-routes cleanly via createApiDispatcher()', async () => {
    const dispatcher = createApiDispatcher();
    const res = await new Promise((resolve) => {
      const mockRes = {
        statusCode: 200,
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
        getHeader(k) {
          return this.headers[k];
        },
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(data) {
          resolve({ status: this.statusCode, data });
          return this;
        },
        end() {
          resolve({ status: this.statusCode, data: null });
        },
      };
      dispatcher(
        {
          method: 'GET',
          url: '/api/market-fire-safety/catalog',
          query: { path: ['market-fire-safety', 'catalog'] },
          headers: {},
        },
        mockRes
      );
    });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data?.items)).toBe(true);
    expect(res.data.items.length).toBeGreaterThanOrEqual(15);
  });
});
