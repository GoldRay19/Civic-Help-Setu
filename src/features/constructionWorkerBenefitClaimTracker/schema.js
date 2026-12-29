/**
 * @file schema.js
 * @description Strict schema validation for official BOCW source records, ISO dates,
 * official HTTPS URLs, and allowed domain hosts (#6944).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'conflicting',
  'incomplete',
  'unavailable',
  'outdated',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const ALLOWED_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const ALLOWED_NON_GOV_STATE_HOSTS = Object.freeze([
  'mahabocw.in',
  'upbocw.in',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_url',
  'authority_change',
  'rule_version',
  'conflicting_guidance',
  'accessibility_issue',
  'privacy_concern',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isOfficialUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (host.endsWith('.gov.in') || host.endsWith('.nic.in')) return true;
    return ALLOWED_NON_GOV_STATE_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['record must be a plain object'] };
  }

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion', 'summary']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`${field} is required`);
    }
  }

  if (!ALLOWED_TIERS.includes(record.tier)) {
    errors.push(`tier must be one of: ${ALLOWED_TIERS.join(', ')}`);
  }

  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${ALLOWED_FRESHNESS_STATES.join(', ')}`);
  }

  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`dataKind must be one of: ${ALLOWED_DATA_KINDS.join(', ')}`);
  }

  if (record.sourceUrl !== null) {
    if (!isOfficialUrl(record.sourceUrl)) {
      errors.push('sourceUrl must be an HTTPS official .gov.in, .nic.in, or allow-listed state board URL');
    }
  } else if (record.freshnessState !== 'unavailable') {
    errors.push('sourceUrl may be null only when freshnessState is unavailable');
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD calendar date');
  }

  if (record.publishedAt !== null && record.publishedAt !== undefined) {
    if (!isValidIsoDate(record.publishedAt)) {
      errors.push('publishedAt must be null or a valid YYYY-MM-DD date');
    } else if (isValidIsoDate(record.lastVerifiedAt) && record.publishedAt > record.lastVerifiedAt) {
      errors.push('publishedAt cannot be after lastVerifiedAt');
    }
  }

  if (record.effectiveDate !== null && record.effectiveDate !== undefined) {
    if (!isValidIsoDate(record.effectiveDate)) {
      errors.push('effectiveDate must be null or a valid YYYY-MM-DD date');
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateCatalogSources(sources) {
  if (!Array.isArray(sources)) {
    return { valid: false, errors: [{ id: 'catalog', errors: ['sources must be an array'] }] };
  }
  const seen = new Set();
  const failures = [];
  for (const source of sources) {
    const res = validateSourceRecord(source);
    const localErrors = [...res.errors];
    if (source?.id) {
      if (seen.has(source.id)) {
        localErrors.push('duplicate source id');
      }
      seen.add(source.id);
    }
    if (localErrors.length > 0) {
      failures.push({ id: source?.id || 'unknown', errors: localErrors });
    }
  }
  return { valid: failures.length === 0, errors: failures };
}

export function validateDecisionInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Input state must be an object'] };
  }
  if (input.workedDaysLast12Months !== undefined && input.workedDaysLast12Months !== '') {
    const num = Number(input.workedDaysLast12Months);
    if (!Number.isFinite(num) || num < 0 || num > 366 || !Number.isInteger(num)) {
      errors.push('Worked days must be a whole number between 0 and 366.');
    }
  }
  if (input.workerAge !== undefined && input.workerAge !== '') {
    const age = Number(input.workerAge);
    if (!Number.isFinite(age) || age < 14 || age > 100 || !Number.isInteger(age)) {
      errors.push('Age must be a whole number between 14 and 100.');
    }
  }
  if (input.lastRenewalDate && !isValidIsoDate(input.lastRenewalDate)) {
    errors.push('Last renewal date must be a valid YYYY-MM-DD date.');
  }
  if (input.claimSubmittedDate && !isValidIsoDate(input.claimSubmittedDate)) {
    errors.push('Claim submission date must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}
