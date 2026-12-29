import { describe, expect, it } from 'vitest';
import {
  buildJurisdictionPlan,
  buildSafeExport,
  createCorrectionReportDraft,
  evaluateSourceFreshness,
  filterSources,
} from './engine.js';
import { OFFICIAL_SOURCES } from './catalog.js';
import { DATA_QUALITY_STATUSES, DEFAULT_REFERENCE_DATE } from './schema.js';

describe('evaluateSourceFreshness', () => {
  it('classifies verified, aging, stale, conflicting, incomplete, unavailable, and future dates', () => {
    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '2026-12-01', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.VERIFIED);

    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '2026-09-15', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.AGING);

    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '2026-04-01', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.STALE);

    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '2026-12-10', reportedStatus: 'conflicting' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.CONFLICTING);

    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '2026-12-10', reportedStatus: 'unavailable' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.UNAVAILABLE);

    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.INCOMPLETE);

    expect(
      evaluateSourceFreshness(
        { lastVerifiedDate: '2027-02-01', reportedStatus: 'verified' },
        DEFAULT_REFERENCE_DATE,
      ).status,
    ).toBe(DATA_QUALITY_STATUSES.INCOMPLETE);
  });

  it('handles missing source objects safely', () => {
    expect(evaluateSourceFreshness(null).status).toBe(DATA_QUALITY_STATUSES.INCOMPLETE);
  });
});

describe('buildJurisdictionPlan', () => {
  it('returns all 4 governance tiers for every plan', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'KA', localBodyType: 'gram_panchayat' });
    expect(plan.authorities.map((a) => a.tier)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(plan.authorities[3].authorityName).toMatch(/Gram Panchayat/i);
  });

  it('routes 1-2 year delays to Executive Magistrate (DM/SDM) and >2 year delays to JMFC under 2026 Act', () => {
    const oneToTwo = buildJurisdictionPlan({
      servicePathway: 'delayed_entry',
      delayWindow: 'over_1_to_2_years',
    });
    expect(oneToTwo.requiresExecutiveMagistrate).toBe(true);
    expect(oneToTwo.requiresJmfcOrder).toBe(false);
    expect(oneToTwo.statutoryBasis).toMatch(/Section 13\(3\)/i);
    expect(oneToTwo.checklist.some((d) => d.id === 'doc_magistrate_order')).toBe(true);

    const overTwo = buildJurisdictionPlan({
      servicePathway: 'delayed_entry',
      delayWindow: 'over_2_years',
    });
    expect(overTwo.requiresJmfcOrder).toBe(true);
    expect(overTwo.requiresExecutiveMagistrate).toBe(false);
    expect(overTwo.statutoryBasis).toMatch(/JMFC|13\(3A\)/i);
    expect(overTwo.checklist.some((d) => d.id === 'doc_jmfc_order')).toBe(true);
    expect(overTwo.pointOfUseSources.some((s) => s.id === 'ecourts_portal')).toBe(true);
    expect(overTwo.pointOfUseSources.some((s) => s.id === 'nalsa_portal')).toBe(true);
    expect(overTwo.cautions.some((c) => /Legacy Portal Wording/i.test(c.title))).toBe(true);
  });

  it('handles normal (<=21d), late (22-30d), delayed (31d-1y), and unsure delay windows', () => {
    expect(
      buildJurisdictionPlan({ servicePathway: 'delayed_entry', delayWindow: 'within_21_days' })
        .primaryActionSummary,
    ).toMatch(/no late fee/i);

    expect(
      buildJurisdictionPlan({ servicePathway: 'delayed_entry', delayWindow: 'days_22_to_30' })
        .primaryActionSummary,
    ).toMatch(/late fee/i);

    expect(
      buildJurisdictionPlan({ servicePathway: 'delayed_entry', delayWindow: 'days_31_to_1_year' })
        .primaryActionSummary,
    ).toMatch(/District Registrar/i);

    expect(
      buildJurisdictionPlan({ servicePathway: 'delayed_entry', delayWindow: 'unsure_delay' })
        .primaryActionSummary,
    ).toMatch(/Non-Availability Certificate/i);
  });

  it('handles certificate correction types including Section 15 marginal note and cancellation', () => {
    const clerical = buildJurisdictionPlan({
      servicePathway: 'certificate_correction',
      correctionType: 'clerical_formal',
    });
    expect(clerical.statutoryBasis).toMatch(/Rule 11/i);

    const substantive = buildJurisdictionPlan({
      servicePathway: 'certificate_correction',
      correctionType: 'substantive_change',
    });
    expect(substantive.cautions.some((c) => /Never Overwritten/i.test(c.title))).toBe(true);

    const duplicate = buildJurisdictionPlan({
      servicePathway: 'certificate_correction',
      correctionType: 'duplicate_or_fraudulent',
    });
    expect(duplicate.primaryActionSummary).toMatch(/cancellation/i);
  });

  it('flags name insertion selected on a death record and special occurrence settings', () => {
    const plan = buildJurisdictionPlan({
      eventType: 'death',
      servicePathway: 'name_insertion',
      occurrenceSetting: 'outside_india',
      urgentOrDisputed: true,
    });
    expect(plan.cautions.some((c) => /Birth Records Only/i.test(c.title))).toBe(true);
    expect(plan.cautions.some((c) => /Outside India/i.test(c.title))).toBe(true);
    expect(plan.cautions.some((c) => /15100/.test(c.detail))).toBe(true);
  });

  it('surfaces conflicting, unavailable, and incomplete state data flags transparently', () => {
    expect(
      buildJurisdictionPlan({ stateCode: 'DL' }).cautions.some((c) =>
        /Conflicting Guidance/i.test(c.title),
      ),
    ).toBe(true);
    expect(
      buildJurisdictionPlan({ stateCode: 'TN' }).cautions.some((c) =>
        /Portal Link Unavailable/i.test(c.title),
      ),
    ).toBe(true);
    expect(
      buildJurisdictionPlan({ stateCode: 'MP' }).cautions.some((c) =>
        /Incomplete Local Mapping/i.test(c.title),
      ),
    ).toBe(true);
    expect(buildJurisdictionPlan({ stateCode: 'ZZ' }).state.code).toBe('OTHER');
  });

  it('adds stillbirth confidentiality and unknown/home event notes', () => {
    const stillbirth = buildJurisdictionPlan({
      eventType: 'stillbirth',
      occurrenceSetting: 'unknown_or_found',
    });
    expect(stillbirth.cautions.some((c) => /Stillbirth/i.test(c.title))).toBe(true);
    expect(stillbirth.cautions.some((c) => /Unknown Parentage/i.test(c.title))).toBe(true);

    const home = buildJurisdictionPlan({ occurrenceSetting: 'home' });
    expect(home.cautions.some((c) => /Domiciliary/i.test(c.title))).toBe(true);
  });
});

