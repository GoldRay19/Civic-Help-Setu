/**
 * Strict validation schemas for the Integrated State Scholarship Lifecycle
 * and Disbursement Reconciliation Navigator (#7270).
 *
 * Pure JS (no external dependencies) so both UI and tests validate inputs
 * identically and reject malformed dates, invalid URLs, or missing metadata.
 */

export const VALID_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'unverified',
]);

export const VALID_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const VALID_EDUCATION_LEVELS = Object.freeze([
  'pre_matric',
  'post_matric',
  'higher_education',
  'professional_technical',
]);

export const VALID_APPLICATION_TYPES = Object.freeze(['fresh', 'renewal']);

export const VALID_STUDY_MODES = Object.freeze(['regular', 'distance', 'online', 'unknown']);

export const VALID_VERIFICATION_STAGES = Object.freeze([
  'not_submitted',
  'institute_pending',
  'institute_defected',
  'institute_rejected',
  'district_state_pending',
  'district_state_defected',
  'merit_or_sanction_pending',
  'pfms_sent',
  'credited',
  'unknown',
]);

export const VALID_PFMS_STATUSES = Object.freeze([
  'not_checked',
  'api_unavailable',
  'pending_agency_approval',
  'under_processing_bank',
  'payment_rejected',
  'payment_success',
  'partial_credit',
  'duplicate_notice',
  'record_not_found',
]);

export const VALID_BANK_STATUSES = Object.freeze([
  'not_checked',
  'no_credit',
  'partial_credit',
  'full_credit',
  'account_frozen_or_closed',
  'aadhaar_unseeded',
  'name_mismatch',
]);

/**
 * Validates strict ISO calendar date strings (YYYY-MM-DD), rejecting impossible
 * dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates strict HTTPS URLs without embedded credentials.
 */
export function isValidHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password || !parsed.hostname) return false;
    return true;
  } catch {
    return false;
  }
}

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
    errors.push('Missing issuing authority.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!VALID_DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}.`);
  }
  if (!VALID_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}.`);
  }
  if (source.dataStatus !== 'unavailable' && !isValidHttpsUrl(source.url)) {
    errors.push('Source url must be a valid https:// URL.');
  }
  if (source.url && !isValidHttpsUrl(source.url)) {
    errors.push('Provided source url must be a valid https:// URL.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.expiresOn && !isValidIsoDate(source.expiresOn)) {
    errors.push('expiresOn must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateEligibilityInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Eligibility input must be an object.'] };
  }
  if (!input.stateCode || typeof input.stateCode !== 'string') {
    errors.push('Please select a domicile state or UT.');
  }
  if (!VALID_EDUCATION_LEVELS.includes(input.educationLevel)) {
    errors.push('Please select a valid education level.');
  }
  if (!VALID_APPLICATION_TYPES.includes(input.applicationType)) {
    errors.push('Please select fresh or renewal application type.');
  }
  if (!VALID_STUDY_MODES.includes(input.studyMode)) {
    errors.push('Please select a study mode.');
  }
  if (input.annualIncomeInr !== '' && input.annualIncomeInr !== null && input.annualIncomeInr !== undefined) {
    const income = Number(input.annualIncomeInr);
    if (!Number.isFinite(income) || income < 0 || income > 100000000) {
      errors.push('Annual family income must be a non-negative number in INR.');
    }
  }
  if (input.prevYearPercent !== '' && input.prevYearPercent !== null && input.prevYearPercent !== undefined) {
    const pct = Number(input.prevYearPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      errors.push('Previous qualifying exam percentage must be between 0 and 100.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateReconciliationInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Reconciliation input must be an object.'] };
  }
  if (!input.stateCode || typeof input.stateCode !== 'string') {
    errors.push('Please select a state or UT jurisdiction.');
  }
  if (!VALID_VERIFICATION_STAGES.includes(input.portalStage)) {
    errors.push('Please select a valid portal application stage.');
  }
  if (!VALID_PFMS_STATUSES.includes(input.pfmsStatus)) {
    errors.push('Please select a valid PFMS / DBT status.');
  }
  if (!VALID_BANK_STATUSES.includes(input.bankStatus)) {
    errors.push('Please select a valid bank account / credit status.');
  }
  if (input.expectedAmountInr !== '' && input.expectedAmountInr !== null && input.expectedAmountInr !== undefined) {
    const expected = Number(input.expectedAmountInr);
    if (!Number.isFinite(expected) || expected < 0 || expected > 10000000) {
      errors.push('Expected installment amount must be a valid non-negative number.');
    }
  }
  if (input.receivedAmountInr !== '' && input.receivedAmountInr !== null && input.receivedAmountInr !== undefined) {
    const received = Number(input.receivedAmountInr);
    if (!Number.isFinite(received) || received < 0 || received > 10000000) {
      errors.push('Received amount must be a valid non-negative number.');
    }
  }
  if (input.daysSinceLastUpdate !== '' && input.daysSinceLastUpdate !== null && input.daysSinceLastUpdate !== undefined) {
    const days = Number(input.daysSinceLastUpdate);
    if (!Number.isFinite(days) || days < 0 || days > 3650) {
      errors.push('Days since last update must be between 0 and 3650.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateMilestoneEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Log entry must be an object.'] };
  }
  if (!entry.stage || !VALID_VERIFICATION_STAGES.includes(entry.stage)) {
    errors.push('Please choose a valid lifecycle stage.');
  }
  if (!entry.date || !isValidIsoDate(entry.date)) {
    errors.push('Please provide a valid date in YYYY-MM-DD format.');
  }
  if (typeof entry.note !== 'string' || entry.note.trim().length < 5) {
    errors.push('Add a short plain-language note (at least 5 characters, no personal IDs).');
  }
  if (typeof entry.note === 'string' && entry.note.length > 500) {
    errors.push('Note must be 500 characters or fewer.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateGapReport(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Gap report must be an object.'] };
  }
  if (!report.category || typeof report.category !== 'string') {
    errors.push('Please choose an issue category.');
  }
  if (!report.description || typeof report.description !== 'string' || report.description.trim().length < 15) {
    errors.push('Describe the stale, conflicting, or missing rule (at least 15 characters).');
  }
  if (report.officialUrl && !isValidHttpsUrl(report.officialUrl)) {
    errors.push('Suggested official source URL must begin with https://.');
  }
  return { valid: errors.length === 0, errors };
}
