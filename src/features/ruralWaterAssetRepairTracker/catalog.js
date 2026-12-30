/**
 * Grounded official source catalog, responsible department mapping, repair
 * request channels, and clearly labelled illustrative rural drinking water
 * asset records for Issue #7812.
 *
 * Provenance policy:
 * - Official URLs are strictly drawn from portals already verified in this repo.
 * - No live government repair-status API is claimed; asset entries carry
 *   `dataKind: 'illustrative_demo'` and explicit public-tracking availability.
 * - Do NOT invent phone numbers, statutory fees, or uniform repair SLAs.
 */

export const TRACKER_META = Object.freeze({
  issueNumber: 7812,
  routePath: '/learn/public-handpump-rural-water-asset-repair-tracker',
  referenceDate: '2026-12-30',
  staleThresholdDays: 90,
  disclaimer:
    'Independent civic preparation tool only. Civic Help Setu is not a government portal, does not submit complaints externally, and does not sync live handpump repair status from state databases. Sample asset records below are clearly marked illustrative demo entries; verify active channels and status directly on official portals.',
});

export const DATA_KIND_LABELS = Object.freeze({
  official_reference: 'Official Reference',
  illustrative_demo: 'Illustrative Demo Asset',
});

export const ASSET_TYPE_LABELS = Object.freeze({
  handpump_mark_ii: 'India Mark-II Handpump',
  handpump_mark_iii: 'India Mark-III (VLOM) Handpump',
  solar_pump_standpost: 'Solar Pump Standpost',
  piped_jjm_standpost: 'Piped JJM Standpost',
  community_borewell: 'Community Borewell',
  school_anganwadi_tap: 'School / Anganwadi Water Point',
});

export const ASSET_STATUS_META = Object.freeze({
  functional: { label: 'Functional (reported)', tone: 'success', priority: 5 },
  degraded_needs_repair: { label: 'Degraded — Needs Repair', tone: 'warning', priority: 3 },
  non_functional: { label: 'Non-Functional', tone: 'danger', priority: 2 },
  unsafe_structural: { label: 'Unsafe (Structural / Drainage)', tone: 'danger', priority: 1 },
  suspected_contamination: { label: 'Suspected Contamination', tone: 'danger', priority: 0 },
  decommissioned: { label: 'Decommissioned / Superseded', tone: 'muted', priority: 6 },
  unknown: { label: 'Status Not Published', tone: 'neutral', priority: 4 },
});

export const OWNERSHIP_CERTAINTY_META = Object.freeze({
  confirmed: {
    label: 'Ownership Confirmed',
    tone: 'success',
    guidance: 'Primary maintaining body is clearly recorded in the asset profile.',
  },
  shared_overlap: {
    label: 'Shared / Overlapping Duties',
    tone: 'warning',
    guidance:
      'More than one body may share upkeep (e.g., School/WCD premises with Gram Panchayat/PHED technical support). Submit the copy to both offices.',
  },
  disputed: {
    label: 'Ownership Disputed',
    tone: 'danger',
    guidance:
      'Boundary or land-parcel responsibility is contested. File a written joint verification request with the Gram Panchayat and Block PHED/RWSS rather than waiting for verbal confirmation.',
  },
  unverified: {
    label: 'Ownership Unverified',
    tone: 'warning',
    guidance:
      'No verified asset tag or register entry is linked. Ask the Gram Panchayat Secretary to check the asset register before escalating to Block PHED/RWSS.',
  },
});

export const TRACKING_MILESTONE_LABELS = Object.freeze({
  not_published: 'Public status not published',
  reported_locally: 'Reported locally (no docket yet)',
  docket_logged: 'Docket / acknowledgement logged',
  inspection_assigned: 'Inspection / mechanic assigned',
  repair_in_progress: 'Repair in progress',
  resolved_pending_retest: 'Repair claimed — pending check/re-test',
  reopened: 'Reopened (issue persisted)',
});

export const CONDITION_META = Object.freeze({
  unsafe: {
    label: 'Unsafe (physical / drainage hazard)',
    safetyNote:
      'Warn nearby users (especially children and elders) about broken handles, sharp metal, collapsed aprons, or standing wastewater until repaired.',
  },
  non_functional: {
    label: 'Non-functional (dry / broken mechanism)',
    safetyNote:
      'Ask the Gram Panchayat to arrange interim safe drinking water if no alternate public point exists nearby.',
  },
  contaminated: {
    label: 'Contaminated / quality concern',
    safetyNote:
      'Stop drinking untested water showing odour, discolouration, or sudden sediment. Request a dated laboratory test through JJM-WQMIS / District Water Testing Lab.',
  },
});

