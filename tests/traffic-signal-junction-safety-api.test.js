import { describe, expect, it } from 'vitest';
import { handlerFor } from '../api/_lib/handlers/traffic-signal-junction-safety.js';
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
          const col = ensureCol(ref.parentCol || 'trafficSignalSafetyReviews');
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
  { method = 'GET', url = '/api/traffic-signal-junction-safety/catalog', body, headers = {} } = {}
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

describe('/api/traffic-signal-junction-safety endpoints (#4300)', () => {
  it('serves bundled catalog gracefully when Firestore is unavailable', async () => {
    const handler = handlerFor({ store: async () => null });
    const res = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/traffic-signal-junction-safety/catalog',
    });
    expect(res.status).toBe(200);
    expect(res.data.liveReviewStatus).toBe('unavailable');
    expect(res.data.items.length).toBeGreaterThanOrEqual(22);
  });

  it('rejects PII/vehicle plates in public corrections, issues receipt, and enforces rate limits', async () => {
    const db = createMockDb();
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    const handler = handlerFor({
      store: async () => db,
      limiter,
      now: () => new Date('2026-12-27T10:00:00Z'),
    });

    const piiRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'TSJ-MH-MCGM-009',
        reason: 'broken_official_link',
        note: 'Vehicle MH12AB1234 driver phone 9876543210',
      },
      headers: { 'x-real-ip': '203.0.113.5' },
    });
    expect(piiRes.status).toBe(400);

    const okRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/corrections',
      body: {
        submissionKind: 'classification_appeal',
        appealTarget: 'authority_mapping',
        reason: 'wrong_jurisdiction_mapping',
        note: 'This highway intersection sits under NHAI rather than city municipal ward.',
      },
      headers: { 'x-real-ip': '203.0.113.5' },
    });
    expect(okRes.status).toBe(201);
    expect(okRes.data.receiptCode).toMatch(/^TSJ-COR-[A-F0-9]{4}-[A-F0-9]{4}$/);

    const rateRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'TSJ-TN-GCCP-012',
        reason: 'stale_or_outdated_guidance',
        note: 'Portal wording updated on PGR intake page.',
      },
      headers: { 'x-real-ip': '203.0.113.5' },
    });
    expect(rateRes.status).toBe(429);
    expect(rateRes.headers['Retry-After']).toBeTruthy();
  });

  it('enforces server-side Clerk RBAC, rejects forged headers and cross-jurisdiction reviewers, and records audit diffs', async () => {
    const db = createMockDb();
    let actor = { ok: false, status: 401, error: 'Unauthenticated' };
    const handler = handlerFor({
      store: async () => db,
      verifyActor: async () => actor,
      now: () => new Date('2026-12-27T11:00:00Z'),
    });

    const unauth = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/traffic-signal-junction-safety/reviews',
      headers: { 'x-user-role': 'admin', 'x-user-email': 'admin@example.com' },
    });
    expect(unauth.status).toBe(401);

    actor = { ok: true, actorId: 'usr-citizen', role: 'citizen', jurisdiction: '*' };
    const citizen = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/traffic-signal-junction-safety/reviews',
    });
    expect(citizen.status).toBe(403);

    actor = { ok: true, actorId: 'usr-tn-admin', role: 'admin', jurisdiction: 'Tamil Nadu' };
    const wrongScope = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/review',
      body: {
        recordId: 'TSJ-MH-MCGM-009',
        action: 'needs_correction',
        reason: 'Cross-jurisdiction attempt should fail.',
        expectedRevision: 0,
      },
    });
    expect(wrongScope.status).toBe(403);

    actor = { ok: true, actorId: 'usr-global-admin', role: 'admin', jurisdiction: '*' };
    const corrRes = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/corrections',
      body: {
        submissionKind: 'source_correction',
        recordId: 'TSJ-KA-BBMP-015',
        reason: 'broken_official_link',
        note: 'Verified BBMP portal URL and last checked timestamp.',
      },
      headers: { 'x-real-ip': '203.0.113.99' },
    });
    expect(corrRes.status).toBe(201);

    const revOk = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/review',
      body: {
        recordId: 'TSJ-KA-BBMP-015',
        action: 'correct',
        reason: 'Updated verified date and URL after checking BBMP.',
        expectedRevision: 0,
        correctedUrl: 'https://bbmp.gov.in/',
        correctedLastVerifiedDate: '2026-12-27',
        linkedReceiptCode: corrRes.data.receiptCode,
      },
    });
    expect(revOk.status).toBe(200);
    expect(revOk.data.review.revision).toBe(1);
    expect(revOk.data.changes.length).toBeGreaterThan(0);

    const repeatedDecision = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/correction-decision',
      body: {
        receiptCode: corrRes.data.receiptCode,
        resolution: 'dismissed',
        resolutionReason: 'Review already completed.',
      },
    });
    expect(repeatedDecision.status).toBe(409);

    const wrongReceipt = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/review',
      body: {
        recordId: 'TSJ-MH-MCGM-009',
        action: 'needs_correction',
        reason: 'Check the municipal source.',
        expectedRevision: 0,
        linkedReceiptCode: corrRes.data.receiptCode,
      },
    });
    expect(wrongReceipt.status).toBe(409);

    const revConflict = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/traffic-signal-junction-safety/review',
      body: {
        recordId: 'TSJ-KA-BBMP-015',
        action: 'retire',
        reason: 'Stale revision check',
        expectedRevision: 0,
      },
    });
    expect(revConflict.status).toBe(409);

    const auditRes = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/traffic-signal-junction-safety/audit',
    });
    expect(auditRes.status).toBe(200);
    expect(auditRes.data.entries.length).toBeGreaterThan(0);
    expect(auditRes.data.entries[0].reviewer).toBe('usr-global-admin');
    expect(auditRes.data.entries[0].reason).toContain('Updated verified date');
  });

  it('routes /api/traffic-signal-junction-safety/* subpaths cleanly through api/[...path].js dispatcher', async () => {
    const customHandler = async (req, res) => res.status(200).json({ delegatedUrl: req.url });
    const dispatcher = createApiDispatcher({
      extraHandlers: { 'traffic-signal-junction-safety': customHandler },
    });
    const out = await invokeHandler(dispatcher, {
      method: 'GET',
      url: '/api/traffic-signal-junction-safety/catalog',
    });
    expect(out.status).toBe(200);
    expect(out.data.delegatedUrl).toBe('/api/traffic-signal-junction-safety/catalog');
  });
});
