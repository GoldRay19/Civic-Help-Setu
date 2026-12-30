/**
 * @file catalog.js
 * @description Authoritative government-source-backed catalog for the
 * Community Toilet Maintenance Inspection and Complaint Guide (#7895).
 *
 * All links use verified HTTPS .gov.in / .nic.in portals already catalogued in
 * the repository, paired with explicit jurisdiction labels, rule versions, and
 * last-verified dates. Missing, outdated, conflicting, or jurisdiction-specific
 * details are flagged transparently — never fabricated.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7895,
  slug: 'community-toilet-maintenance-inspection-complaint-guide',
  title: 'Community Toilet Maintenance Inspection & Complaint Guide',
  referenceDate: '2026-12-30',
  freshnessThresholdDays: 180,
  disclaimer:
    'Independent civic preparation guide only. Civic Help Setu is not affiliated with any municipal corporation or government body, does not provide live facility or ticket status, does not submit complaints on your behalf, and cannot guarantee inspection timelines or resolution outcomes.',
});

export const FACILITY_TYPES = Object.freeze([
  {
    id: 'community_toilet',
    label: 'Community Toilet (CT)',
    shortLabel: 'Community Toilet',
    description:
      'Shared toilet block serving residential lanes or settlements without individual household toilets, run by a ULB, SHG, CBO, or contracted operator.',
    channelSummary:
      'Primary owner is the local Urban Local Body (ULB). Routine cleaning may be handled by a resident group, SHG, or contracted agency.',
  },
  {
    id: 'public_toilet',
    label: 'Municipal Public Toilet (PT)',
    shortLabel: 'Public Toilet',
    description:
      'Roadside, market, park, or civic-plaza public toilet operated for commuters and visitors under municipal supervision.',
    channelSummary:
      'Check the posted municipal zone/ward sanitation office or city grievance portal.',
  },
  {
    id: 'contracted_ppp',
    label: 'PPP / Contractor-Operated Block',
    shortLabel: 'Contracted Block',
    description:
      'Public or community block maintained under an Operation & Maintenance (O&M) or PPP agreement with a private agency or NGO.',
    channelSummary:
      'Contracted operators handle daily upkeep, but contract supervision and penalties stay with the owning municipal body.',
  },
  {
    id: 'transit_or_other',
    label: 'Railway / Bus Depot / Highway / Non-Municipal',
    shortLabel: 'Transit / Other Agency',
    description:
      'Toilet inside a railway station, metro, bus terminal, national highway plaza, cantonment, or central campus outside regular municipal ward control.',
    channelSummary:
      'Do not file with the surrounding municipal corporation unless ownership is confirmed. Route to the managing agency or CPGRAMS.',
  },
]);

export const BOARD_STATUS_OPTIONS = Object.freeze([
  {
    id: 'posted',
    label: 'Posted & readable',
    guidance:
      'Record only the agency name, role title, and posted municipal helpline (do not enter private caretaker phone numbers or personal names).',
  },
  {
    id: 'faded_or_partial',
    label: 'Faded, torn, or missing details',
    guidance:
      'Note which fields are unreadable (contractor name, cleaning roster, rate chart, or supervisor helpline) as a disclosure gap.',
  },
  {
    id: 'missing_or_blank',
    label: 'No maintenance board or blank roster',
    guidance:
      'Flag the missing accountability board in your complaint note — municipal supervision remains responsible.',
  },
  {
    id: 'unsure',
    label: 'Could not inspect safely / unsure',
    guidance:
      'Never enter an unsafe space to read signage. Leave board details marked unavailable and use the official municipal portal directly.',
  },
]);

export const ISSUE_CATEGORIES = Object.freeze([
  {
    id: 'water_sanitation',
    label: 'Water Supply & Hygiene Consumables',
    plainDescription:
      'No running water, dry overhead tanks, broken taps or flush valves, foul odour, missing soap, or uncleaned cubicles.',
    urgency: 'standard',
    urgencyNote:
      'If water disruption affects multiple blocks, note whether the ULB or a separate water utility board supplies the line.',
    inspectionPrompts: [
      {
        id: 'ws_running_water',
        text: 'Running water available at taps and inside cubicles',
      },
      {
        id: 'ws_flush_working',
        text: 'Flush cisterns or pour-flush buckets usable without leaks',
      },
      {
        id: 'ws_soap_handwash',
        text: 'Handwashing sink drains freely with soap or wash station',
      },
    ],
  },
  {
    id: 'cleanliness_waste',
    label: 'Cleaning Frequency & Waste Disposal',
    plainDescription:
      'Skipped cleaning shifts, dirty floors/walls, overflowing dustbins, unemptied sanitary-waste bins, or blank wall cleaning charts.',
    urgency: 'standard',
    urgencyNote:
      'Compare observed conditions with the wall cleaning chart if posted; do not assume a national cleaning interval where the contract is unavailable.',
    inspectionPrompts: [
      {
        id: 'cw_floors_clean',
        text: 'Floors and Indian/western seats free of heavy waste or stagnation',
      },
      {
        id: 'cw_bins_covered',
        text: 'Covered waste bins and sanitary-waste disposal available and not overflowing',
      },
      {
        id: 'cw_roster_updated',
        text: 'Wall cleaning roster posted with recent shift entries',
      },
    ],
  },
  {
    id: 'drainage_sewage',
    label: 'Drainage Blockage & Sewage Overflow',
    plainDescription:
      'Clogged drains, overflowing septic tanks/chambers, stagnant dirty water at entrances, or leakage onto public lanes.',
    urgency: 'high',
    urgencyNote:
      'Raw sewage overflow onto lanes or drinking-water pipes is a public-health hazard — report urgently to the official municipal helpline in addition to preparing a written complaint.',
    inspectionPrompts: [
      {
        id: 'ds_drains_clear',
        text: 'Floor drains and outer gully traps draining without backflow',
      },
      {
        id: 'ds_septic_sealed',
        text: 'Septic tank / inspection chamber covers intact and not overflowing',
      },
    ],
  },
  {
    id: 'structural_safety',
    label: 'Doors, Fixtures & Structural Safety',
    plainDescription:
      'Broken doors or latches, cracked seats/basins, slippery damaged flooring, roof leaks, or exposed electrical wiring.',
    urgency: 'high',
    urgencyNote:
      'For exposed live wires, loose ceilings, or collapse risks, stay clear and contact local emergency or municipal control-room lines immediately rather than relying on web forms.',
    inspectionPrompts: [
      {
        id: 'ss_doors_latches',
        text: 'Cubicle doors close and lock properly from the inside',
      },
      {
        id: 'ss_electrical_safe',
        text: 'No exposed wiring, damaged switches, or hanging fixtures near wet areas',
      },
      {
        id: 'ss_floors_intact',
        text: 'Steps and interior tiles undamaged with non-slip footing',
      },
    ],
  },
  {
    id: 'accessibility',
    label: 'Accessibility & Barrier-Free Access',
    plainDescription:
      'Missing or overly steep ramp, locked or storage-filled accessible stall, broken grab bars, narrow doorway, or absent tactile/Braille signage.',
    urgency: 'standard',
    urgencyNote:
      'Public facilities are covered by accessibility standards under the Rights of Persons with Disabilities Act, 2016 (see official DEPwD and India Code links).',
    inspectionPrompts: [
      {
        id: 'ac_ramp_clear',
        text: 'Step-free entrance or ramp unobstructed and usable',
      },
      {
        id: 'ac_stall_unlocked',
        text: 'Accessible cubicle unlocked, signed, and not used to store supplies',
      },
      {
        id: 'ac_grab_bars',
        text: 'Intact grab bars and usable turning clearance inside the stall',
      },
    ],
  },
  {
    id: 'lighting_security',
    label: 'Lighting, Ventilation & Privacy',
    plainDescription:
      'Dark interiors or approach path, broken exhaust/vents, gaps compromising privacy, or unsafe night-time surroundings.',
    urgency: 'high',
    urgencyNote:
      'If there is an immediate personal safety risk or harassment, contact local police or emergency services directly — this guide is not an emergency dispatch tool.',
    inspectionPrompts: [
      {
        id: 'ls_lights_working',
        text: 'Entrance path and interior lights working safely',
      },
      {
        id: 'ls_ventilation_ok',
        text: 'Vents/exhaust fans open and functioning for airflow',
      },
      {
        id: 'ls_gender_signage',
        text: 'Clear gender-segregated entry signage and intact privacy screens',
      },
    ],
  },
  {
    id: 'fee_receipt_board',
    label: 'Rate Chart, Overcharging & Receipts',
    plainDescription:
      'Missing official user-charge chart, charging above posted municipal rates, demanding payment for notified free services, or refusing receipts.',
    urgency: 'standard',
    urgencyNote:
      'No uniform national fee is assumed here. Approved user charges vary by city and contract — check the displayed municipal order or request it via RTI.',
    inspectionPrompts: [
      {
        id: 'fr_rate_chart',
        text: 'Municipal user-charge rate chart (or Free notice) visibly posted',
      },
      {
        id: 'fr_receipt_available',
        text: 'Receipt provided whenever a fee is collected',
      },
    ],
  },
  {
    id: 'operator_staffing',
    label: 'Locked During Hours / Missing Board',
    plainDescription:
      'Block closed during posted opening hours, absent caretaker where staffed service is advertised, or missing contractor/supervisory contact board.',
    urgency: 'standard',
    urgencyNote:
      'Opening hours and staffing clauses belong to the local O&M agreement — flag missing disclosures as unavailable rather than guessing contract status.',
    inspectionPrompts: [
      {
        id: 'os_open_hours',
        text: 'Facility open as per posted operating hours sign',
      },
      {
        id: 'os_board_displayed',
        text: 'Maintenance agency name and official municipal helpline displayed',
      },
    ],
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
    declaredStatus: 'verified',
    note: 'National urban sanitation policy portal covering municipal public and community toilets.',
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
    declaredStatus: 'verified',
    note: 'Relevant when a community toilet sits outside municipal limits in a panchayat or peri-urban settlement.',
  },
  {
    id: 'src_depwd',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    authority: 'Ministry of Social Justice and Empowerment',
    sourceUrl: 'https://divyangjan.depwd.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India',
    ruleVersion: 'RPwD Act 2016 / Accessibility Guidelines',
    tier: 'central',
    declaredStatus: 'verified',
    note: 'Authoritative reference for barrier-free public amenities, ramps, grab bars, and signage.',
  },
  {
    id: 'src_indiacode',
    title: 'India Code — Central Acts Repository',
    authority: 'Legislative Department, Government of India',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India',
    ruleVersion: 'RPwD Act 2016 & RTI Act 2005',
    tier: 'central',
    declaredStatus: 'verified',
    note: 'Official statutory text for accessibility obligations (RPwD Act 2016) and public-record requests (RTI Act 2005).',
  },
  {
    id: 'src_cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress System',
    authority: 'DARPG, Government of India',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Central & Linked State Bodies)',
    ruleVersion: 'DARPG Grievance Guidelines',
    tier: 'central',
    declaredStatus: 'verified',
    note: 'Escalation route for central public agencies (e.g., Railways/cantonments) and linked unresolved complaints.',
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
    declaredStatus: 'verified',
    note: 'Request O&M maintenance contracts, cleaning rosters, or fee orders from central authorities. State ULBs use state RTI procedures.',
  },
  {
    id: 'src_eprocure',
    title: 'Central Public Procurement Portal (eProcure)',
    authority: 'Department of Expenditure / NIC',
    sourceUrl: 'https://eprocure.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'All India (Published Tenders)',
    ruleVersion: 'CPP Portal Disclosures',
    tier: 'central',
    declaredStatus: 'verified',
    note: 'Public tender repository where selected sanitation O&M terms may appear; many ULBs use separate state portals.',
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
    declaredStatus: 'verified',
    note: 'Station toilets belong to Indian Railways rather than the surrounding municipal corporation.',
  },
  {
    id: 'src_india_gov_states',
    title: 'National Portal of India — States & UTs Directory',
    authority: 'National Informatics Centre (NIC)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    geography: 'All States & Union Territories',
    ruleVersion: 'Official Government Directory',
    tier: 'state',
    declaredStatus: 'verified',
    note: 'Find the official state urban development department or municipal website when your city is not listed individually.',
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
    declaredStatus: 'verified',
    note: 'State-level urban local body oversight portal for cities across Maharashtra.',
  },
  {
    id: 'src_mcd',
    title: 'Municipal Corporation of Delhi (MCD)',
    authority: 'MCD, NCT of Delhi',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Delhi (MCD Limits)',
    ruleVersion: 'MCD 311 Citizen Channel',
    tier: 'city',
    declaredStatus: 'verified',
    note: 'Separate from NDMC and Delhi Cantonment Board. Listed central helpline: 155305 (confirm current hours on portal).',
  },
  {
    id: 'src_ndmc',
    title: 'New Delhi Municipal Council (NDMC)',
    authority: 'NDMC, New Delhi',
    sourceUrl: 'https://www.ndmc.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'New Delhi (NDMC Limits)',
    ruleVersion: 'NDMC Citizen Sewa',
    tier: 'city',
    declaredStatus: 'verified',
    note: 'Central New Delhi municipal limits only. Listed helpline: 1533 (confirm updates on portal).',
  },
  {
    id: 'src_bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    authority: 'BMC / MCGM, Mumbai',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Mumbai, Maharashtra',
    ruleVersion: 'BMC 1916 / SWM Channel',
    tier: 'city',
    declaredStatus: 'verified',
    note: 'Official portal for Mumbai public and community toilet maintenance grievances. Helpline: 1916.',
  },
  {
    id: 'src_bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    authority: 'BBMP, Bengaluru',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Bengaluru, Karnataka',
    ruleVersion: 'BBMP Sahaaya Channel',
    tier: 'city',
    declaredStatus: 'verified',
    note: 'Official portal for Bengaluru public toilet sanitation issues. Helpline: 1533.',
  },
  {
    id: 'src_pmc',
    title: 'Pune Municipal Corporation (PMC)',
    authority: 'PMC, Pune',
    sourceUrl: 'https://www.pmc.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Pune, Maharashtra',
    ruleVersion: 'PMC Care Channel',
    tier: 'city',
    declaredStatus: 'verified',
    note: 'Official portal for Pune civic sanitation complaints. Toll-free helpline: 1800-103-0222.',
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
    declaredStatus: 'verified',
    note: 'Last verified more than 180 days ago — automatically flagged OUTDATED. Confirm current grievance channel directly on ghmc.gov.in.',
  },
  {
    id: 'src_gcc_conflict',
    title: 'Greater Chennai Corporation (GCC)',
    authority: 'GCC, Chennai',
    sourceUrl: 'https://www.chennaicorporation.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Chennai, Tamil Nadu',
    ruleVersion: 'GCC Portal (Notice Variance Flagged)',
    tier: 'city',
    declaredStatus: 'conflicting',
    note: 'Conflicting local disclosures between free municipal blocks and contracted fee-charging blocks. Verify on-site board and Helpline 1913.',
  },
  {
    id: 'src_local_contractor',
    title: 'On-Site Contractor & Cleaning Roster Records',
    authority: 'Not Integrated in Civic Help Setu',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-28',
    geography: 'Site-Specific (No Live Feed)',
    ruleVersion: 'Manual Field Verification Required',
    tier: 'city',
    declaredStatus: 'unavailable',
    note: 'Individual contractor identities, shift logs, tender IDs, and live ticket statuses are UNAVAILABLE here — read the physical board or request via RTI.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_central',
    name: 'All India — General Urban Guidance',
    state: 'National Baseline',
    ulbName: 'Your Municipal Corporation / Municipality',
    officeRole: 'Ward Sanitary Inspector / Zonal Sanitation Office',
    portalLabel: 'MoHUA Official Portal',
    portalUrl: 'https://mohua.gov.in/',
    helpline: null,
    helplineNote:
      'City helpline is jurisdiction-specific — verify on your local municipal website rather than assuming a uniform number.',
    feeRuleNote:
      'No uniform national user charge is assumed. Check the site-specific municipal rate board or order.',
    slaNote:
      'Response deadlines are governed by your city Citizen Charter and active maintenance contract — not guaranteed here.',
    declaredStatus: 'incomplete',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'SBM-U 2.0 Baseline',
    boundaryWarning:
      'Choose your city below if listed, or use the official States & UTs directory to locate the exact municipal body.',
    sourceIds: ['src_mohua', 'src_india_gov_states', 'src_cpgrams', 'src_rtionline'],
  },
  {
    id: 'delhi_mcd',
    name: 'Delhi — Municipal Corporation of Delhi (MCD)',
    state: 'NCT of Delhi',
    ulbName: 'Municipal Corporation of Delhi (MCD)',
    officeRole: 'Zonal Sanitation / DEMS Office',
    portalLabel: 'MCD Official Portal',
    portalUrl: 'https://mcdonline.nic.in/',
    helpline: '155305',
    helplineNote: 'MCD Call Centre: 155305 (verify current availability on mcdonline.nic.in).',
    feeRuleNote:
      'User charges vary by toilet category and contract — verify the physical municipal rate chart.',
    slaNote:
      'Check current complaint timelines inside MCD 311 / official portal; no live SLA feed is shown here.',
    declaredStatus: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'MCD 311 Channel',
    boundaryWarning:
      'Central New Delhi (NDMC) and Delhi Cantonment Board are separate jurisdictions.',
    sourceIds: ['src_mcd', 'src_depwd', 'src_cpgrams'],
  },
  {
    id: 'delhi_ndmc',
    name: 'New Delhi — NDMC Area',
    state: 'NCT of Delhi',
    ulbName: 'New Delhi Municipal Council (NDMC)',
    officeRole: 'NDMC Public Health / Sanitation Circle',
    portalLabel: 'NDMC Official Portal',
    portalUrl: 'https://www.ndmc.gov.in/',
    helpline: '1533',
    helplineNote: 'NDMC Helpline: 1533 (confirm updates on ndmc.gov.in).',
    feeRuleNote:
      'Confirm on-site whether the specific NDMC convenience is notified as free or chargeable.',
    slaNote:
      'Follow official NDMC Citizen Sewa timelines; no live resolution status is available here.',
    declaredStatus: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'NDMC Citizen Sewa',
    boundaryWarning:
      'Applies only inside NDMC limits; adjacent Delhi wards fall under MCD or Delhi Cantonment Board.',
    sourceIds: ['src_ndmc', 'src_depwd', 'src_cpgrams'],
  },
  {
    id: 'mumbai_bmc',
    name: 'Mumbai — BMC / MCGM',
    state: 'Maharashtra',
    ulbName: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    officeRole: 'Ward Solid Waste Management (SWM) Office',
    portalLabel: 'BMC Citizen Portal',
    portalUrl: 'https://portal.mcgm.gov.in/',
    helpline: '1916',
    helplineNote: 'BMC Central Helpline: 1916 (verify updates on portal.mcgm.gov.in).',
    feeRuleNote:
      'Charges depend on BMC policy and operator agreement for each block; verify the posted rate chart.',
    slaNote:
      'Refer to BMC Citizen Charter / ward SWM officer for current repair timelines.',
    declaredStatus: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'BMC 1916 / SWM Channel',
    boundaryWarning:
      'Railway station toilets in Mumbai fall under Indian Railways rather than BMC.',
    sourceIds: ['src_bmc', 'src_maha_urban', 'src_depwd'],
  },
  {
    id: 'bengaluru_bbmp',
    name: 'Bengaluru — BBMP',
    state: 'Karnataka',
    ulbName: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    officeRole: 'Ward Health / Solid Waste Management Officer',
    portalLabel: 'BBMP Official Portal',
    portalUrl: 'https://bbmp.gov.in/',
    helpline: '1533',
    helplineNote: 'BBMP Sahaaya Helpline: 1533 (confirm updates on bbmp.gov.in).',
    feeRuleNote:
      'Rates vary across BBMP-run and contracted/e-toilet blocks; check site signage and ask for a receipt if charged.',
    slaNote:
      'Confirm complaint deadlines directly on BBMP Sahaaya; no live ticket tracking exists here.',
    declaredStatus: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'BBMP Sahaaya Channel',
    boundaryWarning:
      'Metro stations, BMTC depots, and areas outside BBMP limits follow separate agencies.',
    sourceIds: ['src_bbmp', 'src_depwd', 'src_indiacode'],
  },
  {
    id: 'pune_pmc',
    name: 'Pune — PMC',
    state: 'Maharashtra',
    ulbName: 'Pune Municipal Corporation (PMC)',
    officeRole: 'Ward Sanitary Inspector / SWM Department',
    portalLabel: 'PMC Official Portal',
    portalUrl: 'https://www.pmc.gov.in/',
    helpline: '1800-103-0222',
    helplineNote: 'PMC Toll-Free Helpline: 1800-103-0222 (verify on pmc.gov.in).',
    feeRuleNote:
      'Approved fees or free-access rules depend on PMC contract terms for each facility.',
    slaNote:
      'Check PMC Care timelines directly on pmc.gov.in — not assumed here.',
    declaredStatus: 'verified',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'PMC Care Channel',
    boundaryWarning:
      'Pimpri-Chinchwad (PCMC) and Cantonment areas have separate municipal authorities.',
    sourceIds: ['src_pmc', 'src_maha_urban', 'src_depwd'],
  },
  {
    id: 'hyderabad_ghmc',
    name: 'Hyderabad — GHMC',
    state: 'Telangana',
    ulbName: 'Greater Hyderabad Municipal Corporation (GHMC)',
    officeRole: 'GHMC Circle Sanitation Office (re-verify locally)',
    portalLabel: 'GHMC Official Portal',
    portalUrl: 'https://www.ghmc.gov.in/',
    helpline: null,
    helplineNote:
      'Helpline omitted because this profile is outdated (>180 days since last check). Confirm directly on ghmc.gov.in.',
    feeRuleNote:
      'Contracted fee schedules are not verified inside this tool. Check the on-site board.',
    slaNote:
      'Flagged OUTDATED pending re-verification against current GHMC circulars.',
    declaredStatus: 'verified',
    lastVerifiedAt: '2026-04-10',
    ruleVersion: 'Legacy Record — Re-verification Due',
    boundaryWarning:
      'This profile was last verified over 180 days ago. Treat guidance as preliminary and confirm on ghmc.gov.in.',
    sourceIds: ['src_ghmc_outdated', 'src_cpgrams'],
  },
  {
    id: 'chennai_gcc',
    name: 'Chennai — Greater Chennai Corporation (GCC)',
    state: 'Tamil Nadu',
    ulbName: 'Greater Chennai Corporation (GCC)',
    officeRole: 'Zone Public Health / Conservancy Office',
    portalLabel: 'GCC Official Portal',
    portalUrl: 'https://www.chennaicorporation.gov.in/',
    helpline: '1913',
    helplineNote: 'GCC Helpline: 1913 (confirm updates on chennaicorporation.gov.in).',
    feeRuleNote:
      'Conflicting notices exist between free municipal blocks and contracted fee-charging blocks. Confirm the on-site rate chart.',
    slaNote:
      'Variance across local notices prevents stating a single city-wide timeline here.',
    declaredStatus: 'conflicting',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'GCC Portal — Notice Variance Flagged',
    boundaryWarning:
      'Suburban municipalities outside GCC zones and transit stations (CMRL/Railways) use separate channels.',
    sourceIds: ['src_gcc_conflict', 'src_depwd', 'src_cpgrams'],
  },
  {
    id: 'other_city',
    name: 'Other City / Town / Panchayat / Cantonment',
    state: 'Jurisdiction Not Listed',
    ulbName: 'Local Municipal Body or Gram Panchayat (verify locally)',
    officeRole: 'Local Sanitation / Public Health Desk (not stored here)',
    portalLabel: 'States & UTs Official Directory',
    portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    helpline: null,
    helplineNote:
      'No helpline is stored for unlisted jurisdictions — do not assume numbers from another city apply.',
    feeRuleNote:
      'Local user-charge rules are unavailable here. Check the physical municipal board or order.',
    slaNote:
      'No city-specific SLA is stored. Consult your ULB Citizen Charter or state grievance portal.',
    declaredStatus: 'unavailable',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'Fallback Discovery Profile',
    boundaryWarning:
      'If located outside municipal limits in a rural panchayat, check DDWS / SBM-Grameen or the district administration.',
    sourceIds: ['src_india_gov_states', 'src_ddws_sbm', 'src_mohua', 'src_cpgrams'],
  },
]);

export const ESCALATION_STEPS = Object.freeze([
  {
    step: 1,
    level: 'On-Site / Operator',
    title: 'Document safely & check the maintenance board',
    whenToUse: 'First visit when noticing defects, skipped cleaning, missing water, or unclear charges.',
    action:
      'Record the approximate landmark, date, defect categories, and whether the contractor name, cleaning roster, rate chart, and supervisor helpline are displayed. Crop bystanders out of photos and stay clear of electrical or structural hazards.',
    officialUrl: 'https://mohua.gov.in/',
    sourceLabel: 'MoHUA Official Portal',
  },
  {
    step: 2,
    level: 'Municipal / Agency Channel',
    title: 'Submit via the responsible ULB or agency portal',
    whenToUse: 'Whenever a defect affects usability, water, drainage, hygiene, safety, accessibility, or fees.',
    action:
      'Use your verified city grievance portal (or Railway / agency desk for non-municipal blocks). Paste your privacy-safe summary and keep the official ticket reference number safely offline — do not store it in public tools.',
    officialUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    sourceLabel: 'States & UTs Official Directory',
  },
  {
    step: 3,
    level: 'Supervisory Reopen',
    title: 'Escalate unresolved or falsely closed tickets',
    whenToUse: 'If a complaint is closed without repair or the same issue repeats across inspections.',
    action:
      'Raise a follow-up to the Zonal Health Officer or Municipal Commissioner with the original submission date (kept privately offline) and fresh observation notes showing the defect persists.',
    officialUrl: 'https://mohua.gov.in/',
    sourceLabel: 'MoHUA Urban Governance',
  },
  {
    step: 4,
    level: 'Central / Linked Escalation',
    title: 'CPGRAMS for central agencies or linked states',
    whenToUse: 'When the toilet sits on central premises (Railways, cantonment, highway) or linked grievances stall.',
    action:
      'File on pgportal.gov.in with objective location details and dates. Confirm agency jurisdiction first so the ticket is not returned for wrong department.',
    officialUrl: 'https://pgportal.gov.in/',
    sourceLabel: 'CPGRAMS Portal',
  },
  {
    step: 5,
    level: 'Contract Disclosure (RTI)',
    title: 'Request contract SLAs, rosters, or fee orders via RTI Act 2005',
    whenToUse: 'When maintenance contractor terms, cleaning schedules, or approved user charges are missing on site.',
    action:
      'Central public authorities accept requests on rtionline.gov.in; municipal corporations follow state RTI rules and fees. Ask specifically for active O&M scope, cleaning frequency, penalty terms, and user-charge notifications.',
    officialUrl: 'https://rtionline.gov.in/',
    sourceLabel: 'RTI Online Portal (Central)',
  },
]);
