import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_FACILITY_RECORDS,
  JURISDICTION_RULES,
} from './catalog.js';
import {
  buildRedactedDraftSummary,
  computeFacilityMetrics,
  evaluateRecordFreshness,
  filterRecords,
  getAuthorityRouting,
  groupRulesByJurisdiction,
  summarizeMonitorHealth,
} from './engine.js';

describe('solidWastePlantMonitor engine', () => {
  it('classifies freshness accurately across fresh, aging, stale, missing, and future dates', () => {
    expect(evaluateRecordFreshness({ lastVerifiedAt: '2026-12-20' }, DEFAULT_AS_OF_DATE).status).toBe('fresh');
    expect(evaluateRecordFreshness({ lastVerifiedAt: '2026-08-15' }, DEFAULT_AS_OF_DATE).status).toBe('aging');
    expect(evaluateRecordFreshness({ lastVerifiedAt: '2026-03-10' }, DEFAULT_AS_OF_DATE).status).toBe('stale');
    expect(evaluateRecordFreshness({ lastVerifiedAt: null }, DEFAULT_AS_OF_DATE).status).toBe('missing');
    expect(evaluateRecordFreshness({ lastVerifiedAt: '2027-01-10' }, DEFAULT_AS_OF_DATE).status).toBe('future');
  });

  it('reconciles balanced facility metrics and calculates legacy waste progress', () => {
    const pune = DEMO_FACILITY_RECORDS.find((r) => r.id === 'swm-demo-pune-01');
    const metrics = computeFacilityMetrics(pune, DEFAULT_AS_OF_DATE);
    expect(metrics.utilizationPct).toBe(93);
    expect(metrics.overCapacity).toBe(false);
    expect(metrics.massBalanceStatus).toBe('balanced');
    expect(metrics.legacyProgressPct).toBe(75);
    expect(metrics.legacyBalanceMt).toBe(105000);
    expect(metrics.hasWarningOrDanger).toBe(false);
  });

  it('flags over-capacity intake and mass-balance gaps without mutating data', () => {
    const blr = DEMO_FACILITY_RECORDS.find((r) => r.id === 'swm-demo-blr-02');
    const metrics = computeFacilityMetrics(blr, DEFAULT_AS_OF_DATE);
    expect(metrics.overCapacity).toBe(true);
    expect(metrics.massBalanceStatus).toBe('unaccounted_gap');
    expect(metrics.massBalanceGapTpd).toBe(65);
    expect(metrics.flags.map((f) => f.code)).toContain('over_capacity');
    expect(metrics.flags.map((f) => f.code)).toContain('conflicting_sources');
    expect(metrics.flags.map((f) => f.code)).toContain('mass_balance_gap');
  });

  it('flags mass-balance over-reporting when processed + rejects exceed intake', () => {
    const bad = {
      ...DEMO_FACILITY_RECORDS[0],
      capacity: {
        designCapacityTpd: 200,
        wasteReceivedTpd: 100,
        processedTpd: 90,
        rejectsToLandfillTpd: 30,
      },
      legacyWaste: {
        baselineQuantityMt: 1000,
        remediatedQuantityMt: 1200,
      },
    };
    const metrics = computeFacilityMetrics(bad, DEFAULT_AS_OF_DATE);
    expect(metrics.massBalanceStatus).toBe('over_reported');
    expect(metrics.flags.map((f) => f.code)).toContain('mass_balance_over_reported');
    expect(metrics.flags.map((f) => f.code)).toContain('legacy_exceeds_baseline');
  });

  it('never converts missing municipal values into zero', () => {
    const del = DEMO_FACILITY_RECORDS.find((r) => r.id === 'swm-demo-del-05');
    const metrics = computeFacilityMetrics(del, DEFAULT_AS_OF_DATE);
    expect(metrics.utilizationPct).toBeNull();
    expect(metrics.massBalanceGapTpd).toBeNull();
    expect(metrics.massBalanceStatus).toBe('incomplete');
    expect(metrics.legacyProgressPct).toBeNull();
    expect(metrics.flags.map((f) => f.code)).toContain('source_unavailable');
  });

  it('excludes superseded versions from active capacity totals to avoid double counting', () => {
    const health = summarizeMonitorHealth(DEMO_FACILITY_RECORDS, DEFAULT_AS_OF_DATE);
    expect(health.supersededRecords).toBe(1);
    expect(health.activeRecords).toBe(DEMO_FACILITY_RECORDS.length - 1);
    expect(health.designCapacityTpd).toBe(500 + 400 + 300 + 550 + 1200 + 350 + 900);
    expect(health.attentionCount).toBeGreaterThanOrEqual(4);
    expect(health.openInspections).toBeGreaterThanOrEqual(3);
  });

  it('filters records by state, status, flagged state, and query text', () => {
    expect(filterRecords(DEMO_FACILITY_RECORDS, { state: 'Maharashtra' }, DEFAULT_AS_OF_DATE)).toHaveLength(2);
    expect(filterRecords(DEMO_FACILITY_RECORDS, { verificationStatus: 'stale' }, DEFAULT_AS_OF_DATE)).toHaveLength(1);
    expect(filterRecords(DEMO_FACILITY_RECORDS, { onlyFlagged: true }, DEFAULT_AS_OF_DATE).length).toBeGreaterThanOrEqual(4);
    expect(filterRecords(DEMO_FACILITY_RECORDS, { query: 'Bio-CNG' }, DEFAULT_AS_OF_DATE).length).toBeGreaterThanOrEqual(1);
    expect(filterRecords(DEMO_FACILITY_RECORDS, { query: 'zz-no-match-999' }, DEFAULT_AS_OF_DATE)).toHaveLength(0);
  });

  it('groups jurisdiction rules and returns state-specific authority escalation ladder', () => {
    const mhRules = groupRulesByJurisdiction(JURISDICTION_RULES, 'Maharashtra');
    expect(mhRules.state.map((r) => r.state)).toEqual(['Maharashtra']);
    expect(mhRules.national.length).toBeGreaterThanOrEqual(1);

    const ladder = getAuthorityRouting('Tamil Nadu');
    expect(ladder).toHaveLength(3);
    expect(ladder[0].url).toBe('https://chennaicorporation.gov.in/');
    expect(ladder[1].url).toBe('https://tnpcb.gov.in/');
  });

  it('redacts sensitive identifiers in printable draft summary text', () => {
    const text = buildRedactedDraftSummary(
      {
        state: 'Maharashtra',
        district: 'Pune',
        facilityLabel: 'Sector A Plant',
        reportingPeriod: 'FY 2026-27 Q2 (Jul–Sep 2026)',
        issueType: 'missing_disclosure',
        officialReferenceUrl: 'javascript:alert(1)',
        summary: 'Call 9876543210 or email user@example.org about RTI-2026-998877, MH12AB1234, OTP: 123456.',
      },
      DEFAULT_AS_OF_DATE,
    );
    expect(text).toContain('NOT SUBMITTED');
    expect(text).toContain('None provided');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('user@example.org');
    expect(text).not.toContain('RTI-2026-998877');
    expect(text).not.toContain('MH12AB1234');
    expect(text).not.toContain('123456');
  });
});
