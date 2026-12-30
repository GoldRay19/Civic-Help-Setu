/**
 * Schema validators for official sources, reunification procedure records,
 * and education-authority source review drafts (#8053).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
];

export const ALLOWED_SCOPES = ['school', 'district', 'state', 'national'];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_SOURCE_AVAILABILITY = ['available', 'unavailable'];

export const ALLOWED_REVIEW_FINDINGS = [
  'verified_current',
  'stale_contact',
  'school_district_conflict',
  'missing_safeguarding',
  'source_unavailable',
];

export const ALLOWED_REVIEWER_ROLES = [
  'district_education_officer',
  'school_safety_coordinator',
  'parent_committee_representative',
  'public_reviewer',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD date string.
 */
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

/**
 * Validates one official or illustrative source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date for ${source.id || '(unknown)'}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind for ${source.id || '(unknown)'}.`);
  }
  const availability = source.availability || 'available';
  if (!ALLOWED_SOURCE_AVAILABILITY.includes(availability)) {
    errors.push(`Invalid availability for ${source.id || '(unknown)'}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a school or district emergency reunification procedure record.
 */
export function validateProcedureRecord(record, sourceIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Procedure record must be an object.'] };
  }
  if (!record.id) errors.push('Missing procedure id.');
  if (!record.title) errors.push('Missing procedure title.');
  if (!record.stateId || !record.districtId) {
    errors.push(`Procedure ${record.id || '(unknown)'} must include stateId and districtId.`);
  }
  if (!ALLOWED_SCOPES.includes(record.scope)) {
    errors.push(`Invalid scope for ${record.id || '(unknown)'}: ${record.scope}.`);
  }
  if (!ALLOWED_STATUSES.includes(record.status)) {
    errors.push(`Invalid status for ${record.id || '(unknown)'}: ${record.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind for ${record.id || '(unknown)'}.`);
  }
  if (!record.jurisdiction) {
    errors.push(`Procedure ${record.id || '(unknown)'} must include jurisdiction.`);
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${record.id}.`);
  }
  if (record.contactLastVerifiedAt && !isValidIsoDate(record.contactLastVerifiedAt)) {
    errors.push(`Invalid contactLastVerifiedAt for ${record.id}.`);
  }
  if (record.status === 'verified' && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Verified procedure ${record.id} must have a valid lastVerifiedAt date.`);
  }
  if (!Array.isArray(record.communicationChannels)) {
    errors.push(`Procedure ${record.id} must define communicationChannels array.`);
  }
  if (!Array.isArray(record.guardianVerificationSteps)) {
    errors.push(`Procedure ${record.id} must define guardianVerificationSteps array.`);
  }
  if (!Array.isArray(record.childSafeguarding)) {
    errors.push(`Procedure ${record.id} must define childSafeguarding array.`);
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Procedure ${record.id} must reference at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Procedure ${record.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local-only education-authority source review workflow form.
 */
export function validateSourceReviewDraft(draft = {}) {
  const fieldErrors = {};
  const procedureId = sanitizePlainText(draft.procedureId || '', { max: 80, multiline: false });
  const reviewerRole = sanitizePlainText(draft.reviewerRole || '', { max: 60, multiline: false });
  const finding = sanitizePlainText(draft.finding || '', { max: 60, multiline: false });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });
  const summary = sanitizePlainText(draft.summary || '', { max: 1200, multiline: true });
  const proposedAction = sanitizePlainText(draft.proposedAction || '', { max: 1200, multiline: true });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });

  if (!procedureId) {
    fieldErrors.procedureId = 'Select the school or district procedure record being reviewed.';
  }
  if (!ALLOWED_REVIEWER_ROLES.includes(reviewerRole)) {
    fieldErrors.reviewerRole = 'Choose your review role before generating a local review packet.';
  }
  if (!ALLOWED_REVIEW_FINDINGS.includes(finding)) {
    fieldErrors.finding = 'Select the review finding (current, stale contact, conflict, missing safeguarding, or unavailable source).';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the source observation or review date.';
  }
  if (summary.length < 12) {
    fieldErrors.summary = 'Describe the procedure issue, stale contact, or verification result in at least 12 characters.';
  }
  if (proposedAction.length < 12) {
    fieldErrors.proposedAction = 'State the recommended education-authority update in at least 12 characters.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official circular URL (or leave blank).';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm this review contains no child names, school IDs, or guardian phone numbers.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete guide dataset (sources + procedures).
 */
export function validateGuideDataset({ sources = [], procedures = [] } = {}) {
  const sourceErrors = [];
  const procedureErrors = [];
  const sourceIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const rec of procedures) {
    const res = validateProcedureRecord(rec, sourceIds);
    if (!res.valid) procedureErrors.push({ id: rec?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && procedureErrors.length === 0,
    sourceErrors,
    procedureErrors,
  };
}
