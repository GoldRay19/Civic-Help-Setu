import { describe, it, expect } from 'vitest';
import { createParkingFeeDisputeHandler } from '../api/_lib/handlers/parking-fee-dispute.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';

function createMockDb() {
  const cols = new Map();
  const getCol = (name) => {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name);
  };
  const makeDocRef = (colName, id) => ({
    id,
    get: async () => ({ id, data: () => getCol(colName).get(id) }),
    set: async (data) => { getCol(colName).set(id, structuredClone(data)); },
  });
  return {
    collection: (name) => ({
      doc: (id) => makeDocRef(name, id),
      where: (field, op, val) => ({
        limit: () => ({
          get: async () => ({
            docs: [...getCol(name).entries()]
              .filter(([, data]) => (op === '==' ? data[field] === val : false))
              .map(([id, data]) => ({ id, data: () => data })),
          }),
        }),
      }),
      orderBy: (field, dir) => ({
        limit: () => ({
          get: async () => ({
            docs: [...getCol(name).entries()]
              .sort((a, b) => (dir === 'desc' ? String(b[1][field]).localeCompare(String(a[1][field])) : String(a[1][field]).localeCompare(String(b[1][field]))))
              .map(([id, data]) => ({ id, data: () => data })),
          }),
        }),
      }),
    }),
    getAll: async (...refs) => Promise.all(refs.map((r) => r.get())),
    runTransaction: async (fn) => {
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data) => ref.set(data),
      };
      return fn(tx);
    },
    _dump: (name) => [...getCol(name).values()],
  };
}

function invoke(handler, req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      body: undefined,
      setHeader(k, v) { this.headers[k] = v; },
      status(c) { this.statusCode = c; return this; },
      json(b) { this.body = b; resolve({ status: this.statusCode, headers: this.headers, body: b }); },
    };
    Promise.resolve(handler({ method: 'GET', url: '/api/parking-fee-dispute', headers: {}, ...req }, res));
  });
}

