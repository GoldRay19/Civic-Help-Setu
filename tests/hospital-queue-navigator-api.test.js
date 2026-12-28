import { describe, expect, it } from 'vitest';
import { handlerFor } from '../api/_lib/handlers/hospital-queue-navigator.js';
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
          const col = ensureCol(ref.parentCol || 'hospitalQueueNavigatorReviews');
          col.set(ref.id, opts?.merge && col.has(ref.id) ? { ...col.get(ref.id), ...data } : data);
        },
      };
      return fn(tx);
    },
  };
}

function invokeHandler(
  handler,
  { method = 'GET', url = '/api/hospital-queue-navigator/catalog', body, headers = {} } = {}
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

describe('/api/hospital-queue-navigator endpoints (#4301)', () => {
  it('serves bundled catalog gracefully when Firestore is unavailable', async () => {
    const handler = handlerFor({ store: async () => null });
    const res = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/hospital-queue-navigator/catalog',
    });
    expect(res.status).toBe(200);
    expect(res.data.liveReviewStatus).toBe('unavailable');
    expect(res.data.items.length).toBeGreaterThanOrEqual(20);
  });

  it('rejects patient PII/ABHA in corrections, issues traceable receipt, and enforces rate limits', async () => {
    const db = createMockDb();
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    const handler = handlerFor({
      store: async () => db,
      limiter,
      now: () => new Date('2026-12-28T09:00:00Z'),
    });

    const piiRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'HQN-IN-ORSP-001',
        reason: 'broken_official_link',
        note: 'Patient ABHA 12-3456-7890-1234 and phone 9876543210',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(piiRes.status).toBe(400);

    const okRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/corrections',
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        reason: 'wrong_jurisdiction_mapping',
        note: 'This facility is administered by the State Medical Education Directorate.',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(okRes.status).toBe(201);
    expect(okRes.data.receiptCode).toMatch(/^HQN-COR-[A-F0-9]{4}-[A-F0-9]{4}$/);

    const rateRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'HQN-TN-CMCL-014',
        reason: 'stale_or_outdated_guidance',
        note: 'Portal wording updated on state header.',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(rateRes.status).toBe(429);
    expect(rateRes.headers['Retry-After']).toBeTruthy();
  });

  it('enforces server-side Clerk RBAC, rejects forged email/displayName headers and cross-jurisdiction reviewers, and logs audit diffs', async () => {
    const db = createMockDb();
    let actor = { ok: false, status: 401, error: 'Unauthenticated' };
    const handler = handlerFor({
      store: async () => db,
      verifyActor: async () => actor,
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    const unauth = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/hospital-queue-navigator/reviews',
      headers: { 'x-user-role': 'admin', 'x-user-email': 'admin@example.com', 'x-user-name': 'Admin' },
    });
    expect(unauth.status).toBe(401);

    actor = { ok: true, actorId: 'usr-citizen', role: 'citizen', jurisdiction: '*' };
    const citizen = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/hospital-queue-navigator/reviews',
    });
    expect(citizen.status).toBe(403);

    actor = { ok: true, actorId: 'usr-tn-admin', role: 'admin', jurisdiction: 'Tamil Nadu' };
    const wrongScope = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/review',
      body: {
        recordId: 'HQN-MH-MCGM-012',
        action: 'needs_correction',
        reason: 'Cross-jurisdiction attempt should fail.',
        expectedRevision: 0,
      },
    });
    expect(wrongScope.status).toBe(403);

    actor = { ok: true, actorId: 'usr-global-admin', role: 'admin', jurisdiction: '*' };
    const corrRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'HQN-KA-BBMP-018',
        reason: 'broken_official_link',
        note: 'Verified BBMP health portal link update needed.',
      },
      headers: { 'x-real-ip': '203.0.113.99' },
    });
    expect(corrRes.status).toBe(201);

    const revOk = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/review',
      body: {
        recordId: 'HQN-KA-BBMP-018',
        action: 'correct',
        reason: 'Updated verified date and URL after checking BBMP.',
        expectedRevision: 0,
        correctedUrl: 'https://bbmp.gov.in/',
        correctedLastVerifiedDate: '2026-12-28',
        linkedReceiptCode: corrRes.data.receiptCode,
      },
    });
    expect(revOk.status).toBe(200);
    expect(revOk.data.review.revision).toBe(1);
    expect(revOk.data.changes.length).toBeGreaterThan(0);

    const revConflict = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/hospital-queue-navigator/review',
      body: {
        recordId: 'HQN-KA-BBMP-018',
        action: 'retire',
        reason: 'Stale revision check',
        expectedRevision: 0,
      },
    });
    expect(revConflict.status).toBe(409);

    const auditRes = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/hospital-queue-navigator/audit',
    });
    expect(auditRes.status).toBe(200);
    expect(auditRes.data.entries[0].reviewer).toBe('usr-global-admin');
  });

  it('routes /api/hospital-queue-navigator/* subpaths cleanly through api/[...path].js dispatcher', async () => {
    const customHandler = async (req, res) => res.status(200).json({ delegatedUrl: req.url });
    const dispatcher = createApiDispatcher({
      extraHandlers: { 'hospital-queue-navigator': customHandler },
    });

    const out = await invokeHandler(dispatcher, {
      method: 'GET',
      url: '/api/hospital-queue-navigator/catalog',
    });
    expect(out.status).toBe(200);
    expect(out.data.delegatedUrl).toBe('/api/hospital-queue-navigator/catalog');
  });
});
