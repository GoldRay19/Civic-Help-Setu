/**
 * @file schema.js
 * @description Enums, strict HTTPS official-host allowlist, ISO date parser,
 * and input validators for the Public Employment Guarantee Job Card and
 * Wage Delay Resolution Guide (#7299).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DEFAULT_REFERENCE_DATE = '2026-12-29';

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
  'block',
  'local_body',
]);

export const WORKFLOW_TRACKS = Object.freeze([
  { id: 'job_card_correction', label: 'Job Card Issuance & Correction' },
  { id: 'work_demand', label: 'Work Demand & Unemployment Allowance' },
  { id: 'muster_roll', label: 'Muster-Roll (e-MR) Verification' },
  { id: 'wage_delay', label: 'Wage Delay & Compensation Complaint' },
  { id: 'social_audit', label: 'Social Audit & Grievance Channels' },
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'gram_panchayat', label: 'Gram Panchayat (GP)' },
  { id: 'block_panchayat', label: 'Block / Taluka / Mandal Office' },
  { id: 'district_office', label: 'District Programme Office / DPC' },
  { id: 'scheduled_area_pesa', label: 'Fifth Schedule / PESA Gram Sabha Area' },
]);

export const HOUSEHOLD_CATEGORIES = Object.freeze([
  { id: 'general_rural', label: 'Rural Household (Adult Manual Work)' },
  { id: 'sc_st_household', label: 'SC / ST Household' },
  { id: 'women_single_earner', label: 'Women / Single-Woman Household' },
  { id: 'pwd_elderly', label: 'Person with Disability (PwD) / Older Worker' },
  { id: 'migrant_returning', label: 'Returning Migrant Household' },
]);

export const ISSUE_REASONS = Object.freeze([
  'new_or_missing_job_card',
  'name_or_member_mismatch',
  'bank_or_abps_rejection',
  'card_withheld_or_lost',
  'work_not_given_15_days',
  'worksite_beyond_5km',
  'attendance_or_mr_missing',
  'wage_unpaid_past_15_days',
  'partial_or_wrong_measurement',
  'social_audit_no_atr',
  'other_or_unsure',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'broken_link',
  'outdated_rule',
  'expired_circular',
  'wrong_authority',
  'conflicting_state_note',
  'missing_state_portal',
  'statutory_transition',
  'translation_issue',
  'accessibility_issue',
]);

export const ADMIN_REVIEW_STATUSES = Object.freeze([
  'needs_check',
  'verified_pending_publish',
  'flagged_conflict',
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
 * AUTHORITATIVE_SOURCES and administrator correction drafts.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'nrega.dord.gov.in',
  'nrega.nic.in',
  'mnregaweb4.nic.in',
  'dord.gov.in',
  'indiacode.gov.in',
  'pib.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
  'socialaudit.kerala.gov.in',
  'nregs.kerala.gov.in',
  'tnrd.tn.gov.in',
  'pr.odisha.gov.in',
  'rural.rajasthan.gov.in',
  'maharashtra.gov.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TRACK_IDS = new Set(WORKFLOW_TRACKS.map((t) => t.id));
const LOCAL_BODY_IDS = new Set(LOCAL_BODY_TYPES.map((l) => l.id));
const HOUSEHOLD_IDS = new Set(HOUSEHOLD_CATEGORIES.map((h) => h.id));
const REASON_IDS = new Set(ISSUE_REASONS);
const QUALITY_SET = new Set(DATA_QUALITY_STATUSES);
const TIER_SET = new Set(AUTHORITY_TIERS);
const CORRECTION_SET = new Set(CORRECTION_CATEGORIES);
const ADMIN_STATUS_SET = new Set(ADMIN_REVIEW_STATUSES);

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
 * an allowlisted official Indian government host. Returns normalized href or null.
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
 * Validates citizen routing selection inputs.
 */
