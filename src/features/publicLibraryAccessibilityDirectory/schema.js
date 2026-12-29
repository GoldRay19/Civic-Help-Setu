/**
 * @file schema.js
 * @description Strict schema definitions and validators for the Public Library
 * Accessibility and Membership Service Directory (#7305).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const AGING_AFTER_DAYS = 90;
export const MAX_LOCAL_CORRECTIONS = 50;
export const MAX_LOCAL_FOLLOWUPS = 40;
export const MAX_ADMIN_AUDIT_LOGS = 80;

export const SERVICE_INTENTS = [
  'membership',
  'accessible_formats',
  'digital_resources',
  'disability_access',
  'complaint',
];

export const DATA_KINDS = ['official_reference', 'illustrative_edge_case'];

export const RECORD_STATUSES = [
  'verified',
  'conflicting',
  'expired',
  'unavailable',
  'missing_source',
];

export const CORRECTION_TYPES = [
  'incorrect_fee',
  'broken_or_outdated_link',
  'missing_accessibility_info',
  'conflicting_rule',
  'hours_or_deadline_change',
  'wrong_complaint_channel',
];

export const CORRECTION_STATUSES = [
  'pending',
  'approved',
  'needs_source',
  'rejected',
];

export const FOLLOW_UP_STATUSES = [
  'preparing_documents',
  'submitted_at_library',
  'awaiting_response',
  'escalated',
  'resolved',
];

export const ACCESSIBILITY_VALUES = ['available', 'unavailable', 'unknown'];

/**
 * Fields strictly prohibited in directory data, overrides, and corrections to
 * protect reader privacy and forbid fabricated live-status claims.
 */
export const FORBIDDEN_FIELDS = [
  'aadhaar',
  'aadhaarNumber',
  'libraryCardNumber',
  'borrowingHistory',
  'readingPreferences',
  'booksBorrowed',
  'liveSeats',
  'availableSeats',
  'seatOccupancy',
  'currentQueue',
  'estimatedWaitMinutes',
  'password',
  'token',
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates a real ISO calendar date (YYYY-MM-DD), rejecting impossible dates
 * like 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function findForbiddenFields(node, path = '', hits = []) {
  if (Array.isArray(node)) {
    node.forEach((item, index) => findForbiddenFields(item, `${path}[${index}]`, hits));
    return hits;
  }
  if (!isPlainObject(node)) return hits;
  for (const [key, value] of Object.entries(node)) {
    const current = path ? `${path}.${key}` : key;
    if (FORBIDDEN_FIELDS.includes(key)) {
      hits.push(current);
    } else {
      findForbiddenFields(value, current, hits);
    }
  }
  return hits;
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!isPlainObject(source)) {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string' || !SLUG_RE.test(source.id)) {
    errors.push('Source id must be a lowercase hyphenated slug.');
  }
  if (!source.title || typeof source.title !== 'string' || !source.title.trim()) {
    errors.push('Source title is required.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Source jurisdiction is required.');
  }
  if (source.url && !isValidHttpsUrl(source.url)) {
    errors.push('Source url must use HTTPS without embedded credentials.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (source.dataKind && !DATA_KINDS.includes(source.dataKind)) {
    errors.push(`dataKind must be one of: ${DATA_KINDS.join(', ')}.`);
  }
  if (source.status && !RECORD_STATUSES.includes(source.status)) {
    errors.push(`status must be one of: ${RECORD_STATUSES.join(', ')}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionSubmission(input) {
  const errors = {};
  if (!isPlainObject(input)) {
    return { valid: false, errors: { form: 'Correction payload must be an object.' } };
  }

  const forbidden = findForbiddenFields(input);
  if (forbidden.length > 0) {
    errors.form = `Forbidden privacy/live-status fields rejected: ${forbidden.join(', ')}.`;
  }

  if (!input.libraryId || typeof input.libraryId !== 'string' || !input.libraryId.trim()) {
    errors.libraryId = 'Please select a library facility or general catalog entry.';
  }

  if (!CORRECTION_TYPES.includes(input.issueType)) {
    errors.issueType = 'Please select a valid issue category.';
  }

  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 10) {
    errors.summary = 'Please describe the issue in at least 10 characters.';
  } else if (summary.length > 600) {
    errors.summary = 'Summary must be 600 characters or fewer.';
  }

  const evidenceUrl = typeof input.evidenceUrl === 'string' ? input.evidenceUrl.trim() : '';
  if (evidenceUrl && !isValidHttpsUrl(evidenceUrl)) {
    errors.evidenceUrl = 'Official evidence link must start with https:// and contain no credentials.';
  }

  const observedDate = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Observed date must be a valid YYYY-MM-DD calendar date.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAdminOverride(input) {
  const errors = {};
  if (!isPlainObject(input)) {
    return { valid: false, errors: { form: 'Override payload must be an object.' } };
  }

  const forbidden = findForbiddenFields(input);
  if (forbidden.length > 0) {
    errors.form = `Forbidden privacy/live-status fields rejected: ${forbidden.join(', ')}.`;
  }

  if (!input.libraryId || typeof input.libraryId !== 'string' || !input.libraryId.trim()) {
    errors.libraryId = 'Target facility is required.';
  }

  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  if (sourceUrl && !isValidHttpsUrl(sourceUrl)) {
    errors.sourceUrl = 'Official source URL must use https:// without embedded credentials.';
  }

  const lastVerifiedDate = typeof input.lastVerifiedDate === 'string' ? input.lastVerifiedDate.trim() : '';
  if (!isValidIsoDate(lastVerifiedDate)) {
    errors.lastVerifiedDate = 'Last-verified date must be a valid YYYY-MM-DD calendar date.';
  }

  const ownerRole = typeof input.ownerRole === 'string' ? input.ownerRole.trim() : '';
  if (ownerRole.length < 3) {
    errors.ownerRole = 'Update owner role is required (minimum 3 characters).';
  }

  if (!RECORD_STATUSES.includes(input.recordStatus)) {
    errors.recordStatus = 'Select a valid verification status.';
  }

  const accessibilityChecks = [
    'wheelchairAccessible',
    'brailleSection',
    'screenReaderWorkstations',
    'audioBooksAvailable',
    'accessibleRestrooms',
  ];
  for (const field of accessibilityChecks) {
    if (input[field] !== undefined && !ACCESSIBILITY_VALUES.includes(input[field])) {
      errors[field] = `Invalid status for ${field}. Use available, unavailable, or unknown.`;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateFollowUpEntry(input) {
  const errors = {};
  if (!isPlainObject(input)) {
    return { valid: false, errors: { form: 'Follow-up entry must be an object.' } };
  }
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 4) {
    errors.title = 'Enter a brief action title (at least 4 characters).';
  } else if (title.length > 140) {
    errors.title = 'Action title must be 140 characters or fewer.';
  }
  if (!SERVICE_INTENTS.includes(input.intent)) {
    errors.intent = 'Select a valid service workflow.';
  }
  if (!FOLLOW_UP_STATUSES.includes(input.status)) {
    errors.status = 'Select a valid follow-up stage.';
  }
  if (input.targetDate && !isValidIsoDate(input.targetDate)) {
    errors.targetDate = 'Target date must be a valid YYYY-MM-DD date.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
