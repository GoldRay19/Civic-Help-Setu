/**
 * @file schema.js
 * @description Configurable workflow enums, governance tiers, provenance/review
 * states, freshness thresholds, and structural validators for Issue #7495:
 * Panchayat Resolution and Local Development Work Transparency Portal Guide.
 */

export const FEATURE_ID = 'panchayat-resolution-development-work-transparency-guide';
export const ISSUE_NUMBER = 7495;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'block_samiti',
  'gram_panchayat',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Union / Ministry of Panchayati Raj',
  state: 'State / UT Panchayati Raj & Rural Dev.',
  district: 'Zila Parishad / District Administration',
  block_samiti: 'Block / Taluk / Mandal Panchayat Samiti',
  gram_panchayat: 'Gram Panchayat / Gram Sabha',
});

export const LOCAL_JURISDICTION_TIERS = Object.freeze([
  { id: 'gram_panchayat', label: 'Gram Panchayat / Gram Sabha (Village)' },
  { id: 'block_samiti', label: 'Block / Taluk / Mandal / Janpad Panchayat' },
  { id: 'district', label: 'Zila Parishad / District Panchayat' },
]);

export const SCHEDULE_AREA_MODES = Object.freeze([
  {
    id: 'general_part_ix',
    label: 'General Area (73rd Amendment / Part IX)',
  },
  {
    id: 'fifth_schedule_pesa',
    label: 'Fifth Schedule / PESA Area (confirm state notification)',
  },
  {
    id: 'sixth_schedule_or_uncertain',
    label: 'Sixth Schedule / Special Council / Unsure',
  },
]);

export const RESOLUTION_TYPES = Object.freeze([
  { id: 'general_gram_sabha', label: 'General Gram Sabha Resolution (Tharav)' },
  { id: 'gpdp_priority', label: 'GPDP Annual Activity Plan Priority' },
  { id: 'emergency_or_special', label: 'Special / Emergency Meeting Resolution' },
  { id: 'revised_estimate', label: 'Revised Estimate / Scope Amendment' },
  { id: 'social_audit_action', label: 'Social Audit / Completion Review Resolution' },
]);

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const REVIEW_STATES = Object.freeze([
  'approved_current',
  'recheck_recommended',
  'review_overdue',
  'pending_verification',
  'flagged_conflict',
  'source_unreachable',
  'unverified_pending_official_check',
]);

export const REVIEW_STATE_LABELS = Object.freeze({
  approved_current: 'Reviewed & Current',
  recheck_recommended: 'Re-check Recommended (91–180 days)',
  review_overdue: 'Review Overdue (>180 days)',
  pending_verification: 'Pending Official Verification',
  flagged_conflict: 'Conflict Flagged — Verify Officially',
  source_unreachable: 'Source Unavailable — Use Offline Route',
  unverified_pending_official_check: 'Unverified — Pending Official Check',
});

export const WORK_RECORD_STATUSES = Object.freeze([
  'proposed_in_sabha',
  'resolution_passed',
  'plan_uploaded_gpdp',
  'sanctioned_pending_work',
  'in_progress',
  'measurement_payment_pending',
  'reported_complete',
  'disputed_or_mismatched',
  'record_unavailable',
]);

export const WORK_RECORD_STATUS_LABELS = Object.freeze({
  proposed_in_sabha: 'Proposed in Gram Sabha',
  resolution_passed: 'Resolution Passed (Verify Copy)',
  plan_uploaded_gpdp: 'Uploaded to GPDP / eGramSwaraj',
  sanctioned_pending_work: 'Sanctioned — Work Not Started',
  in_progress: 'Execution In Progress',
  measurement_payment_pending: 'Measurement / Voucher Payment Pending',
  reported_complete: 'Reported Complete on Portal',
  disputed_or_mismatched: 'Disputed / Conflicting Records',
  record_unavailable: 'Official Record Unavailable',
});

export const COMMUNITY_OBSERVATION_TYPES = Object.freeze([
  { id: 'work_not_started', label: 'Work appears not started despite sanction/order' },
  { id: 'partial_or_poor_quality', label: 'Work appears partial or differs from scope' },
  { id: 'missing_board_signage', label: 'Citizen information board missing or illegible' },
  { id: 'resolution_not_displayed', label: 'Gram Sabha resolution copy not displayed/available' },
  { id: 'asset_location_mismatch', label: 'Location/photo mismatch reported for asset' },
  { id: 'unexplained_delay', label: 'Prolonged stall without posted notice' },
  { id: 'other_unverified_observation', label: 'Other factual observation (unverified)' },
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  USER_LOGGED_REFERENCE: 'user_logged_reference',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  UNVERIFIED_COMMUNITY_REPORT: 'unverified_community_report',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or changed official portal URL' },
  { id: 'wrong_authority', label: 'Incorrect Panchayat tier, office, or department mapping' },
  { id: 'rule_update', label: 'Updated State Panchayati Raj rule, quorum, or GPDP circular' },
  { id: 'missing_portal', label: 'Missing state transparency portal or district notice board route' },
  { id: 'conflicting_info', label: 'Conflicting resolution/work status across official portals' },
]);

