/**
 * @file schema.js
 * @description Enums, strict HTTPS official-host allowlist, date parser,
 * and input validators for the Forest Rights Claim Status and Gram Sabha
 * Documentation Guide (#7319).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  EDITORIAL_EXPLANATION: 'editorial_explanation',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const DATA_QUALITY_STATUSES = Object.freeze([
  'complete',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'expired',
  'superseded',
]);

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'sub_division',
  'local_body',
]);

export const CLAIM_TYPES = Object.freeze([
  { id: 'ifr', form: 'Form A', label: 'Individual Forest Rights (IFR)' },
  { id: 'cfr', form: 'Form B', label: 'Community Forest Rights (CFR)' },
  { id: 'cfrr', form: 'Form C', label: 'Community Forest Resource Rights (CFRR)' },
  { id: 'habitat', form: 'Rule 12B', label: 'PVTG Habitat & Community Tenure Rights' },
]);

export const CLAIMANT_CATEGORIES = Object.freeze([
  { id: 'fdst', label: 'Forest Dwelling Scheduled Tribe (FDST)' },
  { id: 'otfd', label: 'Other Traditional Forest Dweller (OTFD — 75 yrs / 3 generations)' },
  { id: 'pvtg', label: 'Particularly Vulnerable Tribal Group (PVTG)' },
]);

export const CLAIM_STAGES = Object.freeze([
  'preparing',
  'gram_sabha_filed',
  'frc_verification',
  'gs_resolution_passed',
  'sdlc_review',
  'dlc_review',
  'approved_title_pending',
  'remanded',
  'rejected_sdlc',
  'rejected_dlc',
  'unknown',
]);

export const REJECTION_REASONS = Object.freeze([
  'insufficient_evidence',
  'missing_gs_resolution',
  'otfd_75yr_dispute',
  'boundary_or_map_mismatch',
  'forest_dept_objection',
  'lack_of_reasoned_order',
  'quorum_or_notice_defect',
  'not_stated',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'broken_link',
  'outdated_rule',
  'expired_circular',
  'wrong_authority',
  'conflicting_state_note',
  'missing_state_portal',
  'translation_issue',
  'accessibility_issue',
  'other',
]);

export const UI_STATES = Object.freeze([
  'ready',
  'loading',
  'empty',
  'error',
]);

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi', 'mr']);

/**
 * Strict allowlist of official Indian government hosts permitted in
 * AUTHORITATIVE_SOURCES and user-suggested correction URLs.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'tribal.nic.in',
  'forestrights.tribal.gov.in',
  'indiacode.gov.in',
  'panchayat.gov.in',
  'nalsa.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'tribal.odisha.gov.in',
  'stsc.odisha.gov.in',
  'tribal.maharashtra.gov.in',
  'maharashtra.gov.in',
  'tribal.cg.gov.in',
  'cgstate.gov.in',
  'jharkhand.gov.in',
  'tribal.mp.gov.in',
  'mp.gov.in',
  'tribal.gujarat.gov.in',
  'telangana.gov.in',
  'stdd.kerala.gov.in',
  'kerala.gov.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CLAIM_TYPE_IDS = new Set(CLAIM_TYPES.map((c) => c.id));
const CLAIMANT_IDS = new Set(CLAIMANT_CATEGORIES.map((c) => c.id));
const STAGE_IDS = new Set(CLAIM_STAGES);
const REASON_IDS = new Set(REJECTION_REASONS);
const QUALITY_SET = new Set(DATA_QUALITY_STATUSES);
const TIER_SET = new Set(AUTHORITY_TIERS);
const CORRECTION_SET = new Set(CORRECTION_CATEGORIES);

/**
 * Parses a strict YYYY-MM-DD calendar date into a UTC Date, or returns null.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Returns true if the hostname matches an allowed official domain (exact or subdomain).
 */
export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string' || !hostname.trim()) return false;
  const host = hostname.trim().toLowerCase();
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}

/**
 * Validates that a URL is HTTPS (no credentials), passes safeHttpUrl, and targets
 * an allowed official Indian government host. Returns normalized href or null.
 */
