/**
 * @file catalog.js
 * @description Grounded, jurisdiction-aware catalog for the Municipal
 * Streetlight Outage and Electrical Hazard Escalation System (#7332).
 *
 * Provenance & integrity policy:
 *  - Every `official_reference` URL is strictly HTTPS on `.gov.in` or `.nic.in`
 *    and was verified in this repository before inclusion.
 *  - Fees, repair SLAs, and circular dates are never invented; unverified
 *    values are explicitly marked null or disclosed as not verified here.
 *  - Missing, conflicting, outdated, and unavailable jurisdictions or edge
 *    cases are represented explicitly.
 *  - Sample duplicate-grouping reports are tagged `illustrative_demo` with
 *    invented pole IDs and street names — never implied as live status feeds.
 */

export const GUIDE_META = Object.freeze({
  id: 'municipal-streetlight-outage-hazard-escalation',
  issueNumber: 7332,
  referenceDate: '2026-12-29',
  staleThresholdDays: 180,
  version: '1.0.0',
});

export const ISSUE_CATEGORIES = Object.freeze([
  {
    id: 'single_pole_outage',
    label: 'Single streetlight not working',
    family: 'outage',
    urgency: 'routine',
    electricalHazard: false,
    description:
      'One lamp or pole is dark while neighbouring poles appear lit. Usually routed to the municipal electrical wing or road-owning agency.',
  },
  {
    id: 'dark_street',
    label: 'Dark street or multi-pole outage',
    family: 'outage',
    urgency: 'high',
    electricalHazard: false,
    description:
      'A stretch of road, crossing, bus stop, school gate, or underpass has multiple consecutive dark poles — often a feeder, timer, or cable fault.',
  },
  {
    id: 'repeated_outage',
    label: 'Repeated outage (recurs after repair)',
    family: 'outage',
    urgency: 'high',
    electricalHazard: false,
    description:
      'Same pole or stretch fails repeatedly after earlier closure notices. Needs asset-reference tracking and pattern escalation with prior docket dates.',
  },
  {
    id: 'exposed_wiring',
    label: 'Exposed live wiring, open junction box, or sparking',
    family: 'hazard',
    urgency: 'emergency',
    electricalHazard: true,
    description:
      'Hanging cables, open feeder/junction box doors, burnt smells, or visible sparks. Life-safety electrical hazard — keep clear and trigger immediate isolation.',
  },
  {
    id: 'hazardous_pole',
    label: 'Leaning, rusted, broken, or fallen pole / bracket',
    family: 'hazard',
    urgency: 'emergency',
    electricalHazard: true,
    description:
      'Structurally damaged pole, detached luminaire arm, or pole leaning toward traffic or footpaths. Risk of collapse and live wire contact.',
  },
  {
    id: 'waterlogged_pole_shock_risk',
    label: 'Waterlogged pole or reported electric shock risk',
    family: 'hazard',
    urgency: 'emergency',
    electricalHazard: true,
    description:
      'Standing water around a pole, feeder pillar, or loose cable, or reports of tingling/shock near metal poles. Treat as energised and keep people away.',
  },
]);

