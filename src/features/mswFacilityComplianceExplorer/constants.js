/**
 * Constants, taxonomies, unit definitions, knowledge layers, user journey stages,
 * and strict non-government/non-certification boundaries for Issue #5234:
 * Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer.
 */

export const SCHEMA_VERSION = '1.0.0';
export const STORAGE_KEY = 'chs_msw_facility_compliance_v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const DEFAULT_STALE_AFTER_DAYS = 90;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const COMMUNITY_SUPPRESSION_THRESHOLD = 5;

export const ALLOWED_UPLOAD_MIME_TYPES = Object.freeze([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export const ALLOWED_UPLOAD_EXTENSIONS = Object.freeze(['.pdf', '.jpg', '.jpeg', '.png']);

export const KNOWLEDGE_LAYERS = Object.freeze({
  OFFICIAL: 'official_information',
  GUIDANCE: 'explanatory_guidance',
  COMMUNITY: 'unverified_community_observation',
});

export const KNOWLEDGE_LAYER_LABELS = Object.freeze({
  official_information: 'Official Disclosed Record',
  explanatory_guidance: 'Explanatory Regulatory Guidance',
  unverified_community_observation: 'Unverified Community Observation',
});

export const VALUE_KINDS = Object.freeze({
  PLANNED: 'planned',
  MEASURED: 'measured',
  STATUTORY_THRESHOLD: 'statutory_threshold',
});

export const VALUE_KIND_LABELS = Object.freeze({
  planned: 'Planned / Authorized Design Capacity',
  measured: 'Measured / Reported Actual Value',
  statutory_threshold: 'Statutory / Consent Threshold Limit',
});

export const RECORD_TYPES = Object.freeze({
  CAPACITY_DISCLOSURE: 'capacity_disclosure',
  OPERATING_NOTICE: 'operating_notice',
  ENVIRONMENTAL_MONITORING: 'environmental_monitoring',
  CORRECTIVE_ACTION: 'corrective_action',
  AMENDMENT: 'amendment',
  REFERRAL: 'referral',
  SUPERSEDING_RECORD: 'superseding_record',
});

export const RECORD_TYPE_LABELS = Object.freeze({
  capacity_disclosure: 'Disclosed Capacity & Throughput',
  operating_notice: 'Operating Notice / CTO / Authorisation',
  environmental_monitoring: 'Environmental Monitoring Report',
  corrective_action: 'Corrective Action / Inspection Report',
  amendment: 'Record Amendment',
  referral: 'Inter-Agency Referral',
  superseding_record: 'Superseding Official Record',
});

export const RECORD_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  PUBLISHED: 'published',
  PROVISIONAL: 'provisional',
  STALE: 'stale',
  MISSING_DISCLOSURE: 'missing_disclosure',
  CONFLICTING: 'conflicting',
  UNDER_REMEDIATION: 'under_remediation',
  CLOSED: 'closed',
  SUPERSEDED: 'superseded',
  RETRACTED: 'retracted',
  UNVERIFIED: 'unverified',
});

export const RECORD_STATUS_LABELS = Object.freeze({
  verified: 'Verified Official Disclosure',
  published: 'Published (Source Dated)',
  provisional: 'Provisional / Partial Disclosure',
  stale: 'Stale — Verification Overdue',
  missing_disclosure: 'Missing Disclosure (Not a Violation)',
  conflicting: 'Conflicting Disclosures Flagged',
  under_remediation: 'Corrective Action In Progress',
  closed: 'Action Closed / Verified',
  superseded: 'Superseded by Newer Version',
  retracted: 'Retracted by Authority',
  unverified: 'Unverified / Community Observation',
});

