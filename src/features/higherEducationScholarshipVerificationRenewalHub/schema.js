/**
 * @file schema.js
 * @description Strict input and record validators for the Higher Education Scholarship Institute
 * Verification and Renewal Hub (#7302).
 */

import { safeHttpsUrl, sanitizeAndRedactText } from './privacy.js';

export const ALLOWED_TRACKS = Object.freeze([
  'institute_verification',
  'course_mapping',
  'renewal',
  'attendance_conditions',
  'bank_validation',
  'rejected_applications',
]);

export const ALLOWED_SCHEMES = Object.freeze([
  'nsp_central_sector',
  'aicte_pragati_saksham_swanath',
  'post_matric_sc_st_obc',
  'minority_merit_cum_means',
  'inspire_she',
  'state_portal_general',
  'unknown_scheme',
]);

export const ALLOWED_JURISDICTIONS = Object.freeze([
  'NATIONAL',
  'MH',
  'KA',
  'UP',
  'BR',
  'WB',
  'TN',
  'RJ',
  'DL',
  'OTHER',
]);

export const ALLOWED_APPLICATION_TYPES = Object.freeze(['fresh', 'renewal', 'unsure']);
export const ALLOWED_COURSE_MODES = Object.freeze(['regular', 'diploma', 'integrated', 'lateral_entry', 'odl_online', 'unsure']);
export const ALLOWED_INSTITUTE_TYPES = Object.freeze([
  'government',
  'government_aided',
  'private_recognized',
  'central_university_ini',
  'unsure',
]);

export const ALLOWED_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'missing',
  'conflicting',
  'expired',
  'unavailable',
]);

export const ALLOWED_GAP_CATEGORIES = Object.freeze([
  'outdated_link',
  'missing_state_rule',
  'conflicting_circular',
  'broken_portal_contact',
  'unclear_explanation',
  'accessibility_issue',
]);

