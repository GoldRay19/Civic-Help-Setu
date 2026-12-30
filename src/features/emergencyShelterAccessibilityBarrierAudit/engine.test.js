import { describe, it, expect, beforeEach } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SEED_AUDIT_REPORTS,
  SHELTERS,
} from './catalog.js';
import {
  buildAuditPacket,
  buildDatasetOverview,
  detectContradictions,
  detectDuplicateClusters,
  evaluateBarrierVerification,
  evaluateFreshness,
  evaluateShelterAuditSummary,
  previewDraftConflicts,
  resolveEscalationRoute,
} from './engine.js';
import {
  appendFollowUpUpdate,
  clearLocalReports,
  deleteLocalReport,
  loadLocalReports,
  saveLocalReport,
} from './storage.js';

describe('freshness and verification engine', () => {
  it('classifies fresh, aging, stale, and unknown dates', () => {
    expect(evaluateFreshness('2026-12-29', { referenceDate: '2026-12-30' }).state).toBe('fresh');
    expect(evaluateFreshness('2026-12-25', { referenceDate: '2026-12-30' }).state).toBe('aging');
    expect(evaluateFreshness('2026-12-12', { referenceDate: '2026-12-30' }).state).toBe('stale');
    expect(evaluateFreshness('', { referenceDate: '2026-12-30' }).state).toBe('unknown');
  });

  it('never certifies a shelter as accessible from a single self-report', () => {
    const singleClear = evaluateBarrierVerification(
      'shl-wayanad-m2',
      'entrance_access',
      SEED_AUDIT_REPORTS,
      { referenceDate: '2026-12-30' },
    );
    expect(singleClear.state).toBe('unverified_single_report');
    expect(singleClear.certifiedAccessible).toBe(false);
    expect(singleClear.certificationBlockedReason).toMatch(/single self-report/i);

    const overview = buildDatasetOverview(SHELTERS, SEED_AUDIT_REPORTS, OFFICIAL_SOURCES, '2026-12-30');
    expect(overview.sheltersCertifiedFromSelfReport).toBe(0);
  });

  it('collapses duplicate reports instead of double-counting independent proof', () => {
    const dupResult = detectDuplicateClusters(
      SEED_AUDIT_REPORTS.filter(
        (r) => r.shelterId === 'shl-balasore-w4' && r.barrierCategory === 'entrance_access',
      ),
    );
    expect(dupResult.duplicateClusters).toHaveLength(1);
    expect(dupResult.duplicateReportCount).toBe(1);
    expect(dupResult.effectiveIndependentCount).toBe(1);

    const verification = evaluateBarrierVerification(
      'shl-balasore-w4',
      'entrance_access',
      SEED_AUDIT_REPORTS,
      { referenceDate: '2026-12-30' },
    );
    expect(verification.state).toBe('unverified_duplicate_only');
    expect(verification.certifiedAccessible).toBe(false);
  });

  it('flags contradictory reports and preserves both sides separately', () => {
    const conflicts = detectContradictions(
      SEED_AUDIT_REPORTS.filter(
        (r) => r.shelterId === 'shl-balasore-w4' && r.barrierCategory === 'accessible_sanitation',
      ),
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].barrierReports).toHaveLength(1);
    expect(conflicts[0].clearReports).toHaveLength(1);

    const verification = evaluateBarrierVerification(
      'shl-balasore-w4',
      'accessible_sanitation',
      SEED_AUDIT_REPORTS,
      { referenceDate: '2026-12-30' },
    );
    expect(verification.state).toBe('contradictory');
    expect(verification.hasContradiction).toBe(true);
    expect(verification.certifiedAccessible).toBe(false);
  });

  it('keeps official inspection records strictly separate from unverified reports', () => {
    const verification = evaluateBarrierVerification(
      'shl-balasore-w4',
      'communication_support',
      SEED_AUDIT_REPORTS,
      { referenceDate: '2026-12-30' },
    );
    expect(verification.state).toBe('authority_confirmed_barrier');
    expect(verification.officialRecords).toHaveLength(1);
    expect(verification.unverifiedReports).toHaveLength(0);
    expect(verification.certifiedAccessible).toBe(false);

    const shelterSummary = evaluateShelterAuditSummary(
      SHELTERS[0],
      SEED_AUDIT_REPORTS,
      OFFICIAL_SOURCES,
      '2026-12-30',
    );
    expect(shelterSummary.officialCount).toBe(1);
    expect(shelterSummary.unverifiedCount).toBe(4);
    expect(shelterSummary.certifiedAccessible).toBe(false);
  });

  it('detects stale sources and unavailable feeds in shelter summaries', () => {
    const staleShelter = evaluateShelterAuditSummary(
      SHELTERS[1],
      SEED_AUDIT_REPORTS,
      OFFICIAL_SOURCES,
      '2026-12-30',
    );
    expect(staleShelter.hasAnyStaleData).toBe(true);
    expect(staleShelter.staleSources.length).toBeGreaterThanOrEqual(1);

    const unavailableShelter = evaluateShelterAuditSummary(
      SHELTERS[3],
      SEED_AUDIT_REPORTS,
      OFFICIAL_SOURCES,
      '2026-12-30',
    );
    expect(unavailableShelter.hasUnavailableSource).toBe(true);
    expect(unavailableShelter.unavailableSources[0].id).toBe('district-feed-unavailable');
  });

  it('routes escalation by jurisdiction with official URLs and builds redacted local packets', () => {
    const route = resolveEscalationRoute({
      stateId: 'kerala',
      barrierCategory: 'accessible_sanitation',
      hasContradiction: true,
      sources: OFFICIAL_SOURCES,
    });
    expect(route.stateName).toBe('Kerala');
    expect(route.urgencyNote).toMatch(/contradictory/i);
    expect(route.steps[0].portalUrl).toBe('https://sdma.kerala.gov.in/');

    const draft = {
      shelterId: 'shl-balasore-w4',
      barrierCategory: 'entrance_access',
      claimType: 'barrier_present',
      severity: 'critical_safety',
      observedDate: '2026-12-30',
      locationPrecision: 'block_landmark',
      approximateArea: 'West entrance ramp side at 20.49123, 86.92341',
      summary: 'West entrance ramp edge is cracked and blocked by sandbags; contact 9876543210.',
      externalReference: 'DDMA-2026-7788',
    };
    const preview = previewDraftConflicts(draft, SEED_AUDIT_REPORTS);
    expect(preview.duplicateMatches.length).toBeGreaterThanOrEqual(1);

    const packet = buildAuditPacket(draft, SHELTERS[0], OFFICIAL_SOURCES, SEED_AUDIT_REPORTS);
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.certifiedAccessible).toBe(false);
    expect(packet.referenceCode.startsWith('LOCAL-ESAB-')).toBe(true);
    expect(packet.summary).not.toContain('9876543210');
    expect(packet.approximateArea).not.toContain('20.49123');
    expect(packet.externalReferenceMasked).toBe('••••7788');
    expect(packet.duplicateMatchCount).toBeGreaterThanOrEqual(1);
  });
});

