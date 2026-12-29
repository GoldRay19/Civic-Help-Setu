/**
 * @file schema.js
 * @description Strict validation schemas and constants for the Disability
 * Assistive Device Scheme Assessment and Distribution Guide (#7294).
 */

export const FEATURE_ID = 'disability-assistive-device-scheme-guide';
export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;

export const ALLOWED_DATA_STATUSES = [
  'verified',
  'expired',
  'stale',
  'conflicting',
  'unavailable',
  'incomplete',
];

export const ALLOWED_DATA_KINDS = [
  'official_reference',
  'illustrative_edge_case',
  'local_draft_unverified',
];

export const ALLOWED_WORKFLOW_STAGES = [
  'discovery',
  'assessment',
  'eligibility',
  'authorised_channel',
  'distribution',
  'repair_support',
];

export const ALLOWED_DISABILITY_BENCHMARKS = [
  'yes_40_plus',
  'under_40',
  'assessment_pending',
  'unsure',
];

export const ALLOWED_UDID_STATUSES = [
  'has_udid_or_enrolment',
  'state_cert_only',
  'none_yet',
  'unsure',
];

export const ALLOWED_INCOME_SLABS = [
  'up_to_15000',
  '15001_to_22500',
  '22501_to_30000',
  'above_30000',
  'bpl_card_holder',
  'unsure',
];

export const ALLOWED_AGE_BANDS = [
  'under_12',
  '12_to_17',
  '18_to_59',
  '60_plus',
  'unsure',
];

export const ALLOWED_DEVICE_CATEGORIES = [
  'mobility',
  'hearing',
  'vision',
  'communication_cognitive',
  'daily_living',
  'unsure',
];

export const ALLOWED_FOLLOWUP_STAGES = [
  'exploring_schemes',
  'assessment_scheduled',
  'application_prepared',
  'camp_or_centre_visited',
  'awaiting_distribution',
  'device_received',
  'repair_or_warranty_enquiry',
  'grievance_escalated',
];

export const ALLOWED_SOURCE_ISSUES = [
  'expired_period',
  'broken_or_moved_link',
  'conflicting_rule',
  'outdated_fee_or_limit',
  'missing_local_office',
  'new_state_circular',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real ISO calendar date (YYYY-MM-DD).
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/**
 * Parses days between two valid ISO dates (referenceDate - targetDate).
 * Returns null if either date is missing or invalid.
 */
export function daysBetweenIsoDates(targetDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(targetDate) || !isValidIsoDate(referenceDate)) return null;
  const start = Date.parse(`${targetDate}T00:00:00Z`);
  const end = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.floor((end - start) / 86400000);
}

/**
 * Validates HTTPS-only URL syntax (no embedded credentials or non-HTTPS schemes).
 */