describe('api/_lib/handlers/parking-fee-dispute', () => {
  it('returns public catalog without leaking private citizen correction notes', async () => {
    const db = createMockDb();
    const handler = createParkingFeeDisputeHandler({
      getStore: async () => db,
      verifyActor: async () => ({ ok: false, status: 401 }),
      now: () => new Date('2026-12-25T10:00:00Z'),
    });

    await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/corrections',
      headers: { 'x-vercel-forwarded-for': '203.0.113.10' },
      body: {
        recordId: 'PRK-DEL-NDMC-001',
        reason: 'outdated_tariff_rate',
        details: 'Official notice shows updated rate schedule on portal.',
        officialSourceUrl: 'https://ndmc.gov.in',
      },
    });

    const pub = await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute' });
    expect(pub.status).toBe(200);
    expect(pub.body.partialData).toBe(false);
    expect(JSON.stringify(pub.body)).not.toContain('Official notice shows updated rate schedule');
  });

  it('returns partialData fallback on public GET when store is unavailable, and 503 on mutations', async () => {
    const handler = createParkingFeeDisputeHandler({
      getStore: async () => null,
      verifyActor: async () => ({ ok: true, actorId: 'adm-1', role: 'admin', jurisdiction: '*' }),
    });

    const pub = await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute' });
    expect(pub.status).toBe(200);
    expect(pub.body.partialData).toBe(true);

    const rev = await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute/reviews' });
    expect(rev.status).toBe(503);
  });

  it('rejects PII and enforces rate limits on public correction endpoint', async () => {
    const db = createMockDb();
    const handler = createParkingFeeDisputeHandler({
      getStore: async () => db,
      rateLimiter: createRateLimiter({ limit: 1, windowMs: 60_000 }),
    });

    const pii = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/corrections',
      headers: { 'x-vercel-forwarded-for': '203.0.113.11' },
      body: {
        recordId: 'PRK-DEL-NDMC-001',
        reason: 'outdated_tariff_rate',
        details: 'Please reach me at 9876543210 regarding rates.',
      },
    });
    expect(pii.status).toBe(400);

    const limited = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/corrections',
      headers: { 'x-vercel-forwarded-for': '203.0.113.11' },
      body: {
        recordId: 'PRK-DEL-NDMC-001',
        reason: 'outdated_tariff_rate',
        details: 'Updated parking rate circular posted on portal.',
      },
    });
    expect(limited.status).toBe(429);
    expect(limited.headers['Retry-After']).toBeDefined();
  });

  it('enforces server-side RBAC, jurisdiction scope, optimistic concurrency, and append-only audit trail', async () => {
    const db = createMockDb();
    let actor = { ok: false, status: 401, error: 'Authentication required.' };
    const handler = createParkingFeeDisputeHandler({
      getStore: async () => db,
      verifyActor: async () => actor,
      now: () => new Date('2026-12-25T12:00:00Z'),
    });

    // 401 unauthenticated
    expect((await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute/reviews' })).status).toBe(401);

    // 403 non-admin citizen
    actor = { ok: true, actorId: 'user-1', role: 'citizen', jurisdiction: '*' };
    expect((await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute/reviews' })).status).toBe(403);
    expect((await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/review',
      body: { recordId: 'PRK-DEL-NDMC-001', action: 'retire', revision: 0, reason: 'Spoofed attempt.' },
    })).status).toBe(403);

    // 403 jurisdiction mismatch
    actor = { ok: true, actorId: 'mh-admin', role: 'admin', jurisdiction: 'Maharashtra' };
    expect((await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/review',
      body: { recordId: 'PRK-DEL-NDMC-001', action: 'correct', revision: 0, reason: 'Out of jurisdiction.' },
    })).status).toBe(403);

    // 200 valid admin retire
    actor = { ok: true, actorId: 'global-admin', role: 'admin', jurisdiction: '*' };
    const okRetire = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/review',
      body: { recordId: 'PRK-DEL-NDMC-001', action: 'retire', revision: 0, reason: 'Superseded by newer circular.' },
    });
    expect(okRetire.status).toBe(200);
    expect(okRetire.body.review.state).toBe('retired');
    expect(okRetire.body.review.revision).toBe(1);

    // 409 stale revision conflict
    const stale = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/review',
      body: { recordId: 'PRK-DEL-NDMC-001', action: 'reopen', revision: 0, reason: 'Stale revision check.' },
    });
    expect(stale.status).toBe(409);

    // 409 retired records must reopen before other edits
    const badTransition = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/review',
      body: { recordId: 'PRK-DEL-NDMC-001', action: 'correct', revision: 1, reason: 'Cannot edit while retired.' },
    });
    expect(badTransition.status).toBe(409);

    // 200 reopen + audit log check
    const reopen = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/review',
      body: { recordId: 'PRK-DEL-NDMC-001', action: 'reopen', revision: 1, reason: 'Re-verified against portal.' },
    });
    expect(reopen.status).toBe(200);

    const audit = await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute/audit' });
    expect(audit.status).toBe(200);
    expect(audit.body.entries).toHaveLength(2);
    expect(audit.body.entries[0].actorId).toBe('global-admin');
    expect(Array.isArray(audit.body.entries[0].changes)).toBe(true);
    expect(audit.body.entries[0].changes.some((c) => c.field === 'state')).toBe(true);
  });

  it('supports classification appeals and maintainer correction-decision resolution with RBAC', async () => {
    const db = createMockDb();
    let actor = { ok: true, actorId: 'citizen-1', role: 'citizen', jurisdiction: '*' };
    const handler = createParkingFeeDisputeHandler({
      getStore: async () => db,
      verifyActor: async () => actor,
      now: () => new Date('2026-12-28T06:00:00Z'),
    });

    const appeal = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/corrections',
      headers: { 'x-vercel-forwarded-for': '203.0.113.55' },
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        recordId: 'CASE-CLASSIFICATION',
        reason: 'wrong_authority_mapping',
        details: 'This site is managed by a railway station agency rather than municipal body.',
      },
    });
    expect(appeal.status).toBe(201);
    expect(appeal.body.submissionKind).toBe('classification_appeal');
    const receiptCode = appeal.body.receiptCode;

    // Citizen cannot resolve corrections
    const denied = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/correction-decision',
      body: { receiptCode, resolution: 'resolve', resolutionReason: 'Spoofed resolution' },
    });
    expect(denied.status).toBe(403);

    // Regional admin cannot resolve CASE-CLASSIFICATION wildcard appeals
    actor = { ok: true, actorId: 'dl-admin', role: 'admin', jurisdiction: 'Delhi' };
    const scopedOut = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/correction-decision',
      body: { receiptCode, resolution: 'resolve', resolutionReason: 'Outside scope.' },
    });
    expect(scopedOut.status).toBe(403);

    // Global admin resolves appeal cleanly and writes audit log
    actor = { ok: true, actorId: 'global-admin', role: 'admin', jurisdiction: '*' };
    const ok = await invoke(handler, {
      method: 'POST',
      url: '/api/parking-fee-dispute/correction-decision',
      body: {
        receiptCode,
        resolution: 'resolve',
        resolutionReason: 'Added institutional railway lot clarification to guidance.',
      },
    });
    expect(ok.status).toBe(200);
    expect(ok.body.correction.status).toBe('resolved');

    const audit = await invoke(handler, { method: 'GET', url: '/api/parking-fee-dispute/audit' });
    expect(audit.body.entries[0].action).toBe('correction_decision');
    expect(audit.body.entries[0].changes[0]).toEqual({
      field: 'correctionStatus',
      before: 'pending_review',
      after: 'resolved',
    });
  });
});
