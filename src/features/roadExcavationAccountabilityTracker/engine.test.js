import { describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_FIELD_REPORTS,
  ILLUSTRATIVE_PERMIT_RECORDS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  applyConflictReviewAction,
  buildAuthorityRoutingPlan,
  buildExportBundleJson,
  buildFieldReportsCsv,
  detectConflicts,
  evaluatePermitTimeline,
  evaluateSourceFreshness,
  verifyAuditChain,
} from './engine.js';
import { RECORD_ORIGIN_TYPES } from './schema.js';

describe('evaluateSourceFreshness', () => {
  it('classifies verified, review_due_soon, stale, partial, missing, and unsupported accurately', () => {
    const refDate = '2026-12-29';

    const verified = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'SRC-BMC-TRENCH-001'),
      refDate,
    );
    expect(verified.status).toBe('verified');
    expect(verified.canPresentAsCurrentVerified).toBe(true);

    const reviewSoon = evaluateSourceFreshness(
      {
        policyType: 'grievance_helpline',
        coverageStatus: 'verified',
        lastVerifiedDate: '2026-12-05', // 24 days old (review 21, stale 30)
      },
      refDate,
    );
    expect(reviewSoon.status).toBe('review_due_soon');

    const stale = evaluateSourceFreshness(
      {
        policyType: 'permit_procedure_sop',
        coverageStatus: 'verified',
        lastVerifiedDate: '2026-09-01', // > 60 days old
      },
      refDate,
    );
    expect(stale.status).toBe('stale');
    expect(stale.canPresentAsCurrentVerified).toBe(false);

    const partial = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'SRC-CPWD-001'),
      refDate,
    );
    expect(partial.status).toBe('partial');
    expect(partial.canPresentAsCurrentVerified).toBe(false);

    const missing = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'SRC-DIST-MISSING-001'),
      refDate,
    );
    expect(missing.status).toBe('missing');
    expect(missing.canPresentAsCurrentVerified).toBe(false);

    const unsupported = evaluateSourceFreshness(
      OFFICIAL_SOURCES.find((s) => s.id === 'SRC-RTI-001'),
      refDate,
    );
    expect(unsupported.status).toBe('unsupported');
    expect(unsupported.canPresentAsCurrentVerified).toBe(false);
  });
});

describe('evaluatePermitTimeline', () => {
  it('separates excavation end date from restoration due date and completion sign-off', () => {
    const overdue = evaluatePermitTimeline(ILLUSTRATIVE_PERMIT_RECORDS[0], '2026-12-29');
    expect(overdue.excavationState).toBe('window_closed');
    expect(overdue.restorationState).toBe('overdue_no_signoff');
    expect(overdue.daysPastRestorationDue).toBe(17);
    expect(overdue.hasCompletionSignOff).toBe(false);
    expect(overdue.hasAmendments).toBe(true);

    const signedOff = evaluatePermitTimeline(ILLUSTRATIVE_PERMIT_RECORDS[1], '2026-12-29');
    expect(signedOff.restorationState).toBe('signed_off_recorded');
    expect(signedOff.hasCompletionSignOff).toBe(true);

    const activePast = evaluatePermitTimeline(ILLUSTRATIVE_PERMIT_RECORDS[2], '2026-12-29');
    expect(activePast.excavationState).toBe('active_past_window');
  });
});

describe('buildAuthorityRoutingPlan', () => {
  it('routes municipal, highway, state, district, and institutional roads to separate tiers', () => {
    const bmc = buildAuthorityRoutingPlan({
      jurisdictionId: 'MH-BMC',
      roadCustodianType: 'municipal_road',
      utilityTypeId: 'water_supply',
      permitStatusId: 'permit_verified',
    });
    expect(bmc.primaryTier).toBe('municipal');
    expect(bmc.channels.some((c) => c.url.includes('mcgm.gov.in'))).toBe(true);
    expect(bmc.tierBoundaryWarning).toContain('rtionline.gov.in');
    expect(bmc.nonDeterminationNotice).toContain('Guidance only');

    const nh = buildAuthorityRoutingPlan({
      jurisdictionId: 'MH-BMC',
      roadCustodianType: 'national_highway',
    });
    expect(nh.primaryTier).toBe('central');
    expect(nh.channels.some((c) => c.url === 'https://morth.nic.in/')).toBe(true);
    expect(nh.channels.some((c) => c.url === 'https://pgportal.gov.in/')).toBe(true);

    const district = buildAuthorityRoutingPlan({
      jurisdictionId: 'TN-GCC',
      roadCustodianType: 'district_panchayat_road',
    });
    expect(district.primaryTier).toBe('district');
    expect(district.uncertaintyFlags.some((f) => f.code === 'district_directory_missing')).toBe(true);

    const inst = buildAuthorityRoutingPlan({
      jurisdictionId: 'DL-MCD',
      roadCustodianType: 'institutional_road',
    });
    expect(inst.primaryTier).toBe('institutional');
    expect(inst.uncertaintyFlags.some((f) => f.code === 'institutional_scope_limit')).toBe(true);

    const other = buildAuthorityRoutingPlan({
      jurisdictionId: 'OTHER',
      roadCustodianType: 'municipal_road',
      permitStatusId: 'status_unknown',
      utilityTypeId: 'unknown_utility',
    });
    expect(other.channels).toHaveLength(0);
    expect(other.uncertaintyFlags.some((f) => f.code === 'municipal_portal_missing')).toBe(true);
    expect(other.uncertaintyFlags.some((f) => f.code === 'permit_status_unknown')).toBe(true);
    expect(other.uncertaintyFlags.some((f) => f.code === 'utility_unknown')).toBe(true);
  });
});

