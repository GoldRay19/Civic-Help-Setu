/**
 * @file schema.js
 * @description Shared enums, freshness thresholds, and structural validators for
 * Issue #6952: Social Audit Finding Follow-Up and Corrective Action Register.
 */

export const FEATURE_ID = 'social-audit-finding-follow-up-corrective-action-register';
export const ISSUE_NUMBER = 6952;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central / Union',
  state: 'State / UT Social Audit Unit',
  district: 'District Administration & Ombudsperson',
  local_body: 'Gram Panchayat / Urban Local Body',
});

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'gram_panchayat', label: 'Gram Panchayat / Village Sabha' },
  { id: 'block_panchayat', label: 'Block / Mandal / Taluk Panchayat Samiti' },
  { id: 'municipal_corporation', label: 'Municipal Corporation / Nagar Nigam' },
  { id: 'municipality_town', label: 'Municipality / Nagar Palika / Town Panchayat' },
]);

export const FINDING_SEVERITIES = Object.freeze([
  { id: 'high', label: 'High (financial loss, missing asset, or safety risk)' },
  { id: 'medium', label: 'Medium (delayed wages, partial work, or missing records)' },
  { id: 'low', label: 'Low (signage, disclosure, or procedural delay)' },
]);

export const FINDING_STATUSES = Object.freeze([
  'open_draft',
  'gram_sabha_pending',
  'atr_overdue',
  'partially_complied',
  'recovery_ordered',
  'under_appeal_ombudsperson',
  'closed_with_proof',
  'disputed_reopened',
  'data_unavailable',
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  USER_ENTERED: 'user_entered',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or changed official URL' },
  { id: 'wrong_authority', label: 'Incorrect authority, SAU, or tier mapping' },
  { id: 'rule_update', label: 'Updated audit rules, circular, or version' },
  { id: 'missing_district', label: 'Missing state SAU or district portal' },
  { id: 'conflicting_info', label: 'Conflicting ATR/finding records across portals' },
]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value.trim());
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

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateRegisterEntrySchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Register entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') {
    errors.push('Missing entry id.');
  }
  if (!entry.maskedFindingRef || typeof entry.maskedFindingRef !== 'string') {
    errors.push('Missing maskedFindingRef.');
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string') {
    errors.push('Missing stateCode.');
  }
  if (!entry.schemeId || typeof entry.schemeId !== 'string') {
    errors.push('Missing schemeId.');
  }
  if (!entry.categoryId || typeof entry.categoryId !== 'string') {
    errors.push('Missing categoryId.');
  }
  if (!entry.stageId || typeof entry.stageId !== 'string') {
    errors.push('Missing stageId.');
  }
  if (!FINDING_STATUSES.includes(entry.statusId)) {
    errors.push(`Invalid statusId: ${String(entry.statusId)}.`);
  }
  if (!['high', 'medium', 'low'].includes(entry.severity)) {
    errors.push(`Invalid severity: ${String(entry.severity)}.`);
  }
  if (!isIsoDate(entry.observedDate)) {
    errors.push('observedDate must be YYYY-MM-DD.');
  }
  if (entry.targetDueDate && !isIsoDate(entry.targetDueDate)) {
    errors.push('targetDueDate must be YYYY-MM-DD when provided.');
  }
  if (!GOVERNANCE_TIERS.includes(entry.responsibleTier)) {
    errors.push(`Invalid responsibleTier: ${String(entry.responsibleTier)}.`);
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}
