import { describe, expect, it } from 'vitest';
import { handlerFor } from '../api/_lib/handlers/school-meal-oversight.js';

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
    collection(subName) {
      return {
        doc: (subId) => makeDocRef(`${colName}/${docId}/${subName}`, subId),
      };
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
        create: (ref, data) => ref.set(data),
      });
    },
  };
}

function invoke(
  handler,
  { method = 'GET', url = '/api/school-meal-oversight/catalog', headers = {}, body } = {}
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
      json(payload) {
        resolve({ status: this.statusCode, headers: this.headers, body: payload });
        return this;
      },
    };
    handler({ method, url, headers, body }, res);
  });
}

describe('/api/school-meal-oversight API handler (#4289)', () => {
  it('returns public catalog with live overlay status and degrades gracefully when store is unavailable', async () => {
    const db = createMemoryDb();
    const handler = handlerFor({
      getStore: async () => db,
      now: () => new Date('2026-12-26T10:00:00Z'),
    });
    const okRes = await invoke(handler, { method: 'GET', url: '/api/school-meal-oversight/catalog' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.liveReviewStatus).toBe('connected');
    expect(okRes.body.items.length).toBeGreaterThan(15);

    const noDbHandler = handlerFor({
      getStore: async () => null,
      now: () => new Date('2026-12-26T10:00:00Z'),
    });
    const fallbackRes = await invoke(noDbHandler, {
      method: 'GET',
      url: '/api/school-meal-oversight/catalog',
    });
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.liveReviewStatus).toBe('unavailable');
    expect(fallbackRes.body.items.length).toBeGreaterThan(15);
  });

  it('rejects PII on /corrections, accepts clean corrections & classification appeals, and enforces rate limits', async () => {
    const db = createMemoryDb();
    let count = 0;
    const handler = handlerFor({
      getStore: async () => db,
      rateLimiter: { take: () => ({ allowed: ++count <= 2, retryAfterSeconds: 45 }) },
      now: () => new Date('2026-12-26T10:00:00Z'),
    });

    const piiRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/corrections',
      body: {
        recordId: 'MDM-IN-PMPO-001',
        reason: 'broken_official_link',
        note: 'Parent phone 9876543210 reported broken PDF',
      },
    });
    expect(piiRes.status).toBe(400);

    const appealRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/corrections',
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        recordId: 'CASE-CLASSIFICATION',
        reason: 'wrong_classification_or_advice',
        note: 'Block contact guidance needs clarification for residential special schools.',
      },
    });
    expect(appealRes.status).toBe(201);
    expect(appealRes.body.receiptCode).toMatch(/^MDM-COR-/);

    const blockedRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/corrections',
      body: {
        recordId: 'MDM-IN-PMPO-001',
        reason: 'broken_official_link',
        note: 'Valid third call should hit rate limiter.',
      },
    });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers['Retry-After']).toBe('45');
  });

  it('enforces Clerk admin role & jurisdiction server-side, detects revision conflicts, and logs field diffs', async () => {
    const db = createMemoryDb();
    let role = 'citizen';
    let jurisdiction = '*';
    const handler = handlerFor({
      getStore: async () => db,
      verifyActor: async (req) => {
        if (!req.headers?.authorization) return { ok: false, status: 401 };
        return { ok: true, actorId: 'clerk-user-1', role, jurisdiction };
      },
      now: () => new Date('2026-12-26T12:00:00Z'),
    });

    // Unauthenticated or spoofed header rejected
    const unauth = await invoke(handler, {
      method: 'GET',
      url: '/api/school-meal-oversight/reviews',
      headers: { 'x-user-role': 'admin' },
    });
    expect(unauth.status).toBe(401);

    // Citizen rejected
    const citizen = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/review',
      headers: { authorization: 'Bearer tok' },
      body: {
        recordId: 'MDM-UP-JANSUN-002',
        action: 'approve',
        reason: 'Trying to approve as citizen',
        expectedRevision: 0,
      },
    });
    expect(citizen.status).toBe(403);

    // Scoped UP admin cannot modify HP record
    role = 'admin';
    jurisdiction = 'UP';
    const crossJur = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/review',
      headers: { authorization: 'Bearer tok' },
      body: {
        recordId: 'MDM-HP-PORTAL-001',
        action: 'approve',
        reason: 'Out-of-jurisdiction test',
        expectedRevision: 0,
      },
    });
    expect(crossJur.status).toBe(403);

    // UP admin approves UP record, then stale expectedRevision conflicts (409)
    const okReview = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/review',
      headers: { authorization: 'Bearer tok' },
      body: {
        recordId: 'MDM-UP-JANSUN-002',
        action: 'correct',
        reason: 'Verified Jansunwai URL and checked date on official portal.',
        correctedLastVerifiedDate: '2026-12-26',
        expectedRevision: 0,
      },
    });
    expect(okReview.status).toBe(200);
    expect(okReview.body.review.revision).toBe(1);
    expect(okReview.body.changes.length).toBeGreaterThan(0);

    const conflictReview = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/review',
      headers: { authorization: 'Bearer tok' },
      body: {
        recordId: 'MDM-UP-JANSUN-002',
        action: 'retire',
        reason: 'Stale revision test',
        expectedRevision: 0,
      },
    });
    expect(conflictReview.status).toBe(409);

    const audit = await invoke(handler, {
      method: 'GET',
      url: '/api/school-meal-oversight/audit',
      headers: { authorization: 'Bearer tok' },
    });
    expect(audit.status).toBe(200);
    expect(audit.body.entries[0].reviewer).toBe('clerk-user-1');
    expect(audit.body.entries[0].changes.length).toBeGreaterThan(0);
  });

  it('resolves pending corrections via maintainer correction-decision and returns 503 when store fails', async () => {
    const db = createMemoryDb();
    const handler = handlerFor({
      getStore: async () => db,
      verifyActor: async () => ({ ok: true, actorId: 'admin-1', role: 'admin', jurisdiction: '*' }),
      now: () => new Date('2026-12-26T12:30:00Z'),
    });

    const cor = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/corrections',
      body: {
        recordId: 'MDM-HP-PORTAL-001',
        reason: 'broken_official_link',
        note: 'Portal intermittently times out on mobile network.',
      },
    });
    expect(cor.status).toBe(201);

    const dec = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-oversight/correction-decision',
      body: {
        receiptCode: cor.body.receiptCode,
        resolution: 'resolved',
        reason: 'Kept live-access caveat visible on Himachal Pradesh source.',
      },
    });
    expect(dec.status).toBe(200);
    expect(dec.body.correction.status).toBe('resolved');

    const unavailableHandler = handlerFor({
      getStore: async () => null,
      verifyActor: async () => ({ ok: true, actorId: 'admin-1', role: 'admin', jurisdiction: '*' }),
    });
    const downRes = await invoke(unavailableHandler, {
      method: 'GET',
      url: '/api/school-meal-oversight/reviews',
    });
    expect(downRes.status).toBe(503);
  });
});
