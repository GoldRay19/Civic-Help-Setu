/**
 * @file schema.js
 * @description Strict schema definitions and validators for the University Examination Result
 * Revaluation and Grievance Workflow (#7301).
 */

export const TRACK_IDS = Object.freeze([
  'revaluation',
  'scrutiny',
  'answer_script_access',
  'result_correction',
  'university_grievance',
]);

export const JURISDICTION_IDS = Object.freeze([
  'CENTRAL_UNIV',
  'DU',
  'BHU',
  'IGNOU',
  'MU',
  'SPPU',
  'ANNA_UNIV',
  'VTU',
  'AUTONOMOUS',
  'PRIVATE_DEEMED',
  'OTHER',
]);

export const DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'missing',
  'conflicting',
  'expired',
  'unavailable',
]);

export const PROGRAM_LEVELS = Object.freeze([
  'undergraduate',
  'postgraduate',
  'professional_technical',
  'distance_open',
]);

export const PAPER_TYPES = Object.freeze([
  'theory',
  'practical_viva',
  'internal_assessment',
  'project_dissertation',
]);

export const STUDENT_MODES = Object.freeze([
  'regular_affiliated',
  'university_dept',
  'private_external',
]);

export const PREREQUISITE_STATUSES = Object.freeze([
  'not_checked',
  'obtained',
  'not_offered',
  'required_pending',
]);

export const WINDOW_STATUSES = Object.freeze([
  'open_verified',
  'unknown_check_circular',
  'missed_expired',
]);

export const DISPUTE_TYPES = Object.freeze([
  'none',
  'totalling_mismatch',
  'unassessed_answer',
  'absent_despite_present',
  'name_metadata_error',
  'delayed_result',
]);

export const FOLLOW_UP_OUTCOMES = Object.freeze([
  'planned',
  'submitted',
  'awaiting_script',
  'fee_receipt_saved',
  'escalated',
  'resolved_note',
]);

export const GAP_REPORT_CATEGORIES = Object.freeze([
  'calendar_update',
  'fee_source',
  'broken_link',
  'eligibility_rule',
  'conflicting_notice',
  'missing_institution',
]);

