/**
 * Strict schemas, enums, and validators for the
 * Fisheries Beneficiary Scheme Application and Pond Lease Notice Navigator (#6451).
 *
 * Civic Help Setu is an informational guide only: it does NOT submit
 * applications, process bids/leases, or determine legal/technical eligibility.
 */

export const STORAGE_SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const DEFAULT_STALE_THRESHOLD_DAYS = 180;

export const SCHEME_CATEGORIES = Object.freeze({
  ALL: 'all',
  BENEFICIARY_REGISTRATION: 'beneficiary_registration',
  POND_DEVELOPMENT: 'pond_development',
  INPUT_AND_SEED: 'input_and_seed',
  CREDIT_AND_INSURANCE: 'credit_and_insurance',
  COOPERATIVE_AND_WOMEN: 'cooperative_and_women',
  INFRASTRUCTURE_AND_COLDCHAIN: 'infrastructure_and_coldchain',
});

export const SCHEME_CATEGORY_LABELS = Object.freeze({
  [SCHEME_CATEGORIES.ALL]: 'All Scheme Categories',
  [SCHEME_CATEGORIES.BENEFICIARY_REGISTRATION]: 'Beneficiary & Digital Registry',
  [SCHEME_CATEGORIES.POND_DEVELOPMENT]: 'Pond Excavation & Renovation',
  [SCHEME_CATEGORIES.INPUT_AND_SEED]: 'Fish Seed, Feed & Input Support',
  [SCHEME_CATEGORIES.CREDIT_AND_INSURANCE]: 'Credit (KCC) & Group Insurance',
  [SCHEME_CATEGORIES.COOPERATIVE_AND_WOMEN]: 'Cooperative, SHG & Women Fisherfolk',
  [SCHEME_CATEGORIES.INFRASTRUCTURE_AND_COLDCHAIN]: 'Cold-Chain, Transport & Markets',
});

export const BENEFICIARY_TYPES = Object.freeze({
  ALL: 'all',
  INDIVIDUAL_FISHER: 'individual_fisher',
  AQUACULTURE_FARMER: 'aquaculture_farmer',
  WOMEN_SHG: 'women_shg',
  COOPERATIVE_SOCIETY: 'cooperative_society',
  SC_ST_PRIORITY: 'sc_st_priority',
  ENTREPRENEUR_FPO: 'entrepreneur_fpo',
});

export const BENEFICIARY_TYPE_LABELS = Object.freeze({
  [BENEFICIARY_TYPES.ALL]: 'All Beneficiary Categories',
  [BENEFICIARY_TYPES.INDIVIDUAL_FISHER]: 'Individual Fisher / Leaseholder',
  [BENEFICIARY_TYPES.AQUACULTURE_FARMER]: 'Inland Aquaculture Farmer',
  [BENEFICIARY_TYPES.WOMEN_SHG]: 'Women Self-Help Group (SHG)',
  [BENEFICIARY_TYPES.COOPERATIVE_SOCIETY]: 'Fisheries Cooperative Society',
  [BENEFICIARY_TYPES.SC_ST_PRIORITY]: 'SC / ST Priority Category (check state rule)',
  [BENEFICIARY_TYPES.ENTREPRENEUR_FPO]: 'Agri/Fisheries Entrepreneur / FFPO',
});

export const WATERBODY_TYPES = Object.freeze({
  ALL: 'all',
  GRAM_PANCHAYAT_POND: 'gram_panchayat_pond',
  REVENUE_TALAB_TANK: 'revenue_talab_tank',
  BEEL_OXBOW_LAKE: 'beel_oxbow_lake',
  RESERVOIR_CHECKDAM: 'reservoir_checkdam',
  MUNICIPAL_WATERBODY: 'municipal_waterbody',
  PRIVATE_LEASED_POND: 'private_leased_pond',
});

export const WATERBODY_TYPE_LABELS = Object.freeze({
  [WATERBODY_TYPES.ALL]: 'All Waterbody Types',
  [WATERBODY_TYPES.GRAM_PANCHAYAT_POND]: 'Gram Panchayat Pond (Pokhara / Tank)',
  [WATERBODY_TYPES.REVENUE_TALAB_TANK]: 'Revenue Department Talab / Irrigation Tank',
  [WATERBODY_TYPES.BEEL_OXBOW_LAKE]: 'Beel / Oxbow Lake / Wetland Waterbody',
  [WATERBODY_TYPES.RESERVOIR_CHECKDAM]: 'Reservoir / Check-Dam Waterbody',
  [WATERBODY_TYPES.MUNICIPAL_WATERBODY]: 'Municipal / Urban Local Body Pond',
  [WATERBODY_TYPES.PRIVATE_LEASED_POND]: 'Private Pond (Registered Lease Agreement)',
});

