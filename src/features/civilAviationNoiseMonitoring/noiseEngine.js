/**
 * @file noiseEngine.js
 * @description Pure domain logic for the Civil Aviation Noise Monitoring Report and
 * Community Query Navigator (#6226): URL safety, date boundaries, staleness detection,
 * report validation, indexing/filtering, consistent-metric period comparison,
 * notice tracking, jurisdiction applicability, PII scanning, and accessible chart
 * text alternatives.
 */

import {
  CATALOG_REFERENCE_DATE,
  GSR_568E_THRESHOLDS,
  NON_COMPLIANCE_DISCLAIMER,
  STALE_AFTER_DAYS,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/**
 * Validates that a link uses http: or https: only (rejects javascript:, data:, ftp:, malformed URLs).
 */
export function isSafeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Parses a strict YYYY-MM-DD calendar date into UTC milliseconds.
 * Rejects impossible dates such as 2026-02-30.
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return ms;
}

/**
 * Evaluates publication, effective, and last-verified date boundaries.
 */
export function evaluateFreshness(
  { publicationDate, effectiveDate, lastVerifiedDate } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
) {
  const refMs = parseIsoDateUtc(referenceDate);
  const pubMs = parseIsoDateUtc(publicationDate);
  const effMs = parseIsoDateUtc(effectiveDate);
  const verMs = parseIsoDateUtc(lastVerifiedDate);

  if (refMs === null) {
    return { status: 'invalid_reference', daysSinceVerified: null, isStale: false, warnings: ['Invalid reference date.'] };
  }

  const warnings = [];
  if (publicationDate && pubMs === null) warnings.push('Invalid publication date format.');
  if (effectiveDate && effMs === null) warnings.push('Invalid effective date format.');
  if (lastVerifiedDate && verMs === null) warnings.push('Invalid last-verified date format.');

  if (pubMs !== null && effMs !== null && effMs < pubMs) {
    // Allowed for retroactive revisions, but flagged explicitly for reader review.
    warnings.push('Effective date precedes publication date — verify whether this is a retroactive notice.');
  }

  if (effMs !== null && effMs > refMs) {
    return {
      status: 'future_effective',
      daysSinceVerified: verMs !== null ? Math.floor((refMs - verMs) / DAY_MS) : null,
      isStale: false,
      warnings: [...warnings, `Effective date (${effectiveDate}) is in the future relative to ${referenceDate}.`],
    };
  }

  if (verMs === null) {
    return {
      status: 'unverified',
      daysSinceVerified: null,
      isStale: true,
      warnings: [...warnings, 'No valid last-verified timestamp recorded. Re-check the official source directly.'],
    };
  }

  const daysSinceVerified = Math.floor((refMs - verMs) / DAY_MS);

  if (daysSinceVerified < 0) {
    warnings.push('Last-verified date is later than reference date.');
    return { status: 'future_verified', daysSinceVerified, isStale: false, warnings };
  }

  if (daysSinceVerified > staleAfterDays) {
    return {
      status: 'stale',
      daysSinceVerified,
      isStale: true,
      warnings: [
        ...warnings,
        `Last verified ${daysSinceVerified} days ago (threshold: ${staleAfterDays} days). Verify the current report on the official portal.`,
      ],
    };
  }

  return { status: 'current', daysSinceVerified, isStale: false, warnings };
}

/**
 * Maps an annual civil aircraft movement count or band to G.S.R. 568(E) regulatory info.
 * Never claims a violation; always returns informational statutory threshold context.
 */
