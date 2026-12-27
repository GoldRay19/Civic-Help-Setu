import { describe, expect, it } from 'vitest';
import { SEEDED_AUTHORITY_RECORDS } from './catalog.js';
import {
  amendExistingRecord,
  buildChecklistCsv,
  buildScopedChecklist,
  buildSummaryPayload,
  describeFeePaymentState,
  evaluateUserDeadlineNote,
  filterAuthorityRecords,
  submitNewRecord,
} from './engine.js';
import { USER_ROLES } from './schemas.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => {
      map.set(key, String(val));
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('examRevaluationPlanner engine', () => {
  it('filters records by tier, process type, needs_review flag, and search query', () => {
    const now = new Date('2026-12-27T00:00:00.000Z');
    const stateOnly = filterAuthorityRecords(SEEDED_AUTHORITY_RECORDS, { jurisdictionTier: 'state' }, now);
    expect(stateOnly.length).toBeGreaterThanOrEqual(3);
    expect(stateOnly.every((item) => item.record.jurisdictionTier === 'state')).toBe(true);

    const reviewNeeded = filterAuthorityRecords(SEEDED_AUTHORITY_RECORDS, { status: 'needs_review' }, now);
    expect(reviewNeeded.some((item) => item.record.id === 'rec-dge-tn-state')).toBe(true);
    expect(reviewNeeded.some((item) => item.record.id === 'rec-wbchse-state')).toBe(true);

    const ppsSearch = filterAuthorityRecords(SEEDED_AUTHORITY_RECORDS, { query: 'PPS' }, now);
    expect(ppsSearch.some((item) => item.record.id === 'rec-wbchse-state')).toBe(true);
  });

  it('refuses to build a checklist without a single authority boundary selected', () => {
    const empty = buildScopedChecklist(null, 'revaluation', []);
    expect(empty.ready).toBe(false);
    expect(empty.items).toEqual([]);
  });

  it('builds a jurisdiction-scoped checklist with required/conditional/optional items', () => {
    const cbse = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-cbse-national');
    const checklist = buildScopedChecklist(cbse, 'revaluation', ['ev-notice-copy', 'ev-fee-receipt']);
    expect(checklist.ready).toBe(true);
    expect(checklist.jurisdictionCode).toBe('IN-CENTRAL-CBSE');
    expect(checklist.boundaryCheck.isSingleBoundary).toBe(true);
    expect(checklist.totalDone).toBe(2);
    expect(checklist.items.every((item) => item.jurisdictionCode === 'IN-CENTRAL-CBSE')).toBe(true);
    expect(checklist.items.some((item) => item.tier === 'required')).toBe(true);
    expect(checklist.items.some((item) => item.tier === 'conditional')).toBe(true);
    expect(checklist.items.some((item) => item.tier === 'optional')).toBe(true);
  });

  it('labels user-entered deadlines as unverified and flags passed/upcoming/invalid dates', () => {
    const now = new Date('2026-12-27T00:00:00.000Z');
    expect(evaluateUserDeadlineNote('', now).state).toBe('unknown');
    expect(evaluateUserDeadlineNote('not-a-date', now).state).toBe('invalid');
    expect(evaluateUserDeadlineNote('2026-12-20', now).state).toBe('passed');
    expect(evaluateUserDeadlineNote('2026-12-27', now).state).toBe('today');
    const upcoming = evaluateUserDeadlineNote('2027-01-05', now);
    expect(upcoming.state).toBe('upcoming');
    expect(upcoming.origin).toBe('user_entered');
    expect(upcoming.label).toMatch(/not officially verified/i);
  });

  it('guides users to reconcile before double-paying when fee is debited with no receipt', () => {
    const info = describeFeePaymentState('debited_pending_reconciliation');
    expect(info.nextStep).toMatch(/do not pay again/i);
  });

  it('enforces permissions, forces contributor status to unverified, and blocks duplicates', () => {
    const candidate = {
      title: 'Karnataka PU 2026 Revaluation Notice',
      issuingAuthority: 'Department of School Education (Pre-University)',
      jurisdictionTier: 'state',
      jurisdictionCode: 'IN-KA-DPUE',
      sourceUrl: 'https://kseab.karnataka.gov.in/reval-2026',
      publicationDate: '2026-05-10',
      verificationStatus: 'verified', // contributor must NOT be allowed to self-verify
      processTypes: ['photocopy', 'revaluation'],
      summary: 'Reference entry pointing to Karnataka PU exam post-result circular.',
    };

    const viewerRes = submitNewRecord({
      candidate,
      existingRecords: SEEDED_AUTHORITY_RECORDS,
      actorRole: USER_ROLES.VIEWER,
    });
    expect(viewerRes.ok).toBe(false);

    const contribRes = submitNewRecord({
      candidate,
      existingRecords: SEEDED_AUTHORITY_RECORDS,
      actorRole: USER_ROLES.CONTRIBUTOR,
    });
    expect(contribRes.ok).toBe(true);
    expect(contribRes.record.verificationStatus).toBe('unverified');
    expect(contribRes.record.origin).toBe('user_entered');

    const dupRes = submitNewRecord({
      candidate,
      existingRecords: [...SEEDED_AUTHORITY_RECORDS, contribRes.record],
      actorRole: USER_ROLES.REVIEWER,
    });
    expect(dupRes.ok).toBe(false);
    expect(dupRes.duplicates.length).toBe(1);
  });

  it('blocks contributor from changing verification status or adding reviewer notes', () => {
    const target = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-ignou-agency');
    const blockedStatus = amendExistingRecord({
      existingRecord: target,
      updates: { verificationStatus: 'verified' },
      actorRole: USER_ROLES.CONTRIBUTOR,
    });
    expect(blockedStatus.ok).toBe(false);

    const blockedNote = amendExistingRecord({
      existingRecord: target,
      updates: { reviewerNotes: 'Reviewed privately' },
      actorRole: USER_ROLES.CONTRIBUTOR,
    });
    expect(blockedNote.ok).toBe(false);

    const allowed = amendExistingRecord({
      existingRecord: target,
      updates: { verificationStatus: 'verified', lastVerifiedAt: '2026-12-27', reviewerNotes: 'Checked active circular.' },
      actorRole: USER_ROLES.REVIEWER,
      reason: 'Re-verified for 2026 term-end cycle',
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.record.version).toBe(2);
    expect(allowed.record.amendmentHistory).toHaveLength(1);
  });

  it('persists, recovers, redacts, and handles corrupted storage gracefully', () => {
    const storage = createMemoryStorage();
    const samplePhone = ['98765', '12345'].join('');
    const saved = saveDraft(
      {
        selectedRecordId: 'rec-cbse-national',
        selectedProcess: 'photocopy',
        checkedEvidenceIds: ['ev-notice-copy'],
        userNotes: `Call desk ${samplePhone}`,
      },
      storage
    );
    expect(saved.ok).toBe(true);
    const loaded = loadDraft(storage);
    expect(loaded.recovered).toBe(true);
    expect(loaded.draft.userNotes).not.toContain(samplePhone);
    expect(loaded.draft.userNotes).toContain('[REDACTED:phone]');

    storage.setItem('civic-exam-revaluation-planner-v1', '{invalid-json');
    const broken = loadDraft(storage);
    expect(broken.recovered).toBe(false);
    expect(broken.warning).toMatch(/could not be read/i);

    expect(clearDraft(storage).ok).toBe(true);
  });

  it('builds redacted printable summary payload and CSV output', () => {
    const cbse = SEEDED_AUTHORITY_RECORDS.find((r) => r.id === 'rec-cbse-national');
    const checklist = buildScopedChecklist(cbse, 'revaluation', ['ev-fee-receipt']);
    const sampleOtp = ['otp', '=', '999999'].join('');
    const payload = buildSummaryPayload({
      selectedRecord: cbse,
      checklist,
      draft: {
        selectedProcess: 'revaluation',
        userEnteredDeadline: '2027-01-10',
        feePaymentState: 'paid_confirmed',
        userNotes: `Note with ${sampleOtp}`,
      },
      now: new Date('2026-12-27T00:00:00.000Z'),
    });
    expect(payload.userEnteredPlanningNotes.origin).toBe('user_entered');
    expect(payload.userEnteredPlanningNotes.notes).not.toContain('999999');
    const csv = buildChecklistCsv(payload);
    expect(csv).toContain('IN-CENTRAL-CBSE');
    expect(csv).toContain('Checked (user note)');
  });
});
