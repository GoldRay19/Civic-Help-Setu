/**
 * Strict schemas, enums, and validators for the Child Protection Committee
 * and Missing Child Reporting Resource (#7290).
 */

export const DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'unavailable',
  'missing',
]);

export const DATA_STATUS_META = Object.freeze({
  verified: { label: 'VERIFIED', tone: 'verified', description: 'Confirmed against a dated official government source within 180 days.' },
  stale: { label: 'STALE', tone: 'stale', description: 'Older than 180 days or awaiting re-verification. Confirm directly via official helpline/portal.' },
  conflicting: { label: 'CONFLICTING', tone: 'conflicting', description: 'Official public notices disagree on details. Confirm with 1098 / 112 or the district office.' },
  expired: { label: 'EXPIRED', tone: 'expired', description: 'Superseded or merged into a newer official portal/scheme. Retained for transparency.' },
  unavailable: { label: 'UNAVAILABLE', tone: 'unavailable', description: 'Official URL or contact could not be verified. Intentionally left blank instead of guessing.' },
  missing: { label: 'MISSING', tone: 'missing', description: 'No verified public feed or state-specific source is currently connected.' },
});

export const SITUATION_TYPES = Object.freeze([
  'missing_child_urgent',
  'found_or_unaccompanied_child',
  'immediate_safety_or_abuse',
  'online_child_safety_csam',
  'railway_station_or_train',
  'cwc_dcpu_care_guidance',
  'fir_refusal_or_escalation',
]);

export const URGENCY_LEVELS = Object.freeze([
  'immediate_danger',
  'urgent_same_day',
  'non_emergency_guidance',
]);

export const REPORTER_ROLES = Object.freeze([
  'parent_or_guardian',
  'relative_or_friend',
  'bystander_or_citizen',
  'school_or_community_worker',
  'child_seeking_help',
]);

export const SOURCE_CATEGORIES = Object.freeze([
  'emergency_helpline',
  'missing_child_portal',
  'statutory_law',
  'statutory_commission',
  'cyber_safety',
  'railway_rescue',
  'legal_aid',
  'state_department',
  'live_feed_disclosure',
]);

export const STALE_THRESHOLD_DAYS = 180;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a value is a real calendar date in YYYY-MM-DD format
 * (rejects impossible dates such as 2026-02-30 or 2026-13-01).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Computes whole UTC days elapsed between isoDate and referenceIsoDate.
 * Returns null if either date is invalid.
 */
export function daysBetweenIsoDates(isoDate, referenceIsoDate) {
  if (!isValidIsoDate(isoDate) || !isValidIsoDate(referenceIsoDate)) return null;
  const [y1, m1, d1] = isoDate.split('-').map(Number);
  const [y2, m2, d2] = referenceIsoDate.split('-').map(Number);
  const msPerDay = 86_400_000;
  return Math.floor((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / msPerDay);
}

/**
 * Validates the non-identifying citizen routing intake.
 * Intentionally excludes child names, photos, DOB, school, address, or narratives.
 */
export function validateRoutingInput(input, knownStateIds = []) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: { _form: 'Routing input must be an object.' } };
  }

  if (!SITUATION_TYPES.includes(input.situation)) {
    errors.situation = 'Select a valid child safety or reporting situation.';
  }
  if (!URGENCY_LEVELS.includes(input.urgency)) {
    errors.urgency = 'Select an urgency level.';
  }
  if (!REPORTER_ROLES.includes(input.reporterRole)) {
    errors.reporterRole = 'Select your role (broad category only — no names).';
  }
  if (typeof input.stateId !== 'string' || !input.stateId.trim()) {
    errors.stateId = 'Select a State / UT or choose Other State / UT.';
  } else if (knownStateIds.length > 0 && !knownStateIds.includes(input.stateId)) {
    errors.stateId = 'Selected State / UT is not in the verified routing list.';
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a proposed official source record draft in the local-only Admin panel.
 */
export function validateSourceDraft(draft, { isOfficialUrl } = {}) {
  const errors = [];
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    return { ok: false, errors: ['Draft must be a JSON object.'] };
  }

  const requiredStrings = ['id', 'title', 'authority', 'jurisdiction', 'summary'];
  for (const field of requiredStrings) {
    if (typeof draft[field] !== 'string' || draft[field].trim().length < 2) {
      errors.push(`Field "${field}" is required and must be a non-empty string.`);
    }
  }

  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(String(draft.id || ''))) {
    errors.push('Field "id" must be lowercase letters, digits, or hyphens (3–61 chars).');
  }

  if (!SOURCE_CATEGORIES.includes(draft.category)) {
    errors.push(`Field "category" must be one of: ${SOURCE_CATEGORIES.join(', ')}.`);
  }

  if (!DATA_STATUSES.includes(draft.dataStatus)) {
    errors.push(`Field "dataStatus" must be one of: ${DATA_STATUSES.join(', ')}.`);
  }

  if (draft.lastVerifiedDate !== '' && draft.lastVerifiedDate !== null && draft.lastVerifiedDate !== undefined) {
    if (!isValidIsoDate(draft.lastVerifiedDate)) {
      errors.push('Field "lastVerifiedDate" must be a valid YYYY-MM-DD calendar date or empty when unverified.');
    }
  } else if (draft.dataStatus === 'verified') {
    errors.push('A "verified" record requires a valid "lastVerifiedDate" (YYYY-MM-DD).');
  }

  if (draft.effectiveDate !== '' && draft.effectiveDate !== null && draft.effectiveDate !== undefined) {
    if (!isValidIsoDate(draft.effectiveDate)) {
      errors.push('Field "effectiveDate" must be a valid YYYY-MM-DD calendar date or empty.');
    }
  }

  const urlValue = typeof draft.url === 'string' ? draft.url.trim() : '';
  if (draft.dataStatus === 'verified' && !urlValue && !draft.helpline) {
    errors.push('A "verified" record must include an official HTTPS "url" or an official "helpline".');
  }
  if (urlValue && typeof isOfficialUrl === 'function' && !isOfficialUrl(urlValue)) {
    errors.push('Field "url" must be an HTTPS official Indian government domain (.gov.in or .nic.in). Leave blank and mark "unavailable" if unverified.');
  }

  if (draft.helpline !== undefined && draft.helpline !== null && draft.helpline !== '') {
    if (typeof draft.helpline !== 'string' || !/^\+?[\d\s()-]{3,20}$/.test(draft.helpline.trim())) {
      errors.push('Field "helpline" must contain only digits, spaces, +, (), or - (3–20 chars).');
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}