export const WORK_STAGE_IDS = Object.freeze([
  'gram_sabha_proposal',
  'resolution_minuted',
  'gpdp_action_plan_upload',
  'technical_admin_sanction',
  'work_order_tendering',
  'execution_geo_tagging',
  'measurement_mb_payment',
  'social_audit_completion',
]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(trimmed);
}

export function validateSourceMetadata(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }

  if (!source.id || typeof source.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing authority name.');
  }
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid governance tier: ${String(source.tier)}.`);
  }
  if (!source.geography || typeof source.geography !== 'string') {
    errors.push('Missing geography scope.');
  }
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (!source.sourceUrl || typeof source.sourceUrl !== 'string') {
    errors.push('Missing sourceUrl.');
  }
  if (source.lastVerifiedDate !== null && !isIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (
    source.declaredStatus &&
    !['verified', 'stale', 'incomplete', 'conflicting', 'unavailable'].includes(
      source.declaredStatus,
    )
  ) {
    errors.push(`Invalid declaredStatus: ${String(source.declaredStatus)}.`);
  }
  if (
    source.reviewState &&
    !REVIEW_STATES.includes(source.reviewState)
  ) {
    errors.push(`Invalid reviewState: ${String(source.reviewState)}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateOfficialWorkEntrySchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Official work entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') {
    errors.push('Missing entry id.');
  }
  if (!entry.maskedWorkRef || typeof entry.maskedWorkRef !== 'string') {
    errors.push('Missing maskedWorkRef.');
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string') {
    errors.push('Missing stateCode.');
  }
  if (!entry.workCategoryId || typeof entry.workCategoryId !== 'string') {
    errors.push('Missing workCategoryId.');
  }
  if (!WORK_STAGE_IDS.includes(entry.stageId)) {
    errors.push(`Invalid stageId: ${String(entry.stageId)}.`);
  }
  if (!WORK_RECORD_STATUSES.includes(entry.statusId)) {
    errors.push(`Invalid statusId: ${String(entry.statusId)}.`);
  }
  if (!GOVERNANCE_TIERS.includes(entry.responsibleTier)) {
    errors.push(`Invalid responsibleTier: ${String(entry.responsibleTier)}.`);
  }
  if (entry.resolutionDate && !isIsoDate(entry.resolutionDate)) {
    errors.push('resolutionDate must be YYYY-MM-DD when provided.');
  }
  if (entry.portalUpdatedDate && !isIsoDate(entry.portalUpdatedDate)) {
    errors.push('portalUpdatedDate must be YYYY-MM-DD when provided.');
  }
  if (
    entry.sanctionedAmountInr !== null &&
    entry.sanctionedAmountInr !== undefined &&
    (typeof entry.sanctionedAmountInr !== 'number' ||
      !Number.isFinite(entry.sanctionedAmountInr) ||
      entry.sanctionedAmountInr < 0)
  ) {
    errors.push('sanctionedAmountInr must be a non-negative finite number or null.');
  }
  if (entry.officiallyConfirmed !== false) {
    errors.push('Client-side entries must never be marked officiallyConfirmed=true.');
  }
  if (entry.provenance === RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT) {
    errors.push('Unverified community reports cannot be stored in official work entries.');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateCommunityReportSchema(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Community report must be an object.'] };
  }
  if (!report.id || typeof report.id !== 'string') {
    errors.push('Missing report id.');
  }
  if (!report.reportRef || typeof report.reportRef !== 'string') {
    errors.push('Missing reportRef.');
  }
  if (!report.stateCode || typeof report.stateCode !== 'string') {
    errors.push('Missing stateCode.');
  }
  const allowedTypes = COMMUNITY_OBSERVATION_TYPES.map((t) => t.id);
  if (!allowedTypes.includes(report.observationType)) {
    errors.push(`Invalid observationType: ${String(report.observationType)}.`);
  }
  if (!isIsoDate(report.observedDate)) {
    errors.push('observedDate must be YYYY-MM-DD.');
  }
  if (report.provenance !== RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT) {
    errors.push('Community report provenance must remain unverified_community_report.');
  }
  if (report.reviewState !== 'unverified_pending_official_check') {
    errors.push('Community report reviewState must be unverified_pending_official_check.');
  }
  if (report.officiallyConfirmed !== false) {
    errors.push('Community reports must never be marked officiallyConfirmed=true.');
  }
  if (!report.observationSummary || typeof report.observationSummary !== 'string') {
    errors.push('Missing observationSummary.');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateWorkflowConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Workflow config must be an object.'] };
  }
  if (typeof config.showUncertainRules !== 'boolean') {
    errors.push('showUncertainRules must be boolean.');
  }
  if (typeof config.requireOfflineFallback !== 'boolean') {
    errors.push('requireOfflineFallback must be boolean.');
  }
  if (
    !['all', 'needs_attention', 'verified_only'].includes(config.sourceFilterMode)
  ) {
    errors.push(`Invalid sourceFilterMode: ${String(config.sourceFilterMode)}.`);
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}
