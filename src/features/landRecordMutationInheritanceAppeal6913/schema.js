/**
 * @file schema.js
 * @description Versioned domain contracts, enums, freshness thresholds, and
 * strict input validators for Issue #6913.
 */

export const FEATURE_ISSUE = 6913;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_VERSION = '2026.12.30-6913-r1';
export const STORAGE_KEY = 'chs_lrm6913_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const MAX_NOTE_LENGTH = 500;
export const MAX_DESCRIPTION_LENGTH = 1000;
export const MAX_DISTRICT_LENGTH = 80;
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
  orderDate: '',
  hasObjectionOrDispute: false,
  hasWillOrMinorHeir: false,
  hasCertifiedCopy: false,
  isEncumberedOrMortgaged: false,
});

export const DEFAULT_CORRECTION_DRAFT = Object.freeze({
  sourceId: '',
  category: 'outdated_information',
  description: '',
  suggestedOfficialUrl: '',
});

export function createInitialPersistedState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    language: 'en',
    consentToStoreLocally: false,
    workflowInput: { ...DEFAULT_WORKFLOW_INPUT },
    checkedDocIds: [],
    privateNotes: [],
    correctionDrafts: [],
  };
}

/**
 * Validates an ISO calendar date string (YYYY-MM-DD), rejecting impossible
 * dates such as 2026-02-30 or 2026-13-01.
 */
export function parseIsoCalendarDate(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

export function diffDaysUtc(fromIso, toIso) {
  const from = parseIsoCalendarDate(fromIso);
  const to = parseIsoCalendarDate(toIso);
  if (!from || !to) {
    return null;
  }
  return Math.floor((to.getTime() - from.getTime()) / 86_400_000);
}

/**
 * Validates user-supplied optional date fields (applicationDate, orderDate)
 * and rejects impossible calendar dates, future dates, and inverted ranges.
 */
export function validateWorkflowDates(input, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  const warnings = [];
  const refUtc = parseIsoCalendarDate(referenceDate);

  const appDate = typeof input?.applicationDate === 'string' ? input.applicationDate.trim() : '';
  const ordDate = typeof input?.orderDate === 'string' ? input.orderDate.trim() : '';

  let appUtc = null;
  if (appDate) {
    appUtc = parseIsoCalendarDate(appDate);
    if (!appUtc) {
      errors.applicationDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
    } else if (refUtc && appUtc.getTime() > refUtc.getTime()) {
      errors.applicationDate = `Application date cannot be later than ${referenceDate}.`;
    }
  }

  let ordUtc = null;
  if (ordDate) {
    ordUtc = parseIsoCalendarDate(ordDate);
    if (!ordUtc) {
      errors.orderDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
    } else if (refUtc && ordUtc.getTime() > refUtc.getTime()) {
      errors.orderDate = `Order date cannot be later than ${referenceDate}.`;
    }
  }

  if (appUtc && ordUtc && ordUtc.getTime() < appUtc.getTime()) {
    errors.orderDate = 'Order date cannot be earlier than the application date.';
  }

  if (ordDate && refUtc && ordUtc && ordUtc.getTime() <= refUtc.getTime()) {
    const daysSinceOrder = Math.floor((refUtc.getTime() - ordUtc.getTime()) / 86_400_000);
    if (daysSinceOrder > 30) {
      warnings.push(
        `Order date is ${daysSinceOrder} days old. Many State revenue codes impose 30-to-60 day appeal limitation windows — confirm the exact period on your certified order copy and official State portal.`,
      );
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings,
    elapsedDaysSinceApplication:
      appUtc && refUtc && appUtc.getTime() <= refUtc.getTime()
        ? Math.floor((refUtc.getTime() - appUtc.getTime()) / 86_400_000)
        : null,
    elapsedDaysSinceOrder:
      ordUtc && refUtc && ordUtc.getTime() <= refUtc.getTime()
        ? Math.floor((refUtc.getTime() - ordUtc.getTime()) / 86_400_000)
        : null,
  };
}

export function validatePersistedPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, reason: 'corrupt_payload' };
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return { valid: false, reason: 'schema_mismatch' };
  }
  if (typeof raw.consentToStoreLocally !== 'boolean') {
    return { valid: false, reason: 'corrupt_consent' };
  }
  if (!raw.workflowInput || typeof raw.workflowInput !== 'object' || Array.isArray(raw.workflowInput)) {
    return { valid: false, reason: 'corrupt_input' };
  }
  if (!Array.isArray(raw.checkedDocIds) || !Array.isArray(raw.privateNotes) || !Array.isArray(raw.correctionDrafts)) {
    return { valid: false, reason: 'corrupt_collections' };
  }
  return { valid: true, reason: null };
}
