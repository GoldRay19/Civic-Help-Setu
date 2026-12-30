import { describe, expect, it } from 'vitest';
import { NOTICE_DOCUMENTS, RECONCILIATION_RECORDS } from './catalog.js';
import {
  buildAuditTimeline,
  buildJurisdictionFacets,
  compareDocumentVersions,
  computeSummaryMetrics,
  computeWorkflowDayGaps,
  detectDuplicateSubmissions,
  evaluateRecordFreshness,
  filterRecordsByJurisdiction,
  paginateItems,
  searchReconciliationRecords,
  transitionSubmissionStatus,
  validateAdminSubmission,
} from './engine.js';

describe('ruralEmploymentReconciliationPortal engine (#5796)', () => {
  it('enforces jurisdiction isolation and flags cross-authority overview mixing', () => {
    const overview = filterRecordsByJurisdiction(RECONCILIATION_RECORDS, {
      stateId: 'all',
      strictSingleAuthority: true,
    });
    expect(overview.mixesAuthorities).toBe(true);
    expect(overview.isolationWarning).toContain('distinct authorities');

    const keralaOnly = filterRecordsByJurisdiction(RECONCILIATION_RECORDS, {
      stateId: 'kerala',
      strictSingleAuthority: true,
    });
    expect(keralaOnly.mixesAuthorities).toBe(false);
    expect(keralaOnly.records.length).toBeGreaterThanOrEqual(2);
    expect(keralaOnly.records.every((r) => r.jurisdiction.authorityId === 'auth-kl-lsgd')).toBe(true);

    const facets = buildJurisdictionFacets(RECONCILIATION_RECORDS, 'kerala', 'Wayanad');
    expect(facets.districts).toEqual(['Idukki', 'Wayanad']);
    expect(facets.blocks).toEqual(['Kalpetta', 'Sulthan Bathery']);
  });

  it('excludes cross-authority records injected under the same stateId when strict isolation is on', () => {
    const mixed = [
      RECONCILIATION_RECORDS[0],
      {
        ...RECONCILIATION_RECORDS[3],
        id: 'rec-cross-auth',
        jurisdiction: {
          ...RECONCILIATION_RECORDS[3].jurisdiction,
          stateId: 'kerala',
          authorityId: 'auth-other-rogue',
        },
      },
    ];
    const isolated = filterRecordsByJurisdiction(mixed, {
      stateId: 'kerala',
      authorityId: 'all',
      strictSingleAuthority: true,
    });
    expect(isolated.records).toHaveLength(1);
    expect(isolated.records[0].id).toBe(RECONCILIATION_RECORDS[0].id);
    expect(isolated.isolationWarning).toContain('excluded');

    const explicitAuthority = filterRecordsByJurisdiction(mixed, {
      stateId: 'kerala',
      authorityId: 'auth-kl-lsgd',
      strictSingleAuthority: true,
    });
    expect(explicitAuthority.records).toHaveLength(1);
    expect(explicitAuthority.mixesAuthorities).toBe(false);
  });

  it('evaluates freshness accurately across verified, stale, conflicting, unavailable, superseded, and withdrawn states', () => {
    const byId = new Map(RECONCILIATION_RECORDS.map((r) => [r.id, r]));
    expect(evaluateRecordFreshness(byId.get('rec-kl-wyd-001'), '2026-12-29').status).toBe('verified');
    expect(evaluateRecordFreshness(byId.get('rec-kl-idk-003'), '2026-12-29').status).toBe('stale');
    expect(evaluateRecordFreshness(byId.get('rec-tn-mdr-004'), '2026-12-29').status).toBe('unverified');
    expect(evaluateRecordFreshness(byId.get('rec-rj-jpr-005'), '2026-12-29').status).toBe('conflicting');
    expect(evaluateRecordFreshness(byId.get('rec-ap-gnt-008'), '2026-12-29').status).toBe('unavailable');
    expect(evaluateRecordFreshness(byId.get('rec-in-sup-009'), '2026-12-29').status).toBe('superseded');
    expect(evaluateRecordFreshness(byId.get('rec-rj-wdr-010'), '2026-12-29').status).toBe('withdrawn');
  });

  it('searches, filters, sorts, and paginates records safely', () => {
    const prioritized = searchReconciliationRecords(
      RECONCILIATION_RECORDS,
      { sortBy: 'freshness_priority' },
      '2026-12-29'
    );
    expect(prioritized.items[0].freshness.status).toBe('conflicting');

    const empty = searchReconciliationRecords(RECONCILIATION_RECORDS, { query: 'zzzz-nonexistent' });
    expect(empty.items).toHaveLength(0);

    const page2 = paginateItems(prioritized.items, 2, 4);
    expect(page2.currentPage).toBe(2);
    expect(page2.startItem).toBe(5);
    expect(page2.pageItems.length).toBeGreaterThan(0);

    const clamped = paginateItems(prioritized.items, 999, 4);
    expect(clamped.currentPage).toBe(clamped.totalPages);
  });

  it('compares document versions field by field and reports lifecycle states', () => {
    const statute = NOTICE_DOCUMENTS.find((d) => d.id === 'doc-central-statute-framework');
    const diff = compareDocumentVersions(statute, 'v1.0', 'v2.0');
    expect(diff.ok).toBe(true);
    expect(diff.changedCount).toBeGreaterThan(0);
    const guaranteeDiff = diff.diffs.find((row) => row.key === 'annualGuaranteeDays');
    expect(guaranteeDiff.changeType).toBe('changed');
    expect(guaranteeDiff.before).toContain('100');
    expect(guaranteeDiff.after).toContain('125');
  });

  it('forces isLiveGovStatus=false and reverse chronological ordering in audit timeline', () => {
    const timeline = buildAuditTimeline([
      {
        eventId: 'e1',
        timestamp: '2026-11-01T00:00:00Z',
        statusLabel: 'Older',
        summary: 'First note',
        isLiveGovStatus: true,
      },
      {
        eventId: 'e2',
        timestamp: '2026-12-01T00:00:00Z',
        statusLabel: 'Newer',
        summary: 'Second note with 9876543210',
        isLiveGovStatus: false,
      },
    ]);
    expect(timeline[0].eventId).toBe('e2');
    expect(timeline.every((e) => e.isLiveGovStatus === false)).toBe(true);
    expect(timeline[0].summary).not.toContain('9876543210');
  });

  it('computes factual day gaps without fabricating rupee entitlements', () => {
    const gaps = computeWorkflowDayGaps(
      {
        demandDate: '2026-11-01',
        allocationDate: '2026-11-20',
        musterClosureDate: '2026-12-01',
        wageCheckDate: '2026-12-20',
        daysWorkedRecorded: '10',
        daysWorkedClaimed: '14',
      },
      '2026-12-29'
    );
    expect(gaps.demandElapsedDays).toBe(19);
    expect(gaps.demandPast15Days).toBe(true);
    expect(gaps.musterElapsedDays).toBe(19);
    expect(gaps.musterPast15Days).toBe(true);
    expect(gaps.attendanceGapDays).toBe(4);
    expect(gaps.hasAttendanceDiscrepancy).toBe(true);
    expect(gaps.entitlementNotice).toContain('does not calculate binding rupee wages');
  });

  it('detects duplicate admin submissions and enforces role transitions', () => {
    const dupMatches = detectDuplicateSubmissions(
      {
        title: 'Work Demand Receipt Cycle Kalpetta Block',
        stateId: 'kerala',
        district: 'Wayanad',
        recordType: 'work_demand',
        referenceCode: 'KL-SAMPLE-WD-01',
      },
      RECONCILIATION_RECORDS,
      []
    );
    expect(dupMatches.length).toBeGreaterThan(0);
    expect(dupMatches[0].matchedFields).toContain('referenceCode');

    const validation = validateAdminSubmission(
      {
        title: 'Invalid external portal link test',
        stateId: 'kerala',
        district: 'Wayanad',
        authorityId: 'auth-kl-lsgd',
        recordType: 'work_demand',
        sourceUrl: 'https://fake-portal.example.org/',
        summary: 'Attempted submission pointing to non-official domain.',
      },
      RECONCILIATION_RECORDS,
      []
    );
    expect(validation.valid).toBe(false);
    expect(validation.errors.sourceUrl).toBeTruthy();

    const sub = { id: 'sub-1', status: 'submitted', events: [] };
    expect(transitionSubmissionStatus({ submission: sub, roleId: 'citizen', nextStatus: 'approved_local_preview' }).ok).toBe(false);
    const moved = transitionSubmissionStatus({
      submission: sub,
      roleId: 'reviewer',
      nextStatus: 'needs_verification',
      note: 'Checked source link',
      timestamp: '2026-12-29T10:00:00Z',
    });
    expect(moved.ok).toBe(true);
    expect(moved.submission.status).toBe('needs_verification');
    expect(moved.submission.events[0].isLiveGovStatus).toBe(false);
  });

  it('counts unavailable and missing dates separately in summary metrics', () => {
    const metrics = computeSummaryMetrics(RECONCILIATION_RECORDS, '2026-12-29');
    expect(metrics.total).toBe(RECONCILIATION_RECORDS.length);
    expect(metrics.publishedCount + metrics.incompleteCount + metrics.unavailableCount).toBe(metrics.total);
    expect(metrics.unavailableCount).toBeGreaterThanOrEqual(1);
    expect(metrics.missingDatesCount).toBeGreaterThanOrEqual(4);
  });
});
