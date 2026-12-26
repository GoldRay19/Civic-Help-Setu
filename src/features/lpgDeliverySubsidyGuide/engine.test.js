import { describe, expect, it } from 'vitest';
import {
  SAMPLE_FIXTURES,
  SOURCE_RECORDS,
  TROUBLESHOOTING_PATHS,
  getLocalizedText,
} from './catalog.js';
import {
  addReviewedPublicRecord,
  applyReviewerAction,
  computeJourneyProgress,
  createChronologyEntry,
  detectDuplicateRecords,
  evaluateFreshness,
  filterRecords,
  groupRecordsByJurisdiction,
  validateSourceRecord,
} from './engine.js';
import { clearDraftState, loadDraftState, saveDraftState } from './storage.js';

describe('lpgDeliverySubsidyGuide engine', () => {
  it('validates all bundled catalog records cleanly', () => {
    for (const record of SOURCE_RECORDS) {
      const result = validateSourceRecord(record, { asOfDate: '2026-12-26' });
      expect(result.valid, `${record.id}: ${result.errors.join(', ')}`).toBe(true);
    }
  });

  it('rejects invalid and incomplete records including unsafe URLs and future dates', () => {
    const result = validateSourceRecord(SAMPLE_FIXTURES.invalidRecord, { asOfDate: '2026-12-26' });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(5);
    expect(result.errors.some((e) => e.includes('https://'))).toBe(true);
    expect(result.errors.some((e) => e.includes('future'))).toBe(true);
    expect(result.errors.some((e) => e.includes('jurisdiction'))).toBe(true);
  });

  it('flags stale records past review window or nextReviewDate while preserving explicit statuses', () => {
    const staleRes = evaluateFreshness(SAMPLE_FIXTURES.staleRecord, '2026-12-26', 90);
    expect(staleRes.effectiveStatus).toBe('stale');
    expect(staleRes.isStale).toBe(true);
    expect(staleRes.needsReview).toBe(true);

    const conflictRec = SOURCE_RECORDS.find((r) => r.verificationStatus === 'conflicting');
    const conflictRes = evaluateFreshness(conflictRec, '2027-06-01', 90);
    expect(conflictRes.effectiveStatus).toBe('conflicting');
    expect(conflictRes.isStale).toBe(true);

    const supersededRec = SOURCE_RECORDS.find((r) => r.verificationStatus === 'superseded');
    expect(evaluateFreshness(supersededRec, '2026-12-26').effectiveStatus).toBe('superseded');

    const unavailableRec = SOURCE_RECORDS.find((r) => r.verificationStatus === 'unavailable');
    expect(evaluateFreshness(unavailableRec, '2026-12-26').effectiveStatus).toBe('unavailable');
  });

  it('detects duplicate records by authority+URL+category, ID, and similar title', () => {
    const dupes = detectDuplicateRecords(SOURCE_RECORDS, SAMPLE_FIXTURES.duplicateRecord);
    expect(dupes.length).toBeGreaterThanOrEqual(1);
    expect(dupes[0].existingId).toBe('src-pmuy-missing-subsidy-faq');
    expect(dupes[0].reasons).toContain('same_authority_url_category');
  });

  it('keeps national, state, district, municipal, and agency records strictly separated', () => {
    const grouped = groupRecordsByJurisdiction(SOURCE_RECORDS);
    const ids = grouped.map((g) => g.id);
    expect(ids).toEqual(['national', 'state', 'district', 'municipal', 'agency']);

    const stateOnly = filterRecords(SOURCE_RECORDS, { jurisdiction: 'state', asOfDate: '2026-12-26' });
    expect(stateOnly.every((r) => r.jurisdiction === 'state')).toBe(true);

    const ioclOnly = filterRecords(SOURCE_RECORDS, { agency: 'iocl', asOfDate: '2026-12-26' });
    expect(ioclOnly.length).toBe(1);
    expect(ioclOnly[0].id).toBe('src-omc-iocl-indane');
  });

  it('enforces reviewer/maintainer permissions and records auditable version history', () => {
    const denied = applyReviewerAction(
      SOURCE_RECORDS,
      {
        recordId: 'src-pmuy-missing-subsidy-faq',
        nextStatus: 'verified',
        reviewerNote: 'Checked source.',
        timestamp: '2026-12-26',
      },
      { role: 'citizen' }
    );
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe('PERMISSION_DENIED');

    const noNote = applyReviewerAction(
      SOURCE_RECORDS,
      {
        recordId: 'src-pmuy-missing-subsidy-faq',
        nextStatus: 'verified',
        reviewerNote: '   ',
        timestamp: '2026-12-26',
      },
      { role: 'reviewer' }
    );
    expect(noNote.ok).toBe(false);
    expect(noNote.code).toBe('NOTE_REQUIRED');

    const updated = applyReviewerAction(
      SOURCE_RECORDS,
      {
        recordId: 'src-pmuy-missing-subsidy-faq',
        nextStatus: 'verified',
        reviewerNote: 'Verified FAQ Q34; redacted mobile 9876543210.',
        timestamp: '2026-12-26',
      },
      { role: 'reviewer' }
    );
    expect(updated.ok).toBe(true);
    expect(updated.record.version).toBe(2);
    expect(updated.record.verificationStatus).toBe('verified');
    expect(updated.record.reviewerNotes).not.toContain('9876543210');
    expect(updated.record.amendmentHistory).toHaveLength(2);
    expect(updated.redactedCount).toBe(1);
  });

  it('blocks duplicate or unauthorized additions via addReviewedPublicRecord', () => {
    const unauth = addReviewedPublicRecord(SOURCE_RECORDS, SAMPLE_FIXTURES.duplicateRecord, {
      role: 'citizen',
    });
    expect(unauth.code).toBe('PERMISSION_DENIED');

    const dupe = addReviewedPublicRecord(
      SOURCE_RECORDS,
      SAMPLE_FIXTURES.duplicateRecord,
      { role: 'maintainer' },
      { asOfDate: '2026-12-26' }
    );
    expect(dupe.code).toBe('DUPLICATE_DETECTED');
  });

  it('computes guided journey progress for steps and required vs optional evidence', () => {
    const path = TROUBLESHOOTING_PATHS.delivery;
    const progress = computeJourneyProgress(path, ['del-1', 'del-2'], ['del-ev-1']);
    expect(progress.completedSteps).toBe(2);
    expect(progress.totalSteps).toBe(path.steps.length);
    expect(progress.stepPercent).toBe(40);
    expect(progress.requiredEvidenceDone).toBe(1);
    expect(progress.requiredEvidenceTotal).toBe(2);
    expect(progress.optionalEvidenceDone).toBe(0);
    expect(progress.nextStep.id).toBe('del-3');
  });

  it('tags user chronology entries as user_entered and never official status', () => {
    const empty = createChronologyEntry({ note: '   ' });
    expect(empty.ok).toBe(false);

    const created = createChronologyEntry({
      date: '2026-12-20',
      note: 'Spoke to counter; OTP 112233 was requested early.',
      category: 'delivery',
    });
    expect(created.ok).toBe(true);
    expect(created.entry.sourceType).toBe('user_entered');
    expect(created.entry.officialStatus).toBe(false);
    expect(created.entry.note).not.toContain('112233');
    expect(created.redactedCount).toBe(1);
  });

  it('saves, recovers, handles corrupt drafts, and clears safely', () => {
    const testKey = 'civic_lpg_test_draft_key';
    clearDraftState(testKey);

    const saved = saveDraftState(
      {
        category: 'subsidy',
        chronology: [{ id: 'n1', note: 'My note with PAN ABCDE1234F' }],
      },
      testKey
    );
    expect(saved.saved).toBe(true);

    const loaded = loadDraftState(testKey);
    expect(loaded.recovered).toBe(true);
    expect(loaded.draft.category).toBe('subsidy');
    expect(loaded.draft.chronology[0].note).not.toContain('ABCDE1234F');

    clearDraftState(testKey);
    expect(loadDraftState(testKey).recovered).toBe(false);
  });

  it('falls back to English for unknown locale keys', () => {
    expect(getLocalizedText('hi', 'title')).toContain('LPG Delivery Exception');
  });
});