export const LOCALITY_TIERS = Object.freeze({
  GRAM_PANCHAYAT: 'gram_panchayat',
  BLOCK_TOWN: 'block_town',
  MUNICIPAL_URBAN: 'municipal_urban',
  SCHEDULED_FIFTH_SIXTH: 'scheduled_fifth_sixth',
});

export const LOCALITY_TIER_LABELS = Object.freeze({
  [LOCALITY_TIERS.GRAM_PANCHAYAT]: 'Rural Gram Panchayat',
  [LOCALITY_TIERS.BLOCK_TOWN]: 'Block / Town Panchayat / Semi-Urban',
  [LOCALITY_TIERS.MUNICIPAL_URBAN]: 'Municipal Council / Corporation',
  [LOCALITY_TIERS.SCHEDULED_FIFTH_SIXTH]: 'Scheduled / Fifth or Sixth Schedule Area',
});

export const DEPARTMENT_TRACKS = Object.freeze({
  FISHERIES_DEPT: 'fisheries_dept',
  PANCHAYATI_RAJ: 'panchayati_raj',
  REVENUE_LAND: 'revenue_land',
  JOINT_COMMITTEE: 'joint_committee',
});

export const DEPARTMENT_TRACK_LABELS = Object.freeze({
  [DEPARTMENT_TRACKS.FISHERIES_DEPT]: 'State Directorate / District Fisheries Office',
  [DEPARTMENT_TRACKS.PANCHAYATI_RAJ]: 'Panchayati Raj / Gram Sabha Pond Management',
  [DEPARTMENT_TRACKS.REVENUE_LAND]: 'Revenue / Tehsil / Land Reforms Department',
  [DEPARTMENT_TRACKS.JOINT_COMMITTEE]: 'Joint District Lease & Screening Committee',
});

export const SERVICE_VARIATIONS = Object.freeze({
  SCHEME_APPLICATION: 'scheme_application',
  POND_LEASE_BID: 'pond_lease_bid',
  LEASE_RENEWAL_TRANSFER: 'lease_renewal_transfer',
  NFDP_REGISTRY: 'nfdp_registry',
  OBJECTION_CORRECTION_APPEAL: 'objection_correction_appeal',
});

export const SERVICE_VARIATION_LABELS = Object.freeze({
  [SERVICE_VARIATIONS.SCHEME_APPLICATION]: 'Beneficiary Scheme Application & Subsidy Prep',
  [SERVICE_VARIATIONS.POND_LEASE_BID]: 'Public Pond / Waterbody Lease Notice & Auction Prep',
  [SERVICE_VARIATIONS.LEASE_RENEWAL_TRANSFER]: 'Lease Renewal, Patta Copy or Custody Verification',
  [SERVICE_VARIATIONS.NFDP_REGISTRY]: 'NFDP / Beneficiary ID Registration Prep',
  [SERVICE_VARIATIONS.OBJECTION_CORRECTION_APPEAL]: 'Defect Correction, Objection or Appeal Filing',
});

export const LEASE_NOTICE_STATUSES = Object.freeze({
  ALL: 'all',
  OPEN_NOTICE: 'open_notice',
  UPCOMING_AUCTION: 'upcoming_auction',
  UNDER_SCRUTINY: 'under_scrutiny',
  CLOSED_OR_AWARDED: 'closed_or_awarded',
  CANCELLED_REISSUED: 'cancelled_reissued',
});

export const LEASE_NOTICE_STATUS_LABELS = Object.freeze({
  [LEASE_NOTICE_STATUSES.ALL]: 'All Notice Statuses',
  [LEASE_NOTICE_STATUSES.OPEN_NOTICE]: 'Open Notice (Illustrative)',
  [LEASE_NOTICE_STATUSES.UPCOMING_AUCTION]: 'Upcoming Auction / Tender (Illustrative)',
  [LEASE_NOTICE_STATUSES.UNDER_SCRUTINY]: 'Under Committee Scrutiny (Illustrative)',
  [LEASE_NOTICE_STATUSES.CLOSED_OR_AWARDED]: 'Closed / Provisionally Awarded (Illustrative)',
  [LEASE_NOTICE_STATUSES.CANCELLED_REISSUED]: 'Cancelled / Re-issue Expected (Illustrative)',
});

export const APPLICATION_STAGES = Object.freeze([
  'authority_check',
  'beneficiary_registry',
  'document_readiness',
  'official_submission',
  'inspection_scrutiny',
  'sanction_or_appeal',
]);

export const SOURCE_DATA_STATUSES = Object.freeze({
  ACTIVE: 'active',
  STALE: 'stale',
  UNAVAILABLE: 'unavailable',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
});

export const CASE_RECORD_STATUSES = Object.freeze({
  PREPARING: 'preparing',
  READY_TO_SUBMIT_OFFICIALLY: 'ready_to_submit_officially',
  SUBMITTED_EXTERNALLY: 'submitted_externally',
  DEFECT_OR_CORRECTION: 'defect_or_correction',
  APPEAL_IN_PROGRESS: 'appeal_in_progress',
  CLOSED_LOCAL_LOG: 'closed_local_log',
});

