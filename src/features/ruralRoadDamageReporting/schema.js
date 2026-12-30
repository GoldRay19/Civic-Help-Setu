/**
 * @file schema.js
 * @description Domain constants, version metadata, allowed official hosts, and
 * strict enumerations for Issue #7863: Rural Road Damage Reporting and
 * Maintenance Follow-Up Guide.
 */

export const SCHEMA_VERSION = '1.0.0';
export const RULE_VERSION = 'RRDR-2026.12.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_rural_road_damage_reporting_v1';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingAfterDays: 90,
  staleAfterDays: 180,
});

export const DUPLICATE_WINDOW_DAYS = 30;
export const MAX_LOCAL_REPORTS = 50;
export const MAX_UPDATES_PER_REPORT = 30;
export const MAX_CHECKED_ITEMS = 40;

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'pmgsy.nic.in',
  'www.pmgsy.nic.in',
  'omms.nic.in',
  'www.omms.nic.in',
  'emarg.gov.in',
  'www.emarg.gov.in',
  'dord.gov.in',
  'www.dord.gov.in',
  'apps.gov.in',
  'egramswaraj.gov.in',
  'www.egramswaraj.gov.in',
  'lgdirectory.gov.in',
  'www.lgdirectory.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'rtionline.gov.in',
  'www.rtionline.gov.in',
  'igod.gov.in',
  'www.igod.gov.in',
  '112.gov.in',
  'www.112.gov.in',
  'nhai.gov.in',
  'www.nhai.gov.in',
  'meripanchayat.gov.in',
]);

export const STATE_UT_OPTIONS = Object.freeze([
  { code: 'AN', name: 'Andaman & Nicobar Islands' },
  { code: 'AP', name: 'Andhra Pradesh' },
  { code: 'AR', name: 'Arunachal Pradesh' },
  { code: 'AS', name: 'Assam' },
  { code: 'BR', name: 'Bihar' },
  { code: 'CH', name: 'Chandigarh' },
  { code: 'CG', name: 'Chhattisgarh' },
  { code: 'DN', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: 'DL', name: 'Delhi' },
  { code: 'GA', name: 'Goa' },
  { code: 'GJ', name: 'Gujarat' },
  { code: 'HR', name: 'Haryana' },
  { code: 'HP', name: 'Himachal Pradesh' },
  { code: 'JK', name: 'Jammu & Kashmir' },
  { code: 'JH', name: 'Jharkhand' },
  { code: 'KA', name: 'Karnataka' },
  { code: 'KL', name: 'Kerala' },
  { code: 'LA', name: 'Ladakh' },
  { code: 'LD', name: 'Lakshadweep' },
  { code: 'MP', name: 'Madhya Pradesh' },
  { code: 'MH', name: 'Maharashtra' },
  { code: 'MN', name: 'Manipur' },
  { code: 'ML', name: 'Meghalaya' },
  { code: 'MZ', name: 'Mizoram' },
  { code: 'NL', name: 'Nagaland' },
  { code: 'OD', name: 'Odisha' },
  { code: 'PY', name: 'Puducherry' },
  { code: 'PB', name: 'Punjab' },
  { code: 'RJ', name: 'Rajasthan' },
  { code: 'SK', name: 'Sikkim' },
  { code: 'TN', name: 'Tamil Nadu' },
  { code: 'TS', name: 'Telangana' },
  { code: 'TR', name: 'Tripura' },
  { code: 'UP', name: 'Uttar Pradesh' },
  { code: 'UK', name: 'Uttarakhand' },
  { code: 'WB', name: 'West Bengal' },
]);

export const ROAD_CATEGORIES = Object.freeze([
  {
    id: 'pmgsy_road',
    label: 'PMGSY rural road (Citizen Information Board shows PMGSY)',
    shortLabel: 'PMGSY rural road',
    jurisdictionLabel: 'Central-supported programme / State PIU execution',
  },
  {
    id: 'village_panchayat_road',
    label: 'Village internal lane or Gram Panchayat link road',
    shortLabel: 'Gram Panchayat road',
    jurisdictionLabel: 'Local body (Gram Panchayat / Block Panchayat)',
  },
  {
    id: 'zilla_parishad_rural_road',
    label: 'Inter-village link road / Zilla Parishad or rural engineering road',
    shortLabel: 'Block / District rural road',
    jurisdictionLabel: 'District / Block rural engineering wing (varies by state)',
  },
  {
    id: 'state_pwd_odr_mdr',
    label: 'State PWD rural road (Other District Road / Major District Road)',
    shortLabel: 'State PWD rural road',
    jurisdictionLabel: 'State Public Works Department (PWD)',
  },
  {
    id: 'national_highway_border',
    label: 'Rural stretch on or crossing a National Highway',
    shortLabel: 'National Highway stretch',
    jurisdictionLabel: 'Central (NHAI / MoRTH / entrusted State NH Wing)',
  },
  {
    id: 'unknown_road_owner',
    label: 'Not sure who built or maintains this road',
    shortLabel: 'Unknown ownership',
    jurisdictionLabel: 'Jurisdiction unconfirmed — verify board or records first',
  },
]);

