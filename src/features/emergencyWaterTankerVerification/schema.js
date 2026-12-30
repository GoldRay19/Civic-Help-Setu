/**
 * @file schema.js
 * @description Versioned schema, enums, calendar-date validation, official URL
 * allowlist checks, report-status transition rules, and anti-certification /
 * anti-telemetry guardrails for the Emergency Domestic Water Tanker Quality,
 * Schedule and Grievance Verification System (#8101).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const REVIEW_DUE_DAYS = 60;
export const STALE_AFTER_DAYS = 90;
export const DUPLICATE_DATE_WINDOW_DAYS = 3;
export const PRIVACY_SUPPRESSION_THRESHOLD = 5;

export const MANDATORY_NON_LAB_WARNING =
  'User-submitted reports are UNVERIFIED resident observations — NEVER laboratory results, microbiological tests, or proof of drinking-water safety or contamination.';

export const MANDATORY_NON_CERTIFICATION_WARNING =
  'Civic Help Setu does NOT certify tanker water as safe or potable, does NOT verify unverified quality claims as fact, and does NOT submit or live-sync complaints with government portals.';

export const RECORD_LAYERS = Object.freeze([
  'official',
  'derived',
  'citizen_report',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'review_due_soon',
  'stale',
  'conflicting',
  'unavailable',
  'missing_date',
  'incomplete',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified (Within 60 Days)',
  review_due_soon: 'Review Due Soon (61–90 Days / Clock Skew)',
  stale: 'Stale (> 90 Days Old — Re-verify)',
  conflicting: 'Conflicting Official Updates',
  unavailable: 'Source Unavailable / Invalid Link',
  missing_date: 'Missing Verification Date',
  incomplete: 'Incomplete Static Schedule / Details',
});

export const SUPPLY_POINT_TYPES = Object.freeze([
  'filling_station',
  'booster_depot',
  'emergency_standpost',
  'zonal_reservoir',
  'testing_drop_off',
]);

export const SUPPLY_POINT_TYPE_LABELS = Object.freeze({
  filling_station: 'Authorized Tanker Filling Station',
  booster_depot: 'Booster Pumping Depot',
  emergency_standpost: 'Notified Emergency Supply Point',
  zonal_reservoir: 'Zonal Storage Reservoir Depot',
  testing_drop_off: 'Official Water-Testing / Sample Desk',
});

export const ADVISORY_CATEGORIES = Object.freeze([
  'drinking_water_standard',
  'lab_accreditation',
  'quality_monitoring_portal',
  'utility_quality_report',
  'boil_or_precaution_guidance',
  'grievance_redressal',
]);

export const ADVISORY_CATEGORY_LABELS = Object.freeze({
  drinking_water_standard: 'Drinking Water Standard',
  lab_accreditation: 'Laboratory Accreditation',
  quality_monitoring_portal: 'Public Monitoring Portal',
  utility_quality_report: 'Utility Water Quality Report',
  boil_or_precaution_guidance: 'Precaution & Testing Framework',
  grievance_redressal: 'Official Grievance Escalation',
});

export const REPORT_CATEGORIES = Object.freeze([
  'missed_tanker',
  'late_tanker',
  'unauthorized_provider_concern',
  'odour_discolouration_observation',
  'seal_or_hygiene_concern',
  'overcharging_concern',
  'schedule_discrepancy',
]);

export const REPORT_CATEGORY_LABELS = Object.freeze({
  missed_tanker: 'Missed Tanker Window',
  late_tanker: 'Delayed Tanker Arrival',
  unauthorized_provider_concern: 'Unverified / Unauthorized Provider Concern',
  odour_discolouration_observation: 'Odour / Discolouration Observation (Not a Lab Test)',
  seal_or_hygiene_concern: 'Valve Seal / Tank Hygiene Observation (Not a Lab Test)',
  overcharging_concern: 'Tariff / Overcharging Concern',
  schedule_discrepancy: 'Published Schedule Mismatch',
});

export const REPORT_STATUSES = Object.freeze([
  'submitted_locally',
  'duplicate_linked',
  'acknowledged_ref_recorded',
  'under_authority_review',
  'testing_requested',
  'resolved_reported',
  'closed_unverified',
]);

export const REPORT_STATUS_LABELS = Object.freeze({
  submitted_locally: 'Logged Locally (Unverified)',
  duplicate_linked: 'Linked as Duplicate (Unverified)',
  acknowledged_ref_recorded: 'Official Docket Ref Recorded (Local)',
  under_authority_review: 'Awaiting Authority Review (Resident-Tracked)',
  testing_requested: 'Lab Testing Requested by Resident (Pending Official Lab)',
  resolved_reported: 'Marked Resolved by Resident (Not Lab-Certified)',
  closed_unverified: 'Closed Without Official Verification',
});

/**
 * Allowed local status transitions. None of these transitions certify water
 * as potable, mark a resident report as a lab result, or imply live govt sync.
 */
