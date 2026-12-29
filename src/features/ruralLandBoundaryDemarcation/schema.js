/**
 * @file schema.js
 * @description Constants, enums, strict calendar date validation, bounded
 * approximate-coordinate validation, and local case-note schema validator
 * for Issue #7276: Rural Land Boundary Demarcation and Survey Objection Navigator.
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const EXPIRED_AFTER_DAYS = 365;

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'conflicting',
  'missing',
  'unavailable',
]);

export const GOVERNANCE_TIERS = Object.freeze([
  'national',
  'state',
  'district',
  'tehsil_taluka',
  'village',
  'civil_court',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  national: 'National / Central Reference',
  state: 'State Revenue / Land Records',
  district: 'District / Collector / Commissioner',
  tehsil_taluka: 'Sub-Division / Tehsil / Taluka',
  village: 'Village / Field Survey Team',
  civil_court: 'Civil Court (Title Remedy Only)',
});

export const WORKFLOW_SCENARIOS = Object.freeze([
  'request_demarcation',
  'obtain_records',
  'disputed_measurement_objection',
  'notice_hearing_prep',
  'abadi_svamitva_discrepancy',
  'post_order_appeal',
]);

export const RECORD_CONDITION_OPTIONS = Object.freeze([
  'complete_and_consistent',
  'missing_pages_or_sketch',
  'conflicting_map_versions',
  'no_public_record_found',
]);

export const NOTICE_STATUS_OPTIONS = Object.freeze([
  'no_notice_yet',
  'notice_received_scheduled',
  'notice_rescheduled_or_missing_date',
  'ex_parte_or_no_notice_alleged',
  'order_received_considering_appeal',
]);

export const CASE_STAGES = Object.freeze([
  'records_check',
  'demarcation_prep',
  'application_filed_external',
  'field_survey_scheduled',
  'objection_hearing_prep',
  'order_received_external',
  'appeal_or_civil_review',
]);

export const CASE_STAGE_LABELS = Object.freeze({
  records_check: '1. Records & Map Check',
  demarcation_prep: '2. Demarcation Application Prep',
  application_filed_external: '3. Filed Externally (User-Recorded)',
  field_survey_scheduled: '4. Notice / Field Survey Pending',
  objection_hearing_prep: '5. Objection / Hearing Prep',
  order_received_external: '6. Order Recorded (Unverified)',
  appeal_or_civil_review: '7. Appeal / Legal-Aid Review',
});

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  USER_ENTERED: 'user_entered',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates strict YYYY-MM-DD calendar date (rejects e.g. 2026-02-31).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const [y, m, d] = value.trim().split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Computes integer days between two ISO dates (reference - target).
 * Returns null if either date is invalid.
 */
export function daysBetweenIsoDates(targetDate, referenceDate) {
  if (!isValidIsoDate(targetDate) || !isValidIsoDate(referenceDate)) {
    return null;
  }
  const [ty, tm, td] = targetDate.trim().split('-').map(Number);
  const [ry, rm, rd] = referenceDate.trim().split('-').map(Number);
  const targetMs = Date.UTC(ty, tm - 1, td);
  const refMs = Date.UTC(ry, rm - 1, rd);
  return Math.round((refMs - targetMs) / 86400000);
}

/**
 * Adds integer days to a strict YYYY-MM-DD date and returns YYYY-MM-DD.
 * Returns null if input date is invalid.
 */
export function addDaysToIsoDate(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(days)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(days)));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Validates optional coarse approximate coordinates inside India bounds,
 * capped at 3 decimal places (~110 m) to prevent exact-property pin exposure.
 */
export function validateApproximateCoordinates(rawLat, rawLng) {
  const latStr = String(rawLat ?? '').trim();
  const lngStr = String(rawLng ?? '').trim();
  if (!latStr && !lngStr) {
    return { valid: true, provided: false, lat: null, lng: null };
  }
  if (!latStr || !lngStr) {
    return {
      valid: false,
      provided: true,
      error: 'Enter both approximate latitude and longitude, or leave both blank.',
    };
  }
  const decimalPattern = /^-?\d+(?:\.\d{1,3})?$/;
  if (!decimalPattern.test(latStr) || !decimalPattern.test(lngStr)) {
    return {
      valid: false,
      provided: true,
      error: 'Round coordinates to at most 3 decimal places (~110 m) to protect privacy.',
    };
  }
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, provided: true, error: 'Coordinates must be valid numbers.' };
  }
  if (lat < 6 || lat > 38 || lng < 68 || lng > 98) {
    return {
      valid: false,
      provided: true,
      error: 'Approximate coordinates must fall within India bounds (lat 6–38, lng 68–98).',
    };
  }
  return { valid: true, provided: true, lat, lng };
}

/**
 * Validates a local boundary-demarcation case-note entry.
 * Explicitly forbids self-certified legal/official status flags.
 */
export function validateCaseEntry(entry, { validStateCodes = [] } = {}) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Entry payload is invalid.' } };
  }

  if (entry.titleDetermined === true || entry.officiallyConfirmed === true) {
    errors.authority =
      'This tool cannot certify land title or mark a measurement as officially confirmed.';
  }

  const label = String(entry.parcelAlias ?? '').trim();
  if (label.length < 3 || label.length > 80) {
    errors.parcelAlias = 'Enter a non-identifying parcel alias (3–80 characters).';
  }

  if (!validStateCodes.includes(entry.stateCode)) {
    errors.stateCode = 'Select a supported state/UT profile or "Other State / UT".';
  }

  if (!WORKFLOW_SCENARIOS.includes(entry.scenarioId)) {
    errors.scenarioId = 'Select a valid workflow scenario.';
  }

  if (!CASE_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid preparation stage.';
  }

  if (!isValidIsoDate(entry.eventDate)) {
    errors.eventDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }

  if (entry.orderOrNoticeDate) {
    if (!isValidIsoDate(entry.orderOrNoticeDate)) {
      errors.orderOrNoticeDate = 'Enter a valid notice/order date in YYYY-MM-DD format.';
    }
  }

  if (entry.hearingDate) {
    if (!isValidIsoDate(entry.hearingDate)) {
      errors.hearingDate = 'Enter a valid hearing/survey date in YYYY-MM-DD format.';
    }
  }

  const notes = String(entry.notes ?? '').trim();
  if (notes.length > 1200) {
    errors.notes = 'Keep notes under 1,200 characters.';
  }

  if (entry.approxLat !== undefined || entry.approxLng !== undefined) {
    const coords = validateApproximateCoordinates(entry.approxLat, entry.approxLng);
    if (!coords.valid) {
      errors.coordinates = coords.error;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
