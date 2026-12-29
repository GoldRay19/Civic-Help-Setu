/**
 * @file schema.js
 * @description Strict validators and constants for the Public Utility
 * Right-of-Way (RoW) Damage Compensation Guide (#7313).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;
export const MAX_LOCAL_RECORDS = 50;

export const ALLOWED_DATA_STATUSES = [
  'verified',
  'stale',
  'expired',
  'conflicting',
  'unavailable',
  'unverified',
];

export const ALLOWED_DATA_KINDS = [
  'official_reference',
  'illustrative_edge_case',
  'local_draft_unverified',
];

export const ALLOWED_UTILITY_TYPES = [
  'telecom_ofc_tower',
  'electricity_transmission_hv',
  'electricity_distribution_lv',
  'petroleum_mineral_pipeline',
  'city_gas_distribution',
  'water_sewer_drainage',
  'highway_road_utility',
  'unknown_unmarked_work',
];

export const ALLOWED_DAMAGE_TYPES = [
  'property_structure',
  'crops_trees_land',
  'livelihood_shop_access',
  'public_access_street',
];

export const ALLOWED_LAND_TENURES = [
  'private_owned',
  'private_leased_tenant',
  'public_street_municipal',
  'highway_corridor',
  'agricultural_farmland',
  'unsure',
];

export const ALLOWED_CLAIM_STAGES = [
  'evidence_collected',
  'contractor_agency_identified',
  'restoration_requested',
  'formal_claim_filed',
  'authority_assessment_pending',
  'compensation_offered_or_disputed',
  'escalated_or_appeal',
  'closed_local_note',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian ISO calendar date (YYYY-MM-DD).
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Computes whole-day difference (referenceDate - targetDate).
 * Returns null if either date is invalid.
 */
export function daysBetweenIsoDates(targetDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(targetDate) || !isValidIsoDate(referenceDate)) return null;
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const msPerDay = 86400000;
  return Math.floor((Date.UTC(ry, rm - 1, rd) - Date.UTC(ty, tm - 1, td)) / msPerDay);
}

/**
 * Validates an official source entry from catalog.js.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing source jurisdiction.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing source authority.');
  }
  if (!ALLOWED_DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Unsupported dataStatus: ${String(source.dataStatus)}`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Unsupported dataKind: ${String(source.dataKind)}`);
  }
  if (source.url && (typeof source.url !== 'string' || !source.url.startsWith('https://'))) {
    errors.push('Source URL must be HTTPS.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs passed into the claim-routing resolver.
 */
export function validateRouteInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { general: 'Routing input must be an object.' } };
  }
  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.stateId = 'Select a state or Union Territory.';
  }
  if (!ALLOWED_UTILITY_TYPES.includes(input.utilityType)) {
    errors.utilityType = 'Select a valid utility work category.';
  }
  if (!ALLOWED_DAMAGE_TYPES.includes(input.damageType)) {
    errors.damageType = 'Select a valid damage category.';
  }
  if (!ALLOWED_LAND_TENURES.includes(input.landTenure)) {
    errors.landTenure = 'Select a valid land or property setting.';
  }
  if (input.referenceDate && !isValidIsoDate(input.referenceDate)) {
    errors.referenceDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates contractor / agency identification clue inputs.
 */
export function validateIdentificationInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { general: 'Identification input must be an object.' } };
  }
  if (typeof input.hasPermitBoard !== 'boolean') {
    errors.hasPermitBoard = 'Indicate whether a site permit board is visible.';
  }
  if (typeof input.hasMarkerPost !== 'boolean') {
    errors.hasMarkerPost = 'Indicate whether utility marker posts or cable tags are visible.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local follow-up case log entry before saving.
 */
export function validateFollowUpEntry(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { general: 'Follow-up entry must be an object.' } };
  }

  const label = typeof entry.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (label.length < 3 || label.length > 100) {
    errors.shortLabel = 'Use a short label between 3 and 100 characters (avoid personal names).';
  }

  if (!entry.stateId || typeof entry.stateId !== 'string') {
    errors.stateId = 'Select a jurisdiction.';
  }
  if (!ALLOWED_UTILITY_TYPES.includes(entry.utilityType)) {
    errors.utilityType = 'Select a valid utility type.';
  }
  if (!ALLOWED_DAMAGE_TYPES.includes(entry.damageType)) {
    errors.damageType = 'Select a valid damage type.';
  }
  if (!ALLOWED_CLAIM_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid follow-up stage.';
  }
  if (!isValidIsoDate(entry.incidentDate)) {
    errors.incidentDate = 'Enter a valid incident date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && entry.incidentDate > referenceDate) {
    errors.incidentDate = 'Incident date cannot be later than the reference date.';
  }

  if (entry.nextReviewDate && !isValidIsoDate(entry.nextReviewDate)) {
    errors.nextReviewDate = 'Next review date must be a valid YYYY-MM-DD date.';
  } else if (
    entry.nextReviewDate &&
    isValidIsoDate(entry.incidentDate) &&
    entry.nextReviewDate < entry.incidentDate
  ) {
    errors.nextReviewDate = 'Next review date cannot be earlier than the incident date.';
  }

  if (typeof entry.summaryNotes === 'string' && entry.summaryNotes.length > 600) {
    errors.summaryNotes = 'Keep summary notes under 600 characters.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a sanitized source-correction / gap report draft.
 */
export function validateCorrectionDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { general: 'Draft input must be an object.' } };
  }
  if (!draft.sourceId || typeof draft.sourceId !== 'string') {
    errors.sourceId = 'Choose the source or rule that needs review.';
  }
  if (!draft.issueType || !['broken_link', 'outdated_rule', 'conflicting_info', 'missing_state_detail'].includes(draft.issueType)) {
    errors.issueType = 'Select what kind of issue you noticed.';
  }
  const detail = typeof draft.details === 'string' ? draft.details.trim() : '';
  if (detail.length < 15 || detail.length > 600) {
    errors.details = 'Describe the issue in 15 to 600 characters (no personal data).';
  }
  if (draft.officialUrlHint) {
    if (typeof draft.officialUrlHint !== 'string' || !draft.officialUrlHint.startsWith('https://')) {
      errors.officialUrlHint = 'Official link suggestion must start with https://';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
