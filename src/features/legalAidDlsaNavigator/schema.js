/**
 * @file schema.js
 * @description Validation schemas for source records, admin maintenance drafts,
 * local application progress notes, and citizen correction reports (#7309).
 */

import { DATA_KINDS, FRESHNESS_STATES } from './catalog.js';
import { isOfficialGovUrl } from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = 1;
export const MAX_LOCAL_NOTES = 25;
export const MAX_ADMIN_DRAFTS = 20;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIER_VALUES = new Set(['national', 'state', 'district', 'taluk']);
const CORRECTION_TYPES = new Set([
  'outdated_url',
  'authority_change',
  'income_or_fee_update',
  'conflicting_guidance',
  'missing_district',
  'accessibility_or_privacy',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value.trim();
}

/**
 * Validates an official source / authority record (used by catalog tests and
 * the administrator source-maintenance draft workflow).
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  const id = sanitizePlainText(record.id || '', { max: 80, multiline: false });
  if (!id || !/^[a-z0-9-]+$/.test(id)) {
    errors.push('Record ID must use lowercase letters, numbers, and hyphens only.');
  }

  const title = sanitizePlainText(record.title || '', { max: 160, multiline: false });
  if (title.length < 5) {
    errors.push('Title must be at least 5 characters.');
  }

  const authority = sanitizePlainText(record.authority || '', { max: 160, multiline: false });
  if (authority.length < 3) {
    errors.push('Authority name is required.');
  }

  const jurisdiction = sanitizePlainText(record.jurisdiction || '', { max: 120, multiline: false });
  if (jurisdiction.length < 2) {
    errors.push('Jurisdiction is required (e.g., All India, Maharashtra, Karnataka).');
  }

  if (!TIER_VALUES.has(record.tier)) {
    errors.push('Tier must be one of: national, state, district, taluk.');
  }

  if (!isOfficialGovUrl(record.sourceUrl || '')) {
    errors.push('Official source URL must use HTTPS on a .gov.in or .nic.in domain.');
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('Last verified date must be a valid YYYY-MM-DD ISO date.');
  }

  const ruleVersion = sanitizePlainText(record.ruleVersion || '', { max: 60, multiline: false });
  if (!ruleVersion) {
    errors.push('Rule version identifier is required.');
  }

  if (!FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Freshness state must be one of: ${FRESHNESS_STATES.join(', ')}.`);
  }

  if (!DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Data kind must be one of: ${DATA_KINDS.join(', ')}.`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Strips any disallowed file/upload keys from untrusted draft payloads.
 */
export function stripUploadKeys(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  const blocked = new Set(['file', 'files', 'upload', 'attachment', 'attachments', 'blob', 'base64', 'dataUrl']);
  const out = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!blocked.has(key)) out[key] = value;
  }
  return out;
}

/**
 * Validates a citizen local follow-up note before saving to local storage.
 */
export function validateProgressNoteInput(input) {
  const errors = [];
  const label = sanitizePlainText(input?.label || '', { max: 80, multiline: false });
  const stageId = sanitizePlainText(input?.stageId || '', { max: 50, multiline: false });
  const noteText = sanitizePlainText(input?.noteText || '', { max: 600, multiline: true });
  const nextFollowUpDate = (input?.nextFollowUpDate || '').trim();

  if (label.length < 3) {
    errors.push('Short label must be at least 3 characters (do not include real names or case numbers).');
  }
  if (!stageId) {
    errors.push('Select an application progress stage.');
  }
  if (noteText.length < 5) {
    errors.push('Add a brief non-sensitive note (at least 5 characters).');
  }
  if (nextFollowUpDate && !isValidIsoDate(nextFollowUpDate)) {
    errors.push('Optional reminder date must be a valid YYYY-MM-DD date.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen/reviewer correction report input.
 */
export function validateCorrectionInput(input) {
  const errors = [];
  const issueType = sanitizePlainText(input?.issueType || '', { max: 50, multiline: false });
  const geography = sanitizePlainText(input?.geography || '', { max: 100, multiline: false });
  const officialUrl = (input?.officialUrl || '').trim();
  const summary = sanitizePlainText(input?.summary || '', { max: 600, multiline: true });

  if (!CORRECTION_TYPES.has(issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  if (geography.length < 2) {
    errors.push('Enter the affected state, UT, or district.');
  }
  if (officialUrl && !isOfficialGovUrl(officialUrl)) {
    errors.push('Optional official URL must use HTTPS on a .gov.in or .nic.in domain.');
  }
  if (summary.length < 15) {
    errors.push('Summary must be at least 15 characters without personal data.');
  }

  return { valid: errors.length === 0, errors };
}

export const CORRECTION_TYPE_OPTIONS = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated official URL' },
  { id: 'authority_change', label: 'DLSA/SLSA office address or jurisdiction changed' },
  { id: 'income_or_fee_update', label: 'New official income ceiling / fee notification' },
  { id: 'conflicting_guidance', label: 'Conflicting guidance across official portals' },
  { id: 'missing_district', label: 'Missing state/UT or district listing' },
  { id: 'accessibility_or_privacy', label: 'Accessibility or privacy concern' },
]);
