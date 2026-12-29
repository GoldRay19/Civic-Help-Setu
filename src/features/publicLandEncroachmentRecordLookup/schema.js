/**
 * @file schema.js
 * @description Shared constants, enum definitions, and structural validators for
 * Issue #6953: Public Land Encroachment Record Lookup and Lawful Complaint Pathway.
 */

export const FEATURE_ID = 'public-land-encroachment-record-lookup';
export const ISSUE_NUMBER = 6953;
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
  state: 'State / UT',
  district: 'District Revenue',
  local_body: 'Local Body',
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
  { id: 'municipal_corporation', label: 'Municipal Corporation / Nagar Nigam' },
  { id: 'municipality_town', label: 'Municipality / Nagar Palika / Town Panchayat' },
  { id: 'gram_panchayat', label: 'Gram Panchayat / Village Sabha' },
  { id: 'cantonment_or_special', label: 'Cantonment Board / Development Authority' },
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  USER_ENTERED: 'user_entered',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or changed official URL' },
  { id: 'wrong_authority', label: 'Incorrect authority or tier mapping' },
  { id: 'rule_update', label: 'Updated statute, circular, or rule version' },
  { id: 'missing_district', label: 'Missing district or local-body portal' },
  { id: 'conflicting_info', label: 'Conflicting guidance across official portals' },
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

export function validateLocalNoteSchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') {
    errors.push('Missing note id.');
  }
  if (!entry.maskedRef || typeof entry.maskedRef !== 'string') {
    errors.push('Missing masked reference.');
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string') {
    errors.push('Missing stateCode.');
  }
  if (!entry.stageId || typeof entry.stageId !== 'string') {
    errors.push('Missing stageId.');
  }
  if (!isIsoDate(entry.notedDate)) {
    errors.push('notedDate must be YYYY-MM-DD.');
  }
  return {
    valid: errors.length === 0,
    errors,
  };
}
