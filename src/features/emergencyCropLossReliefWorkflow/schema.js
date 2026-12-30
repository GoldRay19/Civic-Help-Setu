/**
 * @file schema.js
 * @description Domain enums, constants, freshness thresholds, and strict validators
 * for Issue #8097: Emergency crop loss assessment and farmer relief claim preparation workflow.
 */

export const ISSUE_REF = '#8097';
export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '1.0.0';
export const STORAGE_KEY = 'chs_emergency_crop_loss_8097_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const INDEPENDENCE_NOTICE =
  'Informational preparation guide only. Civic Help Setu is not a government portal, revenue office, disaster management authority, or insurer. It does not file claims, verify live status, or promise eligibility, assessment approval, or compensation outcomes.';

export const NON_PROMISE_NOTICE =
  'No eligibility or compensation outcome is guaranteed. Scheme norms, loss thresholds, and payouts depend entirely on official season notifications, government calamity declarations, verified field assessments, and authority decisions.';

export const SCHEME_PILLARS = Object.freeze({
  CROP_INSURANCE: 'crop_insurance',
  GOVERNMENT_RELIEF: 'government_relief',
  OTHER_SCHEMES: 'other_schemes',
});

export const SCHEME_PILLAR_LABELS = Object.freeze({
  [SCHEME_PILLARS.CROP_INSURANCE]: 'Crop Insurance (PMFBY / RWBCIS / State Insurance)',
  [SCHEME_PILLARS.GOVERNMENT_RELIEF]: 'Government Disaster Relief (SDRF / NDRF Input Subsidy)',
  [SCHEME_PILLARS.OTHER_SCHEMES]: 'Other Schemes & Complementary Support',
});

export const VERIFICATION_STATUS = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  OUTDATED: 'outdated',
  PARTIAL: 'partial',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  OUT_OF_SCOPE: 'out_of_scope',
});

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  national_scheme: Object.freeze({ agingAfter: 90, outdatedAfter: 180 }),
  disaster_norms: Object.freeze({ agingAfter: 90, outdatedAfter: 180 }),
  state_portal: Object.freeze({ agingAfter: 60, outdatedAfter: 120 }),
  grievance_portal: Object.freeze({ agingAfter: 60, outdatedAfter: 150 }),
  district_notice: Object.freeze({ agingAfter: 14, outdatedAfter: 30 }),
  weather_alert: Object.freeze({ agingAfter: 30, outdatedAfter: 60 }),
  legal_aid: Object.freeze({ agingAfter: 90, outdatedAfter: 180 }),
});

export const PERIL_TYPES = Object.freeze([
  {
    id: 'localized_calamity',
    label: 'Localized calamity (hailstorm, cloudburst, landslide, inundation, natural fire)',
    approach: 'individual',
    pmfbyIndividual72h: true,
    sdrfNotificationCheck: true,
    safetyCaution:
      'Active flooding, hail, lightning, landslides, or fire zones are hazardous. Wait for official clearance before visiting any field.',
  },
  {
    id: 'post_harvest_loss',
    label: 'Post-harvest damage (cut-and-spread crop in field damaged by rain/cyclone/hail)',
    approach: 'individual',
    pmfbyIndividual72h: true,
    pmfbyMaxPostHarvestDays: 14,
    sdrfNotificationCheck: true,
    safetyCaution:
      'Stay clear of slick embankments, fallen branches, and downed power lines after storms or cyclones.',
  },
  {
    id: 'flood_widespread',
    label: 'Widespread flood, cyclone, or heavy unseasonal rain',
    approach: 'area_or_mixed',
    pmfbyIndividual72h: false,
    sdrfNotificationCheck: true,
    safetyCaution:
      'Never wade into floodwater, fast currents, or submerged fields to take photos. Use dry elevated viewpoints only after authorities declare the area safe.',
  },
  {
    id: 'drought_dry_spell',
    label: 'Drought, deficit rainfall, or prevented/failed sowing',
    approach: 'area',
    pmfbyIndividual72h: false,
    sdrfNotificationCheck: true,
    safetyCaution:
      'During severe heatwaves, avoid midday field inspections; carry water and coordinate with local officials.',
  },
  {
    id: 'wildlife_attack',
    label: 'Wild animal crop damage',
    approach: 'state_specific',
    pmfbyIndividual72h: false,
    sdrfNotificationCheck: false,
    safetyCaution:
      'Never approach or track wild animals for evidence. Report immediately to the Forest Department / local office from a safe distance.',
  },
  {
    id: 'unknown_other',
    label: 'Other / unsure peril type',
    approach: 'unconfirmed',
    pmfbyIndividual72h: null,
    sdrfNotificationCheck: true,
    safetyCaution:
      'If any hazard is present (water, electricity, unstable soil, heat, wildlife), prioritize safety and call 112 for emergencies.',
  },
]);

export const CROP_STAGES = Object.freeze([
  { id: 'standing', label: 'Standing crop in field' },
  { id: 'cut_drying', label: 'Harvested & cut-and-spread in field (drying)' },
  { id: 'prevented_sowing', label: 'Prevented / failed sowing or germination' },
  { id: 'perennial_horticulture', label: 'Perennial / horticulture / plantation crop' },
  { id: 'unsure', label: 'Not sure / verify with local office' },
]);