export const ALLOWED_LOG_CHANNELS = Object.freeze([
  'institute_nodal_officer',
  'district_nodal_officer',
  'state_nodal_officer',
  'bank_branch',
  'portal_helpdesk',
  'cpgrams_or_ombudsman',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a real calendar ISO date string (YYYY-MM-DD).
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses a YYYY-MM-DD string to UTC milliseconds, or null if invalid.
 *
 * @param {unknown} value
 * @returns {number|null}
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Validates user routing input before building a plan.
 *
 * @param {Record<string, unknown>} rawInput
 * @returns {{ valid: boolean, errors: Record<string, string>, normalized: Record<string, unknown> }}
 */
export function validateRoutingInput(rawInput = {}) {
  const errors = {};
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};

  const track = typeof input.track === 'string' ? input.track.trim() : '';
  const schemeId = typeof input.schemeId === 'string' ? input.schemeId.trim() : '';
  const jurisdiction = typeof input.jurisdiction === 'string' ? input.jurisdiction.trim().toUpperCase() : '';
  const applicationType = typeof input.applicationType === 'string' ? input.applicationType.trim() : 'unsure';
  const courseMode = typeof input.courseMode === 'string' ? input.courseMode.trim() : 'regular';
  const instituteType = typeof input.instituteType === 'string' ? input.instituteType.trim() : 'unsure';
  const attendanceBand = typeof input.attendanceBand === 'string' ? input.attendanceBand.trim() : 'unsure';
  const statusDate = typeof input.statusDate === 'string' ? input.statusDate.trim() : '';

  if (!ALLOWED_TRACKS.includes(track)) {
    errors.track = 'Select a valid scholarship workflow topic.';
  }
  if (!ALLOWED_SCHEMES.includes(schemeId)) {
    errors.schemeId = 'Select a valid scholarship scheme or choose "Not sure".';
  }
  if (!ALLOWED_JURISDICTIONS.includes(jurisdiction)) {
    errors.jurisdiction = 'Select a valid jurisdiction or choose "Other State / UT".';
  }
  if (!ALLOWED_APPLICATION_TYPES.includes(applicationType)) {
    errors.applicationType = 'Choose Fresh, Renewal, or Not sure.';
  }
  if (!ALLOWED_COURSE_MODES.includes(courseMode)) {
    errors.courseMode = 'Choose a valid course mode.';
  }
  if (!ALLOWED_INSTITUTE_TYPES.includes(instituteType)) {
    errors.instituteType = 'Choose a valid institute type.';
  }
  if (!['meets_or_above', 'borderline_or_low', 'medical_leave', 'unsure'].includes(attendanceBand)) {
    errors.attendanceBand = 'Choose a valid attendance status option.';
  }
  if (statusDate && !isValidIsoDate(statusDate)) {
    errors.statusDate = 'Enter status date in YYYY-MM-DD format or leave it blank.';
  }

  let pendingDays = null;
  if (input.pendingDays !== '' && input.pendingDays !== null && input.pendingDays !== undefined) {
    const numeric = Number(input.pendingDays);
    if (!Number.isFinite(numeric) || !Number.isInteger(numeric) || numeric < 0 || numeric > 1095) {
      errors.pendingDays = 'Pending days must be a whole number between 0 and 1095.';
    } else {
      pendingDays = numeric;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      track: ALLOWED_TRACKS.includes(track) ? track : 'institute_verification',
      schemeId: ALLOWED_SCHEMES.includes(schemeId) ? schemeId : 'unknown_scheme',
      jurisdiction: ALLOWED_JURISDICTIONS.includes(jurisdiction) ? jurisdiction : 'NATIONAL',
      applicationType: ALLOWED_APPLICATION_TYPES.includes(applicationType) ? applicationType : 'unsure',
      courseMode: ALLOWED_COURSE_MODES.includes(courseMode) ? courseMode : 'regular',
      instituteType: ALLOWED_INSTITUTE_TYPES.includes(instituteType) ? instituteType : 'unsure',
      attendanceBand: ['meets_or_above', 'borderline_or_low', 'medical_leave', 'unsure'].includes(attendanceBand)
        ? attendanceBand
        : 'unsure',
      statusDate: isValidIsoDate(statusDate) ? statusDate : '',
      pendingDays,
    },
  };
}

/**
 * Validates a masked follow-up log entry (no personal IDs, OTPs, or account numbers).
 *
 * @param {Record<string, unknown>} rawEntry
 * @returns {{ valid: boolean, errors: Record<string, string>, entry: Record<string, string>|null }}
 */
export function validateFollowUpEntry(rawEntry = {}) {
  const errors = {};
  const channel = typeof rawEntry.channel === 'string' ? rawEntry.channel.trim() : '';
  const date = typeof rawEntry.date === 'string' ? rawEntry.date.trim() : '';
  const maskedRef = sanitizeAndRedactText(rawEntry.maskedRef || '', { max: 48, multiline: false });
  const note = sanitizeAndRedactText(rawEntry.note || '', { max: 400, multiline: true });

  if (!ALLOWED_LOG_CHANNELS.includes(channel)) {
    errors.channel = 'Choose the official contact channel used.';
  }
  if (!isValidIsoDate(date)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  }
  if (note.length < 5) {
    errors.note = 'Add a short non-sensitive summary (at least 5 characters).';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, entry: null };
  }

  return {
    valid: true,
    errors: {},
    entry: {
      channel,
      date,
      maskedRef: maskedRef || 'NO-REF-RECORDED',
      note,
    },
  };
}

/**
 * Validates a citizen gap / correction report submitted locally.
 *
 * @param {Record<string, unknown>} rawReport
 * @returns {{ valid: boolean, errors: Record<string, string>, report: Record<string, string>|null }}
 */
