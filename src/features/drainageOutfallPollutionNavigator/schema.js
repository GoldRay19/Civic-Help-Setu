/**
 * @file schema.js
 * @description Constants, enums, strict date and coordinate validators, and case-record
 * schema validation for Issue #6446 (Public Drainage Outfall Pollution Complaint and
 * Inter-Agency Escalation Navigator).
 *
 * Guarantees:
 * - Zero claims of official complaint submission, acceptance, or legal verification.
 * - Approximate coordinates are optional and capped at 3 decimal places (~110 m).
 * - Strict ISO YYYY-MM-DD calendar validation prevents rollover dates (e.g., 2026-02-31).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const ISSUE_CATEGORIES = Object.freeze([
  'polluted_outfall_discoloration',
  'foam_odor_chemical_sheen',
  'blocked_discharge_point',
  'recurring_contamination',
  'untreated_sewage_bypass',
  'emergency_fish_kill_or_hazard',
]);

export const DEPARTMENT_TYPES = Object.freeze([
  'municipal_swd_sewerage',
  'spcb_pcc_pollution_control',
  'river_basin_or_irrigation',
  'industrial_estate_cetp',
  'highway_or_railway_culvert',
  'drinking_water_overlap',
]);

export const SERVICE_VARIATIONS = Object.freeze([
  'urban_municipal_corporation',
  'municipality_or_nagar_panchayat',
  'cantonment_or_special_area',
  'peri_urban_or_rural_gp',
  'industrial_corridor_boundary',
]);

export const DISCHARGE_FREQUENCY = Object.freeze([
  'single_event',
  'intermittent_weekly',
  'recurring_daily',
  'continuous_24x7',
  'monsoon_or_surge_linked',
]);

export const CASE_STATUSES = Object.freeze([
  'draft_local_only',
  'ready_for_official_portal',
  'externally_lodged_user_note',
  'awaiting_agency_transfer',
  'inspection_requested_user_note',
  'escalated_user_note',
  'reopened_recurring',
  'closed_user_note',
]);

export const SOURCE_FRESHNESS_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'conflicting',
  'missing',
  'unavailable',
]);

export const WATER_AMENDMENT_2024_STATUS = Object.freeze([
  'applicable_direct',
  'depends_on_state_resolution',
]);

export const FRESHNESS_THRESHOLDS = Object.freeze({
  verifiedMaxDays: 90,
  agingMaxDays: 180,
  staleMaxDays: 365,
});

export const INDIA_BOUNDS = Object.freeze({
  minLat: 6.0,
  maxLat: 37.5,
  minLng: 68.0,
  maxLng: 97.5,
  maxDecimals: 3,
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_RE = /^-?\d+(?:\.(\d+))?$/;

/**
 * Validates strict YYYY-MM-DD calendar dates without JS Date rollover.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns whole calendar day difference (endDate - startDate), or null if invalid.
 */
export function diffIsoDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const [sy, sm, sd] = startDate.trim().split('-').map(Number);
  const [ey, em, ed] = endDate.trim().split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86400000);
}

/**
 * Validates optional approximate coordinates within India bounds and <= 3 decimals (~110 m).
 * Never requires exact coordinates so citizen privacy and safety are preserved.
 */
