/**
 * @file schema.js
 * @description Strict validators for dates, official URLs, SWM facility records,
 * and local non-submitting disclosure-request drafts (#6477).
 */

import { VERIFICATION_STATUSES } from './catalog.js';
import { safeHttpUrl } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates strict YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-31).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

/**
 * Validates non-negative finite number (allows null when explicitly missing).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isNullableNonNegativeNumber(value) {
  if (value === null || value === undefined) return true;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Validates a facility & legacy waste record shape and provenance fields.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFacilityRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  for (const field of ['id', 'state', 'district', 'facilityName', 'facilityType', 'dataKind']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (record.dataKind && !['official_reference', 'illustrative_demo'].includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}`);
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${record.verificationStatus}`);
  }

  if (record.lastVerifiedAt !== null && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }

  if (record.sourceUrl !== null && record.sourceUrl !== '' && !safeHttpUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid http/https URL or null.');
  }

  if (record.periodStart && !isValidIsoDate(record.periodStart)) {
    errors.push('periodStart must be a valid YYYY-MM-DD date.');
  }
  if (record.periodEnd && !isValidIsoDate(record.periodEnd)) {
    errors.push('periodEnd must be a valid YYYY-MM-DD date.');
  }
  if (record.periodStart && record.periodEnd && record.periodStart > record.periodEnd) {
    errors.push('periodStart cannot be after periodEnd.');
  }

  const cap = record.capacity || {};
  for (const key of [
    'designCapacityTpd',
    'wetWasteCapacityTpd',
    'dryWasteCapacityTpd',
    'wasteReceivedTpd',
    'processedTpd',
    'compostOutputTpd',
    'rdfOutputTpd',
    'recyclablesOutputTpd',
    'rejectsToLandfillTpd',
  ]) {
    if (key in cap && !isNullableNonNegativeNumber(cap[key])) {
      errors.push(`capacity.${key} must be a non-negative number or null.`);
    }
  }

  const leg = record.legacyWaste || {};
  for (const key of [
    'baselineQuantityMt',
    'remediatedQuantityMt',
    'totalAreaAcres',
    'reclaimedAreaAcres',
  ]) {
    if (key in leg && !isNullableNonNegativeNumber(leg[key])) {
      errors.push(`legacyWaste.${key} must be a non-negative number or null.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local disclosure-request note draft before saving or printing.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateRequestDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Draft data is invalid.' } };
  }
  if (!draft.state || typeof draft.state !== 'string' || !draft.state.trim()) {
    errors.state = 'Select a state to identify the matching SPCB and ULB path.';
  }
  if (!draft.district || typeof draft.district !== 'string' || !draft.district.trim()) {
    errors.district = 'Select a district.';
  }
  if (!draft.facilityLabel || typeof draft.facilityLabel !== 'string' || draft.facilityLabel.trim().length < 3) {
    errors.facilityLabel = 'Enter a short plant or dumpsite label (at least 3 characters).';
  }
  if (!draft.reportingPeriod || typeof draft.reportingPeriod !== 'string' || !draft.reportingPeriod.trim()) {
    errors.reportingPeriod = 'Specify the reporting period or choose "Period not published".';
  }
  if (!draft.summary || typeof draft.summary !== 'string' || draft.summary.trim().length < 10) {
    errors.summary = 'Describe the missing, stale, or inconsistent figure (at least 10 characters).';
  }
  if (draft.summary && draft.summary.length > 1200) {
    errors.summary = 'Keep notes concise (maximum 1200 characters).';
  }
  if (draft.officialReferenceUrl && !safeHttpUrl(draft.officialReferenceUrl)) {
    errors.officialReferenceUrl = 'Enter a valid http/https portal URL or leave blank.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