export function isStrictHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password || !parsed.hostname) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates an official source entry for catalog integrity and admin drafts.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!String(record.id || '').trim()) {
    errors.push('Source ID is required.');
  }
  if (!String(record.title || '').trim()) {
    errors.push('Source title is required.');
  }
  if (!String(record.authority || '').trim()) {
    errors.push('Issuing authority is required.');
  }
  if (!String(record.jurisdiction || '').trim()) {
    errors.push('Jurisdiction is required.');
  }
  if (!ALLOWED_DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`Data status must be one of: ${ALLOWED_DATA_STATUSES.join(', ')}.`);
  }
  if (record.dataKind && !ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Data kind must be one of: ${ALLOWED_DATA_KINDS.join(', ')}.`);
  }
  if (record.url && !isStrictHttpsUrl(record.url)) {
    errors.push('Official URL must use https:// with no embedded credentials.');
  }
  if (record.dataStatus === 'verified' && !isStrictHttpsUrl(record.url)) {
    errors.push('Verified sources must include a valid https:// official URL.');
  }
  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('Last-verified date must be a valid YYYY-MM-DD calendar date.');
  }
  if (record.dataStatus === 'verified' && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('Verified sources must include a valid last-verified date (YYYY-MM-DD).');
  }
  if (record.effectivePeriodEnd && !isValidIsoDate(record.effectivePeriodEnd)) {
    errors.push('Effective period end date must be a valid YYYY-MM-DD calendar date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates eligibility pre-check inputs (administrative rules only, non-medical).
 */
export function validateAssessmentInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Please complete the administrative pre-check form.' } };
  }
  if (!String(input.stateId || '').trim()) {
    errors.stateId = 'Select a state, Union Territory, or Outside India / Unsure.';
  }
  if (!ALLOWED_AGE_BANDS.includes(input.ageBand)) {
    errors.ageBand = 'Select an age band.';
  }
  if (!ALLOWED_DISABILITY_BENCHMARKS.includes(input.disabilityBenchmark)) {
    errors.disabilityBenchmark = 'Select a benchmark disability certification status.';
  }
  if (!ALLOWED_UDID_STATUSES.includes(input.udidStatus)) {
    errors.udidStatus = 'Select a UDID / certificate status.';
  }
  if (!ALLOWED_INCOME_SLABS.includes(input.incomeSlab)) {
    errors.incomeSlab = 'Select a monthly family income slab.';
  }
  if (!ALLOWED_DEVICE_CATEGORIES.includes(input.deviceCategory)) {
    errors.deviceCategory = 'Select a functional assistive device category.';
  }
  if (input.receivedSameDeviceBefore === 'yes') {
    if (!input.lastIssueDate) {
      errors.lastIssueDate = 'Enter the approximate previous issue date, or switch to Unsure.';
    } else if (!isValidIsoDate(input.lastIssueDate)) {
      errors.lastIssueDate = 'Enter a valid calendar date (YYYY-MM-DD).';
    } else if (
      isValidIsoDate(input.referenceDate || DEFAULT_REFERENCE_DATE) &&
      input.lastIssueDate > (input.referenceDate || DEFAULT_REFERENCE_DATE)
    ) {
      errors.lastIssueDate = 'Previous issue date cannot be in the future.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a privacy-safe local follow-up tracker entry.
 */
export function validateFollowUpEntry(entry, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Invalid follow-up entry.' } };
  }
  const label = String(entry.shortLabel || '').trim();
  if (label.length < 3) {
    errors.shortLabel = 'Enter a short non-identifying label (at least 3 characters).';
  }
  if (!ALLOWED_DEVICE_CATEGORIES.includes(entry.deviceCategory)) {
    errors.deviceCategory = 'Select a device category.';
  }
  if (!ALLOWED_FOLLOWUP_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid process stage.';
  }
  if (!entry.eventDate || !isValidIsoDate(entry.eventDate)) {
    errors.eventDate = 'Enter a valid date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && entry.eventDate > referenceDate) {
    errors.eventDate = 'Event date cannot be in the future.';
  }
  if (entry.nextFollowUpDate && !isValidIsoDate(entry.nextFollowUpDate)) {
    errors.nextFollowUpDate = 'Next follow-up date must be a valid YYYY-MM-DD date.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates an administrator / maintainer source-update draft.
 */
export function validateMaintenanceDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Invalid maintenance draft.' } };
  }
  if (!String(draft.targetSourceId || '').trim()) {
    errors.targetSourceId = 'Select an existing source ID or specify a new one.';
  }
  if (!ALLOWED_SOURCE_ISSUES.includes(draft.issueType)) {
    errors.issueType = 'Select the type of update or discrepancy.';
  }
  if (!String(draft.jurisdiction || '').trim()) {
    errors.jurisdiction = 'Jurisdiction is required for traceability.';
  }
  if (!String(draft.authority || '').trim()) {
    errors.authority = 'Issuing authority name is required.';
  }
  if (!ALLOWED_DATA_STATUSES.includes(draft.proposedStatus)) {
    errors.proposedStatus = 'Select a valid proposed verification status.';
  }
  if (draft.proposedUrl && !isStrictHttpsUrl(draft.proposedUrl)) {
    errors.proposedUrl = 'Proposed official URL must start with https:// and contain no credentials.';
  }
  if (draft.verifiedDate && !isValidIsoDate(draft.verifiedDate)) {
    errors.verifiedDate = 'Verification date must be a valid YYYY-MM-DD date.';
  }
  if (draft.proposedPeriodEnd && !isValidIsoDate(draft.proposedPeriodEnd)) {
    errors.proposedPeriodEnd = 'Effective period end date must be a valid YYYY-MM-DD date.';
  }
  if (draft.proposedStatus === 'verified') {
    if (!draft.proposedUrl || !isStrictHttpsUrl(draft.proposedUrl)) {
      errors.proposedUrl = 'A verified status requires a valid https:// official URL.';
    }
    if (!draft.verifiedDate || !isValidIsoDate(draft.verifiedDate)) {
      errors.verifiedDate = 'A verified status requires a valid verification date.';
    }
  }
  const summary = String(draft.summary || '').trim();
  if (summary.length < 10) {
    errors.summary = 'Provide at least 10 characters explaining what changed or needs review.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
