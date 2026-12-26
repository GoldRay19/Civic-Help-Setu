/**
 * @file schemas.js
 * @description Versioned domain constants, data-layer tags, privacy key blocklists,
 * and provenance validators for the Public EV Charging Station Tariff, Uptime and
 * Accessibility Disclosure Explorer (#5508).
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  OPERATOR_FEED: 'operator_feed',
  DERIVED: 'derived',
  PUBLIC_SUBMISSION: 'public_submission',
});

export const CONNECTOR_STANDARDS = Object.freeze([
  'CCS2',
  'Type2',
  'CHAdeMO',
  'Bharat DC-001',
  'Bharat AC-001',
  'LECCS',
]);

export const NOTICE_TYPES = Object.freeze([
  'tariff_revision',
  'temporary_closure',
  'maintenance',
  'commissioning',
]);

export const NOTICE_TYPE_LABELS = Object.freeze({
  tariff_revision: 'Tariff Revision',
  temporary_closure: 'Temporary Closure',
  maintenance: 'Maintenance Window',
  commissioning: 'New Commissioning',
});

export const ACCESSIBILITY_FIELDS = Object.freeze([
  { key: 'stepFreeBay', label: 'Step-free bay & kerb ramp access' },
  { key: 'accessibleParking', label: 'Designated accessible parking bay' },
  { key: 'reachableControls', label: 'Reachable screen & coupler height' },
  { key: 'tactileOrAudioGuidance', label: 'Tactile labels / audio or high-contrast UI' },
  { key: 'shelterAndLighting', label: 'Overhead shelter & night lighting' },
]);

export const AVAILABILITY_STATUSES = Object.freeze({
  LIVE_CONFIRMED: 'live_confirmed',
  STALE_FEED: 'stale_feed',
  STATIC_ONLY: 'static_only',
  TEMPORARY_CLOSURE: 'temporary_closure',
  MAINTENANCE_LIMITED: 'maintenance_limited',
  FEED_CONFLICT: 'feed_conflict',
});

export const FRESHNESS_STATUSES = Object.freeze({
  HEALTHY: 'healthy',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const CORRECTION_TYPES = Object.freeze([
  { id: 'missing_accessibility', label: 'Missing or unverified accessibility details' },
  { id: 'missing_tariff', label: 'Missing or incomplete published tariff components' },
  { id: 'stale_operator_feed', label: 'Stale or offline operator live status feed' },
  { id: 'contradictory_record', label: 'Contradictory tariff, hours, or outage notice' },
  { id: 'temporary_outage_unlisted', label: 'Unlisted temporary closure or broken charger' },
  { id: 'duplicate_station', label: 'Duplicate station listing or co-located bay mismatch' },
  { id: 'incorrect_connector_or_hours', label: 'Incorrect connector standard, kW, or hours' },
  { id: 'broken_official_url', label: 'Broken or superseded official source URL' },
]);

export const CORRECTION_STATUSES = Object.freeze([
  'queued',
  'under_review',
  'needs_evidence',
  'verified_for_draft',
  'rejected',
]);

export const BASE_TARIFF_DISCLAIMER =
  'Published base tariffs may exclude applicable GST/taxes, parking charges, convenience/app fees, or session-specific idle/overstay charges.';

export const NO_LIVE_AVAILABILITY_DISCLAIMER =
  'Real-time charger availability is never inferred from static directory listings or community reports; live counts appear only when an operator feed supplies current status with a recent verified timestamp.';

export const PRIVACY_COLLECTION_NOTICE =
  'Privacy-safe by design: this explorer does not collect payment credentials, vehicle registration numbers, or precise user travel histories.';

export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Keys forbidden anywhere in persisted records, correction drafts, or exports
 * to guarantee zero collection of payment credentials, vehicle registration
 * numbers, precise user travel histories, or sensitive personal identifiers.
 */
export const FORBIDDEN_PRIVACY_KEYS = Object.freeze([
  // Payment credentials
  'cardNumber',
  'card_number',
  'cvv',
  'cvc',
  'expiryDate',
  'upiId',
  'upi_id',
  'vpa',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'ifscCode',
  'paymentToken',
  'paymentMethodToken',
  'walletPin',
  // Vehicle registration numbers
  'vehicleRegistration',
  'vehicle_registration',
  'vehicleNumber',
  'vehicle_number',
  'licensePlate',
  'license_plate',
  'registrationNumber',
  'rcNumber',
  'rc_number',
  'vin',
  'chassisNumber',
  // Precise user travel histories
  'travelHistory',
  'travel_history',
  'tripHistory',
  'trip_history',
  'routeTrace',
  'route_trace',
  'originCoords',
  'destinationCoords',
  'gpsBreadcrumbs',
  'gps_breadcrumbs',
  'userLocationHistory',
  'preciseUserLocation',
  // Personal identifiers
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'passport',
  'phone',
  'mobile',
  'email',
  'personalEmail',
  'personalPhone',
  'homeAddress',
  'reporterName',
  'userName',
  'password',
  'token',
  'secret',
  'apiKey',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidIsoDateTime(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_PATTERN.test(value)) return false;
  if (ISO_DATE_PATTERN.test(value)) return isValidIsoDate(value);
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf());
}

export function toTimestampMs(value) {
  if (!isValidIsoDateTime(value)) return NaN;
  const normalized = ISO_DATE_PATTERN.test(value) ? `${value}T00:00:00.000Z` : value;
  return new Date(normalized).getTime();
}

export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function findForbiddenKeysDeep(value, path = '') {
  const findings = [];
  if (!value || typeof value !== 'object') return findings;

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      findings.push(...findForbiddenKeysDeep(item, `${path}[${index}]`));
    });
    return findings;
  }

  const normalizedBlocklist = new Set(FORBIDDEN_PRIVACY_KEYS.map((k) => k.toLowerCase()));
  for (const [key, child] of Object.entries(value)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (normalizedBlocklist.has(key.toLowerCase())) {
      findings.push(nextPath);
    }
    findings.push(...findForbiddenKeysDeep(child, nextPath));
  }
  return findings;
}
