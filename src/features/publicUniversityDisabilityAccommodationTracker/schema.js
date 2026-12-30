/**
 * Structured data schemas and validation for the Public University Disability
 * Accommodation and Accessible Examination Compliance Tracker (#5799).
 *
 * Civic Help Setu does not approve applications, certify disabilities, verify
 * live government records, or replace an official university authority.
 */

import { isAllowedOfficialHttpsUrl, findForbiddenKeys, scanForSensitiveContent } from './privacy.js';

export const TRACKER_SCHEMA_VERSION = '1.0.0';
export const STALE_THRESHOLD_DAYS = 180;
export const AGING_THRESHOLD_DAYS = 90;

export const AUTHORITY_TYPES = Object.freeze([
  'central_university',
  'state_university',
  'technical_university',
  'open_university',
]);

export const COMPLIANCE_STATUSES = Object.freeze([
  'published_aligned',
  'partially_published',
  'conflicting_notices',
  'pending_verification',
  'data_unavailable',
]);

export const NOTICE_STATES = Object.freeze([
  'current',
  'superseded',
  'withdrawn',
  'awaiting_verification',
]);

export const ACCOMMODATION_CATEGORIES = Object.freeze([
  'scribe_and_reader',
  'compensatory_time',
  'accessible_format',
  'assistive_technology',
  'accessible_venue_seating',
  'rest_breaks_and_medical_access',
  'sign_language_interpreter',
  'exam_fee_or_portal_access',
]);

export const DATA_ORIGINS = Object.freeze([
  'official_framework',
  'illustrative_sample',
  'community_submission_demo',
]);

export const USER_ROLES = Object.freeze([
  'citizen_viewer',
  'community_contributor',
  'record_reviewer',
  'authority_steward',
]);

export const REVIEW_DECISIONS = Object.freeze([
  'approve_for_display',
  'flag_conflict',
  'request_official_source',
  'reject_submission',
]);

export const AUDIT_EVENT_TYPES = Object.freeze([
  'framework_published',
  'notice_recorded',
  'notice_superseded',
  'notice_withdrawn',
  'verification_checked',
  'conflict_flagged',
  'field_marked_unavailable',
  'submission_received',
  'review_decision_recorded',
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (isValidIsoDate(value)) return true;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf());
}

/**
 * Validates a structured compliance record. Returns non-echoing errors and
 * explicit warnings for unpublished or unverified fields.
 */
