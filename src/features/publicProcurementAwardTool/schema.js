/**
 * Schema constants and structural validators for the Public Procurement
 * Contract Award Transparency and Citizen Query Tool (#6950).
 *
 * Scope: information and navigation aid only — not a government procurement
 * portal, approval service, legal determination, or outcome guarantee.
 */

export const CATALOG_RULE_VERSION = '2026.12-r1';
export const STORAGE_VERSION = 1;
export const STORAGE_KEY = 'chs.public_procurement_award_tool.v1';

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  verifiedMax: 90,
  agingMax: 180,
});

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  'municipal_corp',
  'municipality',
  'gram_panchayat',
  'cantonment_board',
]);

export const PROCUREMENT_CATEGORIES = Object.freeze([
  'works',
  'goods',
  'services',
  'consultancy',
  'emergency_single_source',
]);

export const VALUE_BANDS = Object.freeze([
  'micro_under_5l',
  'small_5l_to_50l',
  'medium_50l_to_5cr',
  'large_over_5cr',
]);

export const QUERY_GOALS = Object.freeze([
  'verify_award_details',
  'compare_award_vs_estimate',
  'check_corrigendum_or_extension',
  'report_delay_or_quality_gap',
  'request_award_records_rti',
  'flag_conflict_or_single_bid',
]);

export const DATA_CONDITIONS = Object.freeze([
  'available_consistent',
  'incomplete_missing_fields',
  'conflicting_portals',
  'unavailable_portal',
  'outdated_archived',
]);

export const SOURCE_DATA_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const PROVENANCE_TYPES = Object.freeze([
  'official_source_reference',
  'illustrative_sample',
  'user_entered',
]);

export const ENTRY_STATUSES = Object.freeze([
  'draft_query',
  'checking_portal',
  'waiting_for_records',
  'rti_or_grievance_filed_externally',
  'resolved_externally',
  'archived_incomplete',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_url',
  'wrong_authority',
  'rule_update',
  'missing_state_portal',
  'conflicting_info',
  'unavailable_feed',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  const requiredStrings = [
    'id',
    'title',
    'authority',
    'sourceUrl',
    'geography',
    'stateCode',
    'ruleVersion',
    'fallbackChannel',
    'scopeNote',
  ];
  for (const field of requiredStrings) {
    if (typeof source[field] !== 'string' || source[field].trim().length < 2) {
      errors.push(`Missing or invalid required field: ${field}`);
    }
  }
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid governance tier: ${source.tier}`);
  }
  if (source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${source.lastVerifiedDate}`);
  }
  if (
    source.dataCondition !== undefined &&
    !SOURCE_DATA_STATES.includes(source.dataCondition)
  ) {
    errors.push(`Invalid source dataCondition: ${source.dataCondition}`);
  }
  if (
    source.provenance !== undefined &&
    source.provenance !== 'official_source_reference'
  ) {
    errors.push(`Unexpected source provenance: ${source.provenance}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateQueryEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'] };
  }
  if (typeof entry.id !== 'string' || !entry.id.trim()) {
    errors.push('Entry id is required.');
  }
  if (!GOVERNANCE_TIERS.includes(entry.tier)) {
    errors.push('Select a valid governance tier.');
  }
  if (!PROCUREMENT_CATEGORIES.includes(entry.category)) {
    errors.push('Select a valid procurement category.');
  }
  if (!QUERY_GOALS.includes(entry.queryGoal)) {
    errors.push('Select a valid query goal.');
  }
  if (!DATA_CONDITIONS.includes(entry.dataCondition)) {
    errors.push('Select a valid award data condition.');
  }
  if (!ENTRY_STATUSES.includes(entry.status)) {
    errors.push('Select a valid local tracking status.');
  }
  if (!PROVENANCE_TYPES.includes(entry.provenance)) {
    errors.push('Invalid provenance classification.');
  }
  if (entry.officiallyConfirmed === true) {
    errors.push('Local entries cannot claim official confirmation.');
  }
  if (typeof entry.maskedAwardRef !== 'string' || entry.maskedAwardRef.trim().length < 3) {
    errors.push('Masked tender/award reference must be at least 3 characters.');
  }
  if (typeof entry.summary !== 'string' || entry.summary.trim().length < 10) {
    errors.push('Factual note must be at least 10 characters.');
  }
  return { valid: errors.length === 0, errors };
}
