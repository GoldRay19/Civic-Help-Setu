import { describe, expect, it } from 'vitest';
import { createMswFacilityComplianceHandler } from '../api/_lib/handlers/msw-facility-compliance.js';
import { createRateLimiter, createSingleFlight } from '../api/_lib/abuseGuard.js';
import { MODERATION_STATES } from '../src/features/mswFacilityComplianceExplorer/constants.js';
import { INVALID_UPLOADS_FIXTURE } from '../src/features/mswFacilityComplianceExplorer/__fixtures__/complianceFixtures.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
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
  return res;
}

describe('/api/msw-facility-compliance serverless handler integration & security (#5234)', () => {
  it('returns public official disclosures while suppressing unverified observations below threshold', async () => {
    const stateStore = { observations: [], corrections: [], auditLog: [] };
    const handler = createMswFacilityComplianceHandler({
      stateStore,
      rateLimiter: createRateLimiter({ limit: 50, windowMs: 60000 }),
      singleFlight: createSingleFlight(),
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    const getRes = createMockRes();
    await handler({ method: 'GET', url: '/api/msw-facility-compliance', headers: {} }, getRes);
    expect(getRes.statusCode).toBe(200);
    expect(getRes.body.ok).toBe(true);
    expect(getRes.body.officialComplaintSubmitted).toBe(false);
    expect(getRes.body.suppressedPendingObservationCount).toBeNull();
    expect(getRes.body.publishedCommunityObservations).toEqual([]);
  });

  it('validates observation & correction inputs, rejects PII and invalid uploads, and enforces rate limiting', async () => {
    const stateStore = { observations: [], corrections: [], auditLog: [] };
    const handler = createMswFacilityComplianceHandler({
      stateStore,
      rateLimiter: createRateLimiter({ limit: 3, windowMs: 60000 }),
      singleFlight: createSingleFlight(),
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    // Reject PII
    const piiRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/observations',
        headers: { 'x-vercel-forwarded-for': '198.51.100.1' },
        body: {
          consent: true,
          facilityId: 'fac-mh-pmc-hadapsar',
          observedDate: '2026-12-28',
          summary: 'Strong smell; call 9876543210 for gate report.',
        },
      },
      piiRes,
    );
    expect(piiRes.statusCode).toBe(400);
    expect(piiRes.body.error).toBe('pii_rejected');

    // Reject invalid upload
    const badUploadRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/observations',
        headers: { 'x-vercel-forwarded-for': '198.51.100.1' },
        body: {
          consent: true,
          facilityId: 'fac-mh-pmc-hadapsar',
          observedDate: '2026-12-28',
          summary: 'Visible smoke near boundary stack on 28 December.',
          evidenceFile: INVALID_UPLOADS_FIXTURE.badMagicBytes,
        },
      },
      badUploadRes,
    );
    expect(badUploadRes.statusCode).toBe(400);
    expect(badUploadRes.body.error).toBe('invalid_upload');

    // Accept valid observation
    const okRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/observations',
        headers: { 'x-vercel-forwarded-for': '198.51.100.1' },
        body: {
          consent: true,
          facilityId: 'fac-mh-pmc-hadapsar',
          observedDate: '2026-12-28',
          summary: 'Visible leachate pooling near East access road at 08:30.',
          evidenceFile: {
            name: 'drain-photo.jpg',
            type: 'image/jpeg',
            size: 102400,
            bytesPrefix: [0xff, 0xd8, 0xff],
            exifStrippedConfirmed: true,
          },
        },
      },
      okRes,
    );
    expect(okRes.statusCode).toBe(201);
    expect(okRes.body.officialComplaintSubmitted).toBe(false);
    expect(okRes.body.observation.verifiedOfficial).toBe(false);

    // 4th request from same IP hits rate limit (limit=3)
    const rateRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/observations',
        headers: { 'x-vercel-forwarded-for': '198.51.100.1' },
        body: {},
      },
      rateRes,
    );
    expect(rateRes.statusCode).toBe(429);
    expect(rateRes.headers['Retry-After']).toBeTruthy();
  });

  it('enforces server-side auth, role, jurisdiction scope, optimistic concurrency, and immutable audit log', async () => {
    const stateStore = { observations: [], corrections: [], auditLog: [] };
    let actorResult = { ok: false, status: 401, error: 'Authentication required.' };
    const handler = createMswFacilityComplianceHandler({
      verifyActor: async () => actorResult,
      stateStore,
      rateLimiter: createRateLimiter({ limit: 50, windowMs: 60000 }),
      singleFlight: createSingleFlight(),
      now: () => new Date('2026-12-28T10:00:00Z'),
    });

    // Submit a correction request first
    const corRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/corrections',
        headers: {},
        body: {
          recordId: 'rec-pmc-cap-2026-11',
          field: 'capacity_value',
          proposedValue: '445 TPD',
          sourceUrl: 'https://mpcb.gov.in/consent-management',
          rationale: 'Updated sheet shows 445 TPD revised November processing average.',
        },
      },
      corRes,
    );
    expect(corRes.statusCode).toBe(201);
    const correctionId = corRes.body.correction.id;

    // 401 unauthenticated
    const unauthRes = createMockRes();
    await handler({ method: 'GET', url: '/api/msw-facility-compliance/moderation', headers: {} }, unauthRes);
    expect(unauthRes.statusCode).toBe(401);

    // 403 citizen role
    actorResult = { ok: true, actorId: 'usr_citizen', role: 'citizen', jurisdiction: '*' };
    const citizenRes = createMockRes();
    await handler({ method: 'GET', url: '/api/msw-facility-compliance/moderation', headers: {} }, citizenRes);
    expect(citizenRes.statusCode).toBe(403);

    // 403 cross-jurisdiction moderator (Karnataka moderator trying to decide Maharashtra record)
    actorResult = { ok: true, actorId: 'usr_mod_ka', role: 'reviewer', jurisdiction: 'Karnataka' };
    const xJurRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/moderation/decision',
        headers: {},
        body: {
          targetId: correctionId,
          targetKind: 'correction',
          nextStatus: MODERATION_STATES.CORRECTION_ACCEPTED,
          expectedRevision: 1,
        },
      },
      xJurRes,
    );
    expect(xJurRes.statusCode).toBe(403);
    expect(xJurRes.body.error).toBe('jurisdiction_forbidden');

    // 409 stale expectedRevision
    actorResult = { ok: true, actorId: 'usr_admin', role: 'admin', jurisdiction: 'Maharashtra' };
    const conflictRes = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/moderation/decision',
        headers: {},
        body: {
          targetId: correctionId,
          targetKind: 'correction',
          nextStatus: MODERATION_STATES.CORRECTION_ACCEPTED,
          expectedRevision: 99,
        },
      },
      conflictRes,
    );
    expect(conflictRes.statusCode).toBe(409);

    // 200 valid decision & audit trail
    const okDecision = createMockRes();
    await handler(
      {
        method: 'POST',
        url: '/api/msw-facility-compliance/moderation/decision',
        headers: {},
        body: {
          targetId: correctionId,
          targetKind: 'correction',
          nextStatus: MODERATION_STATES.CORRECTION_ACCEPTED,
          expectedRevision: 1,
          note: 'Verified against primary MPCB sheet.',
        },
      },
      okDecision,
    );
    expect(okDecision.statusCode).toBe(200);
    expect(okDecision.body.officialRecordsModified).toBe(false);
    expect(okDecision.body.item.moderationState).toBe(MODERATION_STATES.CORRECTION_ACCEPTED);
    expect(okDecision.body.item.revision).toBe(2);
    expect(stateStore.auditLog.length).toBe(2);
  });
});
