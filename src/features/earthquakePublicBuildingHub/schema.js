/**
 * @file schema.js
 * @description Domain enumerations, constants, freshness thresholds, tabs, and
 * date helpers for Issue #8025: Earthquake-safe public building information
 * and post-event reporting hub.
 */

export const FEATURE_ID = 'earthquake-safe-public-building-hub';
export const ROUTE_PATH = '/learn/earthquake-safe-public-building-hub';
export const CATALOG_VERSION = '2026-12-30.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs.earthquake-public-building-hub.v1';
export const MAX_LOCAL_REPORTS = 25;

export const VIEW_TABS = Object.freeze([
  Object.freeze({ id: 'guidance', label: 'Guidance & Disclosures' }),
  Object.freeze({ id: 'report', label: 'Damage Report Checklist' }),
  Object.freeze({ id: 'channels', label: 'Inspection & Routing' }),
  Object.freeze({ id: 'sources', label: 'Sources & Privacy' }),
]);

export const RESOURCE_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'all', label: 'All resources' }),
  Object.freeze({ id: 'preparedness', label: 'Preparedness guidance' }),
  Object.freeze({ id: 'disclosure', label: 'Public building safety disclosures' }),
  Object.freeze({ id: 'standards', label: 'Seismic codes & hazard maps' }),
  Object.freeze({ id: 'inspection', label: 'Inspection & reporting channels' }),
  Object.freeze({ id: 'control_room', label: 'Emergency & disaster control rooms' }),
  Object.freeze({ id: 'legal_support', label: 'Transparency & legal safeguards' }),
]);

export const BUILDING_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'school_education', label: 'Government school / college / university' }),
  Object.freeze({ id: 'hospital_health', label: 'Public hospital / health centre (PHC / CHC)' }),
  Object.freeze({ id: 'municipal_office', label: 'Municipal / ward office or civic hall' }),
  Object.freeze({ id: 'district_state_office', label: 'District / state government office' }),
  Object.freeze({ id: 'central_office', label: 'Central government building / complex' }),
  Object.freeze({ id: 'transport_hub', label: 'Public transit station / terminal (bus / rail / metro)' }),
  Object.freeze({ id: 'community_shelter', label: 'Community centre / relief shelter / library' }),
  Object.freeze({ id: 'heritage_monument', label: 'Heritage / protected public structure' }),
  Object.freeze({ id: 'private_public_access', label: 'Private building open to public (mall / apartment / market)' }),
  Object.freeze({ id: 'other_unsure', label: 'Other / unsure building type' }),
]);

export const OWNERSHIP_TYPES = Object.freeze([
  Object.freeze({ id: 'municipal_ulb', label: 'Municipal corporation / municipality / panchayat' }),
  Object.freeze({ id: 'state_pwd_dept', label: 'State government / State PWD / department' }),
  Object.freeze({ id: 'central_cpwd_ministry', label: 'Central government / CPWD / ministry' }),
  Object.freeze({ id: 'school_board_edu', label: 'Public education dept. / school / university board' }),
  Object.freeze({ id: 'health_dept_hospital', label: 'Public health dept. / hospital administration' }),
  Object.freeze({ id: 'cantonment_rail_metro', label: 'Cantonment / Railways / Metro / Airport authority' }),
  Object.freeze({ id: 'heritage_authority', label: 'Archaeological / state heritage authority' }),
  Object.freeze({ id: 'private_housing_society', label: 'Private owner / housing society / trust' }),
  Object.freeze({ id: 'unclear_unknown', label: 'Unclear / disputed / not sure who owns or manages it' }),
]);

export const LOCATION_PRECISION_LEVELS = Object.freeze([
  Object.freeze({
    id: 'district_only',
    label: 'District / City only (highest privacy)',
    description: 'Stores only the State/UT and district or city name. Locality, landmarks, and coordinates are removed.',
  }),
  Object.freeze({
    id: 'area_ward',
    label: 'Ward / Area / Locality (recommended default)',
    description: 'Keeps the general ward, locality, or town name with door/flat numbers and coordinates removed.',
  }),
  Object.freeze({
    id: 'approx_landmark',
    label: 'Approximate public landmark',
    description: 'Keeps a nearby public landmark or road segment without unit numbers, personal addresses, or raw GPS.',
  }),
  Object.freeze({
    id: 'approx_1km_grid',
    label: 'Coarsened ~1 km grid coordinates (optional)',
    description: 'Rounds any entered latitude/longitude to 2 decimal places (~1.1 km cell). Exact coordinates are never kept.',
  }),
]);

