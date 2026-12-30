/**
 * @file schema.js
 * @description Strict validators for ISO dates, authoritative HTTPS government
 * URLs, source catalog records, and local grievance preparation drafts (#7865).
 */

import { GRIEVANCE_ISSUES, JURISDICTION_PROFILES, STATUS_META } from './catalog.js';
import { detectSensitiveData, safeHttpUrl, sanitizePlainText } from './privacy.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze(Object.keys(STATUS_META));
export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_GOV_DOMAIN_RE = /(?:^|\.)(?:gov\.in|nic\.in)$/i;
// Exact-host allowlist for official government-run programme portals outside .gov.in / .nic.in
const EXACT_OFFICIAL_EXTRA_HOSTS = new Set([
  'poshantracker.in',
  'www.poshantracker.in',
  'support.poshantracker.in',
  'awc.tgwdcw.in',
]);

/**
 * Validates strict calendar ISO dates (YYYY-MM-DD), rejecting dates like 2026-02-30.
 */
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

/**
 * Ensures URLs are HTTPS and strictly hosted on .gov.in, .nic.in, or exact
 * verified official MoWCD / Telangana Anganwadi portal hostnames.
 */
export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_GOV_DOMAIN_RE.test(host) || EXACT_OFFICIAL_EXTRA_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'jurisdictionId', 'ruleVersion', 'tier', 'category']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required text field: ${field}`);
    }
  }

  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in, .nic.in, or verified official Anganwadi portal URL.');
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

export function validateGrievancePrepInput(input = {}) {
  const errors = [];
  const allowedIssues = new Set(GRIEVANCE_ISSUES.map((item) => item.id));
  const allowedJurisdictions = new Set(JURISDICTION_PROFILES.map((item) => item.id));

  const jurisdictionId = sanitizePlainText(input.jurisdictionId || '', { max: 40, multiline: false });
  const issueId = sanitizePlainText(input.issueId || '', { max: 60, multiline: false });
  const locality = sanitizePlainText(input.locality || '', { max: 120, multiline: false });
  const observedDate = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';
  const summary = sanitizePlainText(input.summary || '', { max: 800, multiline: true });

  if (!allowedJurisdictions.has(jurisdictionId)) {
    errors.push('Select a State, Union Territory, or National fallback.');
  }

  if (!allowedIssues.has(issueId)) {
    errors.push('Select a valid facility-level grievance issue type.');
  }

  if (issueId === 'workplace_harassment_note') {
    errors.push(
      'Do not enter workplace sexual harassment details in this guide. Open the official SHe-Box portal (shebox.wcd.gov.in) directly.'
    );
    return {
      valid: false,
      blockedSpecialRoute: 'she_box',
      errors,
      cleaned: { jurisdictionId, issueId, locality: '', observedDate: '', summary: '' },
    };
  }

  if (locality.length < 2) {
    errors.push('Enter only a general area (for example: Block, Ward, or District name).');
  }

  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.push('Observed date must be a valid calendar date (YYYY-MM-DD).');
  }

  if (summary.length < 15) {
    errors.push('Describe the facility issue in at least 15 characters without personal details.');
  }

  const localityCheck = detectSensitiveData(locality);
  if (localityCheck.hasSensitive) {
    errors.push(
      `Remove personal identifiers from the area field (${localityCheck.categories.join(', ')} detected; value not echoed).`
    );
  }

  const summaryCheck = detectSensitiveData(summary);
  if (summaryCheck.hasSensitive) {
    errors.push(
      `Remove personal or sensitive child/family details before preparing your note (${summaryCheck.categories.join(', ')} detected; value not echoed).`
    );
  }

  return {
    valid: errors.length === 0,
    blockedSpecialRoute: null,
    errors,
    cleaned: {
      jurisdictionId,
      issueId,
      locality,
      observedDate,
      summary,
    },
  };
}
