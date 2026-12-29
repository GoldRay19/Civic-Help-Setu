/**
 * @file schemas.js
 * @description Strict schema validation, official HTTPS .gov.in/.nic.in host
 * allowlist checks, Gregorian ISO date validation, disallowed upload-key guards,
 * and forward migration for the District Legal Aid Transparency Portal (#6437).
 */

import { SCHEMA_VERSION } from './catalog.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'photo',
  'image',
  'attachment',
  'attachments',
  'document',
  'pdf',
  'dataUrl',
  'blob',
  'aadhaarFile',
  'incomeCertificateFile',
  'casteCertificateFile',
  'disabilityCertificateFile',
  'firCopy',
  'courtOrderFile',
  'custodyMemoFile',
]);

// eslint-disable-next-line no-control-regex -- rejecting control characters is required for URL safety
const HAS_CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Validates that a string is a real Gregorian calendar YYYY-MM-DD date
 * (rejects impossible dates such as 2026-02-30 or 2026-13-01).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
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
 * Converts a validated ISO date to UTC epoch ms, or null if invalid.
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Strict official government URL allowlist:
 * - Must be HTTPS only
 * - No embedded credentials (user:pass@)
 * - No control characters or whitespace tricks
 * - Hostname must strictly be `gov.in`, `nic.in`, `*.gov.in`, or `*.nic.in`
 *   (blocks spoofed hosts such as `nalsa.gov.in.evil.example`).
 */
export function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048 || HAS_CONTROL_CHARS.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (!parsed.hostname) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'gov.in' ||
      host.endsWith('.gov.in') ||
      host === 'nic.in' ||
      host.endsWith('.nic.in')
    );
  } catch {
    return false;
  }
}

/**
 * Detects disallowed file/upload keys recursively up to depth 4.
 */
export function findDisallowedUploadKeys(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 4) return [];
  const lowerDisallowed = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((item) => {
      found.push(...findDisallowedUploadKeys(item, depth + 1));
    });
    return [...new Set(found)];
  }
  for (const [key, nested] of Object.entries(value)) {
    if (lowerDisallowed.has(key.toLowerCase())) {
      found.push(key);
    } else if (nested && typeof nested === 'object') {
      found.push(...findDisallowedUploadKeys(nested, depth + 1));
    }
  }
  return [...new Set(found)];
}

/**
 * Validates a single official source record.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing authority name.');
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!isOfficialGovUrl(source.url)) {
    errors.push(`Invalid or non-official URL: ${String(source.url || '')}`);
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid ISO lastVerifiedDate: ${String(source.lastVerifiedDate || '')}`);
  }
  if (source.availabilityStatus === 'unavailable' && !String(source.unavailableReason || '').trim()) {
    errors.push('Unavailable source must provide an unavailableReason.');
  }
  const uploadKeys = findDisallowedUploadKeys(source);
  if (uploadKeys.length > 0) {
    errors.push(`Disallowed upload keys present: ${uploadKeys.join(', ')}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a synthetic transparency sample record.
 */
