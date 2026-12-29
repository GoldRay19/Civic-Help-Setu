/**
 * @file schema.js
 * @description Strict enums, calendar-date validators, and payload validators for
 * the Government Service Portal Outage and Offline Application Alternatives workflow (#7308).
 *
 * Every directory record MUST carry official source attribution, jurisdiction metadata,
 * a last-verified date, and an expiry date before it can be marked `verified`.
 */

import { isValidOfficialUrl } from '../../services/civicServiceOutageDirectoryService.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const EXPIRING_SOON_DAYS = 14;
export const MAX_LOCAL_RECORDS = 100;
export const MAX_FOLLOW_UPS = 50;
export const MAX_NOTES = 50;

export const JURISDICTION_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_LABELS = Object.freeze({
  central: 'Central / National',
  state: 'State / Union Territory',
  district: 'District Administration',
  municipal: 'Municipal / Local Body',
  agency: 'Statutory Agency / Board',
});

export const CHANNEL_TYPES = Object.freeze([
  'offline_counter',
  'assisted_service_centre',
  'helpline',
  'postal_written',
  'secondary_portal',
]);

export const CHANNEL_TYPE_LABELS = Object.freeze({
  offline_counter: 'Official Offline Counter',
  assisted_service_centre: 'Assisted Service Centre (CSC / e-Sevai / One)',
  helpline: 'Official Helpline / Helpdesk',
  postal_written: 'Written / Postal Submission',
  secondary_portal: 'Authorized Secondary Portal',
});

export const SERVICE_CATEGORIES = Object.freeze([
  'certificates_revenue',
  'identity_civil_records',
  'transport_licensing',
  'passport_consular',
  'municipal_services',
  'welfare_pension',
  'grievance_rti',
  'general_civic',
]);

export const OUTAGE_SCENARIOS = Object.freeze([
  'full_portal_down',
  'login_otp_failure',
  'payment_upload_failure',
  'scheduled_maintenance',
  'no_internet_device',
  'accessibility_assistance',
]);

export const VERIFICATION_STATES = Object.freeze([
  'verified',
  'expiring_soon',
  'expired',
  'stale',
  'conflicting',
  'unavailable',
  'incomplete',
  'missing',
  'superseded',
  'unverified',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
  'admin_maintained',
]);

