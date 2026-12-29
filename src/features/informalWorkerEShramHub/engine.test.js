import { describe, expect, it } from 'vitest';
import {
  applyAdminOverride,
  buildAdminAuditCsv,
  buildFollowUpEntry,
  buildRedactedPrepBrief,
  computeSourceKpis,
  daysBetweenIso,
  evaluateSourceFreshness,
  filterLinkedSchemes,
  getEvaluatedSources,
  resolveCitizenPlan,
  revertAdminOverride,
  updateGapReportStatus,
  validateAndBuildGapReport,
} from './engine.js';
import { OFFICIAL_SOURCES } from './catalog.js';
import { createDefaultHubState } from './schema.js';

describe('freshness evaluation & KPIs', () => {
  it('computes calendar days and auto-promotes aging, stale, and expired sources', () => {
    expect(daysBetweenIso('2026-12-20', '2026-12-29')).toBe(9);
    expect(daysBetweenIso('bad-date', '2026-12-29')).toBeNull();

    const evaluated = getEvaluatedSources({}, '2026-12-29');
    const byId = new Map(evaluated.map((s) => [s.id, s]));

    expect(byId.get('src_eshram_home').effectiveStatus).toBe('verified');
    expect(byId.get('src_up_labour').effectiveStatus).toBe('aging');
    expect(byId.get('src_dl_legacy_snapshot').effectiveStatus).toBe('stale');
    expect(byId.get('src_csc_fee_conflict').effectiveStatus).toBe('conflicting');
    expect(byId.get('src_missing_state_portal').effectiveStatus).toBe('missing');
    expect(byId.get('src_expired_camp_window').effectiveStatus).toBe('expired');
    expect(byId.get('src_live_status_unavailable').effectiveStatus).toBe('unavailable');

    const kpis = computeSourceKpis(evaluated);
    expect(kpis.total).toBe(OFFICIAL_SOURCES.length);
    expect(kpis.stale).toBeGreaterThanOrEqual(1);
    expect(kpis.aging).toBeGreaterThanOrEqual(1);
    expect(kpis.conflicting).toBeGreaterThanOrEqual(1);
    expect(kpis.missing).toBeGreaterThanOrEqual(1);
    expect(kpis.expired).toBeGreaterThanOrEqual(1);
    expect(kpis.unavailable).toBeGreaterThanOrEqual(1);
  });

  it('disables unsafe URLs injected into source evaluation', () => {
    const res = evaluateSourceFreshness(
      {
        ...OFFICIAL_SOURCES[0],
        sourceUrl: 'http://evil.example/fake',
      },
      '2026-12-29'
    );
    expect(res.safeUrl).toBe('');
    expect(res.hasUnsafeUrl).toBe(true);
  });
});

describe('core branching & jurisdiction variations', () => {
  it('triggers fraud, exclusion, lost-OTP, duplicate-UAN, and State-board alerts correctly', () => {
    const plan = resolveCitizenPlan({
      trackId: 'registration_support',
      workerCategoryId: 'construction',
      jurisdictionCode: 'MH',
      hasAadhaarMobileAccess: false,
      alreadyHasUan: true,
      hasStateBoardCard: true,
      hasExclusionFlag: true,
      suspectedFraudOrFeeDemand: true,
    });

    const alertIds = plan.alerts.map((a) => a.id);
    expect(alertIds).toContain('alert_fraud');
    expect(alertIds).toContain('alert_exclusion');
    expect(alertIds).toContain('alert_no_otp');
    expect(alertIds).toContain('alert_duplicate_uan');
    expect(alertIds).toContain('alert_state_board_separate');
    expect(alertIds).toContain('alert_jurisdiction_data_state');
    expect(plan.liveStatusAvailable).toBe(false);
    expect(plan.tierRoutes).toHaveLength(4);
  });

  it('handles bank/NPCI track and state/local missing or unavailable fallbacks', () => {
    const bankPlan = resolveCitizenPlan({
      trackId: 'bank_npci_update',
      workerCategoryId: 'migrant_interstate',
      jurisdictionCode: 'BR',
      hasAadhaarMobileAccess: true,
    });
    expect(bankPlan.tierRoutes[0].action).toContain('NPCI');
    expect(bankPlan.tierRoutes[1].source?.effectiveStatus).toBe('missing');
    expect(bankPlan.checklist.some((i) => i.id === 'ev_npci_dbt_consent')).toBe(true);

    const otherPlan = resolveCitizenPlan({
      trackId: 'benefit_discovery',
      workerCategoryId: 'street_vendor',
      jurisdictionCode: 'OTHER',
    });
    expect(otherPlan.jurisdiction.freshnessState).toBe('unavailable');
    expect(otherPlan.checklist.some((i) => i.id === 'ev_ulb_vending_cert')).toBe(true);
  });

  it('filters linked schemes by worker category and search query', () => {
    const vendorSchemes = filterLinkedSchemes({ workerCategoryId: 'street_vendor' });
    expect(vendorSchemes.some((s) => s.id === 'scheme_pmsvanidhi')).toBe(true);

    const empty = filterLinkedSchemes({ workerCategoryId: 'all', query: 'nonexistent-xyz-999' });
    expect(empty).toHaveLength(0);
  });

  it('builds redacted plain-text preparation briefs without personal IDs', () => {
    const inputs = {
      trackId: 'profile_correction',
      workerCategoryId: 'gig_platform',
      jurisdictionCode: 'KA',
      checkedEvidenceIds: ['ev_aadhaar_match'],
    };
    const brief = buildRedactedPrepBrief(inputs);
    expect(brief).toContain('NOT a government filing or benefit guarantee');
    expect(brief).toContain('Karnataka');
    expect(brief).toContain('[x] Check if name, date of birth');
  });
});