export function validateSelection(selection, validStateIds = new Set()) {
  const errors = [];
  const raw = selection && typeof selection === 'object' ? selection : {};
  const stateId = typeof raw.stateId === 'string' ? raw.stateId.trim() : '';
  const localBodyType = typeof raw.localBodyType === 'string' ? raw.localBodyType.trim() : '';
  const track = typeof raw.track === 'string' ? raw.track.trim() : '';
  const householdCategory =
    typeof raw.householdCategory === 'string' ? raw.householdCategory.trim() : '';
  const issueReason =
    typeof raw.issueReason === 'string' ? raw.issueReason.trim() : 'other_or_unsure';

  if (validStateIds.size > 0 && !validStateIds.has(stateId)) {
    errors.push({ field: 'stateId', message: 'Select a valid state/UT or fallback jurisdiction.' });
  }
  if (!LOCAL_BODY_IDS.has(localBodyType)) {
    errors.push({ field: 'localBodyType', message: 'Select a valid local body or office level.' });
  }
  if (!TRACK_IDS.has(track)) {
    errors.push({ field: 'track', message: 'Select a valid employment guarantee workflow track.' });
  }
  if (!HOUSEHOLD_IDS.has(householdCategory)) {
    errors.push({ field: 'householdCategory', message: 'Select a valid household category.' });
  }
  if (!REASON_IDS.has(issueReason)) {
    errors.push({ field: 'issueReason', message: 'Select a valid issue reason.' });
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      stateId,
      localBodyType,
      track,
      householdCategory,
      issueReason,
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
    (typeof record.reviewCycleDays !== 'number' ||
      !Number.isFinite(record.reviewCycleDays) ||
      record.reviewCycleDays <= 0)
  ) {
    errors.push(`Invalid reviewCycleDays: ${record.reviewCycleDays}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates inputs for the 15-day work-demand deadline estimator.
 */
export function validateWorkDemandInput(input = {}, todayIso = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  const applicationDateRaw =
    typeof input.applicationDate === 'string' ? input.applicationDate.trim() : '';
  const parsedApplication = parseIsoDate(applicationDateRaw);

  if (!applicationDateRaw) {
    errors.applicationDate = 'Enter the date written work demand was submitted (YYYY-MM-DD).';
  } else if (!parsedApplication) {
    errors.applicationDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  } else if (todayIso) {
    const parsedToday = parseIsoDate(todayIso);
    if (parsedToday && parsedApplication.getTime() > parsedToday.getTime()) {
      errors.applicationDate = 'Application date cannot be in the future.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedApplication,
  };
}

/**
 * Validates inputs for the 15-day wage delay & 0.05%/day indicative compensation estimator.
 */
export function validateWageDelayInput(input = {}, todayIso = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  const mrClosureRaw = typeof input.mrClosureDate === 'string' ? input.mrClosureDate.trim() : '';
  const paymentRaw = typeof input.paymentDate === 'string' ? input.paymentDate.trim() : '';
  const unpaidRaw =
    typeof input.unpaidAmount === 'number'
      ? String(input.unpaidAmount)
      : typeof input.unpaidAmount === 'string'
        ? input.unpaidAmount.trim()
        : '';

  const parsedClosure = parseIsoDate(mrClosureRaw);
  const parsedToday = parseIsoDate(todayIso);
  let parsedPayment = null;

  if (!mrClosureRaw) {
    errors.mrClosureDate = 'Enter the muster-roll closure date (YYYY-MM-DD).';
  } else if (!parsedClosure) {
    errors.mrClosureDate = 'Use a valid calendar date in YYYY-MM-DD format.';
  } else if (parsedToday && parsedClosure.getTime() > parsedToday.getTime()) {
    errors.mrClosureDate = 'Muster-roll closure date cannot be in the future.';
  }

  if (paymentRaw) {
    parsedPayment = parseIsoDate(paymentRaw);
    if (!parsedPayment) {
      errors.paymentDate = 'Use a valid payment date in YYYY-MM-DD format, or leave blank if unpaid.';
    } else if (parsedClosure && parsedPayment.getTime() < parsedClosure.getTime()) {
      errors.paymentDate = 'Payment date cannot be earlier than muster-roll closure date.';
    } else if (parsedToday && parsedPayment.getTime() > parsedToday.getTime()) {
      errors.paymentDate = 'Payment date cannot be in the future.';
    }
  }

  const parsedAmount = unpaidRaw === '' ? NaN : Number(unpaidRaw);
  if (!unpaidRaw) {
    errors.unpaidAmount = 'Enter the unpaid wage amount in INR to estimate indicative compensation.';
  } else if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    errors.unpaidAmount = 'Unpaid wage amount must be a positive number greater than 0.';
  } else if (parsedAmount > 500000) {
    errors.unpaidAmount = 'Enter a single-claim wage amount of ₹5,00,000 or less for this estimator.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedClosure,
    parsedPayment,
    amount: Number.isFinite(parsedAmount) ? parsedAmount : 0,
  };
}

/**
 * Validates the offline administrator source-update / correction draft form.
 */
export function validateAdminDraft(input = {}) {
  const errors = {};
  const sourceId = sanitizePlainText(input.sourceId || '', { max: 100, multiline: false });
  const category = sanitizePlainText(input.category || '', { max: 60, multiline: false });
  const reviewStatus = sanitizePlainText(input.reviewStatus || 'needs_check', {
    max: 40,
    multiline: false,
  });
  const suggestedUrlRaw = typeof input.suggestedUrl === 'string' ? input.suggestedUrl.trim() : '';
  const verifiedDateRaw = typeof input.verifiedDate === 'string' ? input.verifiedDate.trim() : '';
  const description = sanitizePlainText(input.description || '', { max: 1500, multiline: true });

  if (!sourceId) {
    errors.sourceId = 'Choose the official source record that needs maintenance.';
  }
  if (!CORRECTION_SET.has(category)) {
    errors.category = 'Choose a valid maintenance category.';
  }
  if (!ADMIN_STATUS_SET.has(reviewStatus)) {
    errors.reviewStatus = 'Choose a valid review status.';
  }
  if (suggestedUrlRaw && !validateOfficialUrl(suggestedUrlRaw)) {
    errors.suggestedUrl =
      'Only HTTPS URLs on allowlisted official .gov.in or .nic.in domains are accepted (or leave blank).';
  }
  if (verifiedDateRaw && !parseIsoDate(verifiedDateRaw)) {
    errors.verifiedDate = 'Enter a valid ISO verification date (YYYY-MM-DD) or leave blank.';
  }
  if (description.length < 20) {
    errors.description = 'Describe the rule update, conflict, or broken link (at least 20 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned: {
      sourceId,
      category,
      reviewStatus,
      suggestedUrl: suggestedUrlRaw ? validateOfficialUrl(suggestedUrlRaw) : '',
      verifiedDate: verifiedDateRaw,
      description,
    },
  };
}
