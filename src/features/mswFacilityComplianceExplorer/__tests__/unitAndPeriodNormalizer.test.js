import { describe, expect, it } from 'vitest';
import {
  buildComparableTimeSeries,
  convertCapacityUnit,
  evaluatePairComparability,
  isValidIsoCalendarDate,
  normalizeMetricRecord,
  parseReportingPeriod,
} from '../unitAndPeriodNormalizer.js';
import { VALUE_KINDS } from '../constants.js';
import { DATE_EDGE_CASE_FIXTURES } from '../__fixtures__/complianceFixtures.js';

describe('MSW facility unit conversion & reporting period normalization (#5234)', () => {
  it('converts solid waste mass rates accurately using exact month and leap-year day counts', () => {
    // 500,000 kg/day -> 500 TPD
    const kgRes = convertCapacityUnit({ value: 500000, fromUnit: 'kg/day', targetUnit: 'TPD' });
    expect(kgRes.ok).toBe(true);
    expect(kgRes.normalizedValue).toBe(500);

    // Non-leap Feb 2026 (28 days): 12,040 MT/month -> 430 TPD
    const febNonLeap = convertCapacityUnit({
      value: 12040,
      fromUnit: 'MT/month',
      targetUnit: 'TPD',
      reportingPeriod: DATE_EDGE_CASE_FIXTURES.nonLeapFeb,
    });
    expect(febNonLeap.ok).toBe(true);
    expect(febNonLeap.daysUsed).toBe(28);
    expect(febNonLeap.normalizedValue).toBe(430);
    expect(febNonLeap.conversionBasis).toContain('28 days');

    // Leap Feb 2024 (29 days): 12,470 MT/month -> 430 TPD
    const febLeap = convertCapacityUnit({
      value: 12470,
      fromUnit: 'MT/month',
      targetUnit: 'TPD',
      reportingPeriod: DATE_EDGE_CASE_FIXTURES.leapYearFeb,
    });
    expect(febLeap.ok).toBe(true);
    expect(febLeap.daysUsed).toBe(29);
    expect(febLeap.normalizedValue).toBe(430);

    // Annual TPA across FY 2025-26 (365 days): 200,750 TPA -> 550 TPD
    const fyRes = convertCapacityUnit({
      value: 200750,
      fromUnit: 'TPA',
      targetUnit: 'TPD',
      reportingPeriod: 'FY 2025-26',
    });
    expect(fyRes.ok).toBe(true);
    expect(fyRes.daysUsed).toBe(365);
    expect(fyRes.normalizedValue).toBe(550);
  });

  it('normalizes power, liquid flow, and air/aqueous concentrations while rejecting cross-dimension conversions', () => {
    expect(convertCapacityUnit({ value: 23000, fromUnit: 'kW', targetUnit: 'MW' }).normalizedValue).toBe(23);
    expect(convertCapacityUnit({ value: 112, fromUnit: 'm3/day', targetUnit: 'kLD' }).normalizedValue).toBe(112);
    expect(convertCapacityUnit({ value: 50, fromUnit: 'mg/Nm3', targetUnit: 'ug/m3' }).normalizedValue).toBe(50000);
    expect(convertCapacityUnit({ value: 22, fromUnit: 'ppm', targetUnit: 'mg/L' }).normalizedValue).toBe(22);

    const incompatible = convertCapacityUnit({ value: 100, fromUnit: 'TPD', targetUnit: 'mg/L' });
    expect(incompatible.ok).toBe(false);
    expect(incompatible.errorCode).toBe('INCOMPATIBLE_UNIT_DIMENSION');
  });

  it('validates real calendar dates and rejects impossible date edge cases', () => {
    expect(isValidIsoCalendarDate('2024-02-29')).toBe(true);
    expect(isValidIsoCalendarDate('2026-02-29')).toBe(false);
    expect(isValidIsoCalendarDate(DATE_EDGE_CASE_FIXTURES.invalidFeb30)).toBe(false);
    expect(isValidIsoCalendarDate(DATE_EDGE_CASE_FIXTURES.invalidMonth13)).toBe(false);

    const q = parseReportingPeriod('2026-Q3');
    expect(q.valid).toBe(true);
    expect(q.startDate).toBe('2026-07-01');
    expect(q.endDate).toBe('2026-09-30');
    expect(q.daysInPeriod).toBe(92);

    const reversedCustom = parseReportingPeriod({ startDate: '2026-10-10', endDate: '2026-10-01' });
    expect(reversedCustom.valid).toBe(false);
  });

  it('keeps planned vs measured values distinct and never treats missing disclosures as violations', () => {
    const planned = normalizeMetricRecord({
      metric: 'Authorized Capacity',
      valueKind: VALUE_KINDS.PLANNED,
      value: 180,
      unit: 'TPD',
      reportingPeriod: '2026-10',
    });
    const missingMeasured = normalizeMetricRecord({
      metric: 'Measured Throughput',
      valueKind: VALUE_KINDS.MEASURED,
      value: null,
      unit: 'MT/month',
      reportingPeriod: '2026-10',
    });

    expect(planned.valid).toBe(true);
    expect(missingMeasured.valid).toBe(true);
    expect(missingMeasured.record.isMissingDisclosure).toBe(true);
    expect(missingMeasured.record.normalizedValue).toBeNull();
    expect(missingMeasured.record.isViolation).toBe(false);

    const pair = evaluatePairComparability(planned.record, missingMeasured.record);
    expect(pair.comparable).toBe(false);
    expect(pair.caveats.some((c) => c.includes('NOT treated as a violation'))).toBe(true);
  });

  it('flags cadence mismatches, month-length differences, and reporting gaps in time-series', () => {
    const febRaw = normalizeMetricRecord(
      { metric: 'Processed', valueKind: VALUE_KINDS.MEASURED, value: 12040, unit: 'MT/month', reportingPeriod: '2026-02' },
      'MT/month',
    ).record;
    const marRaw = normalizeMetricRecord(
      { metric: 'Processed', valueKind: VALUE_KINDS.MEASURED, value: 13330, unit: 'MT/month', reportingPeriod: '2026-03' },
      'MT/month',
    ).record;
    const monthLenCheck = evaluatePairComparability(febRaw, marRaw);
    expect(monthLenCheck.level).toBe('comparable_with_caveats');
    expect(monthLenCheck.caveats.some((c) => c.includes('28d vs 31d'))).toBe(true);

    const series = buildComparableTimeSeries(
      [
        { metric: 'Capacity', valueKind: VALUE_KINDS.PLANNED, value: 500, unit: 'TPD', reportingPeriod: '2026-02' },
        { metric: 'Processed', valueKind: VALUE_KINDS.MEASURED, value: 12040, unit: 'MT/month', reportingPeriod: '2026-02' },
        { metric: 'Capacity', valueKind: VALUE_KINDS.PLANNED, value: 500, unit: 'TPD', reportingPeriod: '2026-11' },
        { metric: 'Processed', valueKind: VALUE_KINDS.MEASURED, value: 13200, unit: 'MT/month', reportingPeriod: '2026-11' },
        { metric: 'Processed', valueKind: VALUE_KINDS.MEASURED, value: null, unit: 'MT/month', reportingPeriod: '2026-10' },
      ],
      { targetUnit: 'TPD' },
    );

    expect(series.plannedSeries).toHaveLength(2);
    expect(series.measuredSeries).toHaveLength(3);
    expect(series.missingPeriods).toHaveLength(1);
    expect(series.missingPeriods[0].isViolation).toBe(false);
    expect(series.comparabilityWarnings.some((w) => w.includes('Reporting gap'))).toBe(true);

    const novRow = series.periodComparisonRows.find((r) => r.periodId === '2026-11');
    expect(novRow.utilizationPct).toBe(88);
    const octRow = series.periodComparisonRows.find((r) => r.periodId === '2026-10');
    expect(octRow.isMissingMeasured).toBe(true);
    expect(octRow.missingImpliesViolation).toBe(false);
    expect(octRow.utilizationPct).toBeNull();
  });
});