export const DAMAGE_CHECKLIST_GROUPS = Object.freeze([
  Object.freeze({
    id: 'structural_exterior',
    title: 'Exterior structure indicators (observe from safe public distance only)',
    items: Object.freeze([
      Object.freeze({ id: 'diagonal_cracks', label: 'Diagonal, X-shaped, or widening cracks in exterior walls or columns', severityHint: 'high' }),
      Object.freeze({ id: 'leaning_settlement', label: 'Visible leaning, tilting, or uneven settling of building or stairs', severityHint: 'high' }),
      Object.freeze({ id: 'concrete_spalling', label: 'Exposed rebar, crumbling concrete, or crushed plaster at beams/columns', severityHint: 'high' }),
      Object.freeze({ id: 'separated_joints', label: 'New gaps or separation between walls, balconies, ramps, or walkways', severityHint: 'high' }),
    ]),
  }),
  Object.freeze({
    id: 'falling_hazards',
    title: 'Non-structural & falling debris hazards',
    items: Object.freeze([
      Object.freeze({ id: 'falling_parapet_facade', label: 'Loose parapet, cladding, signage, facade tiles, or brick debris below', severityHint: 'medium' }),
      Object.freeze({ id: 'broken_glass', label: 'Shattered glass windows, overhead skylights, or hanging frames', severityHint: 'medium' }),
      Object.freeze({ id: 'roof_water_tank', label: 'Displaced rooftop water tank, antenna, solar frame, or loose AC unit', severityHint: 'medium' }),
    ]),
  }),
  Object.freeze({
    id: 'access_utilities',
    title: 'Public access, exits & utility indicators',
    items: Object.freeze([
      Object.freeze({ id: 'blocked_exits', label: 'Blocked exterior gates, emergency exits, ramps, or evacuation lanes', severityHint: 'high' }),
      Object.freeze({ id: 'utility_hazard', label: 'Suspected gas smell, downed power wires, sparking box, or burst water main outside', severityHint: 'high' }),
      Object.freeze({ id: 'accessible_route_cut', label: 'Step-free ramp, lift notice, or accessible public entrance disrupted', severityHint: 'medium' }),
    ]),
  }),
  Object.freeze({
    id: 'official_status',
    title: 'Visible official notices & closures',
    items: Object.freeze([
      Object.freeze({ id: 'closure_barricade', label: 'Area is already barricaded, taped off, or marked closed by authorities', severityHint: 'info' }),
      Object.freeze({ id: 'notice_posted', label: 'Official inspection or warning notice is visibly posted outside', severityHint: 'info' }),
    ]),
  }),
]);

export const DAMAGE_CHECKLIST_BY_ID = Object.freeze(
  Object.fromEntries(
    DAMAGE_CHECKLIST_GROUPS.flatMap((group) =>
      group.items.map((item) => [item.id, Object.freeze({ ...item, groupId: group.id, groupTitle: group.title })])
    )
  )
);

