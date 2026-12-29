/**
 * @file schema.js
 * @description Validation schemas and freshness helpers for Women SHG Credit Linkage
 * and Subsidy Navigator source records, drafts, and import bundles (#7296).
 */

import {
  isOfficialAuthorityUrl,
  isSafeHttpsUrl,
  redactSensitiveText,
  sanitizePlainLine,
} from './privacy.js';

export const RECORD_STATUSES = Object.freeze([
  'verified',
  'conflicting',
  'expired',
  'stale',
  'unverified',
  'unavailable',
  'historical',
]);

export const RECORD_CATEGORIES = Object.freeze([
  'formation',
  'bank_linkage',
  'training',
  'credit_support',
  'subsidy',
  'grievance',
  'state_portal',
  'lender_rule',
]);

export const AREA_TYPES = Object.freeze(['rural', 'urban', 'both']);

export const SOURCE_STALE_DAYS = 180;
export const CONTACT_STALE_DAYS = 90;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const RECORD_ID_RE = /^[a-z0-9][a-z0-9_-]{2,79}$/;

/**
 * Checks whether a value is a valid YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

/**
 * Computes age in whole days between lastVerifiedDate and asOfDate.
 */
export function daysSinceDate(dateStr, asOfDate) {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(asOfDate)) return null;
  const from = Date.parse(`${dateStr}T00:00:00Z`);
  const to = Date.parse(`${asOfDate}T00:00:00Z`);
  return Math.floor((to - from) / 86400000);
}

/**
 * Computes effective display status taking freshness (>180d policy / >90d contact/grievance)
 * and scheme expiry into account without overwriting explicit conflicts or historical flags.
 */
export function computeEffectiveStatus(record, asOfDate) {
  const base = record?.status || 'unverified';
  if (
    base === 'conflicting' ||
    base === 'unavailable' ||
    base === 'historical' ||
    base === 'expired'
  ) {
    return base;
  }

  if (record?.periodEndsOn && isValidIsoDate(record.periodEndsOn) && isValidIsoDate(asOfDate)) {
    if (asOfDate > record.periodEndsOn && !record.continuationConfirmed) {
      return 'expired';
    }
  }

  if (base === 'verified' && isValidIsoDate(record?.lastVerifiedDate) && isValidIsoDate(asOfDate)) {
    const threshold =
      record.category === 'grievance' || record.category === 'state_portal'
        ? CONTACT_STALE_DAYS
        : SOURCE_STALE_DAYS;
    const age = daysSinceDate(record.lastVerifiedDate, asOfDate);
    if (age !== null && age > threshold) {
      return 'stale';
    }
  }

  return base;
}

/**
 * Validates and sanitizes an admin-submitted or imported source record.
 */
