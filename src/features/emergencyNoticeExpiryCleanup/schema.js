/**
 * Schema validation and timezone-strict ISO-8601 parsing for emergency public
 * notice lifecycle tracking (#8051).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const NOTICE_STATES = Object.freeze({
  CURRENT: 'current',
  EXPIRED: 'expired',
  WITHDRAWN: 'withdrawn',
  SUPERSEDED: 'superseded',
  UNVERIFIED: 'unverified',
});

export const SOURCE_AVAILABILITY = Object.freeze({
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
  UNKNOWN: 'unknown',
});

export const VALID_DATA_KINDS = Object.freeze(['official_reference', 'illustrative_demo']);

// Requires an explicit timezone suffix: Z or ±HH:MM (naive timestamps are rejected as ambiguous).
const ZONED_ISO_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/;

const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates a plain YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-30).
 */
export function isValidCalendarDate(value) {
  if (typeof value !== 'string') return false;
  const match = CALENDAR_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Parses an ISO-8601 timestamp ONLY when it contains an explicit timezone offset
 * (`Z` or `±HH:MM`) and represents a valid calendar date and clock time.
 *
 * Returns `{ valid, ms, offset, isoNormalized, reason }`.
 */
export function parseZonedIsoTimestamp(value) {
  if (value === null || value === undefined || value === '') {
    return { valid: false, ms: NaN, offset: '', isoNormalized: '', reason: 'missing' };
  }
  if (typeof value !== 'string') {
    return { valid: false, ms: NaN, offset: '', isoNormalized: '', reason: 'invalid_type' };
  }

  const trimmed = value.trim();
  const match = ZONED_ISO_RE.exec(trimmed);
  if (!match) {
    const looksLikeIsoWithoutTz = /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?)?$/.test(trimmed);
    return {
      valid: false,
      ms: NaN,
      offset: '',
      isoNormalized: '',
      reason: looksLikeIsoWithoutTz ? 'timezone_missing' : 'invalid_format',
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const msPart = match[7] ? Number(match[7].padEnd(3, '0')) : 0;
  const offset = match[8];

  const dateKey = `${match[1]}-${match[2]}-${match[3]}`;
  if (!isValidCalendarDate(dateKey)) {
    return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'invalid_date' };
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'invalid_time' };
  }

  let offsetMinutes = 0;
  if (offset !== 'Z') {
    const sign = offset[0] === '+' ? 1 : -1;
    const offH = Number(offset.slice(1, 3));
    const offM = Number(offset.slice(4, 6));
    if (offH > 14 || offM > 59 || (offH === 14 && offM > 0)) {
      return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'invalid_offset' };
    }
    offsetMinutes = sign * (offH * 60 + offM);
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, msPart) - offsetMinutes * 60000;
  if (!Number.isFinite(utcMs)) {
    return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'out_of_range' };
  }

  return {
    valid: true,
    ms: utcMs,
    offset,
    isoNormalized: new Date(utcMs).toISOString(),
    reason: 'ok',
  };
}

/**
 * Validates an official source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!sanitizePlainText(source.id || '', { multiline: false })) {
    errors.push('Source id is required.');
  }
  if (!sanitizePlainText(source.name || '', { multiline: false })) {
    errors.push('Source name is required.');
  }
  if (!sanitizePlainText(source.jurisdiction || '', { multiline: false })) {
    errors.push('Source jurisdiction is required.');
  }
  if (!safeHttpUrl(source.url || '')) {
    errors.push('Source url must be a valid http(s) URL without credentials.');
  }
  if (!isValidCalendarDate(source.lastVerifiedDate)) {
    errors.push('Source lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a single notice record. Note that missing expiryTime or missing
 * sourceCondition are NOT schema-fatal — they are handled as explicit uncertainty
 * flags by the classification engine so notices are never silently dropped or auto-expired.
 */