describe('detectConflicts', () => {
  it('detects overdue restoration, contradictory closure, missing permit, safety hazard, and tier overlap', () => {
    const conflicts = detectConflicts(
      ILLUSTRATIVE_PERMIT_RECORDS,
      ILLUSTRATIVE_FIELD_REPORTS,
      '2026-12-29',
    );
    const categories = new Set(conflicts.map((c) => c.categoryId));
    expect(categories.has('restoration_overdue')).toBe(true);
    expect(categories.has('contradictory_closure')).toBe(true);
    expect(categories.has('missing_permit')).toBe(true);
    expect(categories.has('safety_hazard')).toBe(true);
    expect(categories.has('jurisdiction_overlap')).toBe(true);
  });

  it('detects utility agency mismatch when permit and report disagree', () => {
    const conflicts = detectConflicts(
      [ILLUSTRATIVE_PERMIT_RECORDS[0]],
      [
        {
          id: 'RPT-MISMATCH',
          maskedRef: ILLUSTRATIVE_PERMIT_RECORDS[0].permitRef,
          linkedPermitId: ILLUSTRATIVE_PERMIT_RECORDS[0].id,
          utilityTypeId: 'piped_gas',
          reportedStageId: 'stage_3_excavation',
          observedDate: '2026-12-01',
          barriersPresent: true,
          summary: 'Gas pipe seen instead of water line.',
          dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
          verificationStatus: 'unverified',
        },
      ],
      '2026-12-29',
    );
    expect(conflicts.some((c) => c.categoryId === 'agency_mismatch')).toBe(true);
  });
});

describe('conflict triage & hash-chained audit trail', () => {
  it('enforces valid transitions, redacts PII in reasons, and detects tampering', () => {
    const invalid = applyConflictReviewAction({
      conflictStates: {},
      auditLog: [],
      conflictId: 'CNF-1',
      action: 'reopen', // not allowed from open
      reason: 'Trying invalid reopen',
    });
    expect(invalid.ok).toBe(false);

    const step1 = applyConflictReviewAction({
      conflictStates: {},
      auditLog: [],
      conflictId: 'CNF-1',
      action: 'accept_for_review',
      reason: 'Check portal; contact officer@example.org or 9876543210',
      timestampIso: '2026-12-29T10:00:00.000Z',
    });
    expect(step1.ok).toBe(true);
    expect(step1.entry.reason).toContain('[REDACTED-EMAIL]');
    expect(step1.entry.reason).toContain('[REDACTED-PHONE]');
    expect(step1.entry.fromStatus).toBe('open');
    expect(step1.entry.toStatus).toBe('in_review');

    const step2 = applyConflictReviewAction({
      conflictStates: step1.conflictStates,
      auditLog: step1.auditLog,
      conflictId: 'CNF-1',
      action: 'escalate_externally',
      reason: 'Escalated manually via municipal portal.',
      timestampIso: '2026-12-29T11:00:00.000Z',
    });
    expect(step2.ok).toBe(true);
    expect(verifyAuditChain(step2.auditLog).valid).toBe(true);

    // Tamper check
    const tampered = step2.auditLog.map((e, idx) =>
      idx === 0 ? { ...e, reason: 'Altered reason text' } : e,
    );
    const check = verifyAuditChain(tampered);
    expect(check.valid).toBe(false);
    expect(check.brokenAtIndex).toBe(0);
  });
});

describe('safe exports', () => {
  it('neutralizes CSV formulas (CWE-1236) and exports integrity metadata in JSON', () => {
    const csv = buildFieldReportsCsv([
      {
        id: 'R1',
        maskedRef: 'RD-01',
        jurisdictionId: 'MH-BMC',
        stateCode: 'MH',
        utilityTypeId: 'water_supply',
        reportedStageId: 'stage_5_restoration',
        observedDate: '2026-12-29',
        barriersPresent: false,
        dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
        verificationStatus: 'unverified',
        surfaceCondition: '=SUM(A1:A2)',
        summary: '+cmd|calc!A0',
      },
    ]);
    expect(csv).toContain(`"'=SUM(A1:A2)"`);
    expect(csv).toContain(`"'+cmd|calc!A0"`);

    const bundle = JSON.parse(
      buildExportBundleJson({ reports: [], conflictStates: {}, auditLog: [] }),
    );
    expect(bundle.auditIntegrity.valid).toBe(true);
    expect(bundle.nonDeterminationNotice).toContain('NOT an official government record');
  });
});
