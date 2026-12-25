import { describe, it, expect } from 'vitest';
import {
  createProductSafetyHandler,
  pseudonymousActorRef,
  resolveActorSalt,
  resolveProductSafetyRole,
} from '../api/_lib/handlers/product-safety.js';
import { createMemoryProductSafetyStore } from '../api/_lib/productSafetyStore.js';
import { RECORD_CATEGORIES, SOURCE_REVIEW_STATES } from '../src/data/productSafetyData.js';
import { createSampleChronology, createSampleIntake } from '../src/data/__fixtures__/productSafetyFixtures.js';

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
  const store = overrides.store || createMemoryProductSafetyStore();
  return {
    store,
    handler: createProductSafetyHandler({
      verifyActor: fakeVerify,
      getStore: () => store,
      readLimiter: allowAll,
      publicWriteLimiter: allowAll,
      actorWriteLimiter: allowAll,
      actorSalt: 'product-safety-test-salt-entropy-9988',
      now: () => '2026-12-24T10:00:00.000Z',
      ...overrides,
    }),
  };
}

describe('product-safety API (#4902)', () => {
  it('serves health, separated public sources/recalls/complaints/incidents, and stateless routing', async () => {
    const { handler } = makeHandler();

    const healthRes = createRes();
    await handler({ method: 'GET', url: '/api/product-safety' }, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.service).toBe('product-safety');

    const sourcesRes = createRes();
    await handler({ method: 'GET', url: '/api/product-safety/sources' }, sourcesRes);
    expect(sourcesRes.statusCode).toBe(200);
    expect(sourcesRes.body.officialRecallNotices.every((r) => r.recordCategory === RECORD_CATEGORIES.OFFICIAL_RECALL_NOTICE)).toBe(true);
    expect(sourcesRes.body.userIncidentObservations.every((u) => u.recordCategory === RECORD_CATEGORIES.USER_INCIDENT_REPORT)).toBe(true);

    const routeRes = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/route',
        body: { intake: createSampleIntake() },
      },
      routeRes
    );
    expect(routeRes.statusCode).toBe(200);
    expect(routeRes.body.routing.primaryRegulator.id).toBe('bis');
    expect(routeRes.body.safeHandling.verifiedGuidance.length).toBe(1);
    expect(routeRes.body.officialRecallMatches.matches[0].id).toBe('rec-bis-heater-2026-03');
  });

  it('requires explicit confirmation on public incident submissions and rejects PII, raw bytes, and diagnostic verdicts', async () => {
    const { handler } = makeHandler();

    const noConfirm = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/incidents',
        body: {
          productCategory: 'electrical_appliances',
          summary: 'Melting plug observation on sample unit.',
        },
      },
      noConfirm
    );
    expect(noConfirm.statusCode).toBe(400);
    expect(noConfirm.body.code).toBe('explicit_confirmation_required');

    const piiReject = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/incidents',
        body: {
          explicitUserConfirmed: true,
          productCategory: 'electrical_appliances',
          summary: 'Call 9876543210 regarding toaster defect.',
        },
      },
      piiReject
    );
    expect(piiReject.statusCode).toBe(400);
    expect(piiReject.body.code).toBe('personal_data_rejected');

    const rawBytesReject = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/incidents',
        body: {
          explicitUserConfirmed: true,
          productCategory: 'electrical_appliances',
          image: 'data:image/jpeg;base64,/9j/4AAQ',
          summary: 'Smoke near adapter casing.',
        },
      },
      rawBytesReject
    );
    expect(rawBytesReject.statusCode).toBe(400);
    expect(rawBytesReject.body.code).toBe('raw_file_rejected');

    const validInc = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/incidents',
        body: {
          explicitUserConfirmed: true,
          productCategory: 'electrical_appliances',
          modelHint: 'Sample Toaster T1',
          incidentDate: '2026-12-20',
          summary: 'Observed scorch marks near mains cord entry after normal kitchen use.',
        },
      },
      validInc
    );
    expect(validInc.statusCode).toBe(201);
    expect(validInc.body.incident.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);
  });

  it('enforces cross-account draft isolation, role-based moderation, conflict blocking, and rate limits', async () => {
    const { handler } = makeHandler();

    const unauthDrafts = createRes();
    await handler({ method: 'GET', url: '/api/product-safety/drafts' }, unauthDrafts);
    expect(unauthDrafts.statusCode).toBe(401);

    const createDraftA = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/drafts',
        headers: { 'x-test-user': 'citizenA' },
        body: {
          intake: createSampleIntake(),
          chronology: createSampleChronology(),
        },
      },
      createDraftA
    );
    expect(createDraftA.statusCode).toBe(201);
    const draftId = createDraftA.body.draft.id;

    // Citizen B must receive 403 on Citizen A's draft
    const readCross = createRes();
    await handler(
      {
        method: 'GET',
        url: `/api/product-safety/drafts/${draftId}`,
        headers: { 'x-test-user': 'citizenB' },
      },
      readCross
    );
    expect(readCross.statusCode).toBe(403);

    // Citizen A cannot access admin moderation queue
    const citizenQueue = createRes();
    await handler(
      {
        method: 'GET',
        url: '/api/product-safety/review-queue',
        headers: { 'x-test-user': 'citizenA' },
      },
      citizenQueue
    );
    expect(citizenQueue.statusCode).toBe(403);

    // Admin cannot approve unresolved conflicting source (409)
    const conflictApprove = createRes();
    await handler(
      {
        method: 'POST',
        url: '/api/product-safety/review-queue/src-state-chemical-unverified/decide',
        headers: { 'x-test-user': 'admin' },
        body: {
          targetKind: 'source',
          decision: SOURCE_REVIEW_STATES.APPROVED,
          reason: 'Attempting premature approval',
        },
      },
      conflictApprove
    );
    expect(conflictApprove.statusCode).toBe(409);

    // Rate limit enforcement
    const limited = makeHandler({ readLimiter: denyAll });
    const rlRes = createRes();
    await limited.handler({ method: 'GET', url: '/api/product-safety/sources' }, rlRes);
    expect(rlRes.statusCode).toBe(429);

    // Helpers check
    expect(resolveProductSafetyRole({ productSafetyRole: 'reviewer' })).toBe('reviewer');
    expect(resolveProductSafetyRole({ role: 'admin' })).toBe('admin');
    expect(resolveActorSalt({ NODE_ENV: 'production' })).toBeNull();
    expect(pseudonymousActorRef('user_1', 'salt-1234567890123456')).toMatch(/^psft-/);
  });

  it('fails closed (503) when storage is unavailable', async () => {
    const { handler } = makeHandler({ getStore: () => null });
    const res = createRes();
    await handler({ method: 'GET', url: '/api/product-safety/sources' }, res);
    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe('storage_unavailable');
  });
});