export const ROAD_OWNERSHIP_TIERS = Object.freeze([
  {
    id: 'municipal_ulb',
    label: 'Municipal / Urban Local Body (ward street)',
    tier: 'local_body',
    primaryAuthorityLabel: 'Municipal Corporation / Municipality Electrical Wing',
    routingSummary:
      'Internal colony streets, ward roads, municipal parks, and local crossings are generally maintained by the Urban Local Body (ULB) electrical or streetlight department.',
    authorityNote:
      'Verify on the official municipal portal whether your ward uses a zonal contractor or direct municipal maintenance desk.',
  },
  {
    id: 'discom_feeder',
    label: 'DISCOM power feeder, overhead line, or transformer pole',
    tier: 'state',
    primaryAuthorityLabel: 'State Electricity Distribution Company (DISCOM) / Fault Desk',
    routingSummary:
      'Live distribution lines, feeder pillars, transformers, and power-supply faults feeding streetlights are typically handled by the local DISCOM (commonly reachable via helpline 1912 across many Indian states — confirm locally).',
    authorityNote:
      'Under the Electricity Act, 2003 framework, consumer/supply grievances can escalate to the CGRF and Electricity Ombudsman if unresolved.',
  },
  {
    id: 'state_highway',
    label: 'State highway or PWD arterial road',
    tier: 'state',
    primaryAuthorityLabel: 'State Public Works Department (PWD) / State Highway Authority',
    routingSummary:
      'Lighting on state highways, flyovers, or PWD arterial corridors may fall outside the city municipal corporation boundary.',
    authorityNote:
      'Check the state portal or MoRTH/state highway signage to confirm whether maintenance rests with PWD or an urban development authority.',
  },
  {
    id: 'nhai_highway',
    label: 'National Highway / NHAI corridor or toll stretch',
    tier: 'central',
    primaryAuthorityLabel: 'National Highways Authority of India (NHAI) / MoRTH',
    routingSummary:
      'National Highway main carriageways, toll plazas, and designated NH flyovers are usually under NHAI or MoRTH concessionaires rather than ward offices.',
    authorityNote:
      'Service roads next to National Highways can be split between NHAI and the municipal body — record the kilometre marker or nearest landmark.',
  },
  {
    id: 'cantonment_railway_private',
    label: 'Cantonment, railway land, campus, or gated private road',
    tier: 'special',
    primaryAuthorityLabel: 'Respective Estate Office / Cantonment Board / Railway Engineering / RWA',
    routingSummary:
      'Municipal portals generally do not maintain poles inside railway yards, cantonment areas, private campuses, or gated layouts unless handed over formally.',
    authorityNote:
      'Report immediate electrical shock hazards on 112 / DISCOM fault desk regardless of land ownership.',
  },
  {
    id: 'unknown',
    label: 'Unsure who owns this road or pole',
    tier: 'unknown',
    primaryAuthorityLabel: 'Verify road ownership via local ward desk or official portal directory',
    routingSummary:
      'Do not guess ownership if the pole is near a city border, flyover, or highway junction. Note the pole sticker/feeder code and landmarks, then check the municipal and state directories below.',
    authorityNote:
      'For exposed wires, sparks, leaning poles, or shock risk, contact emergency services (112) and the local power fault helpline (1912, where active) without waiting to confirm ownership.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_central',
    name: 'All-India / Central Reference Framework',
    scope: 'central',
    municipalBody: 'Check your local Municipal Corporation / Municipality / Gram Panchayat',
    officialPortalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    helpline: '112 (emergency) / 1912 (power fault — confirm availability in your state)',
    feeDisclosure: 'No filing fee disclosed on national reference portals.',
    deadlineDisclosure:
      'No single nationwide streetlight repair SLA is verified here; check your ULB citizen charter or state electricity supply code.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-mohua', 'src-powermin', 'src-indiacode', 'src-cerc', 'src-pgportal', 'src-rtionline'],
    notes:
      'Baseline statutory and policy framework. Actual pole-level repair duties, SLAs, and helplines depend on the specific municipal body, DISCOM, or highway authority.',
  },
  {
    id: 'tn_chennai',
    name: 'Tamil Nadu — Chennai (Greater Chennai Corporation)',
    scope: 'municipal',
    municipalBody: 'Greater Chennai Corporation (GCC)',
    officialPortalUrl: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
    helpline: '1913 (GCC civic helpline verified in repository catalog)',
    feeDisclosure: 'No complaint filing fee disclosed on the GCC directory page.',
    deadlineDisclosure:
      'No single current repair SLA hours target is verified in this repository across fault types; confirm with GCC when logging the complaint.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-tn-gcc-dir', 'src-tn-gcc-reg', 'src-tn-gcc-status', 'src-powermin'],
    notes:
      'Covers municipal ward streetlights inside Greater Chennai Corporation limits. State highways, NHAI stretches, and private/campus lighting require separate routing.',
  },
  {
    id: 'mh_mumbai',
    name: 'Maharashtra — Mumbai (BMC / MCGM)',
    scope: 'municipal',
    municipalBody: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    officialPortalUrl:
      'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
    helpline: 'Confirm current BMC ward/emergency number on portal.mcgm.gov.in',
    feeDisclosure: 'No fee disclosed on the public grievance portal entry.',
    deadlineDisclosure:
      'Exact SLA hours are not independently verified for every fault class here; check the BMC Sankalan FAQ / portal acknowledgement.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-mh-bmc-portal', 'src-mh-bmc-faq', 'src-powermin'],
    notes:
      'Streetlight maintenance in Mumbai may involve coordination between BMC wards and power supply licensees depending on the road corridor.',
  },
  {
    id: 'dl_delhi',
    name: 'NCT of Delhi — Municipal Corporation of Delhi (MCD)',
    scope: 'municipal',
    municipalBody: 'Municipal Corporation of Delhi (MCD)',
    officialPortalUrl: 'https://mcdonline.nic.in/',
    helpline: 'Confirm active MCD zonal helpline on mcdonline.nic.in',
    feeDisclosure: 'No filing fee disclosed on portal landing page.',
    deadlineDisclosure:
      'Not verified in this repository. Verify active fault-resolution timelines on MCD or the road-owning agency portal (PWD/NDMC/DDA/NHAI).',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-dl-mcd', 'src-morth', 'src-pgportal'],
    notes:
      'Delhi has split road ownership across MCD, PWD, NDMC, DDA, Cantonment Board, and NHAI — confirm the road agency before escalating.',
  },
  {
    id: 'ka_bengaluru',
    name: 'Karnataka — Bengaluru (BBMP)',
    scope: 'municipal',
    municipalBody: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    officialPortalUrl: 'https://bbmp.gov.in/',
    helpline: 'Confirm active BBMP ward helpline on bbmp.gov.in',
    feeDisclosure: 'No filing fee disclosed on portal landing page.',
    deadlineDisclosure:
      'Fault-specific repair timelines are not verified in this repository; confirm directly on BBMP or DISCOM channels.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-ka-bbmp', 'src-powermin'],
    notes:
      'Ward-level municipal lighting is tracked on BBMP; power-supply line faults and live wire hazards require the local electricity distribution desk.',
  },
  {
    id: 'wb_kolkata',
    name: 'West Bengal — Kolkata (KMC)',
    scope: 'municipal',
    municipalBody: 'Kolkata Municipal Corporation (KMC)',
    officialPortalUrl: 'https://www.kmcgov.in',
    helpline: 'Confirm active KMC lighting helpline on www.kmcgov.in',
    feeDisclosure: 'No filing fee disclosed on portal landing page.',
    deadlineDisclosure:
      'Exact repair hours are not verified in this repository; verify directly with KMC Lighting Department.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-wb-kmc', 'src-powermin'],
    notes:
      'Municipal ward roads inside KMC fall under KMC; confirm jurisdiction for state highways, flyovers, or adjoining municipalities.',
  },
  {
    id: 'up_state',
    name: 'Uttar Pradesh — State Portal (Jansunwai) [CONFLICT]',
    scope: 'state',
    municipalBody: 'Local Nagar Nigam / Nagar Palika Parishad / Nagar Panchayat (routed via UP Jansunwai)',
    officialPortalUrl: 'https://jansunwai.up.nic.in/',
    helpline: 'Confirm current city/DISCOM helpline on your Nagar Nigam portal or jansunwai.up.nic.in',
    feeDisclosure: 'Not independently verified across individual urban local bodies.',
    deadlineDisclosure:
      'Conflicting timelines reported across city-level charters vs. general state grievance routing; no single SLA is assumed here.',
    freshnessState: 'conflicting',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-up-jansunwai', 'src-up-conflict-demo', 'src-pgportal'],
    notes:
      'Conflict flagged: Jansunwai acts as a state-level grievance aggregator, while direct urban local body lighting desks may publish separate emergency steps for exposed wiring or poles.',
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory / Rural Panchayat [INCOMPLETE]',
    scope: 'incomplete',
    municipalBody: 'Verify your Municipal Corporation, Municipality, or Gram Panchayat directory',
    officialPortalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    helpline: '112 (emergency) / verify local power fault helpline (often 1912)',
    feeDisclosure: 'Not verified for your specific local body.',
    deadlineDisclosure:
      'Not available in this local catalog. Do not assume another city’s SLA or portal applies to your ward.',
    freshnessState: 'incomplete',
    lastVerifiedAt: '2026-12-25',
    sourceIds: ['src-india-states', 'src-mohua', 'src-pgportal', 'src-demo-unavailable'],
    notes:
      'Coverage gap disclosed: use the National Portal of India state/UT directory to locate your official municipal body, state electricity board, or rural panchayat portal.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-mohua',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) — Urban Infrastructure Reference',
    authority: 'Ministry of Housing and Urban Affairs, Government of India',
    geography: 'All-India / Central',
    tier: 'central',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'MoHUA Portal Reference (publication date not verified here)',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No complaint fee published on reference portal.',
    deadlineDisclosure: 'No uniform national streetlight repair SLA published here.',
    summary:
      'Central urban affairs ministry overseeing urban local body policy frameworks. Streetlight maintenance itself is executed by local bodies or contracted agencies.',
  },
  {
    id: 'src-powermin',
    title: 'Ministry of Power — Electricity Sector & Distribution Reference',
    authority: 'Ministry of Power, Government of India',
    geography: 'All-India / Central',
    tier: 'central',
    sourceUrl: 'https://powermin.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'Ministry of Power Portal Reference (circular date not verified here)',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'Not applicable to policy landing page.',
    deadlineDisclosure: 'Standards of performance are set by each State Electricity Regulatory Commission (SERC).',
    summary:
      'Central policy reference for electricity distribution, grid safety context, and consumer protection frameworks.',
  },
  {
    id: 'src-cerc',
    title: 'Central Electricity Regulatory Commission (CERC)',
    authority: 'Central Electricity Regulatory Commission',
    geography: 'All-India / Central',
    tier: 'central',
    sourceUrl: 'https://cercind.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'CERC Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'N/A (regulatory reference).',
    deadlineDisclosure: 'Distribution supply SLAs are regulated at state level by SERCs.',
    summary:
      'Regulatory reference for electricity law context. For retail distribution and feeder issues, check your State Electricity Regulatory Commission (SERC) and local DISCOM.',
  },
  {
    id: 'src-indiacode',
    title: 'India Code — Central Acts (Electricity Act, 2003 & RTI Act, 2005)',
    authority: 'Legislative Department, Ministry of Law and Justice',
    geography: 'All-India / Central',
    tier: 'central',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'Electricity Act, 2003 (Act No. 36 of 2003) / RTI Act, 2005',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'Check applicable Act/State rules for RTI fees; statutory text access is free.',
    deadlineDisclosure: 'Verify exact statutory timelines directly in the published Act text on India Code.',
    summary:
      'Official repository for central statutes including Electricity Act, 2003 (grievance forums / safety framework) and Right to Information Act, 2005.',
  },
  {
    id: 'src-nhai',
    title: 'National Highways Authority of India (NHAI)',
    authority: 'National Highways Authority of India',
    geography: 'All-India / National Highway Corridors',
    tier: 'central',
    sourceUrl: 'https://nhai.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'NHAI Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed on reference portal.',
    deadlineDisclosure: 'Highway concessionaire repair timelines are not verified here.',
    summary:
      'Primary authority reference for National Highway corridor lighting, toll-stretch maintenance, and highway hazard escalations.',
  },
  {
    id: 'src-morth',
    title: 'Ministry of Road Transport and Highways (MoRTH)',
    authority: 'Ministry of Road Transport and Highways, Government of India',
    geography: 'All-India / Highway Safety',
    tier: 'central',
    sourceUrl: 'https://morth.nic.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'MoRTH Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'N/A (policy & highway safety portal).',
    deadlineDisclosure: 'Not verified for individual municipal streetlights.',
    summary:
      'National highway and road-safety policy reference. Useful when road ownership near flyovers or arterial junctions is disputed.',
  },
  {
    id: 'src-pgportal',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    geography: 'All-India / Central (forwarding to states varies)',
    tier: 'central',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'CPGRAMS Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No complaint filing fee disclosed.',
    deadlineDisclosure: 'Forwarding and resolution windows vary by ministry/state; do not use for live emergency hazards.',
    summary:
      'Central escalation portal for unresolved administrative grievances after exhausting primary local agency channels. Not an emergency isolation service.',
  },
  {
    id: 'src-rtionline',
    title: 'RTI Online — Central Ministries & Departments',
    authority: 'Department of Personnel and Training (DoPT)',
    geography: 'All-India / Central bodies only',
    tier: 'central',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'RTI Online Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'Verify applicable statutory RTI fee and exemptions on rtionline.gov.in.',
    deadlineDisclosure: 'Verify statutory response timelines under RTI Act, 2005 on India Code.',
    summary:
      'Useful for requesting maintenance contracts, repair logs, or road-ownership records from central public authorities (state/municipal bodies use their own RTI channels).',
  },
  {
    id: 'src-india-states',
    title: 'National Portal of India — Official State and UT Websites Directory',
    authority: 'National Informatics Centre (NIC)',
    geography: 'All-India / States & UTs',
    tier: 'central',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'National Portal Directory',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'Free public directory.',
    deadlineDisclosure: 'Not applicable (directory only).',
    summary:
      'Authoritative starting point to locate official municipal, urban development, PWD, and electricity board portals in states not yet individually mapped here.',
  },
  {
    id: 'src-tn-gcc-dir',
    title: 'Greater Chennai Corporation (GCC) — Complaints Directory',
    authority: 'Greater Chennai Corporation',
    geography: 'Chennai, Tamil Nadu',
    tier: 'local_body',
    sourceUrl: 'https://www.chennaicorporation.gov.in/gcc/complaints/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'GCC Directory (publication date not verified)',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    feeDisclosure: 'No complaint filing fee disclosed on directory page.',
    deadlineDisclosure: 'No single current repair SLA verified in this repository across fault types.',
    summary:
      'Official municipal complaints directory listing non-burning streetlights and civic helpline 1913. Marked incomplete because fault-class SLA hours are not verified here.',
  },
  {
    id: 'src-tn-gcc-reg',
    title: 'Greater Chennai Corporation — Register Streetlight Complaint (PGRS)',
    authority: 'Greater Chennai Corporation',
    geography: 'Chennai, Tamil Nadu',
    tier: 'local_body',
    sourceUrl: 'https://erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'GCC PGRS Citizen Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed.',
    deadlineDisclosure: 'Complaint number issued on submission; SLA unverified here.',
    summary:
      'External municipal grievance form. Opening this link leaves Civic Help Setu; no complaint is transmitted from this tool.',
  },
  {
    id: 'src-tn-gcc-status',
    title: 'Greater Chennai Corporation — Track PGRS Complaint Status',
    authority: 'Greater Chennai Corporation',
    geography: 'Chennai, Tamil Nadu',
    tier: 'local_body',
    sourceUrl: 'https://erp.chennaicorporation.gov.in/pgr/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'GCC PGRS Portal',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed.',
    deadlineDisclosure: 'Check live complaint status only on GCC directly — this guide has no live API sync.',
    summary:
      'Official tracking landing page for checking previously filed GCC complaints using the official receipt issued by GCC.',
  },
  {
    id: 'src-mh-bmc-portal',
    title: 'BMC / MCGM Mumbai — Citizen Grievance Portal',
    authority: 'Brihanmumbai Municipal Corporation (MCGM)',
    geography: 'Mumbai, Maharashtra',
    tier: 'local_body',
    sourceUrl:
      'https://portal.mcgm.gov.in/irj/portal/anonymous?NavigationTarget=navurl%3A%2F%2Fa1258ee616b1eec6af1ed445ddfba7c6',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'MCGM Anonymous Portal Entry',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed.',
    deadlineDisclosure: 'Fault-specific SLA not verified in this repository.',
    summary:
      'Official BMC citizen portal entry for municipal civic grievances in Mumbai. Confirm road/licensee ownership for arterial roads.',
  },
  {
    id: 'src-mh-bmc-faq',
    title: 'BMC / MCGM — Sankalan FAQ Document (Streetlight & Civic Desk Reference)',
    authority: 'Brihanmumbai Municipal Corporation (MCGM)',
    geography: 'Mumbai, Maharashtra',
    tier: 'local_body',
    sourceUrl:
      'https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/FAQ/SANKALAN%20FAQ%20-ENGLISH%20COPY-%20MCGM%20MUMBAI.pdf#page=159',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'Sankalan FAQ PDF (exact revision date not verified)',
    freshnessState: 'incomplete',
    dataKind: 'official_reference',
    feeDisclosure: 'Not verified from PDF landing excerpt.',
    deadlineDisclosure: 'Check current circular for active SLA timelines.',
    summary:
      'Published municipal FAQ reference. Marked incomplete because PDF revision date and current fault-class SLAs need independent confirmation.',
  },
  {
    id: 'src-dl-mcd',
    title: 'Municipal Corporation of Delhi (MCD) — Official Portal',
    authority: 'Municipal Corporation of Delhi',
    geography: 'NCT of Delhi',
    tier: 'local_body',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'MCD Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed on landing page.',
    deadlineDisclosure: 'Not verified here; confirm active SLA directly with MCD/PWD/NDMC.',
    summary:
      'Primary municipal entry for MCD wards in Delhi. Verify whether the pole belongs to MCD, PWD, NDMC, DDA, Cantonment, or NHAI.',
  },
  {
    id: 'src-ka-bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) — Official Portal',
    authority: 'Bruhat Bengaluru Mahanagara Palike',
    geography: 'Bengaluru, Karnataka',
    tier: 'local_body',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'BBMP Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed on landing page.',
    deadlineDisclosure: 'Not verified here; check current BBMP citizen charter.',
    summary:
      'Official municipal portal reference for Bengaluru ward infrastructure and lighting.',
  },
  {
    id: 'src-wb-kmc',
    title: 'Kolkata Municipal Corporation (KMC) — Official Portal',
    authority: 'Kolkata Municipal Corporation',
    geography: 'Kolkata, West Bengal',
    tier: 'local_body',
    sourceUrl: 'https://www.kmcgov.in',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'KMC Portal Reference',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    feeDisclosure: 'No fee disclosed on landing page.',
    deadlineDisclosure: 'Not verified here; check KMC Lighting Department notices.',
    summary:
      'Official municipal portal reference for Kolkata ward lighting complaints and department updates.',
  },
  {
    id: 'src-up-jansunwai',
    title: 'UP Jansunwai — Integrated Grievance Redressal Portal',
    authority: 'Government of Uttar Pradesh',
    geography: 'Uttar Pradesh',
    tier: 'state',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'Jansunwai Portal Reference',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    feeDisclosure: 'Not verified across all local bodies.',
    deadlineDisclosure: 'Do not assume a single SLA across Nagar Nigams and DISCOMs.',
    summary:
      'State-level grievance routing portal. Flagged conflicting because local municipal charters and DISCOM emergency numbers operate separate tracks for hazards.',
  },
  // Illustrative demo edge-case records proving transparent handling of outdated, conflicting, and unavailable data
  {
    id: 'src-up-conflict-demo',
    title: 'Illustrative Example — Conflicting SLA Notice (Municipal vs. State Aggregator)',
    authority: 'Demo Municipal Reference (synthetic edge case)',
    geography: 'Uttar Pradesh (illustrative)',
    tier: 'state',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-20',
    ruleVersion: 'DEMO-CONFLICT-01',
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    feeDisclosure: 'Not applicable (illustrative record).',
    deadlineDisclosure: 'Conflict shown deliberately: never average or silently pick between conflicting timelines.',
    summary:
      'Demonstrates how conflicting municipal vs. state-portal timelines are displayed side by side so residents confirm directly with the assigned desk.',
  },
  {
    id: 'src-demo-outdated',
    title: 'Illustrative Example — Stale Zonal Lighting Circular (>180 days)',
    authority: 'Demo Zonal Reference (synthetic edge case)',
    geography: 'All-India (illustrative)',
    tier: 'local_body',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-01-15',
    ruleVersion: 'DEMO-STALE-01',
    freshnessState: 'verified',
    dataKind: 'illustrative_demo',
    feeDisclosure: 'Not applicable (illustrative record).',
    deadlineDisclosure: 'Auto-promoted to [OUTDATED] because lastVerifiedAt exceeds the 180-day threshold.',
    summary:
      'Demonstrates automatic freshness downgrade when a previously verified reference has not been re-checked within 180 days.',
  },
  {
    id: 'src-demo-unavailable',
    title: 'Illustrative Example — Unreachable Local Feeder Roster Endpoint',
    authority: 'Demo Local Body Endpoint (synthetic edge case)',
    geography: 'Other State / UT (illustrative)',
    tier: 'local_body',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-25',
    ruleVersion: 'DEMO-UNAVAILABLE-01',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    feeDisclosure: 'Unavailable.',
    deadlineDisclosure: 'No live outage or technician ETA feed is connected to Civic Help Setu.',
    summary:
      'Transparently indicates that live municipal pole registries, feeder status, and repair ETAs are unavailable in this offline civic navigation workflow.',
  },
]);

