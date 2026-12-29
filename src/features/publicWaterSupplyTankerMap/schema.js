/**
 * @file schema.js
 * @description Normalized schema, enums, calendar-date checks, HTTPS government
 * URL validation, and anti-speculation/telemetry guards for the Public Water
 * Supply Interruption Notice & Tanker Deployment Accountability Map (#6444).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const REVIEW_DUE_DAYS = 60;
export const STALE_AFTER_DAYS = 90;
export const PRIVACY_SUPPRESSION_THRESHOLD = 5;

export const RECORD_LAYERS = Object.freeze([
  'official',
  'derived',
  'citizen_report',
]);

export const NOTICE_CATEGORIES = Object.freeze([
  'scheduled_interruption',
  'emergency_notice',
  'tanker_deployment',
  'restoration_advisory',
  'low_pressure_quality',
]);

export const NOTICE_CATEGORY_LABELS = Object.freeze({
  scheduled_interruption: 'Scheduled Interruption',
  emergency_notice: 'Emergency Supply Notice',
  tanker_deployment: 'Tanker Deployment Update',
  restoration_advisory: 'Restoration Advisory',
  low_pressure_quality: 'Low Pressure / Quality Alert',
});

export const NOTICE_LIFECYCLE_STATUSES = Object.freeze([
  'active',
  'superseded',
  'expired',
  'withdrawn',
  'archived',
]);

export const DEPARTMENT_TRACKS = Object.freeze([
  'municipal_water_board',
  'ulb_hydraulic_wing',
  'state_phed_jal_nigam',
  'cantonment_parastatal',
  'rural_gp_jjm',
]);

export const SERVICE_VARIATIONS = Object.freeze([
  'scheduled_cut',
  'emergency_breakdown',
  'tanker_refill_window',
  'restoration_flushing',
  'contamination_alert',
]);

export const SOURCE_HEALTH_STATUSES = Object.freeze([
  'verified',
  'review_due_soon',
  'stale',
  'conflicting',
  'unavailable',
  'missing_date',
  'incomplete',
]);

export const REPORT_TYPES = Object.freeze([
  'no_supply',
  'missed_tanker',
  'late_tanker',
  'pressure_drop',
  'dirty_water_concern',
  'stale_notice_flag',
]);

export const REPORT_TYPE_LABELS = Object.freeze({
  no_supply: 'No Piped Water Supply',
  missed_tanker: 'Scheduled Tanker Did Not Arrive',
  late_tanker: 'Delayed Tanker Arrival Window',
  pressure_drop: 'Persistent Low Pressure',
  dirty_water_concern: 'Discolouration / Odour Concern',
  stale_notice_flag: 'Outdated or Broken Notice Flag',
});

/**
 * Keys explicitly forbidden in any notice, report, map cell, or export to
 * uphold anti-speculation (no fake GPS/ETA) and zero driver/resident PII rules.
 */
export const FORBIDDEN_TELEMETRY_KEYS = Object.freeze([
  'liveGps',
  'liveGpsTracking',
  'liveTankerLocation',
  'liveEtaMinutes',
  'realtimeWaitEstimate',
  'liveStockLitres',
  'vehicleCoordinates',
  'driverPersonalPhone',
  'driverName',
  'exactHouseNo',
  'doorNo',
  'flatNo',
  'residentAddress',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'bankAccount',
  'otp',
  'password',
  'rawReference',
]);

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const ALLOWED_GOV_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

/**
 * Validates a strict YYYY-MM-DD calendar date (rejects 2026-02-30, 2025-02-29).
 */
export function isRealCalendarDate(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Validates an ISO-8601 timestamp with an explicit timezone offset or Z.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = ISO_TIMESTAMP_PATTERN.exec(trimmed);
  if (!match) return false;
  const datePart = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isRealCalendarDate(datePart)) return false;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  if (hour > 23 || minute > 59 || second > 59) return false;
  return !Number.isNaN(Date.parse(trimmed));
}

/**
 * Extracts YYYY-MM-DD from either a date-only string or ISO timestamp.
 */
export function extractDateOnly(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (isRealCalendarDate(trimmed)) return trimmed;
  if (isValidIsoTimestamp(trimmed)) return trimmed.slice(0, 10);
  return null;
}

/**
 * Computes signed day difference (toDate - fromDate) in UTC calendar days.
 * Returns null if either value is not a valid calendar date or ISO timestamp.
 */
export function daysBetweenDates(fromValue, toValue) {
  const fromDate = extractDateOnly(fromValue);
  const toDate = extractDateOnly(toValue);
  if (!fromDate || !toDate) return null;
  const fromMs = Date.parse(`${fromDate}T00:00:00.000Z`);
  const toMs = Date.parse(`${toDate}T00:00:00.000Z`);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Allows clickable links strictly for HTTPS official Indian government domains
 * (.gov.in or .nic.in) with no embedded credentials.
 */
export function isSafeOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_GOV_SUFFIXES.some(
      (suffix) => host.endsWith(suffix) && host.length > suffix.length
    );
  } catch {
    return false;
  }
}

/**
 * Recursively detects forbidden telemetry or PII keys on any object/array.
 */
export function findForbiddenKeys(value, prefix = '') {
  const hits = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, `${prefix}[${index}]`));
    });
    return hits;
  }
  if (!value || typeof value !== 'object') return hits;

  const forbiddenSet = new Set(FORBIDDEN_TELEMETRY_KEYS);
  for (const [key, nested] of Object.entries(value)) {
    const currentPath = prefix ? `${prefix}.${key}` : key;
    if (forbiddenSet.has(key)) {
      hits.push(currentPath);
    }
    hits.push(...findForbiddenKeys(nested, currentPath));
  }
  return hits;
}

