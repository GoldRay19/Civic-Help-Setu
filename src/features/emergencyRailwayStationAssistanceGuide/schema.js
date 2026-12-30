import { safeHttpUrl } from '../../utils/safeContent.js';

export const GUIDE_VERSION = '2026.12.30';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const REVIEW_WINDOW_DAYS = 90;
export const STALE_THRESHOLD_DAYS = 180;

export const ALLOWED_LANGUAGES = Object.freeze(['en', 'hi']);

export const ALLOWED_JURISDICTIONS = Object.freeze([
  'indian_railways_national',
  'zonal_divisional_railway',
  'statutory_welfare_body',
  'metro_or_state_rail',
  'international_non_scope',
]);

export const ALLOWED_PASSENGER_GROUPS = Object.freeze([
  'stranded_passengers',
  'older_adults',
  'persons_with_disabilities',
  'families',
]);

export const ALLOWED_SOURCE_STATUSES = Object.freeze([
  'verified',
  'stale',
  'outdated',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_CONTACT_STATUSES = Object.freeze([
  'verified_national',
  'verify_locally',
  'outdated',
  'unavailable',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'station_directory_entry',
  'illustrative_edge_case',
]);

export const ALLOWED_DISRUPTION_TYPES = Object.freeze([
  'major_delay',
  'cancellation',
  'diversion_short_termination',
  'crowd_surge',
  'weather_or_safety_halt',
]);

export const ALLOWED_ACCESSIBILITY_FIELD_KEYS = Object.freeze([
  'stepFreeRoute',
  'wheelchairAssistancePoint',
  'accessibleToilet',
  'drinkingWaterAndRest',
  'familySupportPoint',
  'tactileGuidance',
  'medicalEmergencyDesk',
]);

export const ALLOWED_FIELD_VERIFICATION_STATES = Object.freeze([
  'verified',
  'unverified',
  'missing',
  'unavailable',
]);

export const ALLOWED_GAP_CATEGORIES = Object.freeze([
  'outdated_contact',
  'missing_accessibility_detail',
  'broken_or_unavailable_source',
  'wrong_jurisdiction',
  'translation_issue',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PRIVATE_IPV4_RE = /^(?:10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|0\.)/;

/**
 * Strict ISO calendar date check (YYYY-MM-DD). Rejects invalid calendar dates
 * such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates public HTTPS URLs only. Rejects HTTP, javascript:, data:, embedded
 * credentials, localhost, loopback, .local, and private RFC1918 IPv4 hosts.
 */
export function isPublicHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      PRIVATE_IPV4_RE.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Source id is required.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Source title is required.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Source authority is required.');
  }
  if (!ALLOWED_JURISDICTIONS.includes(source.jurisdiction)) {
    errors.push('Source jurisdiction must be a recognised scope.');
  }
  if (!ALLOWED_SOURCE_STATUSES.includes(source.dataStatus)) {
    errors.push('Source dataStatus must be a valid verification status.');
  }
  if (source.url && !isPublicHttpsUrl(source.url)) {
    errors.push('Source URL must be a valid public HTTPS URL.');
  }
  if (!source.url && source.dataStatus === 'verified') {
    errors.push('Verified sources must include a public HTTPS URL.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('Source lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (!source.lastVerifiedDate && source.dataStatus === 'verified') {
    errors.push('Verified sources must include a lastVerifiedDate.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateStationRecord(station) {
  const errors = [];
  if (!station || typeof station !== 'object') {
    return { valid: false, errors: ['Station record must be an object.'] };
  }
  if (!station.id || typeof station.id !== 'string') {
    errors.push('Station id is required.');
  }
  if (!station.code || typeof station.code !== 'string') {
    errors.push('Station code is required.');
  }
  if (!station.name || typeof station.name !== 'string') {
    errors.push('Station name is required.');
  }
  if (!ALLOWED_JURISDICTIONS.includes(station.jurisdiction)) {
    errors.push('Station jurisdiction is invalid.');
  }
  if (!ALLOWED_SOURCE_STATUSES.includes(station.sourceStatus)) {
    errors.push('Station sourceStatus is invalid.');
  }
  if (!ALLOWED_CONTACT_STATUSES.includes(station.contactStatus)) {
    errors.push('Station contactStatus is invalid.');
  }
  if (!ALLOWED_DATA_KINDS.includes(station.dataKind)) {
    errors.push('Station dataKind is invalid.');
  }
  if (station.officialSourceUrl && !isPublicHttpsUrl(station.officialSourceUrl)) {
    errors.push('Station officialSourceUrl must be a valid public HTTPS URL.');
  }
  if (station.lastVerifiedDate && !isValidIsoDate(station.lastVerifiedDate)) {
    errors.push('Station lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (station.claimsLiveAvailability === true || station.claimsStaffAvailable === true) {
    errors.push('Station records must not claim live staff or facility availability.');
  }
  if (station.accessibilityDetails && typeof station.accessibilityDetails === 'object') {
    for (const [key, entry] of Object.entries(station.accessibilityDetails)) {
      if (!ALLOWED_ACCESSIBILITY_FIELD_KEYS.includes(key)) {
        errors.push(`Unknown accessibility field: ${key}`);
        continue;
      }
      if (!entry || !ALLOWED_FIELD_VERIFICATION_STATES.includes(entry.status)) {
        errors.push(`Accessibility field ${key} has an invalid verification status.`);
      }
      if (entry?.status === 'verified' && !entry.sourceId && !isPublicHttpsUrl(entry.sourceUrl)) {
        errors.push(`Verified accessibility field ${key} must cite a verified source.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateGapReportInput(input) {
  const errors = {};
  const stationCode = typeof input?.stationCode === 'string' ? input.stationCode.trim() : '';
  const issueCategory = typeof input?.issueCategory === 'string' ? input.issueCategory.trim() : '';
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  const officialUrl = typeof input?.officialUrl === 'string' ? input.officialUrl.trim() : '';

  if (!stationCode) {
    errors.stationCode = 'Enter a station code or name (e.g., NDLS or CSMT).';
  } else if (stationCode.length > 80) {
    errors.stationCode = 'Keep the station code or name within 80 characters.';
  }

  if (!ALLOWED_GAP_CATEGORIES.includes(issueCategory)) {
    errors.issueCategory = 'Select the type of information gap.';
  }

  if (description.length < 15) {
    errors.description = 'Describe what looks outdated or missing in at least 15 characters.';
  } else if (description.length > 600) {
    errors.description = 'Keep the description within 600 characters.';
  }

  if (officialUrl && !isPublicHttpsUrl(officialUrl)) {
    errors.officialUrl = 'Provide a public HTTPS official URL (no http://, localhost, or private IP).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
