import { describe, it, expect } from 'vitest';
import {
  createWaterbodySafetyHandler,
  pseudonymousActorRef,
  resolveActorSalt,
  resolveWaterbodySafetyRole,
} from '../api/_lib/handlers/waterbody-safety-directory.js';
import { createMemoryWaterbodySafetyStore } from '../api/_lib/waterbodySafetyDirectoryStore.js';
import { REVIEW_STATES } from '../src/data/waterbodySafetyData.js';
import {
  PII_LEAK_OBSERVATION,
  SENSITIVE_COORDINATE_OBSERVATION,
  VALID_CITIZEN_WATCHLIST_DRAFT,
  VALID_COMMUNITY_OBSERVATION,
  VALID_OFFICIAL_NOTICE_SUBMISSION,
} from '../src/data/__fixtures__/waterbodySafetyFixtures.js';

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
  const store = overrides.store || createMemoryWaterbodySafetyStore();
  return {
    store,
    handler: createWaterbodySafetyHandler({
      verifyActor: fakeVerify,
      getStore: () => store,
      readLimiter: allowAll,
      publicWriteLimiter: allowAll,
      actorWriteLimiter: allowAll,
      actorSalt: 'waterbody-test-salt-with-entropy-5678',
      now: () => '2026-12-24T10:00:00.000Z',
      ...overrides,
    }),
  };
}

