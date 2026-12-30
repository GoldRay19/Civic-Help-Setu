/**
 * Schema validators for official sources, emergency sanitation & waste service
 * listings, and local review-queue submissions (#8058).
 *
 * Enforces:
 * - Strict ISO YYYY-MM-DD calendar date validation
 * - Safe http(s) official source URLs and jurisdiction metadata
 * - Published-only rules (no fabricated service windows or confirmations)
 * - Clear separation of routine civic complaints vs immediate public-health hazards
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_FACILITY_TYPES = [
  'sanitation_facility',
  'temporary_toilet',
  'waste_collection_point',
  'hazardous_waste_channel',
];

export const ALLOWED_TRIAGE_CLASSES = [
  'routine_civic',
  'immediate_hazard',
];

export const ALLOWED_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'duplicate_flagged',
];

export const ALLOWED_AVAILABILITY_STATES = ['yes', 'partial', 'no', 'unknown'];

export const ALLOWED_REVIEW_REASONS = [
  'duplicate_location',
  'changed_service_hours',
  'accessibility_mismatch',
  'closed_or_relocated',
  'incorrect_reporting_channel',
  'stale_confirmation',
  'unsafe_wording',
];

export const ALLOWED_REVIEW_STATUSES = [
  'pending_review',
  'needs_source_check',
  'duplicate_merged',
  'verified_change',
  'dismissed',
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
 * Validates one official government/statutory source entry.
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
  if (!source.owner || typeof source.owner !== 'string') {
    errors.push('Missing source owner.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Invalid lastVerifiedAt ISO date.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one emergency sanitation / waste service directory record.
 */
export function validateServiceRecord(record, sourceIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Service record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.name || typeof record.name !== 'string') errors.push('Missing record name.');
  if (!record.stateId || !record.districtId || !record.authorityId) {
    errors.push('Record must include stateId, districtId, and authorityId.');
  }
  if (!record.wardLabel || !record.locationText) {
    errors.push('Record must include wardLabel and locationText.');
  }
  if (!ALLOWED_FACILITY_TYPES.includes(record.facilityType)) {
    errors.push(`Invalid facilityType: ${record.facilityType}.`);
  }
  if (!ALLOWED_TRIAGE_CLASSES.includes(record.triageClass)) {
    errors.push(`Invalid triageClass: ${record.triageClass}.`);
  }
  if (
    record.facilityType === 'hazardous_waste_channel' &&
    record.triageClass !== 'immediate_hazard'
  ) {
    errors.push(`Hazardous waste channel ${record.id} must use immediate_hazard triageClass.`);
  }
  if (!ALLOWED_STATUSES.includes(record.status)) {
    errors.push(`Invalid record status: ${record.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind for ${record.id}.`);
  }

  // Last-confirmed date is only allowed when published by the responsible authority.
  if (record.lastConfirmedAt !== null && record.lastConfirmedAt !== undefined) {
    if (!isValidIsoDate(record.lastConfirmedAt)) {
      errors.push(`Invalid lastConfirmedAt for ${record.id}.`);
    }
  }
  if (record.status === 'verified' && !isValidIsoDate(record.lastConfirmedAt)) {
    errors.push(`Verified record ${record.id} must have a valid lastConfirmedAt date.`);
  }

  // Service window published-only enforcement.
  const sw = record.serviceWindow;
  if (!sw || typeof sw !== 'object') {
    errors.push(`Record ${record.id} must define a serviceWindow object.`);
  } else {
    if (typeof sw.published !== 'boolean') {
      errors.push(`Record ${record.id} serviceWindow.published must be boolean.`);
    } else if (sw.published) {
      if (!sw.windowText || typeof sw.windowText !== 'string' || !sw.windowText.trim()) {
        errors.push(`Record ${record.id} marks serviceWindow as published but lacks windowText.`);
      }
    } else if (sw.windowText) {
      errors.push(`Record ${record.id} marks serviceWindow unpublished but provides windowText.`);
    }

    if (sw.changedFromPrevious) {
      if (!sw.previousWindowText || !sw.previousWindowText.trim()) {
        errors.push(`Record ${record.id} marks changed service hours without previousWindowText.`);
      }
      if (!isValidIsoDate(sw.windowChangedAt)) {
        errors.push(`Record ${record.id} marks changed service hours without valid windowChangedAt.`);
      }
    }
  }

  // Accessibility values must come from the controlled vocabulary (using 'unknown' when unpublished).
  const acc = record.accessibility || {};
  for (const key of [
    'stepFreeAccess',
    'accessibleStall',
    'handwashingStation',
    'lightingPublished',
    'genderSeparated',
  ]) {
    if (!ALLOWED_AVAILABILITY_STATES.includes(acc[key])) {
      errors.push(`Record ${record.id} has invalid accessibility.${key}: ${acc[key]}.`);
    }
  }

  if (record.status === 'duplicate_flagged' && !record.duplicateOfId) {
    errors.push(`Duplicate-flagged record ${record.id} must specify duplicateOfId.`);
  }

  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Record ${record.id} must reference at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Record ${record.id} references unknown source id: ${sid}.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates one review-queue submission form (local-only flag/update workflow).
 * Returns field-level plain-language messages for accessible inline feedback.
 */