export const LOCATION_PRECISION_OPTIONS = Object.freeze([
  {
    id: 'block_only',
    label: 'Gram Panchayat & Block only (safest — no coordinates)',
    hint: 'Omits latitude/longitude completely. Recommended near small hamlets or homes.',
  },
  {
    id: 'gp_approx_2dp',
    label: 'Approximate GP grid (~1.1 km, 2 decimals)',
    hint: 'Default safe mode. Rounds coordinates to 2 decimal places so individual homes are not pinpointed.',
  },
  {
    id: 'cluster_3dp',
    label: 'Public landmark cluster (~110 m, 3 decimals)',
    hint: 'Use only for clearly public sites (e.g., Panchayat Bhawan, public chowk, school gate).',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-jjm-wqmis-reports',
    title: 'JJM Water Quality Management Information System (WQMIS) — Public Reports',
    authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
    jurisdiction: 'India (National — rural drinking water surveillance)',
    url: 'https://ejalshakti.gov.in/WQMIS/Main/report',
    lastVerifiedAt: '2026-12-29',
    dataKind: 'official_reference',
    availabilityNote:
      'Public reporting portal for state/UT submitted water-quality data; Civic Help Setu does not mirror live WQMIS entries.',
  },
  {
    id: 'src-jjm-wqmis-labs',
    title: 'Jal Jeevan Mission — Water Testing Laboratories Locator',
    authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
    jurisdiction: 'India (National)',
    url: 'https://www.ejalshakti.gov.in/WQMIS/Main/location_lab',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    availabilityNote:
      'Find district/sub-division drinking water labs; confirm sample acceptance and charges directly before collection.',
  },
  {
    id: 'src-jjm-wqms-framework',
    title: 'Drinking Water Quality Monitoring & Surveillance (WQMS) Framework',
    authority: 'Jal Jeevan Mission, Ministry of Jal Shakti',
    jurisdiction: 'India (National — rural programme framework)',
    url: 'https://jaljeevanmission.gov.in/sites/default/files/guideline/WQMS-Framework.pdf',
    lastVerifiedAt: '2026-12-29',
    dataKind: 'official_reference',
    availabilityNote:
      'Programme framework describing VWSC, Field Test Kits, and lab escalation roles for rural sources.',
  },
  {
    id: 'src-bis-standards',
    title: 'Bureau of Indian Standards (BIS) — Standards Portal (IS 10500:2012)',
    authority: 'Bureau of Indian Standards (BIS)',
    jurisdiction: 'India (National)',
    url: 'https://standards.bis.gov.in/',
    lastVerifiedAt: '2026-12-29',
    dataKind: 'official_reference',
    availabilityNote:
      'Reference specification portal for drinking water quality; verify latest amendments directly on BIS.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'DARPG, Government of India',
    jurisdiction: 'India (National escalation portal)',
    url: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-29',
    dataKind: 'official_reference',
    availabilityNote:
      'Central grievance escalation channel where local/state water requests remain unresolved. Confirm current routing before filing.',
  },
  {
    id: 'src-phed-rajasthan',
    title: 'Rajasthan Public Health Engineering Department (PHED) Portal',
    authority: 'PHED, Government of Rajasthan',
    jurisdiction: 'Rajasthan (State)',
    url: 'https://phedwater.rajasthan.gov.in/',
    lastVerifiedAt: '2026-12-29',
    dataKind: 'official_reference',
    availabilityNote:
      'Official state portal reference for rural/urban drinking water engineering divisions in Rajasthan.',
  },
  {
    id: 'src-ejalshakti-grievance-note',
    title: 'eJalShakti Grievance Endpoint (Degraded / Unavailable Check Note)',
    authority: 'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
    jurisdiction: 'India (National)',
    url: 'https://ejalshakti.gov.in/',
    lastVerifiedAt: '2026-12-07',
    dataKind: 'official_reference',
    availabilityNote:
      'Repo audit on 2026-12-07 recorded HTTP 500 on the linked eJalShakti grievance page. Do not rely on it as an active repair-status API; use Gram Panchayat/PHED records or CPGRAMS.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'uttar-pradesh',
    name: 'Uttar Pradesh',
    ruralAgencyLabel: 'Gram Panchayat (Panchayati Raj) & UP Jal Nigam (Rural) / SWSM',
    districts: [{ id: 'banda', name: 'Banda' }, { id: 'lucknow-rural', name: 'Lucknow (Rural)' }],
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    ruralAgencyLabel: 'Gram Panchayat / VWSC & PHED Rajasthan',
    districts: [{ id: 'barmer', name: 'Barmer' }, { id: 'jaipur-rural', name: 'Jaipur (Rural)' }],
  },
  {
    id: 'odisha',
    name: 'Odisha',
    ruralAgencyLabel: 'Gram Panchayat / VWSC & RWSS Odisha',
    districts: [{ id: 'balasore', name: 'Balasore' }],
  },
]);