describe('filterSources', () => {
  it('filters by tier, freshness status, and search query', () => {
    const central = filterSources({ tier: 'central' });
    expect(central.length).toBeGreaterThan(0);
    expect(central.every((s) => s.tier === 'central')).toBe(true);

    const conflicting = filterSources({ status: DATA_QUALITY_STATUSES.CONFLICTING });
    expect(conflicting.some((s) => s.id === 'state_delhi_edistrict')).toBe(true);

    const stale = filterSources({ status: DATA_QUALITY_STATUSES.STALE });
    expect(stale.some((s) => s.id === 'local_bmc_portal')).toBe(true);

    const unavailable = filterSources({ status: DATA_QUALITY_STATUSES.UNAVAILABLE });
    expect(unavailable.some((s) => s.id === 'state_tn_portal')).toBe(true);

    const empty = filterSources({ query: 'nonexistent-xyz-term-999' });
    expect(empty).toHaveLength(0);
  });
});

describe('createCorrectionReportDraft & buildSafeExport', () => {
  it('builds local-only non-transmitted correction draft', () => {
    const res = createCorrectionReportDraft({
      sourceId: OFFICIAL_SOURCES[0].id,
      issueType: 'outdated_rule_version',
      summary: 'Circular updated after Oct 2026 amendment; contact: test@example.com',
      suggestedUrl: 'https://egazette.gov.in/',
    });
    expect(res.ok).toBe(true);
    expect(res.draft.transmitted).toBe(false);
    expect(res.draft.officiallyConfirmed).toBe(false);
    expect(res.draft.summary).not.toContain('test@example.com');
    expect(res.redactedKinds).toContain('email');
  });

  it('produces safe text and JSON exports marked non-transmitted', () => {
    const plan = buildJurisdictionPlan({ stateCode: 'KL', servicePathway: 'duplicate_or_nac' });
    const jsonText = buildSafeExport({
      plan,
      checkedDocs: ['doc_existing_certificate'],
      trackerEntries: [
        {
          label: 'NAC check',
          stateCode: 'KL',
          statusId: 'checking_register',
          maskedRef: '****1234',
          note: 'Local note',
          aadhaar: '1234 5678 9012',
        },
      ],
      format: 'json',
    });
    const parsed = JSON.parse(jsonText);
    expect(parsed.transmitted).toBe(false);
    expect(parsed.officiallyConfirmed).toBe(false);
    expect(jsonText).not.toContain('1234 5678 9012');

    const text = buildSafeExport({ plan, format: 'text' });
    expect(text).toContain('NOT transmitted');
    expect(text).toContain('OFFICIAL SOURCES AT POINT OF USE');
  });
});
