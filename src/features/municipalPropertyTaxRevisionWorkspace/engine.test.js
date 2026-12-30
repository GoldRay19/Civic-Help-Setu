import { describe, expect, it } from 'vitest';
import {
  ASSESSMENT_RECORDS,
  AUTHORITIES,
  INITIAL_ADMIN_SUBMISSIONS,
  OFFICES,
  SOURCE_DOCUMENTS,
  STATUS_HISTORY_EVENTS,
} from './catalog.js';
import {
  buildObjectionEvidencePacket,
  compareDocumentVersions,
  computeVisualSummaries,
  computeWorkflowProgress,
  detectDuplicateSubmission,
  exportPacketText,
  exportRecordsCsv,
  filterRecords,
  getAuditTimeline,
  getCascadingJurisdictionOptions,
  indexById,
  paginateItems,
  transitionSubmissionReview,
  validateAndStageSubmission,
  validateWorkflowStep,
} from './engine.js';
import { ROLES } from './privacy.js';
import { DOCUMENT_STATES, RECORD_TYPES, REVIEW_STATUSES, VERIFICATION_STATES } from './schema.js';
import {
  STORAGE_KEY,
  clearWorkspaceStorage,
  createDefaultPersistedState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    dump: () => Object.fromEntries(store.entries()),
  };
}

describe('filtering, jurisdiction isolation, sorting, and pagination (#5800)', () => {
  it('cascades states -> districts -> authorities cleanly', () => {
    const ka = getCascadingJurisdictionOptions(AUTHORITIES, 'IN-KA', 'ALL');
    expect(ka.districts.map((d) => d.code)).toEqual(['KA-BLR-URBAN']);
    expect(ka.authorities.map((a) => a.id)).toEqual(['ulb-ka-bbmp']);
  });

  it('strictly isolates records by authority and never mixes jurisdictions', () => {
    const result = filterRecords({
      records: ASSESSMENT_RECORDS,
      authorities: AUTHORITIES,
      offices: OFFICES,
      documents: SOURCE_DOCUMENTS,
      filters: { authorityId: 'ulb-ka-bbmp' },
    });
    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items.every((r) => r.authorityId === 'ulb-ka-bbmp')).toBe(true);
    expect(result.excludedByJurisdiction).toBeGreaterThan(0);
  });

  it('handles search, facets (incomplete/conflicting/withdrawn), sorting, and pagination', () => {
    const conflicting = filterRecords({
      records: ASSESSMENT_RECORDS,
      authorities: AUTHORITIES,
      offices: OFFICES,
      documents: SOURCE_DOCUMENTS,
      filters: { verificationState: VERIFICATION_STATES.CONFLICTING },
    });
    expect(conflicting.items.map((r) => r.id)).toEqual(['rec-bbmp-001']);

    const withdrawn = filterRecords({
      records: ASSESSMENT_RECORDS,
      authorities: AUTHORITIES,
      offices: OFFICES,
      documents: SOURCE_DOCUMENTS,
      filters: { documentState: DOCUMENT_STATES.WITHDRAWN },
    });
    expect(withdrawn.items.map((r) => r.id)).toEqual(['rec-bmc-002']);

    const incomplete = filterRecords({
      records: ASSESSMENT_RECORDS,
      authorities: AUTHORITIES,
      offices: OFFICES,
      documents: SOURCE_DOCUMENTS,
      filters: { incompleteOnly: true, sortBy: 'completenessAsc' },
    });
    expect(incomplete.items[0].id).toBe('rec-lmc-001');

    const page1 = paginateItems(ASSESSMENT_RECORDS, 1, 4);
    const page3 = paginateItems(ASSESSMENT_RECORDS, 3, 4);
    expect(page1.items).toHaveLength(4);
    expect(page1.totalPages).toBe(3);
    expect(page3.hasNext).toBe(false);
    expect(page3.items.length).toBeGreaterThan(0);
  });
});

