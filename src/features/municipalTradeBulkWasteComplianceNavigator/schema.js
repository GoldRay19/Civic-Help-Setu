/**
 * @file schema.js
 * @description Shared constants, enums, thresholds, freshness rules, and
 * structural validators for Issue #7314: Municipal Trade Waste and Bulk Waste
 * Generator Compliance Navigator.
 */

export const FEATURE_ID = 'municipal-trade-waste-bulk-waste-generator-compliance-navigator';
export const ISSUE_NUMBER = 7314;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-swm-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

/**
 * National Bulk Waste Generator (BWG) threshold criteria referenced under the
 * Solid Waste Management Rules framework (CPCB SWM portal / SWM Rules, 2026).
 * Meeting ANY single threshold triggers national BWG classification; stricter
 * local municipal by-laws may additionally apply.
 */
export const NATIONAL_BWG_THRESHOLDS = Object.freeze({
  wasteKgPerDay: 100,
  floorAreaSqm: 20000,
  waterLitersPerDay: 40000,
});

export const NATIONAL_ANNUAL_RETURN_DEADLINE = '30 June every year';

export const GOVERNANCE_TIERS = Object.freeze([
  'national',
  'state_spcb',
  'municipal_ulb',
  'ward_inspection',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  national: 'National (MoEFCC / CPCB / SBM-U)',
  state_spcb: 'State Pollution Control Board / PCC',
  municipal_ulb: 'Municipal Corporation / ULB By-Laws',
  ward_inspection: 'Ward / Sanitary Inspector / Authorised Collector',
});

export const RULE_LAYERS = Object.freeze([
  'national_rule',
  'national_portal',
  'state_oversight',
  'local_bylaw',
  'local_portal',
  'fee_schedule',
  'inspection_guidance',
]);

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const WASTE_STREAMS = Object.freeze([
  {
    id: 'wet',
    label: 'Wet (Biodegradable)',
    examples: 'Food scraps, vegetable/fruit peels, garden and floral waste',
    handling: 'Process on-site (composting/biomethanation) or route via authorised wet-waste processor / EBWGR pathway.',
    colorToken: 'wet',
  },
  {
    id: 'dry',
    label: 'Dry (Recyclable)',
    examples: 'Paper, cardboard, plastics, glass, metal, clean packaging',
    handling: 'Hand over segregated to authorised dry-waste recycler or Material Recovery Facility (MRF). Keep handover receipts.',
    colorToken: 'dry',
  },
  {
    id: 'sanitary',
    label: 'Sanitary Waste',
    examples: 'Diapers, sanitary napkins, tampons, used tissues (non-clinical)',
    handling: 'Wrap securely, mark clearly, and store separately to protect sanitation workers. Do not mix with wet or dry bins.',
    colorToken: 'sanitary',
  },
  {
    id: 'special_care',
    label: 'Special-Care / Domestic Hazardous',
    examples: 'Batteries, CFL/LED lamps, paint tins, expired medicines, small e-waste',
    handling: 'Store in leak-proof labelled container and transfer only to authorised collection points or designated agencies.',
    colorToken: 'special',
  },
]);

