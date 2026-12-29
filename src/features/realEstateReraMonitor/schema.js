/**
 * @file schema.js
 * @description Validation helpers and constants for the Real Estate Project
 * Registration and Quarterly Disclosure Monitor (#7311).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const MAX_LOCAL_RECORDS = 50;

export const ALLOWED_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'expired',
  'conflicting',
  'unavailable',
  'superseded',
  'missing',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
  'local_draft_unverified',
]);

export const ALLOWED_FOLLOW_UP_STAGES = Object.freeze([
  'check_prepared',
  'portal_checked',
  'clarification_sought',
  'complaint_drafted',
  'complaint_filed_self_reported',
  'hearing_pending_self_reported',
  'order_or_appeal_review',
]);

export const ALLOWED_DISCLOSURE_OBSERVATIONS = Object.freeze([
  'published_current_portal',
  'missing_or_blank_fields',
  'portal_down_or_unreachable',
  'not_updated_after_quarter_end',
  'conflicting_dates_or_counts',
  'expired_registration_or_date_passed',
  'official_order_or_notice_seen',
]);

export const ALLOWED_QUARTER_WINDOWS = Object.freeze([
  'within_grace_window',
  'past_grace_window',
  'unknown_window',
]);

export const ALLOWED_REGISTRY_STATUSES = Object.freeze([
  'registered_on_portal',
  'not_found_on_portal',
  'marked_lapsed_or_expired',
  'marked_revoked_or_suspended',
  'unknown_not_checked',
]);

/**
 * Validates strict YYYY-MM-DD ISO calendar dates (rejecting invalid dates like 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses an ISO date string into UTC milliseconds, or returns null if invalid.
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.trim().split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Validates an official source entry structure.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing authority name.');
  }
  if (!source.geography || typeof source.geography !== 'string') {
    errors.push('Missing jurisdiction/geography.');
  }
  if (source.sourceUrl !== undefined && source.sourceUrl !== '' && typeof source.sourceUrl !== 'string') {
    errors.push('sourceUrl must be a string.');
  }
  if (source.sourceUrl && !/^https:\/\//i.test(source.sourceUrl.trim())) {
    errors.push('sourceUrl must use HTTPS.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.expiryDate && !isValidIsoDate(source.expiryDate)) {
    errors.push('expiryDate must be a valid YYYY-MM-DD date.');
  }
  if (!ALLOWED_DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Unsupported dataStatus: ${String(source.dataStatus)}`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Unsupported dataKind: ${String(source.dataKind)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs for the Missing-Data vs Non-Compliance disclosure classifier.
 */
export function validateDisclosureCheckInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Check input must be an object.'] };
  }
  if (!ALLOWED_REGISTRY_STATUSES.includes(input.registryStatus)) {
    errors.push('Select a valid registration lookup status.');
  }
  if (!ALLOWED_DISCLOSURE_OBSERVATIONS.includes(input.observation)) {
    errors.push('Select a valid quarterly disclosure observation.');
  }
  if (!ALLOWED_QUARTER_WINDOWS.includes(input.quarterWindow)) {
    errors.push('Select whether the quarter-end update window is still open or past.');
  }
  if (input.landAreaSqm !== '' && input.landAreaSqm !== null && input.landAreaSqm !== undefined) {
    const num = Number(input.landAreaSqm);
    if (!Number.isFinite(num) || num < 0 || num > 100000000) {
      errors.push('Land area must be a non-negative number in sq. metres.');
    }
  }
  if (input.apartmentCount !== '' && input.apartmentCount !== null && input.apartmentCount !== undefined) {
    const num = Number(input.apartmentCount);
    if (!Number.isInteger(num) || num < 0 || num > 1000000) {
      errors.push('Proposed apartment count must be a non-negative whole number.');
    }
  }
  if (input.portalCheckedDate && !isValidIsoDate(input.portalCheckedDate)) {
    errors.push('Portal checked date must be a valid YYYY-MM-DD date.');
  }
  if (
    input.promisedCompletionDate &&
    !isValidIsoDate(input.promisedCompletionDate)
  ) {
    errors.push('Completion date must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local follow-up record before saving.
 */
export function validateFollowUpEntry(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'] };
  }
  const label = typeof entry.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (label.length < 3) {
    errors.push('Provide a short non-personal project label (at least 3 characters).');
  }
  if (label.length > 100) {
    errors.push('Project label must be 100 characters or fewer.');
  }
  if (!entry.stateId || typeof entry.stateId !== 'string') {
    errors.push('Select a state or UT jurisdiction.');
  }
  if (!ALLOWED_FOLLOW_UP_STAGES.includes(entry.stage)) {
    errors.push('Select a valid follow-up stage.');
  }
  if (!isValidIsoDate(entry.checkedDate)) {
    errors.push('Checked date must be a valid YYYY-MM-DD date.');
  } else if (isValidIsoDate(referenceDate) && entry.checkedDate > referenceDate) {
    errors.push('Checked date cannot be later than the reference date.');
  }
  if (entry.nextReviewDate && !isValidIsoDate(entry.nextReviewDate)) {
    errors.push('Next review date must be a valid YYYY-MM-DD date.');
  }
  if (
    isValidIsoDate(entry.checkedDate) &&
    isValidIsoDate(entry.nextReviewDate) &&
    entry.nextReviewDate < entry.checkedDate
  ) {
    errors.push('Next review date cannot be earlier than the checked date.');
  }
  if (entry.notes && typeof entry.notes === 'string' && entry.notes.length > 600) {
    errors.push('Notes must be 600 characters or fewer.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a sanitized source-correction / gap report draft.
 */
export function validateCorrectionDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Draft must be an object.'] };
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 10) {
    errors.push('Describe the missing, stale, or conflicting rule in at least 10 characters.');
  }
  if (summary.length > 500) {
    errors.push('Summary must be 500 characters or fewer.');
  }
  if (draft.officialUrl && !/^https:\/\//i.test(String(draft.officialUrl).trim())) {
    errors.push('Official replacement URL must start with https://.');
  }
  if (draft.observedDate && !isValidIsoDate(draft.observedDate)) {
    errors.push('Observed date must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}
