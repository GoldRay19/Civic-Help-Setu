/**
 * @file schema.js
 * @description Validation schemas for official source records, freshness checks,
 * and correction report inputs (#6945). Reuses safeHttpUrl from safeContent.js.
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const ALLOWED_TIERS = ['central', 'state', 'district', 'local_body'];
export const ALLOWED_FRESHNESS = ['verified', 'incomplete', 'conflicting', 'unavailable', 'outdated'];
export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isOfficialGovUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  const requiredStrings = ['id', 'title', 'authority', 'sourceUrl', 'lastVerifiedAt', 'geography', 'ruleVersion'];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing or invalid required field: ${field}`);
    }
  }

  if (record.sourceUrl && !isOfficialGovUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in or .nic.in URL.');
  }

  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD).');
  }

  if (!ALLOWED_TIERS.includes(record.tier)) {
    errors.push(`tier must be one of: ${ALLOWED_TIERS.join(', ')}`);
  }

  if (!ALLOWED_FRESHNESS.includes(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${ALLOWED_FRESHNESS.join(', ')}`);
  }

  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`dataKind must be one of: ${ALLOWED_DATA_KINDS.join(', ')}`);
  }

  return { valid: errors.length === 0, errors };
}
