/**
 * Jurisdiction-aware catalog for Disaster Shelter Accessibility, Capacity and
 * Essential-Service Directory (#6961).
 *
 * Transparency & grounding policy:
 * - Every `sourceUrl` uses an HTTPS official `.gov.in` or `.nic.in` domain with
 *   no query strings or tokens.
 * - Shelter entries are strictly tagged `dataKind: 'illustrative_demo'` to
 *   demonstrate accessibility, capacity definitions, essential services, and
 *   transparent uncertainty states (`verified`, `outdated`, `conflicting`,
 *   `unavailable`, `incomplete`). They are NOT live availability feeds.
 * - No real personal data, citizen names, phone numbers, exact home addresses,
 *   or unverified SLA promises are included.
 */

export const CATALOG_RULE_VERSION = '2026.12-v1';
export const CATALOG_REFERENCE_DATE = '2026-12-28';
export const FRESHNESS_MAX_AGE_DAYS = 180;

export const TIER_META = Object.freeze({
  central: {
    id: 'central',
    label: 'Central / National',
    shortCode: '[CENTRAL]',
    responsibility:
      'National disaster policy, Disaster Management Act framework, accessibility standards, alert aggregation (SACHET), and central grievance/RTI portals.',
    limitation:
      'Does not assign individual residents to local shelter beds or publish ward-level live occupancy.',
  },
  state: {
    id: 'state',
    label: 'State / UT (SDMA)',
    shortCode: '[STATE]',
    responsibility:
      'State Disaster Management Plans, seasonal heat/cold/flood/cyclone SOPs, inter-district relief coordination, and state grievance portals.',
    limitation:
      'Operational opening/closing decisions and ramp/toilet repairs typically sit with district and local authorities.',
  },
  district: {
    id: 'district',
    label: 'District (DDMA)',
    shortCode: '[DISTRICT]',
    responsibility:
      'Designating relief camps and shelters, coordinating school/public building requisition, issuing activation orders, and resolving local capacity shortages.',
    limitation:
      'Published PDF lists can lag behind fast-moving weather events; verify activation status with the district control room.',
  },
  local_body: {
    id: 'local_body',
    label: 'Local Body (ULB / PRI / Cantonment)',
    shortCode: '[LOCAL]',
    responsibility:
      'Day-to-day shelter upkeep, drinking water, sanitation, lighting, waste clearing, ramp usability, and on-site facility desk coordination.',
    limitation:
      'Capacity figures and essential-service status vary by ward/panchayat and may be offline during power/telecom outages.',
  },
});

export const FRESHNESS_BADGES = Object.freeze({
  verified: {
    id: 'verified',
    label: 'Verified Reference',
    code: '[VERIFIED]',
    tone: 'ok',
  },
  outdated: {
    id: 'outdated',
    label: 'Outdated (>180 days)',
    code: '[OUTDATED]',
    tone: 'warn',
  },
  conflicting: {
    id: 'conflicting',
    label: 'Conflicting Records',
    code: '[CONFLICT]',
    tone: 'danger',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Source Unavailable',
    code: '[UNAVAILABLE]',
    tone: 'muted',
  },
  incomplete: {
    id: 'incomplete',
    label: 'Incomplete Details',
    code: '[INCOMPLETE]',
    tone: 'warn',
  },
});

export const CAPACITY_STATE_META = Object.freeze({
  reported_available: {
    label: 'Reported Available (Verify Locally)',
    code: '[CAP-OPEN]',
    tone: 'ok',
    note: 'A reference snapshot showed usable space, not a live bed reservation.',
  },
  near_capacity: {
    label: 'Near Capacity (Snapshot)',
    code: '[CAP-LIMITED]',
    tone: 'warn',
    note: 'Accessible or partitioned spaces may fill before general floor capacity.',
  },
  full_reported: {
    label: 'Full Reported (Snapshot)',
    code: '[CAP-FULL]',
    tone: 'danger',
    note: 'Do not travel solely on this entry; ask the district control room for overflow shelters.',
  },
  conflicting: {
    label: 'Conflicting Counts',
    code: '[CAP-CONFLICT]',
    tone: 'danger',
    note: 'Multiple local documents list different usable counts. Treat capacity as unconfirmed.',
  },
  outdated: {
    label: 'Outdated Capacity Snapshot',
    code: '[CAP-STALE]',
    tone: 'warn',
    note: 'Snapshot is older than 180 days and must not be relied upon during an active event.',
  },
  unavailable: {
    label: 'Live Capacity Unavailable',
    code: '[CAP-UNAVAILABLE]',
    tone: 'muted',
    note: 'No live feed or public capacity count is published for this facility.',
  },
  incomplete: {
    label: 'Incomplete Capacity Definition',
    code: '[CAP-INCOMPLETE]',
    tone: 'warn',
    note: 'Design capacity vs. usable accessible spaces is not disaggregated in public records.',
  },
});

