import { describe, it, expect } from 'vitest';
import {
  buildCorrectionDraft,
  buildJurisdictionPlan,
  buildSafeExportJson,
  buildSafeExportText,
  evaluateSourceFreshness,
  filterSources,
} from './engine.js';
import { OFFICIAL_SOURCES } from './catalog.js';
import { DEFAULT_REFERENCE_DATE, FRESHNESS_STATUSES } from './schema.js';

describe('engine routing & freshness evaluation (#6926)', () => {
  it('classifies verified, aging, stale, conflicting, incomplete, future-date, and unavailable sources', () => {
    const base = {
      authority: 'Test Dept',
      geography: 'All India',
      ruleVersion: 'v1',
      sourceUrl: 'https://morth.gov.in/',
      reportedStatus: 'verified',
    };

    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-01' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.VERIFIED);

    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-09-10' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.AGING);

    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-05-01' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.STALE);

    expect(
      evaluateSourceFreshness({ ...base, reportedStatus: 'conflicting', lastVerifiedDate: '2026-12-01' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.CONFLICTING);

    expect(
      evaluateSourceFreshness({ ...base, reportedStatus: 'unavailable', lastVerifiedDate: '2026-12-01' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.UNAVAILABLE);

    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.INCOMPLETE);

    expect(
      evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-02-01' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.INCOMPLETE);

    expect(
      evaluateSourceFreshness({ ...base, sourceUrl: 'https://evil.example/' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATUSES.INCOMPLETE);
  });

  it('routes National Highway stretches to Central NHAI/MoRTH primary tier', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'MH',
      roadCategoryId: 'national_highway',
      localBodyTypeId: 'highway_corridor',
      defectScenarioId: 'premature_surface_failure',
      dlpWindowId: 'active_dlp',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(plan.meta.primaryTier).toBe('central');
    expect(plan.meta.primaryAuthority).toContain('NHAI');
    expect(plan.sources.some((s) => s.id === 'nhai-portal')).toBe(true);
    expect(plan.sources.some((s) => s.id === 'morth-portal')).toBe(true);
    expect(plan.sources.some((s) => s.id === 'dlp-clause-conflict-note')).toBe(true);
  });

  it('routes PMGSY rural roads to District PIU with OMMS and stale guideline transparency', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'KA',
      roadCategoryId: 'pmgsy_rural_road',
      localBodyTypeId: 'gram_panchayat',
      defectScenarioId: 'drainage_shoulder_defect',
      dlpWindowId: 'unclear_unknown',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(plan.meta.primaryTier).toBe('district');
    expect(plan.sources.some((s) => s.id === 'pmgsy-omms')).toBe(true);
    expect(plan.sources.some((s) => s.id === 'pmgsy-root')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert-dlp-unknown')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert-source-freshness')).toBe(true);
  });

  it('surfaces immediate 112 safety alert, whistleblower privacy note, and special local-body warnings', () => {
    const hazardPlan = buildJurisdictionPlan({
      stateCode: 'OD',
      roadCategoryId: 'utility_road_cut',
      localBodyTypeId: 'cantonment_board',
      defectScenarioId: 'active_hazard',
      dlpWindowId: 'near_expiry',
      reporterRoleId: 'confidential_whistleblower',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(hazardPlan.alerts.some((a) => a.id === 'alert-safety-112')).toBe(true);
    expect(hazardPlan.alerts.some((a) => a.id === 'alert-privacy-protection')).toBe(true);
    expect(hazardPlan.alerts.some((a) => a.id === 'alert-utility-dlp')).toBe(true);
    expect(hazardPlan.alerts.some((a) => a.id === 'alert-cantonment')).toBe(true);
    expect(hazardPlan.alerts.some((a) => a.id === 'alert-dlp-expiry')).toBe(true);
    expect(hazardPlan.sources.some((s) => s.id === 'od-prdw')).toBe(true);
    expect(hazardPlan.sources.find((s) => s.id === 'od-prdw').freshness.status).toBe('unavailable');
    expect(hazardPlan.stages.find((st) => st.step === 1).recommended).toBe(true);
  });

  it('handles unknown corridor ownership and development-authority handover gap', () => {
    const plan = buildJurisdictionPlan({
      stateCode: 'OTHER',
      roadCategoryId: 'unknown_corridor',
      localBodyTypeId: 'development_authority',
      defectScenarioId: 'material_spec_concern',
      dlpWindowId: 'expired_or_post_dlp',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(plan.meta.stateCode).toBe('OTHER');
    expect(plan.alerts.some((a) => a.id === 'alert-jurisdiction-overlap')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert-handover-gap')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert-neutral-quality')).toBe(true);
    expect(plan.alerts.some((a) => a.id === 'alert-post-dlp')).toBe(true);
  });

  it('filters catalog sources accurately across freshness, tier, state, and query', () => {
    const unavailable = filterSources({ freshness: 'unavailable', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(unavailable.length).toBeGreaterThanOrEqual(1);
    expect(unavailable.every((s) => s.freshness.status === 'unavailable')).toBe(true);

    const conflicting = filterSources({ freshness: 'conflicting', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(conflicting.some((s) => s.id === 'dlp-clause-conflict-note')).toBe(true);

    const incomplete = filterSources({ freshness: 'incomplete', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(incomplete.some((s) => s.id === 'eprocure-portal-snapshot')).toBe(true);

    const mhLocal = filterSources({ tier: 'local_body', stateCode: 'MH', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(mhLocal.length).toBe(1);
    expect(mhLocal[0].id).toBe('mh-local-pmc');

    const empty = filterSources({ query: 'nonexistent-zz-token-1234', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(empty).toEqual([]);
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(20);
  });

  it('builds local-only exports and correction drafts with unconfirmed/untransmitted flags', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'TN', referenceDate: DEFAULT_REFERENCE_DATE });
    const entries = [
      {
        id: 'x1',
        stretchLabel: 'Demo road near market',
        phone: '9876543210',
        maskedRefId: 'TN-554321',
        status: 'submitted_officially',
        note: 'Email test@example.com for follow-up',
      },
    ];

    const text = buildSafeExportText(plan, entries, ['doc-location-landmark']);
    expect(text).toContain('transmitted: false');
    expect(text).toContain('officiallyConfirmed: false');
    expect(text).toContain('****4321');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('test@example.com');

    const parsed = JSON.parse(buildSafeExportJson(plan, entries, ['doc-location-landmark']));
    expect(parsed.localOnly).toBe(true);
    expect(parsed.transmitted).toBe(false);
    expect(parsed.officiallyConfirmed).toBe(false);
    expect(parsed.trackerEntries[0].phone).toBeUndefined();

    const draft = buildCorrectionDraft({
      sourceId: 'pmgsy-root',
      correctionType: 'outdated_rule',
      summary: 'Updated manual uploaded on official portal.',
      suggestedUrl: 'https://evil.example/manual',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(draft.isLocalDraftOnly).toBe(true);
    expect(draft.transmitted).toBe(false);
    expect(draft.suggestedUrlRejected).toBe(true);
    expect(draft.suggestedUrl).toBe('');
  });
});