export const GENERATOR_CATEGORIES = Object.freeze([
  {
    id: 'housing_society',
    label: 'Residential Society / RWA / Gated Community',
    isTradeWaste: false,
    crossStreamAlert: null,
  },
  {
    id: 'hospitality_food',
    label: 'Hotel / Restaurant / Banquet / Cloud Kitchen',
    isTradeWaste: true,
    crossStreamAlert: 'Cooking oil/grease trap residue may require separate authorised collection under local municipal or pollution-control conditions.',
  },
  {
    id: 'healthcare',
    label: 'Hospital / Clinic / Nursing Home',
    isTradeWaste: true,
    crossStreamAlert: 'Infectious, sharps, pathological, and pharmaceutical clinical waste are NOT municipal solid waste. They are governed separately under Bio-Medical Waste Management Rules via the State Pollution Control Board.',
  },
  {
    id: 'commercial_mall',
    label: 'Office Park / Shopping Mall / Commercial Complex',
    isTradeWaste: true,
    crossStreamAlert: 'Bulk e-waste, fluorescent lamps, and packaging plastic may carry separate EPR or authorised recycler handover rules.',
  },
  {
    id: 'education_campus',
    label: 'School / College / University / Hostel Campus',
    isTradeWaste: false,
    crossStreamAlert: 'Laboratory chemicals and e-waste must be stored and handed over separately from the four municipal streams.',
  },
  {
    id: 'market_mandi',
    label: 'Market / Mandi / Fruit-Vegetable-Meat-Fish Vendor Cluster',
    isTradeWaste: true,
    crossStreamAlert: 'Meat, fish, and slaughterhouse waste require dedicated municipal sanitary handling; verify local market by-laws and slaughterhouse rules.',
  },
  {
    id: 'event_venue',
    label: 'Event Venue / Exhibition / Temporary Gathering',
    isTradeWaste: true,
    crossStreamAlert: 'Many municipal by-laws require prior event waste-management intimation and segregated collection plans regardless of permanent floor area.',
  },
  {
    id: 'small_trade',
    label: 'Small Shop / Micro-Enterprise (Below BWG Threshold)',
    isTradeWaste: true,
    crossStreamAlert: 'Even when below national BWG thresholds, local municipal trade-waste user charges, bin rules, and single-use plastic bans still apply.',
  },
]);

export const INSPECTION_OUTCOMES = Object.freeze([
  'self_check_pending',
  'compliant_noted',
  'improvement_notice',
  'show_cause_notice',
  'penalty_or_ec_proposed',
  'disputed_under_review',
  'resolved_with_proof',
  'status_unavailable',
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  USER_ENTERED: 'user_entered',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or changed municipal / portal URL' },
  { id: 'wrong_threshold', label: 'Local BWG threshold differs from listed note' },
  { id: 'fee_update', label: 'Updated fee, user-charge, or penalty schedule' },
  { id: 'conflicting_bylaw', label: 'Conflict between municipal by-law and SWM Rules, 2026' },
  { id: 'missing_city', label: 'Missing city / ULB by-law or SPCB mapping' },
]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const clean = value.trim();
  const parsed = new Date(`${clean}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(clean);
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority name.');
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid governance tier: ${String(source.tier)}.`);
  }
  if (!RULE_LAYERS.includes(source.ruleLayer)) {
    errors.push(`Invalid ruleLayer: ${String(source.ruleLayer)}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction scope.');
  }
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (source.sourceUrl !== null) {
    if (typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://')) {
      errors.push(`sourceUrl must be HTTPS or null when unavailable: ${String(source.sourceUrl)}.`);
    }
  } else if (!source.unavailableReason || typeof source.unavailableReason !== 'string') {
    errors.push('Sources with null sourceUrl must provide unavailableReason.');
  }
  if (source.lastVerifiedDate !== null && !isIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (
    source.declaredStatus &&
    !['verified', 'stale', 'incomplete', 'conflicting', 'unavailable'].includes(source.declaredStatus)
  ) {
    errors.push(`Invalid declaredStatus: ${String(source.declaredStatus)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateLogRecordSchema(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Log record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.maskedFacilityRef || typeof record.maskedFacilityRef !== 'string') {
    errors.push('Missing maskedFacilityRef.');
  }
  if (!record.cityId || typeof record.cityId !== 'string') errors.push('Missing cityId.');
  if (!record.categoryId || typeof record.categoryId !== 'string') errors.push('Missing categoryId.');
  if (!isIsoDate(record.logDate)) errors.push('logDate must be YYYY-MM-DD.');
  if (!WASTE_STREAMS.some((s) => s.id === record.streamId)) {
    errors.push(`Invalid streamId: ${String(record.streamId)}.`);
  }
  const qty = Number(record.quantityKg);
  if (!Number.isFinite(qty) || qty < 0 || qty > 100000) {
    errors.push('quantityKg must be a number between 0 and 100000.');
  }
  if (!INSPECTION_OUTCOMES.includes(record.inspectionStatus)) {
    errors.push(`Invalid inspectionStatus: ${String(record.inspectionStatus)}.`);
  }
  return { valid: errors.length === 0, errors };
}
