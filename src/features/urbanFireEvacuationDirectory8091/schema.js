/**
 * @file schema.js
 * @description Constants, validation contracts, freshness thresholds, and date helpers
 * for Issue #8091: Urban Fire Incident Public Evacuation Information and Authority Directory.
 */

export const ROUTE_SLUG = 'urban-fire-evacuation-directory-8091';
export const ROUTE_PATH = `/learn/${ROUTE_SLUG}`;
export const STORAGE_KEY = 'chs_urban_fire_evac_8091_v1';
export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026-12-30';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const VIEW_STATES = Object.freeze([
  'ready',
  'loading',
  'empty',
  'stale',
  'error',
  'unavailable',
]);

export const GUIDANCE_SCOPES = Object.freeze([
  'emergency_instruction',
  'official_advisory',
  'general_preparedness',
  'relief_support',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'stale',
  'expired',
  'unavailable',
  'unverified',
]);

export const FRESHNESS_STATUSES = Object.freeze([
  'fresh',
  'aging',
  'stale',
  'expired',
  'unverified',
]);

/**
 * Thresholds in calendar days relative to referenceDate.
 * Incident advisories age much faster than static preparedness guidance.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  incident_advisory: Object.freeze({ agingDays: 1, staleDays: 2, expiredDays: 7 }),
  emergency_contact: Object.freeze({ agingDays: 30, staleDays: 90, expiredDays: 180 }),
  authority_portal: Object.freeze({ agingDays: 45, staleDays: 90, expiredDays: 180 }),
  hospital_directory: Object.freeze({ agingDays: 45, staleDays: 90, expiredDays: 180 }),
  relief_portal: Object.freeze({ agingDays: 30, staleDays: 60, expiredDays: 120 }),
  evacuation_guidance: Object.freeze({ agingDays: 90, staleDays: 180, expiredDays: 365 }),
});

export const TAB_IDS = Object.freeze([
  'emergency',
  'directory',
  'hospitals_relief',
  'preparedness',
  'offline_card',
  'sources',
]);

export const SAFETY_BLOCK_CATEGORIES = Object.freeze({
  OPERATIONAL_RESPONDER_INFO: 'operational_responder_info',
  FIREFIGHTING_TACTIC: 'firefighting_tactic',
  BUILDING_ENTRY_ENCOURAGEMENT: 'building_entry_encouragement',
  UNVERIFIED_INCIDENT_DETAIL: 'unverified_incident_detail',
  UNALLOWED_SOURCE_URL: 'unallowed_source_url',
  MISSING_PROVENANCE: 'missing_provenance',
  PERSONAL_DATA: 'personal_data',
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a strict YYYY-MM-DD calendar date into a UTC Date, or returns null.
 * Rejects rollover dates such as 2026-02-30.
 *
 * @param {unknown} value
 * @returns {Date|null}
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== trimmed) {
    return null;
  }
  return date;
}

/**
 * Parses either a strict ISO date (YYYY-MM-DD) or an ISO 8601 timestamp with date prefix.
 *
 * @param {unknown} value
 * @returns {Date|null}
 */
export function parseTimestampDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const exact = parseIsoDate(trimmed);
  if (exact) return exact;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return null;
  }
  const datePrefix = trimmed.slice(0, 10);
  if (!parseIsoDate(datePrefix)) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isValidIsoDate(value) {
  return parseIsoDate(value) !== null;
}

/**
 * Returns today's UTC date formatted as YYYY-MM-DD.
 *
 * @returns {string}
 */
export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Computes whole UTC calendar days from `fromDateStr` to `toDateStr`.
 * Returns null if either date is invalid.
 *
 * @param {string} fromDateStr
 * @param {string} toDateStr
 * @returns {number|null}
 */
export function diffCalendarDays(fromDateStr, toDateStr) {
  const from = parseTimestampDate(fromDateStr);
  const to = parseTimestampDate(toDateStr);
  if (!from || !to) return null;
  const fromUtc = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const toUtc = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.floor((toUtc - fromUtc) / 86400000);
}

/**
 * Validates directory filter selection input.
 *
 * @param {object} selection
 * @param {Set<string>} validStateCodes
 * @returns {{ valid: boolean, errors: string[], stateCode: string, districtId: string }}
 */
export function validateDirectorySelection(selection, validStateCodes) {
  const errors = [];
  const rawState = typeof selection?.stateCode === 'string' ? selection.stateCode.trim().toUpperCase() : '';
  const stateCode = rawState || 'ALL';
  const districtId = typeof selection?.districtId === 'string' ? selection.districtId.trim() : '';

  if (stateCode !== 'ALL' && validStateCodes && !validStateCodes.has(stateCode)) {
    errors.push(`Unrecognized state/UT code "${stateCode}". Falling back to national guidance.`);
  }
  if (districtId && districtId.length > 80) {
    errors.push('District identifier is too long and was ignored.');
  }

  return {
    valid: errors.length === 0,
    errors,
    stateCode: errors.length === 0 || stateCode === 'ALL' ? stateCode : 'OTHER',
    districtId: districtId.slice(0, 80),
  };
}
