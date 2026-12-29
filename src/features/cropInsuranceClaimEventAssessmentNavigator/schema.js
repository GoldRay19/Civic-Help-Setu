/**
 * @file schema.js
 * @description Domain schemas, enums, and strict validation helpers for Issue #7491:
 * Crop insurance claim event and assessment process navigator.
 *
 * Guarantees:
 * - Strict ISO YYYY-MM-DD calendar date validation
 * - Explicit separation between official catalog records, user-entered records,
 *   and unverified community reports
 * - Rejects any attempt to mark local/community records as `officiallyConfirmed: true`
 * - Enforces masked local references (no raw Aadhaar/PAN/phone/policy PII)
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const CLAIM_EVENT_TYPES = Object.freeze({
  PREVENTED_SOWING: 'prevented_sowing',
  MID_SEASON_ADVERSITY: 'mid_season_adversity',
  LOCALIZED_CALAMITY: 'localized_calamity',
  POST_HARVEST_LOSS: 'post_harvest_loss',
  AREA_YIELD_SHORTFALL: 'area_yield_shortfall',
  WEATHER_TRIGGER_RWBCIS: 'weather_trigger_rwbcis',
});

export const ASSESSMENT_TRACKS = Object.freeze({
  AREA_APPROACH_CCE: 'area_approach_cce',
  YES_TECH_HYBRID: 'yes_tech_hybrid',
  INDIVIDUAL_JOINT_SURVEY: 'individual_joint_survey',
  AWS_WEATHER_INDEX: 'aws_weather_index',
  PROXY_INDICATOR_ON_ACCOUNT: 'proxy_indicator_on_account',
});

export const FRESHNESS_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  EXPIRED: 'expired',
  CONFLICTING: 'conflicting',
  MISSING: 'missing',
  UNAVAILABLE: 'unavailable',
});

export const REVIEW_STATES = Object.freeze({
  REVIEWED: 'reviewed',
  PENDING_REVIEW: 'pending_review',
  NEEDS_REVERIFICATION: 'needs_reverification',
  CONFLICTING_DISCLOSURE: 'conflicting_disclosure',
  UNVERIFIED: 'unverified',
});

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_GUIDELINE: 'official_guideline',
  USER_ENTERED: 'user_entered',
  COMMUNITY_UNVERIFIED: 'community_unverified',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const TIMELINE_STAGE_IDS = Object.freeze([
  'event_identified',
  'scheme_checked',
  'intimation_logged',
  'joint_survey_or_cce',
  'notice_received',
  'claim_decision_or_disbursement',
  'grievance_dgrc',
  'appeal_sgrc_or_external',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  VERIFIED_MAX: 90,
  AGING_MAX: 180,
  STALE_MAX: 365,
});

export const CLAIM_WINDOW_RULES = Object.freeze({
  INDIVIDUAL_INTIMATION_HOURS: 72,
  POST_HARVEST_DRYING_MAX_DAYS: 14,
  BANK_FORWARDING_HOURS: 48,
});

export const SEASON_OPTIONS = Object.freeze([
  { id: 'kharif', label: 'Kharif' },
  { id: 'rabi', label: 'Rabi' },
  { id: 'zaid_summer', label: 'Summer / Zaid (if notified)' },
  { id: 'unknown', label: 'Unsure / check state notification' },
]);

export const FARMER_ENROLMENT_OPTIONS = Object.freeze([
  { id: 'loanee', label: 'Loanee (crop loan / KCC linked)' },
  { id: 'non_loanee', label: 'Non-loanee (voluntary enrolment)' },
  { id: 'unsure', label: 'Unsure / verify bank or CSC receipt' },
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MASKED_REF_RE = /^[A-Z0-9][A-Z0-9_-]{2,31}$/;
const COARSE_UNIT_RE = /^[A-Za-z0-9\s/.,()-]{0,80}$/;

/**
 * Validates strict YYYY-MM-DD calendar date (rejects e.g. 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export function diffDaysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [y1, m1, d1] = fromDate.split('-').map(Number);
  const [y2, m2, d2] = toDate.split('-').map(Number);
  const ms1 = Date.UTC(y1, m1 - 1, d1);
  const ms2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((ms2 - ms1) / 86400000);
}

/**
 * Rejects unmasked long numeric sequences (10+ contiguous digits) that could be
 * phone, Aadhaar, policy, or bank account identifiers.
 */