export const STATES_UT = Object.freeze([
  {
    id: 'all_india',
    name: 'All India / Unspecified State',
    sdmaAuthority: 'State/UT Disaster Management Authority (select your state on india.gov.in)',
    sdmaUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    ruleVersion: '2026.12-nat-1',
    variationNote:
      'States differ on shelter activation thresholds, accessibility audit publication, and whether municipal wards or revenue departments maintain camp rosters.',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    sdmaAuthority: 'Kerala State Disaster Management Authority (KSDMA)',
    sdmaUrl: 'https://sdma.kerala.gov.in/',
    ruleVersion: '2026.12-kl-1',
    variationNote:
      'Relief camps are commonly operated in government schools/community halls coordinated by DDMA, Local Self-Government Institutions (LSGIs), and Revenue/Village Officers.',
  },
  {
    id: 'assam',
    name: 'Assam',
    sdmaAuthority: 'Assam State Disaster Management Authority (ASDMA)',
    sdmaUrl: 'https://asdma.assam.gov.in/',
    ruleVersion: '2026.12-as-1',
    variationNote:
      'Flood relief camps are coordinated across Circle Officers, DDMAs, and Gram Panchayats/Autonomous Councils; boat/road approach accessibility can shift rapidly.',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    sdmaAuthority: 'District Disaster Management & Odisha Works/Grievance Framework',
    sdmaUrl: 'https://janasunani.odisha.gov.in/',
    ruleVersion: '2026.12-od-1',
    variationNote:
      'Multipurpose cyclone/flood shelters often involve community shelter management committees alongside block/district authorities; verify structural maintenance status locally.',
  },
  {
    id: 'west_bengal',
    name: 'West Bengal',
    sdmaAuthority: 'Department of Disaster Management and Civil Defence, West Bengal',
    sdmaUrl: 'https://wbdmd.gov.in/',
    ruleVersion: '2026.12-wb-1',
    variationNote:
      'Coastal and riverine districts rely on flood/cyclone shelters plus requisitioned schools; Gram Panchayat and Municipality handoffs vary during prolonged waterlogging.',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    sdmaAuthority: 'Tamil Nadu Disaster & Fire/Rescue Reference',
    sdmaUrl: 'https://www.tnfrs.tn.gov.in/',
    ruleVersion: '2026.12-tn-1',
    variationNote:
      'Urban cyclone/flood relief centres are managed with municipal corporations and district collectors; coastal districts often publish separate evacuation centre lists.',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    sdmaAuthority: 'Panchayati Raj & Jansunwai Grievance Framework, Uttar Pradesh',
    sdmaUrl: 'https://jansunwai.up.nic.in/',
    ruleVersion: '2026.12-up-1',
    variationNote:
      'Rural flood posts/camps coordinate between Revenue (Tehsil/Lekhpal), Gram Panchayats, and DDMA; urban shelter duties sit with Nagar Nigam / Nagar Palika.',
  },
  {
    id: 'delhi',
    name: 'Delhi (NCT)',
    sdmaAuthority: 'Municipal Corporation of Delhi & Central Portal',
    sdmaUrl: 'https://mcdonline.nic.in/portal',
    ruleVersion: '2026.12-dl-1',
    variationNote:
      'Responsibility is split across Revenue/DDMA, Municipal Corporation of Delhi (MCD), and designated shelter agencies depending on weather hazard type.',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    sdmaAuthority: 'BMC / Urban Local Body & State Directory',
    sdmaUrl: 'https://portal.mcgm.gov.in/',
    ruleVersion: '2026.12-mh-1',
    variationNote:
      'In metro areas like Mumbai, ward-level civic control rooms handle monsoon transit shelters, while district collectors handle peri-urban and rural relief camps.',
  },
]);

export const BODY_TYPES = Object.freeze([
  {
    id: 'municipal_corp',
    label: 'Municipal Corporation (ULB)',
    localAuthority: 'Municipal Corporation Disaster/Ward Control Room',
    handoffNote:
      'ULBs maintain urban night/transit shelters, water, toilets, and sanitation; major disaster camp activation is jointly notified with the DDMA.',
  },
  {
    id: 'municipality',
    label: 'Municipality / Town Panchayat',
    localAuthority: 'Municipal Council / Town Panchayat Nodal Officer',
    handoffNote:
      'Smaller towns frequently use requisitioned schools or marriage halls; accessibility details may not be published online.',
  },
  {
    id: 'gram_panchayat',
    label: 'Gram Panchayat (Rural PRI)',
    localAuthority: 'Gram Panchayat / Block Development & Circle/Tehsil Office',
    handoffNote:
      'Rural shelters depend on Block/Revenue officers for activation, potable water tankers, and generator backup during outages.',
  },
  {
    id: 'cantonment',
    label: 'Cantonment Board',
    localAuthority: 'Cantonment Board Office (DGDE, Ministry of Defence)',
    handoffNote:
      'Cantonment boards manage municipal services inside notified limits; district relief rules may require explicit coordination with the DDMA.',
  },
  {
    id: 'autonomous_tribal',
    label: 'Autonomous District Council / Scheduled Area',
    localAuthority: 'Autonomous Council & District Collector / DDMA',
    handoffNote:
      'Dual governance can create overlapping reporting on shelter maintenance and road access; check both council and district notices.',
  },
  {
    id: 'revenue_camp',
    label: 'Revenue-Run School / Relief Camp',
    localAuthority: 'Sub-Divisional Magistrate (SDM) / Tehsil Relief Desk',
    handoffNote:
      'Temporary camps activated in schools/colleges may close or relocate quickly once water recedes or exams resume.',
  },
]);

export const HAZARD_CONTEXTS = Object.freeze([
  {
    id: 'flood_cyclone',
    label: 'Flood / Cyclone / Heavy Rain',
    note: 'Check upper-floor refuge, backup power, dry-ration storage, safe drinking water, and road/boat access.',
  },
  {
    id: 'heatwave_coldwave',
    label: 'Heatwave / Coldwave',
    note: 'Check indoor cooling/ventilation, shaded resting areas, drinking water/ORS, blankets, and extended daytime/night hours.',
  },
  {
    id: 'earthquake_structural',
    label: 'Earthquake / Structural Risk',
    note: 'Confirm building safety inspection status with local authorities before using multi-storey halls.',
  },
  {
    id: 'fire_industrial',
    label: 'Urban Fire / Local Evacuation',
    note: 'Verify assembly-point smoke safety, first-aid desk availability, and alternate exit routes.',
  },
  {
    id: 'landslide_flashflood',
    label: 'Landslide / Hill Flash Flood',
    note: 'Slope and approach-road closures can cut off listed shelters; confirm route safety with DDMA/local administration.',
  },
]);

