/**
 * @file schemas.js
 * @description Strict schema validation for official sources, facility service standards,
 * approved fee disclosure items, service hour schedules, and structured reporting checklists
 * for issue #6438.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { findDisallowedUploadKeys } from './privacy.js';

export const SCHEMA_VERSION = '2026.1';

export const FRESHNESS_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_sample',
]);

export const FEE_DISCLOSURE_STATUSES = Object.freeze([
  'published_verified',
  'portal_linked_confirm_locally',
  'not_published',
  'conflicting_notices',
  'source_unavailable',
]);

export const FEE_CATEGORIES = Object.freeze([
  'statutory_approved',
  'fuel_or_material',
  'optional_service',
  'waiver_or_exemption',
  'deposit_refundable',
]);

export const ACCESSIBILITY_STATUSES = Object.freeze([
  'available',
  'not_available',
  'not_disclosed',
]);

export const REPORT_TYPES = Object.freeze([
  'missing_facility',
  'unofficial_charge',
  'maintenance_failure',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFICIAL_GOV_SUFFIXES = ['.gov.in', '.nic.in'];
const OFFICIAL_GOV_EXACT = ['gov.in', 'nic.in'];

/**
 * Validates that a string is a real Gregorian calendar date in YYYY-MM-DD format.
 * Rejects impossible dates such as 2026-02-30 or 2025-02-29.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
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
 * Validates that a URL is HTTPS and belongs to an official Indian government domain
 * (`.gov.in` or `.nic.in`), rejecting lookalike domains such as `evil-gov.in` or
 * `gov.in.attacker.example`.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isOfficialGovUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (OFFICIAL_GOV_EXACT.includes(host)) return true;
    return OFFICIAL_GOV_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

/**
 * Validates an official source catalog record.
 * @param {unknown} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const disallowed = findDisallowedUploadKeys(source);
  if (disallowed.length > 0) {
    errors.push(`Disallowed upload keys present: ${disallowed.join(', ')}.`);
  }
  if (!sanitizePlainText(source.id, { max: 80, multiline: false })) {
    errors.push('Source id is required.');
  }
  if (!sanitizePlainText(source.title, { max: 200, multiline: false })) {
    errors.push('Source title is required.');
  }
  if (!sanitizePlainText(source.agency, { max: 180, multiline: false })) {
    errors.push('Source agency is required.');
  }
  if (!sanitizePlainText(source.jurisdiction, { max: 180, multiline: false })) {
    errors.push('Source jurisdiction is required.');
  }
  if (!isOfficialGovUrl(source.sourceUrl)) {
    errors.push('Source URL must be a valid HTTPS .gov.in or .nic.in URL.');
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('Source lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.effectiveFrom !== undefined && source.effectiveFrom !== null && source.effectiveFrom !== '') {
    if (!isValidIsoDate(source.effectiveFrom)) {
      errors.push('Source effectiveFrom must be a valid YYYY-MM-DD date.');
    } else if (isValidIsoDate(source.lastVerifiedDate) && source.lastVerifiedDate < source.effectiveFrom) {
      errors.push('Source lastVerifiedDate cannot precede effectiveFrom.');
    }
  }
  if (!FRESHNESS_STATUSES.includes(source.freshnessStatus)) {
    errors.push(`Source freshnessStatus must be one of: ${FRESHNESS_STATUSES.join(', ')}.`);
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Source dataKind must be one of: ${DATA_KINDS.join(', ')}.`);
  }
  if (source.freshnessStatus === 'unavailable' && !sanitizePlainText(source.unavailableReason, { max: 300 })) {
    errors.push('Unavailable sources must include an unavailableReason.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a fee disclosure line item. Never accepts negative amounts.
 * @param {unknown} item
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFeeItem(item) {
  const errors = [];
  if (!item || typeof item !== 'object') {
    return { valid: false, errors: ['Fee item must be an object.'] };
  }
  if (!sanitizePlainText(item.label, { max: 160, multiline: false })) {
    errors.push('Fee item label is required.');
  }
  if (!FEE_CATEGORIES.includes(item.category)) {
    errors.push(`Fee category must be one of: ${FEE_CATEGORIES.join(', ')}.`);
  }
  if (item.amountInr !== null && item.amountInr !== undefined) {
    if (typeof item.amountInr !== 'number' || !Number.isFinite(item.amountInr) || item.amountInr < 0) {
      errors.push('Fee amountInr must be a non-negative number or null when unpublished.');
    }
  }
  if (!sanitizePlainText(item.unit, { max: 80, multiline: false })) {
    errors.push('Fee unit is required (e.g., per cremation, per burial, per kg).');
  }
  if (item.effectiveFrom && !isValidIsoDate(item.effectiveFrom)) {
    errors.push('Fee effectiveFrom must be a valid YYYY-MM-DD date.');
  }
  if (typeof item.receiptMandatory !== 'boolean') {
    errors.push('Fee receiptMandatory must be a boolean.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a facility directory entry, enforcing no live-slot claims and source linkage.
 * @param {unknown} facility
 * @param {Set<string>} [knownSourceIds]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateFacilityRecord(facility, knownSourceIds = null) {
  const errors = [];
  if (!facility || typeof facility !== 'object') {
    return { valid: false, errors: ['Facility record must be an object.'] };
  }
  const disallowed = findDisallowedUploadKeys(facility);
  if (disallowed.length > 0) {
    errors.push(`Disallowed upload keys present: ${disallowed.join(', ')}.`);
  }
  const requiredStrings = [
    ['id', 'Facility id'],
    ['name', 'Facility name'],
    ['state', 'Facility state'],
    ['district', 'Facility district'],
    ['localBodyName', 'Facility localBodyName'],
    ['authorityTypeId', 'Facility authorityTypeId'],
    ['departmentId', 'Facility departmentId'],
    ['sourceId', 'Facility sourceId'],
    ['grievanceSourceId', 'Facility grievanceSourceId'],
    ['ruleVersion', 'Facility ruleVersion'],
  ];
  for (const [key, label] of requiredStrings) {
    if (!sanitizePlainText(facility[key], { max: 200, multiline: false })) {
      errors.push(`${label} is required.`);
    }
  }
  if (knownSourceIds && !knownSourceIds.has(facility.sourceId)) {
    errors.push(`Facility sourceId "${facility.sourceId}" is missing from source catalog.`);
  }
  if (knownSourceIds && !knownSourceIds.has(facility.grievanceSourceId)) {
    errors.push(`Facility grievanceSourceId "${facility.grievanceSourceId}" is missing from source catalog.`);
  }
  if (!DATA_KINDS.includes(facility.dataKind)) {
    errors.push(`Facility dataKind must be one of: ${DATA_KINDS.join(', ')}.`);
  }
  if (facility.dataKind === 'illustrative_sample' && facility.isSyntheticExample !== true) {
    errors.push('Illustrative sample entries must explicitly set isSyntheticExample: true.');
  }
  if (facility.liveStatusAvailable !== false) {
    errors.push('liveStatusAvailable must remain false until an official live feed is connected.');
  }
  if (facility.submitsExternally !== false) {
    errors.push('submitsExternally must remain false when no official submission API is connected.');
  }
  if (!Array.isArray(facility.serviceTypes) || facility.serviceTypes.length === 0) {
    errors.push('Facility must list at least one service type.');
  }
  if (!isValidIsoDate(facility.lastVerifiedDate)) {
    errors.push('Facility lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (!FEE_DISCLOSURE_STATUSES.includes(facility.feeDisclosureStatus)) {
    errors.push(`Facility feeDisclosureStatus must be one of: ${FEE_DISCLOSURE_STATUSES.join(', ')}.`);
  }
  if (Array.isArray(facility.feeItems)) {
    facility.feeItems.forEach((item, index) => {
      const feeResult = validateFeeItem(item);
      feeResult.errors.forEach((err) => errors.push(`feeItems[${index}]: ${err}`));
    });
  }
  if (facility.accessibility && typeof facility.accessibility === 'object') {
    for (const [feature, status] of Object.entries(facility.accessibility)) {
      if (!ACCESSIBILITY_STATUSES.includes(status)) {
        errors.push(`accessibility.${feature} must be one of: ${ACCESSIBILITY_STATUSES.join(', ')}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates user input for the structured reporting checklist draft builder.
 * Does NOT submit to any external service — prepares a privacy-scrubbed local checklist/draft.
 *
 * @param {object} input
 * @param {string} [referenceDate]
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateReportChecklistInput(input, referenceDate = '2026-12-29') {
  const fieldErrors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, fieldErrors: { form: 'Checklist form input is required.' } };
  }

  if (!REPORT_TYPES.includes(input.reportType)) {
    fieldErrors.reportType = 'Choose missing facility, unofficial charge, or maintenance failure.';
  }

  const state = sanitizePlainText(input.state, { max: 120, multiline: false });
  if (!state) {
    fieldErrors.state = 'Select or enter the State / Union Territory.';
  }

  const district = sanitizePlainText(input.district, { max: 120, multiline: false });
  if (!district) {
    fieldErrors.district = 'Enter the district or municipal zone so the right office is identified.';
  }

  const authorityTypeId = sanitizePlainText(input.authorityTypeId, { max: 80, multiline: false });
  if (!authorityTypeId) {
    fieldErrors.authorityTypeId = 'Select the responsible local body or ownership type.';
  }

  const facilityName = sanitizePlainText(input.facilityName, { max: 180, multiline: false });
  if (!facilityName || facilityName.length < 3) {
    fieldErrors.facilityName = 'Enter the facility name or nearest public landmark (at least 3 characters).';
  }

  const summary = sanitizePlainText(input.issueSummary, { max: 1200 });
  if (!summary || summary.length < 15) {
    fieldErrors.issueSummary = 'Describe the issue objectively in at least 15 characters without personal names.';
  }

  const incidentDate = sanitizePlainText(input.incidentDate, { max: 20, multiline: false });
  if (!incidentDate) {
    fieldErrors.incidentDate = 'Enter the date you observed the issue or visited the facility.';
  } else if (!isValidIsoDate(incidentDate)) {
    fieldErrors.incidentDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  } else if (isValidIsoDate(referenceDate) && incidentDate > referenceDate) {
    fieldErrors.incidentDate = `Observation date cannot be later than ${referenceDate}.`;
  }

  if (input.reportType === 'unofficial_charge') {
    const demanded = input.amountDemandedInr;
    const published = input.amountPublishedInr;
    if (demanded !== '' && demanded !== null && demanded !== undefined) {
      const numDemanded = Number(demanded);
      if (!Number.isFinite(numDemanded) || numDemanded < 0 || numDemanded > 1000000) {
        fieldErrors.amountDemandedInr = 'Enter a valid non-negative rupee amount (0 to 10,00,000).';
      }
    } else {
      fieldErrors.amountDemandedInr = 'Enter the amount requested (or 0 if an exempted service was refused).';
    }
    if (published !== '' && published !== null && published !== undefined) {
      const numPublished = Number(published);
      if (!Number.isFinite(numPublished) || numPublished < 0 || numPublished > 1000000) {
        fieldErrors.amountPublishedInr = 'Enter a valid non-negative published fee (0 to 10,00,000), or leave blank if unknown.';
      }
    }
  }

  if (input.reportType === 'missing_facility') {
    const areaNote = sanitizePlainText(input.areaOrWardNote, { max: 180, multiline: false });
    if (!areaNote) {
      fieldErrors.areaOrWardNote = 'Provide the ward, panchayat, sector, or cantonment area for the unlisted facility.';
    }
  }

  if (input.reportType === 'maintenance_failure') {
    if (!Array.isArray(input.maintenanceIssues) || input.maintenanceIssues.length === 0) {
      fieldErrors.maintenanceIssues = 'Select at least one maintenance or accessibility failure observed.';
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
