/**
 * @file schema.js
 * @description Strict validation schemas for ISO dates, official HTTPS URLs
 * (.gov.in, .nic.in, and exact official MoWCD Poshan Tracker hosts), catalog
 * source records, and local correction reports (#7331).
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
const EXACT_OFFICIAL_EXTRA_HOSTS = new Set([
  'poshantracker.in',
  'www.poshantracker.in',
  'support.poshantracker.in',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_DOMAIN_RE.test(host) || EXACT_OFFICIAL_EXTRA_HOSTS.has(host);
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
    errors.push('sourceUrl must be a valid HTTPS .gov.in, .nic.in, or official Poshan Tracker URL.');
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

export function validateCorrectionReport(input = {}) {
  const errors = [];
  const allowedIssueIds = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

  const issueType = sanitizePlainText(input.issueType || '', { max: 60, multiline: false });
  const geography = sanitizePlainText(input.geography || '', { max: 120, multiline: false });
  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const summary = sanitizePlainText(input.summary || '', { max: 1000, multiline: true });

  if (!allowedIssueIds.has(issueType)) {
    errors.push('Please select a valid correction issue type.');
  }

  if (geography.length < 2) {
    errors.push('Please specify the affected State, UT, District, or Block.');
  }

  if (sourceUrl && !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('If provided, the reference URL must be an HTTPS .gov.in, .nic.in, or official Poshan Tracker address.');
  }

  if (summary.length < 15) {
    errors.push('Please describe the issue in at least 15 characters.');
  }

  const sensitivity = detectSensitiveData(summary);
  if (sensitivity.hasSensitive) {
    errors.push(
      `Remove sensitive child/family information before generating a draft (${sensitivity.categories.join(', ')} detected; value not echoed).`
    );
  }

  const geoSensitivity = detectSensitiveData(geography);
  if (geoSensitivity.hasSensitive) {
    errors.push('Remove personal identifiers from the geography field.');
  }

  return {
    valid: errors.length === 0,
    errors,
    cleaned: {
      issueType,
      geography,
      sourceUrl,
      summary,
    },
  };
}
