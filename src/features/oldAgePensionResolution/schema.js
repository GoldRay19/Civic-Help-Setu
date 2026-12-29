/**
 * @file schema.js
 * @description Strict validation schemas and constants for the Old Age Pension
 * Life Certificate and Payment Failure Resolution guide (#7293).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;

export const DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'expired',
  'conflicting',
  'unavailable',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const PROBLEM_AREAS = Object.freeze([
  'life_certificate_channel',
  'auth_failure',
  'delayed_credit',
  'bank_correction',
  'escalation',
]);

export const AGE_BANDS = Object.freeze(['60_79', '80_plus', 'under_60_check']);

export const MOBILITY_MODES = Object.freeze([
  'self_digital',
  'assisted_centre',
  'home_doorstep',
  'bedridden_exception',
]);

export const FOLLOW_UP_STAGES = Object.freeze([
  'preparing_documents',
  'channel_attempted',
  'acknowledgement_saved',
  'bank_or_pda_contacted',
  'grievance_filed',
  'escalation_pending',
  'resolved_local_note',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a value is a strict calendar ISO date (YYYY-MM-DD).
 * Rejects impossible dates like 2026-02-30 or 2026-13-01.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns the whole-day difference (laterIso - earlierIso), or null if invalid.
 *
 * @param {string} earlierIso
 * @param {string} laterIso
 * @returns {number | null}
 */
export function diffIsoDays(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / 86_400_000);
}

/**
 * Validates an official source record shape.
 *
 * @param {object} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceRecord(source) {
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
  if (!source.issuingAuthority || typeof source.issuingAuthority !== 'string' || !source.issuingAuthority.trim()) {
    errors.push('Issuing authority is required.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string' || !source.jurisdiction.trim()) {
    errors.push('Jurisdiction is required.');
  }
  if (source.dataStatus && !DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Unsupported dataStatus: ${source.dataStatus}.`);
  }
  if (source.dataKind && !DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Unsupported dataKind: ${source.dataKind}.`);
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.expiresOn && !isValidIsoDate(source.expiresOn)) {
    errors.push('expiresOn must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen routing query.
 *
 * @param {object} input
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRouteQuery(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Routing input is required.'] };
  }
  if (input.problemArea && !PROBLEM_AREAS.includes(input.problemArea)) {
    errors.push('Select a valid issue area.');
  }
  if (input.ageBand && !AGE_BANDS.includes(input.ageBand)) {
    errors.push('Select a valid age band.');
  }
  if (input.mobilityMode && !MOBILITY_MODES.includes(input.mobilityMode)) {
    errors.push('Select a valid submission preference.');
  }
  if (input.monthsDelayed !== undefined && input.monthsDelayed !== '') {
    const n = Number(input.monthsDelayed);
    if (!Number.isFinite(n) || n < 0 || n > 120) {
      errors.push('Months delayed must be a number between 0 and 120.');
    }
  }
  if (input.referenceDate && !isValidIsoDate(input.referenceDate)) {
    errors.push('Reference date must be a valid YYYY-MM-DD date.');
  }
  if (input.daysSinceBankComplaint !== undefined && input.daysSinceBankComplaint !== '') {
    const d = Number(input.daysSinceBankComplaint);
    if (!Number.isFinite(d) || d < 0 || d > 3650) {
      errors.push('Days since bank complaint must be a number between 0 and 3650.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local follow-up log entry.
 *
 * @param {object} entry
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFollowUpInput(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Follow-up entry must be an object.'] };
  }
  if (!entry.actionDate || !isValidIsoDate(entry.actionDate)) {
    errors.push('Enter a valid action date (YYYY-MM-DD).');
  }
  if (!entry.stage || !FOLLOW_UP_STAGES.includes(entry.stage)) {
    errors.push('Select a valid follow-up stage.');
  }
  if (!entry.channelOrOffice || typeof entry.channelOrOffice !== 'string' || entry.channelOrOffice.trim().length < 2) {
    errors.push('Enter the channel or office name (at least 2 characters).');
  }
  if (entry.summary && String(entry.summary).length > 500) {
    errors.push('Keep the summary within 500 characters.');
  }
  if (entry.reminderDate && !isValidIsoDate(entry.reminderDate)) {
    errors.push('Reminder date must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an administrator source-maintenance update.
 *
 * @param {object} update
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateAdminUpdateInput(update) {
  const errors = [];
  if (!update || typeof update !== 'object') {
    return { valid: false, errors: ['Update payload is required.'] };
  }
  if (!update.sourceId || typeof update.sourceId !== 'string') {
    errors.push('Select an official source record to update.');
  }
  if (!DATA_STATUSES.includes(update.dataStatus)) {
    errors.push('Select a valid verification status.');
  }
  if (!update.lastVerifiedDate || !isValidIsoDate(update.lastVerifiedDate)) {
    errors.push('Enter a valid last-verified date (YYYY-MM-DD).');
  }
  if (update.expiresOn && !isValidIsoDate(update.expiresOn)) {
    errors.push('Expiry date must be a valid YYYY-MM-DD date.');
  }
  if (
    update.expiresOn &&
    isValidIsoDate(update.expiresOn) &&
    update.lastVerifiedDate &&
    isValidIsoDate(update.lastVerifiedDate) &&
    diffIsoDays(update.lastVerifiedDate, update.expiresOn) < 0
  ) {
    errors.push('Expiry date cannot be earlier than last-verified date.');
  }
  if (!update.reviewNote || typeof update.reviewNote !== 'string' || update.reviewNote.trim().length < 5) {
    errors.push('Add a brief review note (at least 5 characters) explaining what changed.');
  }
  if (update.dataStatus === 'verified' && !update.sourceUrl) {
    errors.push('A verified record requires an official HTTPS source URL.');
  }
  if (update.dataStatus === 'conflicting' && (!update.conflictNote || update.conflictNote.trim().length < 5)) {
    errors.push('Explain the conflict clearly when marking a record as conflicting.');
  }
  return { valid: errors.length === 0, errors };
}
