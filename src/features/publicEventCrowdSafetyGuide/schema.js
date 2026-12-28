/**
 * @file schema.js
 * @description Strict validators for ISO dates, official HTTPS `.gov.in` /
 * `.nic.in` URLs, catalog source records, event planning inputs, and local
 * correction report drafts (#7325).
 */

import { CORRECTION_ISSUE_TYPES } from './catalog.js';
import { detectSensitiveData, safeHttpUrl, sanitizePlainText } from './privacy.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_DOMAIN_RE = /(?:^|\.)(?:gov\.in|nic\.in)$/i;
const TIME_24H_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const [year, month, day] = value.trim().split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isValidTime24h(value) {
  if (typeof value !== 'string') return false;
  return TIME_24H_RE.test(value.trim());
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    return OFFICIAL_DOMAIN_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion', 'tier']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required text field: ${field}`);
    }
  }

  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid HTTPS .gov.in or .nic.in URL.');
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD).');
  }

  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }

  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateEventInputs({ crowdCount = '', eventDate = '', endTime24h = '' } = {}) {
  const errors = {};

  if (crowdCount !== '' && crowdCount !== null && crowdCount !== undefined) {
    const parsed = Number(crowdCount);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0 || parsed > 1000000) {
      errors.crowdCount =
        'Enter a whole number between 1 and 1,000,000 (or leave blank if unknown).';
    }
  }

  if (eventDate && !isValidIsoDate(eventDate)) {
    errors.eventDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }

  if (endTime24h && !isValidTime24h(endTime24h)) {
    errors.endTime24h = 'Enter a valid 24-hour time in HH:MM format (00:00–23:59).';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCorrectionReportInput(input = {}) {
  const errors = [];
  const allowedIssueIds = CORRECTION_ISSUE_TYPES.map((item) => item.id);
  const issueType = typeof input.issueType === 'string' ? input.issueType.trim() : '';
  const geography = sanitizePlainText(input.geography || '', { max: 120, multiline: false });
  const officialUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  const summary = sanitizePlainText(input.summary || '', { max: 1000, multiline: true });

  if (!allowedIssueIds.includes(issueType)) {
    errors.push('Select a valid correction issue type.');
  }

  if (!geography || geography.length < 2) {
    errors.push('Enter the affected State, UT, or District.');
  }

  if (officialUrl && !isOfficialHttpsUrl(officialUrl)) {
    errors.push('Official URL must be a valid HTTPS .gov.in or .nic.in link (or leave blank).');
  }

  if (summary.length < 15) {
    errors.push('Provide a factual summary of at least 15 characters.');
  }

  const sensitivity = detectSensitiveData(`${geography} ${summary}`);
  if (sensitivity.hasSensitiveData) {
    errors.push(
      `Remove personal or sensitive data before generating a report (${sensitivity.categories.join(', ')}).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { issueType, geography, officialUrl, summary },
  };
}
