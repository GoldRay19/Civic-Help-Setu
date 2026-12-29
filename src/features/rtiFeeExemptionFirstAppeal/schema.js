/**
 * @file schema.js
 * @description Strict validators for ISO calendar dates, official source records,
 * RTI fee/exemption checks, response tracking entries, and administrator source
 * maintenance updates for the RTI Application Fee Exemption and First Appeal
 * Preparation Assistant (#7306).
 */

import {
  findSensitiveDataCategories,
  hasDisallowedUpload,
  isOfficialGovUrl,
  sanitizePlainText,
} from './privacy.js';

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'stale',
  'expired',
  'conflicting',
  'unavailable',
  'unverified',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const ALLOWED_TIERS = Object.freeze([
  'central',
  'state',
  'ut',
  'district',
  'local_body',
]);

export const ALLOWED_TRACKING_OUTCOMES = Object.freeze([
  'pending',
  'transferred_6_3',
  'info_received',
  'fee_demand_received',
  'partial_or_unsatisfactory',
  'rejected',
  'no_response_deemed_refusal',
]);

export const ALLOWED_ADMIN_ACTIONS = Object.freeze([
  'reverify',
  'update_url',
  'flag_conflicting',
  'flag_expired',
  'flag_unavailable',
  'flag_stale',
]);

/**
 * Validates that a string is a real Gregorian calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 2005 || year > 2100) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates an official source entry used in catalog provenance and admin review.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Missing source id.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 3) {
    errors.push('Source title must be at least 3 characters.');
  }
  if (!record.authority || typeof record.authority !== 'string' || record.authority.trim().length < 2) {
    errors.push('Source issuing authority is required.');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string' || record.jurisdiction.trim().length < 2) {
    errors.push('Source jurisdiction is required.');
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string' || !record.ruleVersion.trim()) {
    errors.push('Source ruleVersion is required.');
  }
  if (!ALLOWED_TIERS.includes(record.tier)) {
    errors.push(`Invalid tier: ${String(record.tier)}.`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}.`);
  }
  // Unavailable or missing-URL edge cases are explicitly allowed to carry an empty URL
  if (record.sourceUrl && !isOfficialGovUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS URL on a .gov.in or .nic.in domain.');
  }
  if (!record.sourceUrl && record.freshnessState === 'verified') {
    errors.push('Verified sources must include an official HTTPS .gov.in or .nic.in sourceUrl.');
  }
  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (!record.lastVerifiedDate && record.freshnessState === 'verified') {
    errors.push('Verified sources must include a valid lastVerifiedDate.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates RTI response-tracking inputs for timeline estimation.
 */
export function validateTrackingInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Tracking input must be an object.'] };
  }
  if (hasDisallowedUpload(input)) {
    errors.push('File uploads and attachments are not accepted by this offline guide.');
  }
  if (!input.filingDate || !isValidIsoDate(input.filingDate)) {
    errors.push('Enter a valid RTI filing / receipt date (YYYY-MM-DD, on or after 2005-01-01).');
  }
  if (input.responseDate && !isValidIsoDate(input.responseDate)) {
    errors.push('Response / decision date must be a valid YYYY-MM-DD date.');
  }
  if (input.filingDate && input.responseDate && isValidIsoDate(input.filingDate) && isValidIsoDate(input.responseDate)) {
    if (input.responseDate < input.filingDate) {
      errors.push('Response / decision date cannot be earlier than the filing / receipt date.');
    }
  }
  if (input.transferDate && !isValidIsoDate(input.transferDate)) {
    errors.push('Transfer date (Section 6(3)) must be a valid YYYY-MM-DD date.');
  }
  if (input.outcome && !ALLOWED_TRACKING_OUTCOMES.includes(input.outcome)) {
    errors.push('Select a valid response tracking status.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates fee and exemption estimator numeric fields.
 */
export function validateFeeInputs(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Fee input must be an object.'] };
  }
  const numericFields = [
    ['pagesA3OrSmaller', 'A3/A4 photocopies', 0, 5000],
    ['disksOrCds', 'CDs/diskettes', 0, 100],
    ['inspectionHours', 'Inspection hours', 0, 200],
    ['estimatedPostageInr', 'Estimated postal charge (INR)', 0, 10000],
  ];
  for (const [key, label, min, max] of numericFields) {
    const val = input[key];
    if (val === '' || val === undefined || val === null) continue;
    const num = Number(val);
    if (!Number.isFinite(num) || num < min || num > max) {
      errors.push(`${label} must be a number between ${min} and ${max}.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an administrator source maintenance proposal (local review draft).
 */
export function validateAdminSourceUpdate(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Update payload must be an object.'] };
  }
  if (hasDisallowedUpload(input)) {
    errors.push('File uploads are not accepted in source maintenance records.');
  }
  if (!input.sourceId || typeof input.sourceId !== 'string' || !input.sourceId.trim()) {
    errors.push('Select an official source record to update.');
  }
  if (!ALLOWED_ADMIN_ACTIONS.includes(input.action)) {
    errors.push('Select a valid maintenance action.');
  }
  if (!input.reviewDate || !isValidIsoDate(input.reviewDate)) {
    errors.push('Provide a valid verification date (YYYY-MM-DD).');
  }
  if (input.proposedUrl && !isOfficialGovUrl(input.proposedUrl)) {
    errors.push('Replacement URL must use HTTPS on an official .gov.in or .nic.in domain.');
  }
  if (input.action === 'update_url' && !input.proposedUrl) {
    errors.push('Provide an official HTTPS .gov.in or .nic.in URL when using "Update official URL".');
  }
  const cleanNote = sanitizePlainText(input.note || '', { max: 1000 });
  if (cleanNote.length < 12) {
    errors.push('Add a concise verification note (at least 12 characters) explaining what was checked.');
  }
  const sensitive = findSensitiveDataCategories(cleanNote);
  if (sensitive.length > 0) {
    errors.push(
      `Verification note appears to contain sensitive data (${sensitive.join(', ')}). Remove personal details before saving.`,
    );
  }
  return { valid: errors.length === 0, errors };
}
