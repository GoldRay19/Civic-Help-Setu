/**
 * Schema validators for Fire Safety Certificate Verification and Building
 * Complaint Navigator (#7324).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'outdated',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Accepts only clean HTTPS URLs hosted on `.gov.in` or `.nic.in` without
 * embedded credentials, query tokens, or fragments.
 */
export function isCleanOfficialGovUrl(rawUrl) {
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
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
  if (!sanitizePlainText(record.id, { max: 80 })) errors.push('Missing source id.');
  if (!sanitizePlainText(record.title, { max: 160 })) errors.push('Missing source title.');
  if (!sanitizePlainText(record.authority, { max: 160 })) errors.push('Missing issuing authority.');
  if (!sanitizePlainText(record.geography, { max: 160 })) errors.push('Missing geography scope.');
  if (!sanitizePlainText(record.ruleVersion, { max: 80 })) errors.push('Missing ruleVersion.');

  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  if (!isCleanOfficialGovUrl(record.sourceUrl)) {
    errors.push(`sourceUrl must be a clean HTTPS .gov.in or .nic.in URL without query/fragment.`);
  }
  if (record.lastVerifiedAt !== null && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`lastVerifiedAt must be a valid YYYY-MM-DD date or null.`);
  }
  if (record.freshnessState === 'verified' && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('Verified sources require a valid lastVerifiedAt date.');
  }
  if (record.liveIntegration === true) {
    errors.push('Civic Help Setu navigator records must not claim liveIntegration: true.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateSourceUpdateInput(payload) {
  const errors = {};
  const issueType = sanitizePlainText(payload?.issueType || '', { max: 60 });
  const geography = sanitizePlainText(payload?.geography || '', { max: 120 });
  const officialUrl = sanitizePlainText(payload?.officialUrl || '', { max: 300 });
  const summary = sanitizePlainText(payload?.summary || '', { max: 1000 });

  if (!issueType) errors.issueType = 'Select an issue category.';
  if (geography.length < 2) errors.geography = 'Enter a state, district, or city (at least 2 characters).';
  if (officialUrl && !isCleanOfficialGovUrl(officialUrl)) {
    errors.officialUrl = 'Provide a clean HTTPS .gov.in or .nic.in URL with no query parameters or leave blank.';
  }
  if (summary.length < 15) {
    errors.summary = 'Provide a factual description of at least 15 characters.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: { issueType, geography, officialUrl, summary },
  };
}
