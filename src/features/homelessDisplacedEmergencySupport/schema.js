/**
 * Schema validators for official sources, emergency support listings, and
 * privacy-safe location issue reports (#8044).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_CATEGORIES = [
  'night_shelter',
  'temporary_relief_centre',
  'food_support',
  'sanitation_facility',
  'identity_document_assistance',
];

export const ALLOWED_STATUSES = [
  'active',
  'stale',
  'incomplete',
  'unavailable',
  'closed_reported',
];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_REPORT_TYPES = [
  'closed_or_suspended',
  'inaccessible_entrance_or_toilet',
  'wrong_hours_or_location',
  'missing_water_food_or_sanitation',
  'duplicate_listing',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z$/;

/**
 * Validates strict calendar YYYY-MM-DD strings.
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
 * Validates UTC ISO-8601 timestamps ending with Z.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_RE.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  return !Number.isNaN(Date.parse(value));
}

/**
 * Validates an official source entry (URL, jurisdiction, owner, lastVerifiedAt).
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
 * Validates a support service record and its linked official source references.
 */
export function validateServiceRecord(service, sourceIdSet = null) {
  const errors = [];
  if (!service || typeof service !== 'object') {
    return { valid: false, errors: ['Service record must be an object.'] };
  }
  if (!service.id) errors.push('Missing service id.');
  if (!service.name) errors.push('Missing service name.');
  if (!ALLOWED_CATEGORIES.includes(service.category)) {
    errors.push(`Invalid service category: ${service.category}.`);
  }
  if (!service.stateId || !service.districtId) {
    errors.push('Service must include stateId and districtId.');
  }
  if (!ALLOWED_STATUSES.includes(service.status)) {
    errors.push(`Invalid service status: ${service.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(service.dataKind)) {
    errors.push(`Invalid service dataKind: ${service.dataKind}.`);
  }
  if (service.lastVerifiedAt && !isValidIsoDate(service.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${service.id}.`);
  }
  if (service.availabilityUpdatedAt && !isValidIsoTimestamp(service.availabilityUpdatedAt)) {
    errors.push(`Invalid availabilityUpdatedAt for ${service.id}.`);
  }
  if (service.publishedAccessRule && !service.accessRuleSourceId) {
    errors.push(`Published access rule on ${service.id} must cite an accessRuleSourceId.`);
  }
  if (
    service.accessRuleSourceId &&
    sourceIdSet &&
    !sourceIdSet.has(service.accessRuleSourceId)
  ) {
    errors.push(`Unknown accessRuleSourceId on ${service.id}: ${service.accessRuleSourceId}.`);
  }
  if (!Array.isArray(service.sourceIds) || service.sourceIds.length === 0) {
    errors.push(`Service ${service.id} must link at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of service.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Service ${service.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local-only safe report draft for inaccessible or closed locations.
 */
export function validateReportDraft(draft = {}) {
  const fieldErrors = {};
  const serviceId = sanitizePlainText(draft.serviceId || '', { max: 80, multiline: false });
  const issueType = sanitizePlainText(draft.issueType || '', { max: 60, multiline: false });
  const description = sanitizePlainText(draft.description || '', { max: 1200, multiline: true });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });

  if (!serviceId) {
    fieldErrors.serviceId = 'Select the listed location you want to flag.';
  }
  if (!ALLOWED_REPORT_TYPES.includes(issueType)) {
    fieldErrors.issueType = 'Choose what is wrong (closed, inaccessible, wrong hours, missing facility, or duplicate).';
  }
  if (description.length < 12) {
    fieldErrors.description = 'Describe the access barrier or closure in at least 12 characters.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the date you noticed this issue.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice URL, or leave blank.';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that this report contains no resident names, sleeping spots, phone numbers, Aadhaar, PAN, or medical details.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete navigator dataset for automated checks.
 */
export function validateNavigatorDataset({ sources = [], services = [] } = {}) {
  const sourceErrors = [];
  const serviceErrors = [];
  const sourceIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const svc of services) {
    const res = validateServiceRecord(svc, sourceIds);
    if (!res.valid) serviceErrors.push({ id: svc?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && serviceErrors.length === 0,
    sourceErrors,
    serviceErrors,
  };
}
