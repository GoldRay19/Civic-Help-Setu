/**
 * @file schema.js
 * @description Constants, enums, freshness thresholds, and boundary validation
 * for Issue #8034: Suspected Gas Leak Public Reporting & Emergency Authority Navigator.
 */

export const FEATURE_ID = 'suspected-gas-leak-reporting-navigator';
export const ROUTE_PATH = '/learn/suspected-gas-leak-reporting-navigator';
export const ISSUE_NUMBER = 8034;
export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026.12.30.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_suspected_gas_leak_nav_v1';

export const GAS_TYPES = Object.freeze([
  { id: 'lpg_cylinder', label: 'LPG cylinder (domestic / commercial)' },
  { id: 'png_cgd', label: 'Piped Natural Gas (PNG / CGD)' },
  { id: 'excavation_outdoor', label: 'Outdoor street / excavation pipeline strike' },
  { id: 'industrial_chemical', label: 'Industrial / chemical odour or plant release' },
  { id: 'unknown', label: 'Unknown source / not sure (LPG vs PNG)' },
]);

export const SITUATION_TYPES = Object.freeze([
  {
    id: 'active_smell_or_sound',
    label: 'Active smell of gas, hissing sound, or suspected indoor leak',
    urgency: 'emergency',
  },
  {
    id: 'suspected_outdoor_pipe',
    label: 'Outdoor pipeline damage, digging strike, or strong odour outdoors',
    urgency: 'emergency',
  },
  {
    id: 'post_incident_followup',
    label: 'After an incident — safety clearance, record keeping, or escalation',
    urgency: 'followup',
  },
  {
    id: 'routine_billing_or_meter',
    label: 'Routine billing dispute, refill delay, subsidy, or service complaint',
    urgency: 'billing',
  },
]);

export const JURISDICTION_OPTIONS = Object.freeze([
  {
    id: 'delhi_ncr_igl',
    label: 'Delhi / Noida / Greater Noida / Ghaziabad (IGL area)',
    region: 'Delhi NCR & adjoining UP',
  },
  {
    id: 'mumbai_mmr_mgl',
    label: 'Mumbai / Thane / Raigad (MGL area)',
    region: 'Maharashtra (MMR)',
  },
  {
    id: 'pune_pimpri_mngl',
    label: 'Pune / Pimpri-Chinchwad (MNGL area)',
    region: 'Maharashtra (Pune region)',
  },
  {
    id: 'gujarat_ggl',
    label: 'Gujarat Gas Geographical Areas (selected Gujarat & other GAs)',
    region: 'Gujarat (check bill for zone)',
  },
  {
    id: 'multi_state_atgl',
    label: 'Adani Total Gas Geographical Areas (multi-state — verify GA)',
    region: 'Multiple States / UTs',
  },
  {
    id: 'ambiguous_border',
    label: 'Border area, housing society, or unsure which utility serves this address',
    region: 'Ambiguous / overlapping GA',
  },
  {
    id: 'other_india',
    label: 'Other Indian State / UT / District (use national directory)',
    region: 'All India fallback',
  },
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'ambiguous',
  'aging',
  'stale',
  'outdated',
  'unavailable',
  'billing_only',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  emergency_helpline: Object.freeze({ aging: 60, stale: 120, outdated: 240 }),
  cgd_utility: Object.freeze({ aging: 45, stale: 90, outdated: 180 }),
  regulator_directory: Object.freeze({ aging: 60, stale: 120, outdated: 240 }),
  safety_guideline: Object.freeze({ aging: 90, stale: 180, outdated: 365 }),
  billing_grievance: Object.freeze({ aging: 60, stale: 120, outdated: 240 }),
  local_notice: Object.freeze({ aging: 30, stale: 60, outdated: 120 }),
});

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'wrong_number', label: 'Incorrect or changed helpline number' },
  { id: 'outdated_url', label: 'Broken or changed official URL' },
  { id: 'ambiguous_provider', label: 'Provider / Geographical Area boundary ambiguity' },
  { id: 'missing_jurisdiction', label: 'Missing state, district, or authorized CGD utility' },
  { id: 'incorrect_hours', label: 'Incorrect hours or availability note' },
  { id: 'other', label: 'Other factual update' },
]);

export const DEFAULT_LOOKUP_INPUT = Object.freeze({
  gasType: 'unknown',
  situation: 'active_smell_or_sound',
  jurisdictionId: 'other_india',
  searchQuery: '',
  includeOutdated: false,
});

const VALID_GAS_TYPES = new Set(GAS_TYPES.map((g) => g.id));
const VALID_SITUATIONS = new Set(SITUATION_TYPES.map((s) => s.id));
const VALID_JURISDICTIONS = new Set(JURISDICTION_OPTIONS.map((j) => j.id));
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates and normalizes lookup inputs before routing or persisting.
 * @param {unknown} raw
 * @returns {{ valid: boolean, normalized: typeof DEFAULT_LOOKUP_INPUT, errors: Record<string, string> }}
 */
export function validateLookupInput(raw) {
  const errors = {};
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};

  let gasType = DEFAULT_LOOKUP_INPUT.gasType;
  if (typeof src.gasType === 'string' && VALID_GAS_TYPES.has(src.gasType)) {
    gasType = src.gasType;
  } else if (src.gasType !== undefined) {
    errors.gasType = 'Select a valid gas or supply type.';
  }

  let situation = DEFAULT_LOOKUP_INPUT.situation;
  if (typeof src.situation === 'string' && VALID_SITUATIONS.has(src.situation)) {
    situation = src.situation;
  } else if (src.situation !== undefined) {
    errors.situation = 'Select a valid situation type.';
  }

  let jurisdictionId = DEFAULT_LOOKUP_INPUT.jurisdictionId;
  if (typeof src.jurisdictionId === 'string' && VALID_JURISDICTIONS.has(src.jurisdictionId)) {
    jurisdictionId = src.jurisdictionId;
  } else if (src.jurisdictionId !== undefined) {
    errors.jurisdictionId = 'Select a valid jurisdiction or choose the All India fallback.';
  }

  const searchQuery =
    typeof src.searchQuery === 'string' ? src.searchQuery.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80) : '';

  const includeOutdated = Boolean(src.includeOutdated);

  return {
    valid: Object.keys(errors).length === 0,
    normalized: {
      gasType,
      situation,
      jurisdictionId,
      searchQuery,
      includeOutdated,
    },
    errors,
  };
}

/**
 * Validates whether a correction category is allowed.
 * @param {unknown} category
 * @returns {boolean}
 */
export function isValidCorrectionCategory(category) {
  return typeof category === 'string' && VALID_CORRECTION_CATEGORIES.has(category);
}

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD date string.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}
