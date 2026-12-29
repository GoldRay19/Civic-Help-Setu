/**
 * @file schema.js
 * @description Strict schema validators for Government Hostel Safety and
 * Grievance Escalation Portal Guide (#7304).
 *
 * Enforces:
 * - Calendar-valid ISO dates (YYYY-MM-DD)
 * - Credential-free HTTPS-only official portal URLs (.gov.in, .nic.in, .ac.in,
 *   .edu.in, antiragging.in, mahait.org)
 * - Strict allow-listed official source, rule/fee/deadline, authority,
 *   citizen correction report, and administrator metadata override records
 * - Deep stripping of forbidden sensitive personal data / live-status keys
 */

import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.edu.in',
  '.mahait.org',
  'antiragging.in',
]);

export const EXACT_OFFICIAL_HOSTS = Object.freeze([
  'gov.in',
  'nic.in',
  'antiragging.in',
  'www.antiragging.in',
  'hmas.mahait.org',
]);

export const SOURCE_FRESHNESS_STATES = Object.freeze([
  'verified',
  'aging',
  'expired',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'broken_link',
  'outdated_rule',
  'fee_discrepancy',
  'deadline_change',
  'missing_authority',
  'conflicting_notice',
  'safety_channel_update',
]);

export const ADMIN_TRIAGE_STATUSES = Object.freeze([
  'pending',
  'approved',
  'needs_source',
  'rejected',
]);

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'aadhaar',
  'aadhar',
  'uid',
  'pan',
  'passport',
  'voterId',
  'epic',
  'rollNumber',
  'enrolmentNumber',
  'enrollmentNumber',
  'studentId',
  'hostelId',
  'roomNumber',
  'bedNumber',
  'messId',
  'residentName',
  'studentName',
  'fatherName',
  'motherName',
  'guardianName',
  'phone',
  'mobile',
  'email',
  'address',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'password',
  'otp',
  'pin',
  'cvv',
  'token',
  'secret',
  'cookie',
  'biometric',
  'fingerprint',
  'photo',
  'fileUpload',
  'attachment',
  'casteCertificateFile',
  'incomeCertificateFile',
  'firNumber',
  'complaintNumber',
  'gps',
  'latitude',
  'longitude',
  'liveSeats',
  'liveVacancy',
  'liveQueue',
  'liveStatus',
]);

const FORBIDDEN_KEY_SET = new Set(
  FORBIDDEN_SENSITIVE_KEYS.map((key) => key.toLowerCase()),
);

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates that a URL is HTTPS, credential-free, and hosted on an official
 * government or statutory educational domain.
 */
export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (EXACT_OFFICIAL_HOSTS.includes(host)) return true;
    return ALLOWED_OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

/**
 * Recursively removes disallowed sensitive personal data, upload, credential,
 * and fake live-status keys from an object or array.
 */