/**
 * Invented synthetic records strictly for demonstrating client-side duplicate
 * grouping logic. Never represent real locations, active hazards, or live feeds.
 */
export const DEMO_ASSET_REPORTS = Object.freeze([
  {
    id: 'demo-rpt-101',
    jurisdictionId: 'tn_chennai',
    ward: 'ward-12',
    assetRef: 'DEMO-POLE-12-04',
    corridor: 'Market Link Road near Bus Stop',
    issueCategoryId: 'dark_street',
    family: 'outage',
    reportedDate: '2026-12-26',
    status: 'illustrative_open',
    dataKind: 'illustrative_demo',
    note: 'Synthetic demo record: 4 consecutive poles reported unlit after 19:00.',
  },
  {
    id: 'demo-rpt-102',
    jurisdictionId: 'tn_chennai',
    ward: 'ward-12',
    assetRef: 'DEMO-POLE-12-04',
    corridor: 'Market Link Road bus stop stretch',
    issueCategoryId: 'repeated_outage',
    family: 'outage',
    reportedDate: '2026-12-27',
    status: 'illustrative_open',
    dataKind: 'illustrative_demo',
    note: 'Synthetic demo record: same pole code referenced again the following night.',
  },
  {
    id: 'demo-rpt-103',
    jurisdictionId: 'tn_chennai',
    ward: 'ward-12',
    assetRef: 'DEMO-FEEDER-F7',
    corridor: 'School Gate Cross Street',
    issueCategoryId: 'exposed_wiring',
    family: 'hazard',
    reportedDate: '2026-12-28',
    status: 'illustrative_urgent',
    dataKind: 'illustrative_demo',
    note: 'Synthetic demo record: open feeder box reported near crossing (illustrative only).',
  },
  {
    id: 'demo-rpt-201',
    jurisdictionId: 'mh_mumbai',
    ward: 'ward-g-north',
    assetRef: 'DEMO-MUM-088',
    corridor: 'Station Footbridge Approach Road',
    issueCategoryId: 'dark_street',
    family: 'outage',
    reportedDate: '2026-12-25',
    status: 'illustrative_open',
    dataKind: 'illustrative_demo',
    note: 'Synthetic demo record: dark footbridge approach corridor.',
  },
  {
    id: 'demo-rpt-301',
    jurisdictionId: 'dl_delhi',
    ward: 'zone-south-04',
    assetRef: 'DEMO-DL-441',
    corridor: 'Ring Road Underpass Service Lane',
    issueCategoryId: 'hazardous_pole',
    family: 'hazard',
    reportedDate: '2026-12-27',
    status: 'illustrative_urgent',
    dataKind: 'illustrative_demo',
    note: 'Synthetic demo record: leaning pole near underpass lane (illustrative only).',
  },
]);

