/**
 * @file schema.js
 * @description Schema constants and strict runtime validators for the Public
 * Distribution System Portability and Ration Entitlement Dispute Assistant
 * (#6894). Pure JS with zero side effects or network calls.
 */

export const SCHEMA_VERSION = '1.0.0';
export const GUIDE_RULE_VERSION = '2026.12.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const MAX_LOCAL_RECORDS = 40;
export const MAX_NOTE_LENGTH = 500;

export const JURISDICTION_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
  'local_draft_unverified',
]);

export const PORTABILITY_MODES = Object.freeze([
  'intra_state',
  'inter_state',
  'non_portable_local',
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  'urban_ulb',
  'rural_panchayat',
]);

export const DISPUTE_SCENARIO_IDS = Object.freeze([
  'biometric_auth_failure',
  'portability_denied_at_fps',
  'partial_or_reduced_quota',
  'member_missing_or_ekyc_pending',
  'card_suspended_or_inactive',
  'overcharge_or_missing_receipt',
  'epos_offline_or_network_down',
  'home_delivery_or_nominee_access',
]);

export const CASE_STAGE_IDS = Object.freeze([
  'prepared_locally',
  'fps_slip_requested',
  'block_circle_raised',
  'dgro_filed',
  'sfsc_appeal_filed',
  'cpgrams_escalated',
  'resolved_verified',
  'unresolved_gap',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_link',
  'conflicting_rule',
  'missing_state_source',
  'wrong_authority',
  'status_or_process_change',
  'accessibility_or_clarity',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns whole days between two valid ISO dates (to - from).
 * Returns null if either input is not a valid calendar date.
 */
export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [fy, fm, fd] = fromDate.trim().split('-').map(Number);
  const [ty, tm, td] = toDate.trim().split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((toUtc - fromUtc) / 86_400_000);
}

/**
 * Validates a source record schema to detect missing authority, geography,
 * URL, verification date, or rule/notice version metadata.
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
  if (!JURISDICTION_TIERS.includes(source.jurisdictionTier)) {
    errors.push(`Invalid jurisdictionTier: ${String(source.jurisdictionTier)}.`);
  }
  if (!source.issuingAuthority || typeof source.issuingAuthority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!source.applicableGeography || typeof source.applicableGeography !== 'string') {
    errors.push('Missing applicable geography.');
  }
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') {
    errors.push('Missing rule or notice version.');
  }
  if (!DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}.`);
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}.`);
  }
  if (source.sourceUrl !== null && source.sourceUrl !== '') {
    if (typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://')) {
      errors.push('Source URL must use https:// when provided.');
    }
  }
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== '') {
    if (!isValidIsoDate(source.lastVerifiedDate)) {
      errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
    }
  }
  if (
    typeof source.freshnessWindowDays !== 'number' ||
    !Number.isFinite(source.freshnessWindowDays) ||
    source.freshnessWindowDays <= 0
  ) {
    errors.push('freshnessWindowDays must be a positive number.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the user's guided workflow configuration before generating a
 * jurisdiction route or draft. Never accepts identity numbers.
 */
export function validateWorkflowInput(input) {
  const fieldErrors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, fieldErrors: { form: 'Please complete the guided questions.' } };
  }
  if (!input.homeStateId || typeof input.homeStateId !== 'string') {
    fieldErrors.homeStateId = 'Select the home state or UT that issued the ration card.';
  }
  if (!PORTABILITY_MODES.includes(input.portabilityMode)) {
    fieldErrors.portabilityMode = 'Select whether you are using your home shop, another shop in the same state, or a shop in another state.';
  }
  if (input.portabilityMode === 'inter_state') {
    if (!input.destinationStateId || typeof input.destinationStateId !== 'string') {
      fieldErrors.destinationStateId = 'Select the destination state or UT where you are trying to collect ration.';
    } else if (input.destinationStateId === input.homeStateId) {
      fieldErrors.destinationStateId = 'For inter-state portability, choose a destination state different from the home state, or switch to intra-state mode.';
    }
  }
  if (!LOCAL_BODY_TYPES.includes(input.localBodyType)) {
    fieldErrors.localBodyType = 'Select whether the Fair Price Shop area is urban (municipal/ULB) or rural (Gram Panchayat/block).';
  }
  if (!DISPUTE_SCENARIO_IDS.includes(input.scenarioId)) {
    fieldErrors.scenarioId = 'Choose the situation that best matches your portability or entitlement issue.';
  }
  if (input.incidentDate && !isValidIsoDate(input.incidentDate)) {
    fieldErrors.incidentDate = 'Enter a valid calendar date in YYYY-MM-DD format (or leave blank).';
  }
  if (input.referenceDate && !isValidIsoDate(input.referenceDate)) {
    fieldErrors.referenceDate = 'Reference date must be a valid YYYY-MM-DD date.';
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/**
 * Validates a local follow-up chronology entry before storing locally.
 */
export function validateFollowUpEntry(entry, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const fieldErrors = {};
  const label = typeof entry?.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (!label || label.length < 3) {
    fieldErrors.shortLabel = 'Add a short non-sensitive label (at least 3 characters), e.g., "FPS visit - auth error".';
  } else if (label.length > 100) {
    fieldErrors.shortLabel = 'Keep the label under 100 characters.';
  }
  if (!CASE_STAGE_IDS.includes(entry?.stage)) {
    fieldErrors.stage = 'Select a valid process stage.';
  }
  if (!isValidIsoDate(entry?.eventDate)) {
    fieldErrors.eventDate = 'Enter a valid event date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate)) {
    const delta = daysBetweenIsoDates(referenceDate, entry.eventDate);
    if (delta !== null && delta > 1) {
      fieldErrors.eventDate = 'Event date cannot be in the future.';
    }
  }
  if (entry?.nextCheckDate && !isValidIsoDate(entry.nextCheckDate)) {
    fieldErrors.nextCheckDate = 'Next follow-up date must be a valid YYYY-MM-DD date or blank.';
  }
  if (typeof entry?.note === 'string' && entry.note.length > MAX_NOTE_LENGTH) {
    fieldErrors.note = `Keep notes under ${MAX_NOTE_LENGTH} characters.`;
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/**
 * Validates a sanitized source-correction report draft.
 */
export function validateCorrectionDraft(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Enter correction report details.' } };
  }
  if (!CORRECTION_ISSUE_TYPES.includes(draft.issueType)) {
    fieldErrors.issueType = 'Select what needs correction.';
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 15) {
    fieldErrors.summary = 'Describe the outdated, conflicting, or missing public detail in at least 15 characters (no personal data).';
  } else if (summary.length > 600) {
    fieldErrors.summary = 'Keep the summary under 600 characters.';
  }
  if (draft.suggestedUrl && draft.suggestedUrl.trim() !== '') {
    const trimmed = draft.suggestedUrl.trim();
    if (!trimmed.startsWith('https://')) {
      fieldErrors.suggestedUrl = 'Suggested official URL must start with https://.';
    }
  }
  if (draft.observedDate && !isValidIsoDate(draft.observedDate)) {
    fieldErrors.observedDate = 'Observed date must be YYYY-MM-DD or blank.';
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}
