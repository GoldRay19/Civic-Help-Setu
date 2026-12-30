import { describe, expect, it } from 'vitest';
import { COMPLIANCE_RECORDS, INITIAL_REVIEW_QUEUE } from './catalog.js';
import {
  applyReviewDecision,
  buildRedactedAuditJson,
  buildRedactedCitizenSummary,
  buildSummaryMetrics,
  compareNoticeVersions,
  detectDuplicateSubmission,
  evaluateFreshness,
  getJurisdictionOptions,
  queryComplianceRecords,
  submitPublicNoticeUpdate,
  validateWorkflowStep,
} from './engine.js';
import {
  STORAGE_KEY,
  createInitialDraft,
  loadSavedDraft,
  purgeSavedDraft,
  saveDraftWithConsent,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    size: () => map.size,
  };
}

describe('freshness, jurisdiction isolation, facets & pagination', () => {
  it('classifies fresh, aging, stale, and unverified timestamps honestly', () => {
    expect(evaluateFreshness('2026-12-01T09:00:00Z', '2026-12-30').status).toBe('fresh');
    expect(evaluateFreshness('2026-09-22T14:00:00Z', '2026-12-30').status).toBe('aging');
    expect(evaluateFreshness('2026-02-14T11:00:00Z', '2026-12-30').status).toBe('stale');
    expect(evaluateFreshness(null, '2026-12-30').status).toBe('unverified');
  });

  it('flags mixed authorities and strictly isolates when filtered by authorityId', () => {
    const all = queryComplianceRecords(COMPLIANCE_RECORDS, { pageSize: 10 });
    expect(all.mixesAuthorities).toBe(true);
    expect(all.distinctAuthorityCount).toBe(6);

    const centralOnly = queryComplianceRecords(COMPLIANCE_RECORDS, {
      authorityId: 'auth-central-moe',
    });
    expect(centralOnly.mixesAuthorities).toBe(false);
    expect(centralOnly.total).toBe(1);
    expect(centralOnly.items[0].authorityId).toBe('auth-central-moe');
  });

  it('filters by state/district/municipality, incompleteOnly, sorts, and paginates', () => {
    const opts = getJurisdictionOptions(COMPLIANCE_RECORDS, { state: 'Maharashtra' });
    expect(opts.districts).toEqual(['Pune']);
    expect(opts.municipalities).toEqual(['Pune Municipal Corporation']);

    const paged1 = queryComplianceRecords(COMPLIANCE_RECORDS, { page: 1, pageSize: 3 });
    const paged2 = queryComplianceRecords(COMPLIANCE_RECORDS, { page: 2, pageSize: 3 });
    expect(paged1.totalPages).toBe(2);
    expect(paged1.items).toHaveLength(3);
    expect(paged2.items).toHaveLength(3);
    expect(paged1.items[0].id).not.toBe(paged2.items[0].id);

    const incomplete = queryComplianceRecords(COMPLIANCE_RECORDS, { incompleteOnly: true, pageSize: 10 });
    expect(incomplete.total).toBeGreaterThanOrEqual(4);
    expect(incomplete.allMatches.every((r) => r.completeness.isIncomplete)).toBe(true);

    const conflicting = queryComplianceRecords(COMPLIANCE_RECORDS, {
      complianceStatus: 'conflicting_notices',
    });
    expect(conflicting.total).toBe(1);
    expect(conflicting.items[0].hasConflict).toBe(true);
  });

  it('compares notice versions field-by-field and flags superseded/withdrawn states', () => {
    const delhi = COMPLIANCE_RECORDS.find((r) => r.id === 'rec-dl-central-sample-01');
    const diff = compareNoticeVersions(delhi.sourceDocuments[1], delhi.sourceDocuments[0]);
    expect(diff.canCompare).toBe(true);
    expect(diff.olderState).toBe('superseded');
    expect(diff.newerState).toBe('current');
    expect(diff.changedCount).toBeGreaterThanOrEqual(4);
  });
});

