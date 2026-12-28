/**
 * @file schema.js
 * @description Strict validators for ISO dates, official HTTPS `.gov.in` /
 * `.nic.in` URLs, source catalog entries, public asset references, local
 * report drafts, and correction reports (#7332).
 */

import {
  CORRECTION_ISSUE_TYPES,
  ISSUE_CATEGORIES,
  LOCAL_STATUS_OPTIONS,
  ROAD_OWNERSHIP_TIERS,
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
const OFFICIAL_DOMAIN_RE = /(?:^|\.)(?:gov\.in|nic\.in|kmcgov\.in)$/i;
const PUBLIC_ASSET_REF_RE = /^[A-Z0-9][A-Z0-9/_-]{2,27}$/i;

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
    errors.push('sourceUrl must be a valid HTTPS official domain (.gov.in, .nic.in, or kmcgov.in) URL.');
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

export function normalizeAssetRef(raw = '') {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

export function validateAssetRef(raw = '') {
  const cleaned = sanitizePlainText(raw, { max: 60, multiline: false });
  if (!cleaned) {
    return { valid: true, normalized: '', errors: [] };
  }

  const sensitivity = detectSensitiveData(cleaned);
  if (sensitivity.hasSensitive) {
    return {
      valid: false,
      normalized: '',
      errors: [
        `Asset reference appears to contain sensitive data (${sensitivity.categories.join(', ')}). Enter only a public pole or feeder stencil code.`,
      ],
    };
  }

  const normalized = normalizeAssetRef(cleaned);
  if (!PUBLIC_ASSET_REF_RE.test(normalized)) {
    return {
      valid: false,
      normalized: '',
      errors: [
        'Use 3–28 letters, digits, hyphens, slashes, or underscores for the public pole/feeder ID (for example: W12-P04 or FEEDER-F7).',
      ],
    };
  }

  return { valid: true, normalized, errors: [] };
}

export function validateReportDraft(input = {}) {
  const errors = [];
  const validCategories = new Set(ISSUE_CATEGORIES.map((c) => c.id));
  const validOwnership = new Set(ROAD_OWNERSHIP_TIERS.map((r) => r.id));
  const validStatuses = new Set(LOCAL_STATUS_OPTIONS.map((s) => s.id));

  const issueCategoryId = sanitizePlainText(input.issueCategoryId || '', { max: 60, multiline: false });
  const ownershipId = sanitizePlainText(input.ownershipId || 'municipal_ulb', { max: 60, multiline: false });
  const ward = sanitizePlainText(input.ward || '', { max: 60, multiline: false });
  const corridor = sanitizePlainText(input.corridor || '', { max: 160, multiline: false });
  const notes = sanitizePlainText(input.notes || '', { max: 600, multiline: true });
  const statusId = sanitizePlainText(input.statusId || 'draft_prepared', { max: 60, multiline: false });

  if (!validCategories.has(issueCategoryId)) {
    errors.push('Select a valid streetlight outage or hazard category.');
  }
  if (!validOwnership.has(ownershipId)) {
    errors.push('Select a valid road or asset ownership option.');
  }
  if (!validStatuses.has(statusId)) {
    errors.push('Select a valid local tracking status.');
  }

  const assetCheck = validateAssetRef(input.assetRef || '');
  if (!assetCheck.valid) {
    errors.push(...assetCheck.errors);
  }

  if (corridor.length < 5 && !assetCheck.normalized) {
    errors.push('Provide either a public pole/feeder ID or a corridor/landmark description (at least 5 characters).');
  }

  const priorCountNum = Number(input.priorFailures ?? 0);
  if (!Number.isInteger(priorCountNum) || priorCountNum < 0 || priorCountNum > 50) {
    errors.push('Prior failure count must be a whole number between 0 and 50.');
  }

  for (const [label, value] of [
    ['ward/zone', ward],
    ['corridor description', corridor],
    ['notes', notes],
  ]) {
    const sens = detectSensitiveData(value);
    if (sens.hasSensitive) {
      errors.push(
        `Remove sensitive information from ${label} (${sens.categories.join(', ')} detected; value not echoed).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      issueCategoryId,
      ownershipId,
      assetRef: assetCheck.normalized,
      ward,
      corridor,
      priorFailures: Number.isInteger(priorCountNum) ? Math.max(0, Math.min(50, priorCountNum)) : 0,
      statusId,
      notes,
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
    errors.push('Please specify the affected city, municipality, state, or UT.');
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
