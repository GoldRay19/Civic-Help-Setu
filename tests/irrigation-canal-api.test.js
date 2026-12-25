import { describe, it, expect } from 'vitest';
import {
  createIrrigationCanalHandler,
  pseudonymousActorRef,
  resolveActorSalt,
  resolveIrrigationCanalRole,
} from '../api/_lib/handlers/irrigation-canal.js';
import { createMemoryIrrigationCanalStore } from '../api/_lib/irrigationCanalStore.js';
import { SOURCE_REVIEW_STATES } from '../src/data/irrigationCanalData.js';
import {
  VALID_GRIEVANCE_INTAKE,
  VALID_PUBLIC_SCHEDULE_RECORD,
} from '../src/data/__fixtures__/irrigationCanalFixtures.js';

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
  const store = overrides.store || createMemoryIrrigationCanalStore();
  return {
    store,
    handler: createIrrigationCanalHandler({
      verifyActor: fakeVerify,
      getStore: () => store,
      readLimiter: allowAll,
      publicWriteLimiter: allowAll,
      actorWriteLimiter: allowAll,
      actorSalt: 'irrigation-canal-test-salt-with-entropy-5678',
      now: () => '2026-12-23T10:00:00.000Z',
      ...overrides,
    }),
  };
}

describe('irrigation-canal API (#4343)', () => {
  it('serves health, public sources/records, and stateless grievance evaluation without sign-in', async () => {
    const { handler } = makeHandler();

    const healthRes = createRes();
    await handler({ method: 'GET', url: '/api/irrigation-canal' }, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.ok).toBe(true);

    const sourcesRes = createRes();
    await handler({ method: 'GET', url: '/api/irrigation-canal/sources' }, sourcesRes);
    expect(sourcesRes.statusCode).toBe(200);
    expect(sourcesRes.body.sources.length).toBeGreaterThan(0);
    expect(sourcesRes.body.records.length).toBeGreaterThan(0);

    const evalRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/evaluate',
        body: {
          intake: VALID_GRIEVANCE_INTAKE,
          filters: { jurisdiction: 'Maharashtra' },
        },
      },
      evalRes
    );
    expect(evalRes.statusCode).toBe(200);
    expect(evalRes.body.preparation.noticeWindowMet).toBe(true);
    expect(evalRes.body.workspace.records.length).toBeGreaterThan(0);
  });

  it('rejects PII, raw file bytes, duplicate submissions, and enforces rate limits', async () => {
    const { handler } = makeHandler();

    const piiRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/submissions',
        body: {
          sourceId: 'src-mh-mwr-act-2017',
          reportedIssue: 'Secretary Aadhaar 1234 5678 9012 posted publicly',
        },
      },
      piiRes
    );
    expect(piiRes.statusCode).toBe(400);
    expect(piiRes.body.code).toBe('personal_data_rejected');

    const rawBytesRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/records',
        body: {
          ...VALID_PUBLIC_SCHEDULE_RECORD,
          bytes: [1, 2, 3],
        },
      },
      rawBytesRes
    );
    expect(rawBytesRes.statusCode).toBe(400);
    expect(rawBytesRes.body.code).toBe('raw_file_rejected');

    // Public record submission & duplicate suppression
    const recRes1 = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/records',
        body: VALID_PUBLIC_SCHEDULE_RECORD,
      },
      recRes1
    );
    expect(recRes1.statusCode).toBe(201);
    expect(recRes1.body.record.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const recRes2 = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/records',
        body: VALID_PUBLIC_SCHEDULE_RECORD,
      },
      recRes2
    );
    expect(recRes2.statusCode).toBe(409);

    const limited = makeHandler({ publicWriteLimiter: denyAll }).handler;
    const rateRes = createRes();
    await limited(
      {
        method: 'POST',
        url: '/api/irrigation-canal/submissions',
        body: {
          sourceId: 'src-mh-mwr-act-2017',
          reportedIssue: 'Check updated circular number for canal audit filing.',
        },
      },
      rateRes
    );
    expect(rateRes.statusCode).toBe(429);
    expect(rateRes.headers['retry-after']).toBe('20');
  });

  it('isolates private drafts strictly per account and blocks cross-account read/write/delete', async () => {
    const { handler } = makeHandler();

    const unauthRes = createRes();
    await handler({ method: 'GET', url: '/api/irrigation-canal/drafts' }, unauthRes);
    expect(unauthRes.statusCode).toBe(401);

    const saveA = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/drafts',
        headers: { 'x-test-user': 'citizenA' },
        body: {
          intake: VALID_GRIEVANCE_INTAKE,
          checkedItemIds: ['chk_canal_roster'],
          summaryDraft: 'Citizen A private Irrigation Authority draft',
        },
      },
      saveA
    );
    expect(saveA.statusCode).toBe(201);
    const draftId = saveA.body.draft.id;

    // Citizen B sees zero drafts and cannot read, overwrite, or delete Citizen A's draft
    const listB = createRes();
    await handler(
      { method: 'GET', url: '/api/irrigation-canal/drafts', headers: { 'x-test-user': 'citizenB' } },
      listB
    );
    expect(listB.statusCode).toBe(200);
    expect(listB.body.drafts).toEqual([]);

    const readB = createRes();
    await handler(
      { method: 'GET', url: `/api/irrigation-canal/drafts/${draftId}`, headers: { 'x-test-user': 'citizenB' } },
      readB
    );
    expect(readB.statusCode).toBe(403);

    const overwriteB = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/drafts',
        headers: { 'x-test-user': 'citizenB' },
        body: { id: draftId, intake: VALID_GRIEVANCE_INTAKE, summaryDraft: 'Hijack attempt' },
      },
      overwriteB
    );
    expect(overwriteB.statusCode).toBe(403);

    const deleteB = createRes();
    await handler(
      { method: 'DELETE', url: `/api/irrigation-canal/drafts/${draftId}`, headers: { 'x-test-user': 'citizenB' } },
      deleteB
    );
    expect(deleteB.statusCode).toBe(403);

    const deleteA = createRes();
    await handler(
      { method: 'DELETE', url: `/api/irrigation-canal/drafts/${draftId}`, headers: { 'x-test-user': 'citizenA' } },
      deleteA
    );
    expect(deleteA.statusCode).toBe(200);
  });

  it('enforces backend RBAC for review queue, moderation transitions, appeals, and audit logs', async () => {
    const { handler } = makeHandler();

    const subRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/submissions',
        body: {
          sourceId: 'src-mh-mwr-act-2017',
          reportedIssue: 'Verify revised copy fee schedule under state rules.',
        },
      },
      subRes
    );
    expect(subRes.statusCode).toBe(201);
    const subId = subRes.body.submission.id;

    // Citizen cannot access moderation queue or audit log
    const citQueue = createRes();
    await handler(
      { method: 'GET', url: '/api/irrigation-canal/review-queue', headers: { 'x-test-user': 'citizenA' } },
      citQueue
    );
    expect(citQueue.statusCode).toBe(403);

    const citAudit = createRes();
    await handler(
      { method: 'GET', url: '/api/irrigation-canal/audit', headers: { 'x-test-user': 'citizenA' } },
      citAudit
    );
    expect(citAudit.statusCode).toBe(403);

    // Unresolved conflict blocks approval (409)
    const conflictApprove = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/review-queue/src-mh-rotation-guideline-conflict/decide',
        headers: { 'x-test-user': 'reviewer' },
        body: { targetKind: 'source', decision: SOURCE_REVIEW_STATES.APPROVED, reason: 'Attempt without resolving conflict' },
      },
      conflictApprove
    );
    expect(conflictApprove.statusCode).toBe(409);

    // Reviewer rejects submission, citizen appeals it back to awaiting_verification, admin audits
    const rejectRes = createRes();
    await handler(
      {
        method: 'POST',
        url: `/api/irrigation-canal/review-queue/${subId}/decide`,
        headers: { 'x-test-user': 'reviewer' },
        body: { targetKind: 'submission', decision: SOURCE_REVIEW_STATES.REJECTED, reason: 'Needs official circular number.' },
      },
      rejectRes
    );
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.body.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.REJECTED);

    const appealRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/irrigation-canal/appeals',
        headers: { 'x-test-user': 'citizenA' },
        body: { targetKind: 'submission', targetId: subId, reason: 'Added Gazette notification date and MahaSahakar link.' },
      },
      appealRes
    );
    expect(appealRes.statusCode).toBe(200);
    expect(appealRes.body.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const adminAudit = createRes();
    await handler(
      { method: 'GET', url: '/api/irrigation-canal/audit', headers: { 'x-test-user': 'admin' } },
      adminAudit
    );
    expect(adminAudit.statusCode).toBe(200);
    expect(adminAudit.body.audit.length).toBeGreaterThanOrEqual(3);
  });

  it('resolves role & actor salt securely and fails closed in production without salt', () => {
    expect(resolveIrrigationCanalRole({ role: 'admin' })).toBe('admin');
    expect(resolveIrrigationCanalRole({ irrigationCanalRole: 'reviewer' })).toBe('reviewer');
    expect(resolveIrrigationCanalRole({ role: 'moderator' })).toBe('citizen');

    expect(resolveActorSalt({ NODE_ENV: 'production' })).toBeNull();
    expect(resolveActorSalt({ NODE_ENV: 'production', IRRIGATION_CANAL_ACTOR_SALT: 'long-production-salt-value-1234' })).toBe('long-production-salt-value-1234');
    expect(pseudonymousActorRef('user_1', 'salt')).toMatch(/^canl-[a-f0-9]{24}$/);
  });
});
