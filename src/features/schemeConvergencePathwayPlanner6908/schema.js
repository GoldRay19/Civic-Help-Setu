/**
 * @file schema.js
 * @description Versioned domain constants, enums, freshness thresholds, and validation
 * helpers for Issue #6908 (Integrated Government Scheme Convergence and Eligibility
 * Pathway Planner).
 */

export const ISSUE_ID = 6908;
export const ROUTE_PATH = 'integrated-scheme-convergence-eligibility-pathway-planner-6908';
export const FEATURE_TITLE =
  'Integrated Government Scheme Convergence and Eligibility Pathway Planner';
export const CATALOG_VERSION = '2026-12-30.v1';
export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'chs_scheme_convergence_6908_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const MAX_TEXT_LENGTH = Object.freeze({
  notes: 600,
  referenceHint: 80,
  correctionDetails: 900,
  url: 300,
});

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local',
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'rural_panchayat', label: 'Rural — Gram Panchayat / Block Development Office' },
  { id: 'urban_ulb', label: 'Urban — Municipal Corporation / Municipality / Ward Office (ULB)' },
  { id: 'cantonment_ut', label: 'Special — Cantonment Board / UT Local Body / Scheduled Area' },
  { id: 'unsure', label: 'Unsure of local body classification' },
]);

export const APPLICANT_PROFILES = Object.freeze([
  { id: 'general_household', label: 'General household / family unit' },
  { id: 'farmer_landholder', label: 'Small/marginal farmer or rural landholder' },
  { id: 'unorganised_worker', label: 'Unorganised, migrant, or gig worker' },
  { id: 'student_youth', label: 'Student / scholarship applicant' },
  { id: 'senior_pensioner', label: 'Senior citizen / social-security pension seeker' },
  { id: 'person_with_disability', label: 'Person with disability / caregiver' },
  { id: 'street_vendor', label: 'Urban street vendor / micro-enterprise' },
  { id: 'unsure', label: 'Prefer not to specify / unsure' },
]);

