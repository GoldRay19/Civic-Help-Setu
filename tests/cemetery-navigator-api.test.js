import { describe, it, expect } from 'vitest';
import {
  createCemeteryNavigatorHandler,
  pseudonymousActorRef,
  resolveActorSalt,
  resolveCemeteryNavigatorRole,
} from '../api/_lib/handlers/cemetery-navigator.js';
import { createMemoryCemeteryNavigatorStore } from '../api/_lib/cemeteryNavigatorStore.js';
import { SOURCE_REVIEW_STATES } from '../src/data/cemeteryNavigatorData.js';
import {
  FORBIDDEN_TITLE_PAYLOAD,
  PII_DECEASED_LEAK_PAYLOADS,
  UNKNOWN_LOCAL_PROCEDURE_INPUT,
  VALID_PLOT_ENQUIRY_INPUT,
  VALID_PUBLIC_RULE_SUBMISSION,
} from '../src/data/__fixtures__/cemeteryNavigatorFixtures.js';

const USERS = Object.freeze({
  citizenA: { actorId: 'user_CitizenA', role: 'citizen' },
  citizenB: { actorId: 'user_CitizenB', role: 'citizen' },
  reviewer: { actorId: 'user_Reviewer', role: 'reviewer' },
  admin: { actorId: 'user_Admin', role: 'admin' },
});

const fakeVerify = async (req) => {
  const key = req.headers?.['x-test-user'];
  const user = USERS[key];
  return user
    ? { ok: true, ...user }
    : { ok: false, status: 401, code: 'unauthenticated', error: 'Sign in required.' };
};

const allowAll = { take: () => ({ allowed: true, retryAfterSeconds: 0 }) };
const denyAll = { take: () => ({ allowed: false, retryAfterSeconds: 20 }) };

function createRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeHandler(overrides = {}) {
  const store = overrides.store || createMemoryCemeteryNavigatorStore();
  return {
    store,
    handler: createCemeteryNavigatorHandler({
      verifyActor: fakeVerify,
      getStore: () => store,
      readLimiter: allowAll,
      publicWriteLimiter: allowAll,
      actorWriteLimiter: allowAll,
      actorSalt: 'cemetery-test-salt-with-sufficient-entropy-1234',
      now: () => '2026-12-24T10:00:00.000Z',
      ...overrides,
    }),
  };
}

