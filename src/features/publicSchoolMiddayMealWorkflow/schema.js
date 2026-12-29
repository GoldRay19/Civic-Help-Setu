/**
 * @file schema.js
 * @description Strict validators for official sources, HTTPS .gov.in / .nic.in
 * URLs, ISO calendar dates, and user drafts / correction reports (#7330).
 */

import {
  CONCERN_PATHWAYS,
  CORRECTION_ISSUE_TYPES,
  JURISDICTION_PROFILES,
  SCHOOL_TYPES,
  STATUS_META,
} from './catalog.js';
import { assertNoDisallowedUploads, safeHttpUrl, sanitizePlainText } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_HOST_SUFFIXES = ['.gov.in', '.nic.in'];
const ALLOWED_DATA_KINDS = new Set(['official_reference', 'illustrative_demo']);
const ALLOWED_TIERS = new Set(['school', 'local', 'state', 'central']);
const VALID_STATUSES = new Set(Object.keys(STATUS_META));
const VALID_CONCERNS = new Set(CONCERN_PATHWAYS.map((c) => c.id));
const VALID_SCHOOL_TYPES = new Set(SCHOOL_TYPES.map((s) => s.id));
const VALID_STATES = new Set(JURISDICTION_PROFILES.map((j) => j.id));
const VALID_CORRECTION_TYPES = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

/**
 * Validates strict calendar ISO date (YYYY-MM-DD), rejecting 2026-02-30 etc.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/**
 * Checks whether a URL is HTTPS and belongs to an official Indian government host.
 */
export function isOfficialGovHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

/**
 * Validates a single source record in OFFICIAL_SOURCES.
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
  if (!record.authority || typeof record.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!isOfficialGovHttpsUrl(record.url)) {
    errors.push('Source URL must be HTTPS on an official .gov.in or .nic.in domain.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD).');
  }
  if (record.publicationDate !== null && !isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be null or a valid ISO date (YYYY-MM-DD).');
  }
  if (!ALLOWED_TIERS.has(record.tier)) {
    errors.push(`Invalid authority tier: ${String(record.tier)}`);
  }
  if (!VALID_STATUSES.has(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${String(record.verificationStatus)}`);
  }
  if (!ALLOWED_DATA_KINDS.has(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates user-entered draft fields before saving/exporting.
 */
export function validateDraftInput(draft = {}, referenceDate = '2026-12-29') {
  const errors = {};
  const uploadCheck = assertNoDisallowedUploads(draft);
  if (!uploadCheck.ok) {
    errors.uploads = `Media uploads are blocked to protect children's identities (${uploadCheck.blockedKeys.join(', ')}).`;
  }
  if (!VALID_STATES.has(draft.stateId)) {
    errors.stateId = 'Select a valid State / UT option.';
  }
  if (!VALID_SCHOOL_TYPES.has(draft.schoolType)) {
    errors.schoolType = 'Select a valid school management type.';
  }
  if (!VALID_CONCERNS.has(draft.concernId)) {
    errors.concernId = 'Select a valid concern pathway.';
  }
  if (draft.observedDate) {
    if (!isValidIsoDate(draft.observedDate)) {
      errors.observedDate = 'Enter a valid calendar date (YYYY-MM-DD).';
    } else if (isValidIsoDate(referenceDate) && draft.observedDate > referenceDate) {
      errors.observedDate = 'Observed date cannot be in the future.';
    }
  }
  const summaryText = sanitizePlainText(draft.summary || '', { max: 2000 });
  if (summaryText.length > 1500) {
    errors.summary = 'Keep the summary under 1,500 characters.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates an unsent local data-correction report draft.
 */
export function validateCorrectionDraft(report = {}) {
  const errors = {};
  if (!VALID_CORRECTION_TYPES.has(report.issueType)) {
    errors.issueType = 'Select a correction issue type.';
  }
  const detail = sanitizePlainText(report.detail || '', { max: 1200 });
  if (detail.length < 10) {
    errors.detail = 'Provide at least 10 characters explaining what looks outdated or missing.';
  }
  if (report.suggestedUrl && !isOfficialGovHttpsUrl(report.suggestedUrl)) {
    errors.suggestedUrl =
      'Suggested URL must be HTTPS on an official .gov.in or .nic.in domain.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