export const GAP_REPORT_REVIEW_STATES = Object.freeze([
  'pending',
  'verified_for_pr',
  'needs_source',
  'dismissed',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian calendar ISO date (YYYY-MM-DD).
 * Rejects impossible dates like 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses an ISO date string into UTC epoch milliseconds, or returns null when invalid.
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.trim().split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Validates HTTPS-only URLs without credentials or control characters.
 */
export function isValidHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password || !parsed.hostname) return false;
    return parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function validateRoutingInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Routing configuration must be an object.' } };
  }
  if (!TRACK_IDS.includes(input.track)) {
    errors.track = 'Select a valid workflow track.';
  }
  if (!JURISDICTION_IDS.includes(input.jurisdiction)) {
    errors.jurisdiction = 'Select a valid university or jurisdiction profile.';
  }
  if (!PROGRAM_LEVELS.includes(input.programLevel)) {
    errors.programLevel = 'Select a valid programme level.';
  }
  if (!PAPER_TYPES.includes(input.paperType)) {
    errors.paperType = 'Select a valid paper or component type.';
  }
  if (!STUDENT_MODES.includes(input.studentMode)) {
    errors.studentMode = 'Select a valid candidate mode.';
  }
  if (!PREREQUISITE_STATUSES.includes(input.scriptPrerequisiteStatus)) {
    errors.scriptPrerequisiteStatus = 'Select answer-script prerequisite status.';
  }
  if (!WINDOW_STATUSES.includes(input.windowStatus)) {
    errors.windowStatus = 'Select application window status.';
  }
  if (!DISPUTE_TYPES.includes(input.disputeType)) {
    errors.disputeType = 'Select a valid issue or dispute type.';
  }
  if (input.resultDeclaredDate && !isValidIsoDate(input.resultDeclaredDate)) {
    errors.resultDeclaredDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateFollowUpEntry(entry) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Follow-up log entry must be an object.' } };
  }
  const date = typeof entry.date === 'string' ? entry.date.trim() : '';
  const channel = typeof entry.channel === 'string' ? entry.channel.trim() : '';
  const summary = typeof entry.summary === 'string' ? entry.summary.trim() : '';

  if (!isValidIsoDate(date)) {
    errors.date = 'Provide a valid calendar date (YYYY-MM-DD).';
  }
  if (channel.length < 2 || channel.length > 80) {
    errors.channel = 'Enter the office or portal name (2–80 characters).';
  }
  if (summary.length < 5 || summary.length > 500) {
    errors.summary = 'Write a brief non-personal status note (5–500 characters).';
  }
  if (!FOLLOW_UP_OUTCOMES.includes(entry.outcome)) {
    errors.outcome = 'Select a valid follow-up stage.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateGapReport(report) {
  const errors = {};
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: { form: 'Gap report must be an object.' } };
  }
  if (!JURISDICTION_IDS.includes(report.jurisdiction)) {
    errors.jurisdiction = 'Select a valid jurisdiction or university profile.';
  }
  if (!GAP_REPORT_CATEGORIES.includes(report.category)) {
    errors.category = 'Select what needs updating.';
  }
  const note = typeof report.note === 'string' ? report.note.trim() : '';
  if (note.length < 10 || note.length > 600) {
    errors.note = 'Describe the calendar, fee, or rule discrepancy (10–600 characters).';
  }
  const suggestedUrl = typeof report.suggestedUrl === 'string' ? report.suggestedUrl.trim() : '';
  if (suggestedUrl && !isValidHttpsUrl(suggestedUrl)) {
    errors.suggestedUrl = 'Official reference URL must use https:// with a valid hostname.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAdminOverride(override) {
  const errors = {};
  if (!override || typeof override !== 'object') {
    return { valid: false, errors: { form: 'Override payload must be an object.' } };
  }
  const sourceId = typeof override.sourceId === 'string' ? override.sourceId.trim() : '';
  if (!sourceId) {
    errors.sourceId = 'Choose a source or calendar record to update.';
  }
  if (!DATA_STATUSES.includes(override.dataStatus)) {
    errors.dataStatus = 'Select a valid verification status.';
  }
  const url = typeof override.url === 'string' ? override.url.trim() : '';
  if (override.dataStatus !== 'missing' && url && !isValidHttpsUrl(url)) {
    errors.url = 'Source URL must be a valid https:// address without credentials.';
  }
  if (override.dataStatus === 'verified' && !url) {
    errors.url = 'A verified record must link to an official https:// URL.';
  }
  const lastVerifiedDate =
    typeof override.lastVerifiedDate === 'string' ? override.lastVerifiedDate.trim() : '';
  if (override.dataStatus === 'verified' && !isValidIsoDate(lastVerifiedDate)) {
    errors.lastVerifiedDate = 'Enter a valid last-verified ISO date (YYYY-MM-DD).';
  } else if (lastVerifiedDate && !isValidIsoDate(lastVerifiedDate)) {
    errors.lastVerifiedDate = 'Last-verified date must be a valid ISO date (YYYY-MM-DD).';
  }
  const expiresOn = typeof override.expiresOn === 'string' ? override.expiresOn.trim() : '';
  if (expiresOn && !isValidIsoDate(expiresOn)) {
    errors.expiresOn = 'Expiry date must be a valid ISO date (YYYY-MM-DD).';
  }
  const cycleLabel = typeof override.cycleLabel === 'string' ? override.cycleLabel.trim() : '';
  if (cycleLabel.length > 100) {
    errors.cycleLabel = 'Exam cycle label must be 100 characters or fewer.';
  }
  const feePolicyNote =
    typeof override.feePolicyNote === 'string' ? override.feePolicyNote.trim() : '';
  if (feePolicyNote.length > 320) {
    errors.feePolicyNote = 'Fee source note must be 320 characters or fewer.';
  }
  const deadlineNote =
    typeof override.deadlineNote === 'string' ? override.deadlineNote.trim() : '';
  if (deadlineNote.length > 320) {
    errors.deadlineNote = 'Deadline/calendar note must be 320 characters or fewer.';
  }
  const changeNote = typeof override.changeNote === 'string' ? override.changeNote.trim() : '';
  if (changeNote.length < 5 || changeNote.length > 240) {
    errors.changeNote = 'Provide a short audit verification note (5–240 characters).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
