/**
 * Strict schemas and validators for the School Inclusion and Reasonable
 * Accommodation Request Guide (#7303).
 *
 * All validation is pure and deterministic — no network calls, no side effects.
 */

import { isSafeHttpsUrl, sanitizeText } from './privacy.js';

export const ALLOWED_DATA_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'missing',
];

export const ALLOWED_DATA_KINDS = [
  'official_reference',
  'illustrative_edge_case',
];

export const ALLOWED_GUIDANCE_LAYERS = [
  'statutory_policy',
  'board_guideline',
  'local_implementation',
];

export const ALLOWED_FOLLOW_UP_STAGES = [
  'preparing',
  'submitted_to_school',
  'meeting_requested',
  'written_response_awaited',
  'partial_or_denied',
  'escalated_block_district',
  'escalated_commission_board',
  'resolved_locally',
];

export const ALLOWED_CORRECTION_TYPES = [
  'broken_or_moved_link',
  'outdated_circular_or_date',
  'conflicting_local_rule',
  'missing_state_or_board_info',
  'accessibility_or_language_issue',
  'privacy_concern',
];

export const ALLOWED_CORRECTION_STATUSES = [
  'open',
  'under_review',
  'approved_local',
  'rejected_local',
];

export const ALLOWED_SUPPORT_DOMAINS = [
  'classroom_exam',
  'accessible_materials',
  'support_services',
  'admission_access',
  'escalation_grievance',
];

export const ALLOWED_SCHOOL_SYSTEMS = [
  'state_govt_aided',
  'cbse',
  'cisce',
  'nios',
  'private_recognized',
];

export const ALLOWED_STUDENT_STAGES = [
  'early_childhood',
  'primary',
  'upper_primary',
  'secondary',
  'senior_secondary',
];

export const ALLOWED_URGENCY_FLAGS = [
  'routine_planning',
  'upcoming_assessment',
  'material_delay',
  'admission_denial_or_exclusion',
  'safety_or_harassment_risk',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (not e.g. 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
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
 * Validates an official source / rule metadata record.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Source id is required.');
  }
  if (!sanitizeText(record.title || '', { max: 200 })) {
    errors.push('Source title is required.');
  }
  if (!sanitizeText(record.authority || '', { max: 200 })) {
    errors.push('Authority name is required.');
  }
  if (!sanitizeText(record.jurisdiction || '', { max: 120 })) {
    errors.push('Jurisdiction is required.');
  }
  if (!ALLOWED_DATA_STATUSES.includes(record.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(record.dataStatus)}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}.`);
  }
  if (!ALLOWED_GUIDANCE_LAYERS.includes(record.guidanceLayer)) {
    errors.push(`Invalid guidanceLayer: ${String(record.guidanceLayer)}.`);
  }
  if (record.url && !isSafeHttpsUrl(record.url)) {
    errors.push('Source URL must be a valid https:// URL without embedded credentials.');
  }
  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (record.expiresOn && !isValidIsoDate(record.expiresOn)) {
    errors.push('expiresOn must be a valid YYYY-MM-DD calendar date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates routing / intake selections made by a family.
 */
export function validateRoutingInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Routing selection is required.'] };
  }
  if (!input.stateCode || typeof input.stateCode !== 'string') {
    errors.push('Please select a State/UT (or "OTHER" for general guidance).');
  }
  if (!ALLOWED_SCHOOL_SYSTEMS.includes(input.schoolSystem)) {
    errors.push('Please select a valid school system / board.');
  }
  if (!ALLOWED_SUPPORT_DOMAINS.includes(input.supportDomain)) {
    errors.push('Please select a valid accommodation or support request type.');
  }
  if (!ALLOWED_STUDENT_STAGES.includes(input.studentStage)) {
    errors.push('Please select a valid grade / education stage.');
  }
  if (!ALLOWED_URGENCY_FLAGS.includes(input.urgency)) {
    errors.push('Please select a valid situation urgency.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a privacy-safe local follow-up log entry.
 */
export function validateFollowUpEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Follow-up entry must be an object.'] };
  }
  const summary = sanitizeText(entry.summary || '', { max: 240, multiline: false });
  if (summary.length < 5) {
    errors.push('Enter a short non-sensitive summary (at least 5 characters).');
  }
  if (!isValidIsoDate(entry.date)) {
    errors.push('Date must be a valid YYYY-MM-DD calendar date.');
  }
  if (!ALLOWED_FOLLOW_UP_STAGES.includes(entry.stage)) {
    errors.push('Select a valid follow-up stage.');
  }
  if (entry.nextFollowUpDate && !isValidIsoDate(entry.nextFollowUpDate)) {
    errors.push('Next follow-up date must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    entry.nextFollowUpDate &&
    isValidIsoDate(entry.date) &&
    isValidIsoDate(entry.nextFollowUpDate) &&
    entry.nextFollowUpDate < entry.date
  ) {
    errors.push('Next follow-up date cannot be earlier than the action date.');
  }
  const officeContacted = sanitizeText(entry.officeContacted || '', { max: 120, multiline: false });
  if (!officeContacted) {
    errors.push('Specify the office role contacted (e.g. "School Principal office", not a child name).');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen gap / source correction report draft.
 */
export function validateCorrectionReport(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Report data is required.'] };
  }
  if (!ALLOWED_CORRECTION_TYPES.includes(report.issueType)) {
    errors.push('Select a valid issue category.');
  }
  const description = sanitizeText(report.description || '', { max: 800 });
  if (description.length < 12) {
    errors.push('Describe the missing, broken, or conflicting guidance (at least 12 characters).');
  }
  if (report.officialUrl && !isSafeHttpsUrl(report.officialUrl)) {
    errors.push('Official reference URL must start with https:// and contain no credentials.');
  }
  if (report.reportedDate && !isValidIsoDate(report.reportedDate)) {
    errors.push('Reported date must be a valid YYYY-MM-DD calendar date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an administrator override update for a source record in local browser maintenance mode.
 */
export function validateAdminSourceUpdate(update) {
  const errors = [];
  if (!update || typeof update !== 'object') {
    return { valid: false, errors: ['Update payload is required.'] };
  }
  if (!ALLOWED_DATA_STATUSES.includes(update.dataStatus)) {
    errors.push('Select a valid verification status.');
  }
  if (update.lastVerifiedDate && !isValidIsoDate(update.lastVerifiedDate)) {
    errors.push('Last verified date must be a valid YYYY-MM-DD calendar date.');
  }
  if (update.expiresOn && !isValidIsoDate(update.expiresOn)) {
    errors.push('Expiry date must be a valid YYYY-MM-DD calendar date.');
  }
  if (update.url && !isSafeHttpsUrl(update.url)) {
    errors.push('Source URL must be a valid https:// URL without embedded credentials.');
  }
  const note = sanitizeText(update.verificationNote || '', { max: 300 });
  if (update.dataStatus !== 'verified' && note.length < 8) {
    errors.push('Add a short verification note (at least 8 characters) explaining why the status is not verified.');
  }
  return { valid: errors.length === 0, errors };
}
