import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_FACILITY_RECORDS,
  RECEIPT_VERIFICATION_CHECKS,
} from './catalog.js';
import {
  buildEscalationSummary,
  evaluateReceiptChecklist,
  evaluateSourceFreshness,
  filterFacilityRecords,
  getDistrictOptions,
  resolveEffectiveStatus,
  routeAuthority,
  summarizeDataHealth,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks recent dates as fresh and dates past 90 days as stale', () => {
    expect(evaluateSourceFreshness('2026-12-20', DEFAULT_AS_OF_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-10-15', DEFAULT_AS_OF_DATE).status).toBe('aging');
    const stale = evaluateSourceFreshness('2026-07-10', DEFAULT_AS_OF_DATE);
    expect(stale.status).toBe('stale');
    expect(stale.isStale).toBe(true);
  });

  it('handles missing, invalid, and future dates safely', () => {
    expect(evaluateSourceFreshness(null, DEFAULT_AS_OF_DATE).status).toBe('unavailable');
    expect(evaluateSourceFreshness('2026-02-30', DEFAULT_AS_OF_DATE).status).toBe('unavailable');
    const future = evaluateSourceFreshness('2027-01-15', DEFAULT_AS_OF_DATE);
    expect(future.status).toBe('future');
    expect(future.isStale).toBe(true);
  });
});

describe('resolveEffectiveStatus and summarizeDataHealth', () => {
  it('preserves conflicting, superseded, and unavailable states and promotes stale dates', () => {
    expect(resolveEffectiveStatus({ verificationStatus: 'conflicting', lastVerifiedAt: '2026-12-25' }, DEFAULT_AS_OF_DATE)).toBe('conflicting');
    expect(resolveEffectiveStatus({ verificationStatus: 'superseded', lastVerifiedAt: '2026-12-25' }, DEFAULT_AS_OF_DATE)).toBe('superseded');
    expect(resolveEffectiveStatus({ verificationStatus: 'verified', lastVerifiedAt: null }, DEFAULT_AS_OF_DATE)).toBe('unavailable');
    expect(resolveEffectiveStatus({ verificationStatus: 'verified', lastVerifiedAt: '2026-01-01' }, DEFAULT_AS_OF_DATE)).toBe('stale');
  });

  it('computes accurate data health totals for the sample dataset', () => {
    const summary = summarizeDataHealth(DEMO_FACILITY_RECORDS, DEFAULT_AS_OF_DATE);
    expect(summary.total).toBe(DEMO_FACILITY_RECORDS.length);
    expect(summary.verified).toBe(2);
    expect(summary.needsReview).toBe(3);
    expect(summary.unavailable).toBe(1);
  });
});

describe('filterFacilityRecords and getDistrictOptions', () => {
  it('filters by state, district, facility type, waste category, status, and query', () => {
    expect(getDistrictOptions(DEMO_FACILITY_RECORDS, 'Maharashtra')).toHaveLength(1);
    expect(filterFacilityRecords(DEMO_FACILITY_RECORDS, { state: 'Tamil Nadu' }).map((r) => r.id)).toEqual(['demo-tn-cotreat-02']);
    expect(filterFacilityRecords(DEMO_FACILITY_RECORDS, { facilityType: 'fstp' }).length).toBe(2);
    expect(filterFacilityRecords(DEMO_FACILITY_RECORDS, { wasteCategory: 'institutional_domestic' }).map((r) => r.id)).toEqual(['demo-tn-cotreat-02']);
    expect(filterFacilityRecords(DEMO_FACILITY_RECORDS, { verificationStatus: 'stale' }).map((r) => r.id)).toEqual(['demo-od-fstp-03']);
    expect(filterFacilityRecords(DEMO_FACILITY_RECORDS, { query: 'conflicting inventory' }).map((r) => r.id)).toEqual(['demo-rj-stp-04']);
    expect(filterFacilityRecords(DEMO_FACILITY_RECORDS, { query: 'nonexistent-xyz' })).toEqual([]);
  });
});

describe('routeAuthority', () => {
  it('routes municipal, rural, dumping, manual entry, and inter-ULB concerns accurately', () => {
    expect(routeAuthority({ state: 'Maharashtra', areaType: 'municipal', concern: 'operator_check' }).primaryDepartment.id).toBe('municipal_ulb');
    expect(routeAuthority({ state: 'Odisha', areaType: 'rural', concern: 'operator_check' }).primaryDepartment.id).toBe('gram_panchayat');
    expect(routeAuthority({ state: 'Tamil Nadu', areaType: 'municipal', concern: 'unsafe_dumping' }).primaryDepartment.id).toBe('spcb_pcc');
    expect(routeAuthority({ state: 'Karnataka', areaType: 'municipal', concern: 'manual_entry' }).primaryDepartment.id).toBe('district_sanitation');
    expect(routeAuthority({ state: 'Maharashtra', areaType: 'municipal', concern: 'inter_ulb_cluster' }).primaryDepartment.id).toBe('state_udd');
  });

  it('includes matching state sources and falls back cleanly for states without specific portals', () => {
    const mh = routeAuthority({ state: 'Maharashtra' });
    expect(mh.matchingSources.some((s) => s.jurisdiction === 'Maharashtra')).toBe(true);
    const other = routeAuthority({ state: 'Assam' });
    expect(other.stateNote).toContain('No state-specific portal is preloaded for Assam');
  });
});

describe('evaluateReceiptChecklist', () => {
  it('never marks receipts as officially verified and flags missing items or red flags', () => {
    expect(evaluateReceiptChecklist([], 0).status).toBe('incomplete');
    expect(evaluateReceiptChecklist(['chk-authority-header'], 0).status).toBe('missing_fields');
    const allReq = RECEIPT_VERIFICATION_CHECKS.filter((c) => c.required).map((c) => c.id);
    const ready = evaluateReceiptChecklist(allReq, 0);
    expect(ready.status).toBe('ready_to_cross_check');
    expect(ready.officialVerification).toBe(false);
    const flagged = evaluateReceiptChecklist(allReq, 2);
    expect(flagged.status).toBe('escalate');
    expect(flagged.redFlagCount).toBe(2);
  });
});

describe('buildEscalationSummary', () => {
  it('redacts sensitive data and states the draft is local only', () => {
    const text = buildEscalationSummary({
      issueCategory: 'suspected_unsafe_dumping',
      state: 'Maharashtra',
      locality: 'Near Ward 4 culvert',
      observedDate: '2026-12-27',
      operatorLabel: 'Unmarked tanker',
      maskedReference: 'RCPT-2026-9988',
      summary: 'Call 9876543210 or email citizen@example.com, Aadhaar 1234 5678 9012, coords 19.0760, 72.8777',
    });
    expect(text).toContain('LOCAL ONLY — NOT SUBMITTED');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('citizen@example.com');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('RCPT-2026-9988');
    expect(text).not.toContain('19.0760, 72.8777');
  });
});
