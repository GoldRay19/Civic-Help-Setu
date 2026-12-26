import { describe, expect, it } from 'vitest';
import { CITIZEN_JOURNEY_STEPS, SAMPLE_NOTICES } from './catalog.js';
import {
  applyReviewerAction,
  buildEvidenceChronology,
  buildPrintableSummary,
  computeChecklistProgress,
  createUserNote,
  detectDuplicateNotices,
  detectSiteConflicts,
  evaluateRecordFreshness,
  publishAmendmentVersion,
  validateNoticeRecord,
} from './registerEngine.js';

describe('telecomTowerPermissionRegister/registerEngine', () => {
  it('validates a well-formed municipal notice record', () => {
    const result = validateNoticeRecord({
      title: 'Municipal Rooftop Mast Public Notice — Ward 9',
      issuingAuthority: 'Sample Municipal Corporation',
      jurisdiction: { level: 'municipal', name: 'Sample City — Ward 9' },
      sourceUrl: 'https://gatishaktisanchar.gov.in/notice',
      publicationDate: '2026-12-01',
      effectiveDate: '2026-12-10',
      lastVerifiedAt: '2026-12-20',
      summary: 'Synthetic test notice.',
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects invalid URLs and missing required metadata unless allowIncomplete is set', () => {
    const bad = validateNoticeRecord({
      title: 'Hi',
      issuingAuthority: '',
      jurisdiction: { level: 'invalid-level', name: '' },
      sourceUrl: 'javascript:alert(1)',
      publicationDate: '2026/12/01',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);

    const incomplete = validateNoticeRecord({
      title: 'Pending Ward Notice Without URL',
      issuingAuthority: 'Sample Municipal Council',
      jurisdiction: { level: 'municipal', name: 'Ward 5' },
      sourceUrl: '',
      allowIncomplete: true,
    });
    expect(incomplete.valid).toBe(true);
    expect(incomplete.warnings.some((w) => w.field === 'sourceUrl')).toBe(true);
  });

  it('enforces jurisdiction boundary separation between local and national rules', () => {
    const wrongLayer = validateNoticeRecord({
      title: 'Municipal Corporation Ward 7 Tower Notice',
      issuingAuthority: 'Sample Municipal Corporation',
      jurisdiction: { level: 'national', name: 'Sample Ward 7' },
      sourceUrl: 'https://dot.gov.in',
    });
    expect(wrongLayer.valid).toBe(false);
    expect(wrongLayer.errors.some((e) => e.field === 'jurisdiction.level')).toBe(true);
  });

  it('detects stale, incomplete, unavailable, superseded, and conflicting flags', () => {
    const staleRes = evaluateRecordFreshness(
      {
        issuingAuthority: 'Example State IT Dept',
        jurisdiction: { level: 'state', name: 'Sample State' },
        sourceUrl: 'https://gatishaktisanchar.gov.in',
        publicationDate: '2026-01-01',
        lastVerifiedAt: '2026-01-05',
        verificationStatus: 'verified',
      },
      '2026-12-26',
    );
    expect(staleRes.freshness).toBe('stale');
    expect(staleRes.flags).toContain('stale');
    expect(staleRes.isAuthoritativeVerified).toBe(false);

    const incompleteSample = SAMPLE_NOTICES.find((n) => n.verificationStatus === 'incomplete');
    const incRes = evaluateRecordFreshness(incompleteSample, '2026-12-26');
    expect(incRes.flags).toContain('incomplete');

    const unavailableSample = SAMPLE_NOTICES.find((n) => n.verificationStatus === 'unavailable');
    expect(evaluateRecordFreshness(unavailableSample, '2026-12-26').flags).toContain('unavailable');

    const supersededSample = SAMPLE_NOTICES.find((n) => n.verificationStatus === 'superseded');
    expect(evaluateRecordFreshness(supersededSample, '2026-12-26').flags).toContain('superseded');
  });

  it('detects duplicate notices by reference or authority+URL+date', () => {
    const dupByRef = detectDuplicateNotices(
      {
        noticeRef: 'demo-mun-2026-088',
        title: 'Different phrasing',
        issuingAuthority: 'Other',
        sourceUrl: 'https://dot.gov.in',
        jurisdiction: { level: 'municipal', name: 'Ward 1' },
      },
      SAMPLE_NOTICES,
    );
    expect(dupByRef.isDuplicate).toBe(true);
    expect(dupByRef.matches[0].noticeRef).toBe('DEMO-MUN-2026-088');

    const unique = detectDuplicateNotices(
      {
        noticeRef: 'UNIQUE-REF-999',
        title: 'Completely Distinct Synthetic Entry',
        issuingAuthority: 'Unique Authority',
        sourceUrl: 'https://dot.gov.in/unique',
        publicationDate: '2026-12-25',
        jurisdiction: { level: 'district', name: 'Unique District' },
      },
      SAMPLE_NOTICES,
    );
    expect(unique.isDuplicate).toBe(false);
  });

  it('detects cross-record site conflicts in sample notices', () => {
    const conflicts = detectSiteConflicts(SAMPLE_NOTICES);
    expect(conflicts.some((c) => c.siteRef === 'DEMO-WARD-12-EAST')).toBe(true);
  });

  it('enforces role permissions for reviewer actions and amendment publication', () => {
    const deniedReview = applyReviewerAction({
      existingRecords: SAMPLE_NOTICES,
      recordId: 'notice-municipal-sample-1',
      noteText: 'Attempted status override by resident',
      nextStatus: 'verified',
      actorRole: 'resident',
    });
    expect(deniedReview.ok).toBe(false);

    const allowedReview = applyReviewerAction({
      existingRecords: SAMPLE_NOTICES,
      recordId: 'notice-municipal-sample-1',
      noteText: 'Verified link points to official portal.',
      nextStatus: 'stale',
      actorRole: 'reviewer',
      timestamp: '2026-12-26T10:00:00Z',
    });
    expect(allowedReview.ok).toBe(true);
    const updated = allowedReview.records.find((r) => r.id === 'notice-municipal-sample-1');
    expect(updated.verificationStatus).toBe('stale');
    expect(updated.reviewerNotes.length).toBeGreaterThan(0);
    expect(updated.changeHistory.at(-1).action).toBe('status_reviewed');

    const deniedAmendment = publishAmendmentVersion({
      existingRecords: SAMPLE_NOTICES,
      previousRecordId: 'notice-municipal-sample-1',
      actorRole: 'resident',
      amendment: {
        title: 'Amended Ward Notice',
        issuingAuthority: 'Sample Municipal Corporation',
        jurisdiction: { level: 'municipal', name: 'Sample City' },
        sourceUrl: 'https://gatishaktisanchar.gov.in',
      },
    });
    expect(deniedAmendment.ok).toBe(false);

    const allowedAmendment = publishAmendmentVersion({
      existingRecords: SAMPLE_NOTICES,
      previousRecordId: 'notice-municipal-sample-1',
      actorRole: 'reviewer',
      timestamp: '2026-12-26T11:00:00Z',
      amendment: {
        noticeRef: 'DEMO-MUN-2026-088-A1',
        title: 'Amended Municipal Rooftop Notice — Ward 12',
        issuingAuthority: 'Sample Municipal Corporation',
        jurisdiction: { level: 'municipal', name: 'Sample City — Ward 12 East' },
        sourceUrl: 'https://gatishaktisanchar.gov.in',
        sourceVersion: 'v2-amended',
        publicationDate: '2026-12-26',
        effectiveDate: '2026-12-26',
        lastVerifiedAt: '2026-12-26',
      },
    });
    expect(allowedAmendment.ok).toBe(true);
    expect(allowedAmendment.amendmentRecord.versionHistory.length).toBe(1);
    const prior = allowedAmendment.records.find((r) => r.id === 'notice-municipal-sample-1');
    expect(prior.verificationStatus).toBe('superseded');
    expect(prior.supersededById).toBe(allowedAmendment.amendmentRecord.id);
  });

  it('keeps user-entered notes strictly non-official and redacts sensitive text in chronology & summary', () => {
    const noteRes = createUserNote({
      noticeId: 'notice-municipal-sample-1',
      text: 'Checked board; contact 9876543210 OTP 123456',
      noteDate: '2026-12-26',
    });
    expect(noteRes.ok).toBe(true);
    expect(noteRes.note.isOfficialStatus).toBe(false);
    expect(noteRes.note.text).not.toContain('9876543210');
    expect(noteRes.note.text).not.toContain('123456');

    const chronology = buildEvidenceChronology(SAMPLE_NOTICES, [noteRes.note], 'notice-municipal-sample-1');
    const userEvent = chronology.find((e) => e.sourceType === 'user_note');
    expect(userEvent.isOfficialStatus).toBe(false);
    expect(userEvent.badge).toContain('NOT official');

    const progress = computeChecklistProgress(CITIZEN_JOURNEY_STEPS, { 'ev-notice-copy': true });
    expect(progress.requiredDone).toBe(1);
    expect(progress.percent).toBeGreaterThan(0);

    const summary = buildPrintableSummary({
      records: SAMPLE_NOTICES,
      userNotes: [noteRes.note],
      journeySteps: CITIZEN_JOURNEY_STEPS,
      checkedEvidence: { 'ev-notice-copy': true },
      referenceDate: '2026-12-26',
    });
    expect(summary).toContain('not a government authority');
    expect(summary).toContain('USER-ENTERED NOTES (NOT OFFICIAL STATUS OR DECISIONS)');
    expect(summary).not.toContain('9876543210');
    expect(summary).not.toContain('123456');
  });
});
