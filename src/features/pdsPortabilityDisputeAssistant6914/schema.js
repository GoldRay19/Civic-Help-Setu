/**
 * @file schema.js
 * @description Runtime constants and strict validators for the PDS Portability
 * and Ration Entitlement Dispute Assistant (#6914).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const PORTABILITY_MODES = [
  'inter_state',
  'intra_state',
  'local_only',
];

export const LOCAL_BODY_TYPES = [
  'urban_ulb',
  'rural_panchayat',
  'unknown_local_body',
];

export const DISPUTE_SCENARIO_IDS = [
  'inter_state_denial',
  'intra_state_fps_switch',
  'biometric_epos_failure',
  'entitlement_short_weighing',
  'member_ekyc_mismatch',
  'inactive_deleted_card',
  'overcharging_no_receipt',
  'stalled_grievance_escalation',
];

export const CARD_CATEGORIES = [
  'aay',
  'phh',
  'state_non_nfsa',
  'unknown_card',
];

export const DATA_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
  'out_of_scope',
];

export const CORRECTION_ISSUE_TYPES = [
  'outdated_link',
  'conflicting_rule',
  'missing_state_profile',
  'wrong_authority',
  'accessibility_gap',
  'other',
];

export const FOLLOW_UP_STAGES = [
  'preparing',
  'fps_raised',
  'helpline_logged',
  'dgro_filed',
  'sfc_appeal',
  'resolved_locally',
];

/**
 * Validates strict ISO calendar dates (YYYY-MM-DD) including leap-year bounds.
 * Rejects impossible dates such as 2026-02-30.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

/**
 * Computes signed whole-day difference (toDateIso - fromDateIso).
 * Returns null if either date is invalid.
 */
export function diffDaysIso(fromDateIso, toDateIso) {
  if (!isValidIsoDate(fromDateIso) || !isValidIsoDate(toDateIso)) return null;
  const [fy, fm, fd] = fromDateIso.trim().split('-').map(Number);
  const [ty, tm, td] = toDateIso.trim().split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Validates an official source catalog record for required metadata fields.
 */
export function validateSourceRecord(record) {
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
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string') {
    errors.push('Missing issuingAuthority.');
  }
  if (!record.applicableGeography || typeof record.applicableGeography !== 'string') {
    errors.push('Missing applicableGeography.');
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (!DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(record.dataStatus)}.`);
  }
  if (
    record.lastVerifiedDate !== null &&
    !isValidIsoDate(record.lastVerifiedDate)
  ) {
    errors.push(`Invalid lastVerifiedDate: ${String(record.lastVerifiedDate)}.`);
  }
  if (
    typeof record.freshnessWindowDays !== 'number' ||
    !Number.isFinite(record.freshnessWindowDays) ||
    record.freshnessWindowDays <= 0
  ) {
    errors.push('freshnessWindowDays must be a positive number.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates user-supplied workflow inputs before computing plans.
 */
export function validateWorkflowInput(input, validStateIds = []) {
  const errors = [];
  const stateSet = new Set(validStateIds);

  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Workflow input must be an object.'] };
  }
  if (stateSet.size > 0 && !stateSet.has(input.homeStateId)) {
    errors.push('Select a supported home state/UT or the generic fallback.');
  }
  if (stateSet.size > 0 && !stateSet.has(input.destinationStateId)) {
    errors.push('Select a supported destination state/UT or the generic fallback.');
  }
  if (!PORTABILITY_MODES.includes(input.portabilityMode)) {
    errors.push('Select a valid portability mode.');
  }
  if (!LOCAL_BODY_TYPES.includes(input.localBodyType)) {
    errors.push('Select a valid local body type.');
  }
  if (!DISPUTE_SCENARIO_IDS.includes(input.scenarioId)) {
    errors.push('Select a valid dispute scenario.');
  }
  if (input.incidentDate && !isValidIsoDate(input.incidentDate)) {
    errors.push('Incident date must use YYYY-MM-DD format and be a real calendar date.');
  }
  if (input.referenceDate && !isValidIsoDate(input.referenceDate)) {
    errors.push('Reference date must use YYYY-MM-DD format and be a real calendar date.');
  }
  if (
    input.incidentDate &&
    input.referenceDate &&
    isValidIsoDate(input.incidentDate) &&
    isValidIsoDate(input.referenceDate) &&
    diffDaysIso(input.incidentDate, input.referenceDate) < 0
  ) {
    errors.push('Incident date cannot be in the future relative to the verification date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates entitlement baseline checker inputs.
 */
export function validateEntitlementInput(input) {
  const errors = [];
  if (!CARD_CATEGORIES.includes(input?.cardCategory)) {
    errors.push('Select a valid ration card category.');
  }
  const members = Number(input?.seededMembers);
  if (
    input?.cardCategory === 'phh' &&
    (!Number.isInteger(members) || members < 1 || members > 25)
  ) {
    errors.push('For PHH baseline checks, seeded household members must be a whole number from 1 to 25.');
  }
  if (
    input?.receivedKg !== '' &&
    input?.receivedKg !== null &&
    input?.receivedKg !== undefined
  ) {
    const kg = Number(input.receivedKg);
    if (!Number.isFinite(kg) || kg < 0 || kg > 500) {
      errors.push('Quantity received (kg) must be a number between 0 and 500.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local redacted follow-up entry.
 */
export function validateFollowUpEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Follow-up entry must be an object.'] };
  }
  if (!isValidIsoDate(entry.date)) {
    errors.push('Follow-up date must be a valid YYYY-MM-DD calendar date.');
  }
  if (!FOLLOW_UP_STAGES.includes(entry.stage)) {
    errors.push('Select a valid follow-up stage.');
  }
  if (typeof entry.summary !== 'string' || entry.summary.trim().length < 5) {
    errors.push('Enter a short non-sensitive summary (at least 5 characters).');
  }
  if (typeof entry.summary === 'string' && entry.summary.length > 300) {
    errors.push('Summary must be 300 characters or fewer.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a correction / data-gap report form before generating a local preview.
 */
export function validateCorrectionInput(input) {
  const errors = [];
  if (!CORRECTION_ISSUE_TYPES.includes(input?.issueType)) {
    errors.push('Select an issue type.');
  }
  if (typeof input?.geography !== 'string' || input.geography.trim().length < 2) {
    errors.push('Provide the affected state/UT or district scope.');
  }
  if (!isValidIsoDate(input?.observedDate)) {
    errors.push('Observed date must be a valid YYYY-MM-DD date.');
  }
  if (typeof input?.description !== 'string' || input.description.trim().length < 15) {
    errors.push('Describe the link issue, rule conflict, or gap in at least 15 characters.');
  }
  return { valid: errors.length === 0, errors };
}