export function validateComplianceRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings };
  }

  const forbidden = findForbiddenKeys(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden sensitive key(s) present: ${forbidden.join(', ')}`);
  }

  if (!record.id || typeof record.id !== 'string' || record.id.trim().length < 3) {
    errors.push('Record id is required (minimum 3 characters).');
  }
  if (!record.universityName || typeof record.universityName !== 'string') {
    errors.push('universityName is required.');
  }
  if (!record.authorityId || typeof record.authorityId !== 'string') {
    errors.push('authorityId is required to enforce jurisdiction isolation.');
  }
  if (!AUTHORITY_TYPES.includes(record.authorityType)) {
    errors.push(`authorityType must be one of: ${AUTHORITY_TYPES.join(', ')}.`);
  }
  if (!COMPLIANCE_STATUSES.includes(record.complianceStatus)) {
    errors.push(`complianceStatus must be one of: ${COMPLIANCE_STATUSES.join(', ')}.`);
  }
  if (!DATA_ORIGINS.includes(record.dataOrigin)) {
    errors.push(`dataOrigin must be one of: ${DATA_ORIGINS.join(', ')}.`);
  }

  if (!record.location || typeof record.location !== 'object') {
    errors.push('location object with state, district, and municipality is required.');
  } else {
    if (!record.location.state) errors.push('location.state is required.');
    if (!record.location.district) errors.push('location.district is required.');
    if (!record.location.municipality) errors.push('location.municipality is required.');
  }

  if (!Array.isArray(record.responsibleOffices) || record.responsibleOffices.length === 0) {
    errors.push('At least one responsibleOffice entry is required.');
  } else {
    record.responsibleOffices.forEach((office, idx) => {
      if (!office || !office.officeName || !office.role) {
        errors.push(`responsibleOffices[${idx}] requires officeName and role.`);
      }
      if (office?.portalUrl && !isAllowedOfficialHttpsUrl(office.portalUrl)) {
        errors.push(`responsibleOffices[${idx}].portalUrl must be an official HTTPS (.gov.in/.nic.in/.ac.in/.edu.in) link.`);
      }
    });
  }

  if (!Array.isArray(record.sourceDocuments) || record.sourceDocuments.length === 0) {
    warnings.push('No source document linked; record must be shown as guidance awaiting verification.');
  } else {
    record.sourceDocuments.forEach((doc, idx) => {
      if (!doc.title || !doc.referenceCode) {
        errors.push(`sourceDocuments[${idx}] requires title and referenceCode.`);
      }
      if (!NOTICE_STATES.includes(doc.state)) {
        errors.push(`sourceDocuments[${idx}].state must be one of: ${NOTICE_STATES.join(', ')}.`);
      }
      if (doc.url && !isAllowedOfficialHttpsUrl(doc.url)) {
        errors.push(`sourceDocuments[${idx}].url must use an official HTTPS domain.`);
      }
      if (!doc.publishedAt) {
        warnings.push(`sourceDocuments[${idx}] is missing publishedAt (publication date).`);
      } else if (!isValidIsoDate(doc.publishedAt)) {
        errors.push(`sourceDocuments[${idx}].publishedAt must be YYYY-MM-DD.`);
      }
      if (doc.lastVerifiedAt && !isValidIsoTimestamp(doc.lastVerifiedAt)) {
        errors.push(`sourceDocuments[${idx}].lastVerifiedAt must be a valid ISO date/timestamp.`);
      }
    });
  }

  if (record.publishedAt && !isValidIsoDate(record.publishedAt)) {
    errors.push('publishedAt must be YYYY-MM-DD when provided.');
  }
  if (record.lastVerifiedAt && !isValidIsoTimestamp(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date/timestamp when provided.');
  }
  if (!record.lastVerifiedAt) {
    warnings.push('Missing lastVerifiedAt timestamp; treat freshness as unverified.');
  }

  if (Array.isArray(record.accommodations)) {
    record.accommodations.forEach((item) => {
      if (!ACCOMMODATION_CATEGORIES.includes(item)) {
        errors.push(`Unknown accommodation category: ${String(item)}`);
      }
    });
  } else {
    errors.push('accommodations must be an array.');
  }

  if (Array.isArray(record.auditHistory)) {
    record.auditHistory.forEach((event, idx) => {
      if (!event?.id || !AUDIT_EVENT_TYPES.includes(event.type)) {
        errors.push(`auditHistory[${idx}] requires id and valid event type.`);
      }
      if (!isValidIsoTimestamp(event?.occurredAt)) {
        errors.push(`auditHistory[${idx}].occurredAt must be a valid ISO date/timestamp.`);
      }
      if (!event?.sourceAttribution) {
        warnings.push(`auditHistory[${idx}] is missing sourceAttribution.`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates a public-information submission entering the role-aware admin
 * review queue. Rejects non-official URLs and sensitive personal identifiers
 * without echoing offending values.
 */
export function validateAdminSubmission(submission) {
  const errors = [];
  if (!submission || typeof submission !== 'object') {
    return { valid: false, errors: ['Submission payload is required.'] };
  }

  const forbidden = findForbiddenKeys(submission);
  if (forbidden.length > 0) {
    errors.push(`Sensitive field names are not allowed: ${forbidden.join(', ')}`);
  }

  const requiredTextFields = [
    ['universityName', 'University name', 4],
    ['state', 'State / UT', 2],
    ['district', 'District', 2],
    ['municipality', 'Municipality / city', 2],
    ['authorityId', 'Governing authority', 3],
    ['officeName', 'Responsible office name', 3],
    ['noticeTitle', 'Public notice / circular title', 5],
    ['referenceCode', 'Notice reference number', 3],
    ['summary', 'Plain-language summary', 15],
  ];

  for (const [key, label, minLen] of requiredTextFields) {
    const val = typeof submission[key] === 'string' ? submission[key].trim() : '';
    if (val.length < minLen) {
      errors.push(`${label} must be at least ${minLen} characters.`);
    }
  }

  if (submission.authorityType && !AUTHORITY_TYPES.includes(submission.authorityType)) {
    errors.push('Select a valid university authority type.');
  }

  if (submission.publishedAt && !isValidIsoDate(submission.publishedAt)) {
    errors.push('Publication date must use YYYY-MM-DD format.');
  }

  const sourceUrl = typeof submission.sourceUrl === 'string' ? submission.sourceUrl.trim() : '';
  if (sourceUrl && !isAllowedOfficialHttpsUrl(sourceUrl)) {
    errors.push('Source link must be an HTTPS URL on an official domain (.gov.in, .nic.in, .ac.in, or .edu.in).');
  }

  // Non-echoing privacy check across free-text fields
  const textToScan = [
    submission.universityName,
    submission.officeName,
    submission.noticeTitle,
    submission.referenceCode,
    submission.summary,
    submission.conflictNote,
  ]
    .filter(Boolean)
    .join('\n');

  const scan = scanForSensitiveContent(textToScan);
  if (scan.hasSensitiveData) {
    scan.issues.forEach((issue) => {
      errors.push(`Privacy check blocked submission: ${issue.label}.`);
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
