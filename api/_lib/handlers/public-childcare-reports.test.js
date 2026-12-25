import { describe, expect, it } from 'vitest';
import { createPublicChildcareReportsHandler } from './public-childcare-reports.js';

function createRes() {
  const headers = {};
  return {
    code: 200,
    headers,
    body: null,
    setHeader(k, v) {
      headers[String(k).toLowerCase()] = v;
    },
    status(c) {
      this.code = c;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    end() {
      return this;
    },
  };
}

const VALID_FEEDBACK = {
  consent: true,
  submissionKind: 'community_feedback',
  authorityId: 'up-icds-lucknow',
  facilityId: 'up-lko-alambagh-awcc-01',
  revision: 2,
  jurisdictionLabel: 'Lucknow Municipal Corporation — Alambagh Zone, Lucknow, Uttar Pradesh',
  schemeYear: '2026-27',
  category: 'cleanliness_water_safety_feedback',
  observedDate: '2026-12-20',
  officialSourceUrl: 'https://balvikasup.gov.in/',
  details: 'Ground-floor ramp clear and filtered drinking water station operational.',
};

describe('api/_lib/handlers/public-childcare-reports (#4900)', () => {
  it('validates payloads, rejects child-level data/PII/non-official URLs, and deduplicates pending entries', async () => {
    const queue = [];
    const correctionHistory = [];
    const handler = createPublicChildcareReportsHandler({
      queue,
      correctionHistory,
      rateLimiter: { take: () => ({ allowed: true }) },
      verifyActor: async () => ({ ok: true, actorId: 'admin_1', role: 'admin' }),
    });

    const invalidCases = [
      { ...VALID_FEEDBACK, consent: false },
      { ...VALID_FEEDBACK, submissionKind: 'unknown_kind' },
      { ...VALID_FEEDBACK, authorityId: 'unknown-authority' },
      { ...VALID_FEEDBACK, facilityId: 'nonexistent-facility' },
      { ...VALID_FEEDBACK, officialSourceUrl: 'http://balvikasup.gov.in/' },
      { ...VALID_FEEDBACK, observedDate: '2025-02-29' },
      { ...VALID_FEEDBACK, details: 'short' },
      { ...VALID_FEEDBACK, details: "Child's name: Aarav attended today" },
      { ...VALID_FEEDBACK, details: 'Uploaded child photo from daycare room' },
      { ...VALID_FEEDBACK, details: 'Daily attendance register list for 20 children' },
      { ...VALID_FEEDBACK, details: 'Contact parent Aadhaar 1234 5678 9012 or 9876543210' },
      { ...VALID_FEEDBACK, childPhoto: 'img.png' },
    ];

    for (const payload of invalidCases) {
      const res = createRes();
      await handler({ method: 'POST', headers: {}, body: payload }, res);
      expect(res.code).toBe(400);
    }

    const okRes = createRes();
    await handler({ method: 'POST', headers: {}, body: VALID_FEEDBACK }, okRes);
    expect(okRes.code).toBe(201);
    expect(okRes.body.originType).toBe('user_submitted');
    expect(okRes.body.moderated).toBe(false);
    expect(okRes.body.status).toBe('pending_review');
    expect(okRes.body.officialRecordsUnchanged).toBe(true);
    expect(okRes.headers['cache-control']).toBe('private, no-store');

    const dupRes = createRes();
    await handler({ method: 'POST', headers: {}, body: VALID_FEEDBACK }, dupRes);
    expect(dupRes.code).toBe(409);
  });

  it('enforces Clerk admin RBAC for queue inspection & moderation, blocks double-finalization, and exposes only approved moderated feedback publicly', async () => {
    const queue = [];
    const correctionHistory = [];
    const handler = createPublicChildcareReportsHandler({
      queue,
      correctionHistory,
      rateLimiter: { take: () => ({ allowed: true }) },
      verifyActor: async (req) => {
        const auth = req.headers?.authorization || '';
        if (auth === 'Bearer admin-token') return { ok: true, actorId: 'admin_1', role: 'admin' };
        if (auth === 'Bearer citizen-token') return { ok: true, actorId: 'user_1', role: 'citizen' };
        return { ok: false, status: 401, error: 'Authentication required' };
      },
    });

    const postRes = createRes();
    await handler({ method: 'POST', headers: {}, body: VALID_FEEDBACK }, postRes);
    const reportId = postRes.body.reportId;

    // Pending feedback must NOT appear in public moderatedFeedback yet; aggregate counts < 5 suppressed
    const publicBefore = createRes();
    await handler({ method: 'GET', url: '/api/public-childcare-reports', headers: {} }, publicBefore);
    expect(publicBefore.code).toBe(200);
    expect(publicBefore.body.moderatedFeedback).toEqual([]);
    expect(publicBefore.body.byKind.community_feedback.display).toBe('< 5');

    // Unauthenticated and citizen access to queue/PATCH rejected
    const unauthQueue = createRes();
    await handler({ method: 'GET', url: '/api/public-childcare-reports?view=queue', headers: {} }, unauthQueue);
    expect(unauthQueue.code).toBe(401);

    const citizenPatch = createRes();
    await handler(
      {
        method: 'PATCH',
        headers: { authorization: 'Bearer citizen-token' },
        body: { id: reportId, status: 'approved', reason: 'Citizen trying to self-approve' },
      },
      citizenPatch
    );
    expect(citizenPatch.code).toBe(403);

    // Moderator reason containing child-level data is also rejected
    const unsafeReasonPatch = createRes();
    await handler(
      {
        method: 'PATCH',
        headers: { authorization: 'Bearer admin-token' },
        body: { id: reportId, status: 'approved', reason: "Child's name: Aarav confirmed" },
      },
      unsafeReasonPatch
    );
    expect(unsafeReasonPatch.code).toBe(400);

    // Valid Clerk admin approval
    const adminPatch = createRes();
    await handler(
      {
        method: 'PATCH',
        headers: { authorization: 'Bearer admin-token' },
        body: { id: reportId, status: 'approved', reason: 'Verified facility-level water & ramp observation.' },
      },
      adminPatch
    );
    expect(adminPatch.code).toBe(200);
    expect(adminPatch.body.item.moderated).toBe(true);
    expect(adminPatch.body.item.status).toBe('approved');
    expect(adminPatch.body.officialRecordsUnchanged).toBe(true);

    // Finalized entry cannot be overwritten
    const secondPatch = createRes();
    await handler(
      {
        method: 'PATCH',
        headers: { authorization: 'Bearer admin-token' },
        body: { id: reportId, status: 'rejected', reason: 'Attempted overwrite after finalization' },
      },
      secondPatch
    );
    expect(secondPatch.code).toBe(409);

    // Public GET now includes moderated & approved entry with explicit user-submitted label
    const publicAfter = createRes();
    await handler({ method: 'GET', url: '/api/public-childcare-reports', headers: {} }, publicAfter);
    expect(publicAfter.code).toBe(200);
    expect(publicAfter.body.moderatedFeedback).toHaveLength(1);
    expect(publicAfter.body.moderatedFeedback[0].originType).toBe('user_submitted');
    expect(publicAfter.body.moderatedFeedback[0].moderated).toBe(true);
    expect(publicAfter.body.moderatedFeedback[0].originLabel).toBe('User-submitted · Moderated');
  });
});
