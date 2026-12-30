/**
 * Schema and form validators for the Emergency Shelter Accessibility Barrier
 * Audit and Escalation Workflow (#8052).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  BARRIER_CATEGORIES,
  CLAIM_TYPES,
  FOLLOWUP_STATUS_META,
  LOCATION_PRECISION_OPTIONS,
  SEVERITY_LEVELS,
} from './catalog.js';

export const ALLOWED_BARRIER_IDS = BARRIER_CATEGORIES.map((c) => c.id);
export const ALLOWED_CLAIM_IDS = CLAIM_TYPES.map((c) => c.id);
export const ALLOWED_SEVERITY_IDS = SEVERITY_LEVELS.map((s) => s.id);
export const ALLOWED_PRECISION_IDS = LOCATION_PRECISION_OPTIONS.map((p) => p.id);
export const ALLOWED_FOLLOWUP_STATUSES = Object.keys(FOLLOWUP_STATUS_META);
export const ALLOWED_SOURCE_KINDS = ['unverified_report', 'official_authority_inspection'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a string is a real calendar YYYY-MM-DD date.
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
 * Validates one official or feed source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id) errors.push('Missing source id.');
  if (!source.title) errors.push('Missing source title.');
  if (!safeHttpUrl(source.url)) errors.push(`Invalid URL for source ${source.id || 'unknown'}.`);
  if (!source.jurisdiction) errors.push('Missing jurisdiction.');
  if (!source.ownerRole) errors.push('Missing ownerRole.');
  if (!isValidIsoDate(source.lastVerifiedAt)) errors.push('Invalid lastVerifiedAt ISO date.');
  if (!['active', 'stale', 'unavailable'].includes(source.status)) {
    errors.push(`Invalid source status: ${source.status}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a shelter record and its linked official source IDs.
 */
