/**
 * @file schema.js
 * @description Strict validators and constants for the PDS Ration Portability
 * and Entitlement Dispute Assistant (#7274).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const SCHEMA_VERSION = '1.0.0';

export const ALLOWED_ISSUE_TYPES = [
  'portability',
  'member_seeding',
  'entitlement_mismatch',
  'biometric_failure',
  'dealer_complaint',
  'grievance_escalation',
];

export const ALLOWED_CARD_CATEGORIES = [
  'aay',
  'phh',
  'state_non_nfsa',
  'unknown',
];

export const ALLOWED_SOURCE_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'unavailable',
  'expired',
  'missing',
  'out_of_scope',
];

export const ALLOWED_FRESHNESS_TIERS = [
  'epos_portal',
  'state_portal',
  'helpline',
  'statutory',
];

export const ALLOWED_FOLLOWUP_STAGES = [
  'draft_prepared',
  'fps_register_recorded',
  'supply_office_submitted',
  'dgro_filed',
  'sfc_appealed',
  'cpgrams_sent',
  'resolved_verified',
];

export const ALLOWED_CORRECTION_REASONS = [
  'broken_link',
  'outdated_policy',
  'conflicting_helpline',
  'state_entitlement_mismatch',
  'missing_offline_option',
  'translation_issue',
  'other',
];

export const FRESHNESS_WINDOW_DAYS = {
  epos_portal: 30,
  state_portal: 60,
  helpline: 90,
  statutory: 180,
};

/**
 * Validates strict YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses a valid ISO date string into UTC epoch milliseconds, or returns null.
 */
export function parseIsoDateMs(value) {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Validates an official source entry in catalog.js.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Source id is required.');
  }
  if (!record.title || typeof record.title !== 'string') {
    errors.push('Source title is required.');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string') {
    errors.push('issuingAuthority is required.');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('jurisdiction is required.');
  }
  if (!ALLOWED_SOURCE_STATUSES.includes(record.status)) {
    errors.push(`Invalid source status: ${String(record.status)}`);
  }
  if (!ALLOWED_FRESHNESS_TIERS.includes(record.freshnessTier)) {
    errors.push(`Invalid freshnessTier: ${String(record.freshnessTier)}`);
  }
  if (record.url !== null && record.url !== '') {
    if (typeof record.url !== 'string' || !record.url.startsWith('https://')) {
      errors.push('Source url must be an HTTPS URL or null when unavailable.');
    }
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (record.publicationDate !== null && !isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be a valid YYYY-MM-DD date or null.');
  }
  if (record.expiresOn !== null && record.expiresOn !== undefined && !isValidIsoDate(record.expiresOn)) {
    errors.push('expiresOn must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs for the Entitlement Verification Safeguard checker.
 */
export function validateEntitlementCheckInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Entitlement check inputs are missing.' } };
  }
  if (!ALLOWED_CARD_CATEGORIES.includes(input.cardCategory)) {
    errors.cardCategory = 'Select a valid ration card category.';
  }
  if (input.cardCategory === 'phh') {
    const count = Number(input.memberCount);
    if (!Number.isInteger(count) || count < 1 || count > 30) {
      errors.memberCount = 'Enter a whole number of seeded PHH members between 1 and 30.';
    }
  }
  if (input.receivedKg !== '' && input.receivedKg !== null && input.receivedKg !== undefined) {
    const received = Number(input.receivedKg);
    if (!Number.isFinite(received) || received < 0 || received > 500) {
      errors.receivedKg = 'Enter received foodgrain quantity between 0 and 500 kg.';
    }
  }
  if (input.amountChargedInr !== '' && input.amountChargedInr !== null && input.amountChargedInr !== undefined) {
    const amount = Number(input.amountChargedInr);
    if (!Number.isFinite(amount) || amount < 0 || amount > 10000) {
      errors.amountChargedInr = 'Enter amount charged between 0 and 10,000 INR.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local follow-up chronology entry (never stores PII).
 */
export function validateFollowUpEntry(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Follow-up entry is missing.' } };
  }
  const label = typeof entry.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (label.length < 3 || label.length > 100) {
    errors.shortLabel = 'Enter a short non-personal label (3–100 characters).';
  }
  if (!ALLOWED_ISSUE_TYPES.includes(entry.issueType)) {
    errors.issueType = 'Select a valid issue type.';
  }
  if (!ALLOWED_FOLLOWUP_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid follow-up stage.';
  }
  if (!isValidIsoDate(entry.incidentDate)) {
    errors.incidentDate = 'Enter a valid incident date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && entry.incidentDate > referenceDate) {
    errors.incidentDate = 'Incident date cannot be in the future relative to the reference date.';
  }
  if (entry.nextActionDate) {
    if (!isValidIsoDate(entry.nextActionDate)) {
      errors.nextActionDate = 'Next review date must be a valid YYYY-MM-DD date.';
    } else if (isValidIsoDate(entry.incidentDate) && entry.nextActionDate < entry.incidentDate) {
      errors.nextActionDate = 'Next review date cannot be earlier than the incident date.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a zero-PII source gap or correction draft.
 */
export function validateCorrectionReport(report) {
  const errors = {};
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: { form: 'Correction draft is missing.' } };
  }
  if (!ALLOWED_CORRECTION_REASONS.includes(report.reason)) {
    errors.reason = 'Choose a correction reason.';
  }
  const summary = typeof report.summary === 'string' ? report.summary.trim() : '';
  if (summary.length < 15 || summary.length > 600) {
    errors.summary = 'Describe the gap or discrepancy in 15–600 characters without personal data.';
  }
  if (report.officialUrl) {
    if (typeof report.officialUrl !== 'string' || !report.officialUrl.trim().startsWith('https://')) {
      errors.officialUrl = 'Provide an HTTPS official URL or leave blank.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
