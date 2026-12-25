import { describe, expect, it } from 'vitest';
import { FirestoreCommunityFacilityCorrectionStore } from './communityFacilityCorrectionStore.js';
import { CommunityFacilityCorrectionFirestoreFixture } from '../../tests/helpers/communityFacilityCorrectionFirestore.js';

const report = (description = 'The public notice lists different opening hours.') => ({
  schemaVersion: 'public-facility-correction/v1',
  facilityId: 'sample-civic-hall-01',
  facilityName: 'Sample Civic Hall',
  correctionType: 'incorrect_hours',
  jurisdiction: { country: 'IN', state: 'Karnataka', district: 'Sample district' },
  listedInformation: 'Listed hours: 9:00–17:00',
  proposedInformation: 'Please review the opening hours.',
  description,
  reference: {
    url: 'https://example.gov.in/public-notice',
    issuingAuthority: 'Sample municipal authority',
    publicationDate: '2026-04-15',
    verificationState: 'user_supplied_unverified',
  },
});

describe('durable community facility correction store (#2854)', () => {
  it('writes a report and initial audit entry once for a retry-safe key', async () => {
    const db = new CommunityFacilityCorrectionFirestoreFixture();
    const store = new FirestoreCommunityFacilityCorrectionStore(db, { now: () => new Date('2026-12-25T12:00:00Z') });
    const first = await store.submit(report(), 'idempotency-key-0001');
    const retry = await store.submit(report(), 'idempotency-key-0001');
    expect(first.duplicate).toBe(false);
    expect(retry.duplicate).toBe(true);
    expect(retry.report.id).toBe(first.report.id);
    expect(db.rows('communityFacilityCorrectionReports').size).toBe(1);
    expect(db.rows('communityFacilityCorrectionAudit').size).toBe(1);
    expect(first.report.status).toBe('submitted');
    expect(first.report.payloadHash).toBeUndefined();
  });

  it('rejects an idempotency key reused with different content', async () => {
    const store = new FirestoreCommunityFacilityCorrectionStore(new CommunityFacilityCorrectionFirestoreFixture());
    await store.submit(report(), 'idempotency-key-0002');
    await expect(store.submit(report('A different public notice is being referenced.'), 'idempotency-key-0002'))
      .rejects.toMatchObject({ code: 'idempotency_conflict' });
  });

  it('paginates deterministically and enforces moderator jurisdiction scope', async () => {
    let second = 0;
    const store = new FirestoreCommunityFacilityCorrectionStore(new CommunityFacilityCorrectionFirestoreFixture(), {
      now: () => new Date(Date.UTC(2026, 11, 25, 12, 0, second++)),
    });
    for (let index = 0; index < 6; index += 1) {
      const state = index % 2 === 0 ? 'Karnataka' : 'Kerala';
      await store.submit({
        ...report(`Public notice variation ${index} has different hours.`),
        jurisdiction: { country: 'IN', state, district: 'Sample district' },
      }, `idempotency-key-000${index + 3}`);
    }
    const first = await store.list({ limit: 2, jurisdiction: 'Karnataka' });
    const last = await store.list({ limit: 2, cursor: first.nextCursor, jurisdiction: 'Karnataka' });
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toBeTruthy();
    expect(last.items).toHaveLength(1);
    expect([...first.items, ...last.items].every((item) => item.jurisdiction.state === 'Karnataka')).toBe(true);
    expect(new Set([...first.items, ...last.items].map((item) => item.id)).size).toBe(3);
    const outsideScope = await store.list({ limit: 10, jurisdiction: 'Delhi' });
    expect(outsideScope.items).toEqual([]);
  });

  it('records an authorized review transition and rejects stale revisions', async () => {
    const store = new FirestoreCommunityFacilityCorrectionStore(new CommunityFacilityCorrectionFirestoreFixture(), {
      now: () => new Date('2026-12-25T12:00:00Z'),
    });
    const { report: saved } = await store.submit(report(), 'idempotency-key-0007');
    const reviewing = await store.review({
      reportId: saved.id, action: 'start_review', expectedRevision: 1, reason: '', reviewerRef: 'rev-abcdef123456', jurisdiction: 'Karnataka',
    });
    expect(reviewing.status).toBe('under_review');
    await expect(store.review({
      reportId: saved.id, action: 'verify', expectedRevision: 1, reason: 'Matched the published notice.', reviewerRef: 'rev-abcdef123456', jurisdiction: 'Karnataka',
    })).rejects.toMatchObject({ code: 'revision_conflict' });
    const verified = await store.review({
      reportId: saved.id, action: 'verify', expectedRevision: 2, reason: 'Matched the published notice.', reviewerRef: 'rev-abcdef123456', jurisdiction: 'Karnataka',
      verifiedSource: {
        url: 'https://municipality.example.gov.in/facilities/hall',
        issuingAuthority: 'Sample Municipal Authority',
        publicationDate: null,
      },
    });
    expect(verified.status).toBe('verified_pending_catalog_update');
    expect(verified.referenceVerification).toMatchObject({
      state: 'moderator_checked',
      sourceUrl: 'https://municipality.example.gov.in/facilities/hall',
      issuingAuthority: 'Sample Municipal Authority',
      publicationDate: null,
      publicationDateState: 'not_stated',
      lastVerifiedAt: '2026-12-25T12:00:00.000Z',
    });
    const history = await store.listAudit(saved.id, { jurisdiction: 'Karnataka' });
    expect(history.map((entry) => entry.action)).toEqual(['report_submitted', 'start_review', 'verify']);
    await expect(store.listAudit(saved.id, { jurisdiction: 'Kerala' })).rejects.toMatchObject({ code: 'jurisdiction_denied' });
  });

  it('does not mark an unsupported observation verified without moderator source metadata', async () => {
    const store = new FirestoreCommunityFacilityCorrectionStore(new CommunityFacilityCorrectionFirestoreFixture());
    const { report: saved } = await store.submit({ ...report(), reference: null }, 'idempotency-key-0009');
    await store.review({ reportId: saved.id, action: 'start_review', expectedRevision: 1, reason: '', reviewerRef: 'rev-abcdef123456' });
    await expect(store.review({
      reportId: saved.id, action: 'verify', expectedRevision: 2, reason: 'No supporting source was submitted.', reviewerRef: 'rev-abcdef123456',
    })).rejects.toMatchObject({ code: 'source_required' });
  });

  it('does not return submissions when durable storage fails', async () => {
    const db = new CommunityFacilityCorrectionFirestoreFixture();
    db.failNext = true;
    const store = new FirestoreCommunityFacilityCorrectionStore(db);
    await expect(store.submit(report(), 'idempotency-key-0008')).rejects.toThrow(/injected Firestore failure/);
    expect(db.rows('communityFacilityCorrectionReports').size).toBe(0);
  });
});