export const RESPONSIBLE_DEPARTMENTS = Object.freeze([
  {
    id: 'gp-vwsc',
    name: 'Gram Panchayat & VWSC (Village Water and Sanitation Committee)',
    tier: 'local',
    typicalScope:
      'Minor surface repairs (handle, chain, axle bolt, apron/soak-pit upkeep), local asset register, and field-level drinking water complaints where devolved.',
    channelLabel: 'Gram Panchayat Secretary Register / VWSC Meeting',
    sourceIds: ['src-jjm-wqms-framework'],
  },
  {
    id: 'block-phed-rwss',
    name: 'Block PHED / RWSS / Jal Nigam (Rural) Sub-Division',
    tier: 'block',
    typicalScope:
      'Subsurface cylinder/washer/rod repairs, deep-well re-boring, handpump repair gangs, and piped standpost distribution faults.',
    channelLabel: 'Block Sub-Division Office Written Requisition / State PHED Portal',
    sourceIds: ['src-phed-rajasthan', 'src-jjm-wqms-framework'],
  },
  {
    id: 'district-dwsm-lab',
    name: 'District Water & Sanitation Mission (DWSM) & District Testing Lab',
    tier: 'district',
    typicalScope:
      'Contamination testing, repeat WQMIS sample verification, unsafe-source advisories, and multi-village water scheme escalation.',
    channelLabel: 'JJM-WQMIS Lab Locator & DWSM Office',
    sourceIds: ['src-jjm-wqmis-reports', 'src-jjm-wqmis-labs', 'src-bis-standards'],
  },
  {
    id: 'school-education-dept',
    name: 'Education / WCD Department (School & Anganwadi Premises)',
    tier: 'institutional',
    typicalScope:
      'Drinking water points located inside government schools or Anganwadi centres; commonly overlaps with Gram Panchayat and PHED/RWSS maintenance.',
    channelLabel: 'Head Teacher / SMC / CDPO + Copy to Gram Panchayat & Block PHED',
    sourceIds: ['src-jjm-wqms-framework', 'src-jjm-wqmis-labs'],
  },
  {
    id: 'state-phed-escalation',
    name: 'State PHED / SWSM Grievance & CPGRAMS Escalation',
    tier: 'state_national',
    typicalScope:
      'Unresolved prolonged outages, contested inter-panchayat jurisdiction, or written follow-up when local and block requests remain unanswered.',
    channelLabel: 'State Water Portal (where live) / CPGRAMS',
    sourceIds: ['src-cpgrams', 'src-phed-rajasthan', 'src-ejalshakti-grievance-note'],
  },
  {
    id: 'uncertain-escalation',
    name: 'Uncertain / Contested Ownership — Joint Verification Path',
    tier: 'escalation',
    typicalScope:
      'Use when asset tag is missing, land parcel is disputed (e.g., roadside PWD vs Gaon Sabha), or two Gram Panchayats border the water point.',
    channelLabel: 'Joint Written Request to GP + Block PHED/RWSS (+ CPGRAMS if unresolved)',
    sourceIds: ['src-jjm-wqms-framework', 'src-cpgrams'],
  },
]);

