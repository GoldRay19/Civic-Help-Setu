/**
 * @file schema.js
 * @description Strict validators for ISO dates, official HTTPS .gov.in/.nic.in
 * URLs, source catalog entries, local follow-up history entries, and unsent
 * correction report drafts (#7327).
 */

import {
  COMPLAINT_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  FOLLOW_UP_STATUSES,
  JURISDICTION_PROFILES,
} from './catalog.js';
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

  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion', 'tier']) {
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

export function validateFollowUpInput(input = {}) {
  const errors = [];
  const allowedStatuses = new Set(FOLLOW_UP_STATUSES.map((s) => s.id));
  const allowedCategories = new Set(COMPLAINT_CATEGORIES.map((c) => c.id));
  const allowedJurisdictions = new Set(JURISDICTION_PROFILES.map((j) => j.id));

  const actionDate = typeof input.actionDate === 'string' ? input.actionDate.trim() : '';
  const statusId = sanitizePlainText(input.statusId || '', { max: 40, multiline: false });
  const categoryId = sanitizePlainText(input.categoryId || '', { max: 40, multiline: false });
  const jurisdictionId = sanitizePlainText(input.jurisdictionId || '', { max: 40, multiline: false });
  const facilityLabel = sanitizePlainText(input.facilityLabel || '', { max: 120, multiline: false });
  const channelNote = sanitizePlainText(input.channelNote || '', { max: 120, multiline: false });
  const note = sanitizePlainText(input.note || '', { max: 500, multiline: true });

  if (!isValidIsoDate(actionDate)) {
    errors.push('Enter a valid date (YYYY-MM-DD) for the follow-up entry.');
  }

  if (!allowedStatuses.has(statusId)) {
    errors.push('Select a valid follow-up status.');
  }

  if (!allowedCategories.has(categoryId)) {
    errors.push('Select a valid issue category.');
  }

  if (!allowedJurisdictions.has(jurisdictionId)) {
    errors.push('Select a valid city or jurisdiction profile.');
  }

  if (facilityLabel.length < 3) {
    errors.push('Add a brief non-personal facility landmark (at least 3 characters).');
  }

  if (note.length < 10) {
    errors.push('Describe the observed issue or follow-up step in at least 10 characters.');
  }

  const labelSensitivity = detectSensitiveData(facilityLabel);
  if (labelSensitivity.hasSensitive) {
    errors.push(
      `Remove sensitive data from facility landmark (${labelSensitivity.categories.join(', ')} detected; value not echoed).`
    );
  }

  const channelSensitivity = detectSensitiveData(channelNote);
  if (channelSensitivity.hasSensitive) {
    errors.push(
      `Remove sensitive data from channel note (${channelSensitivity.categories.join(', ')} detected; value not echoed).`
    );
  }

  const noteSensitivity = detectSensitiveData(note);
  if (noteSensitivity.hasSensitive) {
    errors.push(
      `Remove sensitive data from follow-up note (${noteSensitivity.categories.join(', ')} detected; value not echoed).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      actionDate,
      statusId,
      categoryId,
      jurisdictionId,
      facilityLabel,
      channelNote,
      note,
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
    errors.push('Please specify the affected City, ULB, Ward, or State.');
  }

  if (sourceUrl && !isOfficialHttpsUrl(sourceUrl)) {
    errors.push('If provided, the reference URL must be an HTTPS .gov.in or .nic.in address.');
  }

  if (summary.length < 15) {
    errors.push('Please describe the issue in at least 15 characters.');
  }

  const geoSensitivity = detectSensitiveData(geography);
  if (geoSensitivity.hasSensitive) {
    errors.push('Remove personal identifiers from the geography field.');
  }

  const summarySensitivity = detectSensitiveData(summary);
  if (summarySensitivity.hasSensitive) {
    errors.push(
      `Remove sensitive information before generating a draft (${summarySensitivity.categories.join(', ')} detected; value not echoed).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { issueType, geography, sourceUrl: sourceUrl || '', summary },
  };
}