export const ACCESSIBILITY_PRIORITIES = Object.freeze([
  {
    id: 'mobility_wheelchair',
    label: 'Wheelchair / Step-Free Mobility',
    keyFeatures: ['step_free_ramp', 'accessible_toilet', 'wide_doorways'],
    guidance:
      'Confirm ramp slope, non-slip landing, ground-floor sleeping space, and doorway width for wheelchairs or walkers.',
  },
  {
    id: 'sensory_communication',
    label: 'Deaf / Hard-of-Hearing / Blind / Low Vision',
    keyFeatures: ['visual_audio_alerts', 'tactile_signage'],
    guidance:
      'Ask for visual strobe/written notice boards, plain-language audio briefings, tactile wayfinding, or sign-language assistance.',
  },
  {
    id: 'medical_chronic',
    label: 'Medical / Oxygen / Power-Dependent Care',
    keyFeatures: ['medical_desk', 'backup_power'],
    guidance:
      'General shelters rarely provide ICU-grade care or continuous medical oxygen; ask DDMA which shelter or health facility has backup power.',
  },
  {
    id: 'elder_maternal_child',
    label: 'Older Adults, Pregnant Residents & Infants',
    keyFeatures: ['privacy_partition', 'potable_water', 'sanitation_hygiene'],
    guidance:
      'Verify safe partitioned rest areas, clean drinking water, baby/maternal hygiene supplies, and proximity to ground-floor toilets.',
  },
  {
    id: 'service_animal_pet',
    label: 'Service Animal / Household Pet / Livestock',
    keyFeatures: ['pet_guidance'],
    guidance:
      'Policies differ sharply by shelter. Verify animal-friendly zones or separate livestock holding camps with local authorities beforehand.',
  },
  {
    id: 'essential_utilities',
    label: 'General Essential Services (Water, Power, Food)',
    keyFeatures: ['potable_water', 'sanitation_hygiene', 'food_rations', 'device_charging'],
    guidance:
      'Check published availability of safe drinking water, functioning toilets, cooked meals/dry rations, lighting, and phone charging.',
  },
]);

export const ACCESSIBILITY_FEATURE_LABELS = Object.freeze({
  step_free_ramp: 'Step-free ramp',
  accessible_toilet: 'Accessible toilet',
  wide_doorways: 'Wide doorways',
  visual_audio_alerts: 'Visual & audio alerts',
  tactile_signage: 'Tactile / Braille signage',
  privacy_partition: 'Privacy partition (women/elder/maternal)',
  pet_guidance: 'Pet / service-animal zone noted',
});