export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  submitted_locally: Object.freeze([
    'duplicate_linked',
    'acknowledged_ref_recorded',
    'under_authority_review',
    'testing_requested',
    'resolved_reported',
    'closed_unverified',
  ]),
  duplicate_linked: Object.freeze([
    'submitted_locally',
    'acknowledged_ref_recorded',
    'closed_unverified',
  ]),
  acknowledged_ref_recorded: Object.freeze([
    'duplicate_linked',
    'under_authority_review',
    'testing_requested',
    'resolved_reported',
    'closed_unverified',
  ]),
  under_authority_review: Object.freeze([
    'testing_requested',
    'resolved_reported',
    'closed_unverified',
  ]),
  testing_requested: Object.freeze([
    'under_authority_review',
    'resolved_reported',
    'closed_unverified',
  ]),
  resolved_reported: Object.freeze(['under_authority_review', 'closed_unverified']),
  closed_unverified: Object.freeze(['submitted_locally']),
});

/**
 * Fields that must never be stored, displayed as fact, or exported in any
 * record — covering fake water-safety certifications, fake lab verification,
 * live tanker GPS/ETA speculation, driver personal info, and resident PII.
 */
export const FORBIDDEN_KEYS = Object.freeze([
  'waterSafeCertified',
  'potabilityCertified',
  'isSafeToDrink',
  'labResultVerified',
  'isOfficialLabResult',
  'labApproved',
  'liveGps',
  'liveGpsTracking',
  'liveTankerLocation',
  'liveEtaMinutes',
  'vehicleCoordinates',
  'driverPersonalPhone',
  'driverName',
  'exactHouseNo',
  'doorNo',
  'flatNo',
  'residentAddress',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'bankAccount',
  'otp',
  'password',
  'rawReference',
]);

/**
 * Explicit allowlist of exact non-.gov.in/.nic.in official accreditation hosts
 * already verified in this repository (NABL India). All other allowed hosts
 * must end strictly in .gov.in or .nic.in.
 */
export const ALLOWED_EXACT_OFFICIAL_HOSTS = Object.freeze([
  'nabl-india.org',
  'www.nabl-india.org',
]);

const ALLOWED_GOV_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Parses a strict YYYY-MM-DD calendar date (rejecting impossible dates like
 * 2026-02-30) into a UTC midnight Date object, or null when invalid.
 */
export function parseStrictCalendarDate(value) {
  if (typeof value !== 'string') return null;
  const match = DATE_ONLY_PATTERN.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Validates a timezone-aware ISO-8601 timestamp string.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_TIMESTAMP_PATTERN.exec(value.trim());
  if (!match) return false;
  const datePart = `${match[1]}-${match[2]}-${match[3]}`;
  if (!parseStrictCalendarDate(datePart)) return false;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  if (hour > 23 || minute > 59 || second > 59) return false;
  return !Number.isNaN(Date.parse(value));
}

/**
 * Returns whole-day difference: referenceDate - targetDate.
 * Positive means targetDate is in the past; negative means future clock skew.
 */
export function daysBetweenDates(targetDateStr, referenceDateStr) {
  const target = parseStrictCalendarDate(targetDateStr);
  const reference = parseStrictCalendarDate(referenceDateStr);
  if (!target || !reference) return null;
  return Math.round((reference.getTime() - target.getTime()) / 86400000);
}

/**
 * Validates an official source URL: must use HTTPS, have no embedded
 * credentials, and belong strictly to .gov.in, .nic.in, or ALLOWED_EXACT_OFFICIAL_HOSTS.
 * Returns normalized URL string or null.
 */
export function safeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  const isGovSuffix = ALLOWED_GOV_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length,
  );
  const isExactAllowed = ALLOWED_EXACT_OFFICIAL_HOSTS.includes(host);
  if (!isGovSuffix && !isExactAllowed) return null;
  return parsed.toString();
}

/**
 * Checks if a user-entered string contains wording suggesting a safety or
 * laboratory-certification claim so the UI can attach an explicit warning
 * (never silently accepting it as verified fact).
 */
export function detectUnverifiedSafetyClaimText(text) {
  if (typeof text !== 'string' || text.trim().length === 0) return false;
  return /\b(?:lab[- ]?certified|certified\s+safe|100%\s+safe|guaranteed\s+safe|officially\s+potable|tested\s+safe|verified\s+potable|zero\s+bacteria\s+confirmed)\b/i.test(
    text,
  );
}

/**
 * Validates a resident report record shape and invariants.
 * Returns array of validation error strings (empty array means valid).
 */
export function validateResidentReportInvariants(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return ['Report record must be an object.'];
  }
  if (report.layer !== 'citizen_report') {
    errors.push('Report layer must always be citizen_report.');
  }
  if (report.verifiedOfficial !== false) {
    errors.push('Resident reports can never set verifiedOfficial to true.');
  }
  if (report.isLaboratoryResult !== false) {
    errors.push('Resident reports can never set isLaboratoryResult to true.');
  }
  if (!REPORT_CATEGORIES.includes(report.category)) {
    errors.push('Invalid report category.');
  }
  if (!REPORT_STATUSES.includes(report.status)) {
    errors.push('Invalid report status.');
  }
  if (!parseStrictCalendarDate(report.observedDate)) {
    errors.push('observedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    typeof report.serviceZone !== 'string' ||
    report.serviceZone.trim().length < 2
  ) {
    errors.push('serviceZone is required.');
  }
  return errors;
}