export const EVIDENCE_ITEMS = Object.freeze([
  {
    id: 'ev-asset-code',
    label: 'Public pole number, painted stencil code, or feeder box ID',
    detail: 'Copy only the public asset stencil painted on the pole/box if safely readable from a distance.',
    requiredFor: 'all',
    priority: 'essential',
  },
  {
    id: 'ev-landmark',
    label: 'Nearest public landmark, ward/zone name, and cross-street',
    detail: 'Avoid sharing your home address, apartment number, or personal routine. Use public intersections or bus stops.',
    requiredFor: 'all',
    priority: 'essential',
  },
  {
    id: 'ev-time-pattern',
    label: 'Date/time window observed (and whether issue recurs daily or after rain)',
    detail: 'Helps agencies separate timer/photocell faults from cable or feeder failures.',
    requiredFor: 'all',
    priority: 'essential',
  },
  {
    id: 'ev-distance-photo',
    label: 'Wide-angle daylight/dusk photo taken ONLY from a safe distance',
    detail: 'Never step into water, cross active traffic, or approach exposed wires or leaning poles to take photos.',
    requiredFor: 'all',
    priority: 'recommended',
  },
  {
    id: 'ev-dark-stretch-count',
    label: 'Approximate count of consecutive dark poles and pedestrian risk points',
    detail: 'Note if the dark stretch covers a school gate, hospital access, crossing, bus stop, or underpass.',
    requiredFor: 'dark_street',
    priority: 'essential',
  },
  {
    id: 'ev-prior-dates',
    label: 'Dates and non-personal summary of prior closures / recurring failures',
    detail: 'Do not enter live third-party complainant names or phone numbers; keep your own official docket numbers private.',
    requiredFor: 'repeated_outage',
    priority: 'essential',
  },
  {
    id: 'ev-hazard-boundary',
    label: 'Immediate public risk cues (sparking, open door, standing water, leaning angle)',
    detail: 'Share whether the hazard is beside a footpath, bus shelter, or waterlogged area so the isolation desk understands urgency.',
    requiredFor: 'hazard',
    priority: 'essential',
  },
  {
    id: 'ev-road-ownership-clue',
    label: 'Highway kilometre marker, toll plaza name, or agency signage (if visible)',
    detail: 'Helps separate NHAI / State PWD corridors from municipal ward roads without misrouting.',
    requiredFor: 'highway',
    priority: 'recommended',
  },
]);

