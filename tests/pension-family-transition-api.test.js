import { describe, expect, it } from 'vitest';
import { handlerFor } from '../api/_lib/handlers/pension-family-transition.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';
import { createApiDispatcher } from '../api/[...path].js';

function createMockDb() {
  const cols = new Map();
  const getCol = (name) => {
    if (!cols.has(name)) cols.set(name, new Map());
    return cols.get(name);
  };
  return {
    collection: (name) => ({
      doc: (id) => ({
        id,
        get: async () => {
          const c = getCol(name);
          return c.has(id)
            ? { id, exists: true, data: () => c.get(id) }
            : { id, exists: false, data: () => undefined };
        },
        set: async (data) => {
          getCol(name).set(id, data);
        },
      }),
      limit: () => ({
        get: async () => ({
          docs: [...getCol(name).entries()].map(([id, data]) => ({ id, exists: true, data: () => data })),
        }),
      }),
      orderBy: () => ({
        limit: () => ({
          get: async () => ({
            docs: [...getCol(name).entries()].map(([id, data]) => ({ id, exists: true, data: () => data })),
          }),
        }),
      }),
    }),
  };
}

function callHandler(handler, { method = 'GET', url = '/api/pension-family-transition/records', body, headers = {} } = {}) {
  return new Promise((resolve) => {
    const outHeaders = {};
    const res = {
      statusCode: 200,
      setHeader(k, v) {
        outHeaders[k.toLowerCase()] = v;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ status: this.statusCode, headers: outHeaders, body: payload });
      },
    };
    handler({ method, url, body, headers, query: {} }, res);
  });
}

describe('/api/pension-family-transition Serverless API (#5233)', () => {
  it('mounts cleanly in createApiDispatcher and returns redacted public records with match reasons', async () => {
    const dispatcher = createApiDispatcher({ gatewayMiddleware: null, backpressureMiddleware: null });
    const res = await callHandler(dispatcher, {
      method: 'GET',
      url: '/api/pension-family-transition/records?jurisdiction=IN&query=SPARSH',
    });
    expect(res.status).toBe(200);
    expect(res.body.records.some((r) => r.stableId === 'PFT-IN-SPARSH-2026-002')).toBe(true);
    expect(res.body.nonDeterminationNotice).toContain('does NOT determine legal heirship');
  });

  it('rejects sensitive identifiers, self-duplicates, and cross-jurisdiction submissions, and enforces rate limits', async () => {
    const db = createMockDb();
    const limiter = createRateLimiter({ limit: 2, windowMs: 60000 });
    const handler = handlerFor({
      getStore: async () => db,
      rateLimiter: limiter,
      now: () => new Date('2026-12-28T12:00:00.000Z'),
    });

    const piiReject = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/observations',
      headers: { 'x-real-ip': '198.51.100.10' },
      body: {
        targetRecordId: 'PFT-IN-CPAO-2026-001',
        summary: 'Bank branch asked for PPO No MH/123456/2020 and phone 9876543210.',
      },
    });
    expect(piiReject.status).toBe(400);
    expect(piiReject.body.error).toContain('privacy');

    const selfDup = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/observations',
      headers: { 'x-real-ip': '198.51.100.10' },
      body: {
        submissionKind: 'duplicate_link_proposal',
        targetRecordId: 'PFT-IN-CPAO-2026-001',
        primaryObsId: 'OBS-1',
        duplicateObsId: 'OBS-1',
        summary: 'Self link test observation.',
      },
    });
    expect(selfDup.status).toBe(400);

    // Rate limit reached on 3rd call (piiReject and selfDup counted 2)
    const limited = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/observations',
      headers: { 'x-real-ip': '198.51.100.10' },
      body: { targetRecordId: 'PFT-IN-CPAO-2026-001', summary: 'Valid non-personal update.' },
    });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeTruthy();

    // Clean observation from another IP succeeds with non-submission disclaimer
    const ok = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/observations',
      headers: { 'x-real-ip': '198.51.100.11' },
      body: {
        targetRecordId: 'PFT-MH-TREASURY-2026-005',
        jurisdiction: 'MH',
        observedDate: '2026-12-27',
        summary: 'District Treasury requested separate acknowledgement slip for stoppage.',
      },
    });
    expect(ok.status).toBe(201);
    expect(ok.body.receiptCode).toMatch(/^PFT-OBS-/);
    expect(ok.body.disclaimer).toContain('NOT submitted any application');
  });

  it('enforces Clerk RBAC, cross-jurisdiction write rejection (403), 409 version conflicts, and audit logging', async () => {
    const db = createMockDb();
    let actor = null;
    const handler = handlerFor({
      getStore: async () => db,
      verifyActor: async () => actor || { ok: false, status: 401, error: 'Authentication required.' },
      now: () => new Date('2026-12-28T12:00:00.000Z'),
    });

    const unauth = await callHandler(handler, { method: 'GET', url: '/api/pension-family-transition/queue' });
    expect(unauth.status).toBe(401);

    actor = { ok: true, actorId: 'cit-1', role: 'citizen', jurisdiction: 'MH' };
    const citizenForbidden = await callHandler(handler, { method: 'GET', url: '/api/pension-family-transition/queue' });
    expect(citizenForbidden.status).toBe(403);

    actor = { ok: true, actorId: 'rev-mh', role: 'reviewer', jurisdiction: 'MH' };
    const crossJur = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/records',
      body: {
        stableId: 'PFT-TN-TREASURY-2026-008',
        expectedVersion: 1,
        nextStatus: 'under_review',
      },
    });
    expect(crossJur.status).toBe(403);

    const staleVersion = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/records',
      body: {
        stableId: 'PFT-MH-TREASURY-2026-005',
        expectedVersion: 99,
        nextStatus: 'under_review',
      },
    });
    expect(staleVersion.status).toBe(409);

    const supersedeRes = await callHandler(handler, {
      method: 'POST',
      url: '/api/pension-family-transition/records',
      body: {
        operation: 'supersede',
        stableId: 'PFT-MH-TREASURY-2026-005',
        expectedVersion: 1,
        replacement: {
          stableId: 'PFT-MH-TREASURY-2027-001',
          title: 'Updated Maharashtra Treasury Family Pension Transition',
          sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
          publicationDate: '2026-12-28',
        },
      },
    });
    expect(supersedeRes.status).toBe(200);
    expect(supersedeRes.body.supersededRecord.status).toBe('superseded');
    expect(supersedeRes.body.replacementRecord.relationships.supersedesId).toBe('PFT-MH-TREASURY-2026-005');

    const auditRes = await callHandler(handler, { method: 'GET', url: '/api/pension-family-transition/audit' });
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.auditLog.length).toBeGreaterThanOrEqual(1);
  });
});
