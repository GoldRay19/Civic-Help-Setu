import { describe, expect, it } from 'vitest';
import {
  enrichSourceRecord,
  filterSourceRegistry,
  filterStatusExplanations,
  getApplicableChecklistGroups,
  getEnrichedEscalationPaths,
  resolveGroundwaterWorkflow,
} from './engine.js';

describe('engine: jurisdiction variations and 4-tier routing', () => {
  it('routes Karnataka Bengaluru Urban urban case across state, district, and BWSSB local tiers', () => {
    const plan = resolveGroundwaterWorkflow(
      {
        stateCode: 'KA',
        districtId: 'ka-bengaluru-urban',
        localAreaType: 'urban_municipal',
        zoneCategory: 'over_exploited',
        activityType: 'domestic_new_borewell',
        extractionScale: 'single_household_low',
        wellStatus: 'new_borewell',
        flags: [],
      },
      { referenceDate: '2026-12-30' },
    );
    expect(plan.primaryTier).toBe('state');
    expect(plan.tierAssignments).toHaveLength(4);
    expect(plan.tierAssignments.find((t) => t.tier === 'state').officialUrl).toBe(
      'https://antharjala.karnataka.gov.in/',
    );
    expect(plan.tierAssignments.find((t) => t.tier === 'district').authorityName).toContain(
      'District Screening Committee',
    );
    expect(plan.tierAssignments.find((t) => t.tier === 'local').officialUrl).toBe(
      'https://www.bwssb.karnataka.gov.in',
    );
    expect(plan.alerts.some((a) => a.code === 'restricted_or_over_exploited')).toBe(true);
  });

  it('switches local body to Gram Panchayat (unavailable URL) for rural areas', () => {
    const plan = resolveGroundwaterWorkflow(
      {
        stateCode: 'UP',
        districtId: 'up-lucknow',
        localAreaType: 'rural_gram_panchayat',
        zoneCategory: 'critical',
        activityType: 'agricultural_irrigation',
        extractionScale: 'single_household_low',
        wellStatus: 'new_borewell',
        flags: [],
      },
      { referenceDate: '2026-12-30' },
    );
    const localTier = plan.tierAssignments.find((t) => t.tier === 'local');
    expect(localTier.authorityName).toContain('Gram Panchayat');
    expect(localTier.officialUrl).toBeNull();
    expect(localTier.isUnavailable).toBe(true);
    expect(plan.alerts.some((a) => a.kind === 'unavailable' && a.code === 'unavailable_local')).toBe(
      true,
    );

    const groups = getApplicableChecklistGroups(
      { localAreaType: 'rural_gram_panchayat', activityType: 'agricultural_irrigation' },
      { referenceDate: '2026-12-30' },
    );
    const allIds = groups.flatMap((g) => g.items.map((i) => i.id));
    expect(allIds).toContain('doc_panchayat_intimation');
    expect(allIds).not.toContain('doc_piped_water_check');
  });

  it('surfaces dual-authority overlap and S.O. 3289/1509 conflict for Maharashtra Pune industrial case', () => {
    const plan = resolveGroundwaterWorkflow(
      {
        stateCode: 'MH',
        districtId: 'mh-pune',
        localAreaType: 'industrial_estate',
        zoneCategory: 'semi_critical',
        activityType: 'industrial_infrastructure_mining',
        extractionScale: 'large_or_bulk',
        wellStatus: 'new_borewell',
        flags: ['conflicting_local_notice', 'wetland_or_coastal_buffer'],
      },
      { referenceDate: '2026-12-30' },
    );
    expect(plan.primaryTier).toBe('central');
    expect(plan.conflictPairs.length).toBeGreaterThanOrEqual(2);
    expect(plan.alerts.some((a) => a.code === 'rule_version_overlap')).toBe(true);
    expect(plan.alerts.some((a) => a.code === 'user_reported_local_conflict')).toBe(true);
    expect(plan.alerts.some((a) => a.code === 'buffer_overlap')).toBe(true);
  });

  it('surfaces stale warning for Rajasthan and unavailable local data for Gujarat', () => {
    const rjPlan = resolveGroundwaterWorkflow(
      {
        stateCode: 'RJ',
        districtId: 'rj-jaipur',
        localAreaType: 'urban_municipal',
        zoneCategory: 'over_exploited',
        activityType: 'domestic_existing_check',
        extractionScale: 'single_household_low',
        wellStatus: 'existing_unregistered',
        flags: [],
      },
      { referenceDate: '2026-12-30' },
    );
    expect(rjPlan.tierAssignments.find((t) => t.tier === 'state').freshness.status).toBe('stale');
    expect(rjPlan.alerts.some((a) => a.kind === 'outdated' && a.code === 'outdated_state')).toBe(true);

    const gjPlan = resolveGroundwaterWorkflow(
      {
        stateCode: 'GJ',
        districtId: 'gj-ahmedabad',
        localAreaType: 'urban_municipal',
        zoneCategory: 'unknown',
        activityType: 'domestic_existing_check',
        extractionScale: 'unknown',
        wellStatus: 'unknown',
        flags: ['missing_map_certainty'],
      },
      { referenceDate: '2026-12-30' },
    );
    expect(gjPlan.tierAssignments.find((t) => t.tier === 'local').isUnavailable).toBe(true);
    expect(gjPlan.alerts.some((a) => a.code === 'unknown_zone')).toBe(true);
    expect(gjPlan.alerts.some((a) => a.code === 'unknown_scale_or_status')).toBe(true);
  });

  it('surfaces emergency 112 alert for open/abandoned borewell hazards', () => {
    const plan = resolveGroundwaterWorkflow(
      {
        stateCode: 'DL',
        districtId: 'dl-south-delhi',
        localAreaType: 'urban_municipal',
        zoneCategory: 'notified_restricted',
        activityType: 'abandoned_borewell_safety',
        extractionScale: 'unknown',
        wellStatus: 'unknown',
        flags: ['open_unsafe_borewell'],
      },
      { referenceDate: '2026-12-30' },
    );
    expect(plan.isEmergencySafety).toBe(true);
    expect(plan.alerts.some((a) => a.kind === 'emergency')).toBe(true);
  });

  it('handles missing state and missing district transparently', () => {
    const noState = resolveGroundwaterWorkflow({ stateCode: '', districtId: '' });
    expect(noState.alerts.some((a) => a.code === 'missing_state')).toBe(true);
    const noDistrict = resolveGroundwaterWorkflow({ stateCode: 'KA', districtId: '' });
    expect(noDistrict.alerts.some((a) => a.code === 'missing_district')).toBe(true);
  });
});