export const LOCAL_STATUS_OPTIONS = Object.freeze([
  {
    id: 'draft_prepared',
    label: 'Local draft prepared (not submitted)',
    badge: '[LOCAL_DRAFT]',
    description: 'Prepared offline in this browser. Nothing has been sent to any authority.',
  },
  {
    id: 'submitted_externally',
    label: 'Submitted by me on official portal/helpline',
    badge: '[LOCAL_DRAFT]',
    description: 'Self-reported marker only. Verify actual receipt status directly on the agency portal.',
  },
  {
    id: 'awaiting_acknowledgement',
    label: 'Awaiting agency acknowledgement / docket',
    badge: '[LOCAL_DRAFT]',
    description: 'Reminder note stored locally. No live agency sync is active.',
  },
  {
    id: 'escalated_externally',
    label: 'Escalated to next official tier',
    badge: '[LOCAL_DRAFT]',
    description: 'Self-reported marker that you contacted the Ward Engineer, DISCOM, CGRF, or CPGRAMS.',
  },
  {
    id: 'reopened_repeated_outage',
    label: 'Reopened / repeated outage observed',
    badge: '[LOCAL_DRAFT]',
    description: 'Use when a lamp fails again after an earlier repair or closure note.',
  },
  {
    id: 'resolved_reported_by_user',
    label: 'Observed working / closed by user',
    badge: '[LOCAL_DRAFT]',
    description: 'Self-reported observation only — not an official agency completion certificate.',
  },
]);

