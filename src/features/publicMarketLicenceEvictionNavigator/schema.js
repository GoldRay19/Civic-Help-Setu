/**
 * @file schema.js
 * @description Strict validation schemas for ISO dates, official HTTPS
 * .gov.in / .nic.in URLs, catalog source records, notice/fee inputs, and local
 * correction reports (#7333).
 */

import { CORRECTION_ISSUE_TYPES } from './catalog.js';
import { detectSensitiveData, safeHttpUrl, sanitizePlainText } from './privacy.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_DOMAIN_RE = /(?:^|\.)(?:gov\.in|nic\.in)$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    return OFFICIAL_DOMAIN_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion', 'tier', 'category']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required text field: ${field}`);
    }
  }

  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid HTTPS .gov.in or .nic.in URL.');
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD).');
  }

  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }

  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateNoticeInput({ noticeDate = '', responseDeadlineDate = '' } = {}) {
  const errors = [];
  const trimmedNotice = typeof noticeDate === 'string' ? noticeDate.trim() : '';
  const trimmedDeadline = typeof responseDeadlineDate === 'string' ? responseDeadlineDate.trim() : '';

  if (trimmedNotice && !isValidIsoDate(trimmedNotice)) {
    errors.push('Notice date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (trimmedDeadline && !isValidIsoDate(trimmedDeadline)) {
    errors.push('Response deadline date must be a valid calendar date (YYYY-MM-DD).');
  }
  if (
    trimmedNotice &&
    trimmedDeadline &&
    isValidIsoDate(trimmedNotice) &&
    isValidIsoDate(trimmedDeadline) &&
    trimmedDeadline < trimmedNotice
  ) {
    errors.push('Response deadline cannot be earlier than the notice issue date.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { noticeDate: trimmedNotice, responseDeadlineDate: trimmedDeadline },
  };
}

export function validateFeeInput({
  previousFee = '',
  demandedFee = '',
  hasCircularCitation = 'unknown',
} = {}) {
  const errors = [];
  const parseAmount = (raw, label) => {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return null;
    if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
      errors.push(`${label} must be a non-negative number (up to 2 decimals) without symbols.`);
      return NaN;
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0 || num > 100000000) {
      errors.push(`${label} must be between 0 and 100000000.`);
      return NaN;
    }
    return num;
  };

  const prev = parseAmount(previousFee, 'Previous recorded fee');
  const demanded = parseAmount(demandedFee, 'Demanded fee');
  const allowedCircular = new Set(['yes', 'no', 'unknown']);
  const circularState = allowedCircular.has(hasCircularCitation) ? hasCircularCitation : 'unknown';

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      previousFee: prev,
      demandedFee: demanded,
      hasCircularCitation: circularState,
    },
  };
}

export function validateCorrectionReport(input = {}) {
  const errors = [];
  const allowedIssueIds = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

  const issueType = sanitizePlainText(input.issueType || '', { max: 60, multiline: false });
  const geography = sanitizePlainText(input.geography || '', { max: 120, multiline: false });
  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const summary = sanitizePlainText(input.summary || '', { max: 1000, multiline: true });

  if (!allowedIssueIds.has(issueType)) {
    errors.push('Please select a valid correction issue type.');
  }

  if (geography.length < 2) {
    errors.push('Please specify the affected State, UT, City, or Market Committee.');
  }

  if (sourceUrl && !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('If provided, the reference URL must be an HTTPS .gov.in or .nic.in address.');
  }

  if (summary.length < 15) {
    errors.push('Please describe the issue in at least 15 characters.');
  }

  const sensitivity = detectSensitiveData(summary);
  if (sensitivity.hasSensitive) {
    errors.push(
      `Remove sensitive information before generating a draft (${sensitivity.categories.join(', ')} detected; value not echoed).`
    );
  }

  const geoSensitivity = detectSensitiveData(geography);
  if (geoSensitivity.hasSensitive) {
    errors.push('Remove personal identifiers from the geography field.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { issueType, geography, sourceUrl: sourceUrl || '', summary },
  };
}
