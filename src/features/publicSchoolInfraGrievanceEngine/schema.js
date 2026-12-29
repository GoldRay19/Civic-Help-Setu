/**
 * Strict schema validation for official sources, grievance drafts,
 * unverified community reports, and unsent correction notes (#7496).
 */

import {
  CORRECTION_ISSUE_TYPES,
  ESCALATION_TIERS,
  ISSUE_CATEGORIES,
  JURISDICTION_PROFILES,
  SCHOOL_MANAGEMENT_TYPES,
  SEVERITY_LEVELS,
} from './catalog.js';
import { findDisallowedPayloadKeys, safeOfficialUrl } from './privacy.js';

export const ALLOWED_VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflict',
  'outdated',
  'incomplete',
  'out_of_scope',
  'unavailable',
]);

export const ALLOWED_REVIEW_STATES = Object.freeze([
  'verified',
  'needs_reverification',
  'pending_review',
  'superseded',
]);

export const ALLOWED_SOURCE_DATA_KINDS = Object.freeze([
  'official_guidance',
  'official_portal',
  'unavailable_live_record',
]);

export const ALLOWED_SOURCE_CATEGORIES = Object.freeze([
  'emergency_helpline',
  'portal_directory',
  'scheme_guideline',
  'statutory_rules',
  'live_feed_placeholder',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_JURISDICTION_IDS = new Set(['all', ...JURISDICTION_PROFILES.map((j) => j.id)]);
const VALID_FORM_JURISDICTION_IDS = new Set(JURISDICTION_PROFILES.map((j) => j.id));
const VALID_SCHOOL_TYPE_IDS = new Set(SCHOOL_MANAGEMENT_TYPES.map((s) => s.id));
const VALID_ISSUE_IDS = new Set(ISSUE_CATEGORIES.map((c) => c.id));
const VALID_SEVERITY_IDS = new Set(SEVERITY_LEVELS.map((s) => s.id));
const VALID_TIER_IDS = new Set(ESCALATION_TIERS.map((t) => t.id));
const VALID_CORRECTION_IDS = new Set(CORRECTION_ISSUE_TYPES.map((c) => c.id));

/**
 * Checks whether a value is a real calendar ISO date (`YYYY-MM-DD`).
 * Rejects impossible dates like `2026-02-30` or `2026-13-01`.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Compares two valid ISO dates (`YYYY-MM-DD`). Returns <0, 0, or >0.
 * @param {string} left
 * @param {string} right
 * @returns {number}
 */
export function compareIsoDates(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/**
 * Validates an official source entry from the catalog.
 * @param {Record<string, unknown>} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.publisher || typeof source.publisher !== 'string') errors.push('Missing source publisher.');
  if (!safeOfficialUrl(source.url)) {
    errors.push('Source URL must be an HTTPS .gov.in or .nic.in address.');
  }
  if (!VALID_JURISDICTION_IDS.has(source.jurisdiction)) {
    errors.push(`Invalid jurisdiction: ${String(source.jurisdiction)}`);
  }
  if (!VALID_TIER_IDS.has(source.tier)) {
    errors.push(`Invalid oversight tier: ${String(source.tier)}`);
  }
  if (!ALLOWED_SOURCE_CATEGORIES.includes(source.category)) {
    errors.push(`Invalid source category: ${String(source.category)}`);
  }
  if (!ALLOWED_VERIFICATION_STATUSES.includes(source.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${String(source.verificationStatus)}`);
  }
  if (!ALLOWED_REVIEW_STATES.includes(source.reviewState)) {
    errors.push(`Invalid reviewState: ${String(source.reviewState)}`);
  }
  if (!ALLOWED_SOURCE_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}`);
  }
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD).');
  }
  if (source.publicationDate !== null && !isValidIsoDate(source.publicationDate)) {
    errors.push('publicationDate must be null or a valid ISO date (YYYY-MM-DD).');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the grievance workflow draft inputs.
 * Blocks future dates, unknown enums, oversized text, and disallowed upload/GPS keys.
 *
 * @param {Record<string, unknown>} draft
 * @param {string} [asOfDate]
 * @returns {{ valid: boolean, errors: Record<string, string>, errorList: string[] }}
 */
export function validateGrievanceDraft(draft, asOfDate = '2026-12-29') {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return {
      valid: false,
      errors: { form: 'Draft input must be an object.' },
      errorList: ['Draft input must be an object.'],
    };
  }

  const forbidden = findDisallowedPayloadKeys(draft);
  if (forbidden.length > 0) {
    errors.disallowedKeys = `Media uploads, attachments, and GPS fields are not permitted (${forbidden.join(', ')}).`;
  }

  if (!VALID_FORM_JURISDICTION_IDS.has(draft.jurisdictionId)) {
    errors.jurisdictionId = 'Select a valid State/UT or choose "Other State / Union Territory".';
  }
  if (!VALID_SCHOOL_TYPE_IDS.has(draft.schoolTypeId)) {
    errors.schoolTypeId = 'Select a valid school management type.';
  }
  if (!VALID_ISSUE_IDS.has(draft.issueCategoryId)) {
    errors.issueCategoryId = 'Select a valid infrastructure issue category.';
  }
  if (!VALID_SEVERITY_IDS.has(draft.severityId)) {
    errors.severityId = 'Select a valid severity level.';
  }

  if (draft.observedOn) {
    if (!isValidIsoDate(draft.observedOn)) {
      errors.observedOn = 'Enter a valid calendar date in YYYY-MM-DD format.';
    } else if (isValidIsoDate(asOfDate) && compareIsoDates(draft.observedOn, asOfDate) > 0) {
      errors.observedOn = 'Observation date cannot be in the future.';
    }
  }

  if (typeof draft.zoneLabel === 'string' && draft.zoneLabel.trim().length > 120) {
    errors.zoneLabel = 'General area label must be 120 characters or fewer.';
  }
  if (typeof draft.referenceCode === 'string' && draft.referenceCode.trim().length > 40) {
    errors.referenceCode = 'Reference code must be 40 characters or fewer.';
  }
  if (typeof draft.summary === 'string' && draft.summary.trim().length > 1200) {
    errors.summary = 'Observation summary must be 1,200 characters or fewer.';
  }

  const errorList = Object.values(errors);
  return { valid: errorList.length === 0, errors, errorList };
}

/**
 * Validates an unverified community report entry.
 * Enforces explicit acknowledgement that the entry is NOT official.
 *
 * @param {Record<string, unknown>} report
 * @param {string} [asOfDate]
 * @returns {{ valid: boolean, errors: Record<string, string>, errorList: string[] }}
 */
export function validateCommunityReport(report, asOfDate = '2026-12-29') {
  const errors = {};
  if (!report || typeof report !== 'object') {
    return {
      valid: false,
      errors: { form: 'Community report must be an object.' },
      errorList: ['Community report must be an object.'],
    };
  }

  const forbidden = findDisallowedPayloadKeys(report);
  if (forbidden.length > 0) {
    errors.disallowedKeys = `Photos, attachments, and GPS fields are blocked (${forbidden.join(', ')}).`;
  }

  if (report.isOfficial === true || report.verificationState === 'verified') {
    errors.verificationState = 'Community reports cannot be marked as official or verified.';
  }
  if (!VALID_FORM_JURISDICTION_IDS.has(report.jurisdictionId)) {
    errors.jurisdictionId = 'Select a valid State/UT for the observation.';
  }
  if (!VALID_ISSUE_IDS.has(report.issueCategoryId)) {
    errors.issueCategoryId = 'Select a valid infrastructure category.';
  }
  if (!VALID_SCHOOL_TYPE_IDS.has(report.schoolTypeId)) {
    errors.schoolTypeId = 'Select a valid school management type.';
  }
  if (!isValidIsoDate(report.observedOn)) {
    errors.observedOn = 'Provide a valid observation date (YYYY-MM-DD).';
  } else if (isValidIsoDate(asOfDate) && compareIsoDates(report.observedOn, asOfDate) > 0) {
    errors.observedOn = 'Observation date cannot be in the future.';
  }

  const zone = typeof report.zoneLabel === 'string' ? report.zoneLabel.trim() : '';
  if (zone.length < 4) {
    errors.zoneLabel = 'Provide a short non-identifying campus area label (at least 4 characters).';
  } else if (zone.length > 120) {
    errors.zoneLabel = 'Campus area label must be 120 characters or fewer.';
  }

  const summary = typeof report.summary === 'string' ? report.summary.trim() : '';
  if (summary.length < 10) {
    errors.summary = 'Write a factual observation summary (at least 10 characters).';
  } else if (summary.length > 600) {
    errors.summary = 'Observation summary must be 600 characters or fewer.';
  }

  if (report.acknowledgedUnverified !== true) {
    errors.acknowledgedUnverified = 'Confirm you understand this note is unverified and separate from official data.';
  }

  const errorList = Object.values(errors);
  return { valid: errorList.length === 0, errors, errorList };
}

/**
 * Validates an unsent source-audit / correction note.
 * @param {Record<string, unknown>} note
 * @returns {{ valid: boolean, errors: Record<string, string>, errorList: string[] }}
 */
export function validateCorrectionNote(note) {
  const errors = {};
  if (!note || typeof note !== 'object') {
    return {
      valid: false,
      errors: { form: 'Correction note must be an object.' },
      errorList: ['Correction note must be an object.'],
    };
  }
  if (!VALID_CORRECTION_IDS.has(note.issueType)) {
    errors.issueType = 'Select a valid correction issue type.';
  }
  const detail = typeof note.detail === 'string' ? note.detail.trim() : '';
  if (detail.length < 10) {
    errors.detail = 'Add at least 10 characters describing what needs review.';
  } else if (detail.length > 500) {
    errors.detail = 'Correction note must be 500 characters or fewer.';
  }
  if (note.suggestedOfficialUrl && !safeOfficialUrl(note.suggestedOfficialUrl)) {
    errors.suggestedOfficialUrl = 'Suggested URL must be HTTPS on a .gov.in or .nic.in domain (or leave blank).';
  }
  const errorList = Object.values(errors);
  return { valid: errorList.length === 0, errors, errorList };
}