export const REPAIR_CHANNELS = Object.freeze([
  {
    id: 'ch-gp-register',
    title: 'Gram Panchayat Complaint Register (Offline / In-Person)',
    stateId: 'all',
    kind: 'offline_desk',
    url: '',
    status: 'always_available_local',
    instructions:
      'Submit a printed/handwritten repair note to the Gram Panchayat Secretary or VWSC chairperson and request a dated receipt or register serial number.',
    sourceIds: ['src-jjm-wqms-framework'],
  },
  {
    id: 'ch-jjm-wqmis-lab',
    title: 'JJM-WQMIS Water Testing Lab Locator',
    stateId: 'all',
    kind: 'official_portal',
    url: 'https://www.ejalshakti.gov.in/WQMIS/Main/location_lab',
    status: 'verified_reference',
    instructions:
      'Look up the nearest district or sub-division government lab before carrying a water sample for contamination checks.',
    sourceIds: ['src-jjm-wqmis-labs'],
  },
  {
    id: 'ch-phed-rajasthan',
    title: 'PHED Rajasthan Official Portal',
    stateId: 'rajasthan',
    kind: 'official_portal',
    url: 'https://phedwater.rajasthan.gov.in/',
    status: 'verified_reference',
    instructions:
      'Check division contacts and current public grievance instructions directly on PHED Rajasthan.',
    sourceIds: ['src-phed-rajasthan'],
  },
  {
    id: 'ch-cpgrams',
    title: 'CPGRAMS Public Grievance Escalation',
    stateId: 'all',
    kind: 'official_portal',
    url: 'https://pgportal.gov.in/',
    status: 'verified_reference',
    instructions:
      'Use for written escalation when a local Gram Panchayat or Block PHED/RWSS repair request remains unaddressed. Retain your registration reference privately.',
    sourceIds: ['src-cpgrams'],
  },
  {
    id: 'ch-ejalshakti-caution',
    title: 'eJalShakti Grievance Link (Status Note: Degraded)',
    stateId: 'all',
    kind: 'status_advisory',
    url: 'https://ejalshakti.gov.in/',
    status: 'degraded_unverified',
    instructions:
      'Repo audit on 2026-12-07 saw HTTP 500 on the linked grievance page. Confirm availability manually; do not rely on it as a live repair tracker.',
    sourceIds: ['src-ejalshakti-grievance-note'],
  },
]);

/**
 * Sample rural drinking water asset directory entries.
 * Every record is explicitly marked `illustrative_demo` so no fictional status
 * or asset code is ever mistaken for a live government register entry.
 */
