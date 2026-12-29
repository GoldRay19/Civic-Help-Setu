/**
 * @file schema.js
 * @description Domain constants, enumerations, freshness thresholds, and
 * allowlisted official government hosts for Issue #6926:
 * Public Road Work Quality Inspection and Defect Liability Follow-Up.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = 'PRWQD-2026.12.1';

export const STORAGE_KEY = 'chs_prwqd_6926_local_state_v1';
export const MAX_TRACKER_ENTRIES = 40;
export const MAX_CORRECTION_DRAFTS = 20;

export const GOVERNANCE_TIERS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central Highway, Rural Road & Oversight Framework',
  state: 'State / UT Public Works, Highways & Grievance System',
  district: 'District Administration, Quality Coordination & Legal Aid',
  local_body: 'Local Body Engineering, Ward Desk or Corridor Operator',
});

export const ROAD_CATEGORIES = Object.freeze([
  {
    id: 'national_highway',
    label: 'National Highway / Expressway / NH bypass',
    shortLabel: 'National Highway',
    typicalTier: 'central',
  },
  {
    id: 'pmgsy_rural_road',
    label: 'PMGSY-funded rural all-weather road',
    shortLabel: 'PMGSY Rural Road',
    typicalTier: 'central',
  },
  {
    id: 'state_highway_mdr',
    label: 'State Highway / Major District Road (PWD)',
    shortLabel: 'State Highway / MDR',
    typicalTier: 'state',
  },
  {
    id: 'urban_municipal_road',
    label: 'Urban arterial, ward, colony, or municipal street',
    shortLabel: 'Urban Municipal Road',
    typicalTier: 'local_body',
  },
  {
    id: 'utility_road_cut',
    label: 'Road dug up for water, sewer, gas, power, or telecom cable',
    shortLabel: 'Utility Road-Cut Patch',
    typicalTier: 'local_body',
  },
  {
    id: 'panchayat_link_road',
    label: 'Non-PMGSY village / Panchayat / block link road',
    shortLabel: 'Village / Panchayat Road',
    typicalTier: 'local_body',
  },
  {
    id: 'unknown_corridor',
    label: 'Unsure which agency owns or maintains this stretch',
    shortLabel: 'Unknown / Overlapping',
    typicalTier: 'district',
  },
]);

export const DEFECT_SCENARIOS = Object.freeze([
  {
    id: 'active_hazard',
    label: 'Active life-safety hazard (open trench, road cave-in, washed-out culvert, missing barricade)',
    severity: 'critical',
  },
  {
    id: 'premature_surface_failure',
    label: 'Premature potholes, ravelling, cracks, or sinking on a newly laid road',
    severity: 'high',
  },
  {
    id: 'drainage_shoulder_defect',
    label: 'Blocked/missing side drain, poor slope/camber, waterlogging, or eroded shoulder',
    severity: 'high',
  },
  {
    id: 'incomplete_restoration',
    label: 'Uneven patch, loose debris, or unsealed trench after utility excavation',
    severity: 'moderate',
  },
  {
    id: 'material_spec_concern',
    label: 'Suspected thin layer, poor compaction, or mismatch with citizen information board',
    severity: 'high',
  },
  {
    id: 'disputed_dlp_completion',
    label: 'Disputed completion status, missing DLP details, or unclear maintenance responsibility',
    severity: 'moderate',
  },
  {
    id: 'inspection_info_first',
    label: 'Seeking inspection records, work-order info, or citizen-monitoring guidance first',
    severity: 'info',
  },
]);

export const LOCAL_BODY_TYPES = Object.freeze([
  { id: 'municipal_corporation', label: 'Municipal Corporation (MC / ULB)' },
  { id: 'municipal_council', label: 'Municipal Council / Nagar Palika / Nagar Panchayat' },
  { id: 'gram_panchayat', label: 'Gram Panchayat / Block / Zila Parishad area' },
  { id: 'cantonment_board', label: 'Cantonment Board area' },
  { id: 'development_authority', label: 'Development Authority / Smart City SPV / Industrial Estate' },
  { id: 'highway_corridor', label: 'Highway / Peri-urban Toll Corridor' },
]);

export const DLP_WINDOW_OPTIONS = Object.freeze([
  { id: 'work_in_progress', label: 'Work is still ongoing / uncompleted' },
  { id: 'active_dlp', label: 'Recently completed — likely inside Defect Liability Period (DLP)' },
  { id: 'near_expiry', label: 'DLP end date appears close (verify signed contract schedule)' },
  { id: 'expired_or_post_dlp', label: 'Appears past DLP / regular maintenance phase' },
  { id: 'unclear_unknown', label: 'Completion certificate or DLP dates are missing / unknown' },
]);

export const REPORTER_ROLES = Object.freeze([
  { id: 'resident_commuter', label: 'Local resident / daily commuter' },
  { id: 'rwa_ward_committee', label: 'RWA / neighbourhood / ward-committee volunteer' },
  { id: 'gram_sabha_member', label: 'Gram Sabha / village monitoring participant' },
  { id: 'confidential_whistleblower', label: 'Concerned observer requesting confidentiality / low exposure' },
  { id: 'journalist_researcher', label: 'Civic researcher / public-record reviewer' },
]);

export const CASE_STATUS_OPTIONS = Object.freeze([
  { id: 'draft_prepared', label: 'Draft Notes Prepared Locally' },
  { id: 'record_check_pending', label: 'Work-Order / DLP Record Check Pending' },
  { id: 'submitted_officially', label: 'Submitted on Official Portal (User-Reported)' },
  { id: 'inspection_awaited', label: 'Joint Inspection / Quality Check Awaited' },
  { id: 'rectification_claimed', label: 'Rectification Claimed — Needs On-Site Verification' },
  { id: 'escalated_rti_vigilance', label: 'Escalated (Appellate / RTI / Social Audit / Vigilance)' },
  { id: 'closed_verified_by_user', label: 'Closed (Repair Confirmed by User)' },
]);

export const FRESHNESS_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
  UNAVAILABLE: 'unavailable',
});

export const CORRECTION_TYPES = Object.freeze([
  { id: 'broken_link', label: 'Broken or redirected official link' },
  { id: 'outdated_rule', label: 'Outdated rule version, DLP policy, or circular reference' },
  { id: 'conflicting_guidance', label: 'Conflicting authority or DLP guidance across portals' },
  { id: 'missing_metadata', label: 'Incomplete authority, geography, or verification date' },
  { id: 'portal_unavailable', label: 'Official portal temporarily unreachable / offline' },
  { id: 'wrong_jurisdiction', label: 'Incorrect local-body / highway / rural-road mapping' },
]);

/**
 * Strictly allowlisted official Indian government and statutory portal hosts.
 * External links in catalog entries and correction drafts must be credential-free
 * HTTPS URLs matching one of these hosts (or an exact subdomain).
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'bbmp.gov.in',
  'chennaicorporation.gov.in',
  'cmhelpline.tnega.gov.in',
  'cpwd.gov.in',
  'cvc.gov.in',
  'delhi.gov.in',
  'dord.gov.in',
  'eprocure.gov.in',
  'ghmc.gov.in',
  'grievances.maharashtra.gov.in',
  'igod.gov.in',
  'indiacode.gov.in',
  'indiacode.nic.in',
  'jansunwai.up.nic.in',
  'jda.rajasthan.gov.in',
  'kmc.gov.in',
  'kpwd.karnataka.gov.in',
  'lmc.up.nic.in',
  'mcdonline.nic.in',
  'mcgm.gov.in',
  'mohua.gov.in',
  'morth.gov.in',
  'morth.nic.in',
  'nalsa.gov.in',
  'nhai.gov.in',
  'omms.nic.in',
  'pgportal.gov.in',
  'pmc.gov.in',
  'pmgsy.nic.in',
  'pr.odisha.gov.in',
  'pwd.delhi.gov.in',
  'pwd.maharashtra.gov.in',
  'rdpr.karnataka.gov.in',
  'roads.maharashtra.gov.in',
  'rtionline.delhi.gov.in',
  'rtionline.gov.in',
  'rtionline.karnataka.gov.in',
  'rtionline.maharashtra.gov.in',
  'rtionline.tn.gov.in',
  'rtionline.up.gov.in',
  'rural.nic.in',
  'sakala.kar.nic.in',
  'sampark.rajasthan.gov.in',
  'sevasindhu.karnataka.gov.in',
  'socialaudit.kerala.gov.in',
  'tn.gov.in',
  'uppwd.gov.in',
]);
