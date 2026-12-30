/**
 * @file schema.js
 * @description Domain constants, enums, safe official URL checks, source
 * freshness evaluation, and forbidden sensitive-key validation for the Public
 * Tap Water Interruption Notice and Complaint Assistant (#7864).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const FRESHNESS_VERIFIED_MAX_DAYS = 60;
export const FRESHNESS_REVIEW_DUE_MAX_DAYS = 90;

export const AREA_TYPES = Object.freeze([
  'urban_metro',
  'municipal_ulb',
  'rural_gp',
  'cantonment_parastatal',
  'unsure',
]);

export const INTERRUPTION_TYPES = Object.freeze([
  'intermittent_supply',
  'complete_outage',
  'low_pressure',
  'quality_or_odour',
  'post_repair_not_restored',
]);

export const HOUSEHOLD_IMPACT_BANDS = Object.freeze([
  'single_household',
  'building_or_lane',
  'multiple_lanes_or_ward',
  'unknown',
]);

export const NOTICE_CHECK_STATUSES = Object.freeze([
  'notice_found',
  'no_notice_found',
  'notice_expired_or_conflicting',
  'not_checked_yet',
]);

export const FRESHNESS_STATUSES = Object.freeze([
  'verified',
  'review_due_soon',
  'stale',
  'missing_date',
  'unavailable',
  'invalid_url',
  'jurisdiction_unverified',
]);

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'aadhaar',
  'aadhar',
  'pan',
  'panNumber',
  'phone',
  'mobile',
  'mobileNumber',
  'email',
  'otp',
  'password',
  'pin',
  'bankAccount',
  'accountNumber',
  'upiId',
  'ifsc',
  'consumerId',
  'meterNumber',
  'houseNumber',
  'flatNumber',
  'doorNumber',
  'exactAddress',
  'idDocument',
  'photoExif',
  'liveGps',
  'latitude',
  'longitude',
]);

const FORBIDDEN_KEY_SET = new Set(
  FORBIDDEN_SENSITIVE_KEYS.map((key) => key.toLowerCase())
);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a valid YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return false;
  }
  const clean = value.trim();
  const [year, month, day] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses a YYYY-MM-DD string into UTC epoch milliseconds, or null if invalid.
 */
export function parseIsoDateUtcMs(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.trim().split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Computes whole day difference (referenceDate - targetDate).
 * Returns null if either date is missing or invalid.
 */
export function daysBetweenIsoDates(targetDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  const targetMs = parseIsoDateUtcMs(targetDate);
  const refMs = parseIsoDateUtcMs(referenceDate);
  if (targetMs === null || refMs === null) return null;
  return Math.floor((refMs - targetMs) / 86400000);
}

/**
 * Allows only HTTPS URLs hosted on official Indian government domains
 * (*.gov.in, *.nic.in, gov.in, nic.in) with no embedded credentials.
 */
export function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'gov.in' ||
      host.endsWith('.gov.in') ||
      host === 'nic.in' ||
      host.endsWith('.nic.in')
    );
  } catch {
    return false;
  }
}

