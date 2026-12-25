import { describe, it, expect } from 'vitest';

import { createToiletAuditNetworkHandler } from '../api/_lib/handlers/toilet-audit-network.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';
import { REVIEW_ACTIONS } from '../src/constants/toiletAuditSchema.js';

function createMemoryFirestore() {
  const collections = new Map();
  const ensure = (name) => {

import { createPublicToiletAuditNetworkHandler } from '../api/_lib/handlers/public-toilet-audit-network.js';
import { createRateLimiter } from '../api/_lib/abuseGuard.js';
import { REVIEW_ACTIONS } from '../src/constants/toiletAuditNetwork.js';

function createMemoryFirestore() {
  const collections = new Map();
  const ensureCol = (name) => {

    if (!collections.has(name)) collections.set(name, new Map());
    return collections.get(name);
  };
  const makeRef = (colName, docId) => ({
    id: docId,
    async get() {

      const col = ensure(colName);
      return { id: docId, exists: col.has(docId), data: () => col.get(docId) };
    },
    async set(data) {
      ensure(colName).set(docId, data);

      const col = ensureCol(colName);
      return { id: docId, exists: col.has(docId), data: () => col.get(docId) };
    },
    async set(data) {
      ensureCol(colName).set(docId, data);

    },
  });
  return {
    collections,
    collection(name) {
      return {
        doc: (id) => makeRef(name, id),
        async get() {
          const docs = [];

          for (const [id, data] of ensure(name).entries()) {
            docs.push({ id, exists: true, data: () => data });
          }
          return { forEach: (cb) => docs.forEach(cb) };

          for (const [id, data] of ensureCol(name).entries()) {
            docs.push({ id, exists: true, data: () => data });
          }
          return {
            forEach(cb) {
              docs.forEach(cb);
            },
          };

        },
      };
    },
    async getAll(...refs) {

      return Promise.all(refs.map((ref) => ref.get()));
    },
    async runTransaction(fn) {
      return fn({
        get: (ref) => ref.get(),
        set: (ref, data) => ref.set(data),
      });

      return Promise.all(refs.map((r) => r.get()));
    },
    async runTransaction(fn) {
      const tx = {
        get: (ref) => ref.get(),
        set: (ref, data) => ref.set(data),
      };
      return fn(tx);

    },
  };
}

function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}

describe('public-toilet-audit-network API handler (#4317)', () => {

  it('returns public catalog with overlay status and degrades cleanly when DB unavailable', async () => {
    const db = createMemoryFirestore();
    const handler = createToiletAuditNetworkHandler({ getStore: async () => db });
    const res = makeRes();
    await handler({ method: 'GET', url: '/api/public-toilet-audit-network', headers: {} }, res);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(res.body.liveReviewStatus).toBe('connected');
    expect(res.body.records.length).toBe(12);

    const noDb = createToiletAuditNetworkHandler({ getStore: async () => null });
    const degraded = makeRes();
    await noDb({ method: 'GET', url: '/api/public-toilet-audit-network', headers: {} }, degraded);
    expect(degraded.statusCode).toBe(200);
    expect(degraded.body.liveReviewStatus).toBe('unavailable');
    expect(degraded.body.records.length).toBe(12);
  });

  it('validates, rate-limits via trusted Vercel headers, generates unique receipts, and handles DB/size failures', async () => {
    const db = createMemoryFirestore();
    const handler = createToiletAuditNetworkHandler({
      getStore: async () => db,
      rateLimiter: createRateLimiter({ limit: 2, windowMs: 60000 }),
      now: () => new Date('2026-12-24T12:00:00.000Z'),
    });

    // Reject PII
    const pii = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-vercel-forwarded-for': '10.0.0.1' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'Call 9876543210 about the new URL.',
      },
    }, pii);
    expect(pii.statusCode).toBe(400);

    // Reject oversized body -> 413
    const big = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-vercel-forwarded-for': '10.0.0.2' },
      body: 'x'.repeat(20 * 1024),
    }, big);
    expect(big.statusCode).toBe(413);

    // Valid correction #1
    const ok1 = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-vercel-forwarded-for': '10.0.0.1' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'conflicting_official_circular',
        summary: 'Municipal portal notice links to updated sanitation page.',
        referenceUrl: 'https://bbmp.gov.in/',
      },
    }, ok1);
    expect(ok1.statusCode).toBe(201);
    expect(ok1.body.receiptCode).toMatch(/^PTA-COR-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);
    expect(ok1.body.message).toContain('does NOT submit');

    // 3rd call from same trusted IP -> 429
    const limited = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-vercel-forwarded-for': '10.0.0.1' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'Another valid factual correction request.',
      },
    }, limited);
    expect(limited.statusCode).toBe(429);
    expect(limited.headers['Retry-After']).toBeDefined();

    // Missing trusted edge headers do not collide on bucket or receipt ID at same timestamp
    const noHdr1 = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: {},
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'First same-millisecond request without trusted header.',
      },
    }, noHdr1);
    const noHdr2 = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-forwarded-for': '203.0.113.5' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'incorrect_hours_or_status',
        summary: 'Second same-millisecond request with untrusted header.',
      },
    }, noHdr2);
    expect(noHdr1.statusCode).toBe(201);
    expect(noHdr2.statusCode).toBe(201);
    expect(noHdr2.body.receiptCode).not.toBe(noHdr1.body.receiptCode);
    expect(db.collections.get('toiletAuditCorrections').size).toBe(3);

    // Outage -> 503
    const noDb = createToiletAuditNetworkHandler({ getStore: async () => null });
    const down = makeRes();
    await noDb({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: {},
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'Valid correction while Firestore is offline.',
      },
    }, down);
    expect(down.statusCode).toBe(503);
  });

  it('enforces RBAC, strict jurisdiction scoping across /reviews /audit /review, 409 concurrency, and 405/404', async () => {
    const db = createMemoryFirestore();
    const actors = {
      citizenAdminEmail: { ok: true, actorId: 'u_cit', role: 'citizen', jurisdiction: '*', email: 'admin@civic.gov.in' },
      scopedMH: { ok: true, actorId: 'u_mh', role: 'admin', jurisdiction: 'IN-MH-BMC' },
      globalAdmin: { ok: true, actorId: 'u_all', role: 'admin', jurisdiction: '*' },
    };

    const handler = createToiletAuditNetworkHandler({
      getStore: async () => db,
      now: () => new Date('2026-12-24T12:00:00.000Z'),

  it('returns public catalog with live overlay status on GET (and degrades cleanly to unavailable when DB missing)', async () => {
    const db = createMemoryFirestore();
    const handler = createPublicToiletAuditNetworkHandler({ getStore: async () => db });
    const res = makeRes();
    await handler({ method: 'GET', url: '/api/public-toilet-audit-network', headers: {} }, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.liveReviewStatus).toBe('connected');
    expect(res.body.records.length).toBe(12);

    const noDbHandler = createPublicToiletAuditNetworkHandler({ getStore: async () => null });
    const partialRes = makeRes();
    await noDbHandler({ method: 'GET', url: '/api/public-toilet-audit-network', headers: {} }, partialRes);
    expect(partialRes.statusCode).toBe(200);
    expect(partialRes.body.liveReviewStatus).toBe('unavailable');
    expect(partialRes.body.records.length).toBe(12);
  });

  it('validates, rate-limits, and queues zero-PII corrections', async () => {
    const db = createMemoryFirestore();
    const handler = createPublicToiletAuditNetworkHandler({
      getStore: async () => db,
      rateLimiter: createRateLimiter({ limit: 2, windowMs: 60000 }),
    });

    // Reject PII
    const piiRes = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-forwarded-for': '10.0.0.1' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'Call me on 9876543210 about the new URL.',
      },
    }, piiRes);
    expect(piiRes.statusCode).toBe(400);

    // Valid correction
    const okRes = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-forwarded-for': '10.0.0.1' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'conflicting_official_circular',
        summary: 'Portal notice links to updated municipal complaint portal URL.',
        referenceUrl: 'https://bbmp.gov.in/',
      },
    }, okRes);
    expect(okRes.statusCode).toBe(201);
    expect(okRes.body.receiptCode).toMatch(/^PTA-COR-/);
    expect(okRes.body.message).toContain('does NOT submit');

    // Rate limit 3rd call from same IP
    const rlRes = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: { 'x-forwarded-for': '10.0.0.1' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'Another valid factual note about URL.',
      },
    }, rlRes);
    expect(rlRes.statusCode).toBe(429);
    expect(rlRes.headers['Retry-After']).toBeDefined();
  });

  it('enforces server-side RBAC, jurisdiction scope, optimistic concurrency (409), and audit logging', async () => {
    const db = createMemoryFirestore();
    const actors = {
      citizenAdminEmail: { ok: true, actorId: 'user_cit', role: 'citizen', jurisdiction: '*', email: 'admin@civic.gov.in' },
      scopedAdmin: { ok: true, actorId: 'user_mh', role: 'admin', jurisdiction: 'IN-MH-BMC' },
      globalAdmin: { ok: true, actorId: 'user_global', role: 'admin', jurisdiction: '*' },
    };

    const handler = createPublicToiletAuditNetworkHandler({
      getStore: async () => db,

      verifyActor: async (req) => {
        const key = req.headers?.authorization?.replace('Bearer ', '');
        if (!key || !actors[key]) return { ok: false, status: 401, error: 'Authentication required.' };
        return actors[key];
      },
    });


    // 401 unauthenticated
  // Unauthenticated -> 401

    const unauth = makeRes();
    await handler({ method: 'GET', url: '/api/public-toilet-audit-network/reviews', headers: {} }, unauth);
    expect(unauth.statusCode).toBe(401);


    // 403 citizen with admin@ email
    const cit = makeRes();

    // Citizen with admin@ email -> 403
    const forbidden = makeRes();

    await handler({
      method: 'GET',
      url: '/api/public-toilet-audit-network/reviews',
      headers: { authorization: 'Bearer citizenAdminEmail' },

    }, cit);
    expect(cit.statusCode).toBe(403);

    // 403 scoped admin reviewing outside jurisdiction
    const cross = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/review',
      headers: { authorization: 'Bearer scopedMH' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        action: REVIEW_ACTIONS.APPROVE,
        reason: 'Cross-jurisdiction attempt.',
        expectedRevision: 1,
      },
    }, cross);
    expect(cross.statusCode).toBe(403);

    // 400 future lastVerifiedDate relative to injected clock
    const futureDate = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/review',
      headers: { authorization: 'Bearer globalAdmin' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        action: REVIEW_ACTIONS.APPROVE,
        reason: 'Future date relative to injected clock.',
        lastVerifiedDate: '2026-12-25',
        expectedRevision: 1,
      },
    }, futureDate);
    expect(futureDate.statusCode).toBe(400);

    // Seed correction in KA and MH to verify /reviews scoping
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: {},
      body: {
        recordId: 'PTA-KA-BBMP-001',
        reasonCode: 'stale_source_url',
        summary: 'KA correction for scoping verification.',
      },
    }, makeRes());
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/corrections',
      headers: {},
      body: {
        recordId: 'PTA-MH-BMC-001',
        reasonCode: 'stale_source_url',
        summary: 'MH correction for scoping verification.',
      },
    }, makeRes());

    // Global admin approves KA record -> rev 2 + audit entry

    }, forbidden);
    expect(forbidden.statusCode).toBe(403);

    // Scoped admin cannot review another jurisdiction -> 403
    const wrongJurisdiction = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/review',
      headers: { authorization: 'Bearer scopedAdmin' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        action: REVIEW_ACTIONS.APPROVE,
        reason: 'Trying to approve Bengaluru from Mumbai scope.',
        expectedRevision: 1,
      },
    }, wrongJurisdiction);
    expect(wrongJurisdiction.statusCode).toBe(403);

    // Global admin approves conflicting BBMP record -> 200 rev 2 + audit entry

    const approved = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/review',
      headers: { authorization: 'Bearer globalAdmin' },
      body: {
        recordId: 'PTA-KA-BBMP-001',
        action: REVIEW_ACTIONS.APPROVE,

        reason: 'Verified active BBMP circular URL.',

        reason: 'Verified active municipal portal URL from published circular.',

        lastVerifiedDate: '2026-12-20',
        expectedRevision: 1,
      },
    }, approved);
    expect(approved.statusCode).toBe(200);
    expect(approved.body.review.revision).toBe(2);
    expect(approved.body.auditEntry.reviewerRef).toMatch(/^rev-[a-f0-9]{12}$/);


    // 409 optimistic concurrency conflict on stale expectedRevision

    // Stale expectedRevision -> 409 conflict

    const conflict = makeRes();
    await handler({
      method: 'POST',
      url: '/api/public-toilet-audit-network/review',
      headers: { authorization: 'Bearer globalAdmin' },
      body: {
        recordId: 'PTA-KA-BBMP-001',

        action: REVIEW_ACTIONS.MARK_NEEDS_VERIFICATION,

        action: REVIEW_ACTIONS.MARK_NEEDS_CORRECTION,

        reason: 'Stale client revision attempt.',
        expectedRevision: 1,
      },
    }, conflict);
    expect(conflict.statusCode).toBe(409);


    // Scoped MH admin MUST only see MH records, MH corrections, and ZERO KA audit entries
    const mhReviews = makeRes();
    await handler({
      method: 'GET',
      url: '/api/public-toilet-audit-network/reviews',
      headers: { authorization: 'Bearer scopedMH' },
    }, mhReviews);
    expect(mhReviews.statusCode).toBe(200);
    expect(mhReviews.body.records.every((r) => r.jurisdictionCode === 'IN-MH-BMC')).toBe(true);
    expect(mhReviews.body.pendingCorrections.every((c) => c.recordId === 'PTA-MH-BMC-001')).toBe(true);

    const mhAudit = makeRes();
    await handler({
      method: 'GET',
      url: '/api/public-toilet-audit-network/audit',
      headers: { authorization: 'Bearer scopedMH' },
    }, mhAudit);
    expect(mhAudit.statusCode).toBe(200);
    expect(mhAudit.body.entries).toHaveLength(0);

    // Global admin sees the KA audit entry
    const globalAudit = makeRes();

    // Audit trail returns pseudonymous record change
    const audit = makeRes();

    await handler({
      method: 'GET',
      url: '/api/public-toilet-audit-network/audit',
      headers: { authorization: 'Bearer globalAdmin' },

    }, globalAudit);
    expect(globalAudit.statusCode).toBe(200);
    expect(globalAudit.body.entries).toHaveLength(1);
    expect(globalAudit.body.entries[0].recordId).toBe('PTA-KA-BBMP-001');

    // 405 & 404
    const badMethod = makeRes();
    await handler({ method: 'DELETE', url: '/api/public-toilet-audit-network', headers: {} }, badMethod);
    expect(badMethod.statusCode).toBe(405);
    expect(badMethod.headers.Allow).toBe('GET, POST');

    const notFound = makeRes();
    await handler({ method: 'GET', url: '/api/public-toilet-audit-network/unknown', headers: {} }, notFound);
    expect(notFound.statusCode).toBe(404);

    }, audit);
    expect(audit.statusCode).toBe(200);
    expect(audit.body.entries).toHaveLength(1);
    expect(audit.body.entries[0].recordId).toBe('PTA-KA-BBMP-001');

  });
});
