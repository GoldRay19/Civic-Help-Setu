/**
 * Schema validators for official sources, emergency food/water distribution points,
 * and unverified closure/inaccessibility review-queue reports (#8040).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_SERVICE_TYPES = [
  'food_distribution',
  'community_kitchen',
  'drinking_water',
];

export const ALLOWED_POINT_STATUSES = [
  'verified',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_SOURCE_STATUSES = ['active', 'stale', 'unavailable'];

export const ALLOWED_REPORT_TYPES = [
  'closed',
  'inaccessible',
  'timing_changed',
  'stock_exhausted',
  'water_quality_concern',
  'eligibility_mismatch',
];

export const ALLOWED_REVIEW_STATES = [
  'pending_review',
  'needs_official_check',
  'archived_local',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?Z$/;

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD string.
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
 * Checks whether a value is a valid UTC ISO-8601 timestamp (YYYY-MM-DDTHH:MM(:SS)Z).
 */
export function isValidIsoDateTime(value) {
  if (typeof value !== 'string' || !ISO_DATETIME_RE.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed);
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
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Invalid lastVerifiedAt ISO date.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  if (source.sourceStatus && !ALLOWED_SOURCE_STATUSES.includes(source.sourceStatus)) {
    errors.push(`Invalid sourceStatus: ${source.sourceStatus}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one distribution point record, including timing-change history and source links.
 */
export function validateDistributionPoint(point, sourceIdSet = null) {
  const errors = [];
  if (!point || typeof point !== 'object') {
    return { valid: false, errors: ['Distribution point must be an object.'] };
  }
  if (!point.id) errors.push('Missing point id.');
  if (!point.name) errors.push('Missing point name.');
  if (!ALLOWED_SERVICE_TYPES.includes(point.serviceType)) {
    errors.push(`Invalid serviceType: ${point.serviceType}.`);
  }
  if (!point.stateId || !point.districtId || !point.jurisdiction) {
    errors.push('Point must include stateId, districtId, and jurisdiction.');
  }
  if (!point.provider || !point.provider.name) {
    errors.push('Point must include a verified provider object with name.');
  }
  if (!ALLOWED_POINT_STATUSES.includes(point.status)) {
    errors.push(`Invalid point status: ${point.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(point.dataKind)) {
    errors.push(`Invalid point dataKind: ${point.dataKind}.`);
  }
  if (point.lastConfirmedAt && !isValidIsoDateTime(point.lastConfirmedAt)) {
    errors.push(`Invalid lastConfirmedAt timestamp for ${point.id}.`);
  }
  if (point.status === 'verified' && !isValidIsoDateTime(point.lastConfirmedAt)) {
    errors.push(`Verified point ${point.id} must have a valid lastConfirmedAt timestamp.`);
  }
  if (point.status === 'superseded' && !point.supersededById) {
    errors.push(`Superseded point ${point.id} must link supersededById.`);
  }
  if (!point.serviceWindow || typeof point.serviceWindow !== 'object') {
    errors.push(`Point ${point.id} must include serviceWindow metadata.`);
  } else if (
    point.serviceWindow.effectiveFrom &&
    !isValidIsoDate(point.serviceWindow.effectiveFrom)
  ) {
    errors.push(`Invalid serviceWindow.effectiveFrom for ${point.id}.`);
  }
  if (Array.isArray(point.timingHistory)) {
    for (const entry of point.timingHistory) {
      if (!entry.changedAt || !isValidIsoDateTime(entry.changedAt)) {
        errors.push(`Invalid timingHistory.changedAt for ${point.id}.`);
      }
      if (!entry.previousWindow || !entry.updatedWindow) {
        errors.push(`timingHistory entry for ${point.id} must include previousWindow and updatedWindow.`);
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
 * Unverified reports must never carry a "verified" availability flag.
 */
export function validateReportRecord(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Report must be an object.'] };
  }
  if (!report.id) errors.push('Missing report id.');
  if (!report.pointId) errors.push('Missing pointId.');
  if (!ALLOWED_REPORT_TYPES.includes(report.reportType)) {
    errors.push(`Invalid reportType: ${report.reportType}.`);
  }
  if (!ALLOWED_REVIEW_STATES.includes(report.reviewState)) {
    errors.push(`Invalid reviewState: ${report.reviewState}.`);
  }
  if (report.confirmedAvailability === true) {
    errors.push('Review-queue reports cannot mark confirmedAvailability as true.');
  }
  if (report.observedAt && !isValidIsoDateTime(report.observedAt)) {
    errors.push(`Invalid observedAt timestamp for report ${report.id}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local report submission form with accessible plain-language errors.
 */
export function validateReportDraft(draft = {}) {
  const fieldErrors = {};
  const pointId = sanitizePlainText(draft.pointId || '', { max: 80, multiline: false });
  const reportType = sanitizePlainText(draft.reportType || '', { max: 60, multiline: false });
  const reporterRole = sanitizePlainText(draft.reporterRole || '', { max: 60, multiline: false });
  const observedWindow = sanitizePlainText(draft.observedWindow || '', { max: 120, multiline: false });
  const summary = sanitizePlainText(draft.summary || '', { max: 900, multiline: true });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });

  if (!pointId) {
    fieldErrors.pointId = 'Select the distribution point this report refers to.';
  }
  if (!ALLOWED_REPORT_TYPES.includes(reportType)) {
    fieldErrors.reportType = 'Choose what issue you observed (closed, inaccessible, timing changed, etc.).';
  }
  if (!reporterRole) {
    fieldErrors.reporterRole = 'Select your role (community member, volunteer, or local staff).';
  }
  if (reportType === 'timing_changed' && observedWindow.length < 5) {
    fieldErrors.observedWindow = 'Enter the observed hours (for example, 08:00–11:00) so reviewers can compare windows.';
  }
  if (summary.length < 12) {
    fieldErrors.summary = 'Describe what you observed in at least 12 characters.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice link, or leave blank.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the observation date.';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm this report contains no personal names, phone numbers, Aadhaar, ration IDs, or medical details.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete directory dataset for automated integrity checks.
 */
export function validateDirectoryDataset({ sources = [], points = [], seedReports = [] } = {}) {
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
  for (const r of seedReports) {
    const res = validateReportRecord(r);
    if (!res.valid) {
      reportErrors.push({ id: r?.id, errors: res.errors });
    } else if (!pointIds.has(r.pointId)) {
      reportErrors.push({ id: r.id, errors: [`Report ${r.id} references unknown pointId: ${r.pointId}.`] });
    }
  }

  return {
    valid: sourceErrors.length === 0 && pointErrors.length === 0 && reportErrors.length === 0,
    sourceErrors,
    pointErrors,
    reportErrors,
  };
}