export const RECORD_STATUS_EXPLANATIONS = Object.freeze({
  verified: {
    plain: 'Matched to a dated primary official document within the review window.',
    nextAction: 'Compare planned vs measured values and check linked notices.',
  },
  published: {
    plain: 'Published on a government or statutory portal; awaiting periodic re-verification.',
    nextAction: 'Open the dated primary source link to confirm current status.',
  },
  provisional: {
    plain: 'Some fields or reporting periods are partial or marked provisional by the authority.',
    nextAction: 'Avoid drawing final conclusions; check subsequent period filings.',
  },
  stale: {
    plain: 'Last verified longer than the review cadence ago; official status may have changed.',
    nextAction: 'Verify on the SPCB/ULB portal or submit a source-refresh request.',
  },
  missing_disclosure: {
    plain: 'No disclosure was located for this period or metric. Missing data is NOT a violation.',
    nextAction: 'Check official portal archives or submit a polite public-record/RTI query.',
  },
  conflicting: {
    plain: 'Two official sources (for example ULB and SPCB) report differing figures or statuses.',
    nextAction: 'Review both source URLs side by side and flag for moderation review.',
  },
  under_remediation: {
    plain: 'Authority issued a direction or corrective plan with an active follow-up window.',
    nextAction: 'Inspect linked follow-up orders and completion verification documents.',
  },
  closed: {
    plain: 'Responsible authority recorded closure or compliance verification for the action.',
    nextAction: 'Check whether later monitoring reports confirm sustained operation.',
  },
  superseded: {
    plain: 'Replaced by a newer amendment or superseding order; preserved for audit history.',
    nextAction: 'Follow the "Superseded by" link to read the active record.',
  },
  retracted: {
    plain: 'Formally withdrawn by the issuing authority; kept only for transparency.',
    nextAction: 'Do not rely on this record for current operating terms.',
  },
  unverified: {
    plain: 'User-entered observation or unverified report kept separate from official records.',
    nextAction: 'Verify against official SPCB/ULB portals or prepare an evidence checklist.',
  },
});

export const FACILITY_TYPES = Object.freeze({
  COMPOSTING: 'composting',
  BIOMETHANATION: 'biomethanation',
  MRF: 'mrf',
  WTE: 'waste_to_energy',
  RDF: 'rdf',
  CD_WASTE: 'cd_waste',
  SANITARY_LANDFILL: 'sanitary_landfill',
  INTEGRATED_PARK: 'integrated_park',
});

export const FACILITY_TYPE_LABELS = Object.freeze({
  composting: 'Windrow / Aerobic Composting Plant',
  biomethanation: 'Biomethanation / Bio-CNG Plant',
  mrf: 'Material Recovery Facility (MRF)',
  waste_to_energy: 'Waste-to-Energy (WtE) Plant',
  rdf: 'Refuse-Derived Fuel (RDF) Plant',
  cd_waste: 'Construction & Demolition (C&D) Processing Plant',
  sanitary_landfill: 'Engineered Sanitary Landfill',
  integrated_park: 'Integrated MSW Processing Complex',
});

export const AUTHORITY_TIERS = Object.freeze({
  MUNICIPAL_ULB: 'municipal_ulb',
  DISTRICT_ADMIN: 'district_admin',
  SPCB_PCC: 'spcb_pcc',
  CPCB: 'cpcb',
  CENTRAL_MINISTRY: 'central_ministry',
  TRIBUNAL_COURT: 'tribunal_court',
});

export const AUTHORITY_TIER_LABELS = Object.freeze({
  municipal_ulb: 'Urban Local Body (ULB / Municipal Corporation)',
  district_admin: 'District Magistrate / District Environment Committee',
  spcb_pcc: 'State Pollution Control Board (SPCB) / PCC',
  cpcb: 'Central Pollution Control Board (CPCB)',
  central_ministry: 'MoHUA / MoEFCC / SEIAA',
  tribunal_court: 'National Green Tribunal (NGT) / Court',
});

export const RELATIONSHIP_TYPES = Object.freeze({
  AMENDS: 'amends',
  SUPERSEDES: 'supersedes',
  SUPERSEDED_BY: 'superseded_by',
  REFERS_TO: 'refers_to',
  FOLLOW_UP_TO: 'follow_up_to',
  CORRECTIVE_ACTION_FOR: 'corrective_action_for',
  MONITORED_UNDER: 'monitored_under',
});

export const RELATIONSHIP_LABELS = Object.freeze({
  amends: 'Amends',
  supersedes: 'Supersedes',
  superseded_by: 'Superseded by',
  refers_to: 'Refers to',
  follow_up_to: 'Follow-up to',
  corrective_action_for: 'Corrective action for',
  monitored_under: 'Monitored under',
});

export const DATE_SOURCE_KINDS = Object.freeze({
  OFFICIAL_PUBLICATION: 'official_notice_date',
  REPORTING_PERIOD: 'reporting_period_date',
  LAST_VERIFIED: 'last_verified_date',
  USER_REMINDER: 'user_entered_reminder_date',
});

