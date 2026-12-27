import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  INITIAL_DISCLOSURE_RECORDS,
} from './dataset.js';
import {
  addReviewerNote,
  buildAuditTrail,
  buildDisclosuresCsv,
  buildPrintableSummary,
  computeJourneyProgress,
  enrichRecords,
  filterRecords,
  groupByJurisdiction,
  submitCandidateRecord,
  transitionVerificationStatus,
} from './disclosureEngine.js';

describe('disclosureEngine — filtering, grouping, workflows, and summaries (#6099)', () => {
  const enriched = enrichRecords(INITIAL_DISCLOSURE_RECORDS, DEFAULT_REFERENCE_DATE);

  it('keeps all five jurisdiction tiers separated when grouping', () => {
    const groups = groupByJurisdiction(enriched);
    expect(groups.map((g) => g.level)).toEqual([
      'national',
      'state',
      'district',
      'municipal',
      'agency',
    ]);
  });

  it('filters accurately by jurisdiction, verification flag, batch status, accessibility, and search', () => {
    expect(filterRecords(enriched, { jurisdiction: 'district' }).length).toBe(2);
    expect(filterRecords(enriched, { batchStatus: 'cancelled' }).length).toBe(2);
    expect(filterRecords(enriched, { verificationStatus: 'stale' }).length).toBe(1);
    expect(
      filterRecords(enriched, { accessibilityFeature: 'screenReaderWorkstation' }).length
    ).toBeGreaterThanOrEqual(3);
    expect(filterRecords(enriched, { query: 'solar' }).length).toBe(2);
    expect(filterRecords(enriched, { showSuperseded: false }).some((r) => r.verificationStatus === 'superseded')).toBe(false);
    expect(filterRecords(enriched, { query: 'nonexistent-xyz-999' })).toHaveLength(0);
  });

  it('computes required vs optional citizen journey progress', () => {
    const progress = computeJourneyProgress(EVIDENCE_CHECKLIST_ITEMS, [
      'ev-acknowledgement',
      'ev-notice-copy',
    ]);
    expect(progress.requiredDone).toBe(2);
    expect(progress.requiredTotal).toBe(3);
    expect(progress.optionalDone).toBe(0);
    expect(progress.percent).toBe(33);
  });

  it('enforces role boundaries on draft submission, reviewer notes, and verification transitions', () => {
    const blockedDraft = submitCandidateRecord({
      candidate: { title: 'Test' },
      existingRecords: INITIAL_DISCLOSURE_RECORDS,
      role: 'public_viewer',
    });
    expect(blockedDraft.ok).toBe(false);

    const invalidDraft = submitCandidateRecord({
      candidate: { title: 'Missing fields', sourceUrl: 'http://bad.example' },
      existingRecords: INITIAL_DISCLOSURE_RECORDS,
      role: 'contributor',
    });
    expect(invalidDraft.ok).toBe(false);
    expect(invalidDraft.validationErrors.length).toBeGreaterThan(0);

    const validDraft = submitCandidateRecord({
      candidate: {
        id: 'CAND-1',
        title: 'Duplicate District Check',
        issuingAuthority: 'Illustrative District Skill Development Office',
        jurisdictionLevel: 'district',
        jurisdictionCode: 'DIST-DEMO-01',
        jurisdictionLabel: 'Sample District (Illustrative)',
        centreCode: 'DSC-DEMO-07',
        batchCode: 'DEO-2026-W2',
        sourceUrl: 'https://www.skillindiadigital.gov.in/',
        publicationDate: '2026-12-01',
        effectiveDate: '2026-12-05',
      },
      existingRecords: INITIAL_DISCLOSURE_RECORDS,
      role: 'contributor',
    });
    expect(validDraft.ok).toBe(true);
    expect(validDraft.record.verificationStatus).toBe('unverified');
    expect(validDraft.duplicates.length).toBeGreaterThan(0);

    const blockedNote = addReviewerNote({
      records: INITIAL_DISCLOSURE_RECORDS,
      recordId: 'NAT-MSDE-2026-001',
      noteText: 'Should fail',
      role: 'contributor',
    });
    expect(blockedNote.ok).toBe(false);

    const okNote = addReviewerNote({
      records: INITIAL_DISCLOSURE_RECORDS,
      recordId: 'NAT-MSDE-2026-001',
      noteText: 'Verified copy; contact OTP 999911 omitted',
      role: 'reviewer',
    });
    expect(okNote.ok).toBe(true);
    expect(okNote.redactedCount).toBe(1);
    expect(buildAuditTrail(okNote.records)[0].action).toBe('add_reviewer_note');

    const blockedVerify = transitionVerificationStatus({
      records: INITIAL_DISCLOSURE_RECORDS,
      recordId: 'AGY-NSDC-2026-042',
      nextStatus: 'verified',
      role: 'reviewer',
    });
    expect(blockedVerify.ok).toBe(false);

    const okVerify = transitionVerificationStatus({
      records: INITIAL_DISCLOSURE_RECORDS,
      recordId: 'AGY-NSDC-2026-042',
      nextStatus: 'stale',
      role: 'reviewer',
    });
    expect(okVerify.ok).toBe(true);
    expect(okVerify.records.find((r) => r.id === 'AGY-NSDC-2026-042').verificationStatus).toBe('stale');
  });

  it('keeps official published info strictly separated from private notes in printable summary & CSV', () => {
    const summary = buildPrintableSummary({
      selectedRecord: INITIAL_DISCLOSURE_RECORDS[0],
      checklistItems: EVIDENCE_CHECKLIST_ITEMS,
      checkedIds: ['ev-acknowledgement'],
      userNotes: { general: 'Follow up OTP 445566' },
      generatedAt: DEFAULT_REFERENCE_DATE,
    });
    expect(summary).toContain('PUBLISHED SOURCE INFORMATION (REFERENCE)');
    expect(summary).toContain('USER-ENTERED PRIVATE NOTES (NOT OFFICIAL CASE STATUS)');
    expect(summary).toContain('[REDACTED-OTP]');
    expect(summary).not.toContain('445566');

    const csv = buildDisclosuresCsv([{ ...INITIAL_DISCLOSURE_RECORDS[0], centreName: '=EVIL()' }]);
    expect(csv).toContain('"\'=EVIL()"');
  });
});
