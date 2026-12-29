import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildPrivacySafeClaimDraft,
  evaluateSourceFreshness,
  exportFollowUpsToCsv,
  exportFollowUpsToJson,
  formatCorrectionDraft,
  getAnnotatedSources,
  identifyAgencyFromClues,
  resolveClaimRoute,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('flags missing or malformed source records as unavailable', () => {
    const result = evaluateSourceFreshness(null, '2026-12-29');
    expect(result.status).toBe('unavailable');
    expect(result.safeUrl).toBe('');
  });

  it('flags expired/superseded 2015 MoP guidelines transparently', () => {
    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-mop-row-2015-expired');
    const result = evaluateSourceFreshness(expired, '2026-12-29');
    expect(result.status).toBe('expired');
    expect(result.warning).toMatch(/superseded/i);
  });

  it('flags UP Jansunwai entry stale when older than 180 days', () => {
    const stale = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-jansunwai');
    const result = evaluateSourceFreshness(stale, '2026-12-29');
    expect(result.status).toBe('stale');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('flags conflicting and unavailable edge cases cleanly', () => {
    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'src-conflicting-municipal-rate');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-legacy-gatishakti-unavailable');
    expect(evaluateSourceFreshness(conflicting, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness(unavailable, '2026-12-29').status).toBe('unavailable');
  });

  it('flags unverified when lastVerifiedDate is missing or reference date is earlier', () => {
    const missingDate = {
      id: 'x',
      title: 'Test',
      url: 'https://dot.gov.in/',
      dataStatus: 'verified',
      dataKind: 'official_reference',
    };
    expect(evaluateSourceFreshness(missingDate, '2026-12-29').status).toBe('unverified');

    const futureVerified = {
      ...missingDate,
      lastVerifiedDate: '2027-01-10',
    };
    expect(evaluateSourceFreshness(futureVerified, '2026-12-29').status).toBe('unverified');
  });
});

describe('resolveClaimRoute branching & jurisdiction variations', () => {
  it('routes telecom public-street damage to public authority & distinguishes private claims', () => {
    const res = resolveClaimRoute({
      stateId: 'maharashtra',
      utilityType: 'telecom_ofc_tower',
      damageType: 'public_access_street',
      landTenure: 'public_street_municipal',
      referenceDate: '2026-12-29',
    });
    expect(res.ok).toBe(true);
    expect(res.primaryForum).toMatch(/Local Public Authority/i);
    expect(res.compensationBasis).toMatch(/Right of Way\) Rules, 2024/i);
    expect(res.sources.some((s) => s.id === 'src-conflicting-municipal-rate')).toBe(true);
  });

  it('routes telecom private-property damage under Section 12 mutual agreement', () => {
    const res = resolveClaimRoute({
      stateId: 'karnataka',
      utilityType: 'telecom_ofc_tower',
      damageType: 'property_structure',
      landTenure: 'private_owned',
      referenceDate: '2026-12-29',
    });
    expect(res.ok).toBe(true);
    expect(res.compensationBasis).toMatch(/Section 12/i);
    expect(res.jurisdictionLabel).toBe('Karnataka');
  });

  it('routes >=66 kV electricity transmission with MoP 2024 vs superseded 2015 caveat', () => {
    const res = resolveClaimRoute({
      stateId: 'uttar_pradesh',
      utilityType: 'electricity_transmission_hv',
      damageType: 'crops_trees_land',
      landTenure: 'agricultural_farmland',
      referenceDate: '2026-12-29',
    });
    expect(res.ok).toBe(true);
    expect(res.compensationBasis).toMatch(/200%/);
    expect(res.compensationBasis).toMatch(/30%/);
    expect(res.warnings.some((w) => /2015/i.test(w.detail))).toBe(true);
    expect(res.staleOrProblematicCount).toBeGreaterThan(0);
  });

  it('explicitly excludes <66 kV distribution lines from MoP 2024 transmission rates', () => {
    const res = resolveClaimRoute({
      stateId: 'tamil_nadu',
      utilityType: 'electricity_distribution_lv',
      damageType: 'property_structure',
      landTenure: 'private_owned',
    });
    expect(res.ok).toBe(true);
    expect(res.compensationBasis).toMatch(/EXCLUDE lines below 66 kV/i);
  });

  it('routes petroleum pipelines to Competent Authority and District Judge under PMP Act 1962', () => {
    const res = resolveClaimRoute({
      stateId: 'gujarat',
      utilityType: 'petroleum_mineral_pipeline',
      damageType: 'crops_trees_land',
      landTenure: 'agricultural_farmland',
    });
    expect(res.ok).toBe(true);
    expect(res.primaryForum).toMatch(/Competent Authority/i);
    expect(res.appealOrEscalation).toMatch(/District Judge/i);
  });

  it('adds emergency 112 critical banner when immediate safety hazard is checked', () => {
    const res = resolveClaimRoute({
      stateId: 'delhi',
      utilityType: 'city_gas_distribution',
      damageType: 'public_access_street',
      landTenure: 'public_street_municipal',
      hasImmediateSafetyHazard: true,
    });
    expect(res.ok).toBe(true);
    expect(res.warnings.some((w) => w.tone === 'critical' && /112/.test(w.detail))).toBe(true);
  });

  it('adds tenant, dual-authority highway, and livelihood warnings when applicable', () => {
    const res = resolveClaimRoute({
      stateId: 'rajasthan',
      utilityType: 'city_gas_distribution',
      damageType: 'livelihood_shop_access',
      landTenure: 'highway_corridor',
    });
    expect(res.ok).toBe(true);
    expect(res.warnings.some((w) => /Dual-Authority Highway/i.test(w.title))).toBe(true);
    expect(res.warnings.some((w) => /Livelihood & Shop-Access/i.test(w.title))).toBe(true);

    const tenantRes = resolveClaimRoute({
      stateId: 'maharashtra',
      utilityType: 'water_sewer_drainage',
      damageType: 'property_structure',
      landTenure: 'private_leased_tenant',
    });
    expect(tenantRes.warnings.some((w) => /Tenant/i.test(w.title))).toBe(true);
  });

  it('falls back safely for unknown states and unmarked contractor digging', () => {
    const res = resolveClaimRoute({
      stateId: 'west_bengal',
      utilityType: 'unknown_unmarked_work',
      damageType: 'property_structure',
      landTenure: 'unsure',
    });
    expect(res.ok).toBe(true);
    expect(res.primaryForum).toMatch(/Identify the Principal Agency First/i);
    expect(res.appealOrEscalation).toMatch(/RTI/i);
  });

  it('rejects invalid routing inputs cleanly', () => {
    const res = resolveClaimRoute({
      stateId: '',
      utilityType: 'invalid_type',
      damageType: 'invalid_damage',
      landTenure: 'invalid_tenure',
      referenceDate: '2026-02-30',
    });
    expect(res.ok).toBe(false);
    expect(res.errors.stateId).toBeTruthy();
    expect(res.errors.utilityType).toBeTruthy();
    expect(res.errors.damageType).toBeTruthy();
    expect(res.errors.landTenure).toBeTruthy();
    expect(res.errors.referenceDate).toBeTruthy();
  });
});

