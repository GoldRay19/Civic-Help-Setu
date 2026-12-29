/**
 * @file schema.js
 * @description Constants, enums, and strict validators for the Property Registration
 * Appointment, Stamp Duty Reference and Document Defect Navigator (#6454).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;
export const MAX_LOCAL_PREP_ENTRIES = 40;
export const MAX_MONETARY_VALUE_INR = 10_000_000_000; // ₹1,000 crore sanity ceiling

export const GOVERNANCE_TIERS = Object.freeze([
  'national_statute',
  'national_platform',
  'state_igr',
  'district_sro',
  'local_body_revenue',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  national_statute: 'Central Statute / Tax Rule',
  national_platform: 'National Shared Portal (NGDRS / SHCIL)',
  state_igr: 'State Registration & Stamps Department (IGR)',
  district_sro: 'District Collector / Sub-Registrar Office (SRO)',
  local_body_revenue: 'Municipal / Revenue Mutation & Tax Authority',
});

export const LOCALITY_TIERS = Object.freeze([
  'municipal_corporation',
  'municipality_town',
  'rural_panchayat',
  'cantonment_or_special_zone',
]);

export const DEED_TYPES = Object.freeze([
  'sale_deed',
  'gift_family',
  'gift_non_family',
  'lease_long_term',
  'mortgage_equitable',
  'partition_release',
  'power_of_attorney',
]);

export const BUYER_PROFILES = Object.freeze([
  'standard_individual',
  'woman_sole_buyer',
  'joint_with_woman',
  'senior_citizen',
  'entity_or_nri',
]);

export const DEFECT_CATEGORIES = Object.freeze([
  'valuation_and_stamp',
  'title_and_encumbrance',
  'identity_and_witness',
  'local_noc_and_mutation',
  'execution_and_deadline',
]);

export const RECORD_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'expired',
  'missing',
  'conflicting',
  'unavailable',
  'superseded',
  'incomplete',
]);

export const APPOINTMENT_STAGES = Object.freeze([
  'pre_draft_review',
  'estamp_or_echallan_pending',
  'pre_registration_data_entry',
  'slot_ready_to_book',
  'post_registration_mutation_pending',
  'defect_cure_in_progress',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'broken_official_link',
  'outdated_stamp_rate_or_concession',
  'wrong_jurisdiction_or_portal',
  'missing_state_or_district_rule',
  'conflicting_official_notices',
  'accessibility_or_clarity_issue',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates an ISO calendar date string (`YYYY-MM-DD`).
 * Rejects impossible dates like `2026-02-30` or `2026-13-01`.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (year < 1850 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isOneOf(value, allowedList) {
  return typeof value === 'string' && allowedList.includes(value);
}

/**
 * Validates an official source entry shape and HTTPS URL safety.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!isOneOf(source.tier, GOVERNANCE_TIERS)) errors.push('Invalid governance tier.');
  if (
    source.sourceUrl &&
    (typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://'))
  ) {
    errors.push('Official source URL must use https://.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.effectiveFrom && !isValidIsoDate(source.effectiveFrom)) {
    errors.push('effectiveFrom must be a valid YYYY-MM-DD date.');
  }
  if (source.dataStatus && !isOneOf(source.dataStatus, RECORD_DATA_STATUSES)) {
    errors.push('Invalid source dataStatus.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs for the indicative stamp duty reference estimator.
 */
export function validateEstimateInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Calculator input must be an object.'] };
  }
  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.push('Select a State / Union Territory.');
  }
  if (!isOneOf(input.localityTier, LOCALITY_TIERS)) {
    errors.push('Select a valid locality / municipal tier.');
  }
  if (!isOneOf(input.deedType, DEED_TYPES)) {
    errors.push('Select a valid instrument / deed type.');
  }
  if (!isOneOf(input.buyerProfile, BUYER_PROFILES)) {
    errors.push('Select a valid buyer / ownership profile.');
  }

  const declared = Number(input.declaredConsideration);
  if (!Number.isFinite(declared) || declared <= 0 || declared > MAX_MONETARY_VALUE_INR) {
    errors.push('Declared consideration / property value must be greater than ₹0 and at most ₹1,000 crore.');
  }

  if (
    input.guidelineValue !== undefined &&
    input.guidelineValue !== '' &&
    input.guidelineValue !== null
  ) {
    const guideline = Number(input.guidelineValue);
    if (!Number.isFinite(guideline) || guideline < 0 || guideline > MAX_MONETARY_VALUE_INR) {
      errors.push('Circle / Ready Reckoner / Guideline value must be a non-negative number up to ₹1,000 crore.');
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local-only, privacy-safe appointment preparation record.
 */
export function validatePrepEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Preparation entry must be an object.'] };
  }
  const label = typeof entry.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (label.length < 3 || label.length > 100) {
    errors.push('Provide a short non-personal label between 3 and 100 characters.');
  }
  const sroHint = typeof entry.sroJurisdictionHint === 'string' ? entry.sroJurisdictionHint.trim() : '';
  if (sroHint.length < 2 || sroHint.length > 140) {
    errors.push('Provide a general district / SRO jurisdiction hint (avoid full street addresses).');
  }
  if (!entry.stateId || typeof entry.stateId !== 'string') {
    errors.push('Select a State / Union Territory.');
  }
  if (!isOneOf(entry.deedType, DEED_TYPES)) {
    errors.push('Select a valid deed type.');
  }
  if (!isOneOf(entry.stage, APPOINTMENT_STAGES)) {
    errors.push('Select a valid preparation stage.');
  }
  if (entry.executionDate && !isValidIsoDate(entry.executionDate)) {
    errors.push('Deed execution date must be a valid YYYY-MM-DD calendar date.');
  }
  if (entry.targetSlotDate && !isValidIsoDate(entry.targetSlotDate)) {
    errors.push('Target appointment date must be a valid YYYY-MM-DD calendar date.');
  }
  if (entry.noPersonalDataConfirmed !== true) {
    errors.push('Confirm that you did not include real Aadhaar, PAN, phone, or party names.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local-only source correction / stale-data report draft.
 */
export function validateCorrectionDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Correction draft must be an object.'] };
  }
  if (!isOneOf(draft.issueType, CORRECTION_ISSUE_TYPES)) {
    errors.push('Select a valid issue type.');
  }
  const note = typeof draft.note === 'string' ? draft.note.trim() : '';
  if (note.length < 10) {
    errors.push('Describe the outdated rule, broken link, or local difference (at least 10 characters).');
  }
  if (draft.officialUrl && !/^https:\/\/[^\s]+$/i.test(draft.officialUrl.trim())) {
    errors.push('Reference URL must start with https:// (leave blank if unavailable).');
  }
  return { valid: errors.length === 0, errors };
}
