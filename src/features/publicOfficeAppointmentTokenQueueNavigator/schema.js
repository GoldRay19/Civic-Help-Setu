/**
 * @file schema.js
 * @description Strict validation schemas for ISO dates, official HTTPS
 * .gov.in / .nic.in URLs, live queue feed verification, catalog source records,
 * and local correction/follow-up reports (#7336).
 */

import {
  CORRECTION_ISSUE_TYPES,
  MAX_LIVE_FEED_AGE_MINUTES,
} from './catalog.js';
import {
  detectSensitiveData,
  safeHttpUrl,
  sanitizePlainText,
} from './privacy.js';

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

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion', 'topic', 'summary']) {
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

export function validateNonNegativeFiniteNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (value < 0) return false;
  return true;
}

export function validateLiveFeedPayload(feed, { nowIso, maxAgeMinutes = MAX_LIVE_FEED_AGE_MINUTES } = {}) {
  const reasons = [];
  if (!feed || typeof feed !== 'object') {
    return { valid: false, reasons: ['No live authority queue feed connected.'], ageMinutes: null };
  }

  if (feed.authorityLive !== true) {
    reasons.push('Feed is not marked as an authority-controlled live source.');
  }

  if (feed.connected !== true) {
    reasons.push('Feed is currently disconnected or unavailable.');
  }

  if (!isOfficialHttpsUrl(feed.sourceUrl)) {
    reasons.push('Feed sourceUrl must be an HTTPS .gov.in or .nic.in address.');
  }

  const fetchedMs = Date.parse(feed.fetchedAt);
  const nowMs = Date.parse(nowIso || feed.nowIso || '');
  let ageMinutes = null;

  if (!Number.isFinite(fetchedMs) || !Number.isFinite(nowMs)) {
    reasons.push('Feed timestamp or reference clock is invalid or missing.');
  } else {
    ageMinutes = (nowMs - fetchedMs) / 60000;
    if (ageMinutes < 0) {
      reasons.push('Feed timestamp is in the future and cannot be trusted.');
    } else if (ageMinutes > maxAgeMinutes) {
      reasons.push(`Feed is stale (${Math.round(ageMinutes)} min old; max ${maxAgeMinutes} min).`);
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
    ageMinutes: ageMinutes === null ? null : Math.round(ageMinutes * 10) / 10,
  };
}

export function validateCorrectionReport(input = {}) {
  const errors = [];
  const allowedIssueIds = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

  const issueType = sanitizePlainText(input.issueType || '', { max: 60, multiline: false });
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 120, multiline: false });
  const officeType = sanitizePlainText(input.officeType || '', { max: 120, multiline: false });
  const sourceUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const summary = sanitizePlainText(input.summary || '', { max: 1000, multiline: true });

  if (!allowedIssueIds.has(issueType)) {
    errors.push('Please select a valid correction issue type.');
  }

  if (jurisdiction.length < 2) {
    errors.push('Please specify the affected State, UT, or District.');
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

  const jurisdictionSensitivity = detectSensitiveData(jurisdiction);
  if (jurisdictionSensitivity.hasSensitive) {
    errors.push('Remove personal identifiers from the jurisdiction field.');
  }

  const officeSensitivity = detectSensitiveData(officeType);
  if (officeSensitivity.hasSensitive) {
    errors.push('Remove personal identifiers from the office type field.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      issueType,
      jurisdiction,
      officeType,
      sourceUrl: sourceUrl || '',
      summary,
    },
  };
}
