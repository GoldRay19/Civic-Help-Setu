/**
 * Schema validators for official sources, emergency food/water distribution
 * points, schedule changes, and unverified review-queue reports (#8040).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_SERVICE_TYPES = [
  'food_distribution',
  'community_kitchen',
  'drinking_water',
  'combined_relief_hub',
];

export const ALLOWED_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
];

export const ALLOWED_REPORT_TYPES = [
  'closed',
  'inaccessible',
  'timing_changed',
  'water_depleted',
  'provider_mismatch',
  'reopened_claim',
];

export const ALLOWED_QUEUE_STATUSES = [
  'pending_review',
  'needs_field_check',
  'escalated_to_authority',
  'dismissed',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;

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
 * Checks whether a value is a valid ISO 8601 timestamp with timezone offset or Z.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_RE.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

/**
 * Validates one official government / statutory source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!safeHttpUrl(source.url)) errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!isValidIsoDate(source.lastVerifiedAt)) errors.push('Invalid lastVerifiedAt ISO date.');
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) errors.push('Invalid dataKind.');
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one distribution point record and its source/schedule linkage.
 */
export function validateDistributionPoint(point, sourceIdSet = null) {
  const errors = [];
  if (!point || typeof point !== 'object') {
    return { valid: false, errors: ['Distribution point must be an object.'] };
  }
  if (!point.id) errors.push('Missing point id.');
  if (!point.name) errors.push('Missing point name.');
  if (!point.providerName) errors.push(`Missing verified providerName for ${point.id || '(unknown)'}.`);
  if (!ALLOWED_SERVICE_TYPES.includes(point.serviceType)) {
    errors.push(`Invalid serviceType for ${point.id}: ${point.serviceType}.`);
  }
  if (!point.stateId || !point.districtId || !point.departmentId || !point.jurisdiction) {
    errors.push(`Point ${point.id} must include stateId, districtId, departmentId, and jurisdiction.`);
  }
  if (!ALLOWED_STATUSES.includes(point.status)) {
    errors.push(`Invalid status for ${point.id}: ${point.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(point.dataKind)) {
    errors.push(`Invalid dataKind for ${point.id}: ${point.dataKind}.`);
  }
  if (point.lastVerifiedAt && !isValidIsoDate(point.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date for ${point.id}.`);
  }
  if (point.lastConfirmedAt && !isValidIsoTimestamp(point.lastConfirmedAt)) {
    errors.push(`Invalid lastConfirmedAt ISO timestamp for ${point.id}.`);
  }
  if (point.status === 'verified') {
    if (!isValidIsoDate(point.lastVerifiedAt) || !isValidIsoTimestamp(point.lastConfirmedAt)) {
      errors.push(`Verified point ${point.id} must include valid lastVerifiedAt and lastConfirmedAt.`);
    }
    if (!point.serviceWindow) {
      errors.push(`Verified point ${point.id} must declare a serviceWindow.`);
    }
  }
  if (point.status === 'superseded' && !point.supersededById) {
    errors.push(`Superseded point ${point.id} must include supersededById.`);
  }
  if (!point.eligibility?.summary) {
    errors.push(`Point ${point.id} must declare eligibility summary.`);
  }
  if (Array.isArray(point.scheduleChanges)) {
    for (const ch of point.scheduleChanges) {
      if (!isValidIsoTimestamp(ch?.changedAt)) {
        errors.push(`Invalid scheduleChanges.changedAt for ${point.id}.`);
      }
      if (!ch?.previousWindow || !ch?.updatedWindow) {
        errors.push(`Schedule change for ${point.id} must include previousWindow and updatedWindow.`);
      }
    }
  }
  if (!Array.isArray(point.sourceIds) || point.sourceIds.length === 0) {
    errors.push(`Point ${point.id} must reference at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of point.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Point ${point.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one review-queue report record.
 */
export function validateReviewReport(report, pointIdSet = null) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Report must be an object.'] };
  }
  if (!report.id) errors.push('Missing report id.');
  if (!report.pointId) errors.push('Missing pointId.');
  if (pointIdSet && report.pointId && !pointIdSet.has(report.pointId)) {
    errors.push(`Report ${report.id} references unknown pointId: ${report.pointId}.`);
  }
  if (!ALLOWED_REPORT_TYPES.includes(report.reportType)) {
    errors.push(`Invalid reportType: ${report.reportType}.`);
  }
  if (!ALLOWED_QUEUE_STATUSES.includes(report.queueStatus)) {
    errors.push(`Invalid queueStatus: ${report.queueStatus}.`);
  }
  if (!isValidIsoTimestamp(report.observedAt)) {
    errors.push(`Invalid observedAt timestamp for ${report.id}.`);
  }
  if (report.verifiedByAuthority === true) {
    errors.push('Queue reports cannot mark verifiedByAuthority=true without an official source update.');
  }
  if (report.evidenceUrl && !safeHttpUrl(report.evidenceUrl)) {
    errors.push(`Unsafe evidenceUrl in report ${report.id}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the user-submitted review-queue report draft with field-level messages.
 */
export function validateReviewReportDraft(draft = {}) {
  const fieldErrors = {};
  const pointId = sanitizePlainText(draft.pointId || '', { max: 80, multiline: false });
  const reportType = sanitizePlainText(draft.reportType || '', { max: 40, multiline: false });
  const summary = sanitizePlainText(draft.summary || '', { max: 1000, multiline: true });
  const accessibilityImpact = sanitizePlainText(draft.accessibilityImpact || '', {
    max: 400,
    multiline: true,
  });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });
  const observedTime = sanitizePlainText(draft.observedTime || '', { max: 10, multiline: false });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });

  if (!pointId) {
    fieldErrors.pointId = 'Select the distribution point affected by this report.';
  }
  if (!ALLOWED_REPORT_TYPES.includes(reportType)) {
    fieldErrors.reportType = 'Choose what changed (closed, inaccessible, timing changed, etc.).';
  }
  if (summary.length < 15) {
    fieldErrors.summary = 'Describe what you observed in at least 15 characters.';
  }
  if (reportType === 'inaccessible' && accessibilityImpact.length < 8) {
    fieldErrors.accessibilityImpact =
      'Briefly describe the barrier (steps, blocked ramp, mud, missing lighting) in at least 8 characters.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the observation date.';
  }
  if (observedTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(observedTime)) {
    fieldErrors.observedTime = 'Use 24-hour HH:MM format (for example, 10:30).';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice link (or leave blank).';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm this report contains no resident names, phone numbers, ration card IDs, or private addresses.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete directory dataset (sources, points, and seed reports).
 */
export function validateDirectoryDataset({ sources = [], points = [], reports = [] } = {}) {
  const sourceErrors = [];
  const pointErrors = [];
  const reportErrors = [];
  const sourceIds = new Set();
  const pointIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const p of points) {
    const res = validateDistributionPoint(p, sourceIds);
    if (!res.valid) pointErrors.push({ id: p?.id, errors: res.errors });
    if (p?.id) pointIds.add(p.id);
  }
  for (const r of reports) {
    const res = validateReviewReport(r, pointIds);
    if (!res.valid) reportErrors.push({ id: r?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && pointErrors.length === 0 && reportErrors.length === 0,
    sourceErrors,
    pointErrors,
    reportErrors,
  };
}
