/**
 * @file schema.js
 * @description Domain schema constants, boundary validators, and entity checks
 * for the Rental Housing Public Authority Jurisdiction & Remedy Decision Tree
 * (#7487).
 */

export const SCHEMA_VERSION = 1;
export const RULE_VERSION = '2026.12.29-v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const MAX_LOCAL_RECORDS = 50;
export const MAX_AUDIT_EVENTS = 150;
export const MAX_CONFLICT_REVIEWS = 50;

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
  'local_report_unverified',
  'derived_guidance',
]);

export const SOURCE_STATUSES = Object.freeze([
  'verified_current',
  'stale',
  'conflicting',
  'unavailable',
  'superseded',
  'unverified',
]);

export const UNCERTAINTY_STATES = Object.freeze([
  'clear_statutory_guidance',
  'conditional_check_portal',
  'ambiguous_conflict_present',
  'emergency_safety_first',
]);

export const CONFLICT_RESOLUTION_STATUSES = Object.freeze([
  'open_conflict',
  'under_review',
  'resolved_prefer_newer_statute',
  'resolved_check_local_notification',
  'unresolved_needs_legal_aid',
]);

export const REPORT_STAGES = Object.freeze([
  'fact_gathering',
  'notice_prepared',
  'authority_identified',
  'portal_check_pending',
  'submitted_externally_unverified',
  'closed_locally',
]);

export const AUDIT_ACTIONS = Object.freeze([
  'decision_evaluated',
  'report_added',
  'report_updated',
  'report_deleted',
  'conflict_reviewed',
  'brief_copied',
  'export_json',
  'export_csv',
  'privacy_mode_toggled',
  'workspace_reset',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Computes day difference (referenceDate - targetDate). Returns null on invalid dates.
 */
export function daysBetweenIsoDates(targetDate, referenceDate) {
  if (!isValidIsoDate(targetDate) || !isValidIsoDate(referenceDate)) return null;
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const targetMs = Date.UTC(ty, tm - 1, td);
  const refMs = Date.UTC(ry, rm - 1, rd);
  return Math.floor((refMs - targetMs) / 86400000);
}

/**
 * Validates an official source or illustrative edge-case catalog record.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Missing source id');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Missing source title');
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}`);
  }
  if (!SOURCE_STATUSES.includes(source.status)) {
    errors.push(`Invalid status: ${String(source.status)}`);
  }
  if (source.lastVerifiedDate !== '' && source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}`);
  }
  if (source.effectiveDate !== '' && source.effectiveDate !== null && source.effectiveDate !== undefined && !isValidIsoDate(source.effectiveDate)) {
    errors.push(`Invalid effectiveDate: ${String(source.effectiveDate)}`);
  }
  if (source.url && typeof source.url === 'string' && !source.url.startsWith('https://')) {
    errors.push(`Source URL must use HTTPS: ${source.url}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a decision-tree intake payload before rule evaluation.
 */
export function validateDecisionInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Input must be an object'] };
  }
  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.push('Jurisdiction state/UT is required');
  }
  if (!input.tenancyType || typeof input.tenancyType !== 'string') {
    errors.push('Tenancy type is required');
  }
  if (!input.issueCategory || typeof input.issueCategory !== 'string') {
    errors.push('Issue category is required');
  }
  if (!input.agreementStatus || typeof input.agreementStatus !== 'string') {
    errors.push('Agreement status is required');
  }
  if (!input.rentBand || typeof input.rentBand !== 'string') {
    errors.push('Rent band / statutory threshold selection is required');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local user-submitted report draft (strictly non-official).
 */
export function validateLocalReportDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Report draft must be an object'] };
  }
  const title = typeof draft.shortLabel === 'string' ? draft.shortLabel.trim() : '';
  if (title.length < 3 || title.length > 100) {
    errors.push('Short label must be between 3 and 100 characters');
  }
  if (!draft.stateId || typeof draft.stateId !== 'string') {
    errors.push('Jurisdiction state/UT is required');
  }
  if (!draft.issueCategory || typeof draft.issueCategory !== 'string') {
    errors.push('Issue category is required');
  }
  if (draft.observedDate && !isValidIsoDate(draft.observedDate)) {
    errors.push('Observed date must be a valid YYYY-MM-DD date');
  }
  if (draft.nextCheckDate && !isValidIsoDate(draft.nextCheckDate)) {
    errors.push('Next check date must be a valid YYYY-MM-DD date');
  }
  if (draft.stage && !REPORT_STAGES.includes(draft.stage)) {
    errors.push(`Invalid stage: ${String(draft.stage)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a conflict review update payload.
 */
export function validateConflictReviewInput(review) {
  const errors = [];
  if (!review || typeof review !== 'object') {
    return { valid: false, errors: ['Conflict review must be an object'] };
  }
  if (!review.conflictId || typeof review.conflictId !== 'string') {
    errors.push('Conflict ID is required');
  }
  if (!CONFLICT_RESOLUTION_STATUSES.includes(review.resolutionStatus)) {
    errors.push(`Invalid resolutionStatus: ${String(review.resolutionStatus)}`);
  }
  if (review.reviewDate && !isValidIsoDate(review.reviewDate)) {
    errors.push('Review date must be YYYY-MM-DD');
  }
  if (typeof review.reviewerNote === 'string' && review.reviewerNote.length > 500) {
    errors.push('Reviewer note must be 500 characters or fewer');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a source gap or correction report draft.
 */
export function validateCorrectionDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Correction draft must be an object'] };
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 10 || summary.length > 600) {
    errors.push('Summary must be between 10 and 600 characters');
  }
  if (!draft.stateId || typeof draft.stateId !== 'string') {
    errors.push('Jurisdiction state/UT is required');
  }
  if (draft.officialUrl && typeof draft.officialUrl === 'string' && !draft.officialUrl.startsWith('https://')) {
    errors.push('Official URL must start with https://');
  }
  return { valid: errors.length === 0, errors };
}
