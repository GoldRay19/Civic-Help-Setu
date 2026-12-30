/**
 * Strict validation helpers for sources, jurisdiction records, outage drafts,
 * and dataset integrity (#8048).
 */

import { safeOfficialUrl } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_SOURCE_STATUSES = new Set(['verified', 'stale', 'unavailable']);
const VALID_TIERS = new Set(['municipal', 'utility', 'district']);

/**
 * Strict YYYY-MM-DD calendar validation (rejects e.g. 2026-02-31).
 */
export function isValidIsoDate(value = '') {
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
 * Validates an official source entry.
 */
export function validateOfficialSource(source = {}) {
  const errors = [];
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!safeOfficialUrl(source.url)) errors.push('Invalid or unsafe source URL.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing source jurisdiction.');
  }
  if (!VALID_TIERS.has(source.authorityTier)) {
    errors.push('Invalid authorityTier.');
  }
  if (!isValidIsoDate(source.lastVerified)) {
    errors.push('Invalid lastVerified ISO date.');
  }
  if (!VALID_SOURCE_STATUSES.has(source.sourceStatus)) {
    errors.push('Invalid sourceStatus.');
  }
  if (source.hasVerifiedTimeline && !source.officialTimelineLabel) {
    errors.push('Verified timeline flag requires officialTimelineLabel.');
  }
  if (!source.hasVerifiedTimeline && source.officialTimelineLabel) {
    errors.push('Unverified timeline must not carry an officialTimelineLabel.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Returns missing fields for a jurisdiction record so incomplete mappings are
 * explicitly flagged instead of silently guessed.
 */
export function getMissingJurisdictionFields(record = {}) {
  const missing = [];
  if (!record.state || record.state.trim().toLowerCase() === 'not recorded') {
    missing.push('state');
  }
  if (!record.district || !String(record.district).trim()) missing.push('district');
  if (!record.localBody || !String(record.localBody).trim()) missing.push('localBody');
  if (!record.utilityZone || !String(record.utilityZone).trim()) missing.push('utilityZone');
  if (!record.districtAuthority || !String(record.districtAuthority).trim()) {
    missing.push('districtAuthority');
  }
  return missing;
}

/**
 * Validates a jurisdiction record structure.
 */
export function validateJurisdictionRecord(record = {}, sourceIds = new Set()) {
  const errors = [];
  if (!record.id) errors.push('Missing jurisdiction id.');
  if (!record.label) errors.push('Missing jurisdiction label.');
  if (!isValidIsoDate(record.lastVerified)) errors.push('Invalid lastVerified date.');
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push('Jurisdiction record must reference at least one sourceId.');
  } else {
    for (const sid of record.sourceIds) {
      if (!sourceIds.has(sid)) errors.push(`Unknown sourceId: ${sid}`);
    }
  }
  return {
    valid: errors.length === 0,
    errors,
    missingFields: getMissingJurisdictionFields(record),
  };
}

/**
 * Validates a local outage draft form submission and returns field-keyed
 * inline errors for accessible `aria-invalid` / `aria-describedby` feedback.
 */
export function validateOutageDraft(draft = {}, { referenceDate = '2026-12-30' } = {}) {
  const fieldErrors = {};
  if (!draft.categoryId) fieldErrors.categoryId = 'Choose an infrastructure category.';
  if (!draft.subCauseId) fieldErrors.subCauseId = 'Choose the outage cause to route properly.';
  if (!draft.jurisdictionId) fieldErrors.jurisdictionId = 'Select a jurisdiction profile.';

  const facility = String(draft.facilityLabel || '').trim();
  if (facility.length < 4) {
    fieldErrors.facilityLabel = 'Enter a brief generic location or landmark (at least 4 characters).';
  }

  if (!isValidIsoDate(draft.observedDate)) {
    fieldErrors.observedDate = 'Enter a valid observed date (YYYY-MM-DD).';
  } else if (isValidIsoDate(referenceDate) && draft.observedDate > referenceDate) {
    fieldErrors.observedDate = 'Observed date cannot be in the future.';
  }

  const hours = Number(draft.outageHours);
  if (Number.isNaN(hours) || hours < 1 || hours > 8760) {
    fieldErrors.outageHours = 'Enter prolonged outage hours between 1 and 8760.';
  }

  const summary = String(draft.summary || '').trim();
  if (summary.length < 10) {
    fieldErrors.summary = 'Describe the outage impact briefly (at least 10 characters, no personal details).';
  }

  if (draft.evidenceUrl && !safeOfficialUrl(draft.evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Use a valid https:// or http:// link, or leave blank.';
  }

  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that personal names, phone numbers, IDs, and private addresses are excluded.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates full catalog integrity across sources, categories, and jurisdictions.
 */
export function validateDatasetIntegrity({ sources = [], categories = [], jurisdictions = [] } = {}) {
  const issues = [];
  const sourceIds = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) issues.push(`source:${s.id || 'unknown'}: ${res.errors.join(' ')}`);
    if (s.id && sourceIds.has(s.id)) issues.push(`duplicate source id: ${s.id}`);
    if (s.id) sourceIds.add(s.id);
  }

  const categoryIds = new Set();
  for (const c of categories) {
    if (!c.id || !c.label) issues.push(`category missing id/label`);
    if (c.id && categoryIds.has(c.id)) issues.push(`duplicate category id: ${c.id}`);
    if (c.id) categoryIds.add(c.id);
    if (!Array.isArray(c.subCauses) || c.subCauses.length === 0) {
      issues.push(`category:${c.id}: must define at least one subCause.`);
    }
    for (const sid of c.sourceIds || []) {
      if (!sourceIds.has(sid)) issues.push(`category:${c.id}: unknown sourceId ${sid}`);
    }
  }

  const jurisdictionIds = new Set();
  for (const j of jurisdictions) {
    const res = validateJurisdictionRecord(j, sourceIds);
    if (!res.valid) issues.push(`jurisdiction:${j.id || 'unknown'}: ${res.errors.join(' ')}`);
    if (j.id && jurisdictionIds.has(j.id)) issues.push(`duplicate jurisdiction id: ${j.id}`);
    if (j.id) jurisdictionIds.add(j.id);
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
