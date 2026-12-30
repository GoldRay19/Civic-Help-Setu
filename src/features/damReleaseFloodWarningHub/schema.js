/**
 * Schema constants, freshness thresholds, and validation helpers for the
 * Dam Release & Downstream Flood Warning Public Information Hub (#8096).
 */

export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026-12-30.1';
export const STORAGE_KEY = 'chs_dam_release_flood_hub_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const NOTICE_TYPES = Object.freeze([
  'dam_release_notice',
  'downstream_flood_advisory',
  'evacuation_guidance',
]);

export const NOTICE_STATUSES = Object.freeze([
  'active',
  'revised',
  'superseded',
  'withdrawn',
  'expired',
]);

export const ALERT_LEVELS = Object.freeze([
  'advisory',
  'watch',
  'warning',
  'evacuation_order',
]);

export const SOURCE_STATUSES = Object.freeze([
  'available',
  'partial',
  'unavailable',
]);

export const APPROVAL_STATUS = 'approved_for_public_release';

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  dam_release_notice: Object.freeze({ agingDays: 1, staleDays: 2 }),
  downstream_flood_advisory: Object.freeze({ agingDays: 1, staleDays: 3 }),
  evacuation_guidance: Object.freeze({ agingDays: 2, staleDays: 7 }),
  official_portal: Object.freeze({ agingDays: 30, staleDays: 90 }),
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a string is a valid calendar ISO date (YYYY-MM-DD).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns whole calendar day difference (referenceDate - targetDate).
 * Returns null if either input is not a valid YYYY-MM-DD date.
 */
export function diffIsoDays(referenceDate, targetDate) {
  if (!isValidIsoDate(referenceDate) || !isValidIsoDate(targetDate)) return null;
  const [ry, rm, rd] = referenceDate.trim().split('-').map(Number);
  const [ty, tm, td] = targetDate.trim().split('-').map(Number);
  const refUtc = Date.UTC(ry, rm - 1, rd);
  const tgtUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((refUtc - tgtUtc) / 86_400_000);
}

/**
 * Returns today's date as YYYY-MM-DD in UTC (fallback safe across environments).
 */
export function getTodayIsoDate() {
  try {
    return new Date().toISOString().slice(0, 10);
  } catch {
    return DEFAULT_REFERENCE_DATE;
  }
}

/**
 * Validates raw notice record structure before normalization.
 * Does NOT decide public approval — that is enforced by privacy.js.
 */
export function validateNoticeRecord(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Notice must be an object'] };
  }

  const requiredStrings = ['id', 'damId', 'damName', 'authority', 'riverBasin', 'stateCode', 'district'];
  for (const field of requiredStrings) {
    if (typeof raw[field] !== 'string' || !raw[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (!NOTICE_TYPES.includes(raw.noticeType)) {
    errors.push(`Invalid noticeType: ${String(raw.noticeType)}`);
  }

  if (!NOTICE_STATUSES.includes(raw.status)) {
    errors.push(`Invalid status: ${String(raw.status)}`);
  }

  if (!ALERT_LEVELS.includes(raw.alertLevel)) {
    errors.push(`Invalid alertLevel: ${String(raw.alertLevel)}`);
  }

  if (raw.sourceStatus !== undefined && !SOURCE_STATUSES.includes(raw.sourceStatus)) {
    errors.push(`Invalid sourceStatus: ${String(raw.sourceStatus)}`);
  }

  if (!isValidIsoDate(raw.publishedAt)) {
    errors.push('Invalid or missing publishedAt (YYYY-MM-DD)');
  }

  if (raw.lastVerifiedDate !== null && raw.lastVerifiedDate !== undefined && !isValidIsoDate(raw.lastVerifiedDate)) {
    errors.push('Invalid lastVerifiedDate (YYYY-MM-DD)');
  }

  if (raw.expiresAt !== null && raw.expiresAt !== undefined && !isValidIsoDate(raw.expiresAt)) {
    errors.push('Invalid expiresAt (YYYY-MM-DD)');
  }

  if (typeof raw.evacuationRequired !== 'boolean') {
    errors.push('evacuationRequired must be a boolean');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates user-supplied district filter selection.
 */
export function validateDistrictSelection(selection, stateProfiles) {
  const stateCode = typeof selection?.stateCode === 'string' ? selection.stateCode : 'ALL';
  const district = typeof selection?.district === 'string' ? selection.district : 'ALL';
  const profile = stateProfiles.find((p) => p.code === stateCode);

  if (!profile) {
    return { stateCode: 'ALL', district: 'ALL' };
  }
  if (district !== 'ALL' && !profile.districts.includes(district)) {
    return { stateCode: profile.code, district: 'ALL' };
  }
  return { stateCode: profile.code, district };
}

/**
 * Validates local redacted correction draft input.
 */
export function validateCorrectionDraftInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { summary: 'Please enter draft details.' } };
  }

  const sourceId = typeof input.sourceId === 'string' ? input.sourceId.trim() : '';
  if (!sourceId) {
    errors.sourceId = 'Select a source or notice reference.';
  }

  const allowedReasons = ['stale_notice', 'wrong_url', 'missing_revision', 'jurisdiction_mismatch', 'other'];
  if (!allowedReasons.includes(input.reason)) {
    errors.reason = 'Choose a valid issue category.';
  }

  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 10) {
    errors.summary = 'Provide at least 10 characters describing what changed.';
  }

  if (input.observedDate && !isValidIsoDate(input.observedDate)) {
    errors.observedDate = 'Use YYYY-MM-DD format for the observed date.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
