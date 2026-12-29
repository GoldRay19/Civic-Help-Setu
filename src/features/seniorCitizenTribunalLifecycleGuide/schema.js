/**
 * @file schema.js
 * @description Validation helpers and schema constants for the Senior Citizen
 * Maintenance Tribunal Case Lifecycle Guide (#7292).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'missing_metadata',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const APPLICANT_ROLES = Object.freeze([
  'senior_citizen',
  'parent_under_60',
  'authorised_rep',
  'child_or_relative',
]);

export const CLAIM_TYPES = Object.freeze([
  'monthly_maintenance',
  'interim_support',
  'property_transfer_revocation',
  'order_enforcement',
  'appeal_against_order',
]);

export const RESIDENCE_BASES = Object.freeze([
  'applicant_current',
  'applicant_last_resided',
  'respondent_resides',
  'uncertain',
]);

export const PARALLEL_CLAIM_OPTIONS = Object.freeze([
  'none',
  'bnss_144_pending',
  'unsure',
]);

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi']);

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a real calendar date formatted as YYYY-MM-DD.
 * Rejects impossible dates like 2026-02-30 or 2026-13-01.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.trim().split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Parses a valid ISO date string into UTC epoch milliseconds, or returns null.
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [yearStr, monthStr, dayStr] = value.trim().split('-');
  return Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr));
}

/**
 * Computes whole-day difference (endDate - startDate), or null if either is invalid.
 * @param {string} startDate
 * @param {string} endDate
 * @returns {number | null}
 */
export function daysBetweenIsoDates(startDate, endDate) {
  const startMs = parseIsoDateUtc(startDate);
  const endMs = parseIsoDateUtc(endDate);
  if (startMs === null || endMs === null) return null;
  return Math.floor((endMs - startMs) / 86400000);
}

/**
 * Adds whole days to a valid ISO date string and returns YYYY-MM-DD, or null.
 * @param {string} isoDate
 * @param {number} days
 * @returns {string | null}
 */
export function addDaysToIsoDate(isoDate, days) {
  const baseMs = parseIsoDateUtc(isoDate);
  if (baseMs === null || !Number.isFinite(days)) return null;
  const target = new Date(baseMs + Math.trunc(days) * 86400000);
  const y = String(target.getUTCFullYear()).padStart(4, '0');
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Validates routing intake inputs and returns field-level errors.
 * @param {Record<string, unknown>} input
 * @returns {{ ok: boolean, errors: Record<string, string> }}
 */
export function validateRouteInput(input = {}) {
  const errors = {};
  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.stateId = 'Select a state or union territory to resolve rules.';
  }
  if (!APPLICANT_ROLES.includes(input.applicantRole)) {
    errors.applicantRole = 'Select a valid applicant or party role.';
  }
  if (!CLAIM_TYPES.includes(input.claimType)) {
    errors.claimType = 'Select a valid case stage or relief type.';
  }
  if (!RESIDENCE_BASES.includes(input.residenceBasis)) {
    errors.residenceBasis = 'Select a valid territorial residence basis.';
  }
  if (!PARALLEL_CLAIM_OPTIONS.includes(input.parallelClaim)) {
    errors.parallelClaim = 'Select whether a parallel BNSS Sec. 144 / CrPC 125 claim exists.';
  }
  if (input.referenceDate !== undefined && input.referenceDate !== '' && !isValidIsoDate(input.referenceDate)) {
    errors.referenceDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local follow-up diary entry before persistence.
 * @param {Record<string, unknown>} entry
 * @returns {{ ok: boolean, errors: Record<string, string> }}
 */
export function validateFollowUpEntry(entry = {}) {
  const errors = {};
  const title = typeof entry.title === 'string' ? entry.title.trim() : '';
  if (title.length < 3 || title.length > 140) {
    errors.title = 'Enter a short milestone title between 3 and 140 characters.';
  }
  if (!entry.stageId || typeof entry.stageId !== 'string') {
    errors.stageId = 'Select the lifecycle stage for this note.';
  }
  if (entry.date && !isValidIsoDate(entry.date)) {
    errors.date = 'Enter a valid date in YYYY-MM-DD format.';
  }
  if (entry.nextActionDate && !isValidIsoDate(entry.nextActionDate)) {
    errors.nextActionDate = 'Enter a valid reminder date in YYYY-MM-DD format.';
  }
  if (typeof entry.notes === 'string' && entry.notes.length > 1000) {
    errors.notes = 'Keep notes under 1,000 characters.';
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a proposed official-source record from the administrator panel.
 * @param {Record<string, unknown>} draft
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateSourceRecord(draft = {}) {
  const errors = [];
  const id = typeof draft.id === 'string' ? draft.id.trim() : '';
  if (!/^[a-z0-9][a-z0-9-]{2,63}$/.test(id)) {
    errors.push('Source ID must be 3-64 lowercase alphanumeric/hyphen characters.');
  }
  if (typeof draft.title !== 'string' || draft.title.trim().length < 5) {
    errors.push('Title must be at least 5 characters.');
  }
  if (typeof draft.authority !== 'string' || draft.authority.trim().length < 3) {
    errors.push('Issuing authority is required.');
  }
  if (typeof draft.jurisdiction !== 'string' || draft.jurisdiction.trim().length < 2) {
    errors.push('Jurisdiction (e.g., Central / India or Maharashtra) is required.');
  }
  if (draft.url && typeof draft.url === 'string' && draft.url.trim() !== '') {
    try {
      const parsed = new URL(draft.url.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        errors.push('Official URL must use https:// or http:// protocol.');
      }
    } catch {
      errors.push('Official URL is not a valid absolute URL.');
    }
  } else if (draft.dataStatus === 'verified') {
    errors.push('A verified source requires an official https:// or http:// URL.');
  }
  if (!isValidIsoDate(draft.lastVerifiedDate)) {
    errors.push('Last verified date must be a valid YYYY-MM-DD calendar date.');
  }
  if (!SOURCE_STATUSES.includes(draft.dataStatus)) {
    errors.push(`Status must be one of: ${SOURCE_STATUSES.join(', ')}.`);
  }
  if (!DATA_KINDS.includes(draft.dataKind)) {
    errors.push(`Data kind must be one of: ${DATA_KINDS.join(', ')}.`);
  }
  return { ok: errors.length === 0, errors };
}
