/**
 * @file schema.js
 * @description Strict validators for ISO calendar dates, HTTPS `.gov.in` /
 * `.nic.in` official URLs, source records, and correction drafts (#8039).
 */

import { CORRECTION_CATEGORIES, FRESHNESS_META } from './catalog.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { hasDisallowedUploadFields } from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFICIAL_HOST_RE = /\.(gov|nic)\.in$/i;
const VALID_FRESHNESS = new Set(Object.keys(FRESHNESS_META));
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));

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

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  for (const field of ['id', 'title', 'authority', 'jurisdiction', 'ruleVersion', 'owner']) {
    if (!sanitizePlainText(record[field] || '', { max: 200, multiline: false })) {
      errors.push(`Missing ${field}.`);
    }
  }
  if (!isValidOfficialSourceUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in or .nic.in URL without query/fragment tokens.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!VALID_FRESHNESS.has(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Input must be an object.' } };
  }
  if (hasDisallowedUploadFields(input)) {
    errors.form = 'Document copies and file uploads are not accepted.';
  }
  if (!VALID_CORRECTION_CATEGORIES.has(input.category)) {
    errors.category = 'Choose a valid correction type.';
  }
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 120, multiline: false });
  if (jurisdiction.length < 3) {
    errors.jurisdiction = 'Enter the affected State, UT, or district (at least 3 characters).';
  }
  const officialUrl = sanitizePlainText(input.officialUrl || '', { max: 300, multiline: false });
  if (officialUrl && !isValidOfficialSourceUrl(officialUrl)) {
    errors.officialUrl = 'Provide a clean HTTPS .gov.in or .nic.in URL without query parameters.';
  }
  const summary = sanitizePlainText(input.summary || '', { max: 800, multiline: true });
  if (summary.length < 15) {
    errors.summary = 'Write a short factual note (at least 15 characters) without personal data.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
