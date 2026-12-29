/**
 * Schema enums, freshness thresholds, and validators for the
 * Municipal Budget, Ward Works and Expenditure Tracking Explorer (#6951).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const CATALOG_RULE_VERSION = '2026.12.1';

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  VERIFIED_MAX: 90,
  AGING_MAX: 180,
});

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central Government & Oversight',
  state: 'State / UT Municipal Department & Audit',
  district: 'District Administration & Planning Committee',
  local_body: 'Local Body / Ward Office',
});

export const LOCAL_BODY_TYPES = Object.freeze([
  {
    id: 'municipal_corporation',
    label: 'Municipal Corporation (Nagar Nigam / Mahanagarpalika)',
    tierNote:
      'Large urban cities governed by state municipal corporation acts; budgets are tabled before the Standing Committee and General Body with zone/ward engineering divisions.',
  },
  {
    id: 'municipality_council',
    label: 'Municipal Council / Municipality (Nagar Palika)',
    tierNote:
      'Medium urban towns supervised by the State Directorate of Municipal Administration and District Collector/Deputy Commissioner for plan approvals and audits.',
  },
  {
    id: 'nagar_panchayat',
    label: 'Nagar Panchayat / Town Panchayat',
    tierNote:
      'Transitional urban areas often relying heavily on State/Central Finance Commission grants and district engineering support for larger capital works.',
  },
  {
    id: 'cantonment_board',
    label: 'Cantonment Board (MoD / DGDE)',
    tierNote:
      'Civil areas inside notified cantonments follow the Cantonments Act, 2006 under the Ministry of Defence and Directorate General Defence Estates — not the state urban department.',
  },
  {
    id: 'district_panchayat_interface',
    label: 'Peri-Urban / Rural-Urban Interface (District & Gram Panchayat)',
    tierNote:
      'Areas outside notified municipal limits are funded through Panchayati Raj budgets (eGramSwaraj / District Planning Committee) rather than municipal ward accounts.',
  },
]);

export const BUDGET_HEAD_TYPES = Object.freeze([
  'capex_capital',
  'opex_revenue',
  'fc_tied_grant',
  'ward_participatory',
  'maintenance_emergency',
]);

export const WORK_CATEGORIES = Object.freeze([
  'roads_footpaths',
  'stormwater_drains',
  'water_sewerage',
  'streetlights_electrical',
  'parks_public_toilets',
  'waste_civic_buildings',
]);

export const TRACKING_STATUSES = Object.freeze([
  'budget_proposed',
  'sanctioned_awaiting_tender',
  'tender_floated',
  'work_order_issued',
  'in_execution',
  'measurement_pending',
  'bill_cleared_posted',
  'incomplete_or_delayed',
  'disputed_or_conflicting',
]);

export const DATA_STATUS_FLAGS = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated official portal URL' },
  { id: 'wrong_authority', label: 'Incorrect responsible authority or tier' },
  { id: 'rule_update', label: 'Updated budget circular, threshold, or rule version' },
  { id: 'missing_district', label: 'Missing state, district, or local-body portal' },
  { id: 'conflicting_info', label: 'Conflicting budget/expenditure figure across portals' },
]);

export const ENTRY_PROVENANCE_TYPES = Object.freeze([
  'illustrative_sample',
  'user_entered',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a string is a valid calendar ISO date (YYYY-MM-DD).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

/**
 * Validates required provenance fields on a source catalog record.
 * @param {Record<string, any>} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateSourceMetadata(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority.');
  if (!source.geography || typeof source.geography !== 'string') errors.push('Missing geography.');
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') errors.push('Missing ruleVersion.');
  if (!GOVERNANCE_TIERS.includes(source.tier)) errors.push(`Invalid governance tier: ${String(source.tier)}.`);
  if (typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://')) {
    errors.push('sourceUrl must use https://.');
  }
  if (source.lastVerifiedDate !== null && !isIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be YYYY-MM-DD or null.');
  }
  if (!source.fallbackChannel || typeof source.fallbackChannel !== 'string') {
    errors.push('Missing offline/physical fallbackChannel.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates core structural fields for a locally tracked ward-work note.
 * @param {Record<string, any>} entry
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateTrackingEntryShape(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') errors.push('Missing entry id.');
  if (!ENTRY_PROVENANCE_TYPES.includes(entry.provenance)) {
    errors.push('Invalid provenance tag.');
  }
  if (!BUDGET_HEAD_TYPES.includes(entry.budgetHeadId)) {
    errors.push('Invalid budget head.');
  }
  if (!WORK_CATEGORIES.includes(entry.categoryId)) {
    errors.push('Invalid work category.');
  }
  if (!TRACKING_STATUSES.includes(entry.status)) {
    errors.push('Invalid tracking status.');
  }
  if (entry.sanctionedAmountInr !== null && (typeof entry.sanctionedAmountInr !== 'number' || entry.sanctionedAmountInr < 0)) {
    errors.push('Sanctioned amount must be a non-negative number or null.');
  }
  if (entry.reportedSpendInr !== null && (typeof entry.reportedSpendInr !== 'number' || entry.reportedSpendInr < 0)) {
    errors.push('Reported spend must be a non-negative number or null.');
  }
  if (typeof entry.officiallyConfirmed !== 'boolean') {
    errors.push('officiallyConfirmed must be a boolean.');
  }
  return { valid: errors.length === 0, errors };
}
