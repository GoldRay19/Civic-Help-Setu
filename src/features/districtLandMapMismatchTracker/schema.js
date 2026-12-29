/**
 * @file schema.js
 * @description Strict domain schemas, enums, constants, and validators for the
 * District Land Record Map Boundary Mismatch & Survey Request Case Tracker (#6453).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;
export const MAX_LOCAL_CASES = 30;
export const MAX_CHRONOLOGY_EVENTS = 25;
export const MAX_AREA_INPUT = 1_000_000;

export const NON_OWNERSHIP_SAFEGUARD =
  'Informational preparation guide only: Civic Help Setu does NOT verify land title, determine ownership or possession, establish lawful boundary lines, adjudicate encroachment, or submit official survey/correction applications.';

export const RECORD_LAYERS = Object.freeze([
  'textual_ror',
  'cadastral_map',
  'on_ground_boundary',
]);

export const DISCREPANCY_TYPES = Object.freeze([
  'area_mismatch_ror_vs_map',
  'digitisation_overlay_shift',
  'missing_subdivision_line',
  'old_new_survey_correlation',
  'on_ground_boundary_overlap',
  'public_feature_alignment',
  'clerical_spelling_or_parcel_error',
]);

export const LOCALITY_TIERS = Object.freeze([
  'rural_revenue_village',
  'urban_city_survey',
  'resurvey_settlement_block',
  'forest_riverine_fringe',
]);

export const DEPARTMENT_TRACKS = Object.freeze([
  'revenue_tehsil',
  'survey_settlement',
  'urban_cts',
  'district_collectorate',
]);

export const SERVICE_VARIATIONS = Object.freeze([
  'online_portal',
  'csc_lokseva',
  'in_person_record_room',
  'hybrid_survey_camp',
]);

export const SURVEY_STAGES = Object.freeze([
  'intake_certified_copies',
  'application_and_fee',
  'notice_to_adjoining_holders',
  'field_measurement_panchnama',
  'draft_map_objection_window',
  'final_order_or_escalation',
]);

export const SOURCE_TIERS = Object.freeze([
  'national_statute',
  'national_portal',
  'state_ror_portal',
  'state_map_portal',
  'state_survey_portal',
  'district_grievance',
]);

export const SOURCE_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const CHRONOLOGY_CATEGORIES = Object.freeze([
  'certified_copy_request',
  'survey_filing',
  'fee_receipt',
  'adjoining_notice',
  'field_measurement',
  'objection_submitted',
  'revenue_escalation',
  'office_order_note',
]);

export const AREA_UNITS = Object.freeze([
  'hectares',
  'acres',
  'gunthas',
  'sq_meters',
  'bigha_local',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates an ISO calendar date (`YYYY-MM-DD`).
 * Rejects impossible calendar dates such as `2026-02-30` or `2026-13-01`.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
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
 * Validates an official source entry shape and HTTPS URL constraint.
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
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction scope.');
  }
  if (!isOneOf(source.tier, SOURCE_TIERS)) errors.push('Invalid source tier.');
  if (
    source.sourceUrl &&
    (typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://'))
  ) {
    errors.push('Official source URL must use https://.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (source.effectiveFrom && !isValidIsoDate(source.effectiveFrom)) {
    errors.push('effectiveFrom must be a valid YYYY-MM-DD calendar date.');
  }
  if (source.dataStatus && !isOneOf(source.dataStatus, SOURCE_DATA_STATUSES)) {
    errors.push('Invalid source dataStatus.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs for comparing numeric area across textual RoR, cadastral map,
 * and field measurement without making legal boundary determinations.
 */
export function validateAreaComparisonInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Comparison input is required.'] };
  }
  if (!isOneOf(input.unit, AREA_UNITS)) {
    errors.push('Select a valid area measurement unit.');
  }

  const fields = [
    ['textualArea', 'Textual RoR recorded area'],
    ['mapArea', 'Cadastral map measured area'],
    ['observedFieldArea', 'Observed field estimate (optional)'],
  ];

  let populatedCount = 0;
  for (const [key, label] of fields) {
    const raw = input[key];
    if (raw === '' || raw === null || raw === undefined) continue;
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0 || num > MAX_AREA_INPUT) {
      errors.push(`${label} must be a positive number up to ${MAX_AREA_INPUT.toLocaleString('en-IN')}.`);
    } else {
      populatedCount += 1;
    }
  }

  if (populatedCount < 2) {
    errors.push('Enter at least two comparable figures (such as Textual RoR area and Map area) to review variance.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates user-entered survey / boundary mismatch case tracker records.
 */
export function validateSurveyCaseInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Case details are required.'] };
  }

  const label = typeof input.shortLabel === 'string' ? input.shortLabel.trim() : '';
  if (label.length < 3 || label.length > 100) {
    errors.push('Enter a short non-personal case label between 3 and 100 characters.');
  }

  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.push('Select a State or Union Territory.');
  }
  if (!isOneOf(input.localityTier, LOCALITY_TIERS)) {
    errors.push('Select a district/locality context.');
  }
  if (!isOneOf(input.departmentTrack, DEPARTMENT_TRACKS)) {
    errors.push('Select the responsible department track.');
  }
  if (!isOneOf(input.discrepancyType, DISCREPANCY_TYPES)) {
    errors.push('Select a discrepancy type.');
  }
  if (!isOneOf(input.surveyStage, SURVEY_STAGES)) {
    errors.push('Select a survey request stage.');
  }

  const districtArea = typeof input.districtAreaHint === 'string' ? input.districtAreaHint.trim() : '';
  if (districtArea.length < 2 || districtArea.length > 80) {
    errors.push('Enter a general district / tehsil / taluk label (2–80 characters; omit house/street addresses).');
  }

  const applied = typeof input.appliedDate === 'string' ? input.appliedDate.trim() : '';
  const nextAction = typeof input.nextActionDate === 'string' ? input.nextActionDate.trim() : '';

  if (applied && !isValidIsoDate(applied)) {
    errors.push('Application / notice date must be a valid YYYY-MM-DD calendar date.');
  }
  if (nextAction && !isValidIsoDate(nextAction)) {
    errors.push('Next follow-up / hearing date must be a valid YYYY-MM-DD calendar date.');
  }
  if (applied && nextAction && isValidIsoDate(applied) && isValidIsoDate(nextAction) && nextAction < applied) {
    errors.push('Next follow-up / hearing date cannot be earlier than the application or notice date.');
  }

  if (input.noPersonalDataConfirmed !== true) {
    errors.push('Confirm that real Aadhaar numbers, personal names, phone numbers, OTPs, and bank credentials are excluded.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local chronology milestone entry.
 */
export function validateChronologyMilestone(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Milestone details are required.'] };
  }
  const eventDate = typeof input.date === 'string' ? input.date.trim() : '';
  if (!isValidIsoDate(eventDate)) {
    errors.push('Milestone date must be a valid YYYY-MM-DD calendar date.');
  }
  if (!isOneOf(input.category, CHRONOLOGY_CATEGORIES)) {
    errors.push('Select a valid milestone category.');
  }
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 4 || summary.length > 180) {
    errors.push('Milestone summary must be between 4 and 180 characters.');
  }
  return { valid: errors.length === 0, errors };
}