export const LOCAL_BODY_TIERS = Object.freeze([
  { id: 'gram_panchayat', label: 'Gram Panchayat / Village office' },
  { id: 'block_panchayat', label: 'Block / Taluka / Mandal Panchayat Samiti' },
  { id: 'zilla_parishad', label: 'Zilla Parishad / District Rural Engineering wing' },
  { id: 'not_sure', label: 'Not sure which tier applies' },
]);

export const DAMAGE_TYPES = Object.freeze([
  {
    id: 'potholes_surface_loss',
    label: 'Potholes, cracked surface, or loose gravel',
    shortLabel: 'Potholes / surface wear',
  },
  {
    id: 'edge_erosion_washout',
    label: 'Washed-out shoulder, road collapse, or cut-off stretch',
    shortLabel: 'Washout / edge collapse',
  },
  {
    id: 'culvert_drainage_block',
    label: 'Broken culvert, waterlogging, or blocked roadside drain',
    shortLabel: 'Culvert / drainage damage',
  },
  {
    id: 'incomplete_maintenance',
    label: 'Unfinished repair work or material dumped on road',
    shortLabel: 'Incomplete repair work',
  },
  {
    id: 'seasonal_inaccessibility',
    label: 'Seasonal flood / mud block affecting school, clinic, or market access',
    shortLabel: 'Seasonal access blockage',
  },
]);

export const MAINTENANCE_STATUS_OPTIONS = Object.freeze([
  {
    id: 'under_dlp',
    label: 'Board shows active maintenance / Defect Liability Period (DLP)',
  },
  {
    id: 'expired_or_older',
    label: 'Older road or DLP appears ended',
  },
  {
    id: 'unknown_dlp',
    label: 'No board or maintenance dates not known',
  },
]);

export const URGENCY_LEVELS = Object.freeze([
  {
    id: 'routine',
    label: 'Routine wear — passable with caution',
  },
  {
    id: 'access_disrupted',
    label: 'Severely damaged — disrupts buses, farm carts, or school/clinic access',
  },
  {
    id: 'immediate_hazard',
    label: 'Immediate danger to life (collapse, deep unbarricaded drop, fallen live wire)',
  },
]);

export const OFFICIAL_CHANNELS = Object.freeze([
  { id: 'meri_sadak', label: 'Meri Sadak mobile app (PMGSY / non-PMGSY feedback)' },
  { id: 'local_engineering_office', label: 'Block / District PIU or local engineering office (in person / written)' },
  { id: 'gram_panchayat_office', label: 'Gram Panchayat secretary / Gram Sabha register' },
  { id: 'state_grievance_portal', label: 'State public grievance portal (check IGOD for your state)' },
  { id: 'cpgrams', label: 'CPGRAMS (pgportal.gov.in — central or forwarded grievances)' },
  { id: 'rti_request', label: 'RTI application to executing PIO (status / work-order record)' },
  { id: 'erss_112', label: 'ERSS 112 (life-safety emergency only)' },
  { id: 'not_submitted_yet', label: 'Not submitted yet (still preparing)' },
]);

export const FOLLOW_UP_STATUSES = Object.freeze([
  {
    id: 'draft_local',
    label: 'Draft prepared locally (not filed)',
    isSelfRecorded: true,
    note: 'Stored only in this browser. No government office has received this.',
  },
  {
    id: 'submitted_awaiting_ack',
    label: 'Filed outside this app — awaiting acknowledgement number',
    isSelfRecorded: true,
    note: 'Self-recorded reminder. Keep your printed receipt, SMS, or screenshot from the official portal/office.',
  },
  {
    id: 'ack_recorded',
    label: 'Acknowledgement / complaint ID recorded by user',
    isSelfRecorded: true,
    note: 'Civic Help Setu cannot verify whether this ID is active or valid on any official system.',
  },
  {
    id: 'inspection_pending',
    label: 'Site inspection reported pending (unverified)',
    isSelfRecorded: true,
    note: 'Based solely on what you entered — not a live feed from an engineer or portal.',
  },
  {
    id: 'repair_observed_by_user',
    label: 'Repair observed on site by user',
    isSelfRecorded: true,
    note: 'Personal observation only — not an official quality certificate or completion sign-off.',
  },
  {
    id: 'closed_unsatisfied',
    label: 'Marked closed officially, but damage remains',
    isSelfRecorded: true,
    note: 'Check official reopen or appeal rules on the issuing portal (for example, Meri Sadak reopen window — confirm current terms in the app).',
  },
  {
    id: 'escalated_externally',
    label: 'Escalated via higher authority / CPGRAMS / RTI',
    isSelfRecorded: true,
    note: 'Escalation records stay private in this browser. Track official replies directly on the receiving portal.',
  },
]);

export const LOCATION_MODES = Object.freeze([
  { id: 'landmark_only', label: 'Landmark / road board description (no GPS needed)' },
  { id: 'coarse_coords_checked', label: 'Coarse GPS check done (not saved with full precision)' },
  { id: 'gps_unavailable', label: 'GPS / mobile signal unavailable on site' },
]);

export const PHOTO_STATUSES = Object.freeze([
  { id: 'ready_privacy_checked', label: 'Photos taken on own device & privacy-checked' },
  { id: 'taken_needs_review', label: 'Photos taken — still need privacy/blur review' },
  { id: 'no_photo_written_note', label: 'No photos available — using written description & landmark' },
]);
