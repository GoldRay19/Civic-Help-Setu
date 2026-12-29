/**
 * @file schema.js
 * @description Constants, enums, strict date/coordinate validators, and schema
 * validation for Issue #6875: Urban Flooding Hotspot Reporting and Drainage
 * Accountability Dashboard.
 */

export const MODULE_ID = 'urban-flooding-hotspot-accountability';
export const ISSUE_NUMBER = 6875;
export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const DRAFT_WATERMARK = 'DRAFT — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY';

export const STORAGE_KEY = 'chs.urban_flooding_hotspot_accountability.v1';
export const MAX_LOCAL_DRAFTS = 40;
export const MAX_CORRECTION_DRAFTS = 25;

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
  'institutional',
]);

export const FRESHNESS_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'conflicting',
  'missing',
  'unavailable',
]);

export const FRESHNESS_LIMITS_DAYS = Object.freeze({
  rainfall_advisory: { verified: 1, aging: 3, stale: 7 },
  work_order_status: { verified: 7, aging: 14, stale: 30 },
  desilting_schedule: { verified: 30, aging: 60, stale: 120 },
  municipal_grievance: { verified: 90, aging: 180, stale: 365 },
  statutory_guideline: { verified: 180, aging: 270, stale: 365 },
});

export const RECORD_SCOPES = Object.freeze([
  'all',
  'illustrative_samples',
  'local_drafts',
]);

export const HOTSPOT_CATEGORIES = Object.freeze([
  'surface_waterlogging',
  'choked_inlet_grate',
  'culvert_outfall_blockage',
  'open_or_damaged_cover',
  'sewage_stormwater_mix',
  'corridor_highway_rail_flooding',
  'debris_or_drain_encroachment',
]);

export const DRAIN_OWNERSHIP_OPTIONS = Object.freeze([
  'municipal_ward',
  'arterial_pwd_highway',
  'rail_metro_utility',
  'mixed_or_unknown',
]);

export const RECURRENCE_PATTERNS = Object.freeze([
  'first_time',
  'repeated_monsoon',
  'chronic_after_light_rain',
  'unresolved_after_work_order',
]);

export const SEVERITY_LEVELS = Object.freeze([
  'localized_nuisance',
  'major_road_blockage',
  'deep_or_electrical_risk',
  'life_safety_hazard',
]);

export const LOCAL_STATUS_KEYS = Object.freeze([
  'draft_local_only',
  'pending_official_submission',
  'filed_externally_awaiting_check',
  'handoff_disputed',
  'closed_externally_unresolved',
  'escalated_rti_or_grievance',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_link_or_date',
  'wrong_jurisdiction_or_owner',
  'missing_official_source',
  'conflicting_rule_or_notice',
  'broken_or_unavailable_portal',
  'privacy_or_safety_concern',
]);

