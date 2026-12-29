/**
 * @file schema.js
 * @description Strict validation schemas for dates, official HTTPS URLs, catalog provenance,
 * local preparation notes, and unsent source-update drafts (#7278).
 */

import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  isAllowedOfficialHost,
  redactPermitText,
  safeOfficialUrl,
  validateMaskedReference,
} from './privacy.js';

export const FRESHNESS_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'missing',
  'conflicting',
  'unavailable',
]);

export const DATA_KINDS = Object.freeze(['official_reference', 'illustrative_demo']);

export const ALLOWED_CATALOG_STATUSES = Object.freeze([
  'active',
  'conflicting',
  'missing',
  'unavailable',
]);

export const PERMIT_NOTE_STAGES = Object.freeze([
  'jurisdiction-eligibility',
  'professional-design',
  'submission-fee',
  'scrutiny-queries',
  'revised-drawings',
  'sanction-commencement',
  'stage-inspections',
  'completion-occupancy',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates a YYYY-MM-DD calendar date (rejects e.g. 2026-02-30).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Parses a valid ISO date into UTC epoch days for deterministic date math.
 * @param {string} isoDate
 * @returns {number | null}
 */
export function toUtcDayNumber(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * Validates that a URL is HTTPS, credential-free, query/fragment-free, and on an allowlisted official host.
 * @param {unknown} rawUrl
 * @returns {{ valid: boolean, normalizedUrl: string, errors: string[] }}
 */
export function validateOfficialUrl(rawUrl) {
  const errors = [];
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, normalizedUrl: '', errors: ['Official HTTPS URL is required.'] };
  }
  const text = rawUrl.trim();
  if ([...text].some((ch) => {
    const code = ch.charCodeAt(0);
    return code <= 0x1f || code === 0x7f;
  })) {
    return { valid: false, normalizedUrl: '', errors: ['URL contains invalid control characters.'] };
  }
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    return { valid: false, normalizedUrl: '', errors: ['Enter a complete URL starting with https://.'] };
  }
  if (parsed.protocol !== 'https:') {
    errors.push('URL must use https:// (insecure http:// and other schemes are rejected).');
  }
  if (parsed.username || parsed.password) {
    errors.push('URL must not contain embedded username or password credentials.');
  }
  if (parsed.search) {
    errors.push('Remove query parameters (?...) to prevent tracking tokens or personal IDs.');
  }
  if (parsed.hash) {
    errors.push('Remove URL fragments (#...) and put section or page references in the notes field.');
  }
  if (!isAllowedOfficialHost(parsed.hostname)) {
    errors.push(
      `Host "${parsed.hostname}" is not in the allowlisted official .gov.in/.nic.in registry.`
    );
  }
  if (errors.length > 0) {
    return { valid: false, normalizedUrl: '', errors };
  }
  const normalizedUrl = safeOfficialUrl(text);
  if (!normalizedUrl) {
    return { valid: false, normalizedUrl: '', errors: ['URL failed strict official-host sanitization.'] };
  }
  return { valid: true, normalizedUrl, errors: [] };
}

/**
 * Validates an OFFICIAL_SOURCES catalog record.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const requiredStrings = ['id', 'title', 'authority', 'jurisdiction', 'ruleVersion', 'dataKind'];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }
  if (record.dataKind && !DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}.`);
  }
  const catalogStatus = record.catalogStatus || 'active';
  if (!ALLOWED_CATALOG_STATUSES.includes(catalogStatus)) {
    errors.push(`Invalid catalogStatus: ${catalogStatus}.`);
  }
  if (catalogStatus === 'missing' || catalogStatus === 'unavailable') {
    if (record.sourceUrl && record.sourceUrl.trim()) {
      const check = validateOfficialUrl(record.sourceUrl);
      if (!check.valid) errors.push(...check.errors);
    }
    if (record.lastVerifiedDate !== null && record.lastVerifiedDate !== '' && !isValidIsoDate(record.lastVerifiedDate)) {
      errors.push('lastVerifiedDate must be null or a valid YYYY-MM-DD date.');
    }
  } else {
    const urlCheck = validateOfficialUrl(record.sourceUrl);
    if (!urlCheck.valid) errors.push(...urlCheck.errors);
    if (!isValidIsoDate(record.lastVerifiedDate)) {
      errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen's strictly local preparation note before saving.
 * Never allows submission or official-approval flags to be true.
 * @param {object} rawNote
 * @returns {{ valid: boolean, errors: string[], sanitized: object | null }}
 */
