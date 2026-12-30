/**
 * @file schema.js
 * @description Schema constants and strict validators for the Biomedical Waste
 * Facility Complaint and Compliance Information Guide (#7822).
 */

import {
  hasDisallowedUploadKey,
  safeOfficialHttpsUrl,
  sanitizePlainLine,
  scanSensitiveText,
  validateMaskedIncidentRef,
} from './privacy.js';

export const FEATURE_ID = 'biomedical-waste-complaint-compliance-guide';
export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const FRESHNESS_MAX_DAYS = 180;

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const SOURCE_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const SOURCE_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  USER_ENTERED: 'user_entered',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_url',
  'authority_change',
  'rule_version',
  'conflicting_guidance',
  'missing_state_portal',
  'accessibility_issue',
  'privacy_concern',
]);

export const INCIDENT_STATUSES = Object.freeze([
  'preparing_notes',
  'submitted_officially',
  'awaiting_spcb_response',
  'inspection_or_action_pending',
  'escalated_cpcb_or_cpgrams',
  'rti_or_tribunal_review',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!sanitizePlainLine(record.id, 80)) errors.push('Missing source id.');
  if (!sanitizePlainLine(record.title, 180)) errors.push('Missing source title.');
  if (!sanitizePlainLine(record.authority, 180)) errors.push('Missing authority name.');
  if (!sanitizePlainLine(record.geography, 120)) errors.push('Missing geography.');
  if (!sanitizePlainLine(record.ruleVersion, 120)) errors.push('Missing ruleVersion.');
  if (!AUTHORITY_TIERS.includes(record.tier)) {
    errors.push(`Invalid authority tier: ${String(record.tier)}.`);
  }
  if (!SOURCE_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}.`);
  }
  if (!SOURCE_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}.`);
  }
  if (record.freshnessState !== 'unavailable' && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD ISO date.');
  }
  if (record.sourceUrl && !safeOfficialHttpsUrl(record.sourceUrl, { allowAnyOfficialGov: true })) {
    errors.push('sourceUrl must be an allowlisted HTTPS .gov.in or .nic.in URL.');
  }
  if (record.freshnessState === 'verified' && !record.sourceUrl) {
    errors.push('Verified sources must include an official HTTPS sourceUrl.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateIncidentEntrySchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Incident entry must be an object.'] };
  }
  if (hasDisallowedUploadKey(entry)) {
    errors.push('File uploads, photos, and raw medical record attachments are not allowed.');
  }
  const refCheck = validateMaskedIncidentRef(entry.maskedRef);
  if (!refCheck.valid) {
    errors.push(refCheck.error);
  }
  if (!sanitizePlainLine(entry.stateCode, 8)) {
    errors.push('Select a State or Union Territory.');
  }
  if (!sanitizePlainLine(entry.incidentTypeId, 60)) {
    errors.push('Select an incident category.');
  }
  if (!sanitizePlainLine(entry.facilityTypeId, 60)) {
    errors.push('Select a facility or location type.');
  }
  if (!INCIDENT_STATUSES.includes(entry.statusId)) {
    errors.push('Select a valid local tracking status.');
  }
  if (!isValidIsoDate(entry.observedDate)) {
    errors.push('Enter a valid observation date (YYYY-MM-DD).');
  }
  if (entry.followUpDate && !isValidIsoDate(entry.followUpDate)) {
    errors.push('Follow-up date must be a valid ISO date (YYYY-MM-DD) or left blank.');
  }
  if (
    entry.observedDate &&
    entry.followUpDate &&
    isValidIsoDate(entry.observedDate) &&
    isValidIsoDate(entry.followUpDate) &&
    entry.followUpDate < entry.observedDate
  ) {
    errors.push('Follow-up date cannot be earlier than the observation date.');
  }
  const summary = sanitizePlainLine(entry.shortSummary, 160);
  if (summary.length < 8) {
    errors.push('Provide a short factual summary (at least 8 characters, no patient names).');
  }
  if (entry.officiallyConfirmed === true) {
    errors.push('Local notes cannot be marked as officially confirmed without a live integration.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionReportInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Correction report input must be an object.'] };
  }
  if (hasDisallowedUploadKey(input)) {
    errors.push('File uploads are not accepted in correction reports.');
  }
  if (!CORRECTION_ISSUE_TYPES.includes(input.issueType)) {
    errors.push('Select a valid issue type.');
  }
  const geography = sanitizePlainLine(input.geography, 100);
  if (geography.length < 2) {
    errors.push('Enter the affected State/UT or jurisdiction.');
  }
  const url = sanitizePlainLine(input.officialUrl, 300);
  if (url && !safeOfficialHttpsUrl(url, { allowAnyOfficialGov: true })) {
    errors.push('Optional reference URL must be an HTTPS .gov.in or .nic.in address.');
  }
  const summary = sanitizePlainLine(input.summary, 600);
  if (summary.length < 15) {
    errors.push('Describe the discrepancy in at least 15 characters.');
  }
  const sensitiveHits = scanSensitiveText(`${geography} ${summary}`);
  if (sensitiveHits.length > 0) {
    errors.push(
      `Remove sensitive/personal data before generating the draft (${sensitiveHits
        .map((h) => h.label)
        .join(', ')}).`,
    );
  }
  return { valid: errors.length === 0, errors };
}
