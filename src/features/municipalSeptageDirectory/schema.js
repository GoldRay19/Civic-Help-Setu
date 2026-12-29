/**
 * @file schema.js
 * @description Strict validation schemas for ISO dates, official HTTPS government
 * URLs, source/facility records, and local operator/dumping escalation drafts (#6476).
 */

import {
  DATA_KINDS,
  FACILITY_TYPES,
  REPORT_ISSUE_CATEGORIES,
  STATE_OPTIONS,
  VERIFICATION_STATUSES,
  WASTE_CATEGORIES,
} from './catalog.js';
import { findSensitiveDataIssues, hasDisallowedUpload, safeHttpUrl } from './privacy.js';

const VALID_ISSUE_IDS = new Set(REPORT_ISSUE_CATEGORIES.map((item) => item.id));
const VALID_STATUS_IDS = new Set(Object.keys(VERIFICATION_STATUSES));
const VALID_DATA_KINDS = new Set(Object.values(DATA_KINDS));
const VALID_FACILITY_TYPES = new Set(FACILITY_TYPES.map((item) => item.id));
const VALID_WASTE_IDS = new Set(WASTE_CATEGORIES.map((item) => item.id));

const OFFICIAL_EXTRA_HOSTS = new Set(['sbmurban.org', 'www.sbmurban.org']);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isOfficialGovtUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe || !safe.startsWith('https://')) return false;
  try {
    const hostname = new URL(safe).hostname.toLowerCase();
    return (
      hostname.endsWith('.gov.in') ||
      hostname.endsWith('.nic.in') ||
      OFFICIAL_EXTRA_HOSTS.has(hostname)
    );
  } catch {
    return false;
  }
}

export function validateFacilityOrSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.title && !record.name) errors.push('Missing record title or name.');
  if (!VALID_DATA_KINDS.has(record.dataKind)) errors.push('Invalid dataKind provenance tag.');
  if (!VALID_STATUS_IDS.has(record.verificationStatus)) {
    errors.push('Invalid verificationStatus value.');
  }
  if (record.facilityType && !VALID_FACILITY_TYPES.has(record.facilityType)) {
    errors.push('Invalid facilityType value.');
  }
  if (Array.isArray(record.acceptedWaste)) {
    for (const id of record.acceptedWaste) {
      if (!VALID_WASTE_IDS.has(id)) errors.push(`Unknown waste category: ${id}`);
    }
  }
  const url = record.url || record.sourceUrl;
  if (!safeHttpUrl(url)) {
    errors.push('Source URL must be a valid http(s) URL.');
  } else if (record.dataKind === DATA_KINDS.OFFICIAL_REFERENCE && !isOfficialGovtUrl(url)) {
    errors.push('Official reference must use an HTTPS government or mission domain.');
  }
  if (record.lastVerifiedAt !== null && record.lastVerifiedAt !== undefined && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push('publishedAt must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateEscalationDraft(input = {}) {
  const fieldErrors = {};
  const privacyWarnings = [];

  if (hasDisallowedUpload(input)) {
    fieldErrors.attachments =
      'File uploads, photos, and identity-document attachments are disabled in this local workspace.';
  }

  const issueCategory = String(input.issueCategory || '').trim();
  if (!VALID_ISSUE_IDS.has(issueCategory)) {
    fieldErrors.issueCategory = 'Select the type of operator or disposal issue.';
  }

  const state = String(input.state || '').trim();
  if (!state || !STATE_OPTIONS.includes(state) || state === 'All India') {
    fieldErrors.state = 'Select the State or UT where the issue occurred.';
  }

  const locality = String(input.locality || '').trim();
  if (!locality || locality.length < 3) {
    fieldErrors.locality = 'Enter a general ward, district, or public landmark (at least 3 characters).';
  }

  const observedDate = String(input.observedDate || '').trim();
  if (!isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Enter a valid date in YYYY-MM-DD format.';
  }

  const operatorLabel = String(input.operatorLabel || '').trim();
  if (operatorLabel && operatorLabel.length < 2) {
    fieldErrors.operatorLabel = 'Enter at least 2 characters for the operator or firm label, or leave blank.';
  }

  const summary = String(input.summary || '').trim();
  if (!summary || summary.length < 15) {
    fieldErrors.summary = 'Describe the factual observation clearly in at least 15 characters.';
  }

  const referenceUrl = String(input.referenceUrl || '').trim();
  if (referenceUrl && !safeHttpUrl(referenceUrl)) {
    fieldErrors.referenceUrl = 'Enter a valid http:// or https:// URL, or leave blank.';
  }

  for (const field of ['locality', 'operatorLabel', 'maskedReference', 'summary']) {
    const val = input[field];
    if (typeof val === 'string' && val.trim()) {
      const issues = findSensitiveDataIssues(val);
      if (issues.length > 0) {
        privacyWarnings.push(...issues);
      }
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    privacyWarnings: Array.from(new Set(privacyWarnings)),
  };
}
