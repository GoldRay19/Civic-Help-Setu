/**
 * Capacity unit normalization, reporting period parsing, and time-series comparability
 * engine for Issue #5234: Public Municipal Solid Waste Processing Facility Compliance
 * Disclosure Explorer.
 *
 * Core guarantees:
 *  - Capacity units & reporting periods are normalized while retaining raw disclosed value,
 *    unit, conversion basis, and source metadata.
 *  - Planned/authorized capacity and statutory thresholds are NEVER merged with measured values.
 *  - Cross-dimension conversions (e.g. TPD -> MW or TPD -> mg/L) are explicitly rejected.
 *  - Missing disclosures remain `missing_disclosure` (`isViolation: false`) — never treated
 *    as zero throughput or a compliance breach.
 */

import { UNIT_DIMENSIONS, UNIT_SPECS, VALUE_KINDS } from './constants.js';

const MONTH_DAYS_NON_LEAP = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isLeapYear(year) {
  return Number.isInteger(year) && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0);
}

export function getDaysInMonth(year, month1To12) {
  if (!Number.isInteger(year) || !Number.isInteger(month1To12) || month1To12 < 1 || month1To12 > 12) {
    return null;
  }
  if (month1To12 === 2 && isLeapYear(year)) return 29;
  return MONTH_DAYS_NON_LEAP[month1To12 - 1];
}

export function isValidIsoCalendarDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const maxDay = getDaysInMonth(year, month);
  return maxDay !== null && day >= 1 && day <= maxDay;
}

function pad2(num) {
  return String(num).padStart(2, '0');
}