export const ESSENTIAL_SERVICE_LABELS = Object.freeze({
  potable_water: 'Safe drinking water',
  sanitation_hygiene: 'Toilets & hygiene',
  backup_power: 'Backup power / lighting',
  medical_desk: 'First-aid / medical desk',
  food_rations: 'Food / dry rations',
  device_charging: 'Mobile charging / comms',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_ndma',
    title: 'National Disaster Management Authority (NDMA)',
    authority: 'NDMA, Ministry of Home Affairs',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c1',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://ndma.gov.in/',
    summary:
      'National disaster management guidelines, minimum relief standards, and disability-inclusive disaster risk reduction frameworks.',
  },
  {
    id: 'src_sachet',
    title: 'SACHET National Disaster Alert Portal (CAP)',
    authority: 'NDMA (Common Alerting Protocol)',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c2',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://sachet.ndma.gov.in/',
    summary:
      'Official location-based hazard alerts and advisories aggregated from central and state agencies. Not a shelter-bed booking portal.',
  },
  {
    id: 'src_ndmindia',
    title: 'National Disaster Management Division (MHA)',
    authority: 'Ministry of Home Affairs, Govt. of India',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c3',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://ndmindia.mha.gov.in/',
    summary:
      'Central situation reports, SDRF/NDRF relief framework norms, and coordination references for states and UTs.',
  },
  {
    id: 'src_depwd',
    title: 'Creation of Barrier-Free Environment (Accessible India)',
    authority: 'Dept. of Empowerment of Persons with Disabilities (DePwD)',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c4',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://depwd.gov.in/en/creation-of-barrier-free-environment/',
    summary:
      'Central accessibility guidance for ramps, accessible toilets, tactile signage, and barrier-free public buildings.',
  },
  {
    id: 'src_indiacode',
    title: 'India Code — Central & State Statutory Repository',
    authority: 'Legislative Department, Ministry of Law & Justice',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c5',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://www.indiacode.nic.in/',
    summary:
      'Statutory text of the Disaster Management Act, Rights of Persons with Disabilities Act, and state relief enactments.',
  },
  {
    id: 'src_awbi',
    title: 'Animal Welfare Board of India (AWBI)',
    authority: 'AWBI, Ministry of Fisheries, Animal Husbandry & Dairying',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c6',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    sourceUrl: 'https://awbi.gov.in/',
    summary:
      'General animal welfare guidance. Shelter-specific pet and service-animal entry policies are NOT uniform nationally and must be verified locally.',
  },
  {
    id: 'src_pgportal',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Ministry of Personnel, Public Grievances & Pensions',
    tier: 'central',
    geography: 'All India',
    ruleVersion: '2026.12-c7',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://pgportal.gov.in/',
    summary:
      'Central non-emergency grievance escalation for systemic accessibility or essential-service lapses. Not for live rescue dispatch.',
  },
  {
    id: 'src_rtionline',
    title: 'Central RTI Online Portal',
    authority: 'Department of Personnel & Training (DoPT)',
    tier: 'central',
    geography: 'Central Public Authorities',
    ruleVersion: '2026.12-c8',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://rtionline.gov.in/',
    summary:
      'Request non-emergency shelter accessibility audit reports, inspection dates, or sanitation expenditure records from central authorities.',
  },
  {
    id: 'src_ksdma',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    authority: 'KSDMA, Government of Kerala',
    tier: 'state',
    geography: 'Kerala',
    ruleVersion: '2026.12-s1',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://sdma.kerala.gov.in/',
    summary:
      'State disaster management plans, relief camp guidelines, and district coordination links for Kerala.',
  },
  {
    id: 'src_asdma',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    authority: 'ASDMA, Government of Assam',
    tier: 'state',
    geography: 'Assam',
    ruleVersion: '2026.12-s2',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://asdma.assam.gov.in/',
    summary:
      'State flood reporting, relief camp coordination references, and district-level disaster preparedness resources.',
  },
  {
    id: 'src_wbdmd',
    title: 'West Bengal Disaster Management & Civil Defence',
    authority: 'WBDMD, Government of West Bengal',
    tier: 'state',
    geography: 'West Bengal',
    ruleVersion: '2026.12-s3',
    lastVerifiedAt: '2026-04-10',
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    sourceUrl: 'https://wbdmd.gov.in/',
    summary:
      'State reference portal. Example stale review date (>180 days) shows why maintainers must re-verify seasonal shelter rosters before monsoon/cyclone periods.',
  },
  {
    id: 'src_janasunani_od',
    title: 'Odisha Janasunani Grievance Portal',
    authority: 'Government of Odisha',
    tier: 'state',
    geography: 'Odisha',
    ruleVersion: '2026.12-s4',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://janasunani.odisha.gov.in/',
    summary:
      'Official state grievance channel for post-event facility, water, sanitation, or accessibility deficiencies in Odisha.',
  },
  {
    id: 'src_balasore_ddma',
    title: 'Balasore District Disaster Management Page',
    authority: 'District Collector / DDMA Balasore',
    tier: 'district',
    geography: 'Balasore District, Odisha',
    ruleVersion: '2026.12-d1',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://balasore.nic.in/disaster-management/',
    summary:
      'District disaster management contact & reference page; facility-level usable capacity requires local verification during activation.',
  },
  {
    id: 'src_nagapattinam_ddma',
    title: 'Nagapattinam District Disaster Management Page',
    authority: 'District Administration / DDMA Nagapattinam',
    tier: 'district',
    geography: 'Nagapattinam District, Tamil Nadu',
    ruleVersion: '2026.12-d2',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    sourceUrl: 'https://nagapattinam.nic.in/disaster-management/',
    summary:
      'District reference portal. Flagged to illustrate how pre-monsoon school rosters and municipal ward updates can show conflicting facility counts until reconciled.',
  },
  {
    id: 'src_ernakulam',
    title: 'Ernakulam District Portal',
    authority: 'District Administration / DDMA Ernakulam',
    tier: 'district',
    geography: 'Ernakulam District, Kerala',
    ruleVersion: '2026.12-d3',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'unavailable',
    dataKind: 'official_reference',
    sourceUrl: 'https://ernakulam.nic.in/',
    summary:
      'General district portal. Structured machine-readable live shelter capacity and accessibility feed is currently unavailable here.',
  },
  {
    id: 'src_mcd',
    title: 'Municipal Corporation of Delhi (MCD) Portal',
    authority: 'Municipal Corporation of Delhi',
    tier: 'local_body',
    geography: 'Delhi (MCD Jurisdiction)',
    ruleVersion: '2026.12-l1',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://mcdonline.nic.in/portal',
    summary:
      'Local urban body services and civic escalation reference for Delhi municipal wards.',
  },
  {
    id: 'src_bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC/MCGM)',
    authority: 'BMC / MCGM, Maharashtra',
    tier: 'local_body',
    geography: 'Greater Mumbai, Maharashtra',
    ruleVersion: '2026.12-l2',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    summary:
      'Urban ward-level municipal services reference for drinking water, sanitation, and monsoon shelter coordination.',
  },
  {
    id: 'src_cantt',
    title: 'eChhawani / Cantonment Boards Portal',
    authority: 'Directorate General Defence Estates (DGDE), MoD',
    tier: 'local_body',
    geography: 'Notified Cantonment Boards, India',
    ruleVersion: '2026.12-l3',
    lastVerifiedAt: '2026-12-28',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    sourceUrl: 'https://cantt.gov.in/',
    summary:
      'Cantonment civic portal. Disaster shelter accessibility inventories vary across boards and require direct verification with the board office.',
  },
]);