export function validateSourceRecordInput(raw, { requireChangeReason = false } = {}) {
  const errors = {};
  const warnings = [];

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: { form: 'Record must be a valid object.' }, warnings, record: null };
  }

  const id = sanitizePlainLine(raw.id || '', 80).toLowerCase();
  const title = sanitizePlainLine(raw.title || '', 180);
  const category = sanitizePlainLine(raw.category || '', 40);
  const jurisdiction = sanitizePlainLine(raw.jurisdiction || '', 60);
  const area = sanitizePlainLine(raw.area || 'both', 20);
  const authority = sanitizePlainLine(raw.authority || '', 160);
  const sourceUrl = typeof raw.sourceUrl === 'string' ? raw.sourceUrl.trim() : '';
  const status = sanitizePlainLine(raw.status || '', 30);
  const lastVerifiedDate = typeof raw.lastVerifiedDate === 'string' ? raw.lastVerifiedDate.trim() : '';
  const publishedOn = typeof raw.publishedOn === 'string' ? raw.publishedOn.trim() : '';
  const periodEndsOn = typeof raw.periodEndsOn === 'string' ? raw.periodEndsOn.trim() : '';
  const locator = sanitizePlainLine(raw.locator || '', 180);
  const quote = redactSensitiveText(raw.quote || '', 320).sanitized;
  const summary = redactSensitiveText(raw.summary || '', 800).sanitized;
  const transparencyNote = redactSensitiveText(raw.transparencyNote || '', 600).sanitized;
  const changeReason = redactSensitiveText(raw.changeReason || '', 300).sanitized;

  if (!id || !RECORD_ID_RE.test(id)) {
    errors.id = 'ID must be 3-80 lowercase letters, numbers, hyphens, or underscores.';
  }
  if (!title || title.length < 5) {
    errors.title = 'Title is required (at least 5 characters).';
  }
  if (!RECORD_CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${RECORD_CATEGORIES.join(', ')}.`;
  }
  if (!jurisdiction || jurisdiction.length < 2) {
    errors.jurisdiction = 'Jurisdiction is required (e.g., Central / All India, Maharashtra, Delhi).';
  }
  if (!AREA_TYPES.includes(area)) {
    errors.area = `Area must be one of: ${AREA_TYPES.join(', ')}.`;
  }
  if (!authority || authority.length < 3) {
    errors.authority = 'Administering authority name is required.';
  }
  if (!RECORD_STATUSES.includes(status)) {
    errors.status = `Status must be one of: ${RECORD_STATUSES.join(', ')}.`;
  }
  if (!summary || summary.length < 10) {
    errors.summary = 'Plain-language summary is required (at least 10 characters).';
  }
  if (lastVerifiedDate && !isValidIsoDate(lastVerifiedDate)) {
    errors.lastVerifiedDate = 'Last verified date must be a valid YYYY-MM-DD date.';
  }
  if (status === 'verified' && !lastVerifiedDate) {
    errors.lastVerifiedDate = 'Verified records must include a last-verified date (YYYY-MM-DD).';
  }
  if (publishedOn && !isValidIsoDate(publishedOn)) {
    errors.publishedOn = 'Published date must be YYYY-MM-DD or left blank.';
  }
  if (periodEndsOn && !isValidIsoDate(periodEndsOn)) {
    errors.periodEndsOn = 'Period end date must be YYYY-MM-DD or left blank.';
  }
  if (sourceUrl) {
    if (!isSafeHttpsUrl(sourceUrl)) {
      errors.sourceUrl = 'Source URL must be a valid https:// URL without embedded credentials.';
    } else if (!isOfficialAuthorityUrl(sourceUrl)) {
      warnings.push(
        'URL is outside .gov.in / .nic.in / .rbi.org.in. State SRLM societies sometimes use independent domains; confirm authenticity before publishing.'
      );
    }
  } else if (status === 'verified') {
    errors.sourceUrl = 'Verified records require an official https:// source URL.';
  }
  if (requireChangeReason && (!changeReason || changeReason.length < 5)) {
    errors.changeReason = 'Provide a brief change reason (at least 5 characters) for the local audit trail.';
  }
  if (quote) {
    const wordCount = quote.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount > 25) {
      warnings.push('Verbatim source quote exceeds 25 words; consider trimming to a short excerpt.');
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, warnings, record: null };
  }

  return {
    valid: true,
    errors: {},
    warnings,
    record: {
      id,
      title,
      category,
      jurisdiction,
      area,
      authority,
      sourceUrl,
      status,
      lastVerifiedDate: lastVerifiedDate || '',
      publishedOn: publishedOn || '',
      periodEndsOn: periodEndsOn || '',
      continuationConfirmed: Boolean(raw.continuationConfirmed),
      locator,
      quote,
      summary,
      transparencyNote,
      dataKind: raw.dataKind === 'illustrative_edge_case' ? 'illustrative_edge_case' : 'source_record',
      changeReason: changeReason || '',
    },
  };
}

/**
 * Validates a full JSON staging bundle before import.
 */
export function validateStagingBundle(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Bundle must be a JSON object.', records: [] };
  }
  if (!Array.isArray(parsed.records)) {
    return { valid: false, error: 'Bundle must include a "records" array.', records: [] };
  }
  if (parsed.records.length === 0) {
    return { valid: false, error: 'Bundle "records" array is empty.', records: [] };
  }
  if (parsed.records.length > 200) {
    return { valid: false, error: 'Bundle exceeds the 200-record safety limit.', records: [] };
  }

  const validRecords = [];
  const rowErrors = [];
  const seenIds = new Set();

  parsed.records.forEach((item, index) => {
    const result = validateSourceRecordInput(item, { requireChangeReason: false });
    if (!result.valid) {
      rowErrors.push(`Row ${index + 1}: ${Object.values(result.errors).join(' ')}`);
      return;
    }
    if (seenIds.has(result.record.id)) {
      rowErrors.push(`Row ${index + 1}: Duplicate record ID "${result.record.id}".`);
      return;
    }
    seenIds.add(result.record.id);
    validRecords.push(result.record);
  });

  if (rowErrors.length > 0) {
    return {
      valid: false,
      error: rowErrors.slice(0, 5).join(' | '),
      records: [],
    };
  }

  return { valid: true, error: '', records: validRecords };
}
