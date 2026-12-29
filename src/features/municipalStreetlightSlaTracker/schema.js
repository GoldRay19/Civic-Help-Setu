/**
 * @file schema.js
 * @description Strict enums, date validators, official-URL validators, and
 * record validators for the Municipal Streetlight Asset Failure, Repair SLA
 * and Repeat-Outage Tracker (#6445).
 */

import { safeHttpUrl } from './privacy.js';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.kmcgov.in',
]);

export const EXACT_ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'gov.in',
  'nic.in',
  'kmcgov.in',
  'www.kmcgov.in',
]);

export const SOURCE_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'unavailable',
  'conflicting',
  'missing_date',
  'incomplete',
]);

export const SOURCE_DATA_KINDS = Object.freeze([
  'official_reference',
  'synthetic_edge_case',
]);

export const RECORD_DATA_KINDS = Object.freeze([
  'synthetic_sample',
  'local_draft',
]);

export const LOCALITY_TIERS = Object.freeze([
  'metro_corporation',
  'municipality_nagar_palika',
  'peri_urban_split',
  'gram_panchayat_rural',
  'highway_arterial',
]);

export const DEPARTMENT_TRACKS = Object.freeze([
  'municipal_ulb',
  'ward_om_contractor',
  'discom_feeder',
  'state_pwd_highway',
  'nhai_morth',
  'cantonment_railway_private',
  'gram_panchayat',
  'unknown_split',
]);

export const SERVICE_VARIATIONS = Object.freeze([
  'new_outage_report',
  'dark_stretch_cluster',
  'repeat_outage_escalation',
  'premature_closure_challenge',
  'sla_deadline_followup',
  'ward_ownership_check',
  'closure_evidence_audit',
]);

export const FAILURE_TYPE_IDS = Object.freeze([
  'single_pole_dark',
  'dark_stretch_multi_pole',
  'flickering_intermittent',
  'daytime_burning_timer',
  'feeder_pillar_outage',
  'high_mast_failure',
  'repeat_after_closure',
  'electrical_hazard',
]);

export const TRACKING_STATUSES = Object.freeze([
  'draft_not_submitted',
  'submitted_elsewhere',
  'acknowledged',
  'in_progress',
  'closed_pending_check',
  'closed_verified',
  'reopened_repeat',
]);

export const SLA_STATUSES = Object.freeze([
  'emergency_immediate',
  'on_track',
  'due_soon',
  'overdue',
  'no_sla_verified',
  'closed_pending_check',
  'closed_verified',
  'premature_closure',
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian calendar date in YYYY-MM-DD format.
 * Rejects impossible dates such as 2026-02-30 or 2025-02-29.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses a validated YYYY-MM-DD date string into UTC epoch milliseconds.
 * Returns null for invalid dates.
 */
export function parseIsoDateUtcMs(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.trim().split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Computes whole day difference (laterDate - earlierDate) using UTC midnight.
 * Returns null if either input is not a valid ISO date.
 */
export function diffIsoDays(earlierDate, laterDate) {
  const start = parseIsoDateUtcMs(earlierDate);
  const end = parseIsoDateUtcMs(laterDate);
  if (start === null || end === null) return null;
  return Math.round((end - start) / 86400000);
}

/**
 * Checks whether a URL is strictly HTTPS and points to an allowed official
 * Indian government hostname (preventing spoofing like pgportal.gov.in.evil.com).
 */
export function isOfficialGovernmentUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const hostname = parsed.hostname.toLowerCase();
  if (EXACT_ALLOWED_OFFICIAL_HOSTS.includes(hostname)) return true;
  return ALLOWED_OFFICIAL_HOST_SUFFIXES.some((suffix) =>
    hostname.endsWith(suffix)
  );
}

/**
 * Validates a public painted pole / feeder / high-mast asset code.
 * Asset codes are optional (blank is valid). Rejects personal identifiers
 * such as phone numbers, Aadhaar, PAN, emails, and overly long strings.
 */
export function validateAssetCode(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return { valid: true, normalized: '', error: '' };
  }
  const value = String(rawValue).trim();
  if (!value) {
    return { valid: true, normalized: '', error: '' };
  }
  if (value.length > 40) {
    return {
      valid: false,
      normalized: '',
      error: 'Asset code must be 40 characters or fewer (use only the public pole or feeder stencil).',
    };
  }
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(value)) {
    return {
      valid: false,
      normalized: '',
      error: 'Do not enter an email address in the asset code field.',
    };
  }
  if (/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/.test(value)) {
    return {
      valid: false,
      normalized: '',
      error: 'Looks like a phone number. Enter only the public painted pole, feeder, or high-mast code.',
    };
  }
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(value) || /^\d{12}$/.test(value)) {
    return {
      valid: false,
      normalized: '',
      error: 'Looks like a 12-digit ID (such as Aadhaar). Never enter personal IDs.',
    };
  }
  if (/^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(value)) {
    return {
      valid: false,
      normalized: '',
      error: 'Looks like a PAN number. Never enter personal tax IDs.',
    };
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9\-_/#\s]{1,39}$/.test(value)) {
    return {
      valid: false,
      normalized: '',
      error: 'Asset code may only contain letters, digits, spaces, hyphens, underscores, slashes, or #.',
    };
  }
  return {
    valid: true,
    normalized: value.toUpperCase().replace(/\s+/g, '-'),
    error: '',
  };
}

/**
 * Validates a source record inside the official source catalog.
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
  if (!SOURCE_DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}`);
  }
  if (!SOURCE_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}`);
  }
  if (source.sourceUrl !== null && source.sourceUrl !== undefined && source.sourceUrl !== '') {
    if (!isOfficialGovernmentUrl(source.sourceUrl)) {
      errors.push(`sourceUrl must be HTTPS on an official .gov.in/.nic.in/.kmcgov.in domain: ${String(source.sourceUrl)}`);
    }
  } else if (source.dataStatus !== 'unavailable') {
    errors.push('Non-unavailable sources must provide an official sourceUrl.');
  }
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== undefined) {
    if (!isValidIsoDate(source.lastVerifiedDate)) {
      errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}`);
    }
  }
  if (source.publicationDate !== null && source.publicationDate !== undefined) {
    if (!isValidIsoDate(source.publicationDate)) {
      errors.push(`Invalid publicationDate: ${String(source.publicationDate)}`);
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a closure evidence update payload.
 */
export function validateClosureUpdate(update, referenceDate) {
  const errors = {};
  if (!update || typeof update !== 'object') {
    return { valid: false, errors: { general: 'Closure update payload is required.' } };
  }
  if (!['closed_pending_check', 'closed_verified', 'reopened_repeat'].includes(update.nextStatus)) {
    errors.nextStatus = 'Choose a valid status transition.';
  }
  if (!isValidIsoDate(update.eventDate)) {
    errors.eventDate = 'Enter a valid calendar date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && diffIsoDays(update.eventDate, referenceDate) < 0) {
    errors.eventDate = `Event date cannot be later than reference date (${referenceDate}).`;
  }
  if (update.nextStatus === 'closed_verified' && (!Array.isArray(update.evidenceIds) || update.evidenceIds.length < 2)) {
    errors.evidenceIds = 'Select at least 2 closure verification checks before marking verified.';
  }
  if (update.nextStatus === 'reopened_repeat' && !String(update.note || '').trim()) {
    errors.note = 'Describe briefly why the closure is disputed or the fault recurred (without personal details).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