export function validateApproxCoords(latRaw, lngRaw) {
  const latStr = String(latRaw ?? '').trim();
  const lngStr = String(lngRaw ?? '').trim();
  if (!latStr && !lngStr) {
    return { valid: true, coords: null, error: null };
  }
  if (!latStr || !lngStr) {
    return {
      valid: false,
      coords: null,
      error: 'Enter both approximate latitude and longitude, or leave both blank.',
    };
  }
  const latMatch = DECIMAL_RE.exec(latStr);
  const lngMatch = DECIMAL_RE.exec(lngStr);
  if (!latMatch || !lngMatch) {
    return {
      valid: false,
      coords: null,
      error: 'Coordinates must be plain decimal numbers (for example, 19.076 and 72.877).',
    };
  }
  const latDecimals = latMatch[1] ? latMatch[1].length : 0;
  const lngDecimals = lngMatch[1] ? lngMatch[1].length : 0;
  if (latDecimals > INDIA_BOUNDS.maxDecimals || lngDecimals > INDIA_BOUNDS.maxDecimals) {
    return {
      valid: false,
      coords: null,
      error:
        'For privacy, round approximate coordinates to at most 3 decimal places (~110 m) — never store exact home or private-property pins.',
    };
  }
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < INDIA_BOUNDS.minLat ||
    lat > INDIA_BOUNDS.maxLat ||
    lng < INDIA_BOUNDS.minLng ||
    lng > INDIA_BOUNDS.maxLng
  ) {
    return {
      valid: false,
      coords: null,
      error:
        'Approximate coordinates fall outside India bounds (latitude 6.0 to 37.5, longitude 68.0 to 97.5).',
    };
  }
  return { valid: true, coords: { lat, lng }, error: null };
}

/**
 * Validates a local case record draft before saving.
 * Explicitly blocks any field asserting official submission or legal verification.
 */
export function validateCaseRecord(input, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const errors = {};
  const data = input && typeof input === 'object' ? input : {};

  if (data.officiallySubmitted === true) {
    errors.officiallySubmitted =
      'Local workflow notes cannot be marked as officially submitted by Civic Help Setu.';
  }
  if (data.officiallyVerified === true) {
    errors.officiallyVerified =
      'Civic Help Setu cannot mark a complaint as legally or technically verified.';
  }

  const title = String(data.title ?? '').trim();
  if (title.length < 5) {
    errors.title = 'Provide a short descriptive outfall/location label (at least 5 characters).';
  } else if (title.length > 140) {
    errors.title = 'Keep the case label under 140 characters.';
  }

  const stateCode = String(data.stateCode ?? '').trim();
  if (!stateCode) {
    errors.stateCode = 'Select a state/UT (or National / Other fallback).';
  }

  const localityLabel = String(data.localityLabel ?? '').trim();
  if (localityLabel.length < 3) {
    errors.localityLabel =
      'Enter a public area, ward, or landmark label (at least 3 characters; do not enter home addresses).';
  } else if (localityLabel.length > 160) {
    errors.localityLabel = 'Keep the public locality label under 160 characters.';
  }

  if (!ISSUE_CATEGORIES.includes(data.issueCategory)) {
    errors.issueCategory = 'Select a valid outfall pollution or blockage category.';
  }

  if (!DISCHARGE_FREQUENCY.includes(data.frequency)) {
    errors.frequency = 'Select how often the contamination or blockage occurs.';
  }

  if (!SERVICE_VARIATIONS.includes(data.serviceVariation)) {
    errors.serviceVariation = 'Select the local service-area variation.';
  }

  if (data.status && !CASE_STATUSES.includes(data.status)) {
    errors.status = 'Select a valid local tracking status.';
  }

  const observedDate = String(data.observedDate ?? '').trim();
  if (!isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter a valid observation date in YYYY-MM-DD format.';
  } else {
    const daysAhead = diffIsoDays(referenceDate, observedDate);
    if (daysAhead !== null && daysAhead > 0) {
      errors.observedDate = 'Observation date cannot be later than the current reference date.';
    }
  }

  const summary = String(data.observationSummary ?? '').trim();
  if (summary.length < 15) {
    errors.observationSummary =
      'Describe what you safely observed (at least 15 characters) without naming private individuals.';
  } else if (summary.length > 1500) {
    errors.observationSummary = 'Keep observation notes under 1500 characters.';
  }

  const coordCheck = validateApproxCoords(data.approxLat, data.approxLng);
  if (!coordCheck.valid) {
    errors.approxCoords = coordCheck.error;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    approxCoords: coordCheck.coords,
  };
}
