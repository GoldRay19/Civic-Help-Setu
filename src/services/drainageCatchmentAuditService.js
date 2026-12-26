/**
 * @file drainageCatchmentAuditService.js
 * @description Domain logic for Drainage Catchment Maintenance Contract and Desilting
 * Measurement Audit (#6231).
 *
 * Pure ES module compatible with both Vite/browser and Node (no Node-only imports).
 * Reuses existing repo helpers (`sanitizePlainText`, `safeHttpUrl`, `minimizeForExternal`).
 */

import {
  CATCHMENT_RECORDS,
  DATA_ORIGIN_TYPES,
  DEFAULT_REFERENCE_DATE,
  DRAINAGE_SCHEMA_VERSION,
  INITIAL_AUDIT_LOG_SEED,
  INITIAL_BLOCKED_DRAIN_REPORTS,
  MAINTENANCE_PACKAGES,
  MEASUREMENT_BOOK_CHECKLIST,
  MEASUREMENT_UNITS,
  MONSOON_NOTICES,
  MUNICIPAL_JURISDICTIONS,
  OFFICIAL_SOURCES,
  PACKAGE_STATUS,
  SOURCE_STATUS,
  WORKSPACE_STATES,
} from '../data/drainageCatchmentAuditData.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  CATCHMENT_RECORDS,
  DATA_ORIGIN_TYPES,
  DEFAULT_REFERENCE_DATE,
  DRAINAGE_SCHEMA_VERSION,
  INITIAL_AUDIT_LOG_SEED,
  INITIAL_BLOCKED_DRAIN_REPORTS,
  MAINTENANCE_PACKAGES,
  MEASUREMENT_BOOK_CHECKLIST,
  MEASUREMENT_UNITS,
  MONSOON_NOTICES,
  MUNICIPAL_JURISDICTIONS,
  OFFICIAL_SOURCES,
  PACKAGE_STATUS,
  SOURCE_STATUS,
  WORKSPACE_STATES,
};

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFICIAL_DOMAIN_RE = /\.(?:gov|nic)\.in$/i;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;

const PROHIBITED_REPORTER_KEY_RE =
  /^(?:reporter_?name|name|full_?name|phone|mobile|email|e_?mail|aadhaar\w*|aadhar\w*|pan\w*|ifsc\w*|bank_?account\w*|address|home_?address|user_?id|ip_?address|otp|password)$/i;