export function validateLocalNoteInput(rawNote) {
  const errors = [];
  if (!rawNote || typeof rawNote !== 'object') {
    return { valid: false, errors: ['Note input must be an object.'], sanitized: null };
  }
  const title = sanitizePlainText(rawNote.title || '', { max: 100, multiline: false });
  if (title.length < 3) {
    errors.push('Enter a short note title (at least 3 characters).');
  }
  const jurisdictionId = sanitizePlainText(rawNote.jurisdictionId || '', { max: 60, multiline: false });
  if (!jurisdictionId) {
    errors.push('Select a jurisdiction before saving a local note.');
  }
  const stageId = sanitizePlainText(rawNote.stageId || '', { max: 60, multiline: false });
  if (!PERMIT_NOTE_STAGES.includes(stageId)) {
    errors.push('Select a valid workflow stage.');
  }
  const refCheck = validateMaskedReference(rawNote.maskedReference || '');
  if (!refCheck.valid) {
    errors.push(refCheck.reason);
  }
  const targetDate = sanitizePlainText(rawNote.targetDate || '', { max: 10, multiline: false });
  if (targetDate && !isValidIsoDate(targetDate)) {
    errors.push('Target reminder date must be a valid YYYY-MM-DD calendar date.');
  }
  const rawSummary = sanitizePlainText(rawNote.summary || '', { max: 800, multiline: true });
  const redactedSummary = redactPermitText(rawSummary, { max: 800, multiline: true });
  const redactionApplied = redactedSummary !== rawSummary;
  if (redactedSummary.length < 5) {
    errors.push('Enter at least 5 characters of preparation notes (avoid personal IDs or phone numbers).');
  }

  if (errors.length > 0) {
    return { valid: false, errors, sanitized: null };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      title: redactPermitText(title, { max: 100, multiline: false }),
      jurisdictionId,
      stageId,
      maskedReference: refCheck.value,
      targetDate: targetDate || '',
      summary: redactedSummary,
      redactionApplied,
      applicationSubmitted: false,
      officiallyApproved: false,
      approvalGuaranteed: false,
    },
  };
}

/**
 * Validates input for generating a LOCAL_UNSENT_DRAFT source-update record.
 * @param {object} input
 * @param {string} [referenceDate]
 * @returns {{ valid: boolean, errors: string[], normalized: object | null }}
 */
export function validateSourceUpdateInput(input, referenceDate = '2026-12-29') {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Source update form data is required.'], normalized: null };
  }
  const authority = redactPermitText(input.authority || '', { max: 140, multiline: false });
  const jurisdiction = redactPermitText(input.jurisdiction || '', { max: 120, multiline: false });
  const title = redactPermitText(input.title || '', { max: 160, multiline: false });
  const ruleVersion = redactPermitText(input.ruleVersion || '', { max: 60, multiline: false });
  const sectionOrRef = redactPermitText(input.sectionOrRef || '', { max: 240, multiline: false });
  const lastVerifiedDate = sanitizePlainText(input.lastVerifiedDate || '', { max: 10, multiline: false });
  const feeNote = redactPermitText(input.feeNote || '', { max: 240, multiline: true });

  if (authority.length < 3) errors.push('Enter the issuing government or statutory authority.');
  if (jurisdiction.length < 2) errors.push('Enter the jurisdiction scope (e.g., State, ULB, All India).');
  if (title.length < 4) errors.push('Enter a descriptive official document or portal title.');
  if (ruleVersion.length < 2) errors.push('Enter the rule, circular, or review-cycle version.');

  const urlCheck = validateOfficialUrl(input.sourceUrl || '');
  if (!urlCheck.valid) errors.push(...urlCheck.errors);

  if (!isValidIsoDate(lastVerifiedDate)) {
    errors.push('Enter a valid verification date in YYYY-MM-DD format.');
  } else {
    const checkDay = toUtcDayNumber(lastVerifiedDate);
    const refDay = toUtcDayNumber(referenceDate);
    if (checkDay !== null && refDay !== null && checkDay > refDay) {
      errors.push('Verification date cannot be in the future relative to the review date.');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      authority,
      jurisdiction,
      title,
      sourceUrl: urlCheck.normalizedUrl,
      ruleVersion,
      lastVerifiedDate,
      sectionOrRef,
      feeNote,
      dataKind: 'official_reference',
    },
  };
}