export const DATE_SOURCE_LABELS = Object.freeze({
  official_notice_date: 'Official Authority Publication / Order Date',
  reporting_period_date: 'Official Reporting Period Coverage',
  last_verified_date: 'Platform Source Verification Date',
  user_entered_reminder_date: 'User-Entered Local Reminder (Not an Official Deadline)',
});

export const UNIT_DIMENSIONS = Object.freeze({
  SOLID_RATE: 'solid_mass_rate',
  POWER: 'power',
  LIQUID_FLOW: 'liquid_volume_rate',
  AQUEOUS_CONCENTRATION: 'aqueous_concentration',
  AIR_CONCENTRATION: 'air_concentration',
  PERCENTAGE: 'percentage',
});

/**
 * Unit registry defining dimension and factor to convert into the dimension's canonical unit.
 * Canonical units:
 *  - solid_mass_rate: TPD (metric tonnes per day)
 *  - power: MW (megawatts)
 *  - liquid_volume_rate: kLD (kilolitres per day == m3/day)
 *  - aqueous_concentration: mg/L
 *  - air_concentration: ug/m3
 *  - percentage: %
 */
export const UNIT_SPECS = Object.freeze({
  TPD: { dimension: UNIT_DIMENSIONS.SOLID_RATE, canonicalUnit: 'TPD', label: 'Tonnes Per Day (TPD)', toCanonicalFactor: 1, periodScaled: false },
  'kg/day': { dimension: UNIT_DIMENSIONS.SOLID_RATE, canonicalUnit: 'TPD', label: 'Kilograms Per Day (kg/day)', toCanonicalFactor: 0.001, periodScaled: false },
  'MT/month': { dimension: UNIT_DIMENSIONS.SOLID_RATE, canonicalUnit: 'TPD', label: 'Metric Tonnes Per Month (MT/month)', toCanonicalFactor: null, periodScaled: 'month' },
  'MT/year': { dimension: UNIT_DIMENSIONS.SOLID_RATE, canonicalUnit: 'TPD', label: 'Metric Tonnes Per Year (MT/year)', toCanonicalFactor: null, periodScaled: 'year' },
  TPA: { dimension: UNIT_DIMENSIONS.SOLID_RATE, canonicalUnit: 'TPD', label: 'Tonnes Per Annum (TPA)', toCanonicalFactor: null, periodScaled: 'year' },
  MW: { dimension: UNIT_DIMENSIONS.POWER, canonicalUnit: 'MW', label: 'Megawatts (MW)', toCanonicalFactor: 1, periodScaled: false },
  kW: { dimension: UNIT_DIMENSIONS.POWER, canonicalUnit: 'MW', label: 'Kilowatts (kW)', toCanonicalFactor: 0.001, periodScaled: false },
  kLD: { dimension: UNIT_DIMENSIONS.LIQUID_FLOW, canonicalUnit: 'kLD', label: 'Kilolitres Per Day (kLD)', toCanonicalFactor: 1, periodScaled: false },
  'm3/day': { dimension: UNIT_DIMENSIONS.LIQUID_FLOW, canonicalUnit: 'kLD', label: 'Cubic Metres Per Day (m3/day)', toCanonicalFactor: 1, periodScaled: false },
  'L/day': { dimension: UNIT_DIMENSIONS.LIQUID_FLOW, canonicalUnit: 'kLD', label: 'Litres Per Day (L/day)', toCanonicalFactor: 0.001, periodScaled: false },
  'mg/L': { dimension: UNIT_DIMENSIONS.AQUEOUS_CONCENTRATION, canonicalUnit: 'mg/L', label: 'Milligrams Per Litre (mg/L)', toCanonicalFactor: 1, periodScaled: false },
  ppm: { dimension: UNIT_DIMENSIONS.AQUEOUS_CONCENTRATION, canonicalUnit: 'mg/L', label: 'Parts Per Million (ppm)', toCanonicalFactor: 1, periodScaled: false },
  'ug/m3': { dimension: UNIT_DIMENSIONS.AIR_CONCENTRATION, canonicalUnit: 'ug/m3', label: 'Micrograms Per Cubic Metre (ug/m3)', toCanonicalFactor: 1, periodScaled: false },
  'mg/Nm3': { dimension: UNIT_DIMENSIONS.AIR_CONCENTRATION, canonicalUnit: 'ug/m3', label: 'Milligrams Per Normal Cubic Metre (mg/Nm3)', toCanonicalFactor: 1000, periodScaled: false },
  '%': { dimension: UNIT_DIMENSIONS.PERCENTAGE, canonicalUnit: '%', label: 'Percentage (%)', toCanonicalFactor: 1, periodScaled: false },
});

