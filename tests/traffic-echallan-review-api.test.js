import { describe, expect, it } from 'vitest';
import { handlerFor } from '../api/_lib/handlers/traffic-echallan-review.js';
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
    collection: (sub) => makeColRef(`${colName}/${id}/${sub}`),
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
          const col = ensureCol(ref.parentCol || 'challanSourceReviews');
          col.set(ref.id, opts?.merge && col.has(ref.id) ? { ...col.get(ref.id), ...data } : data);
        },
        create: (ref, data) => {
          const col = ensureCol('events');
          col.set(ref.id, data);
        },
      };
      return fn(tx);
    },
  };
}

function invokeHandler(
  handler,
  { method = 'GET', url = '/api/traffic-echallan-review/catalog', body, headers = {} } = {}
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

describe('/api/traffic-echallan-review Level-3 endpoints (#4299)', () => {
  it('serves bundled catalog gracefully when Firestore is unavailable', async () => {
    const handler = handlerFor({ store: async () => null });
    const res = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/traffic-echallan-review/catalog',
    });
    expect(res.status).toBe(200);
    expect(res.data.liveReviewStatus).toBe('unavailable');
    expect(res.data.items.length).toBeGreaterThanOrEqual(20);
  });

  it('rejects PII in public corrections/appeals, issues traceable receipt, and enforces rate limits', async () => {
    const db = createMockDb();
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000 });
    const handler = handlerFor({
      store: async () => db,
      limiter,
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    const piiRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'ECR-DL-DTP-008',
        reason: 'broken_official_link',
        note: 'Reach me at 9876543210 for updated link',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(piiRes.status).toBe(400);

    const okRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/corrections',
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        reason: 'wrong_jurisdiction_mapping',
        note: 'Notice states airport toll lane rather than municipal road.',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(okRes.status).toBe(201);
    expect(okRes.data.receiptCode).toMatch(/^ECR-COR-[A-F0-9]{4}-[A-F0-9]{4}$/);

    const okRes2 = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'ECR-DL-DTP-008',
        reason: 'outdated_portal_or_rule',
        note: 'Portal navigation label changed on official Delhi page.',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(okRes2.status).toBe(201);

    const rateLimited = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'ECR-DL-DTP-008',
        reason: 'outdated_portal_or_rule',
        note: 'Third rapid attempt to test rate limiting.',
      },
      headers: { 'x-real-ip': '203.0.113.10' },
    });
    expect(rateLimited.status).toBe(429);
  });

  it('enforces server-side Clerk role and jurisdiction scoping, optimistic concurrency, audit trail, and appeal resolution', async () => {
    const db = createMockDb();
    const handler = handlerFor({
      store: async () => db,
      verifyActor: async (req) => {
        const token = req.headers?.authorization;
        if (!token) return { ok: false, status: 401, error: 'Missing bearer token' };
        if (token === 'Bearer citizen-admin-email') {
          return {
            ok: true,
            actorId: 'usr-citizen',
            role: 'citizen',
            email: 'admin@civic.local',
            jurisdiction: '*',
          };
        }
        if (token === 'Bearer mh-admin') {
          return { ok: true, actorId: 'usr-mh', role: 'admin', jurisdiction: 'MH' };
        }
        if (token === 'Bearer global-admin') {
          return { ok: true, actorId: 'usr-root', role: 'admin', jurisdiction: '*' };
        }
        return { ok: false, status: 401 };
      },
      now: () => new Date('2026-12-28T11:00:00Z'),
    });

    // Unauthenticated & citizen with spoofed email rejected
    expect((await invokeHandler(handler, { method: 'GET', url: '/api/traffic-echallan-review/reviews' })).status).toBe(401);
    expect(
      (
        await invokeHandler(handler, {
          method: 'GET',
          url: '/api/traffic-echallan-review/reviews',
          headers: { authorization: 'Bearer citizen-admin-email' },
        })
      ).status
    ).toBe(403);

    // Jurisdiction-restricted admin cannot review another state's record
    const crossState = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/review',
      headers: { authorization: 'Bearer mh-admin' },
      body: {
        recordId: 'ECR-DL-DTP-008',
        action: 'approve',
        reason: 'Cross-state attempt should be blocked.',
        expectedRevision: 0,
      },
    });
    expect(crossState.status).toBe(403);

    // Global admin updates record and creates audit entry
    const reviewed = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/review',
      headers: { authorization: 'Bearer global-admin' },
      body: {
        recordId: 'ECR-DL-DTP-008',
        action: 'correct',
        reason: 'Verified Delhi Traffic Police notice link.',
        expectedRevision: 0,
        correctedLastVerifiedDate: '2026-12-28',
      },
    });
    expect(reviewed.status).toBe(200);
    expect(reviewed.data.review.revision).toBe(1);

    // Stale expectedRevision returns 409 conflict
    const staleRev = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/review',
      headers: { authorization: 'Bearer global-admin' },
      body: {
        recordId: 'ECR-DL-DTP-008',
        action: 'approve',
        reason: 'Outdated revision check.',
        expectedRevision: 0,
      },
    });
    expect(staleRev.status).toBe(409);

    // Queue public appeal & resolve via maintainer endpoint
    const appeal = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/corrections',
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        reason: 'classification_disagreement',
        note: 'Need clarity on institutional campus road vs municipal lane.',
      },
    });
    expect(appeal.status).toBe(201);

    const resolved = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-echallan-review/correction-decision',
      headers: { authorization: 'Bearer global-admin' },
      body: {
        receiptCode: appeal.data.receiptCode,
        resolution: 'resolved',
        resolutionReason: 'Clarified institutional premise scope in catalog.',
      },
    });
    expect(resolved.status).toBe(200);

    const audit = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/traffic-echallan-review/audit',
      headers: { authorization: 'Bearer global-admin' },
    });
    expect(audit.status).toBe(200);
    expect(audit.data.entries.length).toBeGreaterThanOrEqual(2);
  });

  it('delegates sub-routes cleanly through createApiDispatcher()', async () => {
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
          url: '/api/traffic-echallan-review/catalog',
          query: { path: ['traffic-echallan-review', 'catalog'] },
          headers: {},
        },
        mockRes
      );
    });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data?.items)).toBe(true);
    expect(res.data.items.length).toBeGreaterThanOrEqual(20);
  });
});