export const ASSETS = Object.freeze([
  {
    id: 'ast-up-banda-01',
    externalRef: 'DEMO-UP-BND-101',
    name: 'Hanuman Chowk India Mark-II Handpump',
    aliases: ['Temple Square HP', 'Chowk HP-101'],
    assetType: 'handpump_mark_ii',
    stateId: 'uttar-pradesh',
    districtId: 'banda',
    blockName: 'Tindwari',
    gramPanchayat: 'Semri (Demo GP)',
    hamletLabel: 'East Chowk hamlet landmark',
    location: {
      precision: 'gp_approx_2dp',
      approxLat: 25.62,
      approxLng: 80.42,
      isCoarsened: true,
    },
    status: 'non_functional',
    statusNote: 'Demo scenario: handle chain snapped and cylinder draws air; no alternate handpump in East Chowk.',
    ownershipCertainty: 'confirmed',
    ownershipNote: 'Listed on demo GP asset register under Gram Panchayat / Block repair gang handover.',
    primaryDepartmentId: 'gp-vwsc',
    secondaryDepartmentIds: ['block-phed-rwss'],
    publicTrackingStatus: 'not_published',
    publicDataGapNote: 'No live public handpump repair API verified for this demo GP; keep local docket number privately.',
    lastVerifiedAt: '2026-12-18',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-jjm-wqms-framework', 'src-cpgrams'],
  },
  {
    id: 'ast-up-banda-01-dup',
    externalRef: 'DEMO-UP-BND-101-ALT',
    name: 'Hanuman Chowk India Mark-II Handpump (Old List)',
    aliases: ['Temple Square HP'],
    assetType: 'handpump_mark_ii',
    stateId: 'uttar-pradesh',
    districtId: 'banda',
    blockName: 'Tindwari',
    gramPanchayat: 'Semri (Demo GP)',
    hamletLabel: 'Near Hanuman Mandir chowk',
    location: {
      precision: 'gp_approx_2dp',
      approxLat: 25.62,
      approxLng: 80.42,
      isCoarsened: true,
    },
    status: 'unknown',
    statusNote: 'Possible duplicate import from older ward survey; retained for verification without silent merging.',
    ownershipCertainty: 'unverified',
    ownershipNote: 'Old survey sheet omits maintaining department and painted asset tag.',
    primaryDepartmentId: 'uncertain-escalation',
    secondaryDepartmentIds: ['gp-vwsc', 'block-phed-rwss'],
    publicTrackingStatus: 'not_published',
    publicDataGapNote: 'Public repair status unavailable. Verify physical stencil ID before merging.',
    lastVerifiedAt: '2026-08-10',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-jjm-wqms-framework'],
  },
  {
    id: 'ast-rj-barmer-02',
    externalRef: 'DEMO-RJ-BMR-204',
    name: 'Panchayat Bhawan Solar Pump Standpost',
    aliases: ['Bhawan Solar Tap'],
    assetType: 'solar_pump_standpost',
    stateId: 'rajasthan',
    districtId: 'barmer',
    blockName: 'Baytoo',
    gramPanchayat: 'Dhola (Demo GP)',
    hamletLabel: 'Main Panchayat courtyard',
    location: {
      precision: 'gp_approx_2dp',
      approxLat: 25.88,
      approxLng: 71.75,
      isCoarsened: true,
    },
    status: 'functional',
    statusNote: 'Demo scenario: solar standpost reported functional during last community walk.',
    ownershipCertainty: 'confirmed',
    ownershipNote: 'Maintained under demo GP/VWSC and PHED Rajasthan sub-division support.',
    primaryDepartmentId: 'gp-vwsc',
    secondaryDepartmentIds: ['block-phed-rwss', 'state-phed-escalation'],
    publicTrackingStatus: 'resolved_pending_retest',
    publicDataGapNote: 'Last status is illustrative only; confirm current supply locally.',
    lastVerifiedAt: '2026-12-22',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-phed-rajasthan', 'src-jjm-wqms-framework'],
  },
  {
    id: 'ast-rj-barmer-03',
    externalRef: 'DEMO-RJ-BMR-209',
    name: 'Primary School & Anganwadi Water Tap',
    aliases: ['School Gate JJM Tap'],
    assetType: 'school_anganwadi_tap',
    stateId: 'rajasthan',
    districtId: 'barmer',
    blockName: 'Baytoo',
    gramPanchayat: 'Dhola (Demo GP)',
    hamletLabel: 'Government Primary School campus edge',
    location: {
      precision: 'gp_approx_2dp',
      approxLat: 25.88,
      approxLng: 71.75,
      isCoarsened: true,
    },
    status: 'suspected_contamination',
    statusNote: 'Demo scenario: yellowish turbidity and metallic odour reported after rain; lab re-test needed.',
    ownershipCertainty: 'shared_overlap',
    ownershipNote: 'Inside school/Anganwadi campus (Education/WCD) while supply pipe connects to GP/PHED network.',
    primaryDepartmentId: 'school-education-dept',
    secondaryDepartmentIds: ['district-dwsm-lab', 'gp-vwsc', 'block-phed-rwss'],
    publicTrackingStatus: 'inspection_assigned',
    publicDataGapNote: 'Illustrative status only. Verify actual WQMIS lab report and sample date directly.',
    lastVerifiedAt: '2026-12-26',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-jjm-wqmis-reports', 'src-jjm-wqmis-labs', 'src-bis-standards'],
  },
  {
    id: 'ast-od-balasore-04',
    externalRef: 'DEMO-OD-BLS-307',
    name: 'Bus Stop Road Community Borewell Handpump',
    aliases: ['Main Road Crossing HP'],
    assetType: 'handpump_mark_iii',
    stateId: 'odisha',
    districtId: 'balasore',
    blockName: 'Soro',
    gramPanchayat: 'Kharang (Demo GP)',
    hamletLabel: 'State-road edge junction (public landmark)',
    location: {
      precision: 'block_only',
      approxLat: null,
      approxLng: null,
      isCoarsened: true,
    },
    status: 'unsafe_structural',
    statusNote: 'Demo scenario: cracked concrete platform and stagnant wastewater pooling near footing; slip & contamination hazard.',
    ownershipCertainty: 'disputed',
    ownershipNote: 'Parcel lies on border between two Gram Panchayats and roadside public-works corridor; ownership contested.',
    primaryDepartmentId: 'uncertain-escalation',
    secondaryDepartmentIds: ['gp-vwsc', 'block-phed-rwss', 'state-phed-escalation'],
    publicTrackingStatus: 'not_published',
    publicDataGapNote: 'Contested ownership delays docket routing; prepare joint written request with copies to both GPs and Block RWSS/PHED.',
    lastVerifiedAt: '2026-12-12',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-jjm-wqms-framework', 'src-cpgrams'],
  },
  {
    id: 'ast-up-lucknow-05',
    externalRef: 'DEMO-UP-LKO-410',
    name: 'Old Canal Colony Borewell (Replaced)',
    aliases: ['Canal Side Borewell'],
    assetType: 'community_borewell',
    stateId: 'uttar-pradesh',
    districtId: 'lucknow-rural',
    blockName: 'Bakshi Ka Talab',
    gramPanchayat: 'Itaunja (Demo GP)',
    hamletLabel: 'Former culvert standpost',
    location: {
      precision: 'gp_approx_2dp',
      approxLat: 27.08,
      approxLng: 80.90,
      isCoarsened: true,
    },
    status: 'decommissioned',
    supersededById: 'ast-up-lucknow-06',
    statusNote: 'Demo scenario: capped and replaced by new piped JJM standpost.',
    ownershipCertainty: 'confirmed',
    ownershipNote: 'Recorded as decommissioned in demo register.',
    primaryDepartmentId: 'block-phed-rwss',
    secondaryDepartmentIds: ['gp-vwsc'],
    publicTrackingStatus: 'not_published',
    publicDataGapNote: 'Historical reference only; direct active complaints to the replacement standpost.',
    lastVerifiedAt: '2026-11-30',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-jjm-wqms-framework'],
  },
  {
    id: 'ast-up-lucknow-06',
    externalRef: 'DEMO-UP-LKO-411',
    name: 'Canal Colony Piped JJM Standpost',
    aliases: ['Itaunja New JJM Tap'],
    assetType: 'piped_jjm_standpost',
    stateId: 'uttar-pradesh',
    districtId: 'lucknow-rural',
    blockName: 'Bakshi Ka Talab',
    gramPanchayat: 'Itaunja (Demo GP)',
    hamletLabel: 'Community lane entry landmark',
    location: {
      precision: 'gp_approx_2dp',
      approxLat: 27.08,
      approxLng: 80.90,
      isCoarsened: true,
    },
    status: 'degraded_needs_repair',
    statusNote: 'Demo scenario: tap spindle leaking continuously, eroding soak-pit gravel.',
    ownershipCertainty: 'confirmed',
    ownershipNote: 'Maintained under demo GP/VWSC piped water O&M.',
    primaryDepartmentId: 'gp-vwsc',
    secondaryDepartmentIds: ['block-phed-rwss'],
    publicTrackingStatus: 'docket_logged',
    publicDataGapNote: 'Illustrative demo status; verify real complaint status directly with GP/Jal Nigam (Rural).',
    lastVerifiedAt: '2026-12-20',
    dataKind: 'illustrative_demo',
    sourceIds: ['src-jjm-wqms-framework', 'src-cpgrams'],
  },
]);

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'India Mark-II / Mark-III (VLOM)',
    definition:
      'Standard deep-well community handpumps used widely in rural India. Mark-III uses larger riser pipes designed for easier Village Level Operation and Maintenance (VLOM).',
  },
  {
    term: 'Gram Panchayat & VWSC',
    definition:
      'The Gram Panchayat is the local elected village body; the Village Water and Sanitation Committee (VWSC) helps oversee village water assets, source safety, and minor O&M.',
  },
  {
    term: 'PHED / RWSS / Jal Nigam (Rural)',
    definition:
      'State technical water departments (names vary by state) responsible for subsurface repairs, re-boring, piped schemes, and technical escalation.',
  },
  {
    term: 'JJM-WQMIS',
    definition:
      'Jal Jeevan Mission Water Quality Management Information System — the official public portal for locating water testing labs and viewing state-reported sample data.',
  },
  {
    term: 'Coarsened Location',
    definition:
      'Coordinates deliberately rounded (e.g., to ~1.1 km) or omitted completely so public repair reports identify the water point landmark without exposing private homes.',
  },
  {
    term: 'Duplicate Asset Cluster',
    definition:
      'Two or more directory entries that appear to point to the same physical water point due to repeated surveys or slight name variations. They are flagged for review rather than silently deleted.',
  },
  {
    term: 'Provenance Metadata',
    definition:
      'Details showing whether a record is an official reference or an illustrative demo entry, which source supports it, and when it was last verified.',
  },
]);
