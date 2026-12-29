/**
 * @file schema.js
 * @description Strict validators and canonical constants for the Road Safety
 * Blackspot Reporting and Engineering Review Workflow (#7289).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_THRESHOLD_DAYS = 180;
export const DEFAULT_CLUSTER_RADIUS_METERS = 150;

export const ALLOWED_DATA_KINDS = [
  'official_reference',
  'illustrative_edge_case',
  'citizen_observation',
  'official_record_logged',
];

export const ALLOWED_SOURCE_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
];

export const ROAD_CLASS_KEYS = [
  'national_highway',
  'state_highway_mdr',
  'municipal_urban',
  'rural_pmgsy',
  'unclear_disputed',
];

export const ISSUE_TYPE_KEYS = [
  'sightline_geometry',
  'signage_markings',
  'pedestrian_crossing',
  'lighting_visibility',
  'junction_signal',
  'surface_drainage',
  'speeding_calming',
  'unknown_multifactor',
];

export const OBSERVATION_TIME_KEYS = [
  'daytime',
  'dusk_dawn',
  'night',
  'rain_wet',
  'peak_hours',
  'recurring_all_day',
];

export const REVIEW_STATUS_KEYS = [
  'observation_logged',
  'duplicate_checked',
  'agency_identified',
  'awaiting_official_filing',
  'official_acknowledgement_logged',
  'engineering_inspection_logged',
  'countermeasure_planned',
  'work_in_progress',
  'post_intervention_review',
  'closed_resolved',
  'reopened_recurring',
];

export const STATUS_ENTRY_ROLES = [
  'citizen_observation',
  'official_record_logged',
];

export const DEFAULT_MAP_BOUNDS = {
  // India generalized display bounds for offline reference grid
  minLat: 8.0,
  maxLat: 35.5,
  minLng: 68.0,
  maxLng: 97.5,
};

/**
 * Validates strict YYYY-MM-DD ISO calendar dates (rejects impossible dates
 * such as 2026-02-30 or 2026-13-01).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1950 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Returns whole days from `fromIso` to `toIso` (positive if `toIso` is later).
 * Returns null if either date is invalid.
 */
export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Validates optional WGS-84 coordinates. Accepts finite lat in [-90, 90] and
 * lng in [-180, 180]. Rejects NaN, Infinity, empty strings, or swapped bounds.
 */
export function validateCoordinates(lat, lng, { restrictToIndia = true } = {}) {
  const errors = [];
  const hasLat = lat !== null && lat !== undefined && String(lat).trim() !== '';
  const hasLng = lng !== null && lng !== undefined && String(lng).trim() !== '';

  if (!hasLat && !hasLng) {
    return { valid: true, provided: false, lat: null, lng: null, errors: [] };
  }
  if (hasLat !== hasLng) {
    errors.push('Provide both latitude and longitude, or leave both blank and describe a landmark.');
    return { valid: false, provided: true, lat: null, lng: null, errors };
  }

  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
    errors.push('Latitude must be a number between -90 and 90.');
  }
  if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
    errors.push('Longitude must be a number between -180 and 180.');
  }

  if (errors.length === 0 && restrictToIndia) {
    if (
      latNum < DEFAULT_MAP_BOUNDS.minLat - 1.5 ||
      latNum > DEFAULT_MAP_BOUNDS.maxLat + 2.0 ||
      lngNum < DEFAULT_MAP_BOUNDS.minLng - 1.0 ||
      lngNum > DEFAULT_MAP_BOUNDS.maxLng + 1.0
    ) {
      errors.push(
        'Coordinates fall outside the India reference grid (approx. lat 6.5–37.5, lng 67.0–98.5). Verify lat/lng are not swapped.'
      );
    }
  }

  return {
    valid: errors.length === 0,
    provided: true,
    lat: errors.length === 0 ? latNum : null,
    lng: errors.length === 0 ? lngNum : null,
    errors,
  };
}

/**
 * Validates an official source catalog entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}`);
  }
  if (!ALLOWED_SOURCE_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}`);
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${source.lastVerifiedDate}`);
  }
  if (source.expiresOn && !isValidIsoDate(source.expiresOn)) {
    errors.push(`Invalid expiresOn: ${source.expiresOn}`);
  }
  if (source.url && (typeof source.url !== 'string' || !source.url.startsWith('https://'))) {
    errors.push('Source URL must use HTTPS.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen blackspot observation report before saving locally.
 */
export function validateReportInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Report input is missing.' } };
  }

  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.stateId = 'Select a state or union territory.';
  }
  if (!ROAD_CLASS_KEYS.includes(input.roadClass)) {
    errors.roadClass = 'Select the road classification (or "Unclear / disputed").';
  }
  if (!ISSUE_TYPE_KEYS.includes(input.issueType)) {
    errors.issueType = 'Select the primary engineering risk or hazard type.';
  }

  const locationLabel = typeof input.locationLabel === 'string' ? input.locationLabel.trim() : '';
  if (locationLabel.length < 5) {
    errors.locationLabel = 'Enter a landmark, junction name, or chainage (at least 5 characters).';
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < 12) {
    errors.description =
      'Describe the recurring hazard or sightline/road defect (at least 12 characters). Do not include victim names or plate numbers.';
  }

  const observedDate = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  }

  const coordCheck = validateCoordinates(input.lat, input.lng, { restrictToIndia: true });
  if (!coordCheck.valid) {
    errors.coordinates = coordCheck.errors[0];
  }

  const recurringCount = input.recurringCount;
  if (recurringCount !== '' && recurringCount !== null && recurringCount !== undefined) {
    const n = Number(recurringCount);
    if (!Number.isInteger(n) || n < 0 || n > 500) {
      errors.recurringCount = 'Enter a whole number between 0 and 500 (or leave blank if unknown).';
    }
  }

  if (input.observationTime && !OBSERVATION_TIME_KEYS.includes(input.observationTime)) {
    errors.observationTime = 'Select a valid time/condition option.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    coordinates: coordCheck,
  };
}

/**
 * Validates a status history event appended to a local report.
 */
export function validateStatusEventInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Status event data is required.' } };
  }
  if (!REVIEW_STATUS_KEYS.includes(input.status)) {
    errors.status = 'Select a valid engineering review status.';
  }
  if (!STATUS_ENTRY_ROLES.includes(input.entryRole)) {
    errors.entryRole = 'Specify whether this is a citizen observation or an official record logged.';
  }
  if (!isValidIsoDate(input.date)) {
    errors.date = 'Provide a valid ISO date (YYYY-MM-DD).';
  }
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (note.length < 6) {
    errors.note = 'Add a brief factual note (at least 6 characters). Avoid personal identifiers.';
  }
  if (input.evidenceUrl && (typeof input.evidenceUrl !== 'string' || !input.evidenceUrl.startsWith('https://'))) {
    errors.evidenceUrl = 'Optional official record URL must begin with https://.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a gap / correction issue draft.
 */
export function validateCorrectionInput(input) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: { form: 'Correction input is required.' } };
  }
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 8) {
    errors.summary = 'Summarize the missing, stale, or conflicting information (at least 8 characters).';
  }
  if (!input.issueKind || typeof input.issueKind !== 'string') {
    errors.issueKind = 'Select what kind of gap or conflict you found.';
  }
  if (input.suggestedUrl && !String(input.suggestedUrl).trim().startsWith('https://')) {
    errors.suggestedUrl = 'Suggested official source URL must begin with https://.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