describe('provenance diffing, audit timeline, and visual summaries (#5800)', () => {
  it('computes field-level version comparison and warns on cross-authority comparisons', () => {
    const v1 = SOURCE_DOCUMENTS.find((d) => d.id === 'doc-mcd-rev-v1');
    const v2 = SOURCE_DOCUMENTS.find((d) => d.id === 'doc-mcd-rev-v2');
    const sameAuthDiff = compareDocumentVersions(v1, v2);
    expect(sameAuthDiff.valid).toBe(true);
    expect(sameAuthDiff.sameAuthority).toBe(true);
    expect(sameAuthDiff.summary.changed).toBeGreaterThan(0);

    const bbmc = SOURCE_DOCUMENTS.find((d) => d.id === 'doc-bbmp-circ-b');
    expect(compareDocumentVersions(v1, bbmc).sameAuthority).toBe(false);
  });

  it('excludes any live government status events and honors authority filtering', () => {
    const withFakeLive = [
      ...STATUS_HISTORY_EVENTS,
      {
        id: 'evt-fake',
        recordId: 'rec-mcd-001',
        authorityId: 'ulb-dl-mcd',
        eventType: 'notice_published',
        summary: 'Fake live',
        timestamp: '2026-12-30T00:00:00Z',
        sourceAttribution: 'none',
        isLiveGovernmentStatus: true,
      },
    ];
    const timeline = getAuditTimeline(withFakeLive, { authorityId: 'ulb-dl-mcd' });
    expect(timeline.some((e) => e.id === 'evt-fake')).toBe(false);
    expect(timeline.every((e) => e.authorityId === 'ulb-dl-mcd')).toBe(true);
  });

  it('builds consistent visual summary counts and exports safe CSV', () => {
    const all = filterRecords({
      records: ASSESSMENT_RECORDS,
      authorities: AUTHORITIES,
      offices: OFFICES,
      documents: SOURCE_DOCUMENTS,
      filters: {},
    });
    const summary = computeVisualSummaries({
      records: ASSESSMENT_RECORDS,
      diagnosticsById: all.diagnosticsById,
      documents: SOURCE_DOCUMENTS,
      authorities: AUTHORITIES,
    });
    expect(summary.totalRecords).toBe(ASSESSMENT_RECORDS.length);
    expect(summary.totalUnavailableFields).toBeGreaterThan(0);
    expect(summary.byAuthority).toHaveLength(AUTHORITIES.length);

    const csv = exportRecordsCsv(ASSESSMENT_RECORDS, all.diagnosticsById, indexById(AUTHORITIES));
    expect(csv.split('\n')).toHaveLength(ASSESSMENT_RECORDS.length + 1);
    expect(csv).toContain('MCD-REV-2026-02');
  });
});