describe('follow-up, gap reporting, and admin maintenance', () => {
  it('blocks sensitive data in follow-up entries and gap reports without echoing secrets', () => {
    const badFu = buildFollowUpEntry({
      label: 'My UAN 1234 5678 9012',
      channelId: 'eshram_self',
      trackId: 'profile_correction',
      status: 'prepared_local',
      actionDate: '2026-12-29',
      note: 'OTP 554433 sent',
    });
    expect(badFu.valid).toBe(false);
    expect(badFu.errors.join(' ')).not.toContain('1234 5678 9012');
    expect(badFu.errors.join(' ')).not.toContain('554433');

    const badGap = validateAndBuildGapReport({
      gapType: 'outdated_url',
      jurisdiction: 'Maharashtra',
      suggestedUrl: 'http://fake.example/',
      summary: 'Call me at 9876543210 because the portal is broken today.',
    });
    expect(badGap.valid).toBe(false);
    expect(badGap.errors.join(' ')).not.toContain('9876543210');

    const goodGap = validateAndBuildGapReport({
      gapType: 'missing_state_detail',
      jurisdiction: 'Bihar',
      suggestedUrl: 'https://clc.gov.in/state-labour-departments/',
      summary: 'Direct Bihar state board portal link needs official verification.',
    });
    expect(goodGap.valid).toBe(true);
    expect(goodGap.report.transmissionStatus).toBe('unsent_local_draft');
  });

  it('applies, reverts, and audits local-admin overrides and gap status updates', () => {
    let state = createDefaultHubState();
    const gapRes = validateAndBuildGapReport({
      gapType: 'missing_state_detail',
      jurisdiction: 'West Bengal',
      suggestedUrl: '',
      summary: 'Need verified direct URL for West Bengal welfare board.',
    });
    state = { ...state, gapReports: [gapRes.report] };

    const invalidOverride = applyAdminOverride(state, {
      sourceId: 'does_not_exist',
      freshnessState: 'verified',
      lastVerifiedDate: '2026-12-29',
      sourceUrl: 'https://eshram.gov.in/',
      reviewerNote: 'Checking unknown id handling.',
    });
    expect(invalidOverride.ok).toBe(false);

    const applied = applyAdminOverride(state, {
      sourceId: 'src_dl_legacy_snapshot',
      freshnessState: 'verified',
      lastVerifiedDate: '2026-12-29',
      expiresOn: '',
      sourceUrl: 'https://labour.delhi.gov.in/labour/whom-contact-district-offices',
      reviewerNote: 'Verified district office directory directly on Delhi portal.',
    });
    expect(applied.ok).toBe(true);
    const updatedSources = getEvaluatedSources(applied.nextState.adminOverrides, '2026-12-29');
    const dl = updatedSources.find((s) => s.id === 'src_dl_legacy_snapshot');
    expect(dl.effectiveStatus).toBe('verified');
    expect(dl.isLocallyOverridden).toBe(true);

    const triaged = updateGapReportStatus(
      applied.nextState,
      gapRes.report.id,
      'triaged_local',
      '2026-12-29'
    );
    expect(triaged.gapReports[0].status).toBe('triaged_local');

    const csv = buildAdminAuditCsv(updatedSources);
    expect(csv).toContain('"Source ID"');
    expect(csv).toContain('src_dl_legacy_snapshot');

    const reverted = revertAdminOverride(triaged, 'src_dl_legacy_snapshot', '2026-12-29');
    expect(reverted.adminOverrides.src_dl_legacy_snapshot).toBeUndefined();
    expect(reverted.adminAuditLog.length).toBeGreaterThanOrEqual(3);
  });
});