export function getApplicableNoiseFramework(movementsOrBand) {
  if (typeof movementsOrBand === 'string') {
    const key = movementsOrBand.trim().toLowerCase();
    if (key === 'busy') return { ...GSR_568E_THRESHOLDS.busy, appliesGsr568e: true };
    if (key === 'other') return { ...GSR_568E_THRESHOLDS.other, appliesGsr568e: true };
    if (key === 'exempt') return { ...GSR_568E_THRESHOLDS.exempt, appliesGsr568e: false };
    return {
      id: 'unknown',
      label: 'Movement band unknown — confirm with airport operator / DGCA',
      dayLimitDbA: null,
      nightLimitDbA: null,
      requiresLmaxPublication: false,
      appliesGsr568e: null,
      windowDay: '06:00–22:00',
      windowNight: '22:00–06:00',
      citation: 'MoEFCC G.S.R. 568(E), dated 2018-06-18 (annual aircraft movement count required)',
    };
  }

  if (typeof movementsOrBand !== 'number' || !Number.isFinite(movementsOrBand) || movementsOrBand < 0) {
    return getApplicableNoiseFramework('unknown');
  }

  if (movementsOrBand > 50000) return { ...GSR_568E_THRESHOLDS.busy, appliesGsr568e: true };
  if (movementsOrBand >= 15000) return { ...GSR_568E_THRESHOLDS.other, appliesGsr568e: true };
  return { ...GSR_568E_THRESHOLDS.exempt, appliesGsr568e: false };
}

/**
 * Checks whether a numeric acoustic measurement is plausible (0–160 dB(A)).
 */
function isPlausibleDb(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 160;
}

/**
 * Validates and summarizes data-quality issues in a monitoring report record.
 */
export function validateReportRecord(report, referenceDate = CATALOG_REFERENCE_DATE) {
  const issues = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, issues: ['Report record is missing or invalid.'], freshness: evaluateFreshness({}, referenceDate) };
  }

  if (!report.id) issues.push('Missing report ID.');
  if (!report.airportCode) issues.push('Missing airport code.');
  if (!report.jurisdiction) issues.push('Missing jurisdiction.');
  if (!report.publishingAuthority) issues.push('Missing publishing authority.');
  if (!isSafeHttpUrl(report.officialSourceUrl)) issues.push('Official source URL is missing or uses an unsafe scheme.');
  if (!report.sourcePageRef) issues.push('Missing source report page reference.');

  if (report.periodStart && report.periodEnd) {
    const startMs = parseIsoDateUtc(report.periodStart);
    const endMs = parseIsoDateUtc(report.periodEnd);
    if (startMs === null || endMs === null) {
      issues.push('Monitoring period start/end date is invalid.');
    } else if (endMs < startMs) {
      issues.push('Monitoring period end date precedes start date.');
    }
  }

  if (report.completeness === 'unavailable') {
    issues.push('Source report is marked unavailable — do not infer compliance.');
  } else if (report.completeness === 'partial') {
    issues.push('Report is marked incomplete / partial — check missing windows before comparing.');
  }

  if (report.revisionStatus === 'superseded') {
    issues.push(
      `Superseded revision${report.supersededById ? ` (replaced by ${report.supersededById})` : ''}.`,
    );
  }

  const stations = Array.isArray(report.measuredStations) ? report.measuredStations : [];
  for (const st of stations) {
    if (st.status === 'relocated' || st.status === 'renamed' || st.status === 'decommissioned') {
      issues.push(`Station ${st.stationId} status is "${st.status}" — historical comparison requires caution.`);
    }
    if (st.laeqDay !== null && st.laeqDay !== undefined && !isPlausibleDb(st.laeqDay)) {
      issues.push(`Station ${st.stationId} has implausible LAeq day value.`);
    }
    if (st.laeqNight !== null && st.laeqNight !== undefined && !isPlausibleDb(st.laeqNight)) {
      issues.push(`Station ${st.stationId} has implausible LAeq night value.`);
    }
    if (st.laeqNight === null || st.laeqDay === null) {
      issues.push(`Station ${st.stationId} is missing a day or night LAeq measurement.`);
    }
  }

  const freshness = evaluateFreshness(report, referenceDate);
  if (freshness.isStale && report.completeness !== 'unavailable') {
    issues.push(...freshness.warnings);
  }

  return {
    valid: !issues.some((m) => m.includes('Missing report ID') || m.includes('unsafe scheme') || m.includes('implausible')),
    issues,
    freshness,
  };
}

/**
 * Indexes and filters monitoring reports by airport, period, authority, status, and search query.
 */