describe('cemetery-navigator API (#4901)', () => {
  it('serves health, public sources/authorities/rules, and stateless evaluation without sign-in', async () => {
    const { handler } = makeHandler();

    const healthRes = createRes();
    await handler({ method: 'GET', url: '/api/cemetery-navigator' }, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.claimsOwnership).toBe(false);
    expect(healthRes.body.validatesPlotTitle).toBe(false);
    expect(healthRes.body.requiresFileUploads).toBe(false);

    const sourcesRes = createRes();
    await handler({ method: 'GET', url: '/api/cemetery-navigator/sources' }, sourcesRes);
    expect(sourcesRes.statusCode).toBe(200);
    expect(sourcesRes.body.authorities.length).toBeGreaterThan(0);
    expect(sourcesRes.body.rules.length).toBeGreaterThan(0);

    const evalRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/evaluate',
        body: { intake: VALID_PLOT_ENQUIRY_INPUT },
      },
      evalRes
    );
    expect(evalRes.statusCode).toBe(200);
    expect(evalRes.body.evaluation.authorityResolution.primaryManagingAuthority.id).toBe('auth-mcd-burial-wing');

    const unknownRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/evaluate',
        body: { intake: UNKNOWN_LOCAL_PROCEDURE_INPUT },
      },
      unknownRes
    );
    expect(unknownRes.statusCode).toBe(200);
    expect(unknownRes.body.evaluation.officialConfirmationRequired).toBe(true);
  });

  it('rejects deceased/family PII, uploads, title claims, duplicate submissions, and enforces rate limits', async () => {
    const { handler } = makeHandler();

    const piiRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/submissions',
        body: {
          sourceId: 'src-cem-mcd-register-rules',
          reportedIssue: PII_DECEASED_LEAK_PAYLOADS.deceasedName,
        },
      },
      piiRes
    );
    expect(piiRes.statusCode).toBe(400);
    expect(piiRes.body.code).toBe('personal_data_rejected');

    const titleRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/records',
        body: FORBIDDEN_TITLE_PAYLOAD,
      },
      titleRes
    );
    expect(titleRes.statusCode).toBe(400);
    expect(titleRes.body.code).toBe('title_claim_rejected');

    const uploadRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/records',
        body: {
          ...VALID_PUBLIC_RULE_SUBMISSION,
          bytes: 'data:image/png;base64,AAAA',
        },
      },
      uploadRes
    );
    expect(uploadRes.statusCode).toBe(400);
    expect(uploadRes.body.code).toBe('uploads_not_required');

    const firstRec = createRes();
    await handler(
      { method: 'POST', url: '/api/cemetery-navigator/records', body: VALID_PUBLIC_RULE_SUBMISSION },
      firstRec
    );
    expect(firstRec.statusCode).toBe(201);
    expect(firstRec.body.record.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const dupRec = createRes();
    await handler(
      { method: 'POST', url: '/api/cemetery-navigator/records', body: VALID_PUBLIC_RULE_SUBMISSION },
      dupRec
    );
    expect(dupRec.statusCode).toBe(409);

    const { handler: rateLimitedHandler } = makeHandler({ publicWriteLimiter: denyAll });
    const limitedRes = createRes();
    await rateLimitedHandler(
      { method: 'POST', url: '/api/cemetery-navigator/records', body: VALID_PUBLIC_RULE_SUBMISSION },
      limitedRes
    );
    expect(limitedRes.statusCode).toBe(429);
  });

  it('enforces authentication and strict actorRef isolation on private drafts', async () => {
    const { handler } = makeHandler();

    const unauthRes = createRes();
    await handler({ method: 'GET', url: '/api/cemetery-navigator/drafts' }, unauthRes);
    expect(unauthRes.statusCode).toBe(401);

    const createResA = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/drafts',
        headers: { 'x-test-user': 'citizenA' },
        body: { draft: VALID_PLOT_ENQUIRY_INPUT },
      },
      createResA
    );
    expect(createResA.statusCode).toBe(201);
    const draftId = createResA.body.draft.id;

    // Citizen B cannot list, read, or delete Citizen A's draft
    const listB = createRes();
    await handler(
      { method: 'GET', url: '/api/cemetery-navigator/drafts', headers: { 'x-test-user': 'citizenB' } },
      listB
    );
    expect(listB.statusCode).toBe(200);
    expect(listB.body.drafts).toHaveLength(0);

    const readB = createRes();
    await handler(
      { method: 'GET', url: `/api/cemetery-navigator/drafts/${draftId}`, headers: { 'x-test-user': 'citizenB' } },
      readB
    );
    expect(readB.statusCode).toBe(403);

    const delB = createRes();
    await handler(
      { method: 'DELETE', url: `/api/cemetery-navigator/drafts/${draftId}`, headers: { 'x-test-user': 'citizenB' } },
      delB
    );
    expect(delB.statusCode).toBe(403);

    const delA = createRes();
    await handler(
      { method: 'DELETE', url: `/api/cemetery-navigator/drafts/${draftId}`, headers: { 'x-test-user': 'citizenA' } },
      delA
    );
    expect(delA.statusCode).toBe(200);
  });

  it('enforces admin/reviewer authorization, conflict guards, and hash-chained audit logs', async () => {
    const { handler } = makeHandler();

    const citizenQueue = createRes();
    await handler(
      { method: 'GET', url: '/api/cemetery-navigator/review-queue', headers: { 'x-test-user': 'citizenA' } },
      citizenQueue
    );
    expect(citizenQueue.statusCode).toBe(403);

    const citizenAudit = createRes();
    await handler(
      { method: 'GET', url: '/api/cemetery-navigator/audit', headers: { 'x-test-user': 'citizenA' } },
      citizenAudit
    );
    expect(citizenAudit.statusCode).toBe(403);

    const conflictRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/review-queue/src-cem-bbmp-cemetery-handbook/decide',
        headers: { 'x-test-user': 'admin' },
        body: { targetKind: 'source', decision: 'approved', reason: 'Attempt to approve conflicted record' },
      },
      conflictRes
    );
    expect(conflictRes.statusCode).toBe(409);

    const okMod = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/cemetery-navigator/review-queue/src-cem-trust-unconfirmed-notice/decide',
        headers: { 'x-test-user': 'reviewer' },
        body: { targetKind: 'source', decision: 'needs_correction', reason: 'Awaiting official trust bye-laws' },
      },
      okMod
    );
    expect(okMod.statusCode).toBe(200);

    const adminAudit = createRes();
    await handler(
      { method: 'GET', url: '/api/cemetery-navigator/audit', headers: { 'x-test-user': 'admin' } },
      adminAudit
    );
    expect(adminAudit.statusCode).toBe(200);
    expect(adminAudit.body.audit).toHaveLength(1);
    expect(adminAudit.body.audit[0].entryHash).toBeTruthy();

    expect(resolveCemeteryNavigatorRole({ cemeteryNavigatorRole: 'reviewer' })).toBe('reviewer');
    expect(resolveCemeteryNavigatorRole({ role: 'admin' })).toBe('admin');
    expect(resolveActorSalt({ NODE_ENV: 'production' })).toBeNull();
    expect(pseudonymousActorRef('user-1', 'salt-1234567890123456')).toMatch(/^cem-/);
  });
});