export function validateOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') return null;
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return null;
    if (!isAllowedOfficialHost(parsed.hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Checks whether a string is a valid non-empty identifier inside a state/source catalog.
 */
export function validateSelection(selection, validStateIds = new Set()) {
  const errors = [];
  const raw = selection && typeof selection === 'object' ? selection : {};
  const stateId = typeof raw.stateId === 'string' ? raw.stateId.trim() : '';
  const claimType = typeof raw.claimType === 'string' ? raw.claimType.trim() : '';
  const claimantCategory =
    typeof raw.claimantCategory === 'string' ? raw.claimantCategory.trim() : '';
  const stage = typeof raw.stage === 'string' ? raw.stage.trim() : '';
  const rejectionReason =
    typeof raw.rejectionReason === 'string' ? raw.rejectionReason.trim() : 'not_stated';

  if (validStateIds.size > 0 && !validStateIds.has(stateId)) {
    errors.push({ field: 'stateId', message: 'Select a valid state/UT or the fallback option.' });
  }
  if (!CLAIM_TYPE_IDS.has(claimType)) {
    errors.push({ field: 'claimType', message: 'Select a valid Forest Rights claim type.' });
  }
  if (!CLAIMANT_IDS.has(claimantCategory)) {
    errors.push({ field: 'claimantCategory', message: 'Select a valid claimant category.' });
  }
  if (!STAGE_IDS.has(stage)) {
    errors.push({ field: 'stage', message: 'Select a valid claim stage.' });
  }
  if (!REASON_IDS.has(rejectionReason)) {
    errors.push({ field: 'rejectionReason', message: 'Select a valid rejection or review reason.' });
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      stateId,
      claimType,
      claimantCategory,
      stage,
      rejectionReason,
    },
  };
}

/**
 * Validates an authoritative source record for provenance and schema integrity.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing source title.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!TIER_SET.has(record.authorityTier)) errors.push(`Invalid authorityTier: ${record.authorityTier}`);
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (record.dataKind !== DATA_KINDS.OFFICIAL_REFERENCE) {
    errors.push('Authoritative source must have dataKind=official_reference.');
  }
  if (!QUALITY_SET.has(record.dataQuality)) {
    errors.push(`Invalid dataQuality: ${record.dataQuality}`);
  }
  if (record.sourceUrl !== null && !validateOfficialUrl(record.sourceUrl)) {
    errors.push(`Invalid or non-official sourceUrl: ${record.sourceUrl}`);
  }
  for (const field of ['publicationDate', 'effectiveDate', 'lastVerifiedDate']) {
    if (record[field] !== null && record[field] !== undefined && !parseIsoDate(record[field])) {
      errors.push(`Invalid ${field}: ${record[field]}`);
    }
  }
  if (
    record.reviewCycleDays !== null &&
    (typeof record.reviewCycleDays !== 'number' || !Number.isFinite(record.reviewCycleDays) || record.reviewCycleDays <= 0)
  ) {
    errors.push(`Invalid reviewCycleDays: ${record.reviewCycleDays}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local petition/appeal window estimator input.
 */
export function validateAppealInput(input = {}, todayIso = null) {
  const errors = {};
  const receiptDateRaw = typeof input.receiptDate === 'string' ? input.receiptDate.trim() : '';
  const stage = typeof input.stage === 'string' ? input.stage.trim() : '';

  if (stage !== 'rejected_sdlc' && stage !== 'rejected_dlc') {
    errors.stage = 'Select an SDLC or DLC rejection stage to calculate the 60-day petition window.';
  }

  const parsedReceipt = parseIsoDate(receiptDateRaw);
  if (!receiptDateRaw) {
    errors.receiptDate = 'Enter the date the written rejection order was received (YYYY-MM-DD).';
  } else if (!parsedReceipt) {
    errors.receiptDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  } else if (todayIso) {
    const parsedToday = parseIsoDate(todayIso);
    if (parsedToday && parsedReceipt.getTime() > parsedToday.getTime()) {
      errors.receiptDate = 'Order receipt date cannot be in the future.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedReceipt,
  };
}

/**
 * Validates the offline source-correction report draft form.
 */
export function validateCorrectionDraft(input = {}) {
  const errors = {};
  const sourceId = sanitizePlainText(input.sourceId || '', { max: 100, multiline: false });
  const category = sanitizePlainText(input.category || '', { max: 60, multiline: false });
  const suggestedUrlRaw = typeof input.suggestedUrl === 'string' ? input.suggestedUrl.trim() : '';
  const description = sanitizePlainText(input.description || '', { max: 1500, multiline: true });

  if (!sourceId) {
    errors.sourceId = 'Choose the official source record that needs attention.';
  }
  if (!CORRECTION_SET.has(category)) {
    errors.category = 'Choose a valid issue category.';
  }
  if (suggestedUrlRaw && !validateOfficialUrl(suggestedUrlRaw)) {
    errors.suggestedUrl =
      'Only HTTPS URLs on official allowlisted .gov.in or .nic.in domains are accepted (or leave blank).';
  }
  if (description.length < 20) {
    errors.description = 'Describe what looks outdated, broken, or conflicting (at least 20 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      sourceId,
      category,
      suggestedUrl: suggestedUrlRaw ? validateOfficialUrl(suggestedUrlRaw) : '',
      description,
    },
  };
}
