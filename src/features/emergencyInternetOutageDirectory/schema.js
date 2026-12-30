/**
 * @file schema.js
 * @description Domain constants, freshness thresholds, status enums, and runtime
 * validators for Issue #8132: Emergency Public Internet Service Outage and
 * Citizen Communication Support Directory.
 */

export const FEATURE_ID = 'emergency-internet-outage-directory';
export const ISSUE_NUMBER = 8132;
export const CATALOG_VERSION = '2026-12-30.1';
export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-30T12:00:00Z';
export const STORAGE_KEY = 'chs_emergency_internet_outage_8132_v1';

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const OUTAGE_TYPES = Object.freeze([
  'internet_shutdown_order',
  'broadband_fiber_cut',
  'mobile_tower_power_loss',
  'core_network_congestion',
  'partial_sms_otp_delay',
  'unknown',
]);

export const OUTAGE_TYPE_LABELS = Object.freeze({
  internet_shutdown_order: 'Official temporary suspension order',
  broadband_fiber_cut: 'Broadband / optical fibre cut',
  mobile_tower_power_loss: 'Mobile tower / power failure',
  core_network_congestion: 'Severe network congestion / routing issue',
  partial_sms_otp_delay: 'Partial SMS / OTP delivery disruption',
  unknown: 'Cause not confirmed by authority',
});

/**
 * Freshness windows (in days). Emergency outage notices and Wi-Fi point
 * confirmations expire rapidly; older entries must never be presented as live.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  outage_notice: Object.freeze({ agingAfterDays: 1, staleAfterDays: 2 }),
  alternative_channel: Object.freeze({ agingAfterDays: 3, staleAfterDays: 7 }),
  public_wifi_point: Object.freeze({ agingAfterDays: 3, staleAfterDays: 7 }),
  state_sdma: Object.freeze({ agingAfterDays: 45, staleAfterDays: 90 }),
  official_reference: Object.freeze({ agingAfterDays: 90, staleAfterDays: 180 }),
});

export const NOTICE_FRESHNESS_STATES = Object.freeze({
  CURRENT: 'current',
  AGING: 'aging',
  STALE: 'stale',
  MISSING_TIMESTAMP: 'missing_timestamp',
  UNAVAILABLE: 'unavailable',
  SUPERSEDED: 'superseded',
});

export const CHANNEL_STATUS_STATES = Object.freeze({
  CONFIRMED_CURRENT: 'confirmed_current',
  AGING_RECONFIRM: 'aging_reconfirm',
  STALE_CONFIRMATION: 'stale_confirmation',
  UNCONFIRMED: 'unconfirmed_do_not_assume',
  UNAVAILABLE: 'unavailable',
  OUT_OF_SCOPE: 'out_of_scope',
});

export const WIFI_STATUS_STATES = Object.freeze({
  CONFIRMED_ACTIVE_RECENT: 'confirmed_active_recent',
  AGING_RECONFIRM: 'aging_reconfirm',
  STALE_CONFIRMATION: 'stale_confirmation',
  UNCONFIRMED: 'unconfirmed_do_not_assume',
  UNAVAILABLE: 'unavailable',
  REJECTED_UNVERIFIED: 'rejected_unverified_publisher',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'stale_outage_notice', label: 'Stale or expired outage notice' },
  { id: 'conflicting_operator_update', label: 'Conflicting operator or authority updates' },
  { id: 'unavailable_alternative', label: 'Alternative channel unavailable or changed' },
  { id: 'unverified_or_down_wifi', label: 'Public Wi-Fi point unverified, down, or unofficial' },
  { id: 'broken_official_link', label: 'Broken or redirected official source link' },
  { id: 'wrong_jurisdiction', label: 'Wrong district or jurisdiction boundary' },
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Parse a YYYY-MM-DD or ISO-8601 datetime string into UTC epoch ms, or null.
 * Rejects impossible calendar dates such as 2026-02-30.
 */
export function parseIsoTimestampMs(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const dateMatch = ISO_DATE_RE.exec(trimmed);
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    const ms = Date.UTC(year, month - 1, day, 0, 0, 0);
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return ms;
  }

  if (!ISO_DATETIME_RE.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;

  const y = Number(trimmed.slice(0, 4));
  const m = Number(trimmed.slice(5, 7));
  const d = Number(trimmed.slice(8, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dayCheck = new Date(Date.UTC(y, m - 1, d));
  if (
    dayCheck.getUTCFullYear() !== y ||
    dayCheck.getUTCMonth() !== m - 1 ||
    dayCheck.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

export function isIsoDateOrTimestamp(value) {
  return parseIsoTimestampMs(value) !== null;
}

/**
 * Allowlists only non-sensitive UI selection preferences for optional storage.
 * Credentials, notes, and private communications are never accepted.
 */
export function validatePreferences(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, value: { stateCode: 'ALL', districtId: 'ALL', includeExamples: false } };
  }
  const stateCode =
    typeof input.stateCode === 'string' && /^[A-Z0-9_-]{2,10}$/.test(input.stateCode.trim())
      ? input.stateCode.trim()
      : 'ALL';
  const districtId =
    typeof input.districtId === 'string' && /^[A-Za-z0-9_-]{2,48}$/.test(input.districtId.trim())
      ? input.districtId.trim()
      : 'ALL';
  const includeExamples = Boolean(input.includeExamples);
  return {
    valid: true,
    value: { stateCode, districtId, includeExamples },
  };
}

/**
 * Validates the core directory dataset shape so malformed or missing feeds
 * degrade gracefully into an explicit unavailable/error state.
 */
export function validateDirectoryDataset(dataset) {
  if (!dataset || typeof dataset !== 'object' || Array.isArray(dataset)) {
    return { valid: false, reason: 'Directory payload is missing or not an object.' };
  }
  const requiredArrays = [
    'states',
    'officialSources',
    'outageNotices',
    'alternativeChannels',
    'wifiPoints',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(dataset[key])) {
      return { valid: false, reason: `Directory field "${key}" must be an array.` };
    }
  }
  return { valid: true, reason: '' };
}