export function validateNoticeRecord(notice) {
  const errors = [];
  const warnings = [];

  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'], warnings };
  }

  if (!sanitizePlainText(notice.id || '', { multiline: false })) {
    errors.push('Notice id is required.');
  }
  if (!sanitizePlainText(notice.title || '', { multiline: false })) {
    errors.push('Notice title is required.');
  }
  if (!sanitizePlainText(notice.authority || '', { multiline: false })) {
    errors.push('Issuing authority is required.');
  }
  if (!sanitizePlainText(notice.jurisdiction || '', { multiline: false })) {
    errors.push('Jurisdiction is required.');
  }
  if (!safeHttpUrl(notice.sourceUrl || '')) {
    errors.push('sourceUrl must be a valid http(s) URL without embedded credentials.');
  }

  const pub = parseZonedIsoTimestamp(notice.publicationTime);
  if (!pub.valid) {
    errors.push(`publicationTime invalid (${pub.reason}). Use ISO-8601 with explicit offset (e.g. +05:30 or Z).`);
  }

  if (notice.expiryTime !== null && notice.expiryTime !== undefined && notice.expiryTime !== '') {
    const exp = parseZonedIsoTimestamp(notice.expiryTime);
    if (!exp.valid) {
      warnings.push(`expiryTime invalid (${exp.reason}); notice will be marked unverified and never auto-expired.`);
    } else if (pub.valid && exp.ms < pub.ms) {
      errors.push('expiryTime cannot precede publicationTime.');
    }
    if (!sanitizePlainText(notice.sourceCondition || '', { multiline: false })) {
      warnings.push('expiryTime has no sourceCondition; auto-expiry is blocked.');
    }
  } else {
    warnings.push('expiryTime missing; notice will not auto-expire.');
  }

  if (notice.reviewTime !== null && notice.reviewTime !== undefined && notice.reviewTime !== '') {
    const rev = parseZonedIsoTimestamp(notice.reviewTime);
    if (!rev.valid) {
      warnings.push(`reviewTime invalid (${rev.reason}).`);
    }
  }

  if (notice.withdrawnAt !== null && notice.withdrawnAt !== undefined && notice.withdrawnAt !== '') {
    const wd = parseZonedIsoTimestamp(notice.withdrawnAt);
    if (!wd.valid) {
      warnings.push(`withdrawnAt invalid (${wd.reason}).`);
    }
  }

  if (notice.lastVerifiedDate && !isValidCalendarDate(notice.lastVerifiedDate)) {
    warnings.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }

  if (!VALID_DATA_KINDS.includes(notice.dataKind)) {
    warnings.push('dataKind should be official_reference or illustrative_demo.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validates maintainer-submitted local update drafts (revision, withdrawal, or supersession).
 */
export function validateLocalUpdateDraft(draft = {}, existingIds = []) {
  const errors = {};
  const allowedActions = ['revision', 'withdraw', 'supersede', 'review_confirm'];

  if (!draft.noticeId || !existingIds.includes(draft.noticeId)) {
    errors.noticeId = 'Select an existing notice to update.';
  }
  if (!allowedActions.includes(draft.action)) {
    errors.action = 'Choose a valid update action.';
  }

  const note = sanitizePlainText(draft.note || '', { max: 1000, multiline: true });
  if (note.length < 10) {
    errors.note = 'Add a plain-language reason or verification note (at least 10 characters).';
  }

  if (draft.sourceUrl && !safeHttpUrl(draft.sourceUrl)) {
    errors.sourceUrl = 'Enter a valid http(s) official source URL without credentials.';
  }

  if (draft.action === 'withdraw' && !draft.sourceCondition?.trim()) {
    errors.sourceCondition = 'State the official withdrawal condition or cancellation notice reference.';
  }

  if (draft.action === 'supersede') {
    if (!draft.supersededById || !draft.supersededById.trim()) {
      errors.supersededById = 'Provide the ID of the newer notice that supersedes this alert.';
    } else if (draft.supersededById.trim() === draft.noticeId) {
      errors.supersededById = 'A notice cannot supersede itself.';
    }
  }

  if (draft.action === 'revision' && draft.expiryTime && draft.expiryTime.trim()) {
    const parsed = parseZonedIsoTimestamp(draft.expiryTime);
    if (!parsed.valid) {
      errors.expiryTime = 'Include an explicit timezone offset (for example 2026-12-31T23:59:59+05:30 or Z).';
    }
    if (!draft.sourceCondition?.trim()) {
      errors.sourceCondition = 'An expiry time requires an explicit official source condition.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates the complete notice dataset and official source registry.
 */
export function validateNoticeDataset({ sources = [], notices = [] } = {}) {
  const sourceErrors = [];
  const noticeErrors = [];
  const sourceIds = new Set();
  const noticeIds = new Set();

  for (const src of sources) {
    const check = validateOfficialSource(src);
    if (!check.valid) sourceErrors.push({ id: src?.id || 'unknown', errors: check.errors });
    if (src?.id) {
      if (sourceIds.has(src.id)) sourceErrors.push({ id: src.id, errors: ['Duplicate source id.'] });
      sourceIds.add(src.id);
    }
  }

  for (const notice of notices) {
    const check = validateNoticeRecord(notice);
    if (!check.valid) noticeErrors.push({ id: notice?.id || 'unknown', errors: check.errors });
    if (notice?.id) {
      if (noticeIds.has(notice.id)) noticeErrors.push({ id: notice.id, errors: ['Duplicate notice id.'] });
      noticeIds.add(notice.id);
    }
    if (notice?.sourceId && !sourceIds.has(notice.sourceId)) {
      noticeErrors.push({ id: notice.id || 'unknown', errors: [`Unknown sourceId: ${notice.sourceId}`] });
    }
  }

  return {
    valid: sourceErrors.length === 0 && noticeErrors.length === 0,
    sourceErrors,
    noticeErrors,
  };
}
