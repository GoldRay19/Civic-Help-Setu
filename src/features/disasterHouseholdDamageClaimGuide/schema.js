/**
 * @file schema.js
 * @description Strict validators for ISO calendar dates, official HTTPS
 * `.gov.in` / `.nic.in` source URLs, source records, and correction drafts (#7322).
 */

import { CORRECTION_CATEGORIES, FRESHNESS_LABELS } from './catalog.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { hasDisallowedUploadFields } from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFICIAL_HOST_RE = /\.(gov|nic)\.in$/i;
const VALID_FRESHNESS_STATES = new Set(Object.keys(FRESHNESS_LABELS));
const VALID_TIERS = new Set(['central', 'state', 'district', 'local_body']);
const VALID_DATA_KINDS = new Set(['official_reference', 'illustrative_demo']);
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));

/**
 * Validates a real calendar date formatted as strict `YYYY-MM-DD`.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Allows only clean HTTPS URLs hosted on `.gov.in` or `.nic.in` with no
 * embedded credentials, query string, or fragment.
 */
export function isValidOfficialSourceUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
    return OFFICIAL_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates a catalog source record.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!sanitizePlainText(record.id, { max: 80, multiline: false })) {
    errors.push('Missing source id.');
  }
  if (!sanitizePlainText(record.title, { max: 200, multiline: false })) {
    errors.push('Missing source title.');
  }
  if (!sanitizePlainText(record.authority, { max: 200, multiline: false })) {
    errors.push('Missing issuing authority.');
  }
  if (!isValidOfficialSourceUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in or .nic.in URL without query/fragment tokens.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD calendar date.');
  }
  if (!sanitizePlainText(record.geography, { max: 160, multiline: false })) {
    errors.push('Missing geography scope.');
  }
  if (!sanitizePlainText(record.ruleVersion, { max: 60, multiline: false })) {
    errors.push('Missing ruleVersion.');
  }
  if (!VALID_TIERS.has(record.tier)) {
    errors.push(`Invalid tier: ${String(record.tier)}`);
  }
  if (!VALID_FRESHNESS_STATES.has(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  if (!VALID_DATA_KINDS.has(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a user-entered correction report draft before building local JSON.
 */
export function validateCorrectionReportInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Correction input must be an object.' } };
  }
  if (hasDisallowedUploadFields(input)) {
    errors.form = 'File uploads and attachments are not accepted in this workflow.';
  }
  if (!VALID_CORRECTION_CATEGORIES.has(input.category)) {
    errors.category = 'Choose a valid correction category.';
  }
  const geography = sanitizePlainText(input.geography || '', { max: 120, multiline: false });
  if (geography.length < 3) {
    errors.geography = 'Enter the affected state, UT, or district (at least 3 characters).';
  }
  const officialUrl = sanitizePlainText(input.officialUrl || '', { max: 300, multiline: false });
  if (officialUrl && !isValidOfficialSourceUrl(officialUrl)) {
    errors.officialUrl = 'Optional link must be a clean HTTPS .gov.in or .nic.in URL with no query parameters.';
  }
  const summary = sanitizePlainText(input.summary || '', { max: 800, multiline: true });
  if (summary.length < 15) {
    errors.summary = 'Provide a short factual summary of at least 15 characters (without personal data).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