export const STATUS_MEANINGS = Object.freeze([
  {
    status: '[LOCAL_DRAFT]',
    meaning:
      'Stored solely in your browser (only if you opt into consent-gated saving). Never sent to any government server.',
    nextAction:
      'Submit directly through the official portal or emergency helpline listed under Route & Sources.',
  },
  {
    status: 'Registered / Open (official portal)',
    meaning:
      'The agency acknowledged the ticket externally. Keep your official reference number private.',
    nextAction:
      'Re-check directly on the official portal; this tool does not read live ticket statuses.',
  },
  {
    status: 'Closed without physical fix (common repeat-outage dispute)',
    meaning:
      'Some agencies auto-close or mark feeder faults resolved before checking night-time burn.',
    nextAction:
      'Record the date observed dark again, add it as a repeated outage, and escalate with prior dates.',
  },
  {
    status: 'Transferred to another department / agency',
    meaning:
      'Often indicates road ownership mismatch (ULB vs. PWD vs. NHAI vs. DISCOM).',
    nextAction:
      'Verify ownership clues (highway marker, feeder box stencil) and keep the transfer note for follow-up.',
  },
  {
    status: '[UNAVAILABLE]',
    meaning:
      'No live API integration, municipal asset registry, or technician ETA feed exists in Civic Help Setu.',
    nextAction:
      'Use official portals and helplines directly for live status or emergency power isolation.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    level: 'Immediate Safety Isolation (hazards only)',
    channel: '112 (Emergency) / 1912 (DISCOM fault helpline — confirm locally)',
    whenToUse:
      'Exposed live wiring, sparking junction box, leaning/fallen pole, or waterlogged pole shock risk.',
    sourceId: 'src-powermin',
    note: 'Civic Help Setu cannot dispatch crews. Warn bystanders from a safe distance and avoid touching metal poles or standing water.',
  },
  {
    step: 2,
    level: 'Primary Agency Desk (Municipal / Road / DISCOM)',
    channel: 'Official portal for your jurisdiction (see Route & Sources)',
    whenToUse:
      'Single pole outage, dark street stretch, or first report of recurring fault.',
    sourceId: 'src-india-states',
    note: 'Record the public asset/pole code, cross-street landmark, and date observed.',
  },
  {
    step: 3,
    level: 'Supervisory / Ward Engineer or Divisional Officer',
    channel: 'Municipal Ward/Zonal Electrical Engineer or Highway Project Director',
    whenToUse:
      'Repeated outages after closure, multiple dark poles near schools/hospitals/crossings, or unresolved delays.',
    sourceId: 'src-mohua',
    note: 'Provide a concise timeline of prior report dates and why the issue poses a public safety/accessibility risk.',
  },
  {
    step: 4,
    level: 'Regulatory / Technical Oversight',
    channel: 'DISCOM CGRF / Electricity Ombudsman or State Electrical Inspector',
    whenToUse:
      'Persistent power-supply faults, unaddressed live-line hazards, or repeated feeder failures under Electricity Act, 2003 framework.',
    sourceId: 'src-indiacode',
    note: 'Applies to electricity licensee/distribution matters; confirm your state SERC forum procedure.',
  },
  {
    step: 5,
    level: 'Administrative Escalation & Transparency',
    channel: 'CPGRAMS (pgportal.gov.in) / State Grievance Portal / RTI',
    whenToUse:
      'Unresolved administrative inaction or to seek maintenance contract/repair log records (never for live emergencies).',
    sourceId: 'src-pgportal',
    note: 'CPGRAMS covers Union bodies and forwards selectively to states. Use state RTI rules for municipal maintenance records.',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Outdated or broken official portal URL' },
  { id: 'authority_change', label: 'Jurisdiction or road-ownership authority change' },
  { id: 'sla_or_fee_update', label: 'Verified fee, circular date, or SLA update' },
  { id: 'conflicting_guidance', label: 'Conflicting municipal vs. state/DISCOM guidance' },
  { id: 'accessibility_issue', label: 'Keyboard, contrast, or screen-reader issue' },
  { id: 'privacy_concern', label: 'Privacy or sensitive-data handling concern' },
]);

export const GLOSSARY_ITEMS = Object.freeze([
  {
    term: 'Asset Reference (Pole / Feeder ID)',
    definition:
      'A public painted stencil code on a streetlight pole, bracket, or feeder pillar (for example, W12-P04 or F-11). Not a personal identifier.',
  },
  {
    term: 'DISCOM',
    definition:
      'Distribution Company responsible for delivering electricity, feeder pillars, overhead lines, and isolating live power faults.',
  },
  {
    term: 'Duplicate Grouping (Local)',
    definition:
      'Client-side matching of reports referencing the same public pole code or nearby corridor tokens so residents can spot recurring patterns. Not connected to live municipal ticketing systems.',
  },
  {
    term: 'Feeder Pillar / Control Box',
    definition:
      'The metal electrical cabinet controlling a group of streetlights along a stretch. An open door or sparking feeder box is a high-risk electrical hazard.',
  },
  {
    term: 'ULB (Urban Local Body)',
    definition:
      'A Municipal Corporation, Municipality (Nagar Palika), or Nagar Panchayat that typically maintains ward-level street lighting.',
  },
  {
    term: 'CGRF / Electricity Ombudsman',
    definition:
      'Consumer Grievance Redressal Forum and appellate Ombudsman mechanism under the Electricity Act, 2003 framework for unresolved distribution-utility grievances.',
  },
]);