export const CASE_RECORD_STATUS_LABELS = Object.freeze({
  [CASE_RECORD_STATUSES.PREPARING]: 'Preparing Documents (Local Draft)',
  [CASE_RECORD_STATUSES.READY_TO_SUBMIT_OFFICIALLY]: 'Ready for Official Portal / Office',
  [CASE_RECORD_STATUSES.SUBMITTED_EXTERNALLY]: 'Submitted on Official Portal (User-Logged)',
  [CASE_RECORD_STATUSES.DEFECT_OR_CORRECTION]: 'Defect / Query / Correction Stage',
  [CASE_RECORD_STATUSES.APPEAL_IN_PROGRESS]: 'Objection / Appeal Track',
  [CASE_RECORD_STATUSES.CLOSED_LOCAL_LOG]: 'Completed / Archived Locally',
});

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates strict YYYY-MM-DD real calendar dates (rejects 2026-02-30, 2026-13-01, etc.).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses a valid ISO date string into UTC milliseconds or returns null.
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.trim().split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Validates a waterbody area entered by a user (positive finite decimal in hectares, <= 10000 ha).
 */
export function validateAreaHectares(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, value: null, error: '' };
  }
  const parsed = Number(String(rawValue).trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return {
      valid: false,
      value: null,
      error: 'Enter a positive waterbody area in hectares (for example, 0.5 or 2.4).',
    };
  }
  if (parsed > 10000) {
    return {
      valid: false,
      value: null,
      error: 'Area above 10,000 hectares requires verification against a reservoir or district gazette notification.',
    };
  }
  return { valid: true, value: Number(parsed.toFixed(2)), error: '' };
}

/**
 * Validates a pond lease period in years (1 to 30 years typical indicative window).
 */
export function validateLeaseYears(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, value: null, error: '' };
  }
  const parsed = Number(String(rawValue).trim());
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 30) {
    return {
      valid: false,
      value: null,
      error: 'Lease tenure must be a whole number between 1 and 30 years (verify exact cap in state rules).',
    };
  }
  return { valid: true, value: parsed, error: '' };
}

/**
 * Validates an official source entry shape.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!Object.values(SOURCE_DATA_STATUSES).includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}.`);
  }
  if (source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (source.dataStatus !== SOURCE_DATA_STATUSES.UNAVAILABLE && source.url) {
    if (typeof source.url !== 'string' || !source.url.startsWith('https://')) {
      errors.push('Active source URLs must use https://.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates input payload for creating or updating a local practice case draft.
 */
export function validateDraftCaseInput(input, allowedStateIds = []) {
  const errors = {};
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  if (title.length < 4) {
    errors.title = 'Enter a short descriptive title (at least 4 characters). Do not enter personal names.';
  } else if (title.length > 120) {
    errors.title = 'Title must be 120 characters or fewer.';
  }

  if (allowedStateIds.length > 0 && !allowedStateIds.includes(input?.stateId)) {
    errors.stateId = 'Select a supported state/UT profile or "Other State / UT".';
  }

  if (!Object.values(SERVICE_VARIATIONS).includes(input?.serviceVariation)) {
    errors.serviceVariation = 'Select a valid service variation.';
  }

  if (!Object.values(BENEFICIARY_TYPES).includes(input?.beneficiaryType) || input?.beneficiaryType === BENEFICIARY_TYPES.ALL) {
    errors.beneficiaryType = 'Select a specific beneficiary category.';
  }

  if (!Object.values(WATERBODY_TYPES).includes(input?.waterbodyType) || input?.waterbodyType === WATERBODY_TYPES.ALL) {
    errors.waterbodyType = 'Select a specific waterbody type.';
  }

  if (!Object.values(LOCALITY_TIERS).includes(input?.localityTier)) {
    errors.localityTier = 'Select a locality tier.';
  }

  if (!Object.values(DEPARTMENT_TRACKS).includes(input?.departmentTrack)) {
    errors.departmentTrack = 'Select a department track.';
  }

  if (input?.currentStage && !APPLICATION_STAGES.includes(input.currentStage)) {
    errors.currentStage = 'Select a valid application stage.';
  }

  if (input?.targetDeadline && !isValidIsoDate(input.targetDeadline)) {
    errors.targetDeadline = 'Enter a valid calendar date (YYYY-MM-DD) or leave blank.';
  }

  const areaCheck = validateAreaHectares(input?.areaHectares);
  if (!areaCheck.valid) errors.areaHectares = areaCheck.error;

  const leaseCheck = validateLeaseYears(input?.leaseYears);
  if (!leaseCheck.valid) errors.leaseYears = leaseCheck.error;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedAreaHectares: areaCheck.value,
    normalizedLeaseYears: leaseCheck.value,
  };
}
