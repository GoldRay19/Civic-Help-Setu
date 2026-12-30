/**
 * @file schema.js
 * @description Versioned domain contracts, enums, freshness thresholds, and input
 * validation helpers for Issue #8130:
 * Emergency public market closure, essential goods access and price grievance navigator.
 */

export const ISSUE_NUMBER = 8130;
export const ROUTE_PATH = 'emergency-market-closure-price-grievance-navigator';
export const SCHEMA_VERSION = 'emergency-market-price-grievance/v1';
export const CATALOG_VERSION = '2026-12-30.1';
export const STORAGE_KEY = 'chs_emergency_market_price_grievance_8130_v1';
export const DEFAULT_REFERENCE_TIMESTAMP = '2026-12-30T16:55:00+05:30';

export const RECORD_CATEGORIES = Object.freeze({
  MARKET_CLOSURE_NOTICE: 'market_closure_notice',
  AUTHORIZED_DISTRIBUTION: 'authorized_distribution',
  OFFICIAL_PRICE_BENCHMARK: 'official_price_benchmark',
  CONSUMER_HELPLINE: 'consumer_helpline',
  LEGAL_METROLOGY: 'legal_metrology',
  GRIEVANCE_CHANNEL: 'grievance_channel',
  STATUTORY_FRAMEWORK: 'statutory_framework',
});

export const RECORD_CATEGORY_LABELS = Object.freeze({
  [RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE]: 'Market Closure & Emergency Alert Notice',
  [RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION]: 'Authorized Essential-Goods Distribution Network',
  [RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK]: 'Official Price Monitoring & Benchmark',
  [RECORD_CATEGORIES.CONSUMER_HELPLINE]: 'Consumer Helpline',
  [RECORD_CATEGORIES.LEGAL_METROLOGY]: 'Legal Metrology Authority',
  [RECORD_CATEGORIES.GRIEVANCE_CHANNEL]: 'Price & Availability Grievance Channel',
  [RECORD_CATEGORIES.STATUTORY_FRAMEWORK]: 'Statutory Framework',
});

export const SOURCE_CLASSES = Object.freeze({
  OFFICIAL_VERIFIED: 'official_verified',
  RESIDENT_REPORTED_UNVERIFIED: 'resident_reported_unverified',
});

export const AUTHORITY_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL: 'local',
  COOPERATIVE_NODAL: 'cooperative_nodal',
});

export const AUTHORITY_LEVEL_LABELS = Object.freeze({
  [AUTHORITY_LEVELS.CENTRAL]: 'Central / National Authority',
  [AUTHORITY_LEVELS.STATE]: 'State / UT Department',
  [AUTHORITY_LEVELS.DISTRICT]: 'District Authority',
  [AUTHORITY_LEVELS.LOCAL]: 'Local Body / Market Committee',
  [AUTHORITY_LEVELS.COOPERATIVE_NODAL]: 'Authorized Cooperative / Nodal Network',
});

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  PARTIAL: 'partial',
  CONFLICTING: 'conflicting',
  OUTDATED: 'outdated',
  UNAVAILABLE: 'unavailable',
});

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  [VERIFICATION_STATUSES.VERIFIED]: 'Verified official portal',
  [VERIFICATION_STATUSES.PARTIAL]: 'Partial directory coverage',
  [VERIFICATION_STATUSES.CONFLICTING]: 'Portal transition / check current link',
  [VERIFICATION_STATUSES.OUTDATED]: 'Review overdue',
  [VERIFICATION_STATUSES.UNAVAILABLE]: 'Direct local link unavailable',
});

