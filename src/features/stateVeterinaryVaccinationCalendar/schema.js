/**
 * @file schema.js
 * @description Strict boundary validation for facilities, vaccination calendar records,
 * emergency channels, inaccurate/inaccessible service reports, and masked acknowledgement
 * tracker entries (#6450).
 */

import {
  ACCESSIBILITY_BARRIER_OPTIONS,
  DRIVE_STATUS_OPTIONS,
  REPORT_ISSUE_CATEGORIES,
  SEASON_OPTIONS,
  SERVICE_OPTIONS,
  SOURCE_LAYERS,
  SPECIES_OPTIONS,
} from './catalog.js';
import { validateOfficialSourceUrl } from './privacy.js';

const SPECIES_IDS = new Set(SPECIES_OPTIONS.map((item) => item.id));
const SERVICE_IDS = new Set(SERVICE_OPTIONS.map((item) => item.id));
const LAYER_IDS = new Set(SOURCE_LAYERS.map((item) => item.id));
const SEASON_IDS = new Set(SEASON_OPTIONS.map((item) => item.id));
const DRIVE_STATUS_IDS = new Set(DRIVE_STATUS_OPTIONS.map((item) => item.id));
const REPORT_ISSUE_IDS = new Set(REPORT_ISSUE_CATEGORIES.map((item) => item.id));
const ACCESSIBILITY_IDS = new Set(ACCESSIBILITY_BARRIER_OPTIONS.map((item) => item.id));

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates a strict calendar date in YYYY-MM-DD format (rejecting rollover dates like 2026-02-30).
 * @param {string} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Validates a single facility record for required metadata, official HTTPS URL,
 * valid species/service enums, calendar dates, and positive review cadence.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFacilityRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Facility record must be an object.'] };
  }

  for (const field of ['id', 'name', 'state', 'district', 'jurisdiction', 'department', 'sourceName']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }

  const urlCheck = validateOfficialSourceUrl(record.sourceUrl);
  if (!urlCheck.valid || !urlCheck.isOfficialDomain) {
    errors.push(`Invalid or non-official sourceUrl: ${urlCheck.reason || urlCheck.hostname}`);
  }

  if (!isValidIsoDate(record.publishedDate)) {
    errors.push('publishedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    isValidIsoDate(record.publishedDate) &&
    isValidIsoDate(record.lastVerifiedDate) &&
    record.lastVerifiedDate < record.publishedDate
  ) {
    errors.push('lastVerifiedDate cannot precede publishedDate.');
  }

  if (!Number.isFinite(record.reviewCadenceDays) || record.reviewCadenceDays <= 0) {
    errors.push('reviewCadenceDays must be a positive number.');
  }

  if (!LAYER_IDS.has(record.layer)) {
    errors.push(`Unknown source layer: ${String(record.layer)}`);
  }

  if (!Array.isArray(record.speciesSupported) || record.speciesSupported.length === 0) {
    errors.push('speciesSupported must be a non-empty array.');
  } else {
    for (const species of record.speciesSupported) {
      if (!SPECIES_IDS.has(species)) {
        errors.push(`Unknown species ID: ${String(species)}`);
      }
    }
  }

  if (!Array.isArray(record.services) || record.services.length === 0) {
    errors.push('services must be a non-empty array.');
  } else {
    for (const service of record.services) {
      if (!SERVICE_IDS.has(service)) {
        errors.push(`Unknown service ID: ${String(service)}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a vaccination calendar record.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateVaccinationRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Vaccination record must be an object.'] };
  }

  for (const field of [
    'id',
    'diseaseName',
    'programme',
    'state',
    'district',
    'jurisdiction',
    'department',
    'sourceName',
  ]) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }

  const urlCheck = validateOfficialSourceUrl(record.sourceUrl);
  if (!urlCheck.valid || !urlCheck.isOfficialDomain) {
    errors.push(`Invalid or non-official sourceUrl: ${urlCheck.reason || urlCheck.hostname}`);
  }

  if (!SEASON_IDS.has(record.seasonWindow)) {
    errors.push(`Unknown seasonWindow: ${String(record.seasonWindow)}`);
  }
  if (!DRIVE_STATUS_IDS.has(record.driveStatus)) {
    errors.push(`Unknown driveStatus: ${String(record.driveStatus)}`);
  }
  if (!LAYER_IDS.has(record.layer)) {
    errors.push(`Unknown layer: ${String(record.layer)}`);
  }

  if (!Array.isArray(record.speciesSupported) || record.speciesSupported.length === 0) {
    errors.push('speciesSupported must be a non-empty array.');
  } else {
    for (const species of record.speciesSupported) {
      if (!SPECIES_IDS.has(species)) {
        errors.push(`Unknown species ID: ${String(species)}`);
      }
    }
  }

  if (!isValidIsoDate(record.publishedDate) || !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('publishedDate and lastVerifiedDate must be valid YYYY-MM-DD dates.');
  } else if (record.lastVerifiedDate < record.publishedDate) {
    errors.push('lastVerifiedDate cannot precede publishedDate.');
  }

  if (!Number.isFinite(record.reviewCadenceDays) || record.reviewCadenceDays <= 0) {
    errors.push('reviewCadenceDays must be a positive number.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates an emergency contact / advisory channel record.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateEmergencyChannel(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Emergency channel must be an object.'] };
  }
  for (const field of ['id', 'title', 'channelType', 'jurisdiction', 'department', 'sourceName']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }
  const urlCheck = validateOfficialSourceUrl(record.sourceUrl);
  if (!urlCheck.valid || !urlCheck.isOfficialDomain) {
    errors.push(`Invalid or non-official sourceUrl: ${urlCheck.reason || urlCheck.hostname}`);
  }
  if (!LAYER_IDS.has(record.layer)) {
    errors.push(`Unknown layer: ${String(record.layer)}`);
  }
  if (!isValidIsoDate(record.publishedDate) || !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('publishedDate and lastVerifiedDate must be valid YYYY-MM-DD dates.');
  }
  if (!Number.isFinite(record.reviewCadenceDays) || record.reviewCadenceDays <= 0) {
    errors.push('reviewCadenceDays must be a positive number.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates user input for reporting inaccurate or inaccessible service information.
 * @param {object} input
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateIssueReportInput(input) {
  const fieldErrors = {};
  const targetId = String(input?.targetId ?? '').trim();
  const issueCategory = String(input?.issueCategory ?? '').trim();
  const accessibilityBarrier = String(input?.accessibilityBarrier ?? 'none').trim();
  const summary = String(input?.summary ?? '').trim();
  const observedDate = String(input?.observedDate ?? '').trim();

  if (!targetId) {
    fieldErrors.targetId = 'Select the facility, calendar entry, or emergency listing.';
  }
  if (!REPORT_ISSUE_IDS.has(issueCategory)) {
    fieldErrors.issueCategory = 'Choose a valid issue category.';
  }
  if (!ACCESSIBILITY_IDS.has(accessibilityBarrier)) {
    fieldErrors.accessibilityBarrier = 'Choose a valid accessibility barrier option.';
  }
  if (summary.length < 15) {
    fieldErrors.summary = 'Describe the discrepancy or access barrier in at least 15 characters.';
  } else if (summary.length > 600) {
    fieldErrors.summary = 'Keep the description under 600 characters.';
  }
  if (!isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Enter a valid observation date (YYYY-MM-DD).';
  }

  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/**
 * Validates user input for a local masked reference / acknowledgement tracker item.
 * @param {object} input
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateReferenceTrackerInput(input) {
  const fieldErrors = {};
  const referenceCode = String(input?.referenceCode ?? '').trim();
  const officeName = String(input?.officeName ?? '').trim();
  const recordedDate = String(input?.recordedDate ?? '').trim();

  if (referenceCode.length < 3) {
    fieldErrors.referenceCode = 'Enter a short reference code (at least 3 characters).';
  }
  if (officeName.length < 3) {
    fieldErrors.officeName = 'Enter the government office or facility name.';
  }
  if (!isValidIsoDate(recordedDate)) {
    fieldErrors.recordedDate = 'Enter a valid date (YYYY-MM-DD).';
  }

  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}