export const PLAIN_LANGUAGE_ALIASES = Object.freeze({
  'bad smell': ['odour', 'biomethanation', 'composting', 'leachate', 'h2s', 'buffer'],
  smell: ['odour', 'biomethanation', 'composting', 'leachate'],
  odour: ['biomethanation', 'composting', 'buffer', 'scrubbing'],
  smoke: ['waste_to_energy', 'stack', 'dioxin', 'pm10', 'pm2.5', 'fire', 'incineration'],
  burning: ['waste_to_energy', 'stack', 'fire', 'show-cause', 'corrective_action'],
  'dirty water': ['leachate', 'bod', 'cod', 'tds', 'groundwater', 'etp'],
  runoff: ['leachate', 'stormwater', 'groundwater', 'etp'],
  water: ['leachate', 'bod', 'cod', 'groundwater'],
  permission: ['operating_notice', 'cto', 'cte', 'authorisation', 'authorization', 'consent'],
  licence: ['operating_notice', 'authorisation', 'cto'],
  license: ['operating_notice', 'authorisation', 'cto'],
  permit: ['operating_notice', 'cto', 'cte', 'authorisation'],
  capacity: ['capacity_disclosure', 'tpd', 'planned', 'measured', 'design'],
  size: ['capacity_disclosure', 'tpd', 'planned'],
  tonnes: ['capacity_disclosure', 'tpd', 'mt/month', 'tpa'],
  penalty: ['corrective_action', 'show-cause', 'ngt', 'direction'],
  fine: ['corrective_action', 'show-cause', 'compensation'],
  closure: ['corrective_action', 'operating_notice', 'closure', 'suspension'],
  repair: ['corrective_action', 'under_remediation', 'etp', 'ocems'],
  compost: ['composting', 'windrow', 'fco'],
  gas: ['biomethanation', 'cbg', 'methane'],
  burning_plant: ['waste_to_energy', 'rdf', 'stack'],
  'plastic sorting': ['mrf', 'rdf', 'material recovery'],
  rubble: ['cd_waste', 'construction', 'demolition'],
  dump: ['sanitary_landfill', 'leachate', 'legacy'],
});

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk_facility_identity',
    label: 'Confirm facility name, site/ward locality, and responsible authority',
    detail: 'Verify the exact municipal facility ID or SPCB consent number so same-name sites are not mixed.',
  },
  {
    id: 'chk_official_date',
    label: 'Record publication date and source URL from primary SPCB/CPCB/ULB portal',
    detail: 'Check whether a newer amendment or superseding order replaced the notice you are reading.',
  },
  {
    id: 'chk_planned_vs_measured',
    label: 'Separate planned/sanctioned capacity from measured/processed intake',
    detail: 'Never treat sanctioned TPD design capacity as actual daily waste processed.',
  },
  {
    id: 'chk_missing_neutral',
    label: 'Verify missing periods are not counted as violations',
    detail: 'Unpublished periods remain "Missing Disclosure" until an official notice or order establishes a finding.',
  },
  {
    id: 'chk_metadata_privacy',
    label: 'Remove personal identifiers and strip GPS/EXIF metadata before sharing files',
    detail: 'Keep Aadhaar, phone numbers, email addresses, and house numbers out of public notes or evidence names.',
  },
]);

export const MODERATION_STATES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  UNDER_VERIFICATION: 'under_verification',
  CORRECTION_ACCEPTED: 'correction_accepted',
  PUBLISHED_AS_OBSERVATION: 'published_as_observation',
  HELD_SENSITIVE: 'held_sensitive',
  REJECTED: 'rejected',
  RETIRED: 'retired',
});

export const ALLOWED_MODERATION_TRANSITIONS = Object.freeze({
  pending_review: ['under_verification', 'correction_accepted', 'published_as_observation', 'held_sensitive', 'rejected', 'retired'],
  under_verification: ['correction_accepted', 'published_as_observation', 'held_sensitive', 'rejected', 'retired'],
  held_sensitive: ['under_verification', 'rejected', 'retired'],
  published_as_observation: ['under_verification', 'retired', 'held_sensitive'],
  correction_accepted: ['retired'],
  rejected: ['under_verification', 'retired'],
  retired: [],
});