export const INDIA_BOUNDS = Object.freeze({
  minLat: 6.0,
  maxLat: 38.0,
  minLon: 68.0,
  maxLon: 98.0,
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_RE = /^-?\d+(?:\.\d+)?$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function parseIsoUtcDays(value) {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function diffDaysIso(fromDate, toDate) {
  const fromDays = parseIsoUtcDays(fromDate);
  const toDays = parseIsoUtcDays(toDate);
  if (fromDays === null || toDays === null) return null;
  return toDays - fromDays;
}

/**
 * Validates optional approximate coordinates capped at 3 decimal places (~110 m)
 * within India's approximate geographic bounding box to prevent home-level exposure.
 */
export function validateApproximateCoordinates(rawLat, rawLon) {
  const latStr = rawLat === null || rawLat === undefined ? '' : String(rawLat).trim();
  const lonStr = rawLon === null || rawLon === undefined ? '' : String(rawLon).trim();

  if (!latStr && !lonStr) {
    return { valid: true, coords: null, precisionTrimmed: false, error: null };
  }

  if (!latStr || !lonStr) {
    return {
      valid: false,
      coords: null,
      precisionTrimmed: false,
      error: 'Enter both approximate latitude and longitude, or leave both blank.',
    };
  }

  if (!DECIMAL_RE.test(latStr) || !DECIMAL_RE.test(lonStr)) {
    return {
      valid: false,
      coords: null,
      precisionTrimmed: false,
      error: 'Coordinates must be plain decimal numbers (e.g., 19.076 and 72.877).',
    };
  }

  const latDecimals = latStr.includes('.') ? latStr.split('.')[1].length : 0;
  const lonDecimals = lonStr.includes('.') ? lonStr.split('.')[1].length : 0;
  const latNum = Number(latStr);
  const lonNum = Number(lonStr);

  if (
    !Number.isFinite(latNum) ||
    !Number.isFinite(lonNum) ||
    latNum < INDIA_BOUNDS.minLat ||
    latNum > INDIA_BOUNDS.maxLat ||
    lonNum < INDIA_BOUNDS.minLon ||
    lonNum > INDIA_BOUNDS.maxLon
  ) {
    return {
      valid: false,
      coords: null,
      precisionTrimmed: false,
      error: 'Approximate coordinates must fall within India (lat 6–38, lon 68–98).',
    };
  }

  const precisionTrimmed = latDecimals > 3 || lonDecimals > 3;
  const roundedLat = Number(latNum.toFixed(3));
  const roundedLon = Number(lonNum.toFixed(3));

  return {
    valid: true,
    coords: { lat: roundedLat, lon: roundedLon },
    precisionTrimmed,
    error: null,
  };
}

/**
 * Validates a local hotspot draft record and strictly forbids claims that
 * Civic Help Setu submitted or officially verified the report.
 */
export function validateHotspotDraftRecord(record) {
  const errors = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Draft record must be an object.'] };
  }
  if (record.officiallyConfirmed === true) {
    errors.push('Local drafts cannot set officiallyConfirmed=true.');
  }
  if (record.submittedToGovernment === true) {
    errors.push('Civic Help Setu cannot mark a local draft as submittedToGovernment=true.');
  }
  if (record.isPublicView === true) {
    errors.push('User-created hotspot drafts must remain private (isPublicView=false).');
  }
  if (!record.stateCode || typeof record.stateCode !== 'string') {
    errors.push('Select a state or union territory.');
  }
  if (!record.localityLabel || String(record.localityLabel).trim().length < 3) {
    errors.push('Enter a general public landmark or ward label (at least 3 characters, no home address).');
  }
  if (!HOTSPOT_CATEGORIES.includes(record.category)) {
    errors.push('Select a valid flooding/drainage issue category.');
  }
  if (!DRAIN_OWNERSHIP_OPTIONS.includes(record.drainOwnership)) {
    errors.push('Select a drain ownership option.');
  }
  if (!RECURRENCE_PATTERNS.includes(record.recurrence)) {
    errors.push('Select a recurrence pattern.');
  }
  if (!SEVERITY_LEVELS.includes(record.severity)) {
    errors.push('Select a severity/safety level.');
  }
  if (!isValidIsoDate(record.observedDate)) {
    errors.push('Provide a valid observation date (YYYY-MM-DD).');
  }
  if (!LOCAL_STATUS_KEYS.includes(record.localStatus)) {
    errors.push('Select a valid local tracking status.');
  }
  if (record.summaryNote && String(record.summaryNote).trim().length > 600) {
    errors.push('Observation summary must be 600 characters or fewer.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateCorrectionDraftRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Correction draft must be an object.'] };
  }
  if (!CORRECTION_ISSUE_TYPES.includes(record.issueType)) {
    errors.push('Select the type of source issue to report.');
  }
  if (!record.sourceId || String(record.sourceId).trim().length < 3) {
    errors.push('Select or enter the affected source ID.');
  }
  if (!record.description || String(record.description).trim().length < 10) {
    errors.push('Describe the discrepancy in at least 10 characters (without personal data).');
  }
  if (record.description && String(record.description).trim().length > 500) {
    errors.push('Discrepancy note must be 500 characters or fewer.');
  }
  if (record.submittedToServer === true) {
    errors.push('Offline/local correction drafts cannot claim submittedToServer=true.');
  }
  return { valid: errors.length === 0, errors };
}
