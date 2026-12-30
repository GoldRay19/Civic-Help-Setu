/**
 * @file schema.js
 * @description Schema constants, strict ISO date/timestamp helpers, and
 * validators for the Public Drinking Water Contamination Advisory and Testing
 * Authority Navigator (#8094).
 */

export const FEATURE_ID = 'drinking-water-contamination-advisory-navigator';
export const ROUTE_PATH = '/learn/drinking-water-contamination-advisory-navigator';
export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 180;
export const REVIEW_SOON_DAYS = 120;

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'stale',
  'unavailable',
  'conflicting',
  'expired',
  'missing',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_scenario',
  'local_draft_unverified',
]);

export const ADVISORY_REVISION_STATUSES = Object.freeze([
  'active',
  'revised',
  'superseded',
  'withdrawn',
  'conflicting',
  'expired',
  'missing_locality',
  'unavailable',
]);

export const ADVISORY_CATEGORIES = Object.freeze([
  'boil_water_notice',
  'do_not_drink_notice',
  'do_not_use_notice',
  'testing_in_progress',
  'all_clear_lifting',
  'unspecified',
]);

export const JURISDICTION_TIERS = Object.freeze([
  'national',
  'state',
  'municipal',
  'rural',
  'international',
]);

export const SUPPLY_SETTINGS = Object.freeze([
  'urban_piped',
  'rural_jjm',
  'public_tanker',
  'borewell_or_well',
  'school_or_anganwadi',
  'private_society',
]);

