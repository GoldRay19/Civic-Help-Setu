/**
 * @file schema.js
 * @description Strict validation schemas for ISO dates, official HTTPS `.gov.in` / `.nic.in`
 * URLs, source catalog records, directory facility entries, local follow-up logs, and
 * unsent correction report drafts (#7326).
 */

import {
  COMPLAINT_CATEGORIES,
  CORRECTION_TYPES,
  FRESHNESS_STATES,
  OWNERSHIP_TYPES,
  SERVICE_MODES,
} from './catalog.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { hasDisallowedUploadKeys } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_HOST_RE = /\.(gov|nic)\.in$/i;

const VALID_FRESHNESS = new Set(FRESHNESS_STATES);
const VALID_OWNERSHIP = new Set(OWNERSHIP_TYPES.map((o) => o.id));
const VALID_SERVICES = new Set(SERVICE_MODES.map((s) => s.id));
const VALID_COMPLAINTS = new Set(COMPLAINT_CATEGORIES.map((c) => c.id));
const VALID_CORRECTIONS = new Set(CORRECTION_TYPES.map((c) => c.id));

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isOfficialGovUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    return OFFICIAL_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing source title.');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (!isOfficialGovUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in or .nic.in URL.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!VALID_FRESHNESS.has(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${FRESHNESS_STATES.join(', ')}.`);
  }
  if (!['official_reference', 'illustrative_demo'].includes(record.dataKind)) {
    errors.push('dataKind must be official_reference or illustrative_demo.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateFacilityRecord(facility) {
  const errors = [];
  if (!facility || typeof facility !== 'object') {
    return { valid: false, errors: ['Facility record must be an object.'] };
  }
  if (!facility.id || !facility.name) errors.push('Facility id and name are required.');
  if (!VALID_OWNERSHIP.has(facility.ownershipType)) errors.push('Invalid ownershipType.');
  if (!Array.isArray(facility.serviceModes) || facility.serviceModes.length === 0) {
    errors.push('At least one service mode is required.');
  } else if (facility.serviceModes.some((mode) => !VALID_SERVICES.has(mode))) {
    errors.push('Contains unknown service mode.');
  }
  if (facility.liveStatusAvailable !== false) {
    errors.push('liveStatusAvailable must be false without an approved live backend integration.');
  }
  if (!isValidIsoDate(facility.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!VALID_FRESHNESS.has(facility.freshnessState)) {
    errors.push('Invalid freshnessState.');
  }
  if (!Array.isArray(facility.sourceIds) || facility.sourceIds.length === 0) {
    errors.push('Every facility record must link at least one official sourceId.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateFollowUpEntry(entry) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { _form: 'Invalid entry object.' } };
  }
  if (hasDisallowedUploadKeys(entry)) {
    errors._uploads = 'File/photo uploads are not allowed in local follow-up logs.';
  }
  if (!isValidIsoDate(entry.date)) {
    errors.date = 'Use a valid ISO date (YYYY-MM-DD).';
  }
  if (!entry.facilityLabel || entry.facilityLabel.trim().length < 2) {
    errors.facilityLabel = 'Enter a short facility or zone label (at least 2 characters).';
  }
  if (!VALID_COMPLAINTS.has(entry.category)) {
    errors.category = 'Select a valid issue category.';
  }
  if (!entry.note || entry.note.trim().length < 10) {
    errors.note = 'Add a short note (at least 10 characters) describing what happened.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCorrectionReport(report) {
  const errors = {};
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: { _form: 'Invalid correction report object.' } };
  }
  if (hasDisallowedUploadKeys(report)) {
    errors._uploads = 'Do not attach files, photos, or certificates to a correction draft.';
  }
  if (!report.facilityLabel || report.facilityLabel.trim().length < 2) {
    errors.facilityLabel = 'Specify the facility or entry name to correct.';
  }
  if (!VALID_CORRECTIONS.has(report.correctionType)) {
    errors.correctionType = 'Choose a valid correction category.';
  }
  if (report.proofUrl && report.proofUrl.trim() !== '' && !isOfficialGovUrl(report.proofUrl)) {
    errors.proofUrl = 'If provided, proof URL must be HTTPS on a .gov.in or .nic.in domain.';
  }
  if (!report.details || report.details.trim().length < 15) {
    errors.details = 'Describe what is inaccurate or outdated (at least 15 characters).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
