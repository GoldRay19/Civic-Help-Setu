/**
 * Strict runtime schemas and validators for the Road Accident Victim
 * Emergency Support and Compensation Navigator (#7288).
 */

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const SOURCE_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'missing_date',
  'missing_url',
]);

export const DATA_KINDS = Object.freeze(['official_reference', 'illustrative_edge_case']);

export const INCIDENT_TYPES = Object.freeze([
  'injury_non_grievous',
  'grievous_hurt',
  'fatal',
  'property_damage_only',
  'uncertain',
]);

export const VEHICLE_STATUSES = Object.freeze([
  'identified_insured',
  'identified_uninsured',
  'untraced_hit_and_run',
  'self_or_single_vehicle',
  'unknown',
]);

export const TRI_STATE_OPTIONS = Object.freeze(['yes', 'no', 'unknown']);

export const HOSPITAL_TYPES = Object.freeze([
  'designated_pm_jay',
  'non_designated',
  'unknown',
]);

export const EMERGENCY_SIGNALS = Object.freeze([
  'active_emergency',
  'stable_post_care',
  'unsure',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'broken_or_moved_link',
  'outdated_deadline_or_cap',
  'state_authority_change',
  'conflicting_official_guidance',
  'translation_or_clarity',
]);

/**
 * Checks whether a value is a real calendar date in YYYY-MM-DD format.
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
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
 * Validates an official source entry for provenance completeness.
 * @param {Record<string, unknown>} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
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
    errors.push('Missing jurisdiction scope.');
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}.`);
  }
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== '' && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (source.expiresOn && !isValidIsoDate(source.expiresOn)) {
    errors.push(`Invalid expiresOn date: ${String(source.expiresOn)}.`);
  }
  if (source.url && (typeof source.url !== 'string' || !/^https:\/\//i.test(source.url.trim()))) {
    errors.push('Official source URL must use HTTPS.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the user's scenario input before running pathway routing.
 * Keeps legal/medical fields optional and non-identifying.
 * @param {Record<string, unknown>} input
 * @param {string} [referenceDate] ISO YYYY-MM-DD used to flag future dates
 * @returns {{ valid: boolean, errors: string[], fieldErrors: Record<string, string> }}
 */
export function validateNavigatorInput(input, referenceDate = '') {
  const fieldErrors = {};
  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      errors: ['Scenario input is missing.'],
      fieldErrors: { general: 'Scenario input is missing.' },
    };
  }

  if (input.emergencySignal && !EMERGENCY_SIGNALS.includes(input.emergencySignal)) {
    fieldErrors.emergencySignal = 'Select a valid emergency status option.';
  }
  if (input.incidentType && !INCIDENT_TYPES.includes(input.incidentType)) {
    fieldErrors.incidentType = 'Select a valid injury / incident category.';
  }
  if (input.vehicleStatus && !VEHICLE_STATUSES.includes(input.vehicleStatus)) {
    fieldErrors.vehicleStatus = 'Select a valid vehicle identification status.';
  }
  if (input.employmentNexus && !TRI_STATE_OPTIONS.includes(input.employmentNexus)) {
    fieldErrors.employmentNexus = 'Select yes, no, or unknown for work-related travel.';
  }
  if (input.hospitalType && !HOSPITAL_TYPES.includes(input.hospitalType)) {
    fieldErrors.hospitalType = 'Select a valid hospital category.';
  }
  if (input.admittedWithin24h && !TRI_STATE_OPTIONS.includes(input.admittedWithin24h)) {
    fieldErrors.admittedWithin24h = 'Select yes, no, or unknown for admission within 24 hours.';
  }
  if (input.accidentDate) {
    if (!isValidIsoDate(input.accidentDate)) {
      fieldErrors.accidentDate = 'Enter a real calendar date in YYYY-MM-DD format (for example, 2026-12-20).';
    } else if (isValidIsoDate(referenceDate) && input.accidentDate > referenceDate) {
      fieldErrors.accidentDate = 'Accident date cannot be in the future relative to the reference date.';
    }
  }

  const errors = Object.values(fieldErrors);
  return { valid: errors.length === 0, errors, fieldErrors };
}

/**
 * Validates a local-only correction / source-gap draft.
 * @param {Record<string, unknown>} draft
 * @returns {{ valid: boolean, errors: string[], fieldErrors: Record<string, string> }}
 */
export function validateCorrectionDraft(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return {
      valid: false,
      errors: ['Correction draft is empty.'],
      fieldErrors: { general: 'Correction draft is empty.' },
    };
  }
  if (!CORRECTION_CATEGORIES.includes(draft.category)) {
    fieldErrors.category = 'Choose the type of data issue you spotted.';
  }
  const jurisdiction = typeof draft.jurisdiction === 'string' ? draft.jurisdiction.trim() : '';
  if (jurisdiction.length < 2) {
    fieldErrors.jurisdiction = 'Enter the affected State, UT, district, or "Pan-India".';
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 12) {
    fieldErrors.summary = 'Provide at least 12 characters explaining what appears outdated, broken, or conflicting.';
  } else if (summary.length > 1000) {
    fieldErrors.summary = 'Keep the summary under 1,000 characters.';
  }
  if (draft.officialUrl) {
    const url = String(draft.officialUrl).trim();
    if (url && !/^https:\/\/[^\s]+$/i.test(url)) {
      fieldErrors.officialUrl = 'Reference URL must start with https:// (leave blank if unavailable).';
    }
  }

  const errors = Object.values(fieldErrors);
  return { valid: errors.length === 0, errors, fieldErrors };
}