const PII_VALUE_PATTERNS = [
  { type: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { type: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { type: 'PHONE', regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { type: 'EMAIL', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { type: 'IFSC', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { type: 'LONG_NUMBER', regex: /\b\d{11,18}\b/ },
  { type: 'JWT', regex: /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/ },
];

const BLOCKAGE_TYPES = new Set([
  'silt_buildup',
  'solid_waste',
  'waterlogging',
  'collapsed_cover',
  'other',
]);

const SEVERITY_LEVELS = new Set(['low', 'moderate', 'high']);

/**
 * Pure-JS deterministic FNV-1a + mixing 64-bit hex chain digest for client/server audit chaining.
 * Not used for cryptographic secrets; detects accidental mutation or reordering in audit trails.
 */
function hashString(input) {
  const str = String(input ?? '');
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

/**
 * Strictly parses an ISO calendar date string (YYYY-MM-DD) into UTC epoch milliseconds.
 * Rejects rollover dates such as 2026-02-30.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Inclusive day difference: (laterDate - earlierDate) in whole UTC days.
 */
export function daysBetweenIsoDates(earlierDate, laterDate) {
  const start = parseIsoDate(earlierDate);
  const end = parseIsoDate(laterDate);
  if (start === null || end === null) return null;
  return Math.round((end - start) / 86400000);
}

/**
 * Validates that an official source URL is HTTPS on an official .gov.in or .nic.in domain.
 */
export function validateOfficialSourceUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) {
    return { valid: false, url: '', reason: 'URL must use http(s) without embedded credentials or control characters.' };
  }
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return { valid: false, url: '', reason: 'Malformed URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, url: '', reason: 'Official source URL must use HTTPS.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (SHORTENER_HOST_RE.test(hostname)) {
    return { valid: false, url: '', reason: 'URL shorteners are not accepted as official sources.' };
  }
  if (!OFFICIAL_DOMAIN_RE.test(hostname)) {
    return { valid: false, url: '', reason: 'Official source URL must belong to a .gov.in or .nic.in domain.' };
  }
  return { valid: true, url: parsed.toString(), reason: '' };
}

/**
 * Evaluates source freshness and effective-date status against a reference date.
 */
export function evaluateRecordFreshness(record = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const reviewIntervalDays = Number.isFinite(Number(record.reviewIntervalDays)) && Number(record.reviewIntervalDays) > 0
    ? Number(record.reviewIntervalDays)
    : 30;
  const ageDays = daysBetweenIsoDates(record.lastVerifiedDate, referenceDate);
  const effectiveDiff = daysBetweenIsoDates(record.effectiveDate, referenceDate);
  const isSuperseded = record.sourceStatus === SOURCE_STATUS.SUPERSEDED || Boolean(record.supersededById);
  const isUnavailable = record.availability === 'unavailable' || record.sourceStatus === SOURCE_STATUS.UNAVAILABLE;
  const isConflicting = record.sourceStatus === SOURCE_STATUS.CONFLICTING || Boolean(record.hasConflict);
  const isFutureEffective = effectiveDiff !== null && effectiveDiff < 0;
  const isInvalidDate = parseIsoDate(record.lastVerifiedDate) === null;
  const isStale = !isInvalidDate && ageDays !== null && ageDays > reviewIntervalDays;
  const isDueSoon = !isInvalidDate && ageDays !== null && ageDays >= Math.max(0, reviewIntervalDays - 5) && ageDays <= reviewIntervalDays;

  let status = 'current';
  let label = 'Within review window';
  if (isUnavailable) {
    status = 'unavailable';
    label = 'Source unavailable';
  } else if (isSuperseded) {
    status = 'superseded';
    label = 'Superseded (historical record)';
  } else if (isConflicting) {
    status = 'conflicting';
    label = 'Conflicting information — editorial review';
  } else if (isInvalidDate) {
    status = 'missing_verification_date';
    label = 'Missing or invalid last-verified date';
  } else if (isStale) {
    status = 'stale';
    label = `Stale (${ageDays}d since verification; limit ${reviewIntervalDays}d)`;
  } else if (isFutureEffective) {
    status = 'future_effective';
    label = `Not yet effective (effective ${record.effectiveDate})`;
  } else if (isDueSoon) {
    status = 'due_soon';
    label = `Review due soon (${ageDays}/${reviewIntervalDays}d)`;
  }

  return {
    status,
    label,
    ageDays,
    reviewIntervalDays,
    isStale,
    isUnavailable,
    isSuperseded,
    isConflicting,
    isFutureEffective,
    isInvalidDate,
  };
}

/**
 * Formats a numeric quantity with its canonical measurement unit symbol.
 * Returns "Not published" when missing or non-numeric.
 */
export function formatQuantityWithUnit(value, unitId) {
  if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) {
    return 'Not published';
  }
  const unit = MEASUREMENT_UNITS[unitId];
  const formattedNumber = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(value));
  return unit ? `${formattedNumber} ${unit.symbol}` : `${formattedNumber} (unknown unit)`;
}

/**
 * Validates and normalizes pre- and post-work measurements for a maintenance package.
 * Flags mixed units or negative quantities explicitly instead of silently coercing them.
 */
export function evaluatePackageMeasurements(measurements = {}) {
  const unit = measurements.unit || '';
  const preWorkUnit = measurements.preWorkUnit || unit;
  const postWorkUnit = measurements.postWorkUnit || unit;
  const issues = [];

  if (!MEASUREMENT_UNITS[unit]) {
    issues.push('Measurement unit is missing or unrecognized.');
  }
  if (preWorkUnit && postWorkUnit && preWorkUnit !== postWorkUnit) {
    issues.push(`Unit mismatch: pre-work uses "${preWorkUnit}" while post-work uses "${postWorkUnit}".`);
  }

  const planned = measurements.plannedQuantity === null || measurements.plannedQuantity === undefined || measurements.plannedQuantity === ''
    ? null
    : Number(measurements.plannedQuantity);
  const originalPlanned = measurements.originalPlannedQuantity === null || measurements.originalPlannedQuantity === undefined || measurements.originalPlannedQuantity === ''
    ? planned
    : Number(measurements.originalPlannedQuantity);
  const certified = measurements.certifiedCompletedQuantity === null || measurements.certifiedCompletedQuantity === undefined || measurements.certifiedCompletedQuantity === ''
    ? null
    : Number(measurements.certifiedCompletedQuantity);

  if (planned !== null && (!Number.isFinite(planned) || planned < 0)) {
    issues.push('Planned quantity must be a non-negative number.');
  }
  if (certified !== null && (!Number.isFinite(certified) || certified < 0)) {
    issues.push('Certified completed quantity must be a non-negative number.');
  }

  const hasUnitMismatch = Boolean(preWorkUnit && postWorkUnit && preWorkUnit !== postWorkUnit);
  const isRevised = planned !== null && originalPlanned !== null && Number.isFinite(planned) && Number.isFinite(originalPlanned) && planned !== originalPlanned;
  const revisionDelta = isRevised ? Number((planned - originalPlanned).toFixed(2)) : 0;

  let completionRatio = null;
  if (!hasUnitMismatch && planned !== null && planned > 0 && certified !== null && Number.isFinite(certified)) {
    completionRatio = Number(((certified / planned) * 100).toFixed(1));
  }

  return {
    unit,
    unitLabel: MEASUREMENT_UNITS[unit]?.label || 'Unspecified unit',
    unitSymbol: MEASUREMENT_UNITS[unit]?.symbol || '',
    preWorkUnit,
    postWorkUnit,
    plannedQuantity: Number.isFinite(planned) ? planned : null,
    originalPlannedQuantity: Number.isFinite(originalPlanned) ? originalPlanned : null,
    certifiedCompletedQuantity: Number.isFinite(certified) ? certified : null,
    plannedDisplay: formatQuantityWithUnit(planned, unit),
    originalPlannedDisplay: formatQuantityWithUnit(originalPlanned, unit),
    certifiedDisplay: formatQuantityWithUnit(certified, unit),
    hasUnitMismatch,
    isRevised,
    revisionDelta,
    completionRatio,
    issues,
  };
}

/**
 * Flags missing documentation neutrally for editorial review (never proof of wrongdoing).
 */
export function evaluateDocumentationFlags(pkg = {}, source = null, referenceDate = DEFAULT_REFERENCE_DATE) {
  const flags = [];
  const docs = pkg.documentation || {};

  if (!docs.hasPreWorkSurvey) {
    flags.push({
      code: 'MISSING_PRE_WORK_SURVEY',
      severity: 'review',
      message: 'Pre-work survey not linked — flagged for editorial review, not proof of omission.',
    });
  }
  if (!docs.hasMeasurementBook) {
    flags.push({
      code: 'MISSING_MEASUREMENT_BOOK',
      severity: 'review',
      message: 'Measurement book (MB) reference not yet published or linked — flagged for editorial review.',
    });
  }
  if (!docs.hasDisposalSlips) {
    flags.push({
      code: 'MISSING_DISPOSAL_SLIPS',
      severity: 'review',
      message: 'Disposal / weighbridge slip reference not linked — verify with issuing ward office.',
    });
  }
  if (!docs.hasCompletionCertificate) {
    flags.push({
      code: 'MISSING_COMPLETION_CERTIFICATE',
      severity: 'review',
      message: 'Completion certificate not published or not yet linked — do not infer work status from absence alone.',
    });
  }

  const measurementAudit = evaluatePackageMeasurements(pkg.measurements);
  if (measurementAudit.hasUnitMismatch) {
    flags.push({
      code: 'UNIT_MISMATCH',
      severity: 'conflict',
      message: 'Pre- and post-work measurement units differ — editorial verification required before comparing totals.',
    });
  }

  if (source) {
    const freshness = evaluateRecordFreshness(source, referenceDate);
    if (freshness.isUnavailable) {
      flags.push({
        code: 'SOURCE_UNAVAILABLE',
        severity: 'unavailable',
        message: 'Linked official source annexure is currently unavailable — use the main municipal portal to verify.',
      });
    } else if (freshness.isStale) {
      flags.push({
        code: 'SOURCE_STALE',
        severity: 'stale',
        message: `Linked official source was last verified on ${source.lastVerifiedDate} and requires re-verification.`,
      });
    }
  }

  if (!validateOfficialSourceUrl(pkg.officialSourceUrl).valid) {
    flags.push({
      code: 'INVALID_SOURCE_URL',
      severity: 'conflict',
      message: 'Package official source URL failed HTTPS .gov.in/.nic.in validation — editorial review needed.',
    });
  }

  return {
    needsEditorialReview: flags.length > 0,
    flagCount: flags.length,
    flags,
    disclaimer: 'Editorial review flags indicate missing or outdated public references only, not wrongdoing or contractor fault.',
  };
}

/**
 * Aggregates multiple maintenance packages within a single catchment.
 * Strictly separates totals by measurement unit so cubic metres and linear metres are never mixed.
 */
export function summarizeCatchmentPackages(catchmentId, packages = []) {
  const matching = packages.filter((pkg) => pkg.catchmentId === catchmentId);
  const byUnit = {};
  let revisedPackageCount = 0;
  let extendedPackageCount = 0;
  let certifiedPackageCount = 0;
  let flaggedPackageCount = 0;

  for (const pkg of matching) {
    const m = evaluatePackageMeasurements(pkg.measurements);
    if (m.isRevised) revisedPackageCount += 1;
    if (pkg.scheduledPeriod?.extendedEndDate || pkg.status === PACKAGE_STATUS.EXTENDED) extendedPackageCount += 1;
    if (pkg.status === PACKAGE_STATUS.CERTIFIED) certifiedPackageCount += 1;
    if (evaluateDocumentationFlags(pkg).needsEditorialReview) flaggedPackageCount += 1;

    if (m.hasUnitMismatch || !m.unit) continue;
    if (!byUnit[m.unit]) {
      byUnit[m.unit] = {
        unit: m.unit,
        symbol: m.unitSymbol,
        label: m.unitLabel,
        packageCount: 0,
        plannedTotal: 0,
        certifiedTotal: 0,
        uncertifiedPackageCount: 0,
      };
    }
    byUnit[m.unit].packageCount += 1;
    if (m.plannedQuantity !== null) {
      byUnit[m.unit].plannedTotal = Number((byUnit[m.unit].plannedTotal + m.plannedQuantity).toFixed(2));
    }
    if (m.certifiedCompletedQuantity !== null) {
      byUnit[m.unit].certifiedTotal = Number((byUnit[m.unit].certifiedTotal + m.certifiedCompletedQuantity).toFixed(2));
    } else {
      byUnit[m.unit].uncertifiedPackageCount += 1;
    }
  }

  const unitTotals = Object.values(byUnit);
  return {
    catchmentId,
    packageCount: matching.length,
    isMultiPackage: matching.length > 1,
    hasMixedUnits: unitTotals.length > 1,
    unitTotals,
    revisedPackageCount,
    extendedPackageCount,
    certifiedPackageCount,
    flaggedPackageCount,
  };
}

/**
 * Checks raw text or objects for prohibited personal/reporter-identity data.
 */
export function detectProhibitedReporterPII(input) {
  const findings = [];
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    for (const key of Object.keys(input)) {
      if (PROHIBITED_REPORTER_KEY_RE.test(key)) {
        findings.push(`PROHIBITED_KEY:${key}`);
      }
    }
    for (const value of Object.values(input)) {
      if (typeof value === 'string') {
        for (const pattern of PII_VALUE_PATTERNS) {
          if (pattern.regex.test(value)) {
            findings.push(pattern.type);
          }
        }
      }
    }
  } else if (typeof input === 'string') {
    for (const pattern of PII_VALUE_PATTERNS) {
      if (pattern.regex.test(input)) {
        findings.push(pattern.type);
      }
    }
  }
  return [...new Set(findings)];
}

/**
 * Normalizes a drain segment label for deterministic duplicate grouping.
 */
export function normalizeDrainSegmentKey(segment) {
  return sanitizePlainText(String(segment ?? ''), { max: 160, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Validates and constructs an identity-free blocked-drain report.
 * Rejects submissions containing reporter identity keys or personal identifiers.
 */
export function createAnonymousBlockedDrainReport(rawInput = {}, { existingCount = 0 } = {}) {
  const errors = [];
  const piiFindings = detectProhibitedReporterPII(rawInput);
  if (piiFindings.length > 0) {
    errors.push(
      `Personal or reporter-identifying data is not allowed (${piiFindings.join(', ')}). Remove names, phone numbers, emails, Aadhaar, PAN, or bank details.`
    );
  }

  const jurisdictionId = sanitizePlainText(rawInput.jurisdictionId || '', { max: 32, multiline: false });
  const ward = sanitizePlainText(rawInput.ward || '', { max: 80, multiline: false });
  const catchmentId = sanitizePlainText(rawInput.catchmentId || '', { max: 64, multiline: false });
  const drainId = sanitizePlainText(rawInput.drainId || '', { max: 64, multiline: false });
  const drainSegmentLabel = sanitizePlainText(rawInput.drainSegmentLabel || '', { max: 140, multiline: false });
  const observedDate = sanitizePlainText(rawInput.observedDate || '', { max: 10, multiline: false });
  const blockageType = sanitizePlainText(rawInput.blockageType || 'silt_buildup', { max: 40, multiline: false });
  const severity = sanitizePlainText(rawInput.severity || 'moderate', { max: 20, multiline: false });
  const textLocationDescription = minimizeForExternal(
    sanitizePlainText(rawInput.textLocationDescription || '', { max: 300, multiline: false })
  );
  const observationSummary = minimizeForExternal(
    sanitizePlainText(rawInput.observationSummary || '', { max: 500, multiline: true })
  );

  if (!jurisdictionId) errors.push('Jurisdiction is required.');
  if (!drainSegmentLabel || drainSegmentLabel.length < 3) {
    errors.push('Drain segment name or identifier (at least 3 characters) is required.');
  }
  if (parseIsoDate(observedDate) === null) {
    errors.push('Observed date must be a valid calendar date in YYYY-MM-DD format.');
  }
  if (!BLOCKAGE_TYPES.has(blockageType)) {
    errors.push('Blockage type is unrecognized.');
  }
  if (!SEVERITY_LEVELS.has(severity)) {
    errors.push('Severity must be low, moderate, or high.');
  }
  if (!textLocationDescription || textLocationDescription.length < 5) {
    errors.push('Plain-language location landmark description (at least 5 characters) is required.');
  }
  if (!observationSummary || observationSummary.length < 10) {
    errors.push('Observation summary (at least 10 characters) is required.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, report: null };
  }

  const report = {
    id: `rpt-local-${Date.now()}-${existingCount + 1}`,
    jurisdictionId,
    ward: ward || 'Unspecified ward',
    catchmentId: catchmentId || 'unassigned',
    drainId: drainId || normalizeDrainSegmentKey(drainSegmentLabel),
    drainSegmentLabel,
    observedDate,
    blockageType,
    severity,
    textLocationDescription,
    observationSummary,
    dataOrigin: DATA_ORIGIN_TYPES.COMMUNITY_REPORT,
    createdAt: new Date().toISOString(),
  };

  return { ok: true, errors: [], report };
}

/**
 * Groups duplicate blocked-drain observations by normalized drain segment + observed date.
 * Keeps reporter identity absent by construction.
 */
export function groupBlockedDrainReports(reports = []) {
  const groups = new Map();
  for (const rpt of reports) {
    if (!rpt || typeof rpt !== 'object') continue;
    const segmentKey = normalizeDrainSegmentKey(rpt.drainId || rpt.drainSegmentLabel || 'unknown-segment');
    const dateKey = parseIsoDate(rpt.observedDate) !== null ? rpt.observedDate : 'invalid-date';
    const key = `${segmentKey}::${dateKey}`;

    if (!groups.has(key)) {
      groups.set(key, {
        groupKey: key,
        drainId: rpt.drainId || segmentKey,
        drainSegmentLabel: sanitizePlainText(rpt.drainSegmentLabel || rpt.drainId || 'Unknown drain segment', { max: 140 }),
        jurisdictionId: rpt.jurisdictionId || '',
        ward: rpt.ward || '',
        observedDate: dateKey,
        reportCount: 0,
        isDuplicateGroup: false,
        severityCounts: { low: 0, moderate: 0, high: 0 },
        blockageTypes: [],
        reports: [],
      });
    }

    const entry = groups.get(key);
    entry.reportCount += 1;
    entry.isDuplicateGroup = entry.reportCount > 1;
    if (entry.severityCounts[rpt.severity] !== undefined) {
      entry.severityCounts[rpt.severity] += 1;
    }
    if (rpt.blockageType && !entry.blockageTypes.includes(rpt.blockageType)) {
      entry.blockageTypes.push(rpt.blockageType);
    }
    // Project only non-identifying fields
    entry.reports.push({
      id: rpt.id,
      blockageType: rpt.blockageType,
      severity: rpt.severity,
      textLocationDescription: rpt.textLocationDescription,
      observationSummary: rpt.observationSummary,
      dataOrigin: rpt.dataOrigin || DATA_ORIGIN_TYPES.COMMUNITY_REPORT,
      createdAt: rpt.createdAt,
    });
  }

  return [...groups.values()].sort((a, b) => {
    if (a.observedDate !== b.observedDate) return b.observedDate.localeCompare(a.observedDate);
    if (a.reportCount !== b.reportCount) return b.reportCount - a.reportCount;
    return a.drainSegmentLabel.localeCompare(b.drainSegmentLabel);
  });
}

/**
 * Filters maintenance packages and catchments by jurisdiction, ward, status,
 * editorial-review flag, freshness, and keyword query.
 */
export function filterMaintenancePackages({
  packages = [],
  catchments = [],
  sources = [],
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const catchmentById = new Map(catchments.map((c) => [c.id, c]));
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  const jurisdictionId = (filters.jurisdictionId || '').trim();
  const ward = (filters.ward || '').trim().toLowerCase();
  const catchmentId = (filters.catchmentId || '').trim();
  const status = (filters.status || '').trim();
  const onlyFlagged = Boolean(filters.onlyFlagged);
  const onlyRevised = Boolean(filters.onlyRevised);
  const onlyExtended = Boolean(filters.onlyExtended);
  const query = (filters.query || '').trim().toLowerCase();

  return packages
    .map((pkg) => {
      const catchment = catchmentById.get(pkg.catchmentId) || null;
      const source = sourceById.get(pkg.officialSourceId) || null;
      const measurements = evaluatePackageMeasurements(pkg.measurements);
      const documentationFlags = evaluateDocumentationFlags(pkg, source, referenceDate);
      const freshness = evaluateRecordFreshness(source || pkg, referenceDate);
      const matchReasons = [];

      if (jurisdictionId && pkg.jurisdictionId !== jurisdictionId) return null;
      if (ward && !(pkg.ward || '').toLowerCase().includes(ward)) return null;
      if (catchmentId && pkg.catchmentId !== catchmentId) return null;
      if (status && pkg.status !== status) return null;
      if (onlyFlagged && !documentationFlags.needsEditorialReview) return null;
      if (onlyRevised && !measurements.isRevised) return null;
      if (onlyExtended && !pkg.scheduledPeriod?.extendedEndDate && pkg.status !== PACKAGE_STATUS.EXTENDED) {
        return null;
      }

      if (query) {
        const haystack = [
          pkg.packageCode,
          pkg.title,
          pkg.ward,
          pkg.tender?.tenderNumber,
          pkg.workOrder?.workOrderNumber,
          pkg.contractorName,
          catchment?.name,
          catchment?.code,
          catchment?.textLocationDescription,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return null;
        matchReasons.push(`Matches "${query}"`);
      }

      if (jurisdictionId) matchReasons.push(`Jurisdiction ${jurisdictionId}`);
      if (onlyFlagged) matchReasons.push('Flagged for editorial review');
      if (onlyRevised) matchReasons.push('Contains revised quantity');
      if (onlyExtended) matchReasons.push('Work period extended');

      return {
        ...pkg,
        catchment,
        source,
        measurementsAudit: measurements,
        documentationFlags,
        freshness,
        matchReasons,
      };
    })
    .filter(Boolean);
}

/**
 * Builds an immutable hash-chained audit trail from seed entries.
 */
export function buildAuditChain(entries = []) {
  const chain = [];
  let prevHash = 'GENESIS';
  for (const raw of entries) {
    const record = {
      id: raw.id || `aud-${chain.length + 1}`,
      entityType: sanitizePlainText(raw.entityType || 'record', { max: 40, multiline: false }),
      entityId: sanitizePlainText(raw.entityId || 'unknown', { max: 80, multiline: false }),
      action: sanitizePlainText(raw.action || 'UPDATED', { max: 60, multiline: false }),
      summary: sanitizePlainText(raw.summary || '', { max: 400, multiline: false }),
      previousValue: sanitizePlainText(String(raw.previousValue ?? ''), { max: 200, multiline: false }),
      newValue: sanitizePlainText(String(raw.newValue ?? ''), { max: 200, multiline: false }),
      reason: sanitizePlainText(raw.reason || '', { max: 300, multiline: false }),
      sourceUrl: safeHttpUrl(raw.sourceUrl || ''),
      effectiveDate: raw.effectiveDate || '',
      recordedAt: raw.recordedAt || new Date().toISOString(),
      actorLabel: sanitizePlainText(raw.actorLabel || 'Maintainer', { max: 80, multiline: false }),
      prevHash,
    };
    const payload = JSON.stringify([
      record.id,
      record.entityType,
      record.entityId,
      record.action,
      record.previousValue,
      record.newValue,
      record.reason,
      record.sourceUrl,
      record.effectiveDate,
      record.recordedAt,
      record.prevHash,
    ]);
    const entryHash = hashString(payload);
    chain.push({ ...record, entryHash });
    prevHash = entryHash;
  }
  return chain;
}

/**
 * Appends a new correction or source-update event to an existing hash-chained audit trail.
 */
export function appendAuditEntry(existingChain = [], entry = {}) {
  const verified = verifyAuditChain(existingChain);
  if (!verified.valid) {
    throw new Error(`Cannot append to invalid audit chain: ${verified.reason}`);
  }
  const prevHash = existingChain.length > 0 ? existingChain[existingChain.length - 1].entryHash : 'GENESIS';
  const normalized = {
    id: entry.id || `aud-${existingChain.length + 1}-${Date.now()}`,
    entityType: sanitizePlainText(entry.entityType || 'record', { max: 40, multiline: false }),
    entityId: sanitizePlainText(entry.entityId || 'unknown', { max: 80, multiline: false }),
    action: sanitizePlainText(entry.action || 'UPDATED', { max: 60, multiline: false }),
    summary: sanitizePlainText(entry.summary || '', { max: 400, multiline: false }),
    previousValue: sanitizePlainText(String(entry.previousValue ?? ''), { max: 200, multiline: false }),
    newValue: sanitizePlainText(String(entry.newValue ?? ''), { max: 200, multiline: false }),
    reason: sanitizePlainText(entry.reason || '', { max: 300, multiline: false }),
    sourceUrl: safeHttpUrl(entry.sourceUrl || ''),
    effectiveDate: entry.effectiveDate || '',
    recordedAt: entry.recordedAt || new Date().toISOString(),
    actorLabel: sanitizePlainText(entry.actorLabel || 'Maintainer', { max: 80, multiline: false }),
    prevHash,
  };
  const payload = JSON.stringify([
    normalized.id,
    normalized.entityType,
    normalized.entityId,
    normalized.action,
    normalized.previousValue,
    normalized.newValue,
    normalized.reason,
    normalized.sourceUrl,
    normalized.effectiveDate,
    normalized.recordedAt,
    normalized.prevHash,
  ]);
  return [...existingChain, { ...normalized, entryHash: hashString(payload) }];
}

/**
 * Verifies hash-chain integrity across an audit trail array.
 */
export function verifyAuditChain(chain = []) {
  let expectedPrev = 'GENESIS';
  for (let i = 0; i < chain.length; i += 1) {
    const entry = chain[i];
    if (!entry || entry.prevHash !== expectedPrev) {
      return { valid: false, brokenAtIndex: i, reason: `Previous hash mismatch at index ${i}.` };
    }
    const payload = JSON.stringify([
      entry.id,
      entry.entityType,
      entry.entityId,
      entry.action,
      entry.previousValue,
      entry.newValue,
      entry.reason,
      entry.sourceUrl,
      entry.effectiveDate,
      entry.recordedAt,
      entry.prevHash,
    ]);
    const recomputed = hashString(payload);
    if (entry.entryHash !== recomputed) {
      return { valid: false, brokenAtIndex: i, reason: `Entry hash mismatch at index ${i}.` };
    }
    expectedPrev = entry.entryHash;
  }
  return { valid: true, brokenAtIndex: -1, reason: '' };
}

/**
 * Loads the drainage catchment audit snapshot using an injectable source fetcher.
 * Explicitly distinguishes ready, stale, unavailable, empty, and error states with recovery copy.
 */
export async function loadDrainageWorkspaceData({
  fetcher = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  try {
    const payload = fetcher
      ? await fetcher()
      : {
          schemaVersion: DRAINAGE_SCHEMA_VERSION,
          jurisdictions: MUNICIPAL_JURISDICTIONS,
          sources: OFFICIAL_SOURCES,
          catchments: CATCHMENT_RECORDS,
          packages: MAINTENANCE_PACKAGES,
          notices: MONSOON_NOTICES,
          reports: INITIAL_BLOCKED_DRAIN_REPORTS,
          checklist: MEASUREMENT_BOOK_CHECKLIST,
          auditLog: buildAuditChain(INITIAL_AUDIT_LOG_SEED),
        };

    if (!payload || typeof payload !== 'object') {
      return {
        state: WORKSPACE_STATES.UNAVAILABLE,
        data: null,
        error: 'The drainage record source returned an empty or unsupported payload.',
        recoveryGuidance: 'Retry loading, or switch to the bundled illustrative snapshot to inspect the checklist and report format.',
      };
    }

    const sources = Array.isArray(payload.sources) ? payload.sources : [];
    const catchments = Array.isArray(payload.catchments) ? payload.catchments : [];
    const packages = Array.isArray(payload.packages) ? payload.packages : [];

    if (catchments.length === 0 && packages.length === 0) {
      return {
        state: WORKSPACE_STATES.EMPTY,
        data: {
          schemaVersion: payload.schemaVersion || DRAINAGE_SCHEMA_VERSION,
          jurisdictions: payload.jurisdictions || MUNICIPAL_JURISDICTIONS,
          sources,
          catchments,
          packages,
          notices: Array.isArray(payload.notices) ? payload.notices : [],
          reports: Array.isArray(payload.reports) ? payload.reports : [],
          checklist: Array.isArray(payload.checklist) ? payload.checklist : MEASUREMENT_BOOK_CHECKLIST,
          auditLog: Array.isArray(payload.auditLog) ? payload.auditLog : [],
        },
        error: null,
        recoveryGuidance: 'No catchment or desilting package records are currently published in this snapshot. Check the official municipal portal links directly.',
      };
    }

    const hasUnavailableSource = sources.some(
      (src) => src.availability === 'unavailable' || src.sourceStatus === SOURCE_STATUS.UNAVAILABLE
    );
    const hasStaleSource = sources.some((src) => evaluateRecordFreshness(src, referenceDate).isStale);

    let state = WORKSPACE_STATES.READY;
    if (hasUnavailableSource) {
      state = WORKSPACE_STATES.UNAVAILABLE;
    } else if (hasStaleSource) {
      state = WORKSPACE_STATES.STALE;
    }

    return {
      state,
      data: {
        schemaVersion: payload.schemaVersion || DRAINAGE_SCHEMA_VERSION,
        jurisdictions: Array.isArray(payload.jurisdictions) ? payload.jurisdictions : MUNICIPAL_JURISDICTIONS,
        sources,
        catchments,
        packages,
        notices: Array.isArray(payload.notices) ? payload.notices : [],
        reports: Array.isArray(payload.reports) ? payload.reports : [],
        checklist: Array.isArray(payload.checklist) ? payload.checklist : MEASUREMENT_BOOK_CHECKLIST,
        auditLog: Array.isArray(payload.auditLog) ? payload.auditLog : [],
      },
      error: null,
      recoveryGuidance: hasUnavailableSource
        ? 'One or more linked municipal annexures are unavailable. Use the verified primary .gov.in/.nic.in portals while maintainers refresh the link.'
        : hasStaleSource
          ? 'One or more sources have passed the 30-day verification window. Confirm active dates directly on the official portal.'
          : '',
    };
  } catch (err) {
    return {
      state: WORKSPACE_STATES.ERROR,
      data: null,
      error: sanitizePlainText(err?.message || 'Unable to retrieve drainage catchment records.', { max: 240 }),
      recoveryGuidance: 'Retry source retrieval. If the municipal feed remains unreachable, verify notices directly on the official portal.',
    };
  }
}

/**
 * Generates a plain-language Markdown export of the measurement-book review checklist
 * and selected completion state.
 */
export function exportChecklistMarkdown({
  checklist = MEASUREMENT_BOOK_CHECKLIST,
  checkedIds = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const checkedSet = new Set(checkedIds);
  const completedCount = checklist.filter((item) => checkedSet.has(item.id)).length;
  const lines = [
    '# Drainage Desilting Measurement Book & Completion Checklist',
    '',
    `Reference date: ${referenceDate}`,
    `Progress: ${completedCount} of ${checklist.length} items reviewed`,
    '',
    '> Notice: Missing documentation is flagged for editorial verification only, not as proof of wrongdoing.',
    '',
  ];
  for (const item of checklist) {
    const mark = checkedSet.has(item.id) ? 'x' : ' ';
    lines.push(`- [${mark}] **${item.title}** (${item.category}) — ${item.detail}`);
  }
  return lines.join('\n');
}