export const USER_JOURNEY_GUIDE = Object.freeze({
  intendedUsers: [
    'Residents living near municipal solid waste (MSW) processing facilities checking disclosed capacity, monitoring, and corrective actions',
    'Civic researchers, RWAs, and journalists tracing versioned notices, amendments, and inter-agency referrals',
    'Authorized SPCB/ULB/platform reviewers moderating factual record corrections and verifying primary sources',
  ],
  entryPoints: [
    'Direct route: /msw-facility-compliance or /msw-facility-compliance-explorer',
    'Services Directory: /services ("MSW Processing Facility Compliance Disclosure Explorer")',
    'Learn Index: /learn/msw-facility-compliance-explorer',
  ],
  permissions: [
    {
      role: 'Public Viewer (no login required)',
      allowed: 'Search, filter, normalize capacity units, inspect timelines/conflicts, track local consent-gated reminders, export redacted summaries.',
    },
    {
      role: 'Contributor / Resident (rate-limited public endpoints)',
      allowed: 'Submit PII-scrubbed community observations (strictly labelled unverified) and factual source correction requests; never alters official records directly.',
    },
    {
      role: 'Authorized Moderator / Admin (Clerk JWT + role + jurisdiction verified on server)',
      allowed: 'Access moderation queue, inspect audit logs, verify primary sources, and record auditable correction decisions.',
    },
  ],
  completionStates: [
    'Source-traced facility briefing viewed with planned vs measured figures separated',
    'Local evidence checklist & redacted preparation note exported for official portal/RTI hand-off',
    'Factual correction or community observation submitted cleanly to moderation queue (never claimed as an official government complaint)',
  ],
  recoveryPaths: [
    'Empty search or over-filtered state -> one-click "Reset all filters" and plain-language keyword hints',
    'Offline / disconnected state -> clear banner + continues browsing verified local catalog and consent-gated local drafts',
    'API error / partial data -> switches to partial-data mode transparently without hiding provenance caveats',
    'Invalid upload / PII input -> inline field error explaining exact requirement (PDF/JPEG/PNG <= 5 MB, zero PII)',
  ],
});

export const OFFICIAL_CHANNELS = Object.freeze([
  {
    id: 'chan-cpcb-swm',
    name: 'CPCB Municipal Solid Waste Portal',
    tier: AUTHORITY_TIERS.CPCB,
    scope: 'National SWM Rules 2016 annual reports, guidelines, and directions',
    url: 'https://cpcb.nic.in/solid-waste-management/',
    note: 'Civic Help Setu links out; does not file or transmit complaints to CPCB.',
  },
  {
    id: 'chan-cpgrams',
    name: 'CPGRAMS Public Grievance Portal',
    tier: AUTHORITY_TIERS.CENTRAL_MINISTRY,
    scope: 'Central/State administrative public grievances within jurisdiction',
    url: 'https://pgportal.gov.in/',
    note: 'External government portal; submit grievances directly there and record your acknowledgement reference privately.',
  },
  {
    id: 'chan-ngt',
    name: 'National Green Tribunal (NGT) Cause List & Orders',
    tier: AUTHORITY_TIERS.TRIBUNAL_COURT,
    scope: 'Published orders, directions, and remediation monitoring',
    url: 'https://greentribunal.gov.in/',
    note: 'Public statutory tribunal portal.',
  },
  {
    id: 'chan-rti',
    name: 'RTI Online / State Public Information Officer (PIO)',
    tier: AUTHORITY_TIERS.CENTRAL_MINISTRY,
    scope: 'Request copies of missing CTOs, monitoring lab sheets, or inspection reports',
    url: 'https://rtionline.gov.in/',
    note: 'Use when a facility disclosure is marked Missing Disclosure.',
  },
]);

export const PLATFORM_BOUNDARIES_NOTICE =
  'Civic Help Setu is an independent public-data explorer, NOT a government portal. It does not fabricate official records, grant or revoke approvals, determine legal compliance or eligibility, submit official complaints, or treat unverified community observations or missing disclosures as regulatory violations.';
