/**
 * Schema validators for Disability Certificate & UDID Cross-State Service Navigator (#7271).
 * Pure functions returning { valid: boolean, errors: Record<string, string> | string[] }.
 */

export const VALID_JOURNEYS = [
  'fresh_assessment',
  'udid_enrolment',
  'renewal',
  'correction',
  'cross_state_move',
  'appeal_rejection',
];

export const VALID_CARD_STATUSES = [
  'none',
  'udid_permanent',
  'udid_temporary_active',
  'udid_temporary_expired',
  'legacy_state_paper',
  'application_pending',
  'rejected_form_viii',
];

export const VALID_PERCENTAGE_BANDS = [
  'unknown',
  'below_40',
  'band_40_to_79',
  'band_80_plus',
];

export const VALID_DISABILITY_SCOPES = ['single', 'multiple', 'unsure'];

export const VALID_DATA_STATUSES = [
  'active',
  'stale',
  'expired',
  'conflicting',
  'unavailable',
  'unverified',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (e.g. rejects 2026-02-30).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates an official source catalog record.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction label.');
  }
  if (!VALID_DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}`);
  }
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== '') {
    if (!isValidIsoDate(source.lastVerifiedDate)) {
      errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}`);
    }
  }
  if (source.url) {
    try {
      const parsed = new URL(source.url);
      if (parsed.protocol !== 'https:') {
        errors.push('Source URL must use HTTPS.');
      }
    } catch {
      errors.push('Source URL is malformed.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates navigator routing input from the user.
 */
export function validateNavigatorInput(input = {}) {
  const errors = {};
  if (!VALID_JOURNEYS.includes(input.journey)) {
    errors.journey = 'Select a valid service journey to continue.';
  }
  if (!input.originStateCode || typeof input.originStateCode !== 'string') {
    errors.originStateCode = 'Select your current or origin State / Union Territory.';
  }
  if (input.journey === 'cross_state_move') {
    if (!input.destinationStateCode || typeof input.destinationStateCode !== 'string') {
      errors.destinationStateCode = 'Select the destination State / Union Territory you are moving to.';
    } else if (input.destinationStateCode === input.originStateCode) {
      errors.destinationStateCode =
        'Origin and destination states match. For a move within the same state, choose Profile Correction or Renewal if updating your district.';
    }
  }
  if (input.cardStatus && !VALID_CARD_STATUSES.includes(input.cardStatus)) {
    errors.cardStatus = 'Select a recognized certificate or card status.';
  }
  if (input.percentageBand && !VALID_PERCENTAGE_BANDS.includes(input.percentageBand)) {
    errors.percentageBand = 'Select a valid percentage band.';
  }
  if (input.disabilityScope && !VALID_DISABILITY_SCOPES.includes(input.disabilityScope)) {
    errors.disabilityScope = 'Select single, multiple, or unsure.';
  }
  if (input.journey === 'appeal_rejection' || input.cardStatus === 'rejected_form_viii') {
    if (input.rejectionDate && !isValidIsoDate(input.rejectionDate)) {
      errors.rejectionDate = 'Enter a valid rejection notice date in YYYY-MM-DD format.';
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a privacy-safe source-gap / correction draft before display or copy.
 */
export function validateGapReportDraft(draft = {}) {
  const errors = {};
  const topic = String(draft.topic || '').trim();
  const stateCode = String(draft.stateCode || '').trim();
  const issueType = String(draft.issueType || '').trim();
  const details = String(draft.details || '').trim();

  if (!topic || topic.length < 5) {
    errors.topic = 'Describe the affected rule, portal, or authority (at least 5 characters).';
  }
  if (!stateCode) {
    errors.stateCode = 'Select the jurisdiction (Central or a State / UT).';
  }
  if (!['broken_link', 'outdated_rule', 'conflicting_guidance', 'missing_state_detail', 'accessibility_issue'].includes(issueType)) {
    errors.issueType = 'Select the type of gap or discrepancy.';
  }
  if (!details || details.length < 15) {
    errors.details = 'Add factual, non-personal details (at least 15 characters) without Aadhaar, UDID numbers, or medical data.';
  }
  if (draft.officialUrl) {
    try {
      const parsed = new URL(String(draft.officialUrl).trim());
      if (parsed.protocol !== 'https:') {
        errors.officialUrl = 'Provide an HTTPS official URL or leave this field blank.';
      }
    } catch {
      errors.officialUrl = 'Enter a valid HTTPS URL or leave this field blank.';
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