function daysBetweenInclusive(startIso, endIso) {
  if (!isValidIsoCalendarDate(startIso) || !isValidIsoCalendarDate(endIso)) return null;
  const start = Date.parse(`${startIso}T00:00:00Z`);
  const end = Date.parse(`${endIso}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.round((end - start) / 86400000) + 1;
}

/**
 * Normalizes a reporting period identifier or explicit date range into a deterministic descriptor.
 * Supports:
 *  - YYYY-MM (e.g. "2026-02")
 *  - YYYY-Q1 .. YYYY-Q4 (e.g. "2026-Q3")
 *  - FY YYYY-YY or FY YYYY-YYYY (Indian financial year Apr 1 - Mar 31, e.g. "FY 2025-26")
 *  - YYYY (calendar year, e.g. "2025")
 *  - YYYY-MM-DD (single day)
 *  - { startDate, endDate, periodId? }
 */
export function parseReportingPeriod(input) {
  if (!input) {
    return { valid: false, error: 'Reporting period is missing.' };
  }

  if (typeof input === 'object' && !Array.isArray(input)) {
    const startDate = String(input.startDate || '').trim();
    const endDate = String(input.endDate || '').trim();
    if (!isValidIsoCalendarDate(startDate) || !isValidIsoCalendarDate(endDate)) {
      return { valid: false, error: 'Custom reporting period requires valid YYYY-MM-DD startDate and endDate.' };
    }
    const daysInPeriod = daysBetweenInclusive(startDate, endDate);
    if (daysInPeriod === null) {
      return { valid: false, error: 'Reporting period endDate cannot precede startDate.' };
    }
    let cadence = 'custom';
    if (daysInPeriod === 1) cadence = 'daily';
    else if (daysInPeriod >= 28 && daysInPeriod <= 31 && startDate.slice(8) === '01') cadence = 'monthly';
    else if (daysInPeriod >= 89 && daysInPeriod <= 92) cadence = 'quarterly';
    else if (daysInPeriod >= 365 && daysInPeriod <= 366) cadence = 'annual';

    return {
      valid: true,
      periodId: String(input.periodId || `${startDate}..${endDate}`),
      cadence,
      startDate,
      endDate,
      daysInPeriod,
      isPartial: Boolean(input.isPartial) || cadence === 'custom',
      isLeapPeriod: startDate.slice(0, 4) === endDate.slice(0, 4) && isLeapYear(Number(startDate.slice(0, 4))),
    };
  }

  const raw = String(input).trim();

  // YYYY-MM
  let m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(raw);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const days = getDaysInMonth(year, month);
    return {
      valid: true,
      periodId: raw,
      cadence: 'monthly',
      startDate: `${year}-${pad2(month)}-01`,
      endDate: `${year}-${pad2(month)}-${pad2(days)}`,
      daysInPeriod: days,
      isPartial: false,
      isLeapPeriod: month === 2 && isLeapYear(year),
    };
  }

  // YYYY-Qn
  m = /^(\d{4})-Q([1-4])$/i.exec(raw);
  if (m) {
    const year = Number(m[1]);
    const quarter = Number(m[2]);
    const startMonth = (quarter - 1) * 3 + 1;
    const endMonth = startMonth + 2;
    const endDay = getDaysInMonth(year, endMonth);
    const startDate = `${year}-${pad2(startMonth)}-01`;
    const endDate = `${year}-${pad2(endMonth)}-${pad2(endDay)}`;
    return {
      valid: true,
      periodId: `${year}-Q${quarter}`,
      cadence: 'quarterly',
      startDate,
      endDate,
      daysInPeriod: daysBetweenInclusive(startDate, endDate),
      isPartial: false,
      isLeapPeriod: quarter === 1 && isLeapYear(year),
    };
  }

  // FY YYYY-YY or FY YYYY-YYYY
  m = /^FY\s*(\d{4})-(\d{2}|\d{4})$/i.exec(raw);
  if (m) {
    const startYear = Number(m[1]);
    const suffix = m[2];
    const endYear = suffix.length === 2 ? Number(`${String(startYear).slice(0, 2)}${suffix}`) : Number(suffix);
    if (endYear !== startYear + 1) {
      return { valid: false, error: `Invalid financial year span "${raw}". Expected consecutive years.` };
    }
    const startDate = `${startYear}-04-01`;
    const endDate = `${endYear}-03-31`;
    return {
      valid: true,
      periodId: `FY ${startYear}-${String(endYear).slice(-2)}`,
      cadence: 'annual',
      startDate,
      endDate,
      daysInPeriod: daysBetweenInclusive(startDate, endDate),
      isPartial: false,
      isLeapPeriod: isLeapYear(endYear),
    };
  }

  // YYYY
  m = /^(\d{4})$/.exec(raw);
  if (m) {
    const year = Number(m[1]);
    const startDate = `${year}-01-01`;
    const endDate = `${year}-12-31`;
    return {
      valid: true,
      periodId: raw,
      cadence: 'annual',
      startDate,
      endDate,
      daysInPeriod: isLeapYear(year) ? 366 : 365,
      isPartial: false,
      isLeapPeriod: isLeapYear(year),
    };
  }

  // YYYY-MM-DD
  if (isValidIsoCalendarDate(raw)) {
    const year = Number(raw.slice(0, 4));
    return {
      valid: true,
      periodId: raw,
      cadence: 'daily',
      startDate: raw,
      endDate: raw,
      daysInPeriod: 1,
      isPartial: false,
      isLeapPeriod: raw.slice(5) === '02-29' && isLeapYear(year),
    };
  }

  return { valid: false, error: `Unrecognized reporting period format: "${raw}".` };
}

function roundNumeric(num, decimals = 4) {
  const factor = 10 ** decimals;
  return Math.round((num + Number.EPSILON) * factor) / factor;
}

/**
 * Converts a disclosed numeric value from `fromUnit` into `targetUnit` (defaulting to the
 * dimension's canonical unit, e.g. TPD for solid waste rates).
 * Preserves full conversion metadata and handles null/missing values cleanly without guessing.
 */
export function convertCapacityUnit({
  value,
  fromUnit,
  targetUnit = null,
  reportingPeriod = null,
}) {
  const fromSpec = UNIT_SPECS[fromUnit];
  if (!fromSpec) {
    return {
      ok: false,
      errorCode: 'UNSUPPORTED_SOURCE_UNIT',
      error: `Unsupported unit "${fromUnit}".`,
    };
  }

  const resolvedTargetUnit = targetUnit || fromSpec.canonicalUnit;
  const toSpec = UNIT_SPECS[resolvedTargetUnit];
  if (!toSpec) {
    return {
      ok: false,
      errorCode: 'UNSUPPORTED_TARGET_UNIT',
      error: `Unsupported target unit "${resolvedTargetUnit}".`,
    };
  }

  if (fromSpec.dimension !== toSpec.dimension) {
    return {
      ok: false,
      errorCode: 'INCOMPATIBLE_UNIT_DIMENSION',
      error: `Cannot convert ${fromUnit} (${fromSpec.dimension}) to ${resolvedTargetUnit} (${toSpec.dimension}).`,
    };
  }

  const parsedPeriod = reportingPeriod ? parseReportingPeriod(reportingPeriod) : null;
  if (reportingPeriod && !parsedPeriod.valid) {
    return {
      ok: false,
      errorCode: 'INVALID_REPORTING_PERIOD',
      error: parsedPeriod.error,
    };
  }

  // Missing disclosed value must stay null, preserving units and provenance without failing or implying 0.
  if (value === null || value === undefined || value === '') {
    return {
      ok: true,
      rawValue: null,
      rawUnit: fromUnit,
      normalizedValue: null,
      normalizedUnit: resolvedTargetUnit,
      dimension: fromSpec.dimension,
      conversionBasis: 'missing_value_preserved',
      daysUsed: parsedPeriod ? parsedPeriod.daysInPeriod : null,
    };
  }

  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return {
      ok: false,
      errorCode: 'INVALID_NUMERIC_VALUE',
      error: `Disclosed value for ${fromUnit} must be a finite non-negative number.`,
    };
  }

  if (fromUnit === resolvedTargetUnit) {
    return {
      ok: true,
      rawValue: numericValue,
      rawUnit: fromUnit,
      normalizedValue: roundNumeric(numericValue),
      normalizedUnit: resolvedTargetUnit,
      dimension: fromSpec.dimension,
      conversionBasis: 'identity',
      daysUsed: parsedPeriod ? parsedPeriod.daysInPeriod : null,
    };
  }

  let canonicalValue;
  let conversionBasis = 'exact_metric_factor';
  let daysUsed = parsedPeriod ? parsedPeriod.daysInPeriod : null;

  if (fromSpec.periodScaled === false) {
    canonicalValue = numericValue * fromSpec.toCanonicalFactor;
  } else if (fromSpec.periodScaled === 'month') {
    if (parsedPeriod && parsedPeriod.cadence === 'monthly') {
      daysUsed = parsedPeriod.daysInPeriod;
      conversionBasis = `period_exact_days (${daysUsed} days in ${parsedPeriod.periodId})`;
    } else if (parsedPeriod && parsedPeriod.daysInPeriod) {
      daysUsed = parsedPeriod.daysInPeriod;
      conversionBasis = `period_duration_days (${daysUsed} days)`;
    } else {
      daysUsed = 30;
      conversionBasis = 'standard_30_day_month_fallback';
    }
    canonicalValue = numericValue / daysUsed;
  } else if (fromSpec.periodScaled === 'year') {
    if (parsedPeriod && parsedPeriod.cadence === 'annual') {
      daysUsed = parsedPeriod.daysInPeriod;
      conversionBasis = `annual_exact_days (${daysUsed} days in ${parsedPeriod.periodId})`;
    } else {
      daysUsed = 365;
      conversionBasis = 'standard_365_day_year_fallback';
    }
    canonicalValue = numericValue / daysUsed;
  }

  let finalValue;
  if (toSpec.periodScaled === false) {
    finalValue = canonicalValue / toSpec.toCanonicalFactor;
  } else if (toSpec.periodScaled === 'month') {
    const targetDays = parsedPeriod && parsedPeriod.cadence === 'monthly' ? parsedPeriod.daysInPeriod : 30;
    daysUsed = targetDays;
    if (conversionBasis === 'exact_metric_factor' || conversionBasis === 'identity') {
      conversionBasis = parsedPeriod && parsedPeriod.cadence === 'monthly'
        ? `period_exact_days (${targetDays} days in ${parsedPeriod.periodId})`
        : 'standard_30_day_month_fallback';
    }
    finalValue = canonicalValue * targetDays;
  } else if (toSpec.periodScaled === 'year') {
    const targetDays = parsedPeriod && parsedPeriod.cadence === 'annual' ? parsedPeriod.daysInPeriod : 365;
    daysUsed = targetDays;
    if (conversionBasis === 'exact_metric_factor' || conversionBasis === 'identity') {
      conversionBasis = parsedPeriod && parsedPeriod.cadence === 'annual'
        ? `annual_exact_days (${targetDays} days in ${parsedPeriod.periodId})`
        : 'standard_365_day_year_fallback';
    }
    finalValue = canonicalValue * targetDays;
  }

  return {
    ok: true,
    rawValue: numericValue,
    rawUnit: fromUnit,
    normalizedValue: roundNumeric(finalValue),
    normalizedUnit: resolvedTargetUnit,
    dimension: fromSpec.dimension,
    conversionBasis,
    daysUsed,
  };
}

/**
 * Normalizes a capacity or monitoring metric entry while keeping planned vs measured distinct
 * and retaining source metadata.
 */
export function normalizeMetricRecord(entry, targetUnit = null) {
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Metric entry must be an object.'] };
  }
  const errors = [];
  if (!Object.values(VALUE_KINDS).includes(entry.valueKind)) {
    errors.push(`valueKind must explicitly be one of: ${Object.values(VALUE_KINDS).join(', ')} (planned vs measured must stay distinct).`);
  }
  if (typeof entry.metric !== 'string' || !entry.metric.trim()) {
    errors.push('metric label is required.');
  }
  const period = parseReportingPeriod(entry.reportingPeriod || entry.reportingPeriodId);
  if (!period.valid) {
    errors.push(period.error);
  }
  const converted = convertCapacityUnit({
    value: entry.value,
    fromUnit: entry.unit,
    targetUnit,
    reportingPeriod: period.valid ? period : null,
  });
  if (!converted.ok) {
    errors.push(converted.error);
  }
  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const isMissing = converted.normalizedValue === null;

  return {
    valid: true,
    errors: [],
    record: {
      id: entry.id || `${entry.valueKind}-${period.periodId}`,
      metric: entry.metric.trim(),
      valueKind: entry.valueKind,
      isPlanned: entry.valueKind === VALUE_KINDS.PLANNED,
      isMeasured: entry.valueKind === VALUE_KINDS.MEASURED,
      isStatutoryThreshold: entry.valueKind === VALUE_KINDS.STATUTORY_THRESHOLD,
      isMissingDisclosure: isMissing,
      isViolation: false, // Missing disclosures are NEVER treated as violations.
      rawValue: converted.rawValue,
      rawUnit: converted.rawUnit,
      normalizedValue: converted.normalizedValue,
      normalizedUnit: converted.normalizedUnit,
      dimension: converted.dimension,
      conversionBasis: converted.conversionBasis,
      reportingPeriod: period,
      sourceMetadata: entry.sourceMetadata || null,
    },
  };
}

/**
 * Evaluates comparability between two normalized reporting periods and their metric entries.
 */
export function evaluatePairComparability(entryA, entryB) {
  const caveats = [];
  let comparable = true;

  if (!entryA || !entryB) {
    return { comparable: false, level: 'incomplete', caveats: ['One or both records are absent.'] };
  }

  if (entryA.dimension !== entryB.dimension) {
    return {
      comparable: false,
      level: 'incompatible_dimension',
      caveats: [`Incompatible measurement dimensions: ${entryA.dimension} vs ${entryB.dimension}.`],
    };
  }

  if (entryA.valueKind !== entryB.valueKind) {
    caveats.push(
      `Distinct value types (${entryA.valueKind} vs ${entryB.valueKind}): compare strictly as planned vs measured, never merge into one series.`,
    );
    comparable = false;
  }

  if (entryA.reportingPeriod.cadence !== entryB.reportingPeriod.cadence) {
    caveats.push(
      `Cadence mismatch (${entryA.reportingPeriod.cadence} vs ${entryB.reportingPeriod.cadence}): compare only via daily-rate normalization (TPD).`,
    );
    if (entryA.normalizedUnit !== 'TPD' && entryA.dimension === UNIT_DIMENSIONS.SOLID_RATE) {
      comparable = false;
    }
  }

  if (entryA.reportingPeriod.isPartial || entryB.reportingPeriod.isPartial) {
    caveats.push('Contains a partial/custom reporting window; direct period-to-period totals may mislead.');
  }

  if (
    entryA.reportingPeriod.cadence === 'monthly' &&
    entryB.reportingPeriod.cadence === 'monthly' &&
    entryA.reportingPeriod.daysInPeriod !== entryB.reportingPeriod.daysInPeriod &&
    entryA.rawUnit === 'MT/month' &&
    entryB.rawUnit === 'MT/month'
  ) {
    caveats.push(
      `Raw monthly tonnage spans different month lengths (${entryA.reportingPeriod.daysInPeriod}d vs ${entryB.reportingPeriod.daysInPeriod}d); use normalized TPD for fair comparison.`,
    );
  }

  if (entryA.isMissingDisclosure || entryB.isMissingDisclosure) {
    caveats.push('Includes missing disclosure(s); gap is neutral and NOT treated as a violation.');
    comparable = false;
  }

  return {
    comparable,
    level: comparable ? (caveats.length ? 'comparable_with_caveats' : 'directly_comparable') : 'not_directly_comparable',
    caveats,
  };
}

/**
 * Builds a normalized time-series summary across multiple disclosures for one facility/metric,
 * keeping planned capacity, measured intake, and missing periods explicitly separated.
 */
export function buildComparableTimeSeries(rawEntries = [], { targetUnit = 'TPD' } = {}) {
  const normalized = [];
  const rejected = [];

  for (const raw of rawEntries) {
    const res = normalizeMetricRecord(raw, targetUnit);
    if (res.valid) normalized.push(res.record);
    else rejected.push({ raw, errors: res.errors });
  }

  normalized.sort((a, b) => a.reportingPeriod.startDate.localeCompare(b.reportingPeriod.startDate));

  const plannedSeries = normalized.filter((r) => r.valueKind === VALUE_KINDS.PLANNED);
  const measuredSeries = normalized.filter((r) => r.valueKind === VALUE_KINDS.MEASURED);
  const thresholdSeries = normalized.filter((r) => r.valueKind === VALUE_KINDS.STATUTORY_THRESHOLD);

  const missingPeriods = normalized
    .filter((r) => r.isMissingDisclosure)
    .map((r) => ({
      periodId: r.reportingPeriod.periodId,
      valueKind: r.valueKind,
      isViolation: false,
      note: 'Missing disclosure — not treated as a violation or zero value.',
    }));

  const comparabilityWarnings = [];
  const cadences = new Set(measuredSeries.map((r) => r.reportingPeriod.cadence));
  if (cadences.size > 1) {
    comparabilityWarnings.push(
      `Measured series mixes reporting cadences (${Array.from(cadences).join(', ')}); values are normalized to ${targetUnit} per day for comparability.`,
    );
  }
  if (measuredSeries.some((r) => r.reportingPeriod.isPartial)) {
    comparabilityWarnings.push('One or more reporting periods are partial windows; check daysInPeriod before comparing.');
  }
  for (let i = 1; i < measuredSeries.length; i += 1) {
    const prevEnd = Date.parse(`${measuredSeries[i - 1].reportingPeriod.endDate}T00:00:00Z`);
    const nextStart = Date.parse(`${measuredSeries[i].reportingPeriod.startDate}T00:00:00Z`);
    const gapDays = Math.round((nextStart - prevEnd) / 86400000) - 1;
    if (gapDays > 0) {
      comparabilityWarnings.push(
        `Reporting gap of ${gapDays} day(s) between ${measuredSeries[i - 1].reportingPeriod.periodId} and ${measuredSeries[i].reportingPeriod.periodId} (gaps are not treated as violations).`,
      );
    }
  }

  // Pair planned vs measured per reportingPeriod when both exist in matching dimension
  const periodComparisonRows = [];
  const periodsById = new Map();
  for (const item of normalized) {
    const key = item.reportingPeriod.periodId;
    if (!periodsById.has(key)) {
      periodsById.set(key, {
        periodId: key,
        reportingPeriod: item.reportingPeriod,
        planned: null,
        measured: null,
        threshold: null,
      });
    }
    const bucket = periodsById.get(key);
    if (item.valueKind === VALUE_KINDS.PLANNED) bucket.planned = item;
    else if (item.valueKind === VALUE_KINDS.MEASURED) bucket.measured = item;
    else if (item.valueKind === VALUE_KINDS.STATUTORY_THRESHOLD) bucket.threshold = item;
  }

  for (const row of periodsById.values()) {
    let utilizationPct = null;
    let deltaNormalized = null;
    if (
      row.planned &&
      row.measured &&
      !row.planned.isMissingDisclosure &&
      !row.measured.isMissingDisclosure &&
      row.planned.normalizedValue > 0 &&
      row.planned.normalizedUnit === row.measured.normalizedUnit
    ) {
      utilizationPct = roundNumeric((row.measured.normalizedValue / row.planned.normalizedValue) * 100, 2);
      deltaNormalized = roundNumeric(row.measured.normalizedValue - row.planned.normalizedValue, 4);
    }
    periodComparisonRows.push({
      ...row,
      utilizationPct,
      deltaNormalized,
      missingDisclosureCount: [row.planned, row.measured].filter((x) => x && x.isMissingDisclosure).length,
      isMissingMeasured: !row.measured || row.measured.isMissingDisclosure,
      missingImpliesViolation: false,
    });
  }

  periodComparisonRows.sort((a, b) => b.reportingPeriod.startDate.localeCompare(a.reportingPeriod.startDate));

  return {
    targetUnit,
    plannedSeries,
    measuredSeries,
    thresholdSeries,
    periodComparisonRows,
    missingPeriods,
    comparabilityWarnings,
    rejected,
  };
}
