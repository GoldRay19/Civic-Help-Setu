import { describe, expect, it } from 'vitest';
import { SAMPLE_NOTICE_RECORDS } from './catalog.js';
import {
  addReviewerNote,
  addTransitRentEntry,
  buildRedactedExportPayload,
  buildRedactedSummaryText,
  canPerformAction,
  checkJurisdictionBoundary,
  computeChecklistProgress,
  daysSince,
  detectDuplicateNotice,
  evaluateRecordProvenance,
  normalizeNoticeRecord,
  recordSourceAmendment,
  summarizeTransitRentLedger,
  validateNoticeRecord,
} from './trackerEngine.js';

describe('slumRehabTransitRent engine (#6132)', () => {
  it('validates normal records and rejects missing, invalid-date, HTTP, PII, and promoted user-entered records', () => {
    const ok = validateNoticeRecord({
      title: 'Sample Ward Circular',
      issuingAuthority: 'SRA Project Cell',
      jurisdiction: 'agency',
      recordOrigin: 'official_published',
      sourceUrl: 'https://sra.gov.in/',
      publicationDate: '2026-10-01',
      effectiveDate: '2026-10-15',
      verificationStatus: 'verified',
    });
    expect(ok.valid).toBe(true);
    expect(ok.errors).toHaveLength(0);

    const bad = validateNoticeRecord({
      title: '',
      issuingAuthority: '',
      jurisdiction: 'unknown_layer',
      recordOrigin: 'user_entered',
      sourceUrl: 'http://sra.gov.in/',
      publicationDate: '2026-12-01',
      effectiveDate: '2026-11-01',
      summary: 'Aadhaar 1234 5678 9012',
      verificationStatus: 'verified',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.join(' ')).toMatch(/Sensitive personal data/);
    expect(bad.errors.join(' ')).toMatch(/Notice title is required/);
    expect(bad.errors.join(' ')).toMatch(/Issuing authority is required/);
    expect(bad.errors.join(' ')).toMatch(/Jurisdiction must be one of/);
    expect(bad.errors.join(' ')).toMatch(/Effective date cannot be earlier/);
    expect(bad.errors.join(' ')).toMatch(/HTTPS/);
    expect(bad.errors.join(' ')).toMatch(/User-entered notes cannot be marked as verified/);

    const nonGov = validateNoticeRecord({
      title: 'Blog Post',
      issuingAuthority: 'External Site',
      jurisdiction: 'agency',
      recordOrigin: 'official_published',
      sourceUrl: 'https://example.org/post',
      publicationDate: '2026-10-01',
      effectiveDate: '2026-10-01',
    });
    expect(nonGov.valid).toBe(true);
    expect(nonGov.warnings.join(' ')).toMatch(/not on a \.gov\.in or \.nic\.in/);
  });

  it('evaluates freshness, stale expiry, superseded, conflicting, unavailable, incomplete, and user-entered flags', () => {
    expect(daysSince('2026-06-15', '2026-12-26')).toBe(194);

    const active = evaluateRecordProvenance(SAMPLE_NOTICE_RECORDS[0], {
      referenceDate: '2026-12-26',
    });
    expect(active.effectiveStatus).toBe('verified');
    expect(active.isOfficialConfirmed).toBe(true);
    expect(active.isStale).toBe(false);

    const superseded = evaluateRecordProvenance(SAMPLE_NOTICE_RECORDS[1], {
      referenceDate: '2026-12-26',
    });
    expect(superseded.effectiveStatus).toBe('superseded');
    expect(superseded.flags).toContain('superseded');
    expect(superseded.isOfficialConfirmed).toBe(false);

    const stale = evaluateRecordProvenance(SAMPLE_NOTICE_RECORDS[2], {
      referenceDate: '2026-12-26',
    });
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.isStale).toBe(true);
    expect(stale.needsReview).toBe(true);

    const conflicting = evaluateRecordProvenance(SAMPLE_NOTICE_RECORDS[3], {
      referenceDate: '2026-12-26',
    });
    expect(conflicting.effectiveStatus).toBe('conflicting');
    expect(conflicting.flags).toContain('conflicting');

    const unavailable = evaluateRecordProvenance(SAMPLE_NOTICE_RECORDS[4], {
      referenceDate: '2026-12-26',
    });
    expect(unavailable.effectiveStatus).toBe('unavailable');
    expect(unavailable.flags).toEqual(expect.arrayContaining(['unavailable', 'incomplete']));

    const userNote = evaluateRecordProvenance(
      normalizeNoticeRecord({
        title: 'My note',
        issuingAuthority: 'Self',
        jurisdiction: 'agency',
        recordOrigin: 'user_entered',
        verificationStatus: 'verified',
      }),
    );
    expect(userNote.effectiveStatus).toBe('unverified');
    expect(userNote.isOfficialConfirmed).toBe(false);
    expect(userNote.flags).toContain('user_entered_not_official');
  });

  it('detects exact and possible duplicate notices across the dataset', () => {
    const exact = detectDuplicateNotice(
      {
        noticeRef: 'demo-sra/proj-east/tr/2026/104',
        jurisdiction: 'agency',
        title: 'Different title',
      },
      SAMPLE_NOTICE_RECORDS,
    );
    expect(exact.isDuplicate).toBe(true);
    expect(exact.confidence).toBe('exact');
    expect(exact.matchedRecordId).toBe('ntc-agency-001');

    const possible = detectDuplicateNotice(
      {
        noticeRef: 'NEW-REF-999',
        projectCode: 'DEMO-WARD-E14',
        jurisdiction: 'agency',
        publicationDate: '2026-10-15',
        title: 'Related circular',
      },
      SAMPLE_NOTICE_RECORDS,
    );
    expect(possible.isDuplicate).toBe(true);
    expect(possible.confidence).toBe('possible');

    const unique = detectDuplicateNotice(
      {
        noticeRef: 'BRAND-NEW/2026/999',
        projectCode: 'NEW-PROJ',
        jurisdiction: 'state',
        publicationDate: '2026-12-25',
        title: 'Brand new circular',
      },
      SAMPLE_NOTICE_RECORDS,
    );
    expect(unique.isDuplicate).toBe(false);
  });

  it('enforces jurisdiction boundaries and resident vs reviewer permissions', () => {
    const same = checkJurisdictionBoundary(SAMPLE_NOTICE_RECORDS[0], SAMPLE_NOTICE_RECORDS[1]);
    expect(same.sameJurisdiction).toBe(true);

    const diff = checkJurisdictionBoundary(SAMPLE_NOTICE_RECORDS[0], SAMPLE_NOTICE_RECORDS[2]);
    expect(diff.sameJurisdiction).toBe(false);
    expect(diff.warning).toMatch(/Jurisdiction boundary warning/);

    expect(canPerformAction('resident', 'log_rent_entry').allowed).toBe(true);
    expect(canPerformAction('resident', 'add_reviewer_note').allowed).toBe(false);
    expect(canPerformAction('resident', 'verify_official_source').allowed).toBe(false);
    expect(canPerformAction('reviewer', 'add_reviewer_note').allowed).toBe(true);
    expect(canPerformAction('reviewer', 'verify_official_source').allowed).toBe(true);
  });

  it('preserves amendment history and auditable change log with role gating', () => {
    const base = normalizeNoticeRecord(SAMPLE_NOTICE_RECORDS[0]);
    const deniedNote = addReviewerNote(base, { actorRole: 'resident', note: 'Trying to approve' });
    expect(deniedNote.ok).toBe(false);

    const okNote = addReviewerNote(base, {
      actorRole: 'reviewer',
      note: 'Checked official portal link; contact +91 9876543210 redacted',
      timestamp: '2026-12-26T10:00:00.000Z',
    });
    expect(okNote.ok).toBe(true);
    expect(okNote.record.reviewerNotes.at(-1).note).not.toContain('9876543210');
    expect(okNote.record.changeHistory.at(-1).action).toBe('reviewer_note_added');

    const amended = recordSourceAmendment(okNote.record, {
      actorRole: 'reviewer',
      newVersion: '2.1',
      date: '2026-12-26',
      summary: 'Clarified written acknowledgement timeline.',
      sourceUrl: 'https://sra.gov.in/',
    });
    expect(amended.ok).toBe(true);
    expect(amended.record.version).toBe('2.1');
    expect(amended.record.amendmentHistory).toHaveLength(3);
    expect(amended.record.amendmentHistory[1].status).toBe('superseded');
    expect(amended.record.amendmentHistory[2].status).toBe('current');
  });

  it('keeps user-entered transit-rent entries separate from official records and blocks PII/duplicates', () => {
    const base = normalizeNoticeRecord(SAMPLE_NOTICE_RECORDS[0]);

    const badFormat = addTransitRentEntry(base, { period: 'Dec 2026' });
    expect(badFormat.ok).toBe(false);

    const piiBlocked = addTransitRentEntry(base, {
      period: '2027-01',
      note: 'Send to a/c 123456789012 IFSC SBIN0001234',
    });
    expect(piiBlocked.ok).toBe(false);

    const dupPeriod = addTransitRentEntry(base, { period: '2026-12' });
    expect(dupPeriod.ok).toBe(false);

    const added = addTransitRentEntry(base, {
      period: '2027-01',
      status: 'user_reported_delayed',
      receiptRef: 'DEMO-2701',
      note: 'Follow-up sent to project desk.',
    });
    expect(added.ok).toBe(true);
    const created = added.record.transitRentEntries.at(-1);
    expect(created.origin).toBe('user_entered');

    const summary = summarizeTransitRentLedger(added.record.transitRentEntries);
    expect(summary.officialConfirmedCount).toBe(1);
    expect(summary.userEnteredCount).toBe(2);
    expect(summary.delayedUserReports).toBe(2);
  });

  it('calculates checklist progress and builds redacted text & JSON exports', () => {
    const progress = computeChecklistProgress({ 'ev-notice-copy': true, 'ev-vacating-memo': true });
    expect(progress.requiredCompleted).toBe(1);
    expect(progress.optionalCompleted).toBe(1);
    expect(progress.completed).toBe(2);

    const text = buildRedactedSummaryText({
      record: {
        ...SAMPLE_NOTICE_RECORDS[0],
        summary: 'Test resident@example.com +91 9876543210',
      },
      checkedIds: { 'ev-notice-copy': true },
      exposeFullRefs: false,
      referenceDate: '2026-12-26',
    });
    expect(text).toContain('DEMO-SRA/…/***04');
    expect(text).not.toContain('resident@example.com');
    expect(text).not.toContain('9876543210');
    expect(text).toContain('USER-ENTERED - NOT OFFICIAL');
    expect(text).toContain('NOT a government authority');

    const payload = buildRedactedExportPayload({
      record: SAMPLE_NOTICE_RECORDS[0],
      checkedIds: { 'ev-notice-copy': true },
      exposeFullRefs: false,
      referenceDate: '2026-12-26',
    });
    expect(payload.identityProtected).toBe(true);
    expect(payload.noticeRef).toBe('DEMO-SRA/…/***04');
  });
});
