import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../abuseGuard.js';
import { FirestoreCommunityFacilityCorrectionStore } from '../communityFacilityCorrectionStore.js';
import { CommunityFacilityCorrectionFirestoreFixture } from '../../../tests/helpers/communityFacilityCorrectionFirestore.js';
import { createCommunityFacilityCorrectionsHandler } from './community-facility-corrections.js';

const report = {
  facilityId: 'sample-civic-hall-01',
  facilityName: 'Sample Civic Hall',
  correctionType: 'incorrect_hours',
  jurisdiction: { state: 'Karnataka', district: 'Sample district' },
  listedInformation: 'Listed hours: 9:00–17:00',
  proposedInformation: 'Please review the opening hours.',
  description: 'The current public notice appears to list different hours.',
  referenceUrl: 'https://example.gov.in/public-notice',
  referenceAuthority: 'Sample municipal authority',
  referenceDate: '2026-04-15',
};

function response() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function setup({ actor = { ok: true, role: 'admin', actorId: 'moderator-1', jurisdiction: '*' }, db = new CommunityFacilityCorrectionFirestoreFixture(), limit = 8 } = {}) {
  const store = new FirestoreCommunityFacilityCorrectionStore(db, { now: () => new Date('2026-12-25T12:00:00Z') });
  const handler = createCommunityFacilityCorrectionsHandler({
    verifyActor: async () => actor,
    getStore: async () => store,
    rateLimiter: createRateLimiter({ limit, windowMs: 60_000 }),
  });
  return { handler, db, store };
}

const request = (method, url, body, headers = {}) => ({ method, url, body, headers });

