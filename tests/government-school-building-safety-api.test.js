import { describe, it, expect } from 'vitest';
import { createGovernmentSchoolBuildingSafetyHandler } from '../api/_lib/handlers/government-school-building-safety.js';

function createMemoryDb() {
  const store = new Map();
  const makeDocRef = (colName, docId) => ({
    id: docId,
    async get() {
      const col = store.get(colName);
      const data = col?.get(docId);
      return {
        id: docId,
        exists: data !== undefined,
        data: () => (data ? { ...data } : undefined),
      };
    },
    async set(data, opts) {
      if (!store.has(colName)) store.set(colName, new Map());
      const col = store.get(colName);
      const prev = opts?.merge && col.get(docId) ? col.get(docId) : {};
      col.set(docId, { ...prev, ...data });
    },
  });

  return {
    collection(colName) {
      return {
        doc: (docId) => makeDocRef(colName, docId),
        where(field, _op, value) {
          return {
            limit: () => ({
              async get() {
                const col = store.get(colName) || new Map();
                const docs = [...col.entries()]
                  .filter(([, d]) => d?.[field] === value)
                  .map(([id, d]) => ({ id, exists: true, data: () => ({ ...d }) }));
                return { docs };
              },
            }),
          };
        },
        orderBy() {
          return {
            limit: () => ({
              async get() {
                const col = store.get(colName) || new Map();
                const docs = [...col.entries()].map(([id, d]) => ({
                  id,
                  exists: true,
                  data: () => ({ ...d }),
                }));
                return { docs };
              },
            }),
          };
        },
        limit: () => ({
          async get() {
            const col = store.get(colName) || new Map();
            const docs = [...col.entries()].map(([id, d]) => ({
              id,
              exists: true,
              data: () => ({ ...d }),
            }));
            return { docs };
          },
        }),
      };
    },
    async getAll(...refs) {
      return Promise.all(refs.map((r) => r.get()));
    },
    async runTransaction(fn) {
      return fn({
        get: (ref) => ref.get(),
        set: (ref, data, opts) => ref.set(data, opts),
      });
    },
  };
}

function invoke(handler, { method = 'GET', url = '/api/government-school-building-safety/catalog', headers = {}, body } = {}) {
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
      json(payload) {
        resolve({ status: this.statusCode, headers: this.headers, body: payload });
        return this;
      },
    };
    handler({ method, url, headers, body }, res);
  });
}