/**
 * Evaluates a source record strictly against referenceDate without inventing
 * missing details or keeping broken/unsafe URLs clickable.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      badge: 'Unavailable',
      isClickable: false,
      safeUrl: null,
      ageDays: null,
      explanation: 'Source record is missing or could not be read. Verify directly with your local body.',
    };
  }

  const urlValid = isOfficialGovUrl(source.url);

  if (source.availability === 'unavailable') {
    return {
      status: 'unavailable',
      badge: 'Source Unavailable',
      isClickable: false,
      safeUrl: null,
      ageDays: daysBetweenIsoDates(source.lastVerifiedDate, referenceDate),
      explanation:
        source.statusNote ||
        'This official channel is marked unavailable right now. Link disabled to avoid dead-end routing; use the national fallback or local office.',
    };
  }

  if (!urlValid) {
    return {
      status: 'invalid_url',
      badge: 'Link Disabled',
      isClickable: false,
      safeUrl: null,
      ageDays: daysBetweenIsoDates(source.lastVerifiedDate, referenceDate),
      explanation:
        'Source URL did not pass HTTPS .gov.in / .nic.in validation. Do not assume unofficial links are authoritative.',
    };
  }

  if (source.jurisdictionSpecific === true && source.jurisdictionVerified === false) {
    return {
      status: 'jurisdiction_unverified',
      badge: 'Local Body Confirmation Needed',
      isClickable: true,
      safeUrl: source.url.trim(),
      ageDays: daysBetweenIsoDates(source.lastVerifiedDate, referenceDate),
      explanation:
        source.statusNote ||
        'Exact ward- or town-level details vary by local body and are not pre-verified here. Confirm on the official portal.',
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing_date',
      badge: 'Missing Verification Date',
      isClickable: true,
      safeUrl: source.url.trim(),
      ageDays: null,
      explanation:
        source.statusNote ||
        'No valid last-verified date is recorded. Treat this link as needing fresh manual confirmation.',
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);

  if (ageDays === null || ageDays < 0) {
    return {
      status: 'review_due_soon',
      badge: 'Date Needs Re-check',
      isClickable: true,
      safeUrl: source.url.trim(),
      ageDays,
      explanation:
        'The recorded verification date is ahead of the current reference date. Confirm directly on the official portal.',
    };
  }

  if (ageDays > FRESHNESS_REVIEW_DUE_MAX_DAYS) {
    return {
      status: 'stale',
      badge: `Outdated (${ageDays}d ago)`,
      isClickable: true,
      safeUrl: source.url.trim(),
      ageDays,
      explanation:
        source.statusNote ||
        `Last verified ${ageDays} days ago (over ${FRESHNESS_REVIEW_DUE_MAX_DAYS} days). Rules, helplines, or portal paths may have changed.`,
    };
  }

  if (ageDays > FRESHNESS_VERIFIED_MAX_DAYS) {
    return {
      status: 'review_due_soon',
      badge: `Review Due (${ageDays}d ago)`,
      isClickable: true,
      safeUrl: source.url.trim(),
      ageDays,
      explanation: `Last verified ${ageDays} days ago. Double-check current notice boards and helpline numbers before submitting.`,
    };
  }

  return {
    status: 'verified',
    badge: `Verified (${ageDays === 0 ? 'today' : `${ageDays}d ago`})`,
    isClickable: true,
    safeUrl: source.url.trim(),
    ageDays,
    explanation: `HTTPS government domain checked on ${source.lastVerifiedDate}. Always confirm local ward circulars for today's supply timings.`,
  };
}

/**
 * Recursively finds any forbidden sensitive keys in an object or array payload.
 */
export function findForbiddenSensitiveKeys(value, prefix = '') {
  const found = [];
  if (!value || typeof value !== 'object') return found;
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      found.push(...findForbiddenSensitiveKeys(item, `${prefix}[${index}]`));
    });
    return found;
  }
  Object.keys(value).forEach((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      found.push(path);
    }
    found.push(...findForbiddenSensitiveKeys(value[key], path));
  });
  return found;
}

/**
 * Validates that a draft supply interruption log entry uses allowed enums and
 * contains no forbidden sensitive keys.
 */
export function validateLogEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Log entry must be an object.'] };
  }

  const forbidden = findForbiddenSensitiveKeys(entry);
  if (forbidden.length > 0) {
    errors.push(`Forbidden sensitive fields present: ${forbidden.join(', ')}.`);
  }

  if (!INTERRUPTION_TYPES.includes(entry.interruptionType)) {
    errors.push('Select a valid interruption type.');
  }

  if (!isValidIsoDate(entry.date)) {
    errors.push('Enter a valid supply interruption date (YYYY-MM-DD).');
  }

  if (entry.startTime && entry.endTime && entry.endTime < entry.startTime) {
    errors.push('End time cannot be earlier than start time on the same date.');
  }

  return { valid: errors.length === 0, errors };
}
