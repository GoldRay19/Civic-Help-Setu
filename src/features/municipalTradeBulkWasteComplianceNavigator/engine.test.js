import { describe, expect, it } from 'vitest';
import {
  buildComplianceRoutingPlan,
  buildSegregationCsv,
  daysSinceDate,
  evaluateBwgApplicability,
  evaluateSourceFreshness,
  filterOfficialSources,
  getCityById,
  getSourceById,
  summarizeSegregationRecords,
} from './engine.js';

describe('engine — freshness & date handling', () => {
  it('computes days accurately and rejects invalid dates', () => {
    expect(daysSinceDate('2026-12-01', '2026-12-29')).toBe(28);
    expect(daysSinceDate('2026-02-30', '2026-12-29')).toBeNull();
    expect(daysSinceDate('not-a-date', '2026-12-29')).toBeNull();
  });

  it('classifies verified, aging, stale, incomplete, conflicting, and unavailable sources transparently', () => {
    expect(evaluateSourceFreshness(getSourceById('src-cpcb-swmp'), '2026-12-29').status).toBe('verified');
    expect(evaluateSourceFreshness(getSourceById('src-kochi'), '2026-12-29').status).toBe('aging');
    expect(evaluateSourceFreshness(getSourceById('src-kmc-kolkata'), '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness(getSourceById('src-amc'), '2026-12-29').status).toBe('incomplete');
    expect(evaluateSourceFreshness(getSourceById('src-bbmp'), '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness(getSourceById('src-unmapped-ulb'), '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceFreshness(null, '2026-12-29').status).toBe('unavailable');
  });

  it('auto-degrades a declared verified source to aging or stale as time passes', () => {
    const src = { ...getSourceById('src-bmc'), lastVerifiedDate: '2026-01-01', declaredStatus: 'verified' };
    expect(evaluateSourceFreshness(src, '2026-04-20').status).toBe('aging');
    expect(evaluateSourceFreshness(src, '2026-09-01').status).toBe('stale');
    expect(evaluateSourceFreshness(src, '2025-12-01').status).toBe('incomplete');
  });
});

describe('engine — BWG applicability branching & validation', () => {
  it('returns insufficient_input when all fields are blank', () => {
    const res = evaluateBwgApplicability({ cityId: 'mumbai' });
    expect(res.status).toBe('insufficient_input');
    expect(res.isNationalBwg).toBeNull();
  });

  it('flags meets_national_bwg if ANY single threshold is met', () => {
    expect(evaluateBwgApplicability({ wasteKgPerDay: '100' }).status).toBe('meets_national_bwg');
    expect(evaluateBwgApplicability({ floorAreaSqm: '20000' }).status).toBe('meets_national_bwg');
    expect(evaluateBwgApplicability({ waterLitersPerDay: '40000' }).status).toBe('meets_national_bwg');
  });

  it('warns about partial below-threshold inputs and does not clear BWG status early', () => {
    const res = evaluateBwgApplicability({ wasteKgPerDay: '50' });
    expect(res.status).toBe('partial_below_threshold');
    expect(res.isNationalBwg).toBeNull();
    expect(res.missingFields.length).toBe(2);
  });

  it('returns below_national_threshold only when all three metrics are entered and below cut-off', () => {
    const res = evaluateBwgApplicability({
      wasteKgPerDay: '40',
      floorAreaSqm: '5000',
      waterLitersPerDay: '12000',
      cityId: 'bengaluru',
    });
    expect(res.status).toBe('below_national_threshold');
    expect(res.isNationalBwg).toBe(false);
    expect(res.cityCaveat).toContain('unit-count');
  });

  it('rejects negative, non-numeric, and extreme outlier metrics', () => {
    const res = evaluateBwgApplicability({
      wasteKgPerDay: '-5',
      floorAreaSqm: 'abc',
      waterLitersPerDay: '999999999',
    });
    expect(res.status).toBe('invalid');
    expect(res.errors.wasteKgPerDay).toBeTruthy();
    expect(res.errors.floorAreaSqm).toBeTruthy();
    expect(res.errors.waterLitersPerDay).toBeTruthy();
  });
});

describe('engine — routing plan, filtering & CSV export', () => {
  it('routes mapped cities, healthcare cross-stream alerts, and unmapped fallback safely', () => {
    const healthcare = buildComplianceRoutingPlan({
      cityId: 'bengaluru',
      categoryId: 'healthcare',
      wasteKgPerDay: '150',
    });
    expect(healthcare.hasConflictOrGap).toBe(true);
    expect(healthcare.category.crossStreamAlert).toContain('Bio-Medical Waste');

    const unknownCity = buildComplianceRoutingPlan({ cityId: 'non-existent-town' });
    expect(unknownCity.city.id).toBe(getCityById('other_unmapped').id);
    expect(unknownCity.sources.local.freshness.status).toBe('unavailable');
    expect(unknownCity.sources.local.sourceUrl).toBeNull();
  });

  it('filters official sources by query, tier, and freshness status', () => {
    const stale = filterOfficialSources({ status: 'stale', referenceDate: '2026-12-29' });
    expect(stale.some((s) => s.id === 'src-kmc-kolkata')).toBe(true);

    const empty = filterOfficialSources({ query: 'zzzz-no-match-portal' });
    expect(empty).toEqual([]);
  });

  it('summarizes segregation logs and neutralizes formula injection in CSV', () => {
    const records = [
      {
        maskedFacilityRef: '=cmd|"/C calc"!A0',
        cityId: 'pune',
        categoryId: 'housing_society',
        logDate: '2026-12-20',
        streamId: 'wet',
        quantityKg: 120.5,
        collectorRef: '+SUM(A1:A2)',
        inspectionStatus: 'show_cause_notice',
        provenance: 'illustrative_sample',
      },
      {
        maskedFacilityRef: 'SITE-B2',
        cityId: 'pune',
        categoryId: 'housing_society',
        logDate: '2026-12-21',
        streamId: 'dry',
        quantityKg: 30,
        collectorRef: 'MRF-2',
        inspectionStatus: 'compliant_noted',
        provenance: 'user_entered',
      },
    ];
    const summary = summarizeSegregationRecords(records);
    expect(summary.totalKg).toBe(150.5);
    expect(summary.totalsByStream.wet).toBe(120.5);
    expect(summary.openNotices).toBe(1);
    expect(summary.sampleCount).toBe(1);

    const csv = buildSegregationCsv(records);
    expect(csv).toContain('"\'=cmd');
    expect(csv).toContain('"\'+SUM(A1:A2)"');
    expect(csv).toContain('No - local user log only');
  });
});
