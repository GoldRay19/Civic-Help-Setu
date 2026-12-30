/**
 * @file schema.js
 * @description Versioned domain contracts, enums, freshness thresholds, and
 * input validators for the Land Record Mutation, Inheritance and Appeal Guide (#6893).
 */

export const FEATURE_ISSUE = 6893;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_VERSION = '2026.12.30-r1';
export const STORAGE_KEY = 'chs_lmia_6893_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const MAX_NOTE_LENGTH = 500;
export const MAX_DESCRIPTION_LENGTH = 1000;
export const MAX_REF_LENGTH = 64;
export const MAX_NOTES_COUNT = 25;
export const MAX_CORRECTION_DRAFTS = 20;

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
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
  'verified',
  'aging',
  'outdated',
  'invalid_date',
  'future_date',
  'unavailable',
  'conflicting',
  'partial',
  'out_of_scope',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  district_notice: Object.freeze({ agingAfterDays: 14, outdatedAfterDays: 30 }),
  ror_mutation_portal: Object.freeze({ agingAfterDays: 30, outdatedAfterDays: 60 }),
  appeal_court_portal: Object.freeze({ agingAfterDays: 30, outdatedAfterDays: 60 }),
  local_body_portal: Object.freeze({ agingAfterDays: 30, outdatedAfterDays: 60 }),
  grievance_portal: Object.freeze({ agingAfterDays: 45, outdatedAfterDays: 90 }),
  legal_aid_portal: Object.freeze({ agingAfterDays: 60, outdatedAfterDays: 120 }),
  directory_portal: Object.freeze({ agingAfterDays: 60, outdatedAfterDays: 120 }),
  statutory_framework: Object.freeze({ agingAfterDays: 120, outdatedAfterDays: 180 }),
});

export const MATTER_TYPES = Object.freeze([
  'inheritance_undisputed',
  'inheritance_contested_or_will',
  'registered_sale_deed',
  'gift_partition_family_settlement',
  'record_error_or_missing_entry',
]);

export const LAND_CONTEXTS = Object.freeze([
  'rural_agricultural',
  'urban_municipal',
  'urbanised_village_or_converted',
  'forest_tribal_scheduled',
  'cooperative_society_or_leasehold',
  'unsure',
]);

export const CASE_STATUSES = Object.freeze([
  'not_started',
  'pending_intake',
  'notice_issued',
  'objection_filed',
  'disputed_referred',
  'order_passed_unupdated',
  'rejected_or_returned',
  'mutation_updated',
  'no_record_or_unavailable',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'outdated_information',
  'incorrect_requirement',
  'broken_link',
  'missing_information',
  'conflicting_portal',
  'other',
]);

export const PUBLIC_SOURCE_ALLOWLIST_KEYS = Object.freeze([
  'sourceId',
  'title',
  'issuingAuthority',
  'authorityTier',
  'sourceType',
  'sourceUrl',
  'lastVerifiedDate',
  'publicationDate',
  'applicableGeography',
  'stateCodes',
  'ruleOrNoticeVersion',
  'verificationStatus',
  'verificationProvenance',
  'conflictOrGapNote',
  'scopeBoundary',
]);

export const DEFAULT_WORKFLOW_INPUT = Object.freeze({
  stateCode: 'MH',
  districtLabel: '',
  landContext: 'rural_agricultural',
  matterType: 'inheritance_undisputed',
  caseStatus: 'not_started',
  applicationDate: '',
  noticeDate: '',
  hasRegisteredDeedOrOrder: 'unsure',
  isCoOwnerDisputed: 'no',
});

export const DEFAULT_PRIVATE_NOTE = Object.freeze({
  id: '',
  title: '',
  referenceId: '',
  noteText: '',
  createdAt: '',
  isPublicView: false,
  officiallyConfirmed: false,
  submittedToGovernment: false,
});

export const DEFAULT_CORRECTION_DRAFT = Object.freeze({
  sourceId: '',
  category: 'outdated_information',
  description: '',
  proposedCorrection: '',
  officialSourceUrl: '',
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates an ISO date string (YYYY-MM-DD) against the Gregorian calendar.
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Parses a valid ISO date into UTC epoch days for timezone-stable day differences.
 * @param {string} value
 * @returns {number|null}
 */
export function toUtcDayNumber(value) {
  if (!isValidIsoDate(value)) {
    return null;
  }
  const [year, month, day] = value.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

/**
 * Validates guided workflow inputs and returns field-level error messages.
 * @param {Record<string, unknown>} input
 * @param {string[]} knownStateCodes
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateWorkflowInput(input, knownStateCodes = []) {
  const safe = input && typeof input === 'object' ? input : {};
  const errors = {};

  if (!safe.stateCode || typeof safe.stateCode !== 'string') {
    errors.stateCode = 'Select a state, union territory, or the "Other / unlisted" fallback.';
  } else if (knownStateCodes.length > 0 && !knownStateCodes.includes(safe.stateCode)) {
    errors.stateCode = 'Selected state or union territory is not recognized in the catalog.';
  }

  if (!LAND_CONTEXTS.includes(safe.landContext)) {
    errors.landContext = 'Select the land or property setting to route the correct authority tier.';
  }

  if (!MATTER_TYPES.includes(safe.matterType)) {
    errors.matterType = 'Select the transaction, inheritance, or record-correction scenario.';
  }

  if (!CASE_STATUSES.includes(safe.caseStatus)) {
    errors.caseStatus = 'Select the current official status (or "Not started yet").';
  }

  if (safe.applicationDate && !isValidIsoDate(safe.applicationDate)) {
    errors.applicationDate = 'Enter a valid calendar date in YYYY-MM-DD format (no future/invalid month-day).';
  }

  if (safe.noticeDate && !isValidIsoDate(safe.noticeDate)) {
    errors.noticeDate = 'Enter a valid notice date in YYYY-MM-DD format.';
  }

  if (
    safe.applicationDate &&
    safe.noticeDate &&
    isValidIsoDate(safe.applicationDate) &&
    isValidIsoDate(safe.noticeDate)
  ) {
    const appDay = toUtcDayNumber(safe.applicationDate);
    const noticeDay = toUtcDayNumber(safe.noticeDate);
    if (noticeDay < appDay) {
      errors.noticeDate = 'Notice date cannot be earlier than the application date.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