describe('engine: URL withholding, filters, and escalation', () => {
  it('withholds non-official URLs instead of rendering unsafe external links', () => {
    const enriched = enrichSourceRecord(
      {
        id: 'unsafe-test',
        tier: 'state',
        authorityName: 'Example',
        title: 'Unofficial mirror',
        url: 'https://unofficial-broker.example.com/noc',
        lastVerified: '2026-12-23',
        availability: 'available',
      },
      '2026-12-30',
    );
    expect(enriched.officialUrl).toBeNull();
    expect(enriched.urlRejected).toBe(true);
    expect(enriched.urlStatusMessage).toMatch(/withheld/i);
  });

  it('filters source registry by tier, state, freshness, and query', () => {
    expect(filterSourceRegistry({ tier: 'central' }).every((s) => s.tier === 'central')).toBe(true);
    expect(filterSourceRegistry({ freshness: 'conflict' }).length).toBeGreaterThanOrEqual(2);
    expect(filterSourceRegistry({ freshness: 'stale' }).some((s) => s.id === 'state-rj-stale-example')).toBe(true);
    expect(filterSourceRegistry({ freshness: 'unavailable' }).some((s) => s.id === 'local-gj-bylaw-unavailable')).toBe(true);
    expect(filterSourceRegistry({ query: 'zzznomatch999' })).toEqual([]);
  });

  it('filters status explanations and enriches escalation paths with sources', () => {
    expect(filterStatusExplanations({ query: 'sealing' }).length).toBe(1);
    expect(filterStatusExplanations({ group: 'Compliance risk' }).length).toBeGreaterThanOrEqual(2);
    expect(filterStatusExplanations({ query: 'zzznomatch' })).toEqual([]);
    const esc = getEnrichedEscalationPaths();
    expect(esc.some((p) => p.urgency === 'emergency')).toBe(true);
    expect(esc.every((p) => p.source !== null)).toBe(true);
  });
});
