/**
 * @file schema.js
 * @description Constants, enums, schema version, and strict input validators
 * for Issue #7318: Wetland and Waterbody Encroachment Reporting Workflow.
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const EXPIRED_AFTER_DAYS = 365;

export const GOVERNANCE_TIERS = Object.freeze([
  'national',
  'state',
  'district',
  'local_body',
  'tribunal',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  national: 'National / Central',
  state: 'State / UT Authority',
  district: 'District Level',
  local_body: 'Municipal / Panchayat / Revenue',
  tribunal: 'Statutory Tribunal / RTI',
});

export const SOURCE_KINDS = Object.freeze([
  'map_portal',
  'statute_gazette',
  'authority_portal',
  'grievance_portal',
  'transparency_rti',
  'tribunal',
  'pollution_board',
]);

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'conflicting',
  'missing',
  'unavailable',
]);

export const NOTIFICATION_STATUSES = Object.freeze([
  'ramsar_or_notified',
  'brief_doc_draft',
  'mapped_only_unnotified',
  'unknown_uncertain',
  'conflicting_records',
]);

export const MAP_CERTAINTY_LEVELS = Object.freeze([
  'clear_overlap',
  'partial_or_buffer_uncertain',
  'map_outdated_or_scale_mismatch',
  'no_public_map_found',
]);

export const URGENCY_LEVELS = Object.freeze([
  'active_emergency',
  'ongoing_alteration',
  'historical_or_suspected',
]);

export const REPORT_STAGES = Object.freeze([
  'map_check',
  'evidence_prep',
  'ready_to_submit',
  'submitted_external',
  'followup_pending',
  'escalated_external',
  'closed_external',
]);

export const REPORT_STAGE_LABELS = Object.freeze({
  map_check: '1. Map & Record Check',
  evidence_prep: '2. Evidence Preparation',
  ready_to_submit: '3. Ready for Official Filing',
  submitted_external: '4. Submitted Externally (User-Recorded)',
  followup_pending: '5. Awaiting Authority Action (Unverified)',
  escalated_external: '6. Escalated via Official Channel',
  closed_external: '7. Closed / Disposed (User-Recorded)',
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
  return Math.round((refMs - targetMs) / 86_400_000);
}

/**
 * Validates approximate area/site reference coordinates only up to 3 decimals
 * (~110m precision) to discourage exact private-property pinpointing.
 * Empty string is valid (location description preferred).
 */
export function validateApproximateCoords(rawValue) {
  const value = String(rawValue ?? '').trim();
  if (!value) return { valid: true, value: '', error: null };
  const match = value.match(/^([-+]?\d{1,2}(?:\.\d{1,6})?)\s*,\s*([-+]?\d{1,3}(?:\.\d{1,6})?)$/);
  if (!match) {
    return {
      valid: false,
      value,
      error: 'Enter optional approximate coordinates as "lat, lon" (e.g., 12.97, 77.59) or leave blank.',
    };
  }
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (lat < 6 || lat > 38 || lon < 68 || lon > 98) {
    return {
      valid: false,
      value,
      error: 'Approximate coordinates must lie within India bounds (lat 6–38, lon 68–98).',
    };
  }
  const decimals = (part) => (part.includes('.') ? part.split('.')[1].length : 0);
  if (decimals(match[1]) > 3 || decimals(match[2]) > 3) {
    return {
      valid: false,
      value,
      error:
        'For privacy, round optional coordinates to at most 3 decimal places (approx. 110 m). Avoid pinpointing private homes.',
    };
  }
  return { valid: true, value: `${match[1]}, ${match[2]}`, error: null };
}

/**
 * Validates a local follow-up report entry before saving.
 * Never allows `officiallyConfirmed: true`.
 */
export function validateReportEntrySchema(entry) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Entry payload must be an object.' } };
  }

  if (!entry.maskedRef || typeof entry.maskedRef !== 'string' || !entry.maskedRef.trim()) {
    errors.maskedRef = 'Provide a short masked reference (e.g., WB-KA-2026-01).';
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string' || entry.stateCode.trim().length < 2) {
    errors.stateCode = 'Select a state or UT jurisdiction.';
  }
  if (!entry.waterbodyTypeId || typeof entry.waterbodyTypeId !== 'string') {
    errors.waterbodyTypeId = 'Select a waterbody or wetland type.';
  }
  if (!entry.encroachmentTypeId || typeof entry.encroachmentTypeId !== 'string') {
    errors.encroachmentTypeId = 'Select the suspected encroachment or alteration type.';
  }
  if (!NOTIFICATION_STATUSES.includes(entry.notificationStatus)) {
    errors.notificationStatus = 'Select a valid legal/notification status (use Uncertain if unknown).';
  }
  if (!MAP_CERTAINTY_LEVELS.includes(entry.mapCertainty)) {
    errors.mapCertainty = 'Select how clearly authoritative maps match your observation.';
  }
  if (!REPORT_STAGES.includes(entry.stageId)) {
    errors.stageId = 'Select a valid workflow stage.';
  }
  if (!isValidIsoDate(entry.observedDate)) {
    errors.observedDate = 'Enter a valid observation date (YYYY-MM-DD).';
  }
  if (entry.followUpDueDate && !isValidIsoDate(entry.followUpDueDate)) {
    errors.followUpDueDate = 'Follow-up reminder date must be YYYY-MM-DD or blank.';
  }
  if (!entry.waterbodyLabel || entry.waterbodyLabel.trim().length < 3) {
    errors.waterbodyLabel = 'Enter a brief public waterbody label (at least 3 characters).';
  }
  if (entry.approxCoords) {
    const coordCheck = validateApproximateCoords(entry.approxCoords);
    if (!coordCheck.valid) errors.approxCoords = coordCheck.error;
  }
  if (entry.officiallyConfirmed === true) {
    errors.officiallyConfirmed =
      'Civic Help Setu cannot mark a local note as officially confirmed.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