describe('/api/government-school-building-safety API integration (#4290)', () => {
  it('returns public catalog with liveReviewStatus and degrades gracefully when DB is unavailable', async () => {
    const db = createMemoryDb();
    const handlerOk = createGovernmentSchoolBuildingSafetyHandler({
      getStore: async () => db,
      now: () => new Date('2026-12-27T10:00:00Z'),
    });
    const ok = await invoke(handlerOk);
    expect(ok.status).toBe(200);
    expect(ok.body.liveReviewStatus).toBe('connected');
    expect(ok.body.items.length).toBeGreaterThan(5);
    expect(ok.headers['Cache-Control']).toBe('no-store');

    const handlerDown = createGovernmentSchoolBuildingSafetyHandler({
      getStore: async () => {
        throw new Error('DB down');
      },
      now: () => new Date('2026-12-27T10:00:00Z'),
    });
    const degraded = await invoke(handlerDown);
    expect(degraded.status).toBe(200);
    expect(degraded.body.liveReviewStatus).toBe('unavailable');
    expect(degraded.body.items.length).toBeGreaterThan(5);
  });

  it('rejects PII in public corrections, accepts clean reports/appeals, and enforces rate limits', async () => {
    const db = createMemoryDb();
    let count = 0;
    const fakeLimiter = {
      take() {
        count += 1;
        return count <= 2
          ? { allowed: true, remaining: 2 - count, retryAfterSeconds: 0 }
          : { allowed: false, remaining: 0, retryAfterSeconds: 30 };
      },
    };
    const handler = createGovernmentSchoolBuildingSafetyHandler({
      getStore: async () => db,
      rateLimiter: fakeLimiter,
      now: () => new Date('2026-12-27T10:00:00Z'),
    });

    const piiRes = await invoke(handler, {
      method: 'POST',
      url: '/api/government-school-building-safety/corrections',
      headers: { 'x-real-ip': '203.0.113.5' },
      body: {
        targetType: 'source_record',
        recordId: 'SRC-RTE-ACT-2009',
        reason: 'other_factual_mismatch',
        note: 'Call Aadhaar 5544 3322 1100 for details',
      },
    });
    expect(piiRes.status).toBe(400);

    const okRes = await invoke(handler, {
      method: 'POST',
      url: '/api/government-school-building-safety/corrections',
      headers: { 'x-real-ip': '203.0.113.5' },
      body: {
        targetType: 'automated_classification',
        reason: 'classification_appeal',
        note: 'Exposed electrical wire near drinking tap requires urgent escalation.',
      },
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.receiptCode).toMatch(/^GSB-COR-/);

    const limitedRes = await invoke(handler, {
      method: 'POST',
      url: '/api/government-school-building-safety/corrections',
      headers: { 'x-real-ip': '203.0.113.5' },
      body: {
        targetType: 'source_record',
        recordId: 'SRC-RTE-ACT-2009',
        reason: 'outdated_circular',
        note: 'Checking circular update date.',
      },
    });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers['Retry-After']).toBe('30');
  });

  it('enforces server-side Clerk RBAC, jurisdiction scope, optimistic concurrency, and field-diff audit trail', async () => {
    const db = createMemoryDb();

    // Unauthenticated rejected (401)
    const unauthHandler = createGovernmentSchoolBuildingSafetyHandler({
      verifyActor: async () => ({ ok: false, status: 401, error: 'Authentication required.' }),
      getStore: async () => db,
    });
    const r401 = await invoke(unauthHandler, { method: 'GET', url: '/api/government-school-building-safety/reviews' });
    expect(r401.status).toBe(401);

    // Citizen rejected (403) even if claiming admin in body/display name
    const citizenHandler = createGovernmentSchoolBuildingSafetyHandler({
      verifyActor: async () => ({ ok: true, actorId: 'user-1', role: 'citizen', jurisdiction: '*' }),
      getStore: async () => db,
    });
    const r403 = await invoke(citizenHandler, {
      method: 'POST',
      url: '/api/government-school-building-safety/review',
      body: { recordId: 'SRC-RTE-ACT-2009', action: 'approve', reason: 'Spoof attempt' },
    });
    expect(r403.status).toBe(403);

    // Jurisdiction-scoped admin blocked from modifying out-of-scope state record
    const dlAdminHandler = createGovernmentSchoolBuildingSafetyHandler({
      verifyActor: async () => ({ ok: true, actorId: 'admin-dl', role: 'admin', jurisdiction: 'DL' }),
      getStore: async () => db,
      now: () => new Date('2026-12-27T11:00:00Z'),
    });
    const outOfScope = await invoke(dlAdminHandler, {
      method: 'POST',
      url: '/api/government-school-building-safety/review',
      body: { recordId: 'SRC-MH-AAPLE-SARKAR', action: 'approve', reason: 'Out of Delhi scope', expectedRevision: 1 },
    });
    expect(outOfScope.status).toBe(403);

    // In-scope edit succeeds and records field-level diff audit trail
    const inScope = await invoke(dlAdminHandler, {
      method: 'POST',
      url: '/api/government-school-building-safety/review',
      body: {
        recordId: 'SRC-DL-DOE-INSPECTION',
        action: 'correct',
        reason: 'Confirmed 2026-27 inspection circular link',
        expectedRevision: 1,
        patch: { maintainerNotes: 'Verified Delhi DoE inspection circular.' },
      },
    });
    expect(inScope.status).toBe(200);
    expect(inScope.body.review.revision).toBe(2);

    // Stale expectedRevision returns 409 conflict
    const staleRev = await invoke(dlAdminHandler, {
      method: 'POST',
      url: '/api/government-school-building-safety/review',
      body: {
        recordId: 'SRC-DL-DOE-INSPECTION',
        action: 'approve',
        reason: 'Stale revision overwrite test',
        expectedRevision: 1,
      },
    });
    expect(staleRev.status).toBe(409);

    const auditRes = await invoke(dlAdminHandler, { method: 'GET', url: '/api/government-school-building-safety/audit' });
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.entries).toHaveLength(1);
    expect(auditRes.body.entries[0].reviewer).toBe('admin-dl');
    expect(auditRes.body.entries[0].changes.maintainerNotes.to).toContain('Verified Delhi DoE');
  });
});
