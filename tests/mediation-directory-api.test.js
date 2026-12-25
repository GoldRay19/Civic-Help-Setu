import { describe, it, expect } from 'vitest';
import {
  createMediationDirectoryHandler,
  pseudonymousActorRef,
  resolveActorSalt,
  resolveMediationDirectoryRole,
} from '../api/_lib/handlers/mediation-directory.js';
import { createMemoryMediationDirectoryStore } from '../api/_lib/mediationDirectoryStore.js';
import { SOURCE_REVIEW_STATES } from '../src/data/mediationDirectoryData.js';
import {
  PII_LEAK_TEXT,
  URGENT_SAFETY_TRIAGE_INPUT,
  VALID_INSTITUTION_CORRECTION,
  VALID_NEW_CENTRE_LEAD,
  VALID_SAFE_TRIAGE_INPUT,
} from '../src/data/__fixtures__/mediationDirectoryFixtures.js';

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
const denyAll = { take: () => ({ allowed: false, retryAfterSeconds: 15 }) };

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
  const store = overrides.store || createMemoryMediationDirectoryStore();
  return {
    store,
    handler: createMediationDirectoryHandler({
      verifyActor: fakeVerify,
      getStore: () => store,
      readLimiter: allowAll,
      publicWriteLimiter: allowAll,
      actorWriteLimiter: allowAll,
      actorSalt: 'mediation-test-salt-with-entropy-5678',
      now: () => '2026-12-24T10:00:00.000Z',
      ...overrides,
    }),
  };
}

describe('mediation-directory API (#4905)', () => {
  it('serves health, directory search, and safety-first non-binding triage without sign-in', async () => {
    const { handler } = makeHandler();

    const healthRes = createRes();
    await handler({ method: 'GET', url: '/api/mediation-directory' }, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.ok).toBe(true);

    const listRes = createRes();
    await handler(
      { method: 'GET', url: '/api/mediation-directory/centres', query: { jurisdiction: 'Delhi' } },
      listRes
    );
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.centres.length).toBeGreaterThan(0);

    const safeTriageRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/triage',
        body: { triageInput: VALID_SAFE_TRIAGE_INPUT },
      },
      safeTriageRes
    );
    expect(safeTriageRes.statusCode).toBe(200);
    expect(safeTriageRes.body.triage.suitabilityDeterminedBy).toBe('COMPETENT_SERVICE_PROVIDER');
    expect(safeTriageRes.body.triage.decidesLegalRightsOrOutcome).toBe(false);

    const urgentRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/triage',
        body: { triageInput: URGENT_SAFETY_TRIAGE_INPUT },
      },
      urgentRes
    );
    expect(urgentRes.statusCode).toBe(200);
    expect(urgentRes.body.triage.triageOutcome).toBe('URGENT_SAFETY_EXCLUSION');
    expect(urgentRes.body.triage.routeToRoutineMediation).toBe(false);
    expect(urgentRes.body.triage.matchingCentres).toEqual([]);
  });

  it('rejects PII, raw file data URLs, duplicate corrections, and enforces rate limits', async () => {
    const { handler } = makeHandler();

    const piiRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/corrections',
        body: { centreId: 'mc-nalsa-adr-national', reportedIssue: PII_LEAK_TEXT },
      },
      piiRes
    );
    expect(piiRes.statusCode).toBe(400);
    expect(piiRes.body.code).toBe('personal_data_rejected');

    const rawRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/corrections',
        body: { centreId: 'mc-nalsa-adr-national', attachment: 'data:image/png;base64,AAAA' },
      },
      rawRes
    );
    expect(rawRes.statusCode).toBe(400);
    expect(rawRes.body.code).toBe('raw_file_rejected');

    const okCorr = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/corrections',
        body: VALID_INSTITUTION_CORRECTION,
      },
      okCorr
    );
    expect(okCorr.statusCode).toBe(201);
    expect(okCorr.body.correction.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const dupCorr = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/corrections',
        body: VALID_INSTITUTION_CORRECTION,
      },
      dupCorr
    );
    expect(dupCorr.statusCode).toBe(409);

    const { handler: limitedHandler } = makeHandler({ publicWriteLimiter: denyAll });
    const limitedRes = createRes();
    await limitedHandler(
      {
        method: 'POST',
        url: '/api/mediation-directory/centres',
        body: VALID_NEW_CENTRE_LEAD,
      },
      limitedRes
    );
    expect(limitedRes.statusCode).toBe(429);
    expect(limitedRes.headers['retry-after']).toBe('15');
  });

  it('isolates authenticated citizen drafts (403 cross-account) and enforces RBAC on review queue & audit', async () => {
    const { handler } = makeHandler();

    const saveA = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/drafts',
        headers: { 'x-test-user': 'citizenA' },
        body: {
          triageInput: VALID_SAFE_TRIAGE_INPUT,
          checkedItemIds: ['prep_timeline'],
          privateNotes: 'Prepared timeline copy.',
        },
      },
      saveA
    );
    expect(saveA.statusCode).toBe(201);
    const draftId = saveA.body.draft.id;

    const readB = createRes();
    await handler(
      {
        method: 'GET',
        url: `/api/mediation-directory/drafts/${draftId}`,
        headers: { 'x-test-user': 'citizenB' },
      },
      readB
    );
    expect(readB.statusCode).toBe(403);

    const citizenMod = createRes();
    await handler(
      {
        method: 'GET',
        url: '/api/mediation-directory/review-queue',
        headers: { 'x-test-user': 'citizenA' },
      },
      citizenMod
    );
    expect(citizenMod.statusCode).toBe(403);

    const conflictApprove = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/mediation-directory/review-queue/mc-wb-slsa-conflicting-draft/decide',
        headers: { 'x-test-user': 'reviewer' },
        body: {
          targetKind: 'centre',
          decision: 'approved',
          reason: 'Attempting to approve unresolved conflict',
        },
      },
      conflictApprove
    );
    expect(conflictApprove.statusCode).toBe(409);

    const auditRes = createRes();
    await handler(
      {
        method: 'GET',
        url: '/api/mediation-directory/audit',
        headers: { 'x-test-user': 'admin' },
      },
      auditRes
    );
    expect(auditRes.statusCode).toBe(200);
    expect(Array.isArray(auditRes.body.audit)).toBe(true);
  });

  it('fails closed in deployed env without salt or storage and resolves roles safely', async () => {
    expect(resolveMediationDirectoryRole({ mediationDirectoryRole: 'reviewer' })).toBe('reviewer');
    expect(resolveMediationDirectoryRole({ role: 'admin' })).toBe('admin');
    expect(resolveMediationDirectoryRole({ role: 'unknown' })).toBe('citizen');
    expect(resolveActorSalt({ NODE_ENV: 'production' })).toBeNull();
    expect(pseudonymousActorRef('u1', 'salt-1234567890123456')).toMatch(/^med-[a-f0-9]{24}$/);

    const { handler: noStoreHandler } = makeHandler({ getStore: () => null });
    const unavailableRes = createRes();
    await noStoreHandler({ method: 'GET', url: '/api/mediation-directory/centres' }, unavailableRes);
    expect(unavailableRes.statusCode).toBe(503);
    expect(unavailableRes.body.code).toBe('storage_unavailable');
  });
});