describe('workflow validation, packet export, duplicate detection, and RBAC transitions (#5800)', () => {
  it('validates each workflow step and builds redacted evidence packet', () => {
    expect(validateWorkflowStep(0, { authorityId: '', journeyId: 'notice-revision', boundaryAcknowledged: false }).valid).toBe(false);
    expect(validateWorkflowStep(0, { authorityId: 'ulb-dl-mcd', journeyId: 'notice-revision', boundaryAcknowledged: true }).valid).toBe(true);
    expect(validateWorkflowStep(1, { selectedRecordId: '', noticeUnavailable: false }).valid).toBe(false);
    expect(validateWorkflowStep(1, { selectedRecordId: '', noticeUnavailable: true, noticeIssueDate: '2026-02-30' }).valid).toBe(false);
    expect(validateWorkflowStep(2, { checkedEvidenceIds: [] }).valid).toBe(false);
    expect(validateWorkflowStep(2, { checkedEvidenceIds: ['ev-notice-copy', 'ev-written-grounds'] }).valid).toBe(true);
    expect(validateWorkflowStep(3, { objectionGrounds: 'too short' }).valid).toBe(false);

    const draft = {
      authorityId: 'ulb-dl-mcd',
      journeyId: 'area-usage-objection',
      selectedRecordId: 'rec-mcd-001',
      noticeUnavailable: false,
      boundaryAcknowledged: true,
      noticeCategory: 'usage_change',
      noticeIssueDate: '2026-10-01',
      assessmentPeriod: '2026-27',
      revisionTrigger: 'area_or_usage_mismatch',
      checkedEvidenceIds: ['ev-notice-copy', 'ev-written-grounds'],
      objectionGrounds: 'Floor is residential self-occupied. Phone 9876543210 UPIC12345678.',
      requestedCorrection: 'Correct usage factor in municipal record.',
      representativeMode: true,
    };
    expect(computeWorkflowProgress(draft).percent).toBe(100);

    const packet = buildObjectionEvidencePacket({
      draft,
      record: ASSESSMENT_RECORDS[0],
      authority: AUTHORITIES[0],
      office: OFFICES[0],
      docs: [SOURCE_DOCUMENTS[2]],
    });
    expect(packet.privacyRedactionApplied).toBe(true);
    expect(packet.objectionGroundsRedacted).not.toContain('9876543210');
    expect(packet.objectionGroundsRedacted).not.toContain('UPIC12345678');

    const text = exportPacketText(packet);
    expect(text).toContain('NOT AN OFFICIAL FILING');
    expect(text).not.toContain('9876543210');
  });

  it('detects exact and fuzzy duplicates only within the same authority', () => {
    const exactDup = detectDuplicateSubmission(
      {
        authorityId: 'ulb-dl-mcd',
        noticeCode: 'MCD-REV-2026-02',
        title: 'Duplicate notice',
        recordType: RECORD_TYPES.OBJECTION_PROCEDURE,
      },
      { existingRecords: ASSESSMENT_RECORDS, existingSubmissions: INITIAL_ADMIN_SUBMISSIONS },
    );
    expect(exactDup.isProbableDuplicate).toBe(true);
    expect(exactDup.matches[0].reason).toBe('exact_canonical_notice_code');

    const crossAuthority = detectDuplicateSubmission(
      {
        authorityId: 'ulb-up-lmc',
        noticeCode: 'MCD-REV-2026-02',
        title: 'Self-Assessment Rectification & Revision Objection Process',
        recordType: RECORD_TYPES.OBJECTION_PROCEDURE,
      },
      { existingRecords: ASSESSMENT_RECORDS, existingSubmissions: [] },
    );
    expect(crossAuthority.isProbableDuplicate).toBe(false);
  });

  it('validates staged public submissions and enforces RBAC review transitions with audit events', () => {
    const bad = validateAndStageSubmission(
      {
        authorityId: 'ulb-dl-mcd',
        title: 'Civic update',
        summary: 'Short',
        sourceUrl: 'javascript:alert(1)',
        aadhaar: '123456789012',
      },
      { authorities: AUTHORITIES, existingRecords: ASSESSMENT_RECORDS, existingSubmissions: [] },
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.some((e) => e.includes('prohibited sensitive fields'))).toBe(true);
    expect(bad.errors.some((e) => e.includes('https://'))).toBe(true);

    const good = validateAndStageSubmission(
      {
        authorityId: 'ulb-dl-mcd',
        recordType: RECORD_TYPES.OBJECTION_PROCEDURE,
        noticeCode: 'MCD-NEW-2026-99',
        title: 'MCD Zonal Hearing Appointment Notice Update',
        summary: 'Updated zonal counter timings notice linked to official MCD portal.',
        sourceUrl: 'https://mcdonline.nic.in/',
        publicationDate: '2026-12-28',
      },
      { authorities: AUTHORITIES, existingRecords: ASSESSMENT_RECORDS, existingSubmissions: [], role: ROLES.CITIZEN },
    );
    expect(good.valid).toBe(true);
    expect(good.event.isLiveGovernmentStatus).toBe(false);

    const denied = transitionSubmissionReview({
      submission: good.submission,
      nextStatus: REVIEW_STATUSES.APPROVED_GUIDANCE,
      role: ROLES.REVIEWER,
    });
    expect(denied.ok).toBe(false);

    const approved = transitionSubmissionReview({
      submission: good.submission,
      nextStatus: REVIEW_STATUSES.APPROVED_GUIDANCE,
      role: ROLES.ADMIN,
      reviewerNote: 'Verified HTTPS circular.',
    });
    expect(approved.ok).toBe(true);
    expect(approved.submission.reviewStatus).toBe(REVIEW_STATUSES.APPROVED_GUIDANCE);
    expect(approved.event.isLiveGovernmentStatus).toBe(false);
  });
});

describe('local storage opt-in persistence and interrupted-session recovery (#5800)', () => {
  it('saves only when opted in, redacts drafts, recovers from corrupt JSON, and clears cleanly', () => {
    const storage = createMemoryStorage();
    const state = createDefaultPersistedState();
    state.draft.authorityId = 'ulb-dl-mcd';
    state.draft.objectionGrounds = 'Residential floor. Contact 9876543210.';
    state.draft.activeStep = 2;

    expect(saveWorkspaceState(state, storage).saved).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    state.saveLocallyOptIn = true;
    expect(saveWorkspaceState(state, storage).saved).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    const loaded = loadWorkspaceState(storage);
    expect(loaded.hasRecoverableDraft).toBe(true);
    expect(loaded.state.draft.activeStep).toBe(2);

    clearWorkspaceStorage(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    storage.setItem(STORAGE_KEY, '{broken-json');
    const recovered = loadWorkspaceState(storage);
    expect(recovered.recoveredFromError).toBe(true);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
