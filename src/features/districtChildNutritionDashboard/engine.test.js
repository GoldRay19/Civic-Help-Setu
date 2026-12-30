import { describe, expect, it } from 'vitest';
import {
  CENTRE_RECORDS,
  FOLLOW_UP_CHECKLIST_ITEMS,
  INITIAL_PUBLIC_SUBMISSIONS,
  JURISDICTIONS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildFollowUpBrief,
  buildSanitizedCsvExport,
  compareNoticeVersions,
  computeCoverageSummary,
  enrichRecordWithFreshness,
  filterByJurisdictionBoundary,
  searchAndFacetRecords,
} from './engine.js';
import { createPublicSubmission, detectDuplicates, transitionSubmission } from './reviewEngine.js';
import {
  createEmptyDraft,
  loadDashboardState,
  purgeDashboardState,
  saveDashboardState,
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

describe('engine jurisdiction isolation, indexing, summaries & notice diffs (#5797)', () => {
  const enriched = CENTRE_RECORDS.map((r) => enrichRecordWithFreshness(r, '2026-12-30', 180));

  it('strictly isolates rural and urban authorities inside the same district without mixing', () => {
    const allPune = filterByJurisdictionBoundary({
      records: enriched,
      stateCode: 'MH',
      districtId: 'mh-pune',
      localBodyId: 'all',
    });
    expect(allPune.hasMultipleAuthoritiesInView).toBe(true);
    expect(allPune.authorityIds.sort()).toEqual(['auth-mh-pmc-urban', 'auth-mh-pune-rural']);

    const mavalOnly = filterByJurisdictionBoundary({
      records: enriched,
      stateCode: 'MH',
      districtId: 'mh-pune',
      localBodyId: 'mh-pune-maval-block',
    });
    expect(mavalOnly.isSingleAuthorityBoundary).toBe(true);
    expect(mavalOnly.authorityIds).toEqual(['auth-mh-pune-rural']);
    expect(mavalOnly.matchedRecords.every((r) => r.authorityId === 'auth-mh-pune-rural')).toBe(
      true,
    );
    expect(mavalOnly.excludedOtherAuthorityCount).toBe(enriched.length - mavalOnly.matchedRecords.length);
  });

  it('promotes records older than 180 days to stale while keeping published status', () => {
    const freshRecord = enrichRecordWithFreshness(
      { ...CENTRE_RECORDS[0], status: 'verified', lastVerifiedAt: '2026-11-15' },
      '2026-12-30',
      180,
    );
    expect(freshRecord.effectiveStatus).toBe('verified');

    const staleRecord = enrichRecordWithFreshness(
      { ...CENTRE_RECORDS[0], status: 'verified', lastVerifiedAt: '2025-11-10' },
      '2026-12-30',
      180,
    );
    expect(staleRecord.publishedStatus).toBe('verified');
    expect(staleRecord.effectiveStatus).toBe('stale');
    expect(staleRecord.verification.status).toBe('stale');
  });

  it('filters, sorts null dates last, paginates, and handles empty searches', () => {
    const filtered = searchAndFacetRecords({
      records: enriched,
      capability: 'nrc_referral_link',
      sortBy: 'verified_desc',
      page: 1,
      pageSize: 2,
    });
    expect(filtered.items).toHaveLength(2);
    expect(filtered.totalPages).toBeGreaterThanOrEqual(2);

    const oldestFirst = searchAndFacetRecords({
      records: enriched,
      sortBy: 'verified_asc',
      page: 1,
      pageSize: 20,
    });
    // Missing lastVerifiedAt must sort last
    expect(oldestFirst.items.at(-1).lastVerifiedAt).toBeNull();

    const empty = searchAndFacetRecords({
      records: enriched,
      query: 'nonexistent-xyz-token',
    });
    expect(empty.totalItems).toBe(0);
    expect(empty.items).toEqual([]);
  });

  it('computes honest coverage summaries without converting missing null values to zero', () => {
    const onlyUnavailable = enriched.filter((r) => r.id === 'ctr-up-lko-urb-01');
    const summary = computeCoverageSummary(onlyUnavailable);
    expect(summary.reportedMetrics.sanctionedTotal).toBeNull();
    expect(summary.reportedMetrics.sanctionedMissingCount).toBe(1);
    expect(summary.reportedMetrics.postedScheduleTotal).toBeNull();
    expect(summary.incompleteCount).toBe(1);
  });

  it('compares superseded v1.0 and active v2.0 notices field by field', () => {
    const v1 = SOURCE_DOCUMENTS.find((s) => s.id === 'src-mh-pune-circular-v1');
    const v2 = SOURCE_DOCUMENTS.find((s) => s.id === 'src-mh-pune-circular-v2');
    const diff = compareNoticeVersions(v1, v2);
    const statusRow = diff.find((row) => row.key === 'status');
    const cadenceRow = diff.find((row) => row.key === 'growthMonitoringCadence');
    expect(statusRow.changed).toBe(true);
    expect(statusRow.valueA).toBe('superseded');
    expect(statusRow.valueB).toBe('active');
    expect(cadenceRow.changed).toBe(true);
  });

  it('generates safe CSV and privacy-redacted follow-up briefs', () => {
    const officeMap = new Map(RESPONSIBLE_OFFICES.map((o) => [o.id, o]));
    const jurMap = new Map(JURISDICTIONS.map((j) => [j.id, j]));
    const csv = buildSanitizedCsvExport(
      [{ ...enriched[0], name: '=EVIL(1)' }],
      officeMap,
      jurMap,
    );
    expect(csv).toContain('"\'=EVIL(1)"');

    const brief = buildFollowUpBrief({
      draft: {
        ...createEmptyDraft(),
        centreId: enriched[0].id,
        notes: 'Reach 9876543210 on Tuesday',
        checkedChecklistIds: ['chk-authority'],
      },
      jurisdiction: JURISDICTIONS[0],
      centre: enriched[0],
      office: RESPONSIBLE_OFFICES[0],
      sources: SOURCE_DOCUMENTS,
      checklistItems: FOLLOW_UP_CHECKLIST_ITEMS,
    });
    expect(brief.notesRedacted).toContain('[REDACTED-PHONE]');
    expect(brief.checklistCompleted).toHaveLength(1);
  });
});

describe('reviewEngine role permissions & duplicate detection', () => {
  const enriched = CENTRE_RECORDS.map((r) => enrichRecordWithFreshness(r, '2026-12-30', 180));

  it('detects duplicates only within the same jurisdiction boundary', () => {
    const dupCheck = detectDuplicates(
      INITIAL_PUBLIC_SUBMISSIONS[0],
      enriched,
      INITIAL_PUBLIC_SUBMISSIONS,
      SOURCE_DOCUMENTS,
    );
    expect(dupCheck.hasLikelyDuplicate).toBe(true);
    expect(dupCheck.matches[0].targetId).toBe('ctr-mh-maval-01');

    // Same notice code in a DIFFERENT jurisdiction must not match Maval centre
    const otherJur = detectDuplicates(
      {
        ...INITIAL_PUBLIC_SUBMISSIONS[0],
        id: 'sub-other',
        jurisdictionId: 'jur-up-lucknow-urban',
      },
      enriched,
      [],
      SOURCE_DOCUMENTS,
    );
    expect(otherJur.matches).toEqual([]);
  });

  it('enforces role-gated submission and transition permissions plus rationale', () => {
    const citizenSubmit = createPublicSubmission({
      input: {
        title: 'Valid public schedule note',
        summary: 'Posted at the rural block office notice board today.',
        jurisdictionId: 'jur-mh-pune-maval',
        category: 'schedule_update',
        sourceUrl: '',
      },
      actorRole: 'citizen',
      jurisdictions: JURISDICTIONS,
      existingCentres: enriched,
      existingSubmissions: INITIAL_PUBLIC_SUBMISSIONS,
      sources: SOURCE_DOCUMENTS,
    });
    expect(citizenSubmit.ok).toBe(false);

    const reviewerApprove = transitionSubmission({
      submission: INITIAL_PUBLIC_SUBMISSIONS[0],
      nextStatus: 'approved_local',
      actorRole: 'reviewer',
      reviewerNote: 'Looks consistent with circular',
    });
    expect(reviewerApprove.ok).toBe(false);

    const adminRejectNoNote = transitionSubmission({
      submission: INITIAL_PUBLIC_SUBMISSIONS[0],
      nextStatus: 'rejected',
      actorRole: 'admin',
      reviewerNote: 'no',
    });
    expect(adminRejectNoNote.ok).toBe(false);

    const adminApprove = transitionSubmission({
      submission: INITIAL_PUBLIC_SUBMISSIONS[0],
      nextStatus: 'approved_local',
      actorRole: 'admin',
      reviewerNote: 'Verified against v2.0 circular',
    });
    expect(adminApprove.ok).toBe(true);
    expect(adminApprove.auditEvent.dataKind).toBe('local_draft');
  });
});

describe('storage consent-gating & interrupted-session draft recovery', () => {
  it('writes zero bytes without consent, persists with consent, recovers drafts, and purges cleanly', () => {
    const store = createMemoryStorage();
    const denied = saveDashboardState(
      {
        storageConsent: false,
        workflowDraft: { ...createEmptyDraft(), step: 3, notes: 'draft note' },
      },
      store,
    );
    expect(denied.persisted).toBe(false);
    expect(store.size()).toBe(0);

    const saved = saveDashboardState(
      {
        storageConsent: true,
        workflowDraft: {
          ...createEmptyDraft(),
          step: 3,
          centreId: 'ctr-mh-maval-01',
          notes: 'Contact 9876543210 on board',
        },
        localAuditEvents: [],
      },
      store,
    );
    expect(saved.persisted).toBe(true);
    expect(store.size()).toBe(1);

    const loaded = loadDashboardState(store);
    expect(loaded.hasRecoverableDraft).toBe(true);
    expect(loaded.state.workflowDraft.step).toBe(3);
    expect(loaded.state.workflowDraft.notes).toContain('[REDACTED-PHONE]');

    const purged = purgeDashboardState(store);
    expect(store.size()).toBe(0);
    expect(purged.mode).toBe('session_only');
  });
});