export const REPORT_REASONS = Object.freeze([
  'outdated_source',
  'broken_or_unavailable_link',
  'conflicting_advisories',
  'missing_locality',
  'withdrawn_still_shown',
  'wrong_jurisdiction',
  'unsupported_health_claim',
  'accessibility_issue',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP_RE =
  /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?:\.\d{1,3})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

/**
 * Checks whether a value is a real calendar date strictly formatted as YYYY-MM-DD.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

/**
 * Checks whether a value is a valid ISO 8601 timestamp with an explicit timezone
 * (Z or ±HH:MM) and a real calendar date.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(ISO_TIMESTAMP_RE);
  if (!match) return false;
  if (!isValidIsoDate(match[1])) return false;
  return Number.isFinite(Date.parse(value));
}

/**
 * Extracts the UTC calendar date (YYYY-MM-DD) from an ISO date or timestamp.
 */
export function extractIsoDate(value) {
  if (isValidIsoDate(value)) return value;
  if (isValidIsoTimestamp(value)) {
    return new Date(Date.parse(value)).toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Returns whole days elapsed (referenceDate - earlierDate), or null if invalid.
 */
export function daysBetweenIsoDates(earlierDate, referenceDate) {
  if (!isValidIsoDate(earlierDate) || !isValidIsoDate(referenceDate)) return null;
  const earlierMs = Date.parse(`${earlierDate}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.floor((refMs - earlierMs) / 86400000);
}

/**
 * Validates an official source catalog record. Returns an array of error strings.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return ['Source record must be an object.'];
  }
  if (typeof source.id !== 'string' || !/^[a-z0-9-]+$/.test(source.id)) {
    errors.push('Source id must be lowercase alphanumeric with hyphens.');
  }
  if (typeof source.title !== 'string' || !source.title.trim()) {
    errors.push('Source title is required.');
  }
  if (typeof source.authority !== 'string' || !source.authority.trim()) {
    errors.push('Source authority is required.');
  }
  if (typeof source.jurisdiction !== 'string' || !source.jurisdiction.trim()) {
    errors.push('Source jurisdiction is required.');
  }
  if (!JURISDICTION_TIERS.includes(source.tier)) {
    errors.push('Source tier is invalid.');
  }
  if (!SOURCE_STATUSES.includes(source.dataStatus)) {
    errors.push('Source dataStatus is invalid.');
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push('Source dataKind is invalid.');
  }
  if (
    source.publishedDate !== null &&
    source.publishedDate !== '' &&
    !isValidIsoDate(source.publishedDate)
  ) {
    errors.push('Source publishedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (
    source.lastVerifiedDate !== null &&
    source.lastVerifiedDate !== '' &&
    !isValidIsoDate(source.lastVerifiedDate)
  ) {
    errors.push('Source lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (
    isValidIsoDate(source.publishedDate) &&
    isValidIsoDate(source.lastVerifiedDate) &&
    source.publishedDate > source.lastVerifiedDate
  ) {
    errors.push('Source publishedDate cannot be later than lastVerifiedDate.');
  }
  if (source.url !== null && source.url !== '') {
    try {
      const parsed = new URL(source.url);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        errors.push('Source URL must be HTTPS with no embedded credentials.');
      }
    } catch {
      errors.push('Source URL is malformed.');
    }
  }
  return errors;
}

/**
 * Validates an advisory record (official reference or illustrative scenario).
 */
export function validateAdvisoryRecord(advisory) {
  const errors = [];
  if (!advisory || typeof advisory !== 'object') {
    return ['Advisory record must be an object.'];
  }
  if (typeof advisory.id !== 'string' || !/^[a-z0-9-]+$/.test(advisory.id)) {
    errors.push('Advisory id must be lowercase alphanumeric with hyphens.');
  }
  if (typeof advisory.title !== 'string' || !advisory.title.trim()) {
    errors.push('Advisory title is required.');
  }
  if (typeof advisory.issuingAuthority !== 'string' || !advisory.issuingAuthority.trim()) {
    errors.push('Advisory issuingAuthority is required.');
  }
  if (typeof advisory.jurisdiction !== 'string' || !advisory.jurisdiction.trim()) {
    errors.push('Advisory jurisdiction is required.');
  }
  if (typeof advisory.jurisdictionKey !== 'string' || !advisory.jurisdictionKey.trim()) {
    errors.push('Advisory jurisdictionKey is required.');
  }
  if (!DATA_KINDS.includes(advisory.dataKind)) {
    errors.push('Advisory dataKind is invalid.');
  }
  if (!ADVISORY_REVISION_STATUSES.includes(advisory.revisionStatus)) {
    errors.push('Advisory revisionStatus is invalid.');
  }
  if (!ADVISORY_CATEGORIES.includes(advisory.advisoryCategory)) {
    errors.push('Advisory advisoryCategory is invalid.');
  }
  if (typeof advisory.revisionLabel !== 'string' || !advisory.revisionLabel.trim()) {
    errors.push('Advisory revisionLabel is required.');
  }
  if (
    advisory.publishedAt !== null &&
    advisory.publishedAt !== '' &&
    !isValidIsoTimestamp(advisory.publishedAt)
  ) {
    errors.push('Advisory publishedAt must be a valid ISO 8601 timestamp with timezone or null.');
  }
  if (
    advisory.updatedAt !== null &&
    advisory.updatedAt !== '' &&
    !isValidIsoTimestamp(advisory.updatedAt)
  ) {
    errors.push('Advisory updatedAt must be a valid ISO 8601 timestamp with timezone or null.');
  }
  if (
    advisory.withdrawnAt !== null &&
    advisory.withdrawnAt !== '' &&
    advisory.withdrawnAt !== undefined &&
    !isValidIsoTimestamp(advisory.withdrawnAt)
  ) {
    errors.push('Advisory withdrawnAt must be a valid ISO 8601 timestamp with timezone or null.');
  }
  if (
    advisory.lastVerifiedDate !== null &&
    advisory.lastVerifiedDate !== '' &&
    !isValidIsoDate(advisory.lastVerifiedDate)
  ) {
    errors.push('Advisory lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (
    isValidIsoTimestamp(advisory.publishedAt) &&
    isValidIsoTimestamp(advisory.updatedAt) &&
    Date.parse(advisory.updatedAt) < Date.parse(advisory.publishedAt)
  ) {
    errors.push('Advisory updatedAt cannot be earlier than publishedAt.');
  }
  if (advisory.revisionStatus === 'withdrawn' && !String(advisory.withdrawalReason || '').trim()) {
    errors.push('Withdrawn advisories must include a withdrawalReason.');
  }
  if (advisory.sourceUrl !== null && advisory.sourceUrl !== '') {
    try {
      const parsed = new URL(advisory.sourceUrl);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        errors.push('Advisory sourceUrl must be HTTPS with no embedded credentials.');
      }
    } catch {
      errors.push('Advisory sourceUrl is malformed.');
    }
  }
  return errors;
}

/**
 * Validates a discrepancy / accessibility / source-correction draft.
 * Drafts stay in session memory and are never submitted automatically.
 */
export function validateDiscrepancyDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Report draft must be an object.'] };
  }
  if (!draft.targetId || typeof draft.targetId !== 'string' || !draft.targetId.trim()) {
    errors.push('Select which advisory or official source needs review.');
  }
  if (!REPORT_REASONS.includes(draft.reason)) {
    errors.push('Select a valid issue category.');
  }
  if (typeof draft.jurisdictionNote !== 'string' || draft.jurisdictionNote.trim().length < 2) {
    errors.push('Enter a general state, district, or ward name without house or flat numbers.');
  }
  if (typeof draft.details !== 'string' || draft.details.trim().length < 15) {
    errors.push('Describe what appears outdated, missing, or conflicting (at least 15 characters).');
  }
  if (draft.officialReferenceUrl && String(draft.officialReferenceUrl).trim()) {
    try {
      const parsed = new URL(String(draft.officialReferenceUrl).trim());
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        errors.push('Reference URL must use HTTPS with no embedded credentials.');
      }
    } catch {
      errors.push('Enter a valid HTTPS official reference URL or leave it blank.');
    }
  }
  if (!draft.noPersonalDataConfirmed) {
    errors.push('Confirm that you excluded names, phone numbers, IDs, and private addresses.');
  }
  return { valid: errors.length === 0, errors };
}