export const FOLLOW_UP_STAGES = Object.freeze([
  'prepared_offline',
  'submitted_at_counter',
  'acknowledgement_received',
  'pending_authority_review',
  'portal_rechecked',
  'escalated_grievance',
  'completed_externally',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'expired_entry',
  'broken_official_link',
  'wrong_jurisdiction',
  'conflicting_procedure',
  'missing_channel_detail',
  'accessibility_or_clarity',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates an ISO calendar date string (`YYYY-MM-DD`).
 * Rejects impossible calendar dates such as `2026-02-30` or `2026-13-01`.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Converts an ISO date (`YYYY-MM-DD`) into UTC midnight milliseconds, or `null`.
 */
export function parseIsoDateUtcMs(value) {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes signed whole-day difference: `targetDate - baseDate`.
 */
export function diffDaysIso(baseDate, targetDate) {
  const baseMs = parseIsoDateUtcMs(baseDate);
  const targetMs = parseIsoDateUtcMs(targetDate);
  if (baseMs === null || targetMs === null) return null;
  return Math.round((targetMs - baseMs) / 86400000);
}

/**
 * Validates a rule/metadata detail block (eligibility, fee, deadline, or authority).
 */
export function validateAttributedDetail(detail, label) {
  const errors = [];
  const warnings = [];
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) {
    return {
      isValid: false,
      isComplete: false,
      errors: [`${label} detail must be an object with source attribution.`],
      warnings,
    };
  }

  const text = sanitizePlainText(detail.text || '', { max: 400, multiline: false });
  if (!text) errors.push(`${label} summary text is required.`);

  const sourceUrl = safeHttpUrl(detail.sourceUrl || '');
  if (!sourceUrl) {
    warnings.push(`${label} is missing a valid official source URL.`);
  } else if (!isValidOfficialUrl(sourceUrl)) {
    errors.push(`${label} source URL must be an HTTPS official government domain (.gov.in, .nic.in, .gov, .tnega.org, or .org.in).`);
  }

  const jurisdictionLabel = sanitizePlainText(detail.jurisdictionLabel || '', { max: 140, multiline: false });
  if (!jurisdictionLabel) {
    warnings.push(`${label} is missing a jurisdiction label.`);
  }

  const hasVerifiedDate = Boolean(detail.lastVerifiedDate);
  if (hasVerifiedDate && !isValidIsoDate(detail.lastVerifiedDate)) {
    errors.push(`${label} last-verified date must be a valid YYYY-MM-DD calendar date.`);
  } else if (!hasVerifiedDate) {
    warnings.push(`${label} is missing a last-verified date.`);
  }

  const hasExpiryDate = Boolean(detail.expiryDate);
  if (hasExpiryDate && !isValidIsoDate(detail.expiryDate)) {
    errors.push(`${label} expiry date must be a valid YYYY-MM-DD calendar date.`);
  } else if (!hasExpiryDate) {
    warnings.push(`${label} is missing an expiry date.`);
  }

  if (
    isValidIsoDate(detail.lastVerifiedDate) &&
    isValidIsoDate(detail.expiryDate) &&
    parseIsoDateUtcMs(detail.expiryDate) < parseIsoDateUtcMs(detail.lastVerifiedDate)
  ) {
    errors.push(`${label} expiry date cannot be earlier than its last-verified date.`);
  }

  const isComplete =
    Boolean(text) &&
    Boolean(sourceUrl && isValidOfficialUrl(sourceUrl)) &&
    Boolean(jurisdictionLabel) &&
    isValidIsoDate(detail.lastVerifiedDate) &&
    isValidIsoDate(detail.expiryDate);

  return { isValid: errors.length === 0, isComplete, errors, warnings };
}

/**
 * Validates a directory entry. Enforces source verification URL, jurisdiction,
 * last-verified date, and expiry date before a record may be published as `verified`.
 */
export function validateDirectoryRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { isValid: false, isIncomplete: true, missingFields: ['record'], errors: ['Record must be a plain object.'], warnings };
  }

  const missingFields = [];
  const serviceName = sanitizePlainText(record.serviceName || '', { max: 140, multiline: false });
  const title = sanitizePlainText(record.title || '', { max: 180, multiline: false });
  const authorityName = sanitizePlainText(record.authorityName || '', { max: 160, multiline: false });
  const jurisdictionLabel = sanitizePlainText(record.jurisdictionLabel || '', { max: 140, multiline: false });

  if (!serviceName) errors.push('Service name is required.');
  if (!title) errors.push('Entry title is required.');
  if (!authorityName) errors.push('Issuing authority name is required.');
  if (!jurisdictionLabel) errors.push('Jurisdiction label is required.');

  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push(`Jurisdiction level must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
  }
  if (!CHANNEL_TYPES.includes(record.channelType)) {
    errors.push(`Channel type must be one of: ${CHANNEL_TYPES.join(', ')}.`);
  }
  if (!SERVICE_CATEGORIES.includes(record.serviceCategory)) {
    errors.push(`Service category must be one of: ${SERVICE_CATEGORIES.join(', ')}.`);
  }

  if (record.dataStatus && !VERIFICATION_STATES.includes(record.dataStatus)) {
    errors.push('Verification status is not recognized.');
  }

  const rawSourceUrl = typeof record.sourceUrl === 'string' ? record.sourceUrl.trim() : '';
  const safeSource = safeHttpUrl(rawSourceUrl);
  if (!rawSourceUrl) {
    missingFields.push('sourceUrl');
    if (record.dataStatus === 'verified') {
      errors.push('Verified entries require an official source URL.');
    } else {
      warnings.push('Missing official source URL; record will be marked incomplete/missing.');
    }
  } else if (!safeSource) {
    errors.push('Source URL must be a valid HTTP(S) URL with no embedded credentials.');
  } else if (!isValidOfficialUrl(safeSource)) {
    if (record.dataStatus === 'verified') {
      errors.push('Verified entries must link to an official HTTPS government domain (.gov.in, .nic.in, .gov, .tnega.org, or .org.in).');
    } else {
      warnings.push('Source URL is not a recognized official government domain.');
    }
  }

  const rawPortalUrl = typeof record.officialPortalUrl === 'string' ? record.officialPortalUrl.trim() : '';
  if (rawPortalUrl) {
    const safePortal = safeHttpUrl(rawPortalUrl);
    if (!safePortal) {
      errors.push('Official portal URL is invalid.');
    } else if (!isValidOfficialUrl(safePortal)) {
      errors.push('Official portal URL must belong to an official HTTPS government domain.');
    }
  }

  if (record.helplinePhone) {
    const safeTel = safeTelHref(record.helplinePhone);
    if (!safeTel) {
      errors.push('Helpline number must contain only digits, +, spaces, dashes, or parentheses.');
    }
  }

  if (!record.lastVerifiedDate) {
    missingFields.push('lastVerifiedDate');
    if (record.dataStatus === 'verified') {
      errors.push('Verified entries require a last-verified date (YYYY-MM-DD).');
    } else {
      warnings.push('Missing last-verified date.');
    }
  } else if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('Last-verified date must be a valid calendar date (YYYY-MM-DD).');
  }

  if (!record.expiryDate) {
    missingFields.push('expiryDate');
    if (record.dataStatus === 'verified') {
      errors.push('Verified entries require an expiry date (YYYY-MM-DD).');
    } else {
      warnings.push('Missing expiry date.');
    }
  } else if (!isValidIsoDate(record.expiryDate)) {
    errors.push('Expiry date must be a valid calendar date (YYYY-MM-DD).');
  }

  if (
    isValidIsoDate(record.lastVerifiedDate) &&
    isValidIsoDate(record.expiryDate) &&
    parseIsoDateUtcMs(record.expiryDate) <= parseIsoDateUtcMs(record.lastVerifiedDate)
  ) {
    errors.push('Expiry date must be strictly after the last-verified date.');
  }

  if (record.ttlDays !== undefined && record.ttlDays !== '') {
    const ttl = Number(record.ttlDays);
    if (!Number.isFinite(ttl) || ttl < 1 || ttl > 365) {
      errors.push('Review freshness window (ttlDays) must be between 1 and 365 days.');
    }
  }

  const detailChecks = [
    ['Eligibility rule', record.eligibilityRule],
    ['Fee detail', record.feeDetail],
    ['Deadline detail', record.deadlineDetail],
    ['Authority detail', record.authorityDetail],
  ];
  for (const [label, detail] of detailChecks) {
    if (detail) {
      const res = validateAttributedDetail(detail, label);
      errors.push(...res.errors);
      warnings.push(...res.warnings);
      if (!res.isComplete) {
        missingFields.push(`${label.toLowerCase().replace(/\s+/g, '_')}_provenance`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    isIncomplete: missingFields.length > 0,
    missingFields: [...new Set(missingFields)],
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
  };
}

/**
 * Validates routing form inputs provided by a citizen.
 */
export function validateRoutingInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { isValid: false, errors: ['Please complete the routing form before searching.'] };
  }
  if (!SERVICE_CATEGORIES.includes(input.serviceCategory)) {
    errors.push('Select a valid government service category.');
  }
  if (!JURISDICTION_LEVELS.includes(input.jurisdictionLevel) && input.jurisdictionLevel !== 'unsure') {
    errors.push('Select a valid jurisdiction level (or "Not sure").');
  }
  if (!OUTAGE_SCENARIOS.includes(input.outageScenario)) {
    errors.push('Select the portal issue or access situation you are facing.');
  }
  if (input.stateCode !== undefined && input.stateCode !== '' && typeof input.stateCode !== 'string') {
    errors.push('State/UT selection must be text.');
  }
  if (input.referenceDate && !isValidIsoDate(input.referenceDate)) {
    errors.push('Reference date must be a valid YYYY-MM-DD calendar date.');
  }
  return { isValid: errors.length === 0, errors };
}

/**
 * Validates a citizen local follow-up log entry.
 */
export function validateFollowUpInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { isValid: false, errors: ['Follow-up entry must be an object.'] };
  }
  const serviceLabel = sanitizePlainText(input.serviceLabel || '', { max: 140, multiline: false });
  if (!serviceLabel) errors.push('Enter the service or portal name.');
  if (!FOLLOW_UP_STAGES.includes(input.stage)) {
    errors.push('Select a valid follow-up stage.');
  }
  if (!input.actionDate || !isValidIsoDate(input.actionDate)) {
    errors.push('Enter a valid action date (YYYY-MM-DD).');
  }
  if (input.nextReviewDate && !isValidIsoDate(input.nextReviewDate)) {
    errors.push('Next check date must be a valid YYYY-MM-DD date.');
  }
  if (
    isValidIsoDate(input.actionDate) &&
    isValidIsoDate(input.nextReviewDate) &&
    parseIsoDateUtcMs(input.nextReviewDate) < parseIsoDateUtcMs(input.actionDate)
  ) {
    errors.push('Next check date cannot be earlier than the action date.');
  }
  return { isValid: errors.length === 0, errors };
}

/**
 * Validates a sanitized source-correction / gap report draft.
 */
export function validateCorrectionReport(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { isValid: false, errors: ['Report input must be an object.'] };
  }
  if (!CORRECTION_ISSUE_TYPES.includes(input.issueType)) {
    errors.push('Select an issue type.');
  }
  const description = sanitizePlainText(input.description || '', { max: 600 });
  if (description.length < 10) {
    errors.push('Describe the missing, expired, or conflicting detail in at least 10 characters.');
  }
  if (input.suggestedSourceUrl) {
    const safeUrl = safeHttpUrl(input.suggestedSourceUrl);
    if (!safeUrl || !isValidOfficialUrl(safeUrl)) {
      errors.push('Suggested official source URL must use HTTPS on a recognized government domain (.gov.in, .nic.in, .gov, .tnega.org, or .org.in).');
    }
  }
  return { isValid: errors.length === 0, errors };
}