export const SITUATION_MODES = Object.freeze([
  { id: 'exploring_new', label: 'Exploring multiple schemes before applying' },
  { id: 'already_enrolled', label: 'Already receiving one scheme — checking overlap' },
  { id: 'blocked_mismatch', label: 'Blocked by record mismatch, seeding, or DBT failure' },
  { id: 'rejected_or_conflicting', label: 'Rejected or told schemes conflict' },
  { id: 'portal_down_or_outdated', label: 'Portal unavailable, notice conflicting, or rules unclear' },
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const FRESHNESS_STATES = Object.freeze([
  'fresh',
  'aging',
  'outdated',
  'unknown',
]);

/**
 * Freshness windows in calendar days after `lastVerifiedDate`, grouped by source category.
 * Missing, malformed, or strictly future dates always return `unknown`.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  district_notice: Object.freeze({ agingAfter: 14, outdatedAfter: 30 }),
  local_body_desk: Object.freeze({ agingAfter: 30, outdatedAfter: 60 }),
  state_portal: Object.freeze({ agingAfter: 45, outdatedAfter: 90 }),
  central_scheme_portal: Object.freeze({ agingAfter: 60, outdatedAfter: 120 }),
  dbt_infrastructure: Object.freeze({ agingAfter: 60, outdatedAfter: 120 }),
  grievance_redressal: Object.freeze({ agingAfter: 60, outdatedAfter: 120 }),
  statutory_framework: Object.freeze({ agingAfter: 120, outdatedAfter: 240 }),
});

export const EXTENDED_CONVERGENCE_STATUS = Object.freeze({
  COMPLEMENTARY: 'COMPLEMENTARY',
  CONDITIONAL: 'CONDITIONAL',
  RESTRICTED: 'RESTRICTED',
  CONFLICTING: 'CONFLICTING',
  UNKNOWN: 'UNKNOWN',
});

export const STATE_OPTIONS = Object.freeze([
  { code: 'MH', label: 'Maharashtra' },
  { code: 'KA', label: 'Karnataka' },
  { code: 'TN', label: 'Tamil Nadu' },
  { code: 'UP', label: 'Uttar Pradesh' },
  { code: 'RJ', label: 'Rajasthan' },
  { code: 'GJ', label: 'Gujarat' },
  { code: 'DL', label: 'Delhi (NCT)' },
  { code: 'BR', label: 'Bihar' },
  { code: 'MP', label: 'Madhya Pradesh' },
  { code: 'WB', label: 'West Bengal' },
  { code: 'KL', label: 'Kerala' },
  { code: 'OD', label: 'Odisha' },
  { code: 'PB', label: 'Punjab' },
  { code: 'AP', label: 'Andhra Pradesh' },
  { code: 'TS', label: 'Telangana' },
  { code: 'AS', label: 'Assam' },
  { code: 'UK', label: 'Uttarakhand' },
  { code: 'HP', label: 'Himachal Pradesh' },
  { code: 'CG', label: 'Chhattisgarh' },
  { code: 'JH', label: 'Jharkhand' },
  { code: 'HR', label: 'Haryana' },
  { code: 'OTHER', label: 'Other State / Union Territory' },
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'outdated_notice', label: 'Outdated rule, circular, or deadline' },
  { id: 'broken_or_wrong_url', label: 'Broken, redirected, or incorrect official URL' },
  { id: 'wrong_convergence_rule', label: 'Incorrect overlap / non-duplication rule' },
  { id: 'jurisdiction_gap', label: 'Missing or inaccurate state/district/local-body detail' },
  { id: 'conflicting_guidance', label: 'Conflicting official circulars not flagged here' },
  { id: 'other', label: 'Other factual correction' },
]);

export const DEFAULT_PATHWAY_INPUT = Object.freeze({
  stateCode: 'MH',
  localBodyType: 'rural_panchayat',
  applicantProfile: 'unsure',
  situationMode: 'exploring_new',
  selectedSchemeIds: Object.freeze(['pmjay', 'state-health-topup']),
  hasConflictNotice: false,
  isOfflineVerifiedPending: false,
});

const VALID_STATE_CODES = new Set(STATE_OPTIONS.map((s) => s.code));
const VALID_LOCAL_BODY_TYPES = new Set(LOCAL_BODY_TYPES.map((t) => t.id));
const VALID_PROFILES = new Set(APPLICANT_PROFILES.map((p) => p.id));
const VALID_SITUATIONS = new Set(SITUATION_MODES.map((m) => m.id));
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a strict calendar date string in YYYY-MM-DD format.
 * Rejects impossible dates such as 2026-02-31.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates the user's non-sensitive pathway configuration.
 * @param {object} input
 * @param {Set<string> | null} [knownSchemeIds]
 * @returns {{ valid: boolean, errors: Record<string, string>, warnings: string[] }}
 */
export function validatePathwayInput(input = {}, knownSchemeIds = null) {
  const errors = {};
  const warnings = [];

  if (!input.stateCode || !VALID_STATE_CODES.has(input.stateCode)) {
    errors.stateCode = 'Select a State/UT or choose "Other State / Union Territory".';
  }
  if (!input.localBodyType || !VALID_LOCAL_BODY_TYPES.has(input.localBodyType)) {
    errors.localBodyType = 'Select a local-body type (or choose "Unsure").';
  }
  if (input.applicantProfile && !VALID_PROFILES.has(input.applicantProfile)) {
    errors.applicantProfile = 'Choose a valid household context option.';
  }
  if (!input.situationMode || !VALID_SITUATIONS.has(input.situationMode)) {
    errors.situationMode = 'Choose the situation that best matches your current goal.';
  }

  const ids = Array.isArray(input.selectedSchemeIds)
    ? Array.from(new Set(input.selectedSchemeIds.filter((id) => typeof id === 'string' && id.trim())))
    : [];

  if (knownSchemeIds instanceof Set) {
    const unknown = ids.filter((id) => !knownSchemeIds.has(id));
    if (unknown.length > 0) {
      errors.selectedSchemeIds = `Unrecognized scheme selection removed or invalid: ${unknown.join(', ')}.`;
    }
  }

  if (ids.length === 0) {
    warnings.push(
      'No schemes are selected yet. Select at least 1 scheme for document preparation or 2+ schemes to evaluate overlap and convergence.'
    );
  } else if (ids.length === 1) {
    warnings.push(
      'Only 1 scheme is selected. Select 2 or more schemes to run pairwise convergence and non-duplication checks.'
    );
  }

  if (input.stateCode === 'OTHER') {
    warnings.push(
      'State-specific schemes and portals are not individually mapped for "Other State / UT". Verify state rules via India.gov.in / myScheme and your State line department.'
    );
  }

  if (input.localBodyType === 'unsure') {
    warnings.push(
      'Local-body type is marked unsure. Both Rural (Gram Panchayat / Block) and Urban (ULB / Ward) pathways are shown until confirmed.'
    );
  }

  if (input.applicantProfile === 'unsure') {
    warnings.push(
      'Applicant context is omitted or unsure. Guidance stays general and does not narrow eligibility.'
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates fields for the local redacted correction-report draft generator.
 * @param {object} draft
 * @param {((url: string) => string) | null} [validateOfficialUrl]
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateCorrectionDraft(draft = {}, validateOfficialUrl = null) {
  const errors = {};

  if (!draft.category || !VALID_CORRECTION_CATEGORIES.has(draft.category)) {
    errors.category = 'Choose an issue category for the correction draft.';
  }

  const details = typeof draft.details === 'string' ? draft.details.trim() : '';
  if (details.length < 15) {
    errors.details = 'Describe what looks outdated or wrong in at least 15 characters (without personal data).';
  } else if (details.length > MAX_TEXT_LENGTH.correctionDetails) {
    errors.details = `Keep the correction description under ${MAX_TEXT_LENGTH.correctionDetails} characters.`;
  }

  const observedDate = typeof draft.observedDate === 'string' ? draft.observedDate.trim() : '';
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter a valid observed date in YYYY-MM-DD format (e.g., 2026-12-30).';
  }

  const sourceUrl = typeof draft.suggestedUrl === 'string' ? draft.suggestedUrl.trim() : '';
  if (sourceUrl) {
    if (sourceUrl.length > MAX_TEXT_LENGTH.url) {
      errors.suggestedUrl = `Keep the official URL under ${MAX_TEXT_LENGTH.url} characters.`;
    } else if (typeof validateOfficialUrl === 'function' && !validateOfficialUrl(sourceUrl)) {
      errors.suggestedUrl =
        'Only allowlisted official HTTPS government URLs (.gov.in / .nic.in) are accepted here.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export const SCOPE_BOUNDARY_NOTICE = Object.freeze({
  heading: 'Information and navigation aid only — not a government service',
  body:
    'Civic Help Setu does not deliver, sanction, verify, reject, or guarantee any government scheme, subsidy, pension, or benefit. It provides no legal determination and is not an emergency dispatch system. Always confirm current rules, deadlines, and eligibility directly on the linked official portal or competent public office.',
  emergencyNote:
    'For urgent personal safety or emergencies, dial 112. For free legal aid in scheme disputes, contact NALSA/DLSA helpline 15100.',
});