export const STATE_OPTIONS = Object.freeze([
  Object.freeze({ code: 'ALL', name: 'All India (National resources)' }),
  Object.freeze({ code: 'AP', name: 'Andhra Pradesh' }),
  Object.freeze({ code: 'AS', name: 'Assam' }),
  Object.freeze({ code: 'CG', name: 'Chhattisgarh' }),
  Object.freeze({ code: 'DL', name: 'Delhi (NCT)' }),
  Object.freeze({ code: 'GJ', name: 'Gujarat' }),
  Object.freeze({ code: 'HP', name: 'Himachal Pradesh' }),
  Object.freeze({ code: 'KA', name: 'Karnataka' }),
  Object.freeze({ code: 'KL', name: 'Kerala' }),
  Object.freeze({ code: 'MH', name: 'Maharashtra' }),
  Object.freeze({ code: 'MP', name: 'Madhya Pradesh' }),
  Object.freeze({ code: 'OD', name: 'Odisha' }),
  Object.freeze({ code: 'RJ', name: 'Rajasthan' }),
  Object.freeze({ code: 'TN', name: 'Tamil Nadu' }),
  Object.freeze({ code: 'TS', name: 'Telangana' }),
  Object.freeze({ code: 'UK', name: 'Uttarakhand' }),
  Object.freeze({ code: 'UP', name: 'Uttar Pradesh' }),
  Object.freeze({ code: 'WB', name: 'West Bengal' }),
  Object.freeze({ code: 'OTHER', name: 'Other State / UT' }),
]);

export const FRESHNESS_THRESHOLDS = Object.freeze({
  disclosure: Object.freeze({ agingAfterDays: 30, staleAfterDays: 90 }),
  preparedness: Object.freeze({ agingAfterDays: 90, staleAfterDays: 180 }),
  standards: Object.freeze({ agingAfterDays: 90, staleAfterDays: 180 }),
  inspection: Object.freeze({ agingAfterDays: 60, staleAfterDays: 180 }),
  control_room: Object.freeze({ agingAfterDays: 60, staleAfterDays: 120 }),
  legal_support: Object.freeze({ agingAfterDays: 90, staleAfterDays: 180 }),
  default: Object.freeze({ agingAfterDays: 90, staleAfterDays: 180 }),
});

export const FRESHNESS_LABELS = Object.freeze({
  verified: 'Verified snapshot',
  out_of_scope: 'Emergency dispatch (call directly)',
  partial: 'Routing guidance — confirm locally',
  aging: 'Aging — re-check official portal',
  stale: 'Stale — may be outdated',
  conflicting: 'Conflicting / transitional guidance',
  incomplete: 'Incomplete metadata',
  unavailable: 'Source unavailable / not indexed live',
  future_date: 'Date check needed',
  invalid_url: 'Unverified link withheld',
});

export const FRESHNESS_FILTER_OPTIONS = Object.freeze([
  Object.freeze({ id: 'all', label: 'All statuses' }),
  Object.freeze({ id: 'verified', label: 'Verified snapshots' }),
  Object.freeze({ id: 'attention', label: 'Needs check (aging / stale / conflicting)' }),
  Object.freeze({ id: 'unavailable', label: 'Unavailable / not indexed live' }),
]);

export const DEFAULT_FILTERS = Object.freeze({
  category: 'all',
  stateCode: 'ALL',
  freshness: 'all',
  query: '',
});

export const DEFAULT_DRAFT_FORM = Object.freeze({
  buildingCategory: '',
  ownershipType: '',
  hasOverlappingJurisdiction: false,
  stateCode: '',
  precisionLevel: 'area_ward',
  districtOrCity: '',
  coarseLocation: '',
  latitude: '',
  longitude: '',
  observedDate: DEFAULT_REFERENCE_DATE,
  selectedChecklistIds: [],
  noVisibleDamageConfirmed: false,
  immediateHazardPresent: false,
  safeExteriorConfirmed: false,
  description: '',
  publicNoticeRef: '',
});

export const DEFAULT_PERSISTED_STATE = Object.freeze({
  consentToStoreLocally: false,
  filters: DEFAULT_FILTERS,
  reports: Object.freeze([]),
});

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates and parses a strict YYYY-MM-DD date into UTC midnight ms.
 * Returns null for invalid dates (e.g. 2026-02-30).
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const dt = new Date(ms);
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return ms;
}

export function normalizeReferenceDate(value) {
  return parseIsoDateUtc(value) !== null ? value.trim() : DEFAULT_REFERENCE_DATE;
}

export function daysBetweenIsoDates(olderIso, newerIso) {
  const olderMs = parseIsoDateUtc(olderIso);
  const newerMs = parseIsoDateUtc(newerIso);
  if (olderMs === null || newerMs === null) return null;
  return Math.round((newerMs - olderMs) / 86_400_000);
}
