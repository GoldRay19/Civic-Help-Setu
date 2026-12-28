/**
 * Strict schema and official-URL validators (#6961).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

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

export const ALLOWED_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const ALLOWED_CAPACITY_STATES = Object.freeze([
  'reported_available',
  'near_capacity',
  'full_reported',
  'conflicting',
  'outdated',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_CORRECTION_CATEGORIES = Object.freeze([
  'outdated_url',
  'accessibility_gap',
  'capacity_mismatch',
  'essential_service_change',
  'authority_change',
  'conflicting_guidance',
  'privacy_concern',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks strict calendar validity for YYYY-MM-DD dates.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const [year, month, day] = value.trim().split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Allows only HTTPS Indian official `.gov.in` or `.nic.in` domains without
 * embedded credentials or query/fragment tokens.
 */
export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.search || parsed.hash) return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

/**
 * Validates a source record in `OFFICIAL_SOURCES`.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const requiredStrings = [
    'id',
    'title',
    'authority',
    'geography',
    'ruleVersion',
    'summary',
  ];
  for (const field of requiredStrings) {
    if (!sanitizePlainText(record[field] ?? '', { multiline: false })) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!ALLOWED_TIERS.includes(record.tier)) {
    errors.push(`Invalid tier: ${String(record.tier)}`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date: ${String(record.lastVerifiedAt)}`);
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be HTTPS .gov.in/.nic.in without query/hash: ${String(record.sourceUrl)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a shelter directory record for provenance, transparency, and
 * non-fabrication rules.
 */
export function validateShelterRecord(shelter) {
  const errors = [];
  if (!shelter || typeof shelter !== 'object') {
    return { valid: false, errors: ['Shelter record must be an object.'] };
  }
  const requiredStrings = [
    'id',
    'name',
    'stateId',
    'bodyType',
    'districtLabel',
    'localBodyLabel',
    'authority',
    'geography',
    'ruleVersion',
    'sourceId',
  ];
  for (const field of requiredStrings) {
    if (!sanitizePlainText(shelter[field] ?? '', { multiline: false })) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!ALLOWED_DATA_KINDS.includes(shelter.dataKind)) {
    errors.push(`Invalid dataKind: ${String(shelter.dataKind)}`);
  }
  if (!ALLOWED_TIERS.includes(shelter.tier)) {
    errors.push(`Invalid tier: ${String(shelter.tier)}`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(shelter.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(shelter.freshnessState)}`);
  }
  if (!isValidIsoDate(shelter.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date: ${String(shelter.lastVerifiedAt)}`);
  }
  if (!isOfficialHttpsUrl(shelter.sourceUrl)) {
    errors.push(`sourceUrl must be official HTTPS URL: ${String(shelter.sourceUrl)}`);
  }
  if (!shelter.capacity || typeof shelter.capacity !== 'object') {
    errors.push('Missing capacity object.');
  } else if (!ALLOWED_CAPACITY_STATES.includes(shelter.capacity.state)) {
    errors.push(`Invalid capacity.state: ${String(shelter.capacity.state)}`);
  }
  if (!Array.isArray(shelter.hazardTypes) || shelter.hazardTypes.length === 0) {
    errors.push('hazardTypes must be a non-empty array.');
  }
  if (!shelter.accessibility || typeof shelter.accessibility !== 'object') {
    errors.push('Missing accessibility object.');
  }
  if (!shelter.essentialServices || typeof shelter.essentialServices !== 'object') {
    errors.push('Missing essentialServices object.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local correction report draft before generating export JSON.
 */
export function validateCorrectionReport(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Correction report input must be an object.'] };
  }
  if (!ALLOWED_CORRECTION_CATEGORIES.includes(input.category)) {
    errors.push('Select a valid correction category.');
  }
  const geography = sanitizePlainText(input.geography ?? '', { max: 140, multiline: false });
  if (geography.length < 3) {
    errors.push('Provide the state, district, or local body geography (at least 3 characters).');
  }
  const summary = sanitizePlainText(input.summary ?? '', { max: 800, multiline: true });
  if (summary.length < 15) {
    errors.push('Describe the issue clearly without personal data (at least 15 characters).');
  }
  const rawUrl = sanitizePlainText(input.officialUrl ?? '', { max: 400, multiline: false });
  if (rawUrl && !isOfficialHttpsUrl(rawUrl)) {
    errors.push('Optional official URL must be an HTTPS .gov.in or .nic.in link with no query parameters.');
  }
  return { valid: errors.length === 0, errors };
}
