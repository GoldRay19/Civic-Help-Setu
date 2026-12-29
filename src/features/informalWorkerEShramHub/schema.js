/**
 * @file schema.js
 * @description Strict validation schemas and normalizers for the Informal Worker
 * e-Shram Profile Correction and Benefit Discovery workflow (#7298).
 * Enforces calendar-valid ISO dates, allowlisted HTTPS official authority URLs,
 * bounded enums, and normalized shapes for citizen and local-admin states.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'eshram.gov.in',
  'register.eshram.gov.in',
  'gms.eshram.gov.in',
  'myaadhaar.uidai.gov.in',
  'uidai.gov.in',
  'csc.gov.in',
  'web.umang.gov.in',
  'epfindia.gov.in',
  'esic.gov.in',
  'labour.gov.in',
  'apps.labour.gov.in',
  'clc.gov.in',
  'indiacode.nic.in',
  'indiacode.gov.in',
  'pmjay.gov.in',
  'beneficiary.nha.gov.in',
  'pmsvanidhi.mohua.gov.in',
  'nfsa.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
  'cybercrime.gov.in',
  'services.india.gov.in',
  'labour.maharashtra.gov.in',
  'grievances.maharashtra.gov.in',
  'tnuwwb.tn.gov.in',
  'labour.tn.gov.in',
  'labour.karnataka.gov.in',
  'karbocwwb.karnataka.gov.in',
  'sevasindhu.karnataka.gov.in',
  'uplabour.gov.in',
  'labour.delhi.gov.in',
  'dbocwwb.delhi.gov.in',
  'labour.rajasthan.gov.in',
  'jankalyan.rajasthan.gov.in',
]);

export const VALID_SERVICE_TRACKS = Object.freeze([
  'registration_support',
  'profile_correction',
  'mobile_update',
  'bank_npci_update',
  'benefit_discovery',
]);

export const VALID_WORKER_CATEGORIES = Object.freeze([
  'gig_platform',
  'construction',
  'street_vendor',
  'domestic_homebased',
  'migrant_interstate',
  'agriculture_dailywage',
]);

export const VALID_JURISDICTION_CODES = Object.freeze([
  'MH',
  'TN',
  'KA',
  'UP',
  'DL',
  'RJ',
  'BR',
  'WB',
  'OTHER',
]);

export const VALID_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const VALID_FRESHNESS_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'conflicting',
  'missing',
  'expired',
  'unavailable',
]);

export const VALID_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const VALID_FOLLOWUP_CHANNELS = Object.freeze([
  'eshram_self',
  'umang_portal',
  'csc_assisted',
  'ask_uidai',
  'bank_branch',
  'state_board',
  'district_labour',
  'eshram_gms',
  'cpgrams',
  'dlsa_legal_aid',
]);

export const VALID_FOLLOWUP_STATUSES = Object.freeze([
  'prepared_local',
  'submitted_officially',
  'awaiting_upstream',
  'deficiency_raised',
  'resolved_verified',
  'escalated',
]);

export const VALID_GAP_TYPES = Object.freeze([
  'outdated_url',
  'fee_or_deadline_change',
  'authority_routing_gap',
  'conflicting_rule',
  'missing_state_detail',
  'accessibility_or_language',
  'privacy_or_safety_concern',
]);

export const VALID_GAP_STATUSES = Object.freeze([
  'open_local',
  'triaged_local',
  'needs_official_check',
  'resolved_local',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 * Rejects impossible dates like 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Checks whether a hostname matches the official HTTPS allowlist (exact or www.).
 */
export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string') return false;
  const normalized = hostname.trim().toLowerCase().replace(/^www\./, '');
  if (!normalized) return false;
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => normalized === allowed || normalized === allowed.replace(/^www\./, '')
  );
}

/**
 * Validates an official source URL: must be HTTPS, no credentials, no query secrets,
 * and hostname must appear in ALLOWED_OFFICIAL_HOSTS.
 */