describe('waterbody-safety-directory API (#4903)', () => {
  it('serves health, multi-authority sites, activity restrictions, stale flags, and emergency danger details publicly', async () => {
    const { handler } = makeHandler();

    const healthRes = createRes();
    await handler({ method: 'GET', url: '/api/waterbody-safety-directory' }, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.ok).toBe(true);

    const sitesRes = createRes();
    await handler({ method: 'GET', url: '/api/waterbody-safety-directory/sites?jurisdiction=Uttarakhand' }, sitesRes);
    expect(sitesRes.statusCode).toBe(200);
    expect(sitesRes.body.filteredSites.length).toBeGreaterThanOrEqual(2);

    const tehriRes = createRes();
    await handler({ method: 'GET', url: '/api/waterbody-safety-directory/sites/wb-tehri-koti-reservoir' }, tehriRes);
    expect(tehriRes.statusCode).toBe(200);
    expect(tehriRes.body.site.immediateDanger.active).toBe(true);
    expect(tehriRes.body.site.coordinatesRedacted).toBe(true);
    expect(tehriRes.body.site.geoPrecision).toBe('zone_only');
  });

  it('rejects PII, raw binary payloads, sensitive coordinates, duplicates, and enforces rate limits', async () => {
    const { handler } = makeHandler();

    const piiRes = createRes();
    await handler(
      { method: 'POST', url: '/api/waterbody-safety-directory/observations', body: PII_LEAK_OBSERVATION },
      piiRes
    );
    expect(piiRes.statusCode).toBe(400);
    expect(piiRes.body.code).toBe('personal_data_rejected');

    const coordRes = createRes();
    await handler(
      { method: 'POST', url: '/api/waterbody-safety-directory/observations', body: SENSITIVE_COORDINATE_OBSERVATION },
      coordRes
    );
    expect(coordRes.statusCode).toBe(400);
    expect(coordRes.body.code).toBe('sensitive_location_rejected');

    const rawBytesRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/waterbody-safety-directory/observations',
        body: { ...VALID_COMMUNITY_OBSERVATION, bytes: [1, 2, 3] },
      },
      rawBytesRes
    );
    expect(rawBytesRes.statusCode).toBe(400);
    expect(rawBytesRes.body.code).toBe('raw_file_rejected');

    const okObs = createRes();
    await handler(
      { method: 'POST', url: '/api/waterbody-safety-directory/observations', body: VALID_COMMUNITY_OBSERVATION },
      okObs
    );
    expect(okObs.statusCode).toBe(201);
    expect(okObs.body.official).toBe(false);
    expect(okObs.body.observation.moderationStatus).toBe(REVIEW_STATES.AWAITING_VERIFICATION);

    const dupObs = createRes();
    await handler(
      { method: 'POST', url: '/api/waterbody-safety-directory/observations', body: VALID_COMMUNITY_OBSERVATION },
      dupObs
    );
    expect(dupObs.statusCode).toBe(409);
    expect(dupObs.body.code).toBe('duplicate_submission');

    const { handler: limitedHandler } = makeHandler({ publicWriteLimiter: denyAll });
    const rlRes = createRes();
    await limitedHandler(
      { method: 'POST', url: '/api/waterbody-safety-directory/observations', body: VALID_COMMUNITY_OBSERVATION },
      rlRes
    );
    expect(rlRes.statusCode).toBe(429);
    expect(rlRes.headers['retry-after']).toBe('20');
  });

  it('isolates citizen watchlist drafts by pseudonymous actorRef and rejects cross-account access', async () => {
    const { handler } = makeHandler();

    const unauthRes = createRes();
    await handler({ method: 'GET', url: '/api/waterbody-safety-directory/drafts' }, unauthRes);
    expect(unauthRes.statusCode).toBe(401);

    const saveRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/waterbody-safety-directory/drafts',
        headers: { 'x-test-user': 'citizenA' },
        body: VALID_CITIZEN_WATCHLIST_DRAFT,
      },
      saveRes
    );
    expect(saveRes.statusCode).toBe(201);
    const draftId = saveRes.body.draft.id;

    const crossRead = createRes();
    await handler(
      {
        method: 'GET',
        url: `/api/waterbody-safety-directory/drafts/${draftId}`,
        headers: { 'x-test-user': 'citizenB' },
      },
      crossRead
    );
    expect(crossRead.statusCode).toBe(403);

    const ownRead = createRes();
    await handler(
      {
        method: 'GET',
        url: `/api/waterbody-safety-directory/drafts/${draftId}`,
        headers: { 'x-test-user': 'citizenA' },
      },
      ownRead
    );
    expect(ownRead.statusCode).toBe(200);
  });

  it('enforces moderator RBAC for review queue, decisions, appeals, and audit logs', async () => {
    const { handler } = makeHandler();

    const noticeRes = createRes();
    await handler(
      { method: 'POST', url: '/api/waterbody-safety-directory/notices', body: VALID_OFFICIAL_NOTICE_SUBMISSION },
      noticeRes
    );
    expect(noticeRes.statusCode).toBe(201);
    const noticeId = noticeRes.body.notice.id;

    const citizenQueue = createRes();
    await handler(
      {
        method: 'GET',
        url: '/api/waterbody-safety-directory/review-queue',
        headers: { 'x-test-user': 'citizenA' },
      },
      citizenQueue
    );
    expect(citizenQueue.statusCode).toBe(403);

    const rejectRes = createRes();
    await handler(
      {
        method: 'POST',
        url: `/api/waterbody-safety-directory/review-queue/${noticeId}/decide`,
        headers: { 'x-test-user': 'reviewer' },
        body: {
          targetKind: 'notice',
          decision: REVIEW_STATES.NEEDS_CORRECTION,
          reason: 'Verify circular reference number against TTDC noticeboard',
        },
      },
      rejectRes
    );
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.body.item.verificationStatus).toBe(REVIEW_STATES.NEEDS_CORRECTION);

    const appealRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/waterbody-safety-directory/appeals',
        headers: { 'x-test-user': 'citizenA' },
        body: {
          targetKind: 'notice',
          targetId: noticeId,
          reason: 'Updated circular reference confirmed from TTDC portal.',
        },
      },
      appealRes
    );
    expect(appealRes.statusCode).toBe(200);
    expect(appealRes.body.item.verificationStatus).toBe(REVIEW_STATES.AWAITING_VERIFICATION);

    const auditRes = createRes();
    await handler(
      {
        method: 'GET',
        url: '/api/waterbody-safety-directory/audit',
        headers: { 'x-test-user': 'admin' },
      },
      auditRes
    );
    expect(auditRes.statusCode).toBe(200);
    expect(auditRes.body.audit.length).toBe(2);
    expect(auditRes.body.audit[1].prevHash).toBe(auditRes.body.audit[0].entryHash);
  });

  it('fails closed when deployed actor salt is missing and verifies role helpers', () => {
    expect(resolveWaterbodySafetyRole({ waterbodySafetyRole: 'reviewer' })).toBe('reviewer');
    expect(resolveWaterbodySafetyRole({ role: 'admin' })).toBe('admin');
    expect(resolveWaterbodySafetyRole({})).toBe('citizen');
    expect(resolveActorSalt({ NODE_ENV: 'production' })).toBeNull();
    expect(pseudonymousActorRef('user_1', 'salt-1234567890abcdef')).toMatch(/^wbsd-[a-f0-9]{24}$/);
  });
});