export function validateTransparencySample(sample) {
  const errors = [];
  if (!sample || typeof sample !== 'object') {
    return { valid: false, errors: ['Sample record must be an object.'] };
  }
  if (!sample.id || !sample.state || !sample.district) {
    errors.push('Missing required id, state, or district.');
  }
  if (sample.submitsExternally !== false) {
    errors.push('Sample record must enforce submitsExternally: false.');
  }
  if (sample.liveStatusAvailable !== false) {
    errors.push('Sample record must enforce liveStatusAvailable: false.');
  }
  if (!isValidIsoDate(sample.lastVerifiedDate)) {
    errors.push(`Invalid ISO lastVerifiedDate: ${String(sample.lastVerifiedDate || '')}`);
  }
  const uploadKeys = findDisallowedUploadKeys(sample);
  if (uploadKeys.length > 0) {
    errors.push(`Disallowed upload keys present: ${uploadKeys.join(', ')}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the user-entered delay / inaccessible-service report checklist draft.
 */
export function validateIssueReportInput(input = {}, options = {}) {
  const errors = {};
  const validIssueIds = options.validIssueIds || null;
  const maxDate = options.referenceDate || null;

  if (!input.issueType || (validIssueIds && !validIssueIds.has(input.issueType))) {
    errors.issueType = 'Select a valid issue category.';
  }
  if (!String(input.stateOrUt || '').trim()) {
    errors.stateOrUt = 'Enter the State or Union Territory.';
  }
  if (!String(input.authorityLevel || '').trim()) {
    errors.authorityLevel = 'Select the authority tier involved.';
  }
  const desc = String(input.summary || '').trim();
  if (desc.length < 15) {
    errors.summary = 'Provide at least 15 characters describing the barrier or delay neutrally.';
  } else if (desc.length > 1000) {
    errors.summary = 'Keep the summary within 1000 characters.';
  }
  if (input.observedDate) {
    if (!isValidIsoDate(input.observedDate)) {
      errors.observedDate = 'Enter a valid YYYY-MM-DD calendar date.';
    } else if (maxDate && isValidIsoDate(maxDate) && parseIsoDateUtc(input.observedDate) > parseIsoDateUtc(maxDate)) {
      errors.observedDate = 'Observed date cannot be after the reference date.';
    }
  }
  if (input.localRef && String(input.localRef).trim().length > 40) {
    errors.localRef = 'Keep your masked local reference marker under 40 characters.';
  }
  const uploadKeys = findDisallowedUploadKeys(input);
  if (uploadKeys.length > 0) {
    errors.attachments = 'File and document uploads are disabled for privacy safety.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Forward-migrates legacy saved local state (`0.9.0` -> `2026.1`) without
 * inventing missing official URLs, verification dates, or external submissions.
 */
export function migratePersistedState(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const version = String(raw.schemaVersion || '0.9.0');
  if (version === SCHEMA_VERSION) {
    return {
      schemaVersion: SCHEMA_VERSION,
      consentGranted: raw.consentGranted === true,
      selectedJurisdictionId: typeof raw.selectedJurisdictionId === 'string' ? raw.selectedJurisdictionId : 'all_india',
      customState: typeof raw.customState === 'string' ? raw.customState : '',
      customDistrict: typeof raw.customDistrict === 'string' ? raw.customDistrict : '',
      selectedDepartmentId: typeof raw.selectedDepartmentId === 'string' ? raw.selectedDepartmentId : 'district_civil_court',
      selectedServiceId: typeof raw.selectedServiceId === 'string' ? raw.selectedServiceId : 'advice_notice',
      selectedTier: typeof raw.selectedTier === 'string' ? raw.selectedTier : 'district',
      selectedCategoryId: typeof raw.selectedCategoryId === 'string' ? raw.selectedCategoryId : 'unsure',
      checkedDocs: Array.isArray(raw.checkedDocs) ? raw.checkedDocs.filter((x) => typeof x === 'string') : [],
      checkedDeclarations: Array.isArray(raw.checkedDeclarations)
        ? raw.checkedDeclarations.filter((x) => typeof x === 'string')
        : [],
      milestoneNotes: Array.isArray(raw.milestoneNotes) ? raw.milestoneNotes : [],
      savedReportDrafts: Array.isArray(raw.savedReportDrafts) ? raw.savedReportDrafts : [],
      savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : '',
    };
  }
  if (version === '0.9.0') {
    return {
      schemaVersion: SCHEMA_VERSION,
      consentGranted: raw.consent === true || raw.consentGranted === true,
      selectedJurisdictionId: typeof raw.stateId === 'string' ? raw.stateId : 'all_india',
      customState: '',
      customDistrict: typeof raw.district === 'string' ? raw.district : '',
      selectedDepartmentId: 'district_civil_court',
      selectedServiceId: 'advice_notice',
      selectedTier: 'district',
      selectedCategoryId: typeof raw.categoryId === 'string' ? raw.categoryId : 'unsure',
      checkedDocs: Array.isArray(raw.docs) ? raw.docs.filter((x) => typeof x === 'string') : [],
      checkedDeclarations: [],
      milestoneNotes: [],
      savedReportDrafts: Array.isArray(raw.drafts) ? raw.drafts : [],
      savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : '',
    };
  }
  return null;
}