export function isValidOfficialUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return isAllowedOfficialHost(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates an official catalog source record.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string' || !/^[a-z0-9_-]{3,80}$/.test(record.id)) {
    errors.push('Invalid or missing source id.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('Source title must be at least 5 characters.');
  }
  if (!record.authority || typeof record.authority !== 'string' || record.authority.trim().length < 3) {
    errors.push('Source authority is required.');
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') {
    errors.push('Source jurisdiction is required.');
  }
  if (!VALID_TIERS.includes(record.tier)) {
    errors.push(`Invalid tier: ${String(record.tier)}.`);
  }
  if (!VALID_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}.`);
  }
  if (!VALID_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}.`);
  }
  if (record.sourceUrl !== null && record.sourceUrl !== undefined && record.sourceUrl !== '') {
    if (!isValidOfficialUrl(record.sourceUrl)) {
      errors.push('sourceUrl must be an allowlisted HTTPS official authority URL.');
    }
  } else if (record.freshnessState !== 'missing' && record.freshnessState !== 'unavailable') {
    errors.push('Missing sourceUrl is only allowed for missing or unavailable records.');
  }
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a real calendar ISO date (YYYY-MM-DD).');
  }
  if (record.expiresOn !== null && record.expiresOn !== undefined && record.expiresOn !== '') {
    if (!isValidIsoDate(record.expiresOn)) {
      errors.push('expiresOn must be null or a valid ISO date (YYYY-MM-DD).');
    }
  }
  if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
    errors.push('ruleVersion is required.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local follow-up diary entry before saving.
 */
export function validateFollowUpDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Follow-up entry must be an object.'] };
  }
  const label = typeof draft.label === 'string' ? draft.label.trim() : '';
  if (label.length < 4 || label.length > 80) {
    errors.push('Label must be between 4 and 80 characters (use a non-sensitive nickname like "Bank check #1").');
  }
  if (!VALID_FOLLOWUP_CHANNELS.includes(draft.channelId)) {
    errors.push('Select a valid official follow-up channel.');
  }
  if (!VALID_SERVICE_TRACKS.includes(draft.trackId)) {
    errors.push('Select a valid service track.');
  }
  if (!VALID_FOLLOWUP_STATUSES.includes(draft.status)) {
    errors.push('Select a valid follow-up status.');
  }
  if (draft.actionDate && !isValidIsoDate(draft.actionDate)) {
    errors.push('Action date must be a real calendar date (YYYY-MM-DD).');
  }
  if (draft.nextCheckDate && !isValidIsoDate(draft.nextCheckDate)) {
    errors.push('Next check date must be a real calendar date (YYYY-MM-DD).');
  }
  if (
    draft.actionDate &&
    draft.nextCheckDate &&
    isValidIsoDate(draft.actionDate) &&
    isValidIsoDate(draft.nextCheckDate) &&
    draft.nextCheckDate < draft.actionDate
  ) {
    errors.push('Next check date cannot be earlier than the action date.');
  }
  if (draft.note && String(draft.note).length > 400) {
    errors.push('Note must be 400 characters or fewer.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an administrator source override entry (local simulation only).
 */
export function validateAdminOverrideInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Override input must be an object.'] };
  }
  if (!input.sourceId || typeof input.sourceId !== 'string') {
    errors.push('Select a source record to update.');
  }
  if (!VALID_FRESHNESS_STATES.includes(input.freshnessState)) {
    errors.push('Select a valid freshness state.');
  }
  if (!isValidIsoDate(input.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a real calendar ISO date (YYYY-MM-DD).');
  }
  if (input.expiresOn && !isValidIsoDate(input.expiresOn)) {
    errors.push('expiresOn must be blank or a valid ISO date (YYYY-MM-DD).');
  }
  if (
    input.expiresOn &&
    isValidIsoDate(input.expiresOn) &&
    isValidIsoDate(input.lastVerifiedDate) &&
    input.expiresOn < input.lastVerifiedDate
  ) {
    errors.push('expiresOn cannot be earlier than lastVerifiedDate.');
  }
  const hasUrl = typeof input.sourceUrl === 'string' && input.sourceUrl.trim().length > 0;
  if (hasUrl && !isValidOfficialUrl(input.sourceUrl)) {
    errors.push('Override URL must be an allowlisted HTTPS official authority URL.');
  }
  if (!hasUrl && input.freshnessState !== 'missing' && input.freshnessState !== 'unavailable') {
    errors.push('A verified/conflicting/stale/expired/aging record requires an official HTTPS URL.');
  }
  const reviewerNote = typeof input.reviewerNote === 'string' ? input.reviewerNote.trim() : '';
  if (reviewerNote.length < 10 || reviewerNote.length > 400) {
    errors.push('Reviewer note must be between 10 and 400 characters documenting what was verified.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Returns a clean default state for the workspace.
 */
export function createDefaultHubState() {
  return {
    consentToPersist: false,
    language: 'en',
    trackId: 'profile_correction',
    workerCategoryId: 'gig_platform',
    jurisdictionCode: 'MH',
    hasAadhaarMobileAccess: true,
    alreadyHasUan: false,
    hasStateBoardCard: false,
    hasExclusionFlag: false,
    suspectedFraudOrFeeDemand: false,
    checkedEvidenceIds: [],
    followUps: [],
    gapReports: [],
    adminOverrides: {},
    adminAuditLog: [],
  };
}
