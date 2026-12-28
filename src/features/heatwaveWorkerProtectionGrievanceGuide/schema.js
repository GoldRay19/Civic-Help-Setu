/**
 * Strict schema validation for #7323 catalog records.
 * Enforces real ISO calendar dates, HTTPS-only URLs for official references,
 * `sourceUrl: null` for `illustrative_demo` records, unique IDs, and oldest-first history.
 */

import { ISSUE_CATEGORIES } from './catalog.js';
import { validateOfficialHttpsUrl } from './privacy.js';

export const VALID_TIERS = new Set(['central', 'state', 'district', 'local_body']);
export const VALID_ORIGINS = new Set(['official_reference', 'illustrative_demo']);
export const VALID_STATUSES = new Set([
  'current',
  'outdated',
  'conflicting',
  'incomplete',
  'unavailable',
  'superseded',
]);

export function isRealIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export function validateBilingual(obj, fieldName, errors) {
  if (!obj || typeof obj !== 'object') {
    errors.push(`${fieldName}: must be an object with en and hi strings`);
    return;
  }
  if (typeof obj.en !== 'string' || !obj.en.trim()) {
    errors.push(`${fieldName}.en: non-empty string required`);
  }
  if (typeof obj.hi !== 'string' || !obj.hi.trim()) {
    errors.push(`${fieldName}.hi: non-empty string required`);
  }
}

export function validateCatalogRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['record must be an object'] };
  }

  if (typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('id: non-empty string required');
  }
  if (!VALID_ORIGINS.has(record.origin)) {
    errors.push(`origin: invalid value "${record.origin}"`);
  }
  if (!VALID_STATUSES.has(record.status)) {
    errors.push(`status: invalid value "${record.status}"`);
  }
  if (!VALID_TIERS.has(record.tier)) {
    errors.push(`tier: invalid value "${record.tier}"`);
  }
  if (!ISSUE_CATEGORIES[record.category]) {
    errors.push(`category: unknown category "${record.category}"`);
  }
  if (typeof record.authority !== 'string' || !record.authority.trim()) {
    errors.push('authority: non-empty string required');
  }
  if (typeof record.stateCode !== 'string' || !record.stateCode.trim()) {
    errors.push('stateCode: non-empty string required');
  }

  validateBilingual(record.title, 'title', errors);
  validateBilingual(record.note, 'note', errors);

  if (record.lastVerified !== null && !isRealIsoDate(record.lastVerified)) {
    errors.push(`lastVerified: invalid ISO date "${record.lastVerified}"`);
  }
  if (typeof record.maxAgeDays !== 'number' || !Number.isFinite(record.maxAgeDays) || record.maxAgeDays <= 0) {
    errors.push('maxAgeDays: positive number required');
  }

  // Provenance URL rule
  if (record.origin === 'official_reference') {
    if (!validateOfficialHttpsUrl(record.sourceUrl)) {
      errors.push('sourceUrl: official_reference requires a valid https:// URL');
    }
  } else if (record.origin === 'illustrative_demo') {
    if (record.sourceUrl !== null) {
      errors.push('sourceUrl: illustrative_demo records must set sourceUrl to null');
    }
  }

  // Conflict note required for conflicting records
  if (record.status === 'conflicting') {
    validateBilingual(record.conflictNote, 'conflictNote', errors);
  }

  // Unknown fees / deadlines must stay null or non-negative numbers (never strings pretending certainty)
  if (record.fee !== null && record.fee !== undefined && (typeof record.fee !== 'number' || record.fee < 0)) {
    errors.push('fee: must be null or a non-negative number');
  }
  if (
    record.deadlineDays !== null &&
    record.deadlineDays !== undefined &&
    (typeof record.deadlineDays !== 'number' || record.deadlineDays < 0)
  ) {
    errors.push('deadlineDays: must be null or a non-negative number');
  }

  // History must be oldest-first when present
  if (Array.isArray(record.history)) {
    let prevDate = '';
    for (let i = 0; i < record.history.length; i += 1) {
      const entry = record.history[i];
      if (!entry || !isRealIsoDate(entry.date)) {
        errors.push(`history[${i}].date: invalid ISO date`);
      } else if (prevDate && entry.date < prevDate) {
        errors.push(`history[${i}].date: history must be ordered oldest-first`);
      } else {
        prevDate = entry.date;
      }
    }
  } else {
    errors.push('history: must be an array');
  }

  return { valid: errors.length === 0, errors };
}

export function validateCatalog(records) {
  if (!Array.isArray(records)) {
    return { valid: false, errors: ['catalog records must be an array'] };
  }
  const errors = [];
  const seen = new Set();

  for (const record of records) {
    if (record && typeof record.id === 'string') {
      if (seen.has(record.id)) {
        errors.push(`duplicate id: ${record.id}`);
      }
      seen.add(record.id);
    }
    const check = validateCatalogRecord(record);
    if (!check.valid) {
      const id = record?.id || '(missing-id)';
      for (const err of check.errors) {
        errors.push(`${id}: ${err}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