export function validateReviewSubmission(input = {}) {
  const fieldErrors = {};
  const recordId = sanitizePlainText(input.recordId || '', { max: 80, multiline: false });
  const reason = sanitizePlainText(input.reason || '', { max: 60, multiline: false });
  const reporterRole = sanitizePlainText(input.reporterRole || '', { max: 60, multiline: false });
  const summary = sanitizePlainText(input.summary || '', { max: 1200, multiline: true });
  const proposedWindow = sanitizePlainText(input.proposedWindow || '', { max: 160, multiline: false });
  const duplicateTargetId = sanitizePlainText(input.duplicateTargetId || '', { max: 80, multiline: false });
  const observedDate = sanitizePlainText(input.observedDate || '', { max: 20, multiline: false });
  const evidenceUrl = sanitizePlainText(input.evidenceUrl || '', { max: 500, multiline: false });

  if (!recordId) {
    fieldErrors.recordId = 'Select the directory listing that needs review.';
  }
  if (!ALLOWED_REVIEW_REASONS.includes(reason)) {
    fieldErrors.reason = 'Choose a valid review reason.';
  }
  if (!reporterRole) {
    fieldErrors.reporterRole = 'Select whether you are an official focal point, field volunteer, or resident.';
  }
  if (summary.length < 12) {
    fieldErrors.summary = 'Describe the inaccuracy or change in at least 12 characters.';
  }
  if (reason === 'changed_service_hours' && proposedWindow.length < 5) {
    fieldErrors.proposedWindow = 'Enter the newly announced service hours or write "Hours withdrawn".';
  }
  if (reason === 'duplicate_location' && (!duplicateTargetId || duplicateTargetId === recordId)) {
    fieldErrors.duplicateTargetId = 'Select a different listing that shares this same location.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the notice or observation date.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice URL (or leave blank).';
  }
  if (!input.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm this review item contains no personal names, phone numbers, Aadhaar, medical records, or household addresses.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete directory dataset for integrity checks and tests.
 */
export function validateDirectoryDataset({
  sources = [],
  records = [],
  reviewQueue = [],
} = {}) {
  const sourceErrors = [];
  const recordErrors = [];
  const reviewErrors = [];
  const sourceIds = new Set();
  const recordIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const rec of records) {
    const res = validateServiceRecord(rec, sourceIds);
    if (!res.valid) recordErrors.push({ id: rec?.id, errors: res.errors });
    if (rec?.id) recordIds.add(rec.id);
  }
  for (const item of reviewQueue) {
    const errs = [];
    if (!item?.id) errs.push('Missing review item id.');
    if (!recordIds.has(item?.recordId)) errs.push(`Unknown recordId: ${item?.recordId}.`);
    if (!ALLOWED_REVIEW_REASONS.includes(item?.reason)) errs.push(`Invalid reason: ${item?.reason}.`);
    if (!ALLOWED_REVIEW_STATUSES.includes(item?.status)) errs.push(`Invalid status: ${item?.status}.`);
    if (item?.flaggedAt && !isValidIsoDate(item.flaggedAt)) errs.push('Invalid flaggedAt ISO date.');
    if (errs.length > 0) reviewErrors.push({ id: item?.id, errors: errs });
  }

  return {
    valid:
      sourceErrors.length === 0 &&
      recordErrors.length === 0 &&
      reviewErrors.length === 0,
    sourceErrors,
    recordErrors,
    reviewErrors,
  };
}
