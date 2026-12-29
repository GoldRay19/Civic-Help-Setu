/**
 * @file catalog.js
 * @description Official-source-backed catalog for the Public Toilet Maintenance
 * Contract and Service Quality Complaint Tracker (#7327).
 *
 * Every rule, authority detail, fee statement, and follow-up prompt links to
 * an official HTTPS .gov.in or .nic.in portal with jurisdiction, ruleVersion,
 * and lastVerifiedAt metadata. Missing, conflicting, outdated, or unavailable
 * details are surfaced transparently — never fabricated.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7327,
  slug: 'public-toilet-maintenance-contract-complaint-tracker',
  title: 'Public Toilet Maintenance Contract and Service Quality Complaint Tracker',
  referenceDate: '2026-12-28',
  freshnessThresholdDays: 180,
  disclaimer:
    'Independent informational and navigation aid only. Civic Help Setu is not affiliated with any municipal corporation or government body, does not show live toilet or contract status, does not file official complaints, and cannot guarantee resolution or outcomes.',
});

export const TIER_OPTIONS = Object.freeze([
  {
    id: 'operator',
    label: 'Facility / Maintenance Contractor',
    shortLabel: 'Facility / Operator',
    description:
      'On-site caretaker or contracted O&M concessionaire responsible for routine cleaning, consumables, and posted boards — accountable to the municipal contract owner.',
  },
  {
    id: 'city',
    label: 'City / Urban Local Body (ULB)',
    shortLabel: 'City / ULB',
    description:
      'Municipal Corporation, Municipality, or Zonal/Ward Sanitation Office that owns or supervises the public toilet maintenance contract and citizen grievance redressal.',
  },
  {
    id: 'state',
    label: 'State Urban Development / SBM-U',
    shortLabel: 'State',
    description:
      'State Urban Development Department or State Mission Director overseeing municipal sanitation compliance, accessibility circulars, and escalated grievances.',
  },
  {
    id: 'central',
    label: 'Central / National Oversight',
    shortLabel: 'Central',
    description:
      'Ministry of Housing and Urban Affairs (MoHUA), DEPwD (accessibility standards), CPGRAMS (national grievance escalation), and RTI Act 2005 for contract records.',
  },
]);

export const COMPLAINT_CATEGORIES = Object.freeze([
  {
    id: 'unusable_facility',
    label: 'Unusable or Closed Facility',
    plainExplanation:
      'Locked during advertised hours, flooded floors, broken doors/latches, collapsed fixtures, blocked drains, or unsafe electrical wiring preventing safe use.',
    urgencyNote:
      'For exposed electrical wires, structural collapse, or open sewage hazards, alert local emergency or municipal control rooms immediately rather than relying on web trackers.',
    evidenceKeys: ['facility_photo', 'locked_board_photo', 'landmark_ward'],
    defaultTier: 'city',
  },
  {
    id: 'water_sanitation_gap',
    label: 'Water or Sanitation Gap',
    plainExplanation:
      'No running water, non-working flush or taps, overflowing bins or septic/sewage lines, foul odour, missing soap, or skipped daily cleaning shifts.',
    urgencyNote:
      'Repeated water outages may involve a separate water utility board; verify whether water supply is handled by the ULB or a state water board.',
    evidenceKeys: ['facility_photo', 'cleaning_roster_photo', 'landmark_ward'],
    defaultTier: 'city',
  },
  {
    id: 'accessibility_failure',
    label: 'Accessibility Failure',
    plainExplanation:
      'Missing or overly steep ramp, locked/used-as-storage accessible cubicle, broken grab bars, narrow doorway, poor wheelchair turning space, or missing tactile/Braille signage.',
    urgencyNote:
      'Public buildings and amenities fall under accessibility mandates of the Rights of Persons with Disabilities Act, 2016 (refer to official DEPwD standards and India Code text).',
    evidenceKeys: ['accessibility_photo', 'entrance_photo', 'landmark_ward'],
    defaultTier: 'city',
  },
  {
    id: 'unclear_user_charge',
    label: 'Unclear or Excessive User Charges',
    plainExplanation:
      'Missing rate board, demanding fees above displayed municipal rates, refusal to issue a receipt, or charging categories notified as free under local rules.',
    urgencyNote:
      'Do NOT assume a uniform national fee amount. Approved charges vary by city, facility type, and active contract — verify the displayed ULB rate chart or request the contract fee schedule via RTI.',
    evidenceKeys: ['rate_chart_photo', 'receipt_note', 'operator_board_photo', 'landmark_ward'],
    defaultTier: 'city',
  },
  {
    id: 'safety_lighting_hygiene',
    label: 'Safety, Lighting, or Staffing Issue',
    plainExplanation:
      'Dark interiors or approaches, broken cubicle locks, absent attendant during operational hours, missing gender-segregated entry, or unsafe night-time surroundings.',
    urgencyNote:
      'If there is an immediate personal safety threat or harassment, contact local police/emergency helpline directly — this tracker is not an emergency dispatch system.',
    evidenceKeys: ['lighting_photo', 'operator_board_photo', 'landmark_ward'],
    defaultTier: 'city',
  },
  {
    id: 'contract_sla_breach',
    label: 'Maintenance Contract / SLA Breach',
    plainExplanation:
      'Recurring unresolved defects, absent operator name or contract validity board, falsified/blank cleaning roster logs, or suspected non-performance under a contracted O&M arrangement.',
    urgencyNote:
      'Contract KPIs, penalty clauses, and cleaning frequency are set in the specific ULB tender/agreement. If unavailable publicly, residents may file an RTI application under the RTI Act, 2005.',
    evidenceKeys: ['operator_board_photo', 'cleaning_roster_photo', 'prior_ref_note', 'landmark_ward'],
    defaultTier: 'city',
  },
]);

export const FACILITY_OWNERSHIP_OPTIONS = Object.freeze([
  {
    id: 'municipal_public',
    label: 'Municipal Public Toilet (PT)',
    description: 'Standard roadside, market, or park toilet owned and supervised by the local municipal body.',
  },
  {
    id: 'community_shared',
    label: 'Community Toilet (CT)',
    description: 'Shared residential or settlement toilet operated by the ULB, SHG, CBO, or local resident committee.',
  },
  {
    id: 'ppp_contracted',
    label: 'PPP / Third-Party Contracted Facility',
    description: 'Facility managed by a private contractor or agency under a concession or O&M maintenance contract.',
  },
  {
    id: 'transit_or_agency',
    label: 'Railway / Bus Depot / Highway / Other Agency',
    description: 'Facility inside a railway station, bus terminal, national highway plaza, or non-municipal campus.',
  },
]);

export const FOLLOW_UP_STATUSES = Object.freeze([
  {
    id: 'drafted',
    label: 'Drafted Locally',
    badge: '[LOCAL DRAFT]',
    description: 'Prepared in this browser only; NOT submitted to any authority.',
  },
  {
    id: 'submitted_official',
    label: 'Submitted on Official Portal',
    badge: '[USER RECORDED]',
    description: 'You noted that you submitted a complaint on an official agency portal.',
  },
  {
    id: 'reminder_sent',
    label: 'Reminder / Follow-Up Sent',
    badge: '[USER RECORDED]',
    description: 'You recorded sending a reminder after no visible action.',
  },
  {
    id: 'reopened',
    label: 'Reopened (Issue Persists)',
    badge: '[USER RECORDED]',
    description: 'You recorded reopening or re-filing because the defect remained unresolved.',
  },
  {
    id: 'escalated',
    label: 'Escalated to Higher Tier / RTI',
    badge: '[USER RECORDED]',
    description: 'You recorded escalating to a Zonal Officer, Commissioner, CPGRAMS, or RTI desk.',
  },
  {
    id: 'resolved_user_verified',
    label: 'Resolved (Observed by Resident)',
    badge: '[USER RECORDED]',
    description: 'Self-reported observation only — does not reflect official contractor closure audit.',
  },
  {
    id: 'closed_without_fix',
    label: 'Closed Without Fix',
    badge: '[USER RECORDED]',
    description: 'You noted the portal marked a ticket closed while the problem remained on site.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_mohua',
    title: 'Ministry of Housing and Urban Affairs (MoHUA)',
    authority: 'Government of India — MoHUA',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Urban)',
    ruleVersion: 'SBM-U 2.0 Framework',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'National policy ministry for urban sanitation infrastructure and municipal public/community toilets.',
  },
  {
    id: 'src_ddws_sbm',
    title: 'Swachh Bharat Mission (DDWS — Drinking Water & Sanitation)',
    authority: 'Ministry of Jal Shakti — DDWS',
    sourceUrl: 'https://swachhbharatmission.ddws.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Rural & Peri-Urban)',
    ruleVersion: 'SBM Phase-II Portal',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Relevant when a facility lies outside municipal limits in a peri-urban or rural panchayat.',
  },
  {
    id: 'src_depwd',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice and Empowerment',
    sourceUrl: 'https://divyangjan.depwd.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India',
    ruleVersion: 'Harmonised Accessibility Guidelines / RPwD Act 2016',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Reference authority for barrier-free public amenities, ramps, grab bars, and accessible restroom standards.',
  },
  {
    id: 'src_indiacode_rpwd',
    title: 'India Code — Central Acts Repository (RPwD Act 2016 & RTI Act 2005)',
    authority: 'Legislative Department, Government of India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India',
    ruleVersion: 'RPwD Act 2016 / RTI Act 2005',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Primary statutory repository for public accessibility obligations (RPwD Act 2016) and public contract disclosure rights (RTI Act 2005).',
  },
  {
    id: 'src_cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    authority: 'DARPG, Government of India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Central & Linked State Bodies)',
    ruleVersion: 'DARPG Portal Guidelines',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Escalation channel for central agencies (e.g., Railways/cantonments) and unresolved grievances linked to state portals.',
  },
  {
    id: 'src_rtionline',
    title: 'RTI Online Portal (Central Public Authorities)',
    authority: 'DoPT, Government of India',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Central Public Authorities (States have separate portals)',
    ruleVersion: 'RTI Act 2005 — Section 6',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Use to request copies of maintenance contract SLAs, cleaning rosters, or approved user-charge orders for central public authorities.',
  },
  {
    id: 'src_eprocure',
    title: 'Central Public Procurement Portal (eProcure)',
    authority: 'Government of India — Department of Expenditure / NIC',
    sourceUrl: 'https://eprocure.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Published Tenders)',
    ruleVersion: 'CPP Portal Public Disclosures',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Public tender repository where select sanitation O&M tender terms may be inspected; state/city tenders may sit on separate e-procurement portals.',
  },
  {
    id: 'src_railways',
    title: 'Ministry of Railways Official Portal',
    authority: 'Indian Railways, Government of India',
    sourceUrl: 'https://indianrailways.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Railway Stations & Premises)',
    ruleVersion: 'Railways Civic Amenities',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Station toilets fall under Indian Railways rather than the surrounding municipal corporation.',
  },
  {
    id: 'src_india_gov_states',
    title: 'National Portal of India — States & UTs Directory',
    authority: 'National Informatics Centre (NIC)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    geography: 'All States & Union Territories',
    ruleVersion: 'Official Directory',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Use to locate official state urban development departments and state-specific municipal grievance portals when a city is not listed below.',
  },
  {
    id: 'src_maha_urban',
    title: 'Urban Development Department — Government of Maharashtra',
    authority: 'Government of Maharashtra',
    sourceUrl: 'https://urban.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Maharashtra',
    ruleVersion: 'State Urban Oversight',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'State-level urban local body oversight for municipalities across Maharashtra.',
  },
  {
    id: 'src_mcd',
    title: 'Municipal Corporation of Delhi (MCD)',
    authority: 'MCD, Delhi',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Delhi (MCD Jurisdiction)',
    ruleVersion: 'MCD Citizen Grievance / 311',
    tier: 'city',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for MCD areas (distinct from NDMC and Delhi Cantonment Board). Central helpline: 155305.',
  },
  {
    id: 'src_ndmc',
    title: 'New Delhi Municipal Council (NDMC)',
    authority: 'NDMC, New Delhi',
    sourceUrl: 'https://www.ndmc.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'New Delhi (NDMC Area)',
    ruleVersion: 'NDMC Citizen Sewa / 311',
    tier: 'city',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for central New Delhi municipal limits. Helpline: 1533.',
  },
  {
    id: 'src_bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    authority: 'BMC / MCGM, Mumbai',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Mumbai, Maharashtra',
    ruleVersion: 'BMC Citizen Portal / 1916',
    tier: 'city',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official portal for Mumbai public sanitation and maintenance complaints. Central helpline: 1916.',
  },
  {
    id: 'src_bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    authority: 'BBMP, Bengaluru',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Bengaluru, Karnataka',
    ruleVersion: 'BBMP Sahaaya / 1533',
    tier: 'city',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official municipal portal for public toilet sanitation complaints in Bengaluru. Helpline: 1533.',
  },
  {
    id: 'src_pmc',
    title: 'Pune Municipal Corporation (PMC)',
    authority: 'PMC, Pune',
    sourceUrl: 'https://www.pmc.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Pune, Maharashtra',
    ruleVersion: 'PMC Care / 1800-103-0222',
    tier: 'city',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Official municipal portal for Pune civic sanitation and public convenience complaints.',
  },
  {
    id: 'src_ghmc_outdated',
    title: 'Greater Hyderabad Municipal Corporation (GHMC)',
    authority: 'GHMC, Hyderabad',
    sourceUrl: 'https://www.ghmc.gov.in/',
    lastVerifiedAt: '2026-04-10',
    geography: 'Hyderabad, Telangana',
    ruleVersion: 'Legacy Reference (Needs Re-verification)',
    tier: 'city',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    note: 'Last verified more than 180 days ago — automatically flagged [OUTDATED]. Confirm current grievance menu on the official portal.',
  },
  {
    id: 'src_gcc_conflict',
    title: 'Greater Chennai Corporation (GCC)',
    authority: 'GCC, Chennai',
    sourceUrl: 'https://www.chennaicorporation.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Chennai, Tamil Nadu',
    ruleVersion: 'Municipal Portal (Fee Display Variance)',
    tier: 'city',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    note: 'Illustrative conflict flag: zone-level notices for contracted O&M toilets vs. free public toilets vary. Verify the site-specific rate board and Helpline 1913.',
  },
  {
    id: 'src_demo_operator_board',
    title: 'Sample Maintenance Board Checklist Reference (Illustrative)',
    authority: 'Civic Help Setu — Illustrative Documentation Example',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Illustrative Example (Not a Live Facility)',
    ruleVersion: 'Demo-Only Guidance',
    tier: 'operator',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    note: 'Individual contractor IDs, cleaning shift logs, and live fee receipts are NOT integrated here and remain [UNAVAILABLE] unless posted by the ULB.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_central',
    name: 'All India — General Urban Guidance',
    state: 'National Baseline',
    ulbName: 'Your City Municipal Corporation / Municipality',
    portalLabel: 'MoHUA Official Portal',
    portalUrl: 'https://mohua.gov.in/',
    helplineNote: 'Check your local municipal helpline or Swachhata-MoHUA / CPGRAMS portal.',
    feeDisclosureNote:
      'No uniform national user charge is assumed. Rates (or free access) are governed by city-specific ULB orders and active O&M contracts.',
    contractDisclosureStatus: 'incomplete',
    slaNote:
      'Actual response deadlines are set by your city Citizen Charter and maintenance contract — not assumed here.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'SBM-U 2.0 National Baseline',
    sourceIds: ['src_mohua', 'src_depwd', 'src_indiacode_rpwd', 'src_cpgrams', 'src_rtionline'],
    boundaryWarning:
      'Select your city below when listed, or use the official State/UT directory to confirm the exact civic agency.',
  },
  {
    id: 'delhi_mcd',
    name: 'Delhi — Municipal Corporation of Delhi (MCD)',
    state: 'NCT of Delhi',
    ulbName: 'Municipal Corporation of Delhi (MCD)',
    portalLabel: 'MCD Official Portal',
    portalUrl: 'https://mcdonline.nic.in/',
    helplineNote: 'MCD Call Centre / Helpline: 155305 (verify current hours on mcdonline.nic.in).',
    feeDisclosureNote:
      'MCD facility user charges vary by contract and toilet category. Check the physical displayed rate chart; do not assume a fixed fee.',
    contractDisclosureStatus: 'unavailable',
    slaNote:
      'Check ticket timelines directly inside MCD 311 / official portal; this guide does not mirror live SLAs.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'MCD 311 Channel',
    sourceIds: ['src_mcd', 'src_cpgrams', 'src_depwd'],
    boundaryWarning:
      'Central New Delhi (NDMC) and Delhi Cantonment Board areas are separate jurisdictions — confirm boundary before filing.',
  },
  {
    id: 'delhi_ndmc',
    name: 'New Delhi — NDMC Area',
    state: 'NCT of Delhi',
    ulbName: 'New Delhi Municipal Council (NDMC)',
    portalLabel: 'NDMC Official Portal',
    portalUrl: 'https://www.ndmc.gov.in/',
    helplineNote: 'NDMC Helpline: 1533 (verify current channel on ndmc.gov.in).',
    feeDisclosureNote:
      'Verify whether the specific NDMC convenience is notified as free or chargeable on the on-site municipal display board.',
    contractDisclosureStatus: 'unavailable',
    slaNote:
      'Follow official NDMC Samadhan / 311 timelines; live contract SLA compliance is not available in this tool.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'NDMC Citizen Sewa',
    sourceIds: ['src_ndmc', 'src_cpgrams', 'src_depwd'],
    boundaryWarning:
      'Applies only inside NDMC limits; surrounding Delhi wards belong to MCD or Delhi Cantonment Board.',
  },
  {
    id: 'mumbai_bmc',
    name: 'Mumbai — BMC / MCGM',
    state: 'Maharashtra',
    ulbName: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    portalLabel: 'BMC Citizen Portal',
    portalUrl: 'https://portal.mcgm.gov.in/',
    helplineNote: 'BMC Central Helpline: 1916 (verify updates on portal.mcgm.gov.in).',
    feeDisclosureNote:
      'Community and public toilet charges depend on BMC policy and operator agreements (SBM / contracted blocks). Always check the posted rate board.',
    contractDisclosureStatus: 'unavailable',
    slaNote:
      'Refer to BMC Citizen Charter / ward Solid Waste Management officer for official repair and cleaning deadlines.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'BMC 1916 / SWM Channel',
    sourceIds: ['src_bmc', 'src_maha_urban', 'src_depwd'],
    boundaryWarning:
      'Railway station toilets in Mumbai fall under Indian Railways (Central/Western), not BMC.',
  },
  {
    id: 'bengaluru_bbmp',
    name: 'Bengaluru — BBMP',
    state: 'Karnataka',
    ulbName: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    portalLabel: 'BBMP Official Portal',
    portalUrl: 'https://bbmp.gov.in/',
    helplineNote: 'BBMP Sahaaya Helpline: 1533 (verify updates on bbmp.gov.in).',
    feeDisclosureNote:
      'User charges vary across BBMP-run and PPP/contracted e-toilets or public blocks. Check site signage and request receipt if charged.',
    contractDisclosureStatus: 'unavailable',
    slaNote:
      'Verify official SLA status on BBMP Sahaaya; no live ticket feed is integrated here.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'BBMP Sahaaya Channel',
    sourceIds: ['src_bbmp', 'src_depwd', 'src_indiacode_rpwd'],
    boundaryWarning:
      'Metro stations, BMTC depots, and areas outside BBMP ward limits are handled by separate agencies.',
  },
  {
    id: 'pune_pmc',
    name: 'Pune — PMC',
    state: 'Maharashtra',
    ulbName: 'Pune Municipal Corporation (PMC)',
    portalLabel: 'PMC Official Portal',
    portalUrl: 'https://www.pmc.gov.in/',
    helplineNote: 'PMC Toll-Free Helpline: 1800-103-0222 (verify on pmc.gov.in).',
    feeDisclosureNote:
      'Approved fees or free-access rules depend on PMC contract terms for each facility block.',
    contractDisclosureStatus: 'unavailable',
    slaNote:
      'Check PMC Care / Ward Sanitary Inspector timelines directly on the official portal.',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'PMC Care Channel',
    sourceIds: ['src_pmc', 'src_maha_urban', 'src_depwd'],
    boundaryWarning:
      'Pimpri-Chinchwad (PCMC) and Cantonment areas have separate municipal authorities.',
  },
  {
    id: 'hyderabad_ghmc',
    name: 'Hyderabad — GHMC',
    state: 'Telangana',
    ulbName: 'Greater Hyderabad Municipal Corporation (GHMC)',
    portalLabel: 'GHMC Official Portal',
    portalUrl: 'https://www.ghmc.gov.in/',
    helplineNote: 'Verify current GHMC grievance helpline and app details on ghmc.gov.in before filing.',
    feeDisclosureNote:
      'Contracted fee schedules are not verified inside this tool (>180 days since last check). Confirm displayed board on site.',
    contractDisclosureStatus: 'outdated',
    slaNote:
      'Local SLA guidance is flagged [OUTDATED] pending re-verification against current GHMC circulars.',
    freshnessState: 'outdated',
    lastVerifiedAt: '2026-04-10',
    ruleVersion: 'Legacy Record — Re-verification Due',
    sourceIds: ['src_ghmc_outdated', 'src_cpgrams'],
    boundaryWarning:
      'Because this profile was last verified over 180 days ago, treat all routing hints as preliminary and confirm on ghmc.gov.in.',
  },
  {
    id: 'chennai_gcc',
    name: 'Chennai — Greater Chennai Corporation (GCC)',
    state: 'Tamil Nadu',
    ulbName: 'Greater Chennai Corporation (GCC)',
    portalLabel: 'GCC Official Portal',
    portalUrl: 'https://www.chennaicorporation.gov.in/',
    helplineNote: 'GCC Helpline: 1913 (verify current grievance route on chennaicorporation.gov.in).',
    feeDisclosureNote:
      '[CONFLICT] Local disclosures differ between free municipal blocks and contracted O&M blocks with posted fee schedules. Confirm the site-specific notice and ask for a receipt.',
    contractDisclosureStatus: 'conflicting',
    slaNote:
      'Conflicting local references prevent stating a single city-wide deadline or charge rule here.',
    freshnessState: 'conflicting',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'GCC Portal — Variance Flagged',
    sourceIds: ['src_gcc_conflict', 'src_cpgrams', 'src_depwd'],
    boundaryWarning:
      'Suburban municipalities outside GCC zones and transit stations (CMRL/Railways) follow separate grievance portals.',
  },
  {
    id: 'other_city',
    name: 'Other City / Municipality / Cantonment',
    state: 'State / UT Not Listed',
    ulbName: 'Relevant Urban Local Body (verify locally)',
    portalLabel: 'National Portal — States & UTs Directory',
    portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    helplineNote: 'City-specific helpline is [INCOMPLETE] in this local catalog; confirm via your ULB website.',
    feeDisclosureNote:
      'User-charge rules for unlisted cities are [INCOMPLETE]. Do not assume fees from another city apply.',
    contractDisclosureStatus: 'incomplete',
    slaNote:
      'No city-specific SLA is stored for unlisted municipalities. Check your local Citizen Charter or escalate via CPGRAMS/state portal.',
    freshnessState: 'incomplete',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'Fallback Discovery Profile',
    sourceIds: ['src_india_gov_states', 'src_mohua', 'src_ddws_sbm', 'src_cpgrams'],
    boundaryWarning:
      'If the facility lies in a rural panchayat rather than a municipality, verify with DDWS / SBM-Grameen or the district administration.',
  },
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'landmark_ward',
    label: 'Approximate location, ward/zone name, and nearby public landmark (no home address)',
    reason: 'Helps the municipal sanitation team route the inspector to the right facility block.',
    categories: [
      'unusable_facility',
      'water_sanitation_gap',
      'accessibility_failure',
      'unclear_user_charge',
      'safety_lighting_hygiene',
      'contract_sla_breach',
    ],
    requiredForRouting: true,
  },
  {
    id: 'facility_photo',
    label: 'Clear photo of the defect/condition (date/time noted — crop out faces and bystanders)',
    reason: 'Documents unusable fixtures, water outage, overflow, or lockouts without capturing personal data.',
    categories: ['unusable_facility', 'water_sanitation_gap'],
    requiredForRouting: false,
  },
  {
    id: 'locked_board_photo',
    label: 'Photo of closed entrance / posted operating hours sign',
    reason: 'Establishes whether the block was shut during its advertised opening window.',
    categories: ['unusable_facility'],
    requiredForRouting: false,
  },
  {
    id: 'cleaning_roster_photo',
    label: 'Photo of the wall cleaning roster / inspection chart (or empty wall where none exists)',
    reason: 'Shows missed cleaning intervals or absence of mandatory maintenance disclosures.',
    categories: ['water_sanitation_gap', 'contract_sla_breach'],
    requiredForRouting: false,
  },
  {
    id: 'accessibility_photo',
    label: 'Photo showing blocked accessible stall, broken grab bar, or missing ramp slope/clearance',
    reason: 'Supports accessibility compliance complaints under RPwD Act 2016 standards.',
    categories: ['accessibility_failure'],
    requiredForRouting: false,
  },
  {
    id: 'entrance_photo',
    label: 'Entrance width / step photo showing approach barrier for wheelchair or cane users',
    reason: 'Demonstrates step-free access gaps before inspection.',
    categories: ['accessibility_failure'],
    requiredForRouting: false,
  },
  {
    id: 'rate_chart_photo',
    label: 'Photo of displayed user-charge rate chart (or missing board notice)',
    reason: 'Shows whether fees are disclosed transparently and matches or contradicts charged amounts.',
    categories: ['unclear_user_charge'],
    requiredForRouting: false,
  },
  {
    id: 'receipt_note',
    label: 'Note on whether a printed/written receipt was offered (blur personal details before sharing)',
    reason: 'Useful when reporting overcharging or refusal to issue receipts at contracted sites.',
    categories: ['unclear_user_charge'],
    requiredForRouting: false,
  },
  {
    id: 'operator_board_photo',
    label: 'Photo of maintenance contractor / agency board (name, helpline, contract ID if displayed)',
    reason: 'Identifies contract accountability; note if the board is faded, missing, or blank.',
    categories: ['unclear_user_charge', 'safety_lighting_hygiene', 'contract_sla_breach'],
    requiredForRouting: false,
  },
  {
    id: 'lighting_photo',
    label: 'Safe-distance photo showing broken lighting or unsafe approach (avoid personal safety risk)',
    reason: 'Documents visibility/lighting hazards without entering unsafe spaces.',
    categories: ['safety_lighting_hygiene'],
    requiredForRouting: false,
  },
  {
    id: 'prior_ref_note',
    label: 'Summary of earlier complaint dates & outcomes (keep ticket IDs offline — do not paste IDs here)',
    reason: 'Establishes a pattern of repeated neglect or SLA breach for escalation or RTI queries.',
    categories: ['contract_sla_breach'],
    requiredForRouting: false,
  },
]);

export const CONTRACT_DISCLOSURE_FIELDS = Object.freeze([
  {
    id: 'operator_name',
    label: 'Contracted Operator / Agency Name',
    whatToCheck: 'Is the ULB department, SHG, CBO, or private contractor name clearly displayed at the entrance?',
    ifMissing: 'Mark as Missing Disclosure and request owner details through the ward sanitation office or RTI.',
  },
  {
    id: 'contract_validity',
    label: 'Contract / Concession Validity Window',
    whatToCheck: 'Is a start/end date or active maintenance tender period posted on site?',
    ifMissing: 'Do not guess whether a contract is active or expired — flag as [UNAVAILABLE] and confirm via municipal records.',
  },
  {
    id: 'cleaning_roster',
    label: 'Cleaning Frequency & Shift Log',
    whatToCheck: 'Is there a daily/hourly cleaning chart showing shift timings and supervisor checks?',
    ifMissing: 'Missing or blank rosters support a service-quality or contract SLA compliance complaint.',
  },
  {
    id: 'fee_schedule',
    label: 'Approved User-Charge Rate Chart',
    whatToCheck: 'Are free vs. paid services clearly listed with receipt requirement and municipal seal/order reference?',
    ifMissing: 'Never pay an undisclosed rate without verifying municipal notification; document the missing board.',
  },
  {
    id: 'supervisor_helpline',
    label: 'Supervisor & Municipal Grievance Contact',
    whatToCheck: 'Is a working civic helpline or ward inspector contact posted (not just the caretaker)?',
    ifMissing: 'Use the official city portal listed in the Routing tab rather than informal numbers.',
  },
  {
    id: 'accessibility_features',
    label: 'Accessible Cubicle & Maintenance Status',
    whatToCheck: 'Is the step-free cubicle unlocked, signed, free of stored supplies, and equipped with intact grab bars?',
    ifMissing: 'Report as an accessibility failure referencing official DEPwD / RPwD Act 2016 standards.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    tier: 'operator',
    title: 'On-Site Board Check & Caretaker Notice',
    whenToUse: 'First check the posted operator board, rate chart, and cleaning roster before escalating.',
    action:
      'Note missing disclosures or ask for the municipal rate order / receipt. Do not engage in unsafe arguments or pay unverified fees.',
    officialUrl: 'https://mohua.gov.in/',
    sourceLabel: 'MoHUA Official Portal',
  },
  {
    step: 2,
    tier: 'city',
    title: 'Municipal Corporation Grievance Portal / Ward Sanitation Officer',
    whenToUse: 'Facility is unusable, lacks water/sanitation, violates accessibility, or overcharges without resolution.',
    action:
      'Submit a complaint on the official ULB portal (MCD/NDMC/BMC/BBMP/PMC/GHMC/GCC or your local municipality) with location landmark and redacted photo evidence.',
    officialUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    sourceLabel: 'State/UT & Municipal Directory',
  },
  {
    step: 3,
    tier: 'city',
    title: 'Reopen or Escalate to Zonal Health / Municipal Commissioner',
    whenToUse: 'A complaint is closed without an actual fix on site, or repeated defects persist across follow-up dates.',
    action:
      'Reference your prior submission date (kept privately offline), attach fresh evidence showing the defect persists, and request physical inspection.',
    officialUrl: 'https://mohua.gov.in/',
    sourceLabel: 'MoHUA Urban Governance',
  },
  {
    step: 4,
    tier: 'central',
    title: 'CPGRAMS (Central/Linked Agencies) & RTI Act 2005 Disclosure',
    whenToUse: 'Agency mismatch (Railways/central campus), unresolved chronic breach, or hidden maintenance contract terms.',
    action:
      'Use CPGRAMS for central/linked agencies or file an RTI application requesting the active O&M contract scope, cleaning frequency SLA, penalty clauses, and approved user-charge order.',
    officialUrl: 'https://pgportal.gov.in/',
    sourceLabel: 'CPGRAMS Portal',
  },
  {
    step: 5,
    tier: 'central',
    title: 'RTI Online (Central Public Authorities) / Accessibility Standards',
    whenToUse: 'When seeking formal contract records from central agencies or citing statutory accessibility obligations.',
    action:
      'Inspect central public authority RTI procedures at rtionline.gov.in (states run separate RTI portals) and reference RPwD Act 2016 standards via DEPwD / India Code.',
    officialUrl: 'https://rtionline.gov.in/',
    sourceLabel: 'RTI Online Portal',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Outdated or broken official portal URL' },
  { id: 'authority_change', label: 'Change in responsible municipal body or helpline' },
  { id: 'rule_version', label: 'Updated sanitation / fee / accessibility circular' },
  { id: 'conflicting_guidance', label: 'Conflicting city vs. contractor disclosure found' },
  { id: 'accessibility_issue', label: 'Accessibility bug inside this guide' },
  { id: 'privacy_concern', label: 'Privacy or data-minimization concern' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'ULB (Urban Local Body)',
    definition:
      'A city-level municipal government such as a Municipal Corporation, Municipal Council, or Nagar Panchayat responsible for urban sanitation services.',
  },
  {
    term: 'Public Toilet (PT) vs. Community Toilet (CT)',
    definition:
      'PTs serve commuters and floating populations in markets, roads, and parks. CTs are shared blocks serving residential settlements without individual household toilets.',
  },
  {
    term: 'O&M Contract / Concessionaire',
    definition:
      'An Operation & Maintenance (O&M) or Public-Private Partnership (PPP) agreement where an external agency cleans, staffs, and repairs a toilet block under ULB supervision.',
  },
  {
    term: 'SLA (Service Level Agreement)',
    definition:
      'Contracted maintenance standards such as cleaning frequency, water/soap availability, repair turnaround windows, and penalty rules for non-performance.',
  },
  {
    term: 'User Charge / Rate Chart',
    definition:
      'An officially approved fee schedule posted publicly at a facility. Rates and free-use categories are set locally — never assume unposted fees are valid.',
  },
  {
    term: 'Citizen Charter',
    definition:
      'A municipal publication listing expected service standards, complaint channels, and non-guaranteed administrative resolution targets for civic issues.',
  },
  {
    term: 'RPwD Act, 2016',
    definition:
      'The Rights of Persons with Disabilities Act, 2016, requiring accessible public facilities including step-free access, ramps, grab bars, and clear signage.',
  },
  {
    term: 'CPGRAMS',
    definition:
      'Centralised Public Grievance Redress and Monitoring System (pgportal.gov.in) operated by DARPG for central ministries/agencies and linked state escalations.',
  },
  {
    term: 'RTI Act, 2005',
    definition:
      'The Right to Information Act, 2005, allowing citizens to request copies of public maintenance contracts, approved user-charge orders, and inspection records.',
  },
  {
    term: 'Non-Live Local Tracker',
    definition:
      'A browser-only log of your personal complaint follow-up dates. It does NOT connect to municipal servers, verify contractor repairs, or show live ticket status.',
  },
]);