export function filterReports(
  reports,
  { airportCode = 'all', period = 'all', authority = 'all', status = 'all', search = '' } = {},
) {
  const list = Array.isArray(reports) ? reports : [];
  const q = String(search || '').trim().toLowerCase();

  return list.filter((report) => {
    if (airportCode !== 'all' && report.airportCode !== airportCode) return false;
    if (period !== 'all' && report.monitoringPeriod !== period) return false;
    if (authority !== 'all' && report.publishingAuthority !== authority) return false;
    if (status !== 'all' && report.revisionStatus !== status && report.completeness !== status) return false;
    if (q) {
      const haystack = [
        report.id,
        report.airportCode,
        report.airportName,
        report.publishingAuthority,
        report.jurisdiction,
        report.monitoringPeriod,
        report.sourcePageRef,
        ...(report.measuredStations || []).map((s) => `${s.stationId} ${s.publishedLocation}`),
        ...(report.communityConcerns || []).map((c) => c.areaLabel),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Returns sorted unique options for filter dropdowns.
 */
export function getReportFilterOptions(reports = []) {
  const airports = new Map();
  const periods = new Set();
  const authorities = new Set();
  const statuses = new Set();

  for (const r of reports) {
    if (r.airportCode) airports.set(r.airportCode, `${r.airportCode} — ${r.airportName}`);
    if (r.monitoringPeriod) periods.add(r.monitoringPeriod);
    if (r.publishingAuthority) authorities.add(r.publishingAuthority);
    if (r.revisionStatus) statuses.add(r.revisionStatus);
    if (r.completeness && r.completeness !== 'complete') statuses.add(r.completeness);
  }

  return {
    airports: [...airports.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
    periods: [...periods].sort(),
    authorities: [...authorities].sort(),
    statuses: [...statuses].sort(),
  };
}

const METRIC_FIELDS = Object.freeze({
  laeqDay: { key: 'laeqDay', label: 'LAeq Day (06:00–22:00)', unit: 'dB(A)' },
  laeqNight: { key: 'laeqNight', label: 'LAeq Night (22:00–06:00)', unit: 'dB(A)' },
  lmaxObserved: { key: 'lmaxObserved', label: 'Observed Lmax (single peak)', unit: 'dB(A)' },
});

/**
 * Compares two monitoring reports strictly using the same metric and unit.
 * Flags station relocations, revised/superseded status, incomplete readings, and missing stations.
 * Never treats missing values as 0, and never claims a single delta proves compliance or breach.
 */
export function compareReportingPeriods(baselineReport, comparisonReport, metricKey = 'laeqDay') {
  const metricMeta = METRIC_FIELDS[metricKey];
  if (!metricMeta) {
    return { ok: false, error: `Unsupported metric "${metricKey}". Choose laeqDay, laeqNight, or lmaxObserved.`, rows: [], warnings: [] };
  }
  if (!baselineReport || !comparisonReport) {
    return { ok: false, error: 'Select two valid monitoring reports to compare.', rows: [], warnings: [] };
  }
  if (baselineReport.metricsUnit !== comparisonReport.metricsUnit) {
    return {
      ok: false,
      error: `Unit mismatch (${baselineReport.metricsUnit} vs ${comparisonReport.metricsUnit}). Cannot compare incompatible units.`,
      rows: [],
      warnings: [],
    };
  }

  const warnings = [];
  if (baselineReport.airportCode !== comparisonReport.airportCode) {
    warnings.push('Comparing two different airports — operational contexts and Airport Noise Zones differ.');
  }
  if (baselineReport.revisionStatus === 'superseded' || comparisonReport.revisionStatus === 'superseded') {
    warnings.push('At least one selected report is SUPERSEDED by a newer revision. Confirm you intend to review historical figures.');
  }
  if (baselineReport.completeness !== 'complete' || comparisonReport.completeness !== 'complete') {
    warnings.push('At least one selected report is incomplete or unavailable. Missing values are left blank (never treated as 0).');
  }
  if (metricKey === 'lmaxObserved') {
    warnings.push('Lmax reflects single brief peaks and cannot be compared against period-averaged LAeq limits.');
  }

  const baseMap = new Map((baselineReport.measuredStations || []).map((s) => [s.stationId, s]));
  const compMap = new Map((comparisonReport.measuredStations || []).map((s) => [s.stationId, s]));
  const allIds = [...new Set([...baseMap.keys(), ...compMap.keys()])].sort();

  const rows = allIds.map((stationId) => {
    const a = baseMap.get(stationId) || null;
    const b = compMap.get(stationId) || null;
    const baseVal = a && isPlausibleDb(a[metricKey]) ? a[metricKey] : null;
    const compVal = b && isPlausibleDb(b[metricKey]) ? b[metricKey] : null;
    const locationChanged = Boolean(a && b && a.publishedLocation !== b.publishedLocation);
    const stationStatusChanged = Boolean(a && b && (b.status === 'relocated' || a.status === 'relocated' || a.status !== b.status));

    if (locationChanged || stationStatusChanged) {
      warnings.push(`Station ${stationId} changed location or operational status between periods — interpret delta cautiously.`);
    }

    const delta = baseVal !== null && compVal !== null ? Number((compVal - baseVal).toFixed(1)) : null;

    return {
      stationId,
      baselineLocation: a ? a.publishedLocation : 'Not present in baseline',
      comparisonLocation: b ? b.publishedLocation : 'Not present in comparison',
      baselineValue: baseVal,
      comparisonValue: compVal,
      delta,
      unit: metricMeta.unit,
      locationChanged,
      stationStatusChanged,
      baselinePageRef: a?.sourcePageRef || baselineReport.sourcePageRef,
      comparisonPageRef: b?.sourcePageRef || comparisonReport.sourcePageRef,
    };
  });

  const textAlternative =
    rows.length === 0
      ? `No overlapping or available station rows for ${metricMeta.label} between ${baselineReport.id} and ${comparisonReport.id}.`
      : `Comparison of ${metricMeta.label} (${metricMeta.unit}) between ${baselineReport.id} and ${comparisonReport.id}: ` +
        rows
          .map((r) => {
            const aTxt = r.baselineValue === null ? 'unavailable' : `${r.baselineValue} ${r.unit}`;
            const bTxt = r.comparisonValue === null ? 'unavailable' : `${r.comparisonValue} ${r.unit}`;
            const dTxt = r.delta === null ? 'delta N/A' : `change ${r.delta > 0 ? '+' : ''}${r.delta} ${r.unit}`;
            const changeFlag = r.locationChanged ? ' [location changed]' : '';
            return `${r.stationId}: ${aTxt} vs ${bTxt} (${dTxt})${changeFlag}`;
          })
          .join('; ') +
        `. ${NON_COMPLIANCE_DISCLAIMER}`;

  return {
    ok: true,
    metric: metricMeta,
    baselineId: baselineReport.id,
    comparisonId: comparisonReport.id,
    rows,
    warnings: [...new Set(warnings)],
    textAlternative,
  };
}

/**
 * Generates accessible chart series and text alternative for measured station readings in a report.
 */
export function buildReportChartSummary(report) {
  const stations = Array.isArray(report?.measuredStations) ? report.measuredStations : [];
  if (stations.length === 0) {
    return {
      bars: [],
      maxValue: 100,
      textAlternative: `No measured station data available for ${report?.id || 'selected report'}.`,
    };
  }

  const values = stations.flatMap((s) => [s.laeqDay, s.laeqNight]).filter(isPlausibleDb);
  const maxValue = Math.max(85, ...values.map((v) => Math.ceil(v / 5) * 5));

  const bars = stations.map((s) => ({
    stationId: s.stationId,
    publishedLocation: s.publishedLocation,
    status: s.status,
    laeqDay: isPlausibleDb(s.laeqDay) ? s.laeqDay : null,
    laeqNight: isPlausibleDb(s.laeqNight) ? s.laeqNight : null,
    sourcePageRef: s.sourcePageRef || report.sourcePageRef,
  }));

  const textAlternative =
    `Measured ambient readings (${report.metricsUnit || 'dB(A)'}) for ${report.id} (${report.periodLabel}), ` +
    `source: ${report.sourcePageRef}. ` +
    bars
      .map(
        (b) =>
          `${b.stationId} (${b.publishedLocation}): LAeq Day ${b.laeqDay !== null ? `${b.laeqDay} dB(A)` : 'missing'}, ` +
          `LAeq Night ${b.laeqNight !== null ? `${b.laeqNight} dB(A)` : 'missing'}`,
      )
      .join('; ') +
    `. Note: Values are separate from modeled contours and do not by themselves prove regulatory non-compliance.`;

  return { bars, maxValue, textAlternative };
}

/**
 * Returns chronological notice changes for an airport (or all airports).
 */
export function getNoticeChangesForAirport(notices = [], airportCode = 'all') {
  return [...notices]
    .filter((n) => airportCode === 'all' || n.airportCode === airportCode)
    .sort((a, b) => String(b.effectiveDate || '').localeCompare(String(a.effectiveDate || '')));
}

/**
 * Scans user-entered text for personal/confidential details that should be kept out of
 * public-facing query summaries by default.
 */
const PII_PATTERNS = Object.freeze([
  { id: 'email', label: 'Email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { id: 'phone', label: 'Phone number', regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { id: 'aadhaar', label: '12-digit ID / Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'house', label: 'Possible house/flat number', regex: /\b(?:flat|house|h\.?\s*no\.?|apt|apartment)\s*[:#-]?\s*[A-Za-z0-9/-]+/gi },
]);

export function scanSensitiveInput(text = '') {
  const input = String(text || '');
  const findings = [];
  let redacted = input;

  for (const rule of PII_PATTERNS) {
    const matches = input.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ id: rule.id, label: rule.label, count: matches.length });
      redacted = redacted.replace(rule.regex, `[REDACTED ${rule.id.toUpperCase()}]`);
    }
  }

  return { hasSensitiveData: findings.length > 0, findings, redacted };
}

/**
 * Builds a privacy-safe, neutral, non-accusatory community query preparation packet.
 */
export function buildCommunityQuerySummary({
  airport,
  report,
  observationDate = '',
  timeWindow = '',
  approximateArea = '',
  notes = '',
  checkedItems = [],
} = {}) {
  const areaScan = scanSensitiveInput(approximateArea);
  const notesScan = scanSensitiveInput(notes);

  const lines = [
    'Community Aviation Noise Verification Query (Prepared Draft)',
    '============================================================',
    'NOTICE: Citizen-prepared draft only. Not an official complaint receipt or finding of non-compliance.',
    '',
    `Airport: ${airport ? `${airport.code} — ${airport.name}` : 'Not specified'}`,
    `Operating Authority: ${airport?.operator || report?.publishingAuthority || 'Verify via official portal'}`,
    `Referenced Report: ${report ? `${report.id} (${report.periodLabel})` : 'None selected'}`,
    `Source Page Ref: ${report?.sourcePageRef || 'Add official report page reference'}`,
    `Official Source URL: ${report?.officialSourceUrl || airport?.officialPortalUrl || 'Verify directly'}`,
    `Observation Date: ${observationDate || 'Not specified'}`,
    `Observation Time Window (IST): ${timeWindow || 'Not specified'}`,
    `Approximate Locality (redacted): ${areaScan.redacted || 'Not specified'}`,
    '',
    'Factual Observations / Request for Clarification (redacted):',
    notesScan.redacted || 'Requesting confirmation of monitoring station status, applicable flight path context, and current published report.',
    '',
    `Checklist Items Completed: ${checkedItems.length}`,
    ...checkedItems.map((label) => `- [x] ${label}`),
    '',
    `Caveat: ${NON_COMPLIANCE_DISCLAIMER}`,
  ];

  return {
    text: lines.join('\n'),
    hasRedactions: areaScan.hasSensitiveData || notesScan.hasSensitiveData,
    findings: [...areaScan.findings, ...notesScan.findings],
  };
}