/**
 * Validates an official source registry record.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Source id is required.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Source title is required.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Source issuing authority is required.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Source jurisdiction label is required.');
  }
  if (source.sourceUrl !== null && source.sourceUrl !== undefined) {
    if (!isSafeOfficialGovUrl(source.sourceUrl)) {
      errors.push('Source URL must be an HTTPS .gov.in or .nic.in address without credentials.');
    }
  }
  if (
    source.lastVerifiedDate !== null &&
    source.lastVerifiedDate !== undefined &&
    !isRealCalendarDate(source.lastVerifiedDate)
  ) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date or null.');
  }
  if (
    source.publishedAt !== null &&
    source.publishedAt !== undefined &&
    !extractDateOnly(source.publishedAt)
  ) {
    errors.push('publishedAt must be a valid date or ISO timestamp.');
  }
  const forbidden = findForbiddenKeys(source);
  if (forbidden.length > 0) {
    errors.push(`Forbidden telemetry/PII keys present: ${forbidden.join(', ')}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an official ward-level water notice record.
 */
export function validateNoticeRecord(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'] };
  }
  if (notice.layer !== 'official') {
    errors.push('Official notices must declare layer: "official".');
  }
  if (!notice.id || typeof notice.id !== 'string') {
    errors.push('Notice id is required.');
  }
  if (!NOTICE_CATEGORIES.includes(notice.category)) {
    errors.push(`Unsupported notice category: ${String(notice.category)}.`);
  }
  if (!NOTICE_LIFECYCLE_STATUSES.includes(notice.lifecycleStatus)) {
    errors.push(`Unsupported lifecycle status: ${String(notice.lifecycleStatus)}.`);
  }
  if (!notice.stateCode || !notice.district || !notice.wardId) {
    errors.push('Notice must include stateCode, district, and wardId.');
  }
  if (!notice.sourceId) {
    errors.push('Notice must link to a sourceId for provenance traceability.');
  }
  if (!isValidIsoTimestamp(notice.publishedAt)) {
    errors.push('Notice publishedAt must be a valid timezone-aware ISO timestamp.');
  }
  if (!isValidIsoTimestamp(notice.effectiveFrom)) {
    errors.push('Notice effectiveFrom must be a valid timezone-aware ISO timestamp.');
  }
  if (notice.effectiveTo) {
    if (!isValidIsoTimestamp(notice.effectiveTo)) {
      errors.push('Notice effectiveTo must be a valid timezone-aware ISO timestamp.');
    } else if (
      isValidIsoTimestamp(notice.effectiveFrom) &&
      Date.parse(notice.effectiveTo) < Date.parse(notice.effectiveFrom)
    ) {
      errors.push('Notice effectiveTo cannot precede effectiveFrom.');
    }
  }
  if (!isRealCalendarDate(notice.lastVerifiedDate) && notice.lastVerifiedDate !== null) {
    errors.push('Notice lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  const forbidden = findForbiddenKeys(notice);
  if (forbidden.length > 0) {
    errors.push(`Forbidden telemetry/PII keys present: ${forbidden.join(', ')}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen-submitted observation draft before scrubbing/storage.
 */
export function validateCitizenDraft(draft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Observation details are required.' } };
  }
  if (!draft.stateCode || typeof draft.stateCode !== 'string' || !draft.stateCode.trim()) {
    errors.stateCode = 'Select a state or Union Territory (or Other State / UT).';
  }
  if (!draft.district || typeof draft.district !== 'string' || draft.district.trim().length < 2) {
    errors.district = 'Enter or select a district name (at least 2 characters).';
  }
  if (!draft.wardLabel || typeof draft.wardLabel !== 'string' || draft.wardLabel.trim().length < 2) {
    errors.wardLabel = 'Select or enter a ward or locality name (no house or flat number).';
  }
  if (!REPORT_TYPES.includes(draft.reportType)) {
    errors.reportType = 'Choose a valid issue type.';
  }
  if (!isRealCalendarDate(draft.observedDate)) {
    errors.observedDate = 'Provide a real calendar date (YYYY-MM-DD).';
  } else {
    const delta = daysBetweenDates(draft.observedDate, referenceDate);
    if (delta !== null && delta < 0) {
      errors.observedDate = `Observed date cannot be later than ${referenceDate}.`;
    }
  }
  if (
    !draft.summary ||
    typeof draft.summary !== 'string' ||
    draft.summary.trim().length < 12
  ) {
    errors.summary = 'Add a short plain-language observation (at least 12 characters).';
  } else if (draft.summary.trim().length > 600) {
    errors.summary = 'Keep the observation summary under 600 characters.';
  }
  if (draft.complaintRef && typeof draft.complaintRef === 'string') {
    const trimmedRef = draft.complaintRef.trim();
    if (trimmedRef.length > 0 && trimmedRef.length < 4) {
      errors.complaintRef = 'Complaint reference must be at least 4 characters, or leave it blank.';
    } else if (trimmedRef.length > 48) {
      errors.complaintRef = 'Complaint reference must be 48 characters or fewer.';
    }
  }
  const forbidden = findForbiddenKeys(draft);
  if (forbidden.length > 0) {
    errors.form = `Forbidden telemetry or PII fields blocked: ${forbidden.join(', ')}.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
