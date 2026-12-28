import { describe, expect, it } from 'vitest';
import { createRateLimiter, createSingleFlight } from '../api/_lib/abuseGuard.js';
import { createGovernmentCollegeAntiRaggingHandler } from '../api/_lib/handlers/government-college-anti-ragging-navigator.js';

function createMemoryFirestore() {
  const cols = new Map();
  const getCol = (name) => {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name);
  };
  const makeDocRef = (colName, id) => ({
    id,
    async get() {
      const val = getCol(colName).get(id);
      return { exists: val !== undefined, id, data: () => (val ? { ...val } : undefined) };
    },
    async set(data, opts) {
      const prev = opts?.merge ? getCol(colName).get(id) || {} : {};
      getCol(colName).set(id, { ...prev, ...data });
    },
  });

  return {
    collection(name) {
      return {
        doc: (id) => makeDocRef(name, id),
        where(field, _op, expected) {
          return {
            limit: () => ({
              async get() {
                const docs = [...getCol(name).entries()]
                  .filter(([, v]) => v[field] === expected)
                  .map(([id, v]) => ({ id, data: () => ({ ...v }) }));
                return { docs };
              },
            }),
          };
        },
        orderBy() {
          return {
            limit: () => ({
              async get() {
                const docs = [...getCol(name).entries()].map(([id, v]) => ({
                  id,
                  data: () => ({ ...v }),
                }));
                return { docs };
              },
            }),
          };
        },
        limit: () => ({
          async get() {
            const docs = [...getCol(name).entries()].map(([id, v]) => ({
              id,
              data: () => ({ ...v }),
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
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data, opts) => ref.set(data, opts),
      };
      return fn(tx);
    },
  };
}

function makeMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    writableEnded: false,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.writableEnded = true;
      return this;
    },
  };
}

describe('API /api/government-college-anti-ragging-navigator (#5235)', () => {
  it('serves public catalog and enforces zero-PII & rate limits on POST /corrections', async () => {
    const db = createMemoryFirestore();
    const handler = createGovernmentCollegeAntiRaggingHandler({
      getStore: async () => db,
      rateLimiter: createRateLimiter({ limit: 2, windowMs: 60_000 }),
      singleFlight: createSingleFlight(),
      now: () => new Date('2026-12-28T10:00:00.000Z'),
    });

    const resGet = makeMockRes();
    await handler(
      { method: 'GET', url: '/api/government-college-anti-ragging-navigator/catalog', headers: {} },
      resGet
    );
    expect(resGet.statusCode).toBe(200);
    expect(resGet.body.count).toBeGreaterThan(5);
    expect(resGet.body.liveReviewStatus).toBe('connected');

    // Rejects PII / incident narratives
    const resPii = makeMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/government-college-anti-ragging-navigator/corrections',
        headers: { 'x-forwarded-for': '198.51.100.10' },
        body: {
          consent: true,
          recordId: 'dl-dhe-du-college-arc',
          reason: 'missing_contact',
          note: 'Student Priya phone 9876543210 in Room No. 14',
        },
      },
      resPii
    );
    expect(resPii.statusCode).toBe(400);

    // Accepts zero-PII correction
    const resOk = makeMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/government-college-anti-ragging-navigator/corrections',
        headers: { 'x-forwarded-for': '198.51.100.10' },
        body: {
          consent: true,
          recordId: 'dl-dhe-du-college-arc',
          reason: 'missing_contact',
          note: 'Updated DU college anti-ragging circular URL published for 2026-27.',
          suggestedUrl: 'https://www.du.ac.in/',
        },
      },
      resOk
    );
    expect(resOk.statusCode).toBe(201);
    expect(resOk.body.status).toBe('pending_review');
    expect(resOk.body.receiptCode).toMatch(/^ARN-COR-/);

    // Rate limiting kicks in on 3rd request from same IP
    const resRate = makeMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/government-college-anti-ragging-navigator/corrections',
        headers: { 'x-forwarded-for': '198.51.100.10' },
        body: {
          consent: true,
          recordId: 'dl-dhe-du-college-arc',
          reason: 'stale_contact',
          note: 'Another discrepancy notice.',
        },
      },
      resRate
    );
    expect(resRate.statusCode).toBe(429);
  });

  it('enforces server-side Clerk RBAC, jurisdiction scope, optimistic concurrency, and audit logging', async () => {
    const db = createMemoryFirestore();
    let actor = { ok: false, status: 401, error: 'Authentication required.' };
    const handler = createGovernmentCollegeAntiRaggingHandler({
      verifyActor: async () => actor,
      getStore: async () => db,
      now: () => new Date('2026-12-28T12:00:00.000Z'),
    });

    // Unauthenticated -> 401
    const res401 = makeMockRes();
    await handler({ method: 'GET', url: '/api/government-college-anti-ragging-navigator/reviews', headers: {} }, res401);
    expect(res401.statusCode).toBe(401);

    // Citizen -> 403
    actor = { ok: true, actorId: 'cit_1', role: 'citizen', jurisdiction: '*' };
    const res403 = makeMockRes();
    await handler({ method: 'GET', url: '/api/government-college-anti-ragging-navigator/reviews', headers: {} }, res403);
    expect(res403.statusCode).toBe(403);

    // State-scoped admin (MH) cannot modify DL record -> 403
    actor = { ok: true, actorId: 'adm_mh', role: 'admin', jurisdiction: 'MH' };
    const resCrossState = makeMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/government-college-anti-ragging-navigator/review',
        headers: {},
        body: {
          recordId: 'dl-dhe-du-college-arc',
          action: 'approve',
          reason: 'Attempted cross-state edit',
          expectedRevision: 0,
        },
      },
      resCrossState
    );
    expect(resCrossState.statusCode).toBe(403);

    // Global admin approves DL record -> 200 & audit log entry
    actor = { ok: true, actorId: 'adm_global', role: 'admin', jurisdiction: '*' };
    const resApprove = makeMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/government-college-anti-ragging-navigator/review',
        headers: {},
        body: {
          recordId: 'dl-dhe-du-college-arc',
          action: 'approve',
          reason: 'Verified updated official DU anti-ragging committee page.',
          expectedRevision: 0,
        },
      },
      resApprove
    );
    expect(resApprove.statusCode).toBe(200);
    expect(resApprove.body.review.revision).toBe(1);
    expect(resApprove.body.review.status).toBe('verified');

    // Stale revision -> 409 conflict
    const resConflict = makeMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/government-college-anti-ragging-navigator/review',
        headers: {},
        body: {
          recordId: 'dl-dhe-du-college-arc',
          action: 'mark_stale',
          reason: 'Outdated expected revision test.',
          expectedRevision: 0,
        },
      },
      resConflict
    );
    expect(resConflict.statusCode).toBe(409);

    // Audit trail captures immutable record
    const resAudit = makeMockRes();
    await handler({ method: 'GET', url: '/api/government-college-anti-ragging-navigator/audit', headers: {} }, resAudit);
    expect(resAudit.statusCode).toBe(200);
    expect(resAudit.body.entries.length).toBe(1);
    expect(resAudit.body.entries[0].action).toBe('approve');
  });
});
