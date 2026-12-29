/**
 * @file schema.js
 * @description Strict data validation schemas for the Street Vendor CoV & TVC Guide (#7297).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const SOURCE_FRESHNESS_LIMIT_DAYS = 180;
export const CONTACT_FRESHNESS_LIMIT_DAYS = 90;

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
]);

export const EFFECTIVE_STATUSES = Object.freeze([
  'in_force',
  'expired',
  'superseded',
  'unknown',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
  'local_admin_draft',
]);

export const WORKFLOW_STAGES = Object.freeze([
  'survey_status',
  'cov_application',
  'cov_renewal',
  'vending_zones',
  'fees',
  'grievance',
]);

export const VENDOR_CATEGORIES = Object.freeze([
  'stationary',
  'mobile',
  'peripatetic',
  'unsure',
]);

export const SURVEY_STATES = Object.freeze([
  'not_surveyed',
  'surveyed_pending_cov',
  'cov_issued',
  'omitted_or_objected',
  'unknown',
]);

export const NOTICE_ISSUES = Object.freeze([
  'none',
  'survey_omission',
  'eviction_or_relocation_threat',
  'goods_seizure',
  'fee_or_receipt_dispute',
  'certificate_mismatch',
]);

export const FOLLOWUP_STATUSES = Object.freeze([
  'planned',
  'prepared',
  'submitted_offline_or_portal',
  'awaiting_response',
  'resolved_by_authority',
  'escalated',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 * Rejects impossible dates like 2026-02-30.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return false;
  }
  const clean = value.trim();
  const [year, month, day] = clean.split('-').map(Number);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Returns whole calendar days from `fromDate` to `toDate` (UTC), or null if invalid.
 */
export function diffCalendarDays(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) {
    return null;
  }
  const [y1, m1, d1] = fromDate.trim().split('-').map(Number);
  const [y2, m2, d2] = toDate.trim().split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((ms2 - ms1) / 86400000);
}

/**
 * Validates a citizen follow-up tracker entry before saving.
 */
export function validateFollowUpEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Follow-up entry must be an object.'] };
  }
  if (!entry.title || typeof entry.title !== 'string' || entry.title.trim().length < 4) {
    errors.push('Enter a short step title (at least 4 characters).');
  }
  if (!WORKFLOW_STAGES.includes(entry.workflowStage)) {
    errors.push('Select a valid workflow stage.');
  }
  if (!FOLLOWUP_STATUSES.includes(entry.status)) {
    errors.push('Select a valid follow-up status.');
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string' || entry.stateCode.trim().length < 2) {
    errors.push('Select a valid state or UT.');
  }
  if (entry.actionDate && !isValidIsoDate(entry.actionDate)) {
    errors.push('Action date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (entry.nextFollowUpDate && !isValidIsoDate(entry.nextFollowUpDate)) {
    errors.push('Follow-up date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (
    entry.actionDate &&
    entry.nextFollowUpDate &&
    isValidIsoDate(entry.actionDate) &&
    isValidIsoDate(entry.nextFollowUpDate) &&
    diffCalendarDays(entry.actionDate, entry.nextFollowUpDate) < 0
  ) {
    errors.push('Next follow-up date cannot be earlier than the action date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an official source record (baseline or administrator maintenance update).
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,63}$/.test(record.id)) {
    errors.push('Source ID must be 3-64 lowercase letters, digits, or hyphens.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 4) {
    errors.push('Source title must be at least 4 characters.');
  }
  if (!record.authority || typeof record.authority !== 'string' || record.authority.trim().length < 2) {
    errors.push('Issuing authority is required.');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string' || record.jurisdiction.trim().length < 2) {
    errors.push('Jurisdiction scope is required.');
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push('Verification status must be one of the supported states.');
  }
  if (!EFFECTIVE_STATUSES.includes(record.effectiveStatus)) {
    errors.push('Effective status must be one of in_force, expired, superseded, or unknown.');
  }
  if (record.lastVerifiedDate !== '' && record.lastVerifiedDate !== null && record.lastVerifiedDate !== undefined) {
    if (!isValidIsoDate(record.lastVerifiedDate)) {
      errors.push('Last-verified date must be a valid YYYY-MM-DD calendar date.');
    }
  }
  if (record.expiryDate !== '' && record.expiryDate !== null && record.expiryDate !== undefined) {
    if (!isValidIsoDate(record.expiryDate)) {
      errors.push('Expiry date must be a valid YYYY-MM-DD calendar date.');
    }
  }
  if (record.claimsLiveStatus === true) {
    errors.push('Records must not claim live government status without an authorized integration.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an administrator update draft before saving to local staging.
 */
export function validateAdminUpdateDraft(draft, { isOfficialUrlFn } = {}) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Update draft must be an object.'] };
  }
  const sourceValidation = validateSourceRecord(draft);
  errors.push(...sourceValidation.errors);

  if (draft.url && typeof draft.url === 'string' && draft.url.trim() !== '') {
    if (typeof isOfficialUrlFn === 'function') {
      if (!isOfficialUrlFn(draft.url)) {
        errors.push('Source URL must be HTTPS on an official Indian government domain (.gov.in or .nic.in).');
      }
    } else if (!draft.url.trim().startsWith('https://')) {
      errors.push('Source URL must use https://.');
    }
  } else if (draft.verificationStatus === 'verified') {
    errors.push('A verified record requires an official HTTPS source URL.');
  }

  if (draft.verificationStatus === 'verified' && !isValidIsoDate(draft.lastVerifiedDate)) {
    errors.push('A verified record requires a valid last-verified date (YYYY-MM-DD).');
  }

  if (!draft.changeReason || typeof draft.changeReason !== 'string' || draft.changeReason.trim().length < 6) {
    errors.push('Enter a short review rationale (at least 6 characters) explaining this update.');
  }

  if (draft.claimsLiveStatus === true) {
    errors.push('Civic Help Setu cannot mark records as live-integrated.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen grievance preparation note.
 */
export function validateGrievanceDraftInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Grievance input must be an object.'] };
  }
  if (!input.stateCode || typeof input.stateCode !== 'string') {
    errors.push('Select a state or UT.');
  }
  if (!NOTICE_ISSUES.includes(input.noticeIssue) || input.noticeIssue === 'none') {
    errors.push('Select the specific issue you are preparing a grievance or objection for.');
  }
  if (input.incidentDate && !isValidIsoDate(input.incidentDate)) {
    errors.push('Incident or notice date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (!input.summary || typeof input.summary !== 'string' || input.summary.trim().length < 10) {
    errors.push('Provide a brief factual summary (at least 10 characters, without sensitive IDs).');
  }
  return { valid: errors.length === 0, errors };
}