describe('community facility corrections API (#2854)', () => {
  it('accepts and idempotently retries a report without exposing the review queue publicly', async () => {
    const { handler, db } = setup();
    const headers = { 'idempotency-key': 'public-report-key-0001' };
    const first = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', report, headers), first);
    expect(first.statusCode).toBe(201);
    expect(first.body.status).toBe('submitted');
    expect(first.body.reportId).toMatch(/^[a-f0-9]{64}$/);
    expect(first.body.message).toMatch(/does not change the public facility listing/i);

    const retry = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', report, headers), retry);
    expect(retry.statusCode).toBe(200);
    expect(retry.body.reportId).toBe(first.body.reportId);
    expect(db.rows('communityFacilityCorrectionReports').size).toBe(1);

    const publicQueue = response();
    const unauthenticatedHandler = setup({ actor: { ok: false, status: 401, error: 'Authentication required.' } }).handler;
    await unauthenticatedHandler(request('GET', '/api/community-facility-corrections/reviews'), publicQueue);
    expect(publicQueue.statusCode).toBe(401);
    expect(publicQueue.body.items).toBeUndefined();
    const health = response();
    await handler(request('GET', '/api/community-facility-corrections'), health);
    expect(health.body.items).toBeUndefined();
  });

  it('rejects malformed, sensitive and oversized reports and applies rate limits', async () => {
    const { handler } = setup({ limit: 10 });
    const invalid = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', { ...report, description: 'Call 9876543210 for details.' }, { 'idempotency-key': 'public-report-key-0002' }), invalid);
    expect(invalid.statusCode).toBe(400);

    const oversized = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', 'x'.repeat(17_000), { 'idempotency-key': 'public-report-key-0003' }), oversized);
    expect(oversized.statusCode).toBe(413);

    const oversizedUtf8 = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', '😀'.repeat(5_000), { 'idempotency-key': 'public-report-key-0003b' }), oversizedUtf8);
    expect(oversizedUtf8.statusCode).toBe(413);

    const keyless = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', report), keyless);
    expect(keyless.statusCode).toBe(400);

    const accepted = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', report, { 'idempotency-key': 'public-report-key-0004' }), accepted);
    expect(accepted.statusCode).toBe(201);
    const limitedHandler = setup({ limit: 1 }).handler;
    const firstLimited = response();
    await limitedHandler(request('POST', '/api/community-facility-corrections/reports', report, { 'idempotency-key': 'public-report-key-0005' }), firstLimited);
    expect(firstLimited.statusCode).toBe(201);
    const limited = response();
    await limitedHandler(request('POST', '/api/community-facility-corrections/reports', report, { 'idempotency-key': 'public-report-key-0006' }), limited);
    expect(limited.statusCode).toBe(429);
    expect(limited.headers['Retry-After']).toBeTruthy();
  });

  it('requires a verified admin and persists a revision-checked audit trail', async () => {
    const db = new CommunityFacilityCorrectionFirestoreFixture();
    const { handler } = setup({ db });
    const submitted = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', report, { 'idempotency-key': 'public-report-key-0006' }), submitted);

    const denied = response();
    const citizen = setup({ db, actor: { ok: true, role: 'citizen', actorId: 'citizen-1', jurisdiction: '*' } });
    await citizen.handler(request('GET', '/api/community-facility-corrections/reviews'), denied);
    expect(denied.statusCode).toBe(403);

    const list = response();
    await handler(request('GET', '/api/community-facility-corrections/reviews?limit=10'), list);
    expect(list.statusCode).toBe(200);
    expect(list.body.items).toHaveLength(1);

    const review = response();
    await handler(request('POST', '/api/community-facility-corrections/review', {
      reportId: submitted.body.reportId, action: 'start_review', expectedRevision: 1, reason: '',
    }), review);
    expect(review.statusCode).toBe(200);
    expect(review.body.item.status).toBe('under_review');

    const stale = response();
    await handler(request('POST', '/api/community-facility-corrections/review', {
      reportId: submitted.body.reportId,
      action: 'verify',
      expectedRevision: 1,
      reason: 'Matched the official facility notice.',
      verifiedSource: { url: 'https://municipality.example.gov.in/notice', issuingAuthority: 'Sample Municipal Authority', publicationDate: '' },
    }), stale);
    expect(stale.statusCode).toBe(409);

    const missingModeratorSource = response();
    await handler(request('POST', '/api/community-facility-corrections/review', {
      reportId: submitted.body.reportId, action: 'verify', expectedRevision: 2, reason: 'Matched the reporter link.',
    }), missingModeratorSource);
    expect(missingModeratorSource.statusCode).toBe(400);

    const verified = response();
    await handler(request('POST', '/api/community-facility-corrections/review', {
      reportId: submitted.body.reportId,
      action: 'verify',
      expectedRevision: 2,
      reason: 'Matched the official facility notice.',
      verifiedSource: {
        url: 'https://municipality.example.gov.in/notice',
        issuingAuthority: 'Sample Municipal Authority',
        publicationDate: '',
      },
    }), verified);
    expect(verified.statusCode).toBe(200);
    expect(verified.body.item.referenceVerification).toMatchObject({
      state: 'moderator_checked',
      sourceUrl: 'https://municipality.example.gov.in/notice',
      issuingAuthority: 'Sample Municipal Authority',
      publicationDate: null,
      publicationDateState: 'not_stated',
    });

    const audit = response();
    await handler(request('GET', `/api/community-facility-corrections/audit?reportId=${submitted.body.reportId}`), audit);
    expect(audit.statusCode).toBe(200);
    expect(audit.body.entries.map((entry) => entry.action)).toEqual(['report_submitted', 'start_review', 'verify']);
    expect(audit.body.entries[1].reviewerRef).toMatch(/^rev-[a-f0-9]{12}$/);
  });

  it('keeps report acknowledgement false when durable storage is unavailable', async () => {
    const db = new CommunityFacilityCorrectionFirestoreFixture();
    db.failNext = true;
    const { handler } = setup({ db });
    const res = response();
    await handler(request('POST', '/api/community-facility-corrections/reports', report, { 'idempotency-key': 'public-report-key-0007' }), res);
    expect(res.statusCode).toBe(503);
    expect(res.body.reportId).toBeUndefined();
    expect(res.body.error).toMatch(/No report was recorded/i);

    const unavailableHandler = createCommunityFacilityCorrectionsHandler({
      getStore: async () => { throw new Error('service account unavailable'); },
      rateLimiter: createRateLimiter({ limit: 8, windowMs: 60_000 }),
    });
    const unavailable = response();
    await unavailableHandler(request('POST', '/api/community-facility-corrections/reports', report, { 'idempotency-key': 'public-report-key-0008' }), unavailable);
    expect(unavailable.statusCode).toBe(503);
    expect(unavailable.body.error).toMatch(/No report was recorded/i);
  });
});
