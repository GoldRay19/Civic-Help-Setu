/**
 * Strict schema, ISO date, official URL, provider, and draft validators
 * for Issue #8093.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_VERIFICATION_TIERS = Object.freeze([
  'official_reference',
  'illustrative_demo',
  'unconfirmed_community',
]);

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_PROVIDER_TYPES = Object.freeze([
  'pet_friendly_shelter',
  'co_location_annex',
  'temporary_boarding',
  'animal_welfare_authority',
  'municipal_reunification_desk',
  'community_report',
]);

export const ALLOWED_CAPACITY_STATES = Object.freeze([
  'reported_available',
  'limited_space',
  'full_reported',
  'call_to_confirm',
  'conflicting',
  'outdated',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_SPECIES = Object.freeze([
  'dogs',
  'cats',
  'small_pets',
  'service_animals',
  'birds',
  'livestock_referral',
]);

export const ALLOWED_COMMUNITY_REPORT_TYPES = Object.freeze([
  'policy_change',
  'temporary_boarding_lead',
  'capacity_update',
  'reunification_desk_update',
  'outdated_or_broken_link',
  'privacy_or_safety_concern',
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
 * Allows only HTTPS Indian official `.gov.in` or `.nic.in` URLs with no
 * embedded credentials, query parameters, or fragments.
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
 * Validates an official authority / municipal service record.
 */
export function validateOfficialSource(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const required = ['id', 'title', 'authority', 'category', 'geography', 'ruleVersion', 'summary'];
  for (const field of required) {
    if (!sanitizePlainText(record[field] ?? '', { multiline: false })) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be a clean HTTPS .gov.in or .nic.in URL: ${record.sourceUrl}`);
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`lastVerifiedAt must be a valid YYYY-MM-DD date: ${record.lastVerifiedAt}`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${record.freshnessState}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a directory provider entry (official shelter policy, illustrative
 * demo provider, or unconfirmed community report).
 */
export function validateProviderRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Provider record must be an object.'] };
  }
  const requiredStrings = [
    'id',
    'name',
    'stateId',
    'coarseZone',
    'managingBody',
    'contactChannel',
    'updateStatusNote',
    'policySummary',
  ];
  for (const field of requiredStrings) {
    if (!sanitizePlainText(record[field] ?? '', { multiline: false })) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!ALLOWED_VERIFICATION_TIERS.includes(record.verificationTier)) {
    errors.push(`Invalid verificationTier: ${record.verificationTier}`);
  }
  if (!ALLOWED_PROVIDER_TYPES.includes(record.providerType)) {
    errors.push(`Invalid providerType: ${record.providerType}`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${record.freshnessState}`);
  }
  if (!ALLOWED_CAPACITY_STATES.includes(record.capacityState)) {
    errors.push(`Invalid capacityState: ${record.capacityState}`);
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`lastVerifiedAt must be a valid YYYY-MM-DD date: ${record.lastVerifiedAt}`);
  }
  if (!isValidIsoDate(record.lastUpdatedAt)) {
    errors.push(`lastUpdatedAt must be a valid YYYY-MM-DD date: ${record.lastUpdatedAt}`);
  }
  if (record.sourceUrl && !isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be a clean HTTPS .gov.in or .nic.in URL: ${record.sourceUrl}`);
  }
  if (!record.petPolicy || typeof record.petPolicy !== 'object') {
    errors.push('Missing petPolicy object.');
  } else {
    if (!Array.isArray(record.petPolicy.acceptedSpecies)) {
      errors.push('petPolicy.acceptedSpecies must be an array.');
    } else {
      for (const s of record.petPolicy.acceptedSpecies) {
        if (!ALLOWED_SPECIES.includes(s)) {
          errors.push(`Unknown species code: ${s}`);
        }
      }
    }
    if (!sanitizePlainText(record.petPolicy.accommodationMode ?? '', { multiline: false })) {
      errors.push('Missing petPolicy.accommodationMode.');
    }
    if (!sanitizePlainText(record.petPolicy.rulesNote ?? '', { multiline: false })) {
      errors.push('Missing petPolicy.rulesNote.');
    }
  }
  // Privacy invariant: exact locations & private owner fields are disallowed
  const forbiddenKeys = [
    'ownerName',
    'ownerPhone',
    'ownerEmail',
    'exactAddress',
    'streetAddress',
    'gps',
    'latitude',
    'longitude',
    'microchipId',
  ];
  for (const key of forbiddenKeys) {
    if (key in record && record[key]) {
      errors.push(`Forbidden private field present: ${key}`);
    }
  }
  if (record.verificationTier === 'unconfirmed_community' && !record.unconfirmedWarning) {
    errors.push('Unconfirmed community reports must include unconfirmedWarning.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an unsent community report / policy update draft before output.
 */
export function validateCommunityReportInput(input = {}) {
  const errors = [];
  if (!ALLOWED_COMMUNITY_REPORT_TYPES.includes(input.reportType)) {
    errors.push('Please select a valid report category.');
  }
  const coarseArea = sanitizePlainText(input.coarseArea ?? '', { max: 120, multiline: false });
  if (coarseArea.length < 3) {
    errors.push('Provide a coarse city, district, or ward name (minimum 3 characters; no exact street address).');
  }
  const summary = sanitizePlainText(input.summary ?? '', { max: 1000, multiline: true });
  if (summary.length < 15) {
    errors.push('Provide a brief factual summary (minimum 15 characters).');
  }
  if (input.sourceUrl && !isOfficialHttpsUrl(input.sourceUrl)) {
    errors.push('Optional source link must be a clean HTTPS .gov.in or .nic.in URL without query parameters.');
  }
  if (input.privacyConfirmed !== true) {
    errors.push('Confirm that no owner private details or exact locations of vulnerable animals are included.');
  }
  return { valid: errors.length === 0, errors };
}