describe('identifyAgencyFromClues, drafts, and exports', () => {
  it('returns unmarked fallback when no clues are selected', () => {
    const res = identifyAgencyFromClues({});
    expect(res.identified).toBe(false);
    expect(res.recommendedUtilityType).toBe('unknown_unmarked_work');
  });

  it('maps orange duct clue to telecom OFC work', () => {
    const res = identifyAgencyFromClues({ hasPermitBoard: true, hasOrangeDuct: true });
    expect(res.identified).toBe(true);
    expect(res.recommendedUtilityType).toBe('telecom_ofc_tower');
    expect(res.matches).toHaveLength(2);
  });

  it('redacts PII from claim drafts and marks CSV formulas safe', () => {
    const route = resolveClaimRoute({
      stateId: 'maharashtra',
      utilityType: 'telecom_ofc_tower',
      damageType: 'property_structure',
      landTenure: 'private_owned',
    });
    const draft = buildPrivacySafeClaimDraft({
      route,
      areaHint: 'Plot 12 near bus stand',
      incidentDate: '2026-12-20',
      observedAgency: 'Test Telecom',
      damageSummary: 'Call me at 9876543210 or email citizen@example.org ref WO-2026-9988',
      checkedChecklistIds: ['ev-wide-before-after'],
    });
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('citizen@example.org');
    expect(draft).not.toContain('WO-2026-9988');
    expect(draft).toContain('[REDACTED_PHONE]');
    expect(draft).toContain('[REDACTED_EMAIL]');

    const csv = exportFollowUpsToCsv([
      {
        id: 'n1',
        shortLabel: '=cmd|calc',
        areaHint: '+123',
        stateId: 'maharashtra',
        utilityType: 'telecom_ofc_tower',
        damageType: 'property_structure',
        stage: 'evidence_collected',
        incidentDate: '2026-12-20',
        nextReviewDate: '',
        agencyRoleObserved: '@admin',
        summaryNotes: 'Contact 9876543210',
        permitBoardSeen: true,
        photosWithScaleTaken: false,
      },
    ]);
    expect(csv).toContain(`"'=cmd|calc"`);
    expect(csv).toContain(`"'+123"`);
    expect(csv).toContain(`"'@admin"`);
    expect(csv).not.toContain('9876543210');

    const json = JSON.parse(exportFollowUpsToJson([{ id: 'n1', shortLabel: 'Note', summaryNotes: 'test' }]));
    expect(json.dataKind).toBe('local_draft_unverified');
  });

  it('filters annotated sources and formats sanitized correction drafts', () => {
    const expired = getAnnotatedSources({ statusFilter: 'expired', referenceDate: '2026-12-29' });
    expect(expired.length).toBeGreaterThanOrEqual(1);
    expect(expired.every((s) => s.freshness.status === 'expired')).toBe(true);

    const draft = formatCorrectionDraft({
      sourceId: 'src-up-jansunwai',
      issueType: 'outdated_rule',
      details: 'Updated link seen; reach me at 9876543210',
      officialUrlHint: 'https://jansunwai.up.nic.in/?token=abc',
    });
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('?token=abc');
    expect(draft).toContain('https://jansunwai.up.nic.in/');
  });
});
