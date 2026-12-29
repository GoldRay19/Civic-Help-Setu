import { describe, expect, it } from 'vitest';
import { handlerFor } from '../api/_lib/handlers/school-meal-inspection-register.js';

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
        orderBy() {
          return {
            limit: () => ({
              async get() {
                const col = store.get(colName) || new Map();
                const docs = [...col.entries()]
                  .reverse()
                  .map(([id, d]) => ({ id, exists: true, data: () => ({ ...d }) }));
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
    async runTransaction(fn) {
      return fn({
        get: (ref) => ref.get(),
        set: (ref, data, opts) => ref.set(data, opts),
      });
    },
  };
}

function invoke(handler, { method = 'GET', url = '/api/school-meal-inspection-register/records', headers = {}, body } = {}) {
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

describe('/api/school-meal-inspection-register API handler (#5231)', () => {
  it('returns redacted public records with aggregations and degrades gracefully without DB', async () => {
    const db = createMemoryDb();
    await db.collection('schoolMealInspectionRecords').doc('school-meal-in-infssa-2026-099').set({
      stableId: 'school-meal-in-infssa-2026-099',
      title: 'Public Summary',
      jurisdiction: 'IN',
      authority: 'IN_FSSAI',
      sourceUrl: 'https://fssai.gov.in/',
      publicationDate: '2026-12-01',
      lastVerified: '2026-12-20',
      status: 'official_published',
      recordTier: 'official_public',
      privateNotes: 'MUST NEVER LEAK TO PUBLIC',
      correctiveActions: [{ id: 'c1', owner: 'Kitchen Lead', dueDate: '2027-01-10', description: 'Post menu', status: 'pending' }],
    });

    const handler = handlerFor({
      getStore: async () => db,
      now: () => new Date('2026-12-28T10:00:00Z'),
    });
    const res = await invoke(handler, { url: '/api/school-meal-inspection-register/records?jurisdiction=IN' });
    expect(res.status).toBe(200);
    expect(res.body.liveStatus).toBe('connected');
    expect(res.body.summary.totalRecords).toBeGreaterThan(0);
    for (const r of res.body.records) {
      expect(r.privateNotes).toBeUndefined();
    }

    const fallback = await invoke(
      handlerFor({ getStore: async () => null, now: () => new Date('2026-12-28T10:00:00Z') }),
      { url: '/api/school-meal-inspection-register/records' }
    );
    expect(fallback.status).toBe(200);
    expect(fallback.body.liveStatus).toBe('unavailable');
    expect(fallback.body.records.length).toBeGreaterThan(0);
  });

  it('rejects child PII on /observations, keeps submissions unverified, and enforces rate limits', async () => {
    const db = createMemoryDb();
    let count = 0;
    const handler = handlerFor({
      getStore: async () => db,
      rateLimiter: { take: () => ({ allowed: ++count <= 2, retryAfterSeconds: 30 }) },
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    const piiRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/observations',
      body: {
        jurisdiction: 'UP',
        text: 'Student Ananya Class 6 reported stale bread on Tuesday.',
      },
    });
    expect(piiRes.status).toBe(400);

    const okRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/observations',
      body: {
        submissionKind: 'community_observation',
        jurisdiction: 'UP',
        locality: 'Lucknow Block',
        text: 'Handwashing tap near kitchen lacked soap during midday service.',
      },
    });
    expect(okRes.status).toBe(201);
    expect(okRes.body.receiptCode).toMatch(/^SMIR-OBS-/);
    expect(okRes.body.verified).toBe(false);
    expect(okRes.body.officialSubmissionPerformed).toBe(false);

    const limitedRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/observations',
      body: {
        jurisdiction: 'UP',
        text: 'Third valid submission triggers rate limit.',
      },
    });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers['Retry-After']).toBe('30');
  });

  it('enforces server-side RBAC, jurisdiction scope, optimistic concurrency, moderation, and audit history', async () => {
    const db = createMemoryDb();
    let role = 'citizen';
    let jurisdiction = '*';
    const handler = handlerFor({
      getStore: async () => db,
      verifyActor: async (req) => {
        if (!req.headers?.authorization) return { ok: false, status: 401 };
        return { ok: true, actorId: 'clerk-staff-1', role, jurisdiction };
      },
      now: () => new Date('2026-12-28T11:00:00Z'),
    });

    // Spoofed headers rejected
    const unauth = await invoke(handler, {
      url: '/api/school-meal-inspection-register/audit',
      headers: { 'x-user-role': 'admin' },
    });
    expect(unauth.status).toBe(401);

    // Citizen rejected from staff endpoints
    const citizenPost = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/records',
      headers: { authorization: 'Bearer tok' },
      body: {
        operation: 'create',
        title: 'Unauthorized draft',
        jurisdiction: 'UP',
        authority: 'UP_FOOD_SAFETY',
        sourceUrl: 'https://basiceducation.up.gov.in/',
        publicationDate: '2026-12-20',
      },
    });
    expect(citizenPost.status).toBe(403);

    // UP-scoped inspector cannot mutate DL record
    role = 'inspector';
    jurisdiction = 'UP';
    const crossJur = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/records',
      headers: { authorization: 'Bearer tok' },
      body: {
        operation: 'add_corrective_action',
        stableId: 'school-meal-dl-dldfs-2026-002',
        owner: 'Zonal Officer',
        dueDate: '2027-02-01',
        description: 'Cross jurisdiction attempt',
      },
    });
    expect(crossJur.status).toBe(403);

    // UP inspector creates record and appends corrective action; stale expectedVersion returns 409
    const created = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/records',
      headers: { authorization: 'Bearer tok' },
      body: {
        operation: 'create',
        stableId: 'school-meal-up-upfosa-2026-091',
        title: 'UP Kitchen Verification Summary',
        jurisdiction: 'UP',
        authority: 'UP_FOOD_SAFETY',
        sourceUrl: 'https://basiceducation.up.gov.in/',
        publicationDate: '2026-12-20',
        lastVerified: '2026-12-28',
      },
    });
    expect(created.status).toBe(201);

    const updated = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/records',
      headers: { authorization: 'Bearer tok' },
      body: {
        operation: 'add_corrective_action',
        stableId: 'school-meal-up-upfosa-2026-091',
        expectedVersion: 1,
        owner: 'Block Education Officer',
        dueDate: '2027-01-20',
        description: 'Provide covered stainless containers',
      },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.record.version).toBe(2);

    const conflict = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/records',
      headers: { authorization: 'Bearer tok' },
      body: {
        operation: 'add_follow_up',
        stableId: 'school-meal-up-upfosa-2026-091',
        expectedVersion: 1,
        date: '2027-01-25',
        visitStatus: 'pending',
      },
    });
    expect(conflict.status).toBe(409);

    // Public observation moderated without erasing community origin
    const obsRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/observations',
      body: {
        jurisdiction: 'UP',
        text: 'Community member observed missing menu board in ward cluster.',
      },
    });
    const modRes = await invoke(handler, {
      method: 'POST',
      url: '/api/school-meal-inspection-register/moderate',
      headers: { authorization: 'Bearer tok' },
      body: {
        receiptCode: obsRes.body.receiptCode,
        resolution: 'corroborated_note',
        reason: 'Cross-checked against quarterly disclosure summary.',
      },
    });
    expect(modRes.status).toBe(200);
    expect(modRes.body.observation.recordTier).toBe('community_observation');

    const auditRes = await invoke(handler, {
      url: '/api/school-meal-inspection-register/audit',
      headers: { authorization: 'Bearer tok' },
    });
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.entries.length).toBeGreaterThanOrEqual(3);
  });

  it('returns 503 when database store is unavailable on staff endpoints', async () => {
    const handler = handlerFor({
      getStore: async () => null,
      verifyActor: async () => ({ ok: true, actorId: 'admin-1', role: 'admin', jurisdiction: '*' }),
    });
    const res = await invoke(handler, { url: '/api/school-meal-inspection-register/audit' });
    expect(res.status).toBe(503);
  });
});