/**
 * Re-verification cadence (days) by record category.
 * Market closure notices and emergency alerts age much faster than statutes.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  [RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE]: Object.freeze({ aging: 7, stale: 14 }),
  [RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION]: Object.freeze({ aging: 30, stale: 60 }),
  [RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK]: Object.freeze({ aging: 7, stale: 21 }),
  [RECORD_CATEGORIES.CONSUMER_HELPLINE]: Object.freeze({ aging: 60, stale: 120 }),
  [RECORD_CATEGORIES.LEGAL_METROLOGY]: Object.freeze({ aging: 60, stale: 120 }),
  [RECORD_CATEGORIES.GRIEVANCE_CHANNEL]: Object.freeze({ aging: 60, stale: 120 }),
  [RECORD_CATEGORIES.STATUTORY_FRAMEWORK]: Object.freeze({ aging: 120, stale: 240 }),
});

export const STATE_OPTIONS = Object.freeze([
  { code: 'ALL', label: 'All India (National & Mapped States)' },
  { code: 'MH', label: 'Maharashtra' },
  { code: 'DL', label: 'Delhi (NCT)' },
  { code: 'KL', label: 'Kerala' },
  { code: 'GA', label: 'Goa' },
  { code: 'UP', label: 'Uttar Pradesh' },
  { code: 'TN', label: 'Tamil Nadu' },
  { code: 'KA', label: 'Karnataka' },
  { code: 'WB', label: 'West Bengal' },
  { code: 'TS', label: 'Telangana' },
  { code: 'GJ', label: 'Gujarat' },
  { code: 'RJ', label: 'Rajasthan' },
  { code: 'OD', label: 'Odisha' },
  { code: 'BR', label: 'Bihar' },
  { code: 'OTHER', label: 'Other State / Union Territory' },
]);

export const STATE_CODE_SET = new Set(STATE_OPTIONS.map((item) => item.code));

export const GRIEVANCE_ISSUE_TYPES = Object.freeze([
  {
    id: 'mrp_overcharge',
    label: 'Packaged goods charged above printed MRP',
  },
  {
    id: 'short_weight',
    label: 'Short weight, tampered seal, or unverified weighing scale',
  },
  {
    id: 'essential_price_spike',
    label: 'Essential food/grocery price spike or suspected hoarding',
  },
  {
    id: 'fps_ration_shortage',
    label: 'Fair Price Shop (ration) closure, denial, or entitlement mismatch',
  },
  {
    id: 'medicine_overcharge',
    label: 'Medicine or medical device price ceiling concern (DPCO)',
  },
  {
    id: 'market_closure_inquiry',
    label: 'Emergency market closure or alternate supply point verification',
  },
  {
    id: 'formal_commission_claim',
    label: 'Unresolved refund or unfair trade practice (formal legal claim)',
  },
]);

export const GRIEVANCE_ISSUE_TYPE_SET = new Set(GRIEVANCE_ISSUE_TYPES.map((item) => item.id));

export const ESSENTIAL_ITEM_GROUPS = Object.freeze([
  { id: 'foodgrains', label: 'Foodgrains & Atta / Rice / Pulses' },
  { id: 'produce', label: 'Onions, Tomatoes & Staple Vegetables' },
  { id: 'edible_oil', label: 'Edible Oils & Sugar' },
  { id: 'dairy', label: 'Milk & Dairy' },
  { id: 'fuel_lpg', label: 'Domestic Fuel / LPG' },
  { id: 'medicines', label: 'Essential Medicines (Separate NPPA channel)' },
  { id: 'water_hygiene', label: 'Packaged Drinking Water & Basic Hygiene' },
  { id: 'other', label: 'Other Essential Commodity' },
]);

export const ESSENTIAL_ITEM_GROUP_SET = new Set(ESSENTIAL_ITEM_GROUPS.map((item) => item.id));

export const AVAILABILITY_OBSERVATION_STATUSES = Object.freeze([
  { id: 'open_normal', label: 'Resident noted open at observed time (not guaranteed now)' },
  { id: 'temporarily_closed', label: 'Resident noted shuttered / closed at observed time' },
  { id: 'limited_items', label: 'Resident noted limited essential items at observed time' },
  { id: 'queue_reported', label: 'Resident noted long queue at observed time' },
  { id: 'unconfirmed', label: 'Unconfirmed / heard second-hand (do not treat as verified)' },
]);

export const AVAILABILITY_OBSERVATION_STATUS_SET = new Set(
  AVAILABILITY_OBSERVATION_STATUSES.map((item) => item.id)
);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_url', label: 'Official URL is broken or moved' },
  { id: 'outdated_helpline', label: 'Helpline number or hours changed' },
  { id: 'new_official_notice', label: 'New official circular or closure notice portal' },
  { id: 'wrong_jurisdiction', label: 'Authority or state mapping looks incorrect' },
  { id: 'missing_state_portal', label: 'Missing state Legal Metrology / Civil Supplies link' },
]);

export const CORRECTION_ISSUE_TYPE_SET = new Set(CORRECTION_ISSUE_TYPES.map((item) => item.id));

export const TAB_CATEGORY_MAP = Object.freeze({
  closures: [RECORD_CATEGORIES.MARKET_CLOSURE_NOTICE],
  distribution: [RECORD_CATEGORIES.AUTHORIZED_DISTRIBUTION],
  prices: [
    RECORD_CATEGORIES.OFFICIAL_PRICE_BENCHMARK,
    RECORD_CATEGORIES.STATUTORY_FRAMEWORK,
  ],
  helplines: [
    RECORD_CATEGORIES.CONSUMER_HELPLINE,
    RECORD_CATEGORIES.LEGAL_METROLOGY,
    RECORD_CATEGORIES.GRIEVANCE_CHANNEL,
  ],
});

export const DEFAULT_LOCAL_PREFERENCES = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  consentToStoreLocally: false,
  selectedState: 'ALL',
  checkedChecklistIds: Object.freeze([]),
});

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || value.trim() === '') return false;
  if (isValidIsoDate(value)) return true;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function normalizeStateCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return STATE_CODE_SET.has(code) ? code : 'ALL';
}

export function validateReportedObservationInput(input = {}) {
  const errors = [];
  const itemGroup = typeof input.itemGroup === 'string' ? input.itemGroup : '';
  const itemName = typeof input.itemName === 'string' ? input.itemName.trim() : '';
  const unitLabel = typeof input.unitLabel === 'string' ? input.unitLabel.trim() : '';
  const observedPriceRaw =
    input.observedPriceInr === '' || input.observedPriceInr === null || input.observedPriceInr === undefined
      ? ''
      : String(input.observedPriceInr).trim();
  const printedMrpRaw =
    input.printedMrpInr === '' || input.printedMrpInr === null || input.printedMrpInr === undefined
      ? ''
      : String(input.printedMrpInr).trim();
  const observedAt = typeof input.observedAt === 'string' ? input.observedAt.trim() : '';
  const generalArea = typeof input.generalArea === 'string' ? input.generalArea.trim() : '';
  const availabilityStatus =
    typeof input.availabilityStatus === 'string' ? input.availabilityStatus : 'unconfirmed';
  const stateCode = normalizeStateCode(input.stateCode);

  if (!ESSENTIAL_ITEM_GROUP_SET.has(itemGroup)) {
    errors.push('Select an essential item category.');
  }
  if (!itemName || itemName.length < 2) {
    errors.push('Enter a short commodity name (for example: onion, packaged milk, rice).');
  }
  if (!unitLabel) {
    errors.push('Enter the unit measured (for example: 1 kg, 1 litre, 500 g pack).');
  }

  let observedPriceInr = null;
  if (observedPriceRaw !== '') {
    const parsedPrice = Number(observedPriceRaw);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 100000) {
      errors.push('Observed price must be a positive number under 100,000 INR.');
    } else {
      observedPriceInr = Math.round(parsedPrice * 100) / 100;
    }
  }

  let printedMrpInr = null;
  if (printedMrpRaw !== '') {
    const parsedMrp = Number(printedMrpRaw);
    if (!Number.isFinite(parsedMrp) || parsedMrp <= 0 || parsedMrp > 100000) {
      errors.push('Printed MRP (if applicable) must be a positive number under 100,000 INR.');
    } else {
      printedMrpInr = Math.round(parsedMrp * 100) / 100;
    }
  }

  if (observedPriceInr === null && !AVAILABILITY_OBSERVATION_STATUS_SET.has(availabilityStatus)) {
    errors.push('Provide either an observed price or an observed availability note.');
  }

  if (!isValidIsoTimestamp(observedAt)) {
    errors.push('Enter a valid observation date or ISO timestamp (YYYY-MM-DD).');
  }

  if (!generalArea || generalArea.length < 3) {
    errors.push('Enter only a general locality or market area (avoid private addresses or owner names).');
  }

  if (!AVAILABILITY_OBSERVATION_STATUS_SET.has(availabilityStatus)) {
    errors.push('Select a valid observed availability status.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      stateCode,
      itemGroup,
      itemName,
      unitLabel,
      observedPriceInr,
      printedMrpInr,
      observedAt,
      generalArea,
      availabilityStatus,
      notes: typeof input.notes === 'string' ? input.notes : '',
    },
  };
}

export function validateGrievanceDraftInput(input = {}) {
  const errors = [];
  const issueType = typeof input.issueType === 'string' ? input.issueType : '';
  const stateCode = normalizeStateCode(input.stateCode);
  const incidentDate = typeof input.incidentDate === 'string' ? input.incidentDate.trim() : '';
  const generalLocality =
    typeof input.generalLocality === 'string' ? input.generalLocality.trim() : '';
  const factualSummary =
    typeof input.factualSummary === 'string' ? input.factualSummary.trim() : '';

  if (!GRIEVANCE_ISSUE_TYPE_SET.has(issueType)) {
    errors.push('Choose a grievance category.');
  }
  if (!isValidIsoDate(incidentDate)) {
    errors.push('Enter a valid incident date (YYYY-MM-DD).');
  }
  if (!generalLocality || generalLocality.length < 3) {
    errors.push('Enter a general market area, ward, or town without personal home addresses.');
  }
  if (!factualSummary || factualSummary.length < 15) {
    errors.push('Add at least 15 characters describing the factual discrepancy observed.');
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      issueType,
      stateCode,
      incidentDate,
      generalLocality,
      factualSummary,
      receiptAvailable: Boolean(input.receiptAvailable),
      photoEvidenceAvailable: Boolean(input.photoEvidenceAvailable),
    },
  };
}