describe('local storage persistence', () => {
  beforeEach(() => {
    clearLocalReports();
  });

  it('redacts data on save, appends follow-up logs with masked refs, and deletes cleanly', () => {
    const packet = buildAuditPacket(
      {
        id: 'rep-test-1',
        shelterId: 'shl-wayanad-m2',
        barrierCategory: 'communication_support',
        claimType: 'barrier_present',
        severity: 'high_exclusion',
        observedDate: '2026-12-30',
        locationPrecision: 'ward_zone',
        approximateArea: 'Central town municipal zone',
        summary: 'No visual alert board installed; desk 9876543210 mentioned repair.',
      },
      SHELTERS[2],
      OFFICIAL_SOURCES,
      SEED_AUDIT_REPORTS,
    );

    saveLocalReport(packet);
    let stored = loadLocalReports();
    expect(stored).toHaveLength(1);
    expect(stored[0].summary).not.toContain('9876543210');
    expect(stored[0].submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');

    appendFollowUpUpdate('rep-test-1', {
      status: 'submitted_externally',
      updateDate: '2026-12-30',
      externalReference: 'GRV-2026-4455',
      note: 'Filed on state portal; reached phone 9123456789 not kept.',
    });
    stored = loadLocalReports();
    expect(stored[0].followupStatus).toBe('submitted_externally');
    expect(stored[0].externalReferenceMasked).toBe('••••4455');
    expect(stored[0].followupLog[0].note).not.toContain('9123456789');

    deleteLocalReport('rep-test-1');
    expect(loadLocalReports()).toHaveLength(0);
  });
});