export function validateShelterRecord(shelter, sourceIdSet = null) {
  const errors = [];
  if (!shelter || typeof shelter !== 'object') {
    return { valid: false, errors: ['Shelter must be an object.'] };
  }
  if (!shelter.id) errors.push('Missing shelter id.');
  if (!shelter.name) errors.push('Missing shelter name.');
  if (!shelter.stateId || !shelter.districtId) errors.push('Missing stateId or districtId.');
  if (!shelter.approximateZone) errors.push('Missing approximateZone.');
  if (!isValidIsoDate(shelter.lastVerifiedAt)) errors.push('Invalid lastVerifiedAt date.');
  if (!Array.isArray(shelter.sourceIds) || shelter.sourceIds.length === 0) {
    errors.push(`Shelter ${shelter.id} must link at least one source.`);
  } else if (sourceIdSet) {
    for (const sid of shelter.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Shelter ${shelter.id} links unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an audit report record.
 */
export function validateAuditReport(report, shelterIdSet = null) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Report must be an object.'] };
  }
  if (!report.id) errors.push('Missing report id.');
  if (!report.shelterId) errors.push('Missing shelterId.');
  if (shelterIdSet && report.shelterId && !shelterIdSet.has(report.shelterId)) {
    errors.push(`Report ${report.id} links unknown shelterId: ${report.shelterId}.`);
  }
  if (!ALLOWED_BARRIER_IDS.includes(report.barrierCategory)) {
    errors.push(`Invalid barrierCategory: ${report.barrierCategory}.`);
  }
  if (!ALLOWED_CLAIM_IDS.includes(report.claimType)) {
    errors.push(`Invalid claimType: ${report.claimType}.`);
  }
  if (!ALLOWED_SEVERITY_IDS.includes(report.severity)) {
    errors.push(`Invalid severity: ${report.severity}.`);
  }
  if (!ALLOWED_SOURCE_KINDS.includes(report.sourceKind)) {
    errors.push(`Invalid sourceKind: ${report.sourceKind}.`);
  }
  if (!ALLOWED_PRECISION_IDS.includes(report.locationPrecision)) {
    errors.push(`Invalid locationPrecision: ${report.locationPrecision}.`);
  }
  if (!isValidIsoDate(report.observedDate)) {
    errors.push(`Invalid observedDate: ${report.observedDate}.`);
  }
  if (!report.summary || typeof report.summary !== 'string') {
    errors.push('Missing report summary.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the user-facing barrier documentation & escalation form.
 */
export function validateAuditDraft(draft = {}) {
  const fieldErrors = {};
  const shelterId = sanitizePlainText(draft.shelterId || '', { max: 80, multiline: false });
  const barrierCategory = sanitizePlainText(draft.barrierCategory || '', { max: 60, multiline: false });
  const claimType = sanitizePlainText(draft.claimType || '', { max: 60, multiline: false });
  const severity = sanitizePlainText(draft.severity || '', { max: 40, multiline: false });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });
  const locationPrecision = sanitizePlainText(draft.locationPrecision || '', { max: 40, multiline: false });
  const approximateArea = sanitizePlainText(draft.approximateArea || '', { max: 160, multiline: false });
  const summary = sanitizePlainText(draft.summary || '', { max: 1200, multiline: true });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });

  if (!shelterId) {
    fieldErrors.shelterId = 'Select the designated shelter for this observation.';
  }
  if (!ALLOWED_BARRIER_IDS.includes(barrierCategory)) {
    fieldErrors.barrierCategory = 'Choose a barrier category (entrance, communication, sanitation, etc.).';
  }
  if (!ALLOWED_CLAIM_IDS.includes(claimType)) {
    fieldErrors.claimType = 'Select what you observed about the barrier.';
  }
  if (!ALLOWED_SEVERITY_IDS.includes(severity)) {
    fieldErrors.severity = 'Select the impact level (or choose Unknown).';
  }
  if (!isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Enter a valid observation date in YYYY-MM-DD format.';
  }
  if (!ALLOWED_PRECISION_IDS.includes(locationPrecision)) {
    fieldErrors.locationPrecision = 'Select an approximate location level.';
  }
  if (approximateArea.length < 5) {
    fieldErrors.approximateArea = 'Describe an approximate public area (at least 5 characters, no home address).';
  }
  if (summary.length < 15) {
    fieldErrors.summary = 'Describe the barrier or observation in at least 15 plain-language characters.';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice URL, or leave blank.';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that this note excludes faces, minors, personal IDs, medical details, exact GPS, and home addresses.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates a follow-up tracker update entry.
 */
export function validateFollowUpUpdate(update = {}) {
  const fieldErrors = {};
  const status = sanitizePlainText(update.status || '', { max: 60, multiline: false });
  const note = sanitizePlainText(update.note || '', { max: 600, multiline: true });
  const updateDate = sanitizePlainText(update.updateDate || '', { max: 20, multiline: false });

  if (!ALLOWED_FOLLOWUP_STATUSES.includes(status)) {
    fieldErrors.status = 'Choose a valid follow-up status.';
  }
  if (!isValidIsoDate(updateDate)) {
    fieldErrors.updateDate = 'Use YYYY-MM-DD format for the follow-up date.';
  }
  if (note.length < 8) {
    fieldErrors.note = 'Add a short redacted follow-up note (at least 8 characters).';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete audit catalog dataset.
 */
export function validateAuditDataset({ sources = [], shelters = [], reports = [] } = {}) {
  const sourceErrors = [];
  const shelterErrors = [];
  const reportErrors = [];
  const sourceIds = new Set();
  const shelterIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const sh of shelters) {
    const res = validateShelterRecord(sh, sourceIds);
    if (!res.valid) shelterErrors.push({ id: sh?.id, errors: res.errors });
    if (sh?.id) shelterIds.add(sh.id);
  }
  for (const rep of reports) {
    const res = validateAuditReport(rep, shelterIds);
    if (!res.valid) reportErrors.push({ id: rep?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && shelterErrors.length === 0 && reportErrors.length === 0,
    sourceErrors,
    shelterErrors,
    reportErrors,
  };
}