export const ENROLMENT_STATUSES = Object.freeze([
  { id: 'insured_loanee', label: 'Insured via KCC / bank crop loan (loanee)' },
  { id: 'insured_non_loanee', label: 'Voluntarily insured (CSC / bank / NCIP non-loanee)' },
  { id: 'not_insured', label: 'Not enrolled in PMFBY / RWBCIS this season' },
  { id: 'unsure', label: 'Unsure whether enrolled this season' },
]);

export const TENANCY_TYPES = Object.freeze([
  { id: 'owner_cultivator', label: 'Landowner / self-cultivator' },
  { id: 'tenant_sharecropper', label: 'Tenant farmer / sharecropper / lessee' },
  { id: 'unsure', label: 'Joint holding / disputed record / unsure' },
]);

export const CROP_SEASONS = Object.freeze([
  { id: 'kharif', label: 'Kharif (Monsoon)' },
  { id: 'rabi', label: 'Rabi (Winter)' },
  { id: 'zaid', label: 'Zaid / Summer' },
  { id: 'perennial', label: 'Annual / Perennial' },
]);

export const STATE_OPTIONS = Object.freeze([
  { code: 'MH', name: 'Maharashtra' },
  { code: 'UP', name: 'Uttar Pradesh' },
  { code: 'BR', name: 'Bihar' },
  { code: 'RJ', name: 'Rajasthan' },
  { code: 'GJ', name: 'Gujarat' },
  { code: 'OD', name: 'Odisha' },
  { code: 'KA', name: 'Karnataka' },
  { code: 'HR', name: 'Haryana' },
  { code: 'WB', name: 'West Bengal' },
  { code: 'JH', name: 'Jharkhand' },
  { code: 'TN', name: 'Tamil Nadu' },
  { code: 'AS', name: 'Assam' },
  { code: 'KL', name: 'Kerala' },
  { code: 'MP', name: 'Madhya Pradesh' },
  { code: 'OTHER', name: 'Other State / UT (Central Baseline Fallback)' },
]);

export const VALID_PERIL_IDS = new Set(PERIL_TYPES.map((p) => p.id));
export const VALID_STAGE_IDS = new Set(CROP_STAGES.map((s) => s.id));
export const VALID_ENROLMENT_IDS = new Set(ENROLMENT_STATUSES.map((e) => e.id));
export const VALID_TENANCY_IDS = new Set(TENANCY_TYPES.map((t) => t.id));
export const VALID_SEASON_IDS = new Set(CROP_SEASONS.map((s) => s.id));
export const VALID_STATE_CODES = new Set(STATE_OPTIONS.map((s) => s.code));

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'broken_or_moved_link', label: 'Broken, redirected, or moved official URL' },
  { id: 'outdated_deadline_or_norm', label: 'Outdated deadline, guideline, or relief norm' },
  { id: 'state_variation_change', label: 'State scheme or portal variation changed' },
  { id: 'missing_official_form', label: 'Missing official form or circular reference' },
  { id: 'other_factual_gap', label: 'Other factual gap or conflict' },
]);

export const SAFETY_LEVELS = Object.freeze({
  SAFE_REMOTE: 'safe_remote',
  SAFE_DOCUMENTS: 'safe_documents',
  CONDITIONAL_DRY_VANTAGE: 'conditional_dry_vantage',
  OFFICIAL_INSPECTION_ONLY: 'official_inspection_only',
});

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function createDefaultGuideInput() {
  return {
    stateCode: 'MH',
    perilId: 'localized_calamity',
    cropStageId: 'standing',
    seasonId: 'kharif',
    enrolmentStatusId: 'unsure',
    tenancyTypeId: 'owner_cultivator',
    eventDate: '',
    harvestDate: '',
    hasLostDocuments: false,
  };
}

export function validateGuideInput(raw = {}) {
  const errors = {};
  const defaults = createDefaultGuideInput();
  const stateCode = VALID_STATE_CODES.has(raw.stateCode) ? raw.stateCode : defaults.stateCode;
  const perilId = VALID_PERIL_IDS.has(raw.perilId) ? raw.perilId : defaults.perilId;
  const cropStageId = VALID_STAGE_IDS.has(raw.cropStageId) ? raw.cropStageId : defaults.cropStageId;
  const seasonId = VALID_SEASON_IDS.has(raw.seasonId) ? raw.seasonId : defaults.seasonId;
  const enrolmentStatusId = VALID_ENROLMENT_IDS.has(raw.enrolmentStatusId)
    ? raw.enrolmentStatusId
    : defaults.enrolmentStatusId;
  const tenancyTypeId = VALID_TENANCY_IDS.has(raw.tenancyTypeId)
    ? raw.tenancyTypeId
    : defaults.tenancyTypeId;

  const eventDate = typeof raw.eventDate === 'string' ? raw.eventDate.trim() : '';
  const harvestDate = typeof raw.harvestDate === 'string' ? raw.harvestDate.trim() : '';

  if (eventDate && !isValidIsoDate(eventDate)) {
    errors.eventDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }
  if (harvestDate && !isValidIsoDate(harvestDate)) {
    errors.harvestDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }
  if (!errors.eventDate && !errors.harvestDate && eventDate && harvestDate && harvestDate > eventDate) {
    errors.harvestDate =
      'Harvest date cannot be later than the damage date for post-harvest comparison.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    input: {
      stateCode,
      perilId,
      cropStageId,
      seasonId,
      enrolmentStatusId,
      tenancyTypeId,
      eventDate: errors.eventDate ? '' : eventDate,
      harvestDate: errors.harvestDate ? '' : harvestDate,
      hasLostDocuments: Boolean(raw.hasLostDocuments),
    },
  };
}
