/**
 * @file schema.js
 * @description Constants, enums, and strict validators for the Air Pollution
 * Industrial Emission Complaint and Monitoring Guide (#7316).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;
export const MAX_LOCAL_RECORDS = 50;

export const GOVERNANCE_TIERS = Object.freeze([
  'national',
  'regional_caqm',
  'state',
  'district',
  'local_body',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  national: 'National Statutory Body (CPCB / MoEFCC / NGT)',
  regional_caqm: 'Regional Airshed Authority (CAQM — NCR & Adjoining Areas)',
  state: 'State Pollution Control Board / PCC',
  district: 'District Administration / SPCB Regional Office',
  local_body: 'Urban Local Body / Industrial Estate Authority',
});

export const EMISSION_CATEGORIES = Object.freeze([
  'stack_plume',
  'chemical_gas_release',
  'fugitive_dust',
  'kiln_boiler_fuel',
  'open_industrial_waste',
  'monitoring_disclosure_gap',
]);

export const FACILITY_SCALES = Object.freeze([
  'red_17_category',
  'orange_general',
  'green_white_small',
  'unknown_facility',
]);

export const MONITORING_SOURCE_TYPES = Object.freeze([
  'visual_plume',
  'low_cost_sensor',
  'namp_manual',
  'caaqms',
  'ocems_stack',
  'official_inspection_report',
]);

export const MONITORING_QUALITY_STATES = Object.freeze([
  'valid_calibrated',
  'uncalibrated_or_indicative',
  'maintenance_or_offline',
  'missing_metadata',
  'conflicting_readings',
  'stale_expired',
]);

export const CLASSIFICATION_OUTCOMES = Object.freeze([
  'observation_only',
  'indicative_signal',
  'data_gap_or_conflict',
  'regulator_verified_violation',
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

export const FOLLOW_UP_STAGES = Object.freeze([
  'pre_report_observation',
  'draft_prepared',
  'filed_externally',
  'inspection_pending',
  'monitoring_or_sample_review',
  'action_taken_disclosed',
  'escalated',
  'closed_by_authority',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'broken_official_link',
  'outdated_rule_or_standard',
  'wrong_jurisdiction_routing',
  'missing_state_portal',
  'conflicting_source_data',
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
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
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
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing issuing authority.');
  if (!isOneOf(source.tier, GOVERNANCE_TIERS)) errors.push('Invalid governance tier.');
  if (source.sourceUrl && (typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://'))) {
    errors.push('Official source URL must use https://.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.dataStatus && !isOneOf(source.dataStatus, RECORD_DATA_STATUSES)) {
    errors.push('Invalid source dataStatus.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs to the Observation vs Verified Violation classifier.
 */
export function validateMonitoringCheckInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Monitoring check input must be an object.'] };
  }
  if (!isOneOf(input.sourceType, MONITORING_SOURCE_TYPES)) {
    errors.push('Select a valid monitoring or observation source type.');
  }
  if (!isOneOf(input.qualityState, MONITORING_QUALITY_STATES)) {
    errors.push('Select a valid data quality / calibration status.');
  }
  if (input.readingValue !== undefined && input.readingValue !== '' && input.readingValue !== null) {
    const num = Number(input.readingValue);
    if (!Number.isFinite(num) || num < 0 || num > 10000) {
      errors.push('Reading value must be a finite number between 0 and 10,000.');
    }
  }
  if (input.sampleDate && !isValidIsoDate(input.sampleDate)) {
    errors.push('Sample / observation date must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a privacy-safe local follow-up / complaint preparation note.
 */
export function validateFollowUpEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'] };
  }
  const title = typeof entry.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (title.length < 3) {
    errors.push('Provide a short non-personal label (at least 3 characters).');
  }
  if (title.length > 100) {
    errors.push('Short label must be 100 characters or fewer.');
  }
  const area = typeof entry.areaHint === 'string' ? entry.areaHint.trim() : '';
  if (area.length < 2) {
    errors.push('Provide a general area / industrial zone hint (avoid street or house numbers).');
  }
  if (!isOneOf(entry.emissionCategory, EMISSION_CATEGORIES)) {
    errors.push('Select a valid emission category.');
  }
  if (!entry.stateId || typeof entry.stateId !== 'string') {
    errors.push('Select a valid state / UT jurisdiction.');
  }
  if (!isOneOf(entry.stage, FOLLOW_UP_STAGES)) {
    errors.push('Select a valid follow-up stage.');
  }
  if (entry.observedDate && !isValidIsoDate(entry.observedDate)) {
    errors.push('Observation date must be a valid YYYY-MM-DD date.');
  }
  if (entry.nextReviewDate && !isValidIsoDate(entry.nextReviewDate)) {
    errors.push('Next review date must be a valid YYYY-MM-DD date.');
  }
  if (entry.safePublicVantage !== true) {
    errors.push('Confirm the observation was made safely from a public vantage point (no trespassing).');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local-only source correction / staleness report draft.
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
    errors.push('Describe the gap, outdated link, or conflict (at least 10 characters).');
  }
  if (draft.officialUrl && !/^https:\/\/[^\s]+$/i.test(draft.officialUrl.trim())) {
    errors.push('Reference URL must start with https:// (leave blank if unavailable).');
  }
  return { valid: errors.length === 0, errors };
}