export function stripForbiddenKeys(value, depth = 0) {
  if (depth > 6) return null;
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) continue;
      out[key] = stripForbiddenKeys(item, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Validates an official source record used across catalog and admin overrides.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!sanitizePlainText(record.id, { max: 80, multiline: false })) {
    errors.push('Source id is required.');
  }
  if (!sanitizePlainText(record.title, { max: 200, multiline: false })) {
    errors.push('Source title is required.');
  }
  if (!sanitizePlainText(record.authority, { max: 200, multiline: false })) {
    errors.push('Source authority is required.');
  }
  if (!sanitizePlainText(record.jurisdiction, { max: 140, multiline: false })) {
    errors.push('Source jurisdiction is required.');
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('Source URL must be a valid HTTPS official domain URL.');
  }
  if (record.lastVerifiedAt !== null && record.lastVerifiedAt !== '' && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push('publishedAt must be a valid YYYY-MM-DD date or null.');
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be a valid YYYY-MM-DD date or null.');
  }
  if (!SOURCE_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${SOURCE_FRESHNESS_STATES.join(', ')}.`);
  }
  if (!DATA_KINDS.includes(record.dataKind)) {
    errors.push(`dataKind must be one of: ${DATA_KINDS.join(', ')}.`);
  }
  if (record.reviewCadenceDays !== undefined) {
    const cadence = Number(record.reviewCadenceDays);
    if (!Number.isFinite(cadence) || cadence < 14 || cadence > 365) {
      errors.push('reviewCadenceDays must be a number between 14 and 365.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a structured rule, fee, deadline, or authority disclosure item.
 */
export function validateDisclosureItem(item, sourceIdsSet) {
  const errors = [];
  if (!item || typeof item !== 'object') {
    return { valid: false, errors: ['Disclosure item must be an object.'] };
  }
  if (!item.id) errors.push('Disclosure id is required.');
  if (!item.kind || !['eligibility', 'fee', 'deadline', 'authority'].includes(item.kind)) {
    errors.push('Disclosure kind must be eligibility, fee, deadline, or authority.');
  }
  if (!item.label) errors.push('Disclosure label is required.');
  if (!item.jurisdiction) errors.push('Disclosure jurisdiction is required.');
  if (!item.sourceId || (sourceIdsSet && !sourceIdsSet.has(item.sourceId))) {
    errors.push(`Disclosure ${item.id || '(unknown)'} must reference a valid official sourceId.`);
  }
  if (item.lastVerifiedAt !== null && !isValidIsoDate(item.lastVerifiedAt)) {
    errors.push(`Disclosure ${item.id || '(unknown)'} has invalid lastVerifiedAt.`);
  }
  if (!DATA_KINDS.includes(item.dataKind)) {
    errors.push(`Disclosure ${item.id || '(unknown)'} has invalid dataKind.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen-submitted correction or broken-link report before adding
 * it to the local review queue.
 */
export function validateCorrectionSubmission(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Correction submission must be an object.'] };
  }
  if (!CORRECTION_ISSUE_TYPES.includes(input.issueType)) {
    errors.push('Select a valid issue type.');
  }
  const jurisdictionScope = sanitizePlainText(input.jurisdictionScope, { max: 140, multiline: false });
  if (jurisdictionScope.length < 3) {
    errors.push('Specify the affected State/UT, district, or institution scope (at least 3 characters).');
  }
  const summary = sanitizePlainText(input.summary, { max: 1000, multiline: true });
  if (summary.length < 15) {
    errors.push('Provide a factual summary of at least 15 characters.');
  }
  const officialUrl = sanitizePlainText(input.officialUrl || '', { max: 500, multiline: false });
  if (officialUrl && !isOfficialHttpsUrl(officialUrl)) {
    errors.push('Optional reference URL must be an HTTPS official government or institutional URL (.gov.in, .nic.in, .ac.in, .edu.in, antiragging.in).');
  }
  const targetRecordId = sanitizePlainText(input.targetRecordId || '', { max: 80, multiline: false });
  return {
    valid: errors.length === 0,
    errors,
    cleaned: {
      issueType: input.issueType,
      targetRecordId,
      jurisdictionScope,
      officialUrl,
      summary,
    },
  };
}

/**
 * Validates an administrator metadata override created in the local maintenance console.
 */
export function validateAdminOverride(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Override payload must be an object.'] };
  }
  const targetId = sanitizePlainText(input.targetId || '', { max: 80, multiline: false });
  if (!targetId) {
    errors.push('Select a target disclosure or source record to update.');
  }
  const targetType = input.targetType === 'source' ? 'source' : 'disclosure';
  const note = sanitizePlainText(input.note || '', { max: 500, multiline: true });
  if (note.length < 10) {
    errors.push('Provide a concise update note (at least 10 characters).');
  }
  const sourceUrl = sanitizePlainText(input.sourceUrl || '', { max: 500, multiline: false });
  if (!sourceUrl || !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('An official HTTPS source URL is required to record an administrator override.');
  }
  const lastVerifiedAt = sanitizePlainText(input.lastVerifiedAt || '', { max: 20, multiline: false });
  if (!isValidIsoDate(lastVerifiedAt)) {
    errors.push('A valid YYYY-MM-DD last-verified date is required.');
  }
  const status = SOURCE_FRESHNESS_STATES.includes(input.status) ? input.status : '';
  if (!status) {
    errors.push(`Status must be one of: ${SOURCE_FRESHNESS_STATES.join(', ')}.`);
  }
  const reviewerRole = sanitizePlainText(input.reviewerRole || 'Catalog Maintainer', { max: 80, multiline: false });
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 140, multiline: false });

  return {
    valid: errors.length === 0,
    errors,
    cleaned: {
      targetId,
      targetType,
      note,
      sourceUrl,
      lastVerifiedAt,
      status,
      reviewerRole: reviewerRole || 'Catalog Maintainer',
      jurisdiction,
    },
  };
}
