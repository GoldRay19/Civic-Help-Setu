/**
 * @file schema.js
 * @description Constants, enums, official host allowlist, and pure validators for
 * the Forest Rights Claim Status and Gram Sabha Documentation Navigator (#6954).
 */

// eslint-disable-next-line no-control-regex -- rejecting control characters is intentional
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f]/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const CATALOG_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const DEFAULT_REVIEW_CYCLE_DAYS = 180;
export const STORAGE_KEY = 'chs_fra_claim_status_navigator_v1';
export const MAX_STORAGE_BYTES = 16 * 1024;
export const MAX_NOTE_LENGTH = 1000;
export const MAX_REF_LENGTH = 36;

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'forestrights.tribal.gov.in',
  'tribal.gov.in',
  'tribal.nic.in',
  'indiacode.gov.in',
  'indiacode.nic.in',
  'panchayat.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'rtionline.maharashtra.gov.in',
  'tribal.maharashtra.gov.in',
  'stsc.odisha.gov.in',
  'tribal.cg.gov.in',
  'www.jharkhand.gov.in',
  'tribal.mp.gov.in',
]);

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
});

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  'scheduled_pesa_gram_sabha',
  'non_scheduled_gram_sabha',
  'forest_village_hamlet',
  'urban_fringe_body',
]);

export const CLAIM_TYPES = Object.freeze([
  'ifr_form_a',
  'cr_form_b',
  'cfr_form_c',
  'habitat_rights',
]);

export const CLAIMANT_CATEGORIES = Object.freeze([
  'fdst',
  'otfd',
  'community_gram_sabha',
  'pvtg',
  'unsure',
]);

export const DATA_QUALITY_STATES = Object.freeze([
  'complete',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'superseded',
]);

export const VIEW_MODES = Object.freeze([
  'normal',
  'loading',
  'empty',
  'offline',
  'error',
]);

export const CLAIM_STATUS_CODES = Object.freeze([
  'not_submitted',
  'submitted_no_receipt',
  'acknowledged_frc',
  'verification_pending',
  'gram_sabha_resolved',
  'sdlc_review_or_remand',
  'dlc_approved_no_copy',
  'reasoned_rejection',
  'portal_conflict_or_missing',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'broken_link',
  'outdated_rule',
  'wrong_authority',
  'conflicting_state_note',
  'translation_issue',
  'accessibility_issue',
  'other',
]);

/**
 * Parses a strict YYYY-MM-DD calendar date into UTC midnight timestamp (ms).
 * Returns null if invalid or non-existent calendar date (e.g. 2026-02-30).
 *
 * @param {string | null | undefined} value
 * @returns {number | null}
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

/**
 * Strict official HTTPS URL validator.
 * Rejects non-HTTPS schemes, credentials, control characters, non-standard ports,
 * and hosts outside ALLOWED_OFFICIAL_HOSTS (including lookalike subdomains/suffixes).
 *
 * @param {string | null | undefined} urlString
 * @param {readonly string[]} allowlist
 * @returns {boolean}
 */
export function isAllowedOfficialUrl(urlString, allowlist = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof urlString !== 'string') return false;
  const trimmed = urlString.trim();
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) return false;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443') return false;

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host.includes('..')) return false;

  return allowlist.includes(host);
}

/**
 * Validates a single authoritative source record for provenance completeness.
 *
 * @param {object} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority name.');
  if (!AUTHORITY_TIERS.includes(source.authorityTier)) {
    errors.push(`Invalid authorityTier: ${String(source.authorityTier)}.`);
  }
  if (!source.geography || typeof source.geography !== 'string') errors.push('Missing geography.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (!DATA_QUALITY_STATES.includes(source.dataQuality)) {
    errors.push(`Invalid dataQuality: ${String(source.dataQuality)}.`);
  }
  if (source.dataKind !== DATA_KINDS.OFFICIAL_REFERENCE) {
    errors.push('Authoritative source must declare dataKind = official_reference.');
  }
  if (source.sourceUrl !== null && !isAllowedOfficialUrl(source.sourceUrl)) {
    errors.push(`Source URL is not on the official HTTPS allowlist: ${String(source.sourceUrl)}.`);
  }
  if (source.lastVerifiedDate !== null && parseIsoDate(source.lastVerifiedDate) === null) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (
    source.publicationDate !== null &&
    source.publicationDate !== undefined &&
    parseIsoDate(source.publicationDate) === null
  ) {
    errors.push(`Invalid publicationDate: ${String(source.publicationDate)}.`);
  }
  if (
    source.effectiveDate !== null &&
    source.effectiveDate !== undefined &&
    parseIsoDate(source.effectiveDate) === null
  ) {
    errors.push(`Invalid effectiveDate: ${String(source.effectiveDate)}.`);
  }
  if (
    typeof source.reviewCycleDays !== 'number' ||
    !Number.isFinite(source.reviewCycleDays) ||
    source.reviewCycleDays <= 0
  ) {
    errors.push('reviewCycleDays must be a positive number.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the user's guided navigator input selections.
 *
 * @param {object} input
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateNavigatorSelection(input) {
  const fieldErrors = {};
  if (!input || typeof input !== 'object') {
    return { valid: false, fieldErrors: { form: 'Selection data is required.' } };
  }
  if (!input.jurisdiction) {
    fieldErrors.jurisdiction = 'Please choose a state/UT or the national baseline.';
  }
  if (!CLAIM_TYPES.includes(input.claimType)) {
    fieldErrors.claimType = 'Please choose a claim pathway (IFR, CR, CFR, or Habitat Rights).';
  }
  if (!CLAIMANT_CATEGORIES.includes(input.claimantCategory)) {
    fieldErrors.claimantCategory = 'Please select the claimant category (or choose Unsure).';
  }
  if (!LOCAL_BODY_TYPES.includes(input.localBodyType)) {
    fieldErrors.localBodyType = 'Please select the local-body/area governance type.';
  }
  if (input.claimStatus && !CLAIM_STATUS_CODES.includes(input.claimStatus)) {
    fieldErrors.claimStatus = 'Selected claim status is not recognized.';
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}

/**
 * Validates a local correction report before generating an offline draft.
 *
 * @param {object} draft
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateCorrectionReport(draft) {
  const fieldErrors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, fieldErrors: { form: 'Correction report details are required.' } };
  }
  if (!draft.sourceId || typeof draft.sourceId !== 'string' || !draft.sourceId.trim()) {
    fieldErrors.sourceId = 'Select the source record or section that needs correction.';
  }
  if (!CORRECTION_CATEGORIES.includes(draft.category)) {
    fieldErrors.category = 'Choose the type of issue you noticed.';
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 15) {
    fieldErrors.summary = 'Provide at least 15 characters describing the issue (without personal details).';
  } else if (summary.length > MAX_NOTE_LENGTH) {
    fieldErrors.summary = `Keep the summary under ${MAX_NOTE_LENGTH} characters.`;
  }
  if (draft.officialRefUrl && String(draft.officialRefUrl).trim()) {
    if (!isAllowedOfficialUrl(String(draft.officialRefUrl).trim())) {
      fieldErrors.officialRefUrl =
        'Reference URL must be an HTTPS link on an approved official .gov.in or .nic.in host.';
    }
  }
  return { valid: Object.keys(fieldErrors).length === 0, fieldErrors };
}
