/**
 * @file schema.js
 * @description Domain enums, strict calendar validation, masked reference checks,
 * and schema validators for the Agricultural Input Subsidy Application and
 * Grievance Dependency Planner (#7490).
 */

export const SCHEMA_VERSION = '1.0.0';
export const STORAGE_KEY = 'chs.agricultural_input_subsidy_dependency_planner.v1';
export const REFERENCE_DATE = '2026-12-29';

export const SUBSIDY_TRACK_IDS = Object.freeze([
  'certified_seed',
  'fertilizer_dbt',
  'micro_irrigation',
  'farm_mechanisation',
  'bio_inputs_organic',
  'crop_input_kit',
]);

export const JURISDICTION_CODES = Object.freeze([
  'IN',
  'MH',
  'UP',
  'KA',
  'TN',
  'OD',
  'OTHER',
]);

export const FARMER_CATEGORIES = Object.freeze([
  'small_marginal',
  'other_owner',
  'tenant_lessee',
  'women_farmer_shg',
  'fpo_cooperative',
  'custom_unknown',
]);

export const SEASON_IDS = Object.freeze(['kharif', 'rabi', 'zaid', 'year_round']);

export const NODE_STATUS_VALUES = Object.freeze([
  'unknown',
  'pending',
  'completed',
  'blocked',
  'missing_record',
  'conflicting',
  'not_applicable',
]);

export const FRESHNESS_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'missing',
  'conflicting',
  'unavailable',
]);

export const REVIEW_STATES = Object.freeze([
  'reviewed',
  'pending_review',
  'needs_recheck',
  'unverified',
  'unavailable',
]);

export const PROVENANCE_TYPES = Object.freeze([
  'official',
  'unverified_community',
  'user_local_note',
]);

export const COMMUNITY_REPORT_CATEGORIES = Object.freeze([
  'portal_sync_delay',
  'pos_receipt_refusal',
  'overcharging_or_stock_refusal',
  'physical_verification_delay',
  'dbt_credit_delay',
  'land_record_mismatch',
  'dealer_quota_confusion',
]);

export const LOG_ENTRY_TYPES = Object.freeze([
  'application_token',
  'pos_bill_note',
  'inspection_note',
  'grievance_reference',
  'dbt_check_note',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MASKED_REF_RE = /^[A-Z0-9*#/\-_\s]{3,32}$/i;

/**
 * Strictly validates an ISO calendar date string (YYYY-MM-DD),
 * rejecting impossible calendar dates like 2026-02-30.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Computes whole days from `fromDate` to `toDate` (UTC). Returns null if invalid.
 */
export function diffDaysIso(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const a = Date.parse(`${fromDate.trim()}T00:00:00Z`);
  const b = Date.parse(`${toDate.trim()}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/**
 * Validates that a user-supplied reference token is masked/short and contains
 * no long unmasked digit sequences (>= 9 contiguous digits such as Aadhaar/bank/phone).
 */
export function isValidMaskedReference(value) {
  if (value === '' || value == null) return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  if (!MASKED_REF_RE.test(trimmed)) return false;
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length >= 9) return false;
  return true;
}

/**
 * Validates an official source catalog record.
 */
export function validateOfficialSource(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!record.title || typeof record.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (record.provenance !== 'official') {
    errors.push('Official catalog entries must set provenance to "official".');
  }
  if (!REVIEW_STATES.includes(record.reviewState)) {
    errors.push(`Invalid reviewState: ${String(record.reviewState)}`);
  }
  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(record.lastVerifiedDate)}`);
  }
  if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
    errors.push(`Invalid effectiveDate: ${String(record.effectiveDate)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a community report record. Explicitly rejects any attempt to
 * promote an unverified community report to official or reviewed status.
 */
export function validateCommunityReport(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Community report must be an object.'] };
  }
  if (record.officiallyConfirmed === true) {
    errors.push('Community reports cannot be marked officiallyConfirmed: true.');
  }
  if (record.provenance && record.provenance !== 'unverified_community') {
    errors.push('Community reports must use provenance "unverified_community".');
  }
  if (record.reviewState === 'reviewed') {
    errors.push('Community reports cannot carry reviewState "reviewed".');
  }
  if (!COMMUNITY_REPORT_CATEGORIES.includes(record.category)) {
    errors.push('Invalid community report category.');
  }
  if (!JURISDICTION_CODES.includes(record.jurisdiction)) {
    errors.push('Invalid jurisdiction code.');
  }
  if (!SUBSIDY_TRACK_IDS.includes(record.trackId)) {
    errors.push('Invalid subsidy track.');
  }
  if (!record.summary || typeof record.summary !== 'string' || record.summary.trim().length < 8) {
    errors.push('Summary must be at least 8 characters long.');
  }
  if (record.observedDate && !isValidIsoDate(record.observedDate)) {
    errors.push('Observed date must be a valid YYYY-MM-DD calendar date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local checklist/application log entry. Strictly forbids
 * officiallyConfirmed: true or official provenance.
 */
export function validateLocalLogEntry(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Log entry must be an object.'] };
  }
  if (record.officiallyConfirmed === true) {
    errors.push('Local user log entries cannot be marked officiallyConfirmed: true.');
  }
  if (record.provenance && record.provenance !== 'user_local_note') {
    errors.push('Local user log entries must use provenance "user_local_note".');
  }
  if (!LOG_ENTRY_TYPES.includes(record.entryType)) {
    errors.push('Invalid log entry type.');
  }
  if (!record.label || typeof record.label !== 'string' || record.label.trim().length < 3) {
    errors.push('Label must be at least 3 characters long.');
  }
  if (!isValidMaskedReference(record.maskedRef)) {
    errors.push(
      'Reference code must be masked (max 8 digits total, no Aadhaar/phone/bank number).',
    );
  }
  if (record.entryDate && !isValidIsoDate(record.entryDate)) {
    errors.push('Entry date must be a valid YYYY-MM-DD calendar date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates user-configurable planner scenario state.
 */
export function validateScenario(scenario) {
  const errors = [];
  if (!scenario || typeof scenario !== 'object') {
    return { valid: false, errors: ['Scenario must be an object.'] };
  }
  if (!JURISDICTION_CODES.includes(scenario.jurisdiction)) {
    errors.push('Select a valid jurisdiction.');
  }
  if (!SUBSIDY_TRACK_IDS.includes(scenario.trackId)) {
    errors.push('Select a valid agricultural input subsidy track.');
  }
  if (!FARMER_CATEGORIES.includes(scenario.farmerCategory)) {
    errors.push('Select a valid farmer/applicant category.');
  }
  if (!SEASON_IDS.includes(scenario.season)) {
    errors.push('Select a valid agricultural season.');
  }
  if (scenario.applicationDate && !isValidIsoDate(scenario.applicationDate)) {
    errors.push('Application date must be a valid YYYY-MM-DD calendar date.');
  }
  if (scenario.purchaseDate && !isValidIsoDate(scenario.purchaseDate)) {
    errors.push('Purchase date must be a valid YYYY-MM-DD calendar date.');
  }
  if (scenario.nodeStatuses && typeof scenario.nodeStatuses === 'object') {
    Object.entries(scenario.nodeStatuses).forEach(([nodeId, status]) => {
      if (!NODE_STATUS_VALUES.includes(status)) {
        errors.push(`Invalid status "${String(status)}" for dependency "${nodeId}".`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}
