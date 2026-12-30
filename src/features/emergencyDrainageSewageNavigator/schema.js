/**
 * @file schema.js
 * @description Versioned domain constants, enums, freshness tiers, schema validation,
 * and forward migration helpers for Issue #8120:
 * Emergency public drainage overflow and sewage exposure reporting navigator.
 *
 * Explicit boundary: Local records track user notes and preparation checklists only.
 * They MUST never claim official government submission or verification.
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs.emergency_drainage_sewage_navigator.v1';
export const MAX_LOCAL_REPORTS = 100;
export const MAX_TIMELINE_EVENTS = 60;

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  LOCAL_REPORT: 'local_report',
  PRIVATE_NOTE: 'private_note',
  SYNTHETIC_SAMPLE: 'synthetic_sample',
});

export const FRESHNESS_TIERS = Object.freeze({
  operational_feed: Object.freeze({
    id: 'operational_feed',
    label: 'Operational / Weather Feed',
    maxDays: 7,
  }),
  emergency_channel: Object.freeze({
    id: 'emergency_channel',
    label: 'Emergency / Helpline Channel',
    maxDays: 30,
  }),
  grievance_portal: Object.freeze({
    id: 'grievance_portal',
    label: 'Grievance / Status Portal',
    maxDays: 90,
  }),
  technical_manual: Object.freeze({
    id: 'technical_manual',
    label: 'Technical / Safety Guidance',
    maxDays: 120,
  }),
  statutory_framework: Object.freeze({
    id: 'statutory_framework',
    label: 'Statutory Framework / Act',
    maxDays: 180,
  }),
});

export const FRESHNESS_STATES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  EXPIRED: 'expired',
  MISSING: 'missing',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  INCOMPLETE: 'incomplete',
});

export const URGENCY_LEVELS = Object.freeze({
  EMERGENCY_IMMEDIATE: 'emergency_immediate',
  URGENT_HAZARD: 'urgent_hazard',
  PRIORITY_RAIN_RISK: 'priority_rain_risk',
  ROUTINE_MAINTENANCE: 'routine_maintenance',
});

export const URGENCY_META = Object.freeze({
  [URGENCY_LEVELS.EMERGENCY_IMMEDIATE]: Object.freeze({
    id: URGENCY_LEVELS.EMERGENCY_IMMEDIATE,
    label: 'Immediate life-safety emergency',
    shortLabel: 'Emergency',
    plainSummary:
      'Keep everyone away right now. Do not wait for a web form or app reply. Call 112 (India ERSS) or local emergency control room from a safe distance.',
    doNotWaitForPortal: true,
    rank: 4,
  }),
  [URGENCY_LEVELS.URGENT_HAZARD]: Object.freeze({
    id: URGENCY_LEVELS.URGENT_HAZARD,
    label: 'Urgent public sanitation or structural hazard',
    shortLabel: 'Urgent hazard',
    plainSummary:
      'Active exposure or structural risk. Contact the local municipal or water/sewerage control room as soon as safe and keep people away from the area.',
    doNotWaitForPortal: true,
    rank: 3,
  }),
  [URGENCY_LEVELS.PRIORITY_RAIN_RISK]: Object.freeze({
    id: URGENCY_LEVELS.PRIORITY_RAIN_RISK,
    label: 'Elevated rain or emergency-surge risk',
    shortLabel: 'Rain-surge risk',
    plainSummary:
      'Drainage or sanitation defect likely to worsen quickly during heavy rain. Submit through the primary authority and note active rain conditions.',
    doNotWaitForPortal: false,
    rank: 2,
  }),
  [URGENCY_LEVELS.ROUTINE_MAINTENANCE]: Object.freeze({
    id: URGENCY_LEVELS.ROUTINE_MAINTENANCE,
    label: 'Routine maintenance or non-urgent defect',
    shortLabel: 'Routine maintenance',
    plainSummary:
      'No active life-safety or exposure hazard selected. File through the standard local municipal, water/sewerage, or Swachhata grievance channel.',
    doNotWaitForPortal: false,
    rank: 1,
  }),
});

export const REPORT_STATUS_OPTIONS = Object.freeze([
  Object.freeze({ id: 'draft_local_only', label: 'Draft (local note only)' }),
  Object.freeze({ id: 'incomplete_draft', label: 'Incomplete draft (needs location/details)' }),
  Object.freeze({ id: 'ready_to_file', label: 'Ready to file on official portal' }),
  Object.freeze({ id: 'filed_externally_user_note', label: 'Filed externally (user note)' }),
  Object.freeze({ id: 'awaiting_agency_transfer', label: 'Awaiting cross-agency transfer' }),
  Object.freeze({ id: 'duplicate_linked_note', label: 'Linked to existing report (duplicate check)' }),
  Object.freeze({ id: 'inspection_requested', label: 'Inspection / repair requested (user note)' }),
  Object.freeze({ id: 'escalated_user_note', label: 'Escalated to higher authority (user note)' }),
  Object.freeze({ id: 'reopened_recurred', label: 'Reopened — overflow or hazard recurred' }),
  Object.freeze({ id: 'closed_user_note', label: 'Marked closed by agency (user note)' }),
]);

export const REPORT_STATUS_IDS = Object.freeze(
  REPORT_STATUS_OPTIONS.map((item) => item.id),
);

export const LOCATION_PRECISION_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'omit',
    label: 'Omit coordinates (recommended)',
    decimals: null,
    approxRadius: 'Manual landmark / ward only',
  }),
  Object.freeze({
    id: 'coarse_2dp',
    label: 'Coarse area (2 decimals, ~1.1 km)',
    decimals: 2,
    approxRadius: '~1.1 km grid square',
  }),
  Object.freeze({
    id: 'approx_3dp',
    label: 'Approximate stretch (3 decimals, ~110 m)',
    decimals: 3,
    approxRadius: '~110 m zone (still public-area only)',
  }),
]);

export const LOCATION_COMPLETENESS = Object.freeze({
  COMPLETE_COARSE: 'complete_coarse',
  PARTIAL_DRAFT: 'partial_draft',
  INCOMPLETE_NEEDS_LOCATION: 'incomplete_needs_location',
});

export const WEATHER_CONTEXT_OPTIONS = Object.freeze([
  Object.freeze({ id: 'dry', label: 'Dry weather (no recent rain)' }),
  Object.freeze({ id: 'light_rain', label: 'Light or intermittent rain' }),
  Object.freeze({ id: 'heavy_rain_active', label: 'Heavy rain or waterlogging right now' }),
  Object.freeze({ id: 'post_rain_surge', label: 'Shortly after heavy rain / runoff surge' }),
  Object.freeze({ id: 'flood_emergency', label: 'Declared flood / storm alert area' }),
]);

export const HAZARD_FLAG_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'open_or_missing_manhole',
    label: 'Open, broken, or missing manhole / deep drain cover',
    severity: URGENCY_LEVELS.EMERGENCY_IMMEDIATE,
    note: 'Fall and drowning hazard — keep clear and alert emergency services if unguarded.',
  }),
  Object.freeze({
    id: 'live_or_fallen_wire',
    label: 'Fallen, exposed, or sparking electrical wire near water',
    severity: URGENCY_LEVELS.EMERGENCY_IMMEDIATE,
    note: 'Electrocution hazard — stay far back and do not step into standing water.',
  }),
  Object.freeze({
    id: 'structural_collapse',
    label: 'Collapsing road edge, sinkhole, or broken drain slab',
    severity: URGENCY_LEVELS.EMERGENCY_IMMEDIATE,
    note: 'Risk of cave-in — warn others from a safe distance without stepping near the edge.',
  }),
  Object.freeze({
    id: 'toxic_fumes_or_exposure',
    label: 'Strong chemical/toxic fumes, eye/throat irritation, or skin exposure',
    severity: URGENCY_LEVELS.EMERGENCY_IMMEDIATE,
    note: 'Move upwind to fresh air and seek medical care if exposed or unwell.',
  }),
  Object.freeze({
    id: 'drinking_water_or_sensitive_site',
    label: 'Near drinking-water pipe/tap, school, clinic, or hospital entrance',
    severity: URGENCY_LEVELS.URGENT_HAZARD,
    note: 'High public health risk — flag water-supply and municipal health authorities together.',
  }),
  Object.freeze({
    id: 'active_sewage_exposure',
    label: 'Raw sewage flowing across pedestrian path, lane, or market',
    severity: URGENCY_LEVELS.URGENT_HAZARD,
    note: 'Exposure risk — keep children, older adults, and pets well clear of the flow.',
  }),
]);

export const CATEGORY_IDS = Object.freeze([
  'sewage_overflow',
  'damaged_drain_or_cover',
  'storm_drain_blockage',
  'public_toilet_sanitation_hazard',
  'stagnant_wastewater_dumping',
  'suspected_toxic_or_industrial_discharge',
]);

export const AUTHORITY_IDS = Object.freeze([
  'emergency_services_112',
  'water_sewerage_board',
  'municipal_swd_works',
  'municipal_sanitation_health',
  'spcb_pcc_pollution',
  'disaster_management_ddma',
  'drinking_water_quality',
  'corridor_nhai_railways',
  'private_or_campus_operator',
]);

export const SERVICE_AREA_OPTIONS = Object.freeze([
  Object.freeze({
    id: 'municipal_corporation',
    label: 'Municipal Corporation / Large City ULB',
    note: 'Separate wings or utilities may run sewerage (water board) vs stormwater drains (SWD/engineering) vs public sanitation.',
  }),
  Object.freeze({
    id: 'municipality_nagar_panchayat',
    label: 'Municipality / Nagar Panchayat (Town)',
    note: 'A single ULB engineering/sanitation office often handles drains; use state urban portal if local office links are unavailable.',
  }),
  Object.freeze({
    id: 'cantonment_or_special_authority',
    label: 'Cantonment / Metro / Port / Special Area',
    note: 'Verify whether the road or drain sits inside a special authority boundary before filing with the adjoining municipality.',
  }),
  Object.freeze({
    id: 'peri_urban_gram_panchayat',
    label: 'Peri-Urban / Gram Panchayat Boundary',
    note: 'Cross-boundary overflow may need both the Block/Gram Panchayat (or District Collector) and the adjoining ULB/water board.',
  }),
  Object.freeze({
    id: 'highway_or_rail_corridor',
    label: 'National Highway or Railway Culvert / Embankment',
    note: 'Culverts strictly inside NHAI or railway limits sit with the corridor operator, while approach drains sit with the ULB.',
  }),
  Object.freeze({
    id: 'private_campus_or_estate',
    label: 'Private Housing, Campus, or Industrial Estate',
    note: 'Confirm maintenance responsibility with the society/campus operator or industrial estate body; involve ULB/SPCB if it spills into public drains.',
  }),
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isValidTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  return Number.isFinite(Date.parse(value));
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing source id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing title.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') errors.push('Missing jurisdiction.');
  if (!FRESHNESS_TIERS[record.freshnessTier]) {
    errors.push(`Invalid freshnessTier: ${String(record.freshnessTier)}`);
  }
  if (record.publishedDate !== null && !isValidIsoDate(record.publishedDate)) {
    errors.push(`Invalid publishedDate: ${String(record.publishedDate)}`);
  }
  if (record.lastVerifiedDate !== null && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(record.lastVerifiedDate)}`);
  }
  if (
    record.status !== 'unavailable' &&
    record.status !== 'missing' &&
    (typeof record.sourceUrl !== 'string' || !record.sourceUrl.startsWith('https://'))
  ) {
    errors.push('Active source record must have an HTTPS sourceUrl.');
  }
  if (record.status === 'unavailable' && record.sourceUrl !== null) {
    errors.push('Unavailable source record must set sourceUrl to null.');
  }
  return { valid: errors.length === 0, errors };
}

export function migrateReportToCurrentVersion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const status = REPORT_STATUS_IDS.includes(raw.status) ? raw.status : 'draft_local_only';
  const categoryId = CATEGORY_IDS.includes(raw.categoryId) ? raw.categoryId : 'sewage_overflow';
  const urgencyId = Object.values(URGENCY_LEVELS).includes(raw.urgencyId)
    ? raw.urgencyId
    : URGENCY_LEVELS.ROUTINE_MAINTENANCE;
  const createdAt = isValidTimestamp(raw.createdAt) ? raw.createdAt : new Date(0).toISOString();
  const updatedAt = isValidTimestamp(raw.updatedAt) ? raw.updatedAt : createdAt;

  const rawHistory = Array.isArray(raw.statusHistory) ? raw.statusHistory : [];
  const statusHistory = rawHistory
    .filter((entry) => entry && typeof entry === 'object' && REPORT_STATUS_IDS.includes(entry.status))
    .slice(0, MAX_TIMELINE_EVENTS)
    .map((entry, idx) => ({
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id : `evt-${idx + 1}`,
      status: entry.status,
      timestamp: isValidTimestamp(entry.timestamp) ? entry.timestamp : updatedAt,
      note: typeof entry.note === 'string' ? entry.note : '',
      source: entry.source === 'system_check' ? 'system_check' : 'user_note',
    }));

  if (statusHistory.length === 0) {
    statusHistory.push({
      id: 'evt-initial',
      status,
      timestamp: createdAt,
      note: 'Record created locally (not submitted to any government authority).',
      source: 'user_note',
    });
  }

  const coords =
    raw.approxCoords &&
    typeof raw.approxCoords === 'object' &&
    Number.isFinite(raw.approxCoords.lat) &&
    Number.isFinite(raw.approxCoords.lng)
      ? {
          lat: raw.approxCoords.lat,
          lng: raw.approxCoords.lng,
          precision:
            raw.approxCoords.precision === 'approx_3dp' ? 'approx_3dp' : 'coarse_2dp',
        }
      : null;

  return {
    schemaVersion: SCHEMA_VERSION,
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : 'rep-migrated',
    dataLayer:
      raw.dataLayer === DATA_LAYERS.SYNTHETIC_SAMPLE
        ? DATA_LAYERS.SYNTHETIC_SAMPLE
        : DATA_LAYERS.LOCAL_REPORT,
    isSynthetic: Boolean(raw.isSynthetic),
    officiallySubmitted: false,
    officiallyVerified: false,
    title: typeof raw.title === 'string' ? raw.title : 'Untitled drainage report',
    categoryId,
    urgencyId,
    hazardFlags: Array.isArray(raw.hazardFlags)
      ? raw.hazardFlags.filter((id) => HAZARD_FLAG_OPTIONS.some((opt) => opt.id === id))
      : [],
    weatherContext: WEATHER_CONTEXT_OPTIONS.some((opt) => opt.id === raw.weatherContext)
      ? raw.weatherContext
      : 'dry',
    stateCode: typeof raw.stateCode === 'string' ? raw.stateCode : 'OTHER',
    serviceAreaId: SERVICE_AREA_OPTIONS.some((opt) => opt.id === raw.serviceAreaId)
      ? raw.serviceAreaId
      : 'municipal_corporation',
    district: typeof raw.district === 'string' ? raw.district : '',
    wardOrZone: typeof raw.wardOrZone === 'string' ? raw.wardOrZone : '',
    landmark: typeof raw.landmark === 'string' ? raw.landmark : '',
    approxCoords: coords,
    includeCoordsInExport: Boolean(raw.includeCoordsInExport),
    observedDate: isValidIsoDate(raw.observedDate) ? raw.observedDate : DEFAULT_REFERENCE_DATE,
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    maskedRef: typeof raw.maskedRef === 'string' ? raw.maskedRef : '',
    locationCompleteness: Object.values(LOCATION_COMPLETENESS).includes(raw.locationCompleteness)
      ? raw.locationCompleteness
      : LOCATION_COMPLETENESS.INCOMPLETE_NEEDS_LOCATION,
    linkedParentId: typeof raw.linkedParentId === 'string' && raw.linkedParentId ? raw.linkedParentId : null,
    status,
    statusHistory,
    createdAt,
    updatedAt,
    evidenceCheckSummary: typeof raw.evidenceCheckSummary === 'string' ? raw.evidenceCheckSummary : '',
  };
}