export const SHELTER_DIRECTORY_DEMO = Object.freeze([
  {
    id: 'demo_kl_ekm_01',
    name: 'Demo: Govt. Higher Secondary School Relief Hall (Ward Zone A)',
    dataKind: 'illustrative_demo',
    stateId: 'kerala',
    bodyType: 'revenue_camp',
    tier: 'district',
    districtLabel: 'Ernakulam (Illustrative)',
    localBodyLabel: 'Revenue / LSGI Joint Camp',
    authority: 'DDMA Ernakulam & Local Self-Government Institution',
    geography: 'Ernakulam District, Kerala (Illustrative Zone)',
    ruleVersion: '2026.12-demo-1',
    lastVerifiedAt: '2026-12-20',
    freshnessState: 'verified',
    sourceId: 'src_ksdma',
    sourceUrl: 'https://sdma.kerala.gov.in/',
    hazardTypes: ['flood_cyclone', 'landslide_flashflood'],
    capacity: {
      state: 'reported_available',
      designRated: 240,
      usableFloorEstimate: 180,
      accessibleSpaces: 14,
      reportedOccupancy: 95,
      note: 'Illustrative snapshot: 14 step-free ground-floor bays reserved for mobility/elder needs; confirm live activation before travel.',
    },
    accessibility: {
      step_free_ramp: 'yes',
      accessible_toilet: 'yes',
      wide_doorways: 'yes',
      visual_audio_alerts: 'partial',
      tactile_signage: 'no',
      privacy_partition: 'yes',
      pet_guidance: 'separate_zone',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'available',
      backup_power: 'available',
      medical_desk: 'available',
      food_rations: 'available',
      device_charging: 'limited',
    },
    dataGapNote: 'Visual strobe alerts and Braille signage are not installed at all exits.',
  },
  {
    id: 'demo_tn_nag_02',
    name: 'Demo: Coastal Multipurpose Cyclone Shelter (East Block)',
    dataKind: 'illustrative_demo',
    stateId: 'tamil_nadu',
    bodyType: 'municipality',
    tier: 'district',
    districtLabel: 'Nagapattinam (Illustrative)',
    localBodyLabel: 'Coastal Municipality',
    authority: 'DDMA Nagapattinam & Municipal Nodal Officer',
    geography: 'Nagapattinam District, Tamil Nadu (Illustrative Zone)',
    ruleVersion: '2026.12-demo-2',
    lastVerifiedAt: '2026-12-18',
    freshnessState: 'conflicting',
    sourceId: 'src_nagapattinam_ddma',
    sourceUrl: 'https://nagapattinam.nic.in/disaster-management/',
    hazardTypes: ['flood_cyclone'],
    capacity: {
      state: 'conflicting',
      designRated: 500,
      usableFloorEstimate: null,
      accessibleSpaces: null,
      reportedOccupancy: null,
      note: 'CONFLICT: Pre-monsoon PDF lists 500 capacity; municipal repair memo restricts upper deck to 280 pending railing repair.',
    },
    accessibility: {
      step_free_ramp: 'partial',
      accessible_toilet: 'unknown',
      wide_doorways: 'yes',
      visual_audio_alerts: 'unknown',
      tactile_signage: 'no',
      privacy_partition: 'yes',
      pet_guidance: 'unknown',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'disrupted',
      backup_power: 'available',
      medical_desk: 'on_call',
      food_rations: 'available',
      device_charging: 'available',
    },
    dataGapNote: 'Conflicting capacity notices and unverified toilet accessibility repair status.',
  },
  {
    id: 'demo_wb_24p_03',
    name: 'Demo: Riverine Flood Shelter Block B',
    dataKind: 'illustrative_demo',
    stateId: 'west_bengal',
    bodyType: 'gram_panchayat',
    tier: 'local_body',
    districtLabel: 'Coastal Riverine Block (Illustrative)',
    localBodyLabel: 'Gram Panchayat Shelter Committee',
    authority: 'WBDMD / Block Office & Gram Panchayat',
    geography: 'West Bengal (Illustrative Rural Block)',
    ruleVersion: '2026.12-demo-3',
    lastVerifiedAt: '2026-03-15',
    freshnessState: 'outdated',
    sourceId: 'src_wbdmd',
    sourceUrl: 'https://wbdmd.gov.in/',
    hazardTypes: ['flood_cyclone'],
    capacity: {
      state: 'outdated',
      designRated: 320,
      usableFloorEstimate: 260,
      accessibleSpaces: 8,
      reportedOccupancy: null,
      note: 'OUTDATED: Last inspection record is older than 180 days. Waterlogging around the ramp approach has not been re-checked.',
    },
    accessibility: {
      step_free_ramp: 'yes',
      accessible_toilet: 'no',
      wide_doorways: 'yes',
      visual_audio_alerts: 'no',
      tactile_signage: 'no',
      privacy_partition: 'partial',
      pet_guidance: 'separate_zone',
    },
    essentialServices: {
      potable_water: 'unknown',
      sanitation_hygiene: 'unknown',
      backup_power: 'limited',
      medical_desk: 'no',
      food_rations: 'unknown',
      device_charging: 'unknown',
    },
    dataGapNote: 'Stale pre-season record; water, sanitation, and ration status need live confirmation.',
  },
  {
    id: 'demo_mh_mum_04',
    name: 'Demo: Ward Monsoon Transit & Cooling Centre',
    dataKind: 'illustrative_demo',
    stateId: 'maharashtra',
    bodyType: 'municipal_corp',
    tier: 'local_body',
    districtLabel: 'Greater Mumbai Ward (Illustrative)',
    localBodyLabel: 'Municipal Corporation Ward Office',
    authority: 'BMC / MCGM Ward Disaster Control Cell',
    geography: 'Greater Mumbai, Maharashtra (Illustrative Ward)',
    ruleVersion: '2026.12-demo-4',
    lastVerifiedAt: '2026-12-22',
    freshnessState: 'verified',
    sourceId: 'src_bmc',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    hazardTypes: ['flood_cyclone', 'heatwave_coldwave', 'fire_industrial'],
    capacity: {
      state: 'near_capacity',
      designRated: 150,
      usableFloorEstimate: 120,
      accessibleSpaces: 10,
      reportedOccupancy: 108,
      note: 'Illustrative snapshot: Limited space remaining; check alternate ward centre before moving large families.',
    },
    accessibility: {
      step_free_ramp: 'yes',
      accessible_toilet: 'yes',
      wide_doorways: 'yes',
      visual_audio_alerts: 'yes',
      tactile_signage: 'partial',
      privacy_partition: 'yes',
      pet_guidance: 'not_allowed_verify',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'available',
      backup_power: 'available',
      medical_desk: 'available',
      food_rations: 'available',
      device_charging: 'available',
    },
    dataGapNote: 'Service-animal exception confirmation should be requested directly from the ward desk.',
  },
  {
    id: 'demo_as_maj_05',
    name: 'Demo: Autonomous Council Community Flood Hall',
    dataKind: 'illustrative_demo',
    stateId: 'assam',
    bodyType: 'autonomous_tribal',
    tier: 'local_body',
    districtLabel: 'Brahmaputra Valley District (Illustrative)',
    localBodyLabel: 'Autonomous Council & Circle Office',
    authority: 'ASDMA / DDMA & Autonomous District Council',
    geography: 'Assam (Illustrative Riverine Zone)',
    ruleVersion: '2026.12-demo-5',
    lastVerifiedAt: '2026-12-10',
    freshnessState: 'incomplete',
    sourceId: 'src_asdma',
    sourceUrl: 'https://asdma.assam.gov.in/',
    hazardTypes: ['flood_cyclone', 'landslide_flashflood'],
    capacity: {
      state: 'incomplete',
      designRated: null,
      usableFloorEstimate: 200,
      accessibleSpaces: null,
      reportedOccupancy: null,
      note: 'INCOMPLETE: Public notice lists total floor area estimate only; wheelchair-accessible bays and toilet counts are missing.',
    },
    accessibility: {
      step_free_ramp: 'unknown',
      accessible_toilet: 'unknown',
      wide_doorways: 'unknown',
      visual_audio_alerts: 'no',
      tactile_signage: 'no',
      privacy_partition: 'partial',
      pet_guidance: 'separate_zone',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'limited',
      backup_power: 'no',
      medical_desk: 'on_call',
      food_rations: 'available',
      device_charging: 'no',
    },
    dataGapNote: 'No ramp/toilet audit published; no backup generator for power-dependent medical devices.',
  },
  {
    id: 'demo_dl_mcd_06',
    name: 'Demo: Urban Heatwave & Winter Night Shelter',
    dataKind: 'illustrative_demo',
    stateId: 'delhi',
    bodyType: 'municipal_corp',
    tier: 'local_body',
    districtLabel: 'Central Delhi Zone (Illustrative)',
    localBodyLabel: 'Municipal / Designated Shelter Agency',
    authority: 'MCD & DDMA Delhi Coordination',
    geography: 'Delhi NCT (Illustrative Municipal Zone)',
    ruleVersion: '2026.12-demo-6',
    lastVerifiedAt: '2026-12-26',
    freshnessState: 'verified',
    sourceId: 'src_mcd',
    sourceUrl: 'https://mcdonline.nic.in/portal',
    hazardTypes: ['heatwave_coldwave'],
    capacity: {
      state: 'full_reported',
      designRated: 90,
      usableFloorEstimate: 80,
      accessibleSpaces: 6,
      reportedOccupancy: 80,
      note: 'Illustrative snapshot: Reported at usable capacity. Request overflow shelter list from the control room.',
    },
    accessibility: {
      step_free_ramp: 'yes',
      accessible_toilet: 'yes',
      wide_doorways: 'yes',
      visual_audio_alerts: 'partial',
      tactile_signage: 'no',
      privacy_partition: 'yes',
      pet_guidance: 'not_allowed_verify',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'available',
      backup_power: 'available',
      medical_desk: 'on_call',
      food_rations: 'available',
      device_charging: 'available',
    },
    dataGapNote: 'Night occupancy changes hourly; daylight cooling extension depends on seasonal advisory.',
  },
  {
    id: 'demo_od_bal_07',
    name: 'Demo: Cantonment Civic Community Relief Building',
    dataKind: 'illustrative_demo',
    stateId: 'odisha',
    bodyType: 'cantonment',
    tier: 'local_body',
    districtLabel: 'Cantonment Area (Illustrative)',
    localBodyLabel: 'Cantonment Board Office',
    authority: 'Cantonment Board & DDMA Coordination',
    geography: 'Notified Cantonment Limit (Illustrative)',
    ruleVersion: '2026.12-demo-7',
    lastVerifiedAt: '2026-12-14',
    freshnessState: 'unavailable',
    sourceId: 'src_cantt',
    sourceUrl: 'https://cantt.gov.in/',
    hazardTypes: ['flood_cyclone', 'earthquake_structural', 'fire_industrial'],
    capacity: {
      state: 'unavailable',
      designRated: 180,
      usableFloorEstimate: null,
      accessibleSpaces: null,
      reportedOccupancy: null,
      note: 'UNAVAILABLE: Cantonment portal does not publish live disaster shelter activation or bed occupancy feeds.',
    },
    accessibility: {
      step_free_ramp: 'yes',
      accessible_toilet: 'partial',
      wide_doorways: 'unknown',
      visual_audio_alerts: 'no',
      tactile_signage: 'no',
      privacy_partition: 'unknown',
      pet_guidance: 'unknown',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'available',
      backup_power: 'unknown',
      medical_desk: 'unknown',
      food_rations: 'unknown',
      device_charging: 'unknown',
    },
    dataGapNote: 'Live activation, power backup, and entry rules for non-cantonment residents are unavailable online.',
  },
  {
    id: 'demo_up_lko_08',
    name: 'Demo: Tehsil Relief Camp & School Complex',
    dataKind: 'illustrative_demo',
    stateId: 'uttar_pradesh',
    bodyType: 'revenue_camp',
    tier: 'district',
    districtLabel: 'Riverfront Tehsil (Illustrative)',
    localBodyLabel: 'SDM / Tehsil Relief Desk',
    authority: 'DDMA / Tehsil Administration & Municipal/Gram Panchayat',
    geography: 'Uttar Pradesh (Illustrative Tehsil)',
    ruleVersion: '2026.12-demo-8',
    lastVerifiedAt: '2026-12-05',
    freshnessState: 'incomplete',
    sourceId: 'src_ndma',
    sourceUrl: 'https://ndma.gov.in/',
    hazardTypes: ['flood_cyclone', 'heatwave_coldwave'],
    capacity: {
      state: 'incomplete',
      designRated: 300,
      usableFloorEstimate: null,
      accessibleSpaces: null,
      reportedOccupancy: null,
      note: 'INCOMPLETE: Only rated school hall seating is listed; overnight sleeping capacity and ramp slope are not recorded.',
    },
    accessibility: {
      step_free_ramp: 'partial',
      accessible_toilet: 'no',
      wide_doorways: 'yes',
      visual_audio_alerts: 'no',
      tactile_signage: 'no',
      privacy_partition: 'partial',
      pet_guidance: 'separate_zone',
    },
    essentialServices: {
      potable_water: 'available',
      sanitation_hygiene: 'limited',
      backup_power: 'limited',
      medical_desk: 'on_call',
      food_rations: 'available',
      device_charging: 'no',
    },
    dataGapNote: 'Accessible toilet absent; check nearby primary health centre or alternate shelter for step-free sanitation.',
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc_no_barrier',
    priority: 'all',
    label: 'Know your emergency access rule: do NOT delay seeking life-safety shelter solely because a document is missing or lost.',
    detail: 'Paper IDs are commonly useful later for relief registers or compensation, not as a precondition to escape danger. Verify exact local intake rules.',
    optional: false,
  },
  {
    id: 'doc_basic_id',
    priority: 'all',
    label: 'Any available household identity or address copy (keep originals in a waterproof pouch; never upload them here).',
    detail: 'Helps later with relief tracking or family reunification if requested by official camp staff.',
    optional: true,
  },
  {
    id: 'doc_emergency_contacts',
    priority: 'all',
    label: 'Written emergency contact card & list of critical medicines (keep offline on paper).',
    detail: 'Essential when mobile networks or battery charging are unavailable.',
    optional: false,
  },
  {
    id: 'doc_disability_needs',
    priority: 'mobility_wheelchair',
    label: 'Short note on mobility aid dimensions, spare battery/charger, and transfer assistance needs.',
    detail: 'Optional UDID or disability certificate copy can help unlock priority accessible accommodation where available.',
    optional: true,
  },
  {
    id: 'doc_sensory_card',
    priority: 'sensory_communication',
    label: 'Communication preference card (preferred language, sign language, written notes, large print, or guide assistance).',
    detail: 'Helps shelter desk staff share hazard updates accurately without misunderstandings.',
    optional: true,
  },
  {
    id: 'doc_medical_Rx',
    priority: 'medical_chronic',
    label: '7-day medicine stock, prescription summary, allergy note, and device power-backup specification.',
    detail: 'Ask the DDMA or health desk in advance if refrigeration (e.g., insulin) or continuous power is needed.',
    optional: false,
  },
  {
    id: 'doc_maternal_child',
    priority: 'elder_maternal_child',
    label: 'Infant feeding/hygiene essentials, maternal check-up card, or elder medication schedule (offline copy).',
    detail: 'Supports allocation to quiet/partitioned zones and timely primary health outreach.',
    optional: true,
  },
  {
    id: 'doc_pet_card',
    priority: 'service_animal_pet',
    label: 'Vaccination/collar note, harness, muzzle/carrier, and 3-day animal food & bowl.',
    detail: 'Ask locally before arriving whether the facility permits service animals inside or routes pets to a separate holding area.',
    optional: true,
  },
  {
    id: 'doc_essential_kit',
    priority: 'essential_utilities',
    label: 'Torch/whistle, reusable water bottle, power bank, basic hygiene supplies, and ORS packets.',
    detail: 'Useful even when camp water and lighting are operating normally.',
    optional: false,
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    step: 1,
    id: 'stage_alert',
    title: 'Alert & Activation Verification',
    tier: 'central',
    sourceId: 'src_sachet',
    description:
      'Check official SACHET/SDMA/DDMA notices to confirm whether a shelter is formally activated. Do not rely on outdated PDFs or forwarded social-media posts.',
  },
  {
    step: 2,
    id: 'stage_routing',
    title: 'Authority & Approach Check',
    tier: 'district',
    sourceId: 'src_ndma',
    description:
      'Confirm which local body (ULB, Gram Panchayat, Cantonment, or Revenue camp) is managing the site, and whether approach roads are clear and step-free.',
  },
  {
    step: 3,
    id: 'stage_intake',
    title: 'On-Site Registration & Triage',
    tier: 'local_body',
    sourceId: 'src_depwd',
    description:
      'Flag accessibility, elder, maternal/infant, chronic medical, or communication needs at the intake desk. Missing IDs should not block emergency safety.',
  },
  {
    step: 4,
    id: 'stage_services',
    title: 'Essential Services & Safety Check',
    tier: 'local_body',
    sourceId: 'src_bmc',
    description:
      'Confirm access to potable water, functioning accessible toilets, lighting/backup power, safe partitioned rest areas, food rations, and first-aid desk.',
  },
  {
    step: 5,
    id: 'stage_transition',
    title: 'Closure, Relocation & Records',
    tier: 'district',
    sourceId: 'src_ndmindia',
    description:
      'When camps merge or close, ask for the next notified shelter location and any official stay/acknowledgement note needed for post-disaster relief claims.',
  },
  {
    step: 6,
    id: 'stage_feedback',
    title: 'Post-Event Accessibility Feedback & Grievance',
    tier: 'state',
    sourceId: 'src_pgportal',
    description:
      'Report broken ramps, missing water/toilets, or inaccurate public shelter lists through official state portals, CPGRAMS, or RTI for audit records.',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    code: '[VERIFIED]',
    label: 'Verified Reference',
    meaning:
      'Official HTTPS .gov.in/.nic.in URL checked within the last 180 days with complete authority, geography, and rule version metadata.',
    action: 'Still confirm live camp activation locally during active disasters.',
  },
  {
    code: '[OUTDATED]',
    label: 'Outdated (>180 days)',
    meaning:
      'The last recorded verification date is older than 180 days. Facility usability, ramp status, or capacity may have changed.',
    action: 'Verify with the DDMA or local body control room before travelling.',
  },
  {
    code: '[CONFLICT]',
    label: 'Conflicting Records',
    meaning:
      'Two official documents (e.g., district roster vs. municipal repair memo) disagree on capacity, opening status, or accessibility.',
    action: 'Treat capacity/access as unconfirmed until the nodal officer clarifies.',
  },
  {
    code: '[UNAVAILABLE]',
    label: 'Source Unavailable',
    meaning:
      'No public, machine-readable, or live feed is published for this facility or status field.',
    action: 'Do not assume empty or open; call official district channels for current facts.',
  },
  {
    code: '[INCOMPLETE]',
    label: 'Incomplete Details',
    meaning:
      'Key fields (e.g., usable accessible spaces, toilet ramp, backup power, or pet policy) are missing from the source record.',
    action: 'Bring self-support backups where safe and confirm specific needs locally.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    level: 1,
    tier: 'local_body',
    title: 'On-Site Shelter Desk / Local Body Nodal Officer',
    whenToUse: 'Immediate on-site water, toilet cleanliness, ramp obstruction, lighting, or privacy-partition issues.',
    channelNote: 'Use the notified ULB ward office, Gram Panchayat/Block office, or Cantonment control desk. Keep any grievance note non-sensitive.',
    sourceId: 'src_mcd',
  },
  {
    level: 2,
    tier: 'district',
    title: 'District Disaster Management Authority (DDMA) / SDM',
    whenToUse: 'Shelter reported full, conflicting capacity notices, inaccessible school camps, or missing medical/power support.',
    channelNote: 'Contact the District Collector / DDMA Emergency Operations Centre (check your district .nic.in page for verified numbers).',
    sourceId: 'src_balasore_ddma',
  },
  {
    level: 3,
    tier: 'state',
    title: 'State Disaster Management Authority (SDMA) / State Grievance Portal',
    whenToUse: 'Unresolved district-level accessibility barriers, outdated public rosters, or inter-district camp coordination failures.',
    channelNote: 'Submit non-emergency complaints via your state portal (e.g., Janasunani, Jansunwai) or SDMA directory.',
    sourceId: 'src_janasunani_od',
  },
  {
    level: 4,
    tier: 'central',
    title: 'Central Non-Emergency Portals (CPGRAMS / RTI / DePwD)',
    whenToUse: 'Systemic public-building barrier-free compliance gaps, persistent directory inaccuracy, or requesting audit records.',
    channelNote: 'Use CPGRAMS for grievance escalation and RTI Online to request inspection/audit records of central authorities.',
    sourceId: 'src_pgportal',
  },
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated official URL' },
  { id: 'accessibility_gap', label: 'Ramp, toilet, signage, or alert mismatch' },
  { id: 'capacity_mismatch', label: 'Conflicting or outdated capacity figure' },
  { id: 'essential_service_change', label: 'Water, power, sanitation, or medical status change' },
  { id: 'authority_change', label: 'Wrong authority / local-body handoff' },
  { id: 'conflicting_guidance', label: 'Conflicting state/district/local notices' },
  { id: 'privacy_concern', label: 'Privacy or sensitive-data issue' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Design Capacity vs. Usable Capacity',
    plain:
      'Design capacity is the maximum headcount a hall was built for (often seating/standing). Usable capacity is lower after allowing sleeping space, walkways, medical/privacy zones, and wheelchair turning room.',
  },
  {
    term: 'Barrier-Free / Accessible Shelter',
    plain:
      'A facility with usable step-free ramps, wide doorways, at least one accessible toilet, clear signage/alerts, and ground-floor sleeping space — not just a painted wheelchair symbol.',
  },
  {
    term: 'DDMA vs. SDMA vs. NDMA',
    plain:
      'NDMA sets national policy/guidelines (Central); SDMA coordinates state plans and alerts (State/UT); DDMA runs district relief activation and shelter designations (District).',
  },
  {
    term: 'ULB / PRI / Cantonment',
    plain:
      'Urban Local Body (municipal corporation/council), Panchayati Raj Institution (rural Gram Panchayat/block), and Cantonment Board (defence-area civil body) handle local utilities and site upkeep.',
  },
  {
    term: 'CAP / SACHET',
    plain:
      'Common Alerting Protocol (CAP) is the standard format behind NDMA’s SACHET portal for official disaster warnings. It broadcasts alerts — not shelter bed bookings.',
  },
  {
    term: 'Illustrative Demo Record',
    plain:
      'A clearly marked example entry showing how Civic Help Setu surfaces accessibility details, data conflicts, stale dates, and missing fields without fabricating live government availability.',
  },
]);
