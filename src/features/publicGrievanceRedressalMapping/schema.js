/**
 * @file schema.js
 * @description Validation schemas, constants, and provenance checks for the
 * Public Grievance Redressal Escalation and Department Mapping Engine (#7307).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;

export const DATA_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'superseded',
];

export const LOCALITY_TYPES = [
  'urban_ulb',
  'rural_panchayat',
  'cantonment',
  'industrial_estate',
  'unmapped',
];

export const PRIOR_FILING_STATUSES = [
  'not_filed',
  'pending_within_window',
  'overdue_no_response',
  'unsatisfactory_closure',
  'wrong_department_closed',
];

export const FOLLOWUP_STAGES = [
  'preparing',
  'submitted_official_portal',
  'acknowledgement_noted',
  'pending_beyond_window',
  'escalated_level_2',
  'escalated_level_3',
  'closed_unsatisfied',
  'resolved',
];

export const ALLOWED_SEMVER = /^v?\d+\.\d+\.\d+$/;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates strict YYYY-MM-DD calendar date (rejects 2026-02-30, 2026-13-01, etc.).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns whole days between `earlierIso` and `laterIso` (positive if later > earlier).
 * Returns null if either date is invalid.
 */
export function daysBetweenIsoDates(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / 86400000);
}

/**
 * Validates HTTPS-only URL syntax with no embedded credentials.
 */
export function isStrictHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return (
      parsed.protocol === 'https:' &&
      Boolean(parsed.hostname) &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

/**
 * Validates an official source provenance record.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string' || !source.id.trim()) {
    errors.push('Source id is required.');
  }
  if (!source.title || typeof source.title !== 'string' || !source.title.trim()) {
    errors.push('Source title is required.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string' || !source.jurisdiction.trim()) {
    errors.push('Jurisdiction is required for every official source.');
  }
  if (!DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus "${source.dataStatus}".`);
  }
  if (source.dataStatus === 'verified') {
    if (!isStrictHttpsUrl(source.url)) {
      errors.push('Verified sources must include a valid https:// official URL.');
    }
    if (!isValidIsoDate(source.lastVerifiedDate)) {
      errors.push('Verified sources must include a valid YYYY-MM-DD lastVerifiedDate.');
    }
  } else if (source.url && !isStrictHttpsUrl(source.url)) {
    errors.push('When provided, source URL must use https:// without embedded credentials.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates citizen intake form input before running the routing engine.
 */
export function validateComplaintIntake(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Complaint details are missing.' } };
  }
  if (!input.stateId || typeof input.stateId !== 'string' || !input.stateId.trim()) {
    errors.stateId = 'Select a state, union territory, or unmapped jurisdiction.';
  }
  if (!LOCALITY_TYPES.includes(input.localityType)) {
    errors.localityType = 'Select a valid locality type (Urban, Rural, Cantonment, Industrial, or Unmapped).';
  }
  if (!input.categoryId || typeof input.categoryId !== 'string' || !input.categoryId.trim()) {
    errors.categoryId = 'Select a complaint category or use the text classifier.';
  }
  if (input.priorFilingStatus && !PRIOR_FILING_STATUSES.includes(input.priorFilingStatus)) {
    errors.priorFilingStatus = 'Select a valid prior filing status.';
  }
  if (
    input.daysSinceFiled !== '' &&
    input.daysSinceFiled !== null &&
    input.daysSinceFiled !== undefined
  ) {
    const num = Number(input.daysSinceFiled);
    if (!Number.isFinite(num) || num < 0 || num > 3650 || !Number.isInteger(num)) {
      errors.daysSinceFiled = 'Enter a whole number of days between 0 and 3650.';
    }
  }
  if (typeof input.description === 'string' && input.description.length > 1000) {
    errors.description = 'Keep the complaint summary under 1000 characters.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local follow-up log entry.
 */
export function validateFollowUpEntry(entry) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Follow-up entry is invalid.' } };
  }
  if (!entry.title || !String(entry.title).trim()) {
    errors.title = 'Enter a short non-personal title for this follow-up.';
  }
  if (!isValidIsoDate(entry.date)) {
    errors.date = 'Enter a valid date in YYYY-MM-DD format.';
  }
  if (!FOLLOWUP_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid follow-up stage.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates an administrator mapping rule submission or update.
 * Strictly blocks marking a rule "verified" without official HTTPS URL,
 * jurisdiction, authority name, and valid lastVerifiedDate.
 */
export function validateAdminMappingRule(rule) {
  const errors = {};
  if (!rule || typeof rule !== 'object') {
    return { valid: false, errors: { form: 'Mapping rule payload is invalid.' } };
  }
  if (!rule.id || !/^[a-z0-9][a-z0-9-_]{2,64}$/.test(String(rule.id).trim())) {
    errors.id = 'Rule ID must be 3–65 lowercase alphanumeric characters, hyphens, or underscores.';
  }
  if (!rule.categoryId || !String(rule.categoryId).trim()) {
    errors.categoryId = 'Select a complaint category.';
  }
  if (!rule.stateId || !String(rule.stateId).trim()) {
    errors.stateId = 'Select a state/UT or "*" for national fallback.';
  }
  if (!Array.isArray(rule.localityTypes) || rule.localityTypes.length === 0) {
    errors.localityTypes = 'Select at least one locality type.';
  } else if (rule.localityTypes.some((loc) => !LOCALITY_TYPES.includes(loc))) {
    errors.localityTypes = 'Locality list contains an unsupported locality type.';
  }
  if (!rule.department || String(rule.department).trim().length < 3) {
    errors.department = 'Enter the responsible department name (min 3 characters).';
  }
  if (!rule.localAuthority || String(rule.localAuthority).trim().length < 3) {
    errors.localAuthority = 'Enter the local authority or office role (min 3 characters).';
  }
  if (!rule.jurisdiction || String(rule.jurisdiction).trim().length < 3) {
    errors.jurisdiction = 'Specify the exact jurisdiction label.';
  }
  if (!DATA_STATUSES.includes(rule.dataStatus)) {
    errors.dataStatus = 'Select a valid verification status.';
  }
  if (rule.dataStatus === 'verified') {
    if (!isStrictHttpsUrl(rule.portalUrl)) {
      errors.portalUrl = 'Verified rules must provide an official https:// portal URL.';
    }
    if (!isStrictHttpsUrl(rule.sourceUrl)) {
      errors.sourceUrl = 'Verified rules must link to an official https:// source URL.';
    }
    if (!isValidIsoDate(rule.lastVerifiedDate)) {
      errors.lastVerifiedDate = 'Verified rules must provide a valid YYYY-MM-DD last-verified date.';
    }
  } else {
    if (rule.portalUrl && !isStrictHttpsUrl(rule.portalUrl)) {
      errors.portalUrl = 'Portal URL must use https:// without embedded credentials.';
    }
    if (rule.sourceUrl && !isStrictHttpsUrl(rule.sourceUrl)) {
      errors.sourceUrl = 'Source URL must use https:// without embedded credentials.';
    }
    if (rule.lastVerifiedDate && !isValidIsoDate(rule.lastVerifiedDate)) {
      errors.lastVerifiedDate = 'Use YYYY-MM-DD format for last-verified date.';
    }
  }
  if (!rule.changeNote || String(rule.changeNote).trim().length < 8) {
    errors.changeNote = 'Provide a brief change reason (at least 8 characters) for version history.';
  }
  if (rule.expectedVersion && !ALLOWED_SEMVER.test(String(rule.expectedVersion).trim())) {
    errors.expectedVersion = 'Version must follow semantic format (e.g., 2.2.0).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
