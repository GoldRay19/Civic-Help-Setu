/**
 * @file schema.js
 * @description Strict validators for ISO dates, official HTTPS government URLs,
 * source records, decision inputs, and correction reports (#6948).
 */

import {
  hasDisallowedUpload,
  safeHttpUrl,
  stripUrlForSharing,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_HOST_RE = /(?:^|\.)(?:gov\.in|nic\.in)$/i;

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'unavailable',
  'incomplete',
]);

export const ALLOWED_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const ALLOWED_PATHWAYS = Object.freeze([
  'faa_order_received',
  'faa_no_response',
  'direct_complaint_s18',
  'first_appeal_pending',
  'non_compliance',
]);

export const ALLOWED_HEARING_MODES = Object.freeze([
  'video_conference',
  'in_person',
  'written_only',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.search || parsed.hash) {
      const stripped = stripUrlForSharing(safe);
      if (!stripped) return false;
    }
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
  if (hasDisallowedUpload(record)) {
    errors.push('File uploads are not allowed in source records.');
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!record.title || typeof record.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!record.authority || typeof record.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!record.geography || typeof record.geography !== 'string') {
    errors.push('Missing geography scope.');
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (!ALLOWED_TIERS.includes(record.tier)) {
    errors.push('Invalid jurisdiction tier.');
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('Source URL must be a valid HTTPS .gov.in or .nic.in URL.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD ISO date.');
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push('Invalid freshnessState.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionReport(report) {
  const errors = {};
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: { form: 'Invalid report payload.' } };
  }
  if (hasDisallowedUpload(report)) {
    errors.form = 'File uploads are not accepted.';
  }
  if (!report.issueType) {
    errors.issueType = 'Select the type of correction needed.';
  }
  if (!report.geography || !String(report.geography).trim()) {
    errors.geography = 'Enter the central, state, district, or local-body scope.';
  }
  const summary = String(report.summary || '').trim();
  if (summary.length < 15) {
    errors.summary =
      'Provide a brief plain-language summary (at least 15 characters) without personal data.';
  }
  if (report.officialUrl && String(report.officialUrl).trim()) {
    if (!isOfficialHttpsUrl(report.officialUrl)) {
      errors.officialUrl =
        'Provide an official HTTPS .gov.in or .nic.in link (or leave blank).';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
