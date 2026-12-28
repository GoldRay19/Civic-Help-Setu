/**
 * Strict validation schemas for Fire Safety Certificate Verification and Building
 * Inspection Complaint Guide (#6960).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';
import { CORRECTION_ISSUE_TYPES, JURISDICTION_TIERS } from './catalog.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const VALID_TIER_IDS = new Set(JURISDICTION_TIERS.map((t) => t.id));
const VALID_ISSUE_TYPES = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates strict YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates official Indian government HTTPS URLs (`.gov.in` or `.nic.in`).
 * Rejects HTTP, embedded credentials, query strings, fragments, and non-gov domains.
 */
export function isValidOfficialGovUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

/**
 * Validates an official source entry for complete provenance metadata.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (!VALID_TIER_IDS.has(record.tier)) {
    errors.push(`Invalid jurisdiction tier: ${String(record.tier)}`);
  }

  if (!isValidOfficialGovUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be a clean HTTPS .gov.in or .nic.in URL: ${String(record.sourceUrl)}`);
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`lastVerifiedAt must be a valid YYYY-MM-DD date: ${String(record.lastVerifiedAt)}`);
  }

  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }

  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local correction report draft before redaction and preview.
 */
export function validateCorrectionReportInput(input = {}) {
  const errors = {};
  const issueType = typeof input.issueType === 'string' ? input.issueType.trim() : '';
  const geography = typeof input.geography === 'string' ? input.geography.trim() : '';
  const officialUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';

  if (!VALID_ISSUE_TYPES.has(issueType)) {
    errors.issueType = 'Select a valid correction issue category.';
  }
  if (geography.length < 3) {
    errors.geography = 'Enter the affected state, district, or local-body name (at least 3 characters).';
  }
  if (officialUrl && !isValidOfficialGovUrl(officialUrl)) {
    errors.officialUrl = 'Provide a clean HTTPS .gov.in or .nic.in URL without query tokens, or leave blank.';
  }
  if (summary.length < 15) {
    errors.summary = 'Provide a factual summary of at least 15 characters with no personal data.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