export function isValidMaskedRef(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toUpperCase();
  if (!MASKED_REF_RE.test(trimmed)) return false;
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length >= 10) return false;
  return true;
}

export function isValidApproxAreaHectares(value) {
  if (value === '' || value === null || value === undefined) return true;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 && num <= 500;
}

/**
 * Validates a user-entered local claim event & assessment timeline entry.
 * Explicitly forbids `officiallyConfirmed: true` and `official_guideline` provenance.
 */
export function validateTimelineEntrySchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') {
    errors.push('Missing entry id.');
  }
  if (!isValidMaskedRef(entry.maskedRef || '')) {
    errors.push(
      'Masked local reference must be 3-32 characters (A-Z, 0-9, -, _) with fewer than 10 digits.',
    );
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string') {
    errors.push('State/UT code is required.');
  }
  if (!Object.values(CLAIM_EVENT_TYPES).includes(entry.eventTypeId)) {
    errors.push('Invalid claim event type.');
  }
  if (!TIMELINE_STAGE_IDS.includes(entry.stageId)) {
    errors.push('Invalid workflow stage.');
  }
  if (!isValidIsoDate(entry.eventDate)) {
    errors.push('Event date must be a valid YYYY-MM-DD date.');
  }
  if (entry.intimationDate && !isValidIsoDate(entry.intimationDate)) {
    errors.push('Intimation date must be blank or a valid YYYY-MM-DD date.');
  }
  if (entry.followUpDueDate && !isValidIsoDate(entry.followUpDueDate)) {
    errors.push('Follow-up date must be blank or a valid YYYY-MM-DD date.');
  }
  if (!isValidApproxAreaHectares(entry.approxAreaHa)) {
    errors.push('Approximate area must be blank or between 0 and 500 hectares.');
  }
  if (typeof entry.insuranceUnitLabel === 'string' && !COARSE_UNIT_RE.test(entry.insuranceUnitLabel)) {
    errors.push('Insurance unit label contains unsupported characters or exceeds 80 chars.');
  }
  if (entry.officiallyConfirmed === true) {
    errors.push('Local user-entered records cannot be marked officiallyConfirmed.');
  }
  if (
    entry.provenance !== RECORD_PROVENANCE_TYPES.USER_ENTERED &&
    entry.provenance !== RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE
  ) {
    errors.push('Local timeline entry provenance must be user_entered or illustrative_sample.');
  }
  if (entry.isCommunityReport === true) {
    errors.push('Community reports must be stored separately from personal claim timeline entries.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an unverified community report entry.
 * Enforces strict separation: `isCommunityReport === true`,
 * `provenance === 'community_unverified'`, and `officiallyConfirmed === false`.
 */
export function validateCommunityReportSchema(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Community report must be an object.'] };
  }
  if (!report.id || typeof report.id !== 'string') {
    errors.push('Missing community report id.');
  }
  if (!report.stateCode || typeof report.stateCode !== 'string') {
    errors.push('State/UT code is required.');
  }
  if (!Object.values(CLAIM_EVENT_TYPES).includes(report.eventTypeId)) {
    errors.push('Invalid claim event type.');
  }
  if (!isValidIsoDate(report.observedDate)) {
    errors.push('Observed date must be a valid YYYY-MM-DD date.');
  }
  if (!report.summary || typeof report.summary !== 'string' || report.summary.trim().length < 10) {
    errors.push('Observation summary must be at least 10 characters.');
  }
  if (report.isCommunityReport !== true) {
    errors.push('Community report must carry isCommunityReport: true.');
  }
  if (report.provenance !== RECORD_PROVENANCE_TYPES.COMMUNITY_UNVERIFIED) {
    errors.push('Community report provenance must be community_unverified.');
  }
  if (report.officiallyConfirmed === true) {
    errors.push('Community reports cannot be marked officiallyConfirmed.');
  }
  return { valid: errors.length === 0, errors };
}
