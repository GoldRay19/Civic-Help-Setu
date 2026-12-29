/**
 * @file schema.js
 * @description Strict input, date, official HTTPS URL, source-record, and
 * correction-report validators for Migrant Worker Inter-State Benefit
 * Portability and Document Recovery (#6943).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

// Verified statutory state welfare board / food portals already cited in Civic Help Setu.
export const ALLOWED_EXPLICIT_OFFICIAL_HOSTS = Object.freeze([
  'mahabocw.in',
  'upbocw.in',
  'foododisha.in',
]);

export const FRESHNESS_STATES = Object.freeze([
  'verified',
  'conflicting',
  'incomplete',
  'unavailable',
  'outdated',
]);

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_url',
  'authority_change',
  'rule_version',
  'conflicting_guidance',
  'accessibility_issue',
  'privacy_concern',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real calendar ISO date (YYYY-MM-DD).
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates that a URL uses HTTPS, has no embedded credentials or control chars,
 * and belongs to an allow-listed official Indian government or statutory board host.
 */
export function isOfficialHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase();
  if (ALLOWED_EXPLICIT_OFFICIAL_HOSTS.includes(host)) return true;
  if (ALLOWED_OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length)) {
    return true;
  }
  return false;
}

/**
 * Validates a catalog source record for required provenance metadata.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion']) {
    if (typeof record[field] !== 'string' || !sanitizePlainText(record[field], { multiline: false })) {
      errors.push(`Missing required text field: ${field}`);
    }
  }

  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid HTTPS URL on an allow-listed official host.');
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid calendar ISO date (YYYY-MM-DD).');
  }

  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push('publishedAt must be null or a valid calendar ISO date (YYYY-MM-DD).');
  }

  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be null or a valid calendar ISO date (YYYY-MM-DD).');
  }

  if (!AUTHORITY_TIERS.includes(record.tier)) {
    errors.push(`tier must be one of: ${AUTHORITY_TIERS.join(', ')}`);
  }

  if (!FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${FRESHNESS_STATES.join(', ')}`);
  }

  if (!['official_reference', 'illustrative_demo'].includes(record.dataKind)) {
    errors.push('dataKind must be either official_reference or illustrative_demo.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates user decision-point inputs without demanding personal identifiers.
 */
export function validateDecisionInput(input = {}) {
  const errors = {};
  if (!input.originStateId || typeof input.originStateId !== 'string') {
    errors.originStateId = 'Select an origin (home) State or UT.';
  }
  if (!input.destinationStateId || typeof input.destinationStateId !== 'string') {
    errors.destinationStateId = 'Select a destination (current work) State or UT.';
  }
  if (!AUTHORITY_TIERS.includes(input.tierId)) {
    errors.tierId = 'Select a valid authority tier.';
  }
  if (!['urban', 'rural'].includes(input.areaType)) {
    errors.areaType = 'Select urban or rural local area.';
  }
  if (!['benefit_portability', 'document_recovery', 'both'].includes(input.workflowGoalId)) {
    errors.workflowGoalId = 'Select your workflow goal.';
  }
  if (input.lastKnownUpdateDate && !isValidIsoDate(input.lastKnownUpdateDate)) {
    errors.lastKnownUpdateDate = 'Enter a valid calendar date (YYYY-MM-DD) or leave blank.';
  }
  if (input.grievanceSubmittedDate && !isValidIsoDate(input.grievanceSubmittedDate)) {
    errors.grievanceSubmittedDate = 'Enter a valid calendar date (YYYY-MM-DD) or leave blank.';
  }
  if (
    input.monthsAtDestination !== '' &&
    input.monthsAtDestination !== null &&
    input.monthsAtDestination !== undefined
  ) {
    const months = Number(input.monthsAtDestination);
    if (!Number.isFinite(months) || months < 0 || months > 600) {
      errors.monthsAtDestination = 'Months at destination must be between 0 and 600.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