describe('workflow transitions, admin review & duplicate detection', () => {
  it('validates each workflow step and blocks PII notes before export', () => {
    const draft = createInitialDraft();
    expect(validateWorkflowStep(0, draft).valid).toBe(false);

    const withRec = { ...draft, selectedRecordId: 'rec-mh-state-sample-02' };
    expect(validateWorkflowStep(0, withRec).valid).toBe(true);
    expect(validateWorkflowStep(1, withRec).valid).toBe(false);

    const withPii = {
      ...withRec,
      neededAccommodations: ['compensatory_time'],
      examCycleNote: 'Call 9876543210 for update',
    };
    expect(validateWorkflowStep(1, withPii).valid).toBe(false);
    expect(validateWorkflowStep(4, withPii).valid).toBe(false);

    const step2Warnings = validateWorkflowStep(2, withPii).warnings;
    expect(step2Warnings.some((w) => w.includes('conflict'))).toBe(true);
    expect(validateWorkflowStep(3, withPii).valid).toBe(false);
  });

  it('detects duplicate submissions and enforces role-aware review permissions', () => {
    const dup = detectDuplicateSubmission(
      {
        universityName: 'Illustrative State Public University — Pune',
        referenceCode: 'SAMPLE/MH/EXAM/2026/109',
        noticeTitle: 'Different title',
      },
      COMPLIANCE_RECORDS,
      INITIAL_REVIEW_QUEUE,
    );
    expect(dup.isDuplicate).toBe(true);
    expect(dup.matches[0].score).toBe(1);

    const readOnlyAttempt = submitPublicNoticeUpdate(
      {},
      'citizen_viewer',
      COMPLIANCE_RECORDS,
      INITIAL_REVIEW_QUEUE,
    );
    expect(readOnlyAttempt.ok).toBe(false);

    const created = submitPublicNoticeUpdate(
      {
        universityName: 'Illustrative State Public University — Pune',
        authorityId: 'auth-state-mh',
        authorityType: 'state_university',
        state: 'Maharashtra',
        district: 'Pune',
        municipality: 'Pune Municipal Corporation',
        officeName: 'Controller of Examinations',
        noticeTitle: 'Faculty Exam Circular — Compensatory Time Clarification',
        referenceCode: 'SAMPLE/MH/EXAM/2026/109',
        publishedAt: '2026-12-20',
        sourceUrl: 'https://disabilityaffairs.gov.in/',
        summary: 'Submitting duplicate reference code to test automated duplicate detection flagging.',
      },
      'community_contributor',
      COMPLIANCE_RECORDS,
      INITIAL_REVIEW_QUEUE,
    );
    expect(created.ok).toBe(true);
    expect(created.item.status).toBe('duplicate_flagged');

    const deniedReview = applyReviewDecision(created.item, 'flag_conflict', 'community_contributor');
    expect(deniedReview.ok).toBe(false);

    const deniedApprove = applyReviewDecision(created.item, 'approve_for_display', 'record_reviewer');
    expect(deniedApprove.ok).toBe(false);

    const approved = applyReviewDecision(
      created.item,
      'approve_for_display',
      'authority_steward',
      'Verified source link in local preview.',
    );
    expect(approved.ok).toBe(true);
    expect(approved.updatedItem.status).toBe('approved_preview_only');
    expect(approved.auditEvent.type).toBe('review_decision_recorded');
  });

  it('produces consistent summary metrics and redacted exports', () => {
    const metrics = buildSummaryMetrics(COMPLIANCE_RECORDS);
    expect(metrics.totalRecords).toBe(COMPLIANCE_RECORDS.length);
    expect(metrics.supersededOrWithdrawnCount).toBe(2);

    const draft = {
      ...createInitialDraft(),
      selectedRecordId: 'rec-od-state-sample-06',
      neededAccommodations: ['scribe_and_reader'],
      examCycleNote: 'Check email test@example.org before deadline',
    };
    const rec = COMPLIANCE_RECORDS.find((r) => r.id === 'rec-od-state-sample-06');
    const txt = buildRedactedCitizenSummary(draft, rec);
    expect(txt).toContain('Submitted to any government/university portal: NO');
    expect(txt).toContain('Unavailable (DEPwD baseline: 20 min/hr)');
    expect(txt).toContain('[REDACTED_EMAIL]');
    expect(txt).not.toContain('test@example.org');

    const json = JSON.parse(buildRedactedAuditJson(draft, rec));
    expect(json.submittedToOfficialPortal).toBe(false);
    expect(json.examCycleNote).not.toContain('test@example.org');
  });
});

describe('consent-gated local draft persistence & recovery', () => {
  it('writes zero bytes without consent and recovers/purges cleanly with consent', () => {
    const store = createMemoryStorage();
    const initial = createInitialDraft();
    const blocked = saveDraftWithConsent(initial, store);
    expect(blocked.saved).toBe(false);
    expect(store.size()).toBe(0);

    const optedIn = {
      ...initial,
      consentGiven: true,
      privacyMode: 'local_opt_in',
      step: 2,
      selectedRecordId: 'rec-dl-central-sample-01',
      examCycleNote: 'Check hall room number with EOC; email secret@example.org',
    };
    const saved = saveDraftWithConsent(optedIn, store);
    expect(saved.saved).toBe(true);
    expect(store.size()).toBe(1);

    const recovered = loadSavedDraft(store);
    expect(recovered.recovered).toBe(true);
    expect(recovered.draft.step).toBe(2);
    expect(recovered.draft.examCycleNote).not.toContain('secret@example.org');

    purgeSavedDraft(store);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers gracefully from corrupt JSON in local storage', () => {
    const store = createMemoryStorage();
    store.setItem(STORAGE_KEY, '{corrupt json');
    const loaded = loadSavedDraft(store);
    expect(loaded.ok).toBe(false);
    expect(loaded.recovered).toBe(false);
    expect(loaded.draft.step).toBe(0);
  });
});