export function validateGapReport(rawReport = {}) {
  const errors = {};
  const category = typeof rawReport.category === 'string' ? rawReport.category.trim() : '';
  const sourceId = sanitizeAndRedactText(rawReport.sourceId || '', { max: 80, multiline: false });
  const jurisdiction = typeof rawReport.jurisdiction === 'string' ? rawReport.jurisdiction.trim().toUpperCase() : 'NATIONAL';
  const summary = sanitizeAndRedactText(rawReport.summary || '', { max: 600, multiline: true });
  const rawSuggestedUrl = typeof rawReport.suggestedUrl === 'string' ? rawReport.suggestedUrl.trim() : '';
  const suggestedUrl = rawSuggestedUrl ? safeHttpsUrl(rawSuggestedUrl) : '';

  if (!ALLOWED_GAP_CATEGORIES.includes(category)) {
    errors.category = 'Choose a report category.';
  }
  if (!ALLOWED_JURISDICTIONS.includes(jurisdiction)) {
    errors.jurisdiction = 'Choose a valid jurisdiction.';
  }
  if (summary.length < 10) {
    errors.summary = 'Describe the missing, conflicting, or outdated rule (at least 10 characters).';
  }
  if (rawSuggestedUrl && !suggestedUrl) {
    errors.suggestedUrl = 'Suggested URL must be a valid HTTPS link without embedded credentials.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, report: null };
  }

  return {
    valid: true,
    errors: {},
    report: {
      category,
      sourceId: sourceId || 'general',
      jurisdiction,
      summary,
      suggestedUrl,
    },
  };
}

/**
 * Validates a local administrator metadata override for an official source record.
 *
 * @param {Record<string, unknown>} rawOverride
 * @returns {{ valid: boolean, errors: Record<string, string>, override: Record<string, string>|null }}
 */
export function validateAdminOverride(rawOverride = {}) {
  const errors = {};
  const sourceId = sanitizeAndRedactText(rawOverride.sourceId || '', { max: 80, multiline: false });
  const dataStatus = typeof rawOverride.dataStatus === 'string' ? rawOverride.dataStatus.trim() : '';
  const rawUrl = typeof rawOverride.url === 'string' ? rawOverride.url.trim() : '';
  const url = rawUrl ? safeHttpsUrl(rawUrl) : '';
  const lastVerifiedDate = typeof rawOverride.lastVerifiedDate === 'string' ? rawOverride.lastVerifiedDate.trim() : '';
  const expiresOn = typeof rawOverride.expiresOn === 'string' ? rawOverride.expiresOn.trim() : '';
  const notes = sanitizeAndRedactText(rawOverride.notes || '', { max: 500, multiline: true });

  if (!sourceId) {
    errors.sourceId = 'Source identifier is required.';
  }
  if (!ALLOWED_DATA_STATUSES.includes(dataStatus)) {
    errors.dataStatus = 'Choose a valid verification status.';
  }
  if (rawUrl && !url) {
    errors.url = 'Official source URL must use HTTPS and contain no credentials.';
  }
  if (dataStatus === 'verified' && !url) {
    errors.url = 'A verified source must have a valid HTTPS official URL.';
  }
  if (lastVerifiedDate && !isValidIsoDate(lastVerifiedDate)) {
    errors.lastVerifiedDate = 'Last-verified date must be YYYY-MM-DD.';
  }
  if (dataStatus === 'verified' && !lastVerifiedDate) {
    errors.lastVerifiedDate = 'A verified source must include a last-verified date.';
  }
  if (expiresOn && !isValidIsoDate(expiresOn)) {
    errors.expiresOn = 'Expiry date must be YYYY-MM-DD or blank.';
  }
  if (lastVerifiedDate && expiresOn && isValidIsoDate(lastVerifiedDate) && isValidIsoDate(expiresOn)) {
    if (parseIsoDateUtc(expiresOn) < parseIsoDateUtc(lastVerifiedDate)) {
      errors.expiresOn = 'Expiry date cannot be earlier than the last-verified date.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, override: null };
  }

  return {
    valid: true,
    errors: {},
    override: {
      sourceId,
      dataStatus,
      url,
      lastVerifiedDate,
      expiresOn,
      notes,
    },
  };
}
