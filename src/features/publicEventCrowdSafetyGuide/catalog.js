/**
 * @file catalog.js
 * @description Curated, source-linked catalog for the Public Event Crowd Safety
 * Permission and Complaint Guide (#7325).
 *
 * Safeguards:
 * - Every official URL is a clean HTTPS `.gov.in` or `.nic.in` reference.
 * - No invented fees, fixed statutory turnaround days, or live clearance claims.
 * - Missing, outdated, conflicting, or unavailable information is labeled explicitly.
 * - Civic Help Setu is an independent informational platform (not government-affiliated).
 */

export const GUIDE_META = Object.freeze({
  id: 'public-event-crowd-safety-guide',
  issueNumber: 7325,
  ruleVersion: '2026.12.1',
  referenceDate: '2026-12-29',
  staleAfterDays: 180,
  disclaimer:
    'Independent informational and navigation aid only. Civic Help Setu is not affiliated with any government department, police force, fire service, or municipal body. This guide does not submit applications, file complaints, provide live permit status, dispatch emergency responders, or guarantee approval outcomes.',
});

export const EMERGENCY_CONTACTS = Object.freeze([
  {
    number: '112',
    label: 'National Emergency Response Support System (ERSS)',
    when: 'Immediate stampede/crush risk, structural collapse, serious injury, or life-safety danger',
    sourceUrl: 'https://112.gov.in/',
  },
  {
    number: '100',
    label: 'Police Control Room',
    when: 'Unsafe overcrowding, missing barricades, road blockage, or law-and-order emergency',
    sourceUrl: 'https://www.mha.gov.in/',
  },
  {
    number: '101',
    label: 'Fire and Rescue Services',
    when: 'Fire, smoke, gas leak, short-circuit, or blocked fire exit at a pandal/venue',
    sourceUrl: 'https://ndma.gov.in/',
  },
  {
    number: '108',
    label: 'Emergency Ambulance Service',
    when: 'Medical emergency, fainting, heatstroke, or crush injury requiring ambulance',
    sourceUrl: 'https://112.gov.in/',
  },
]);

export const TIER_OPTIONS = Object.freeze([
  {
    id: 'central',
    label: 'Central Government',
    shortLabel: 'Central',
    summary:
      'Constitutional framework (Article 19(1)(b) & 19(3)), NDMA crowd-management guidance, noise rules under Environment (Protection) Act, 1986, ERSS 112, and CPGRAMS.',
    localDifference:
      'Sets baseline laws and technical frameworks; does not issue neighbourhood ground or street-event permissions directly.',
  },
  {
    id: 'state',
    label: 'State / Union Territory',
    shortLabel: 'State / UT',
    summary:
      'State Police Acts, Police Commissionerate powers, State Fire & Emergency Services NOC rules, and State Pollution Control Board enforcement.',
    localDifference:
      'Commissionerate cities (e.g., Mumbai, Bengaluru, Delhi) route law-and-order & loudspeaker permissions through Police Commissioner offices; other districts route through District Magistrate / SP.',
  },
  {
    id: 'district',
    label: 'District Administration / Police',
    shortLabel: 'District',
    summary:
      'District Magistrate / Collector, Superintendent of Police, District Disaster Management Authority (DDMA), and local Fire Station Officer.',
    localDifference:
      'Lead coordinator for mass gatherings, multi-agency safety briefings, emergency ingress/egress plans, and non-Commissionerate event permissions.',
  },
  {
    id: 'local_body',
    label: 'Municipal / Local Body',
    shortLabel: 'Local Body',
    summary:
      'Municipal Corporation / Municipality / Panchayat ground booking, temporary pandal/stage structural NOC, sanitation, drinking water, and waste clearance.',
    localDifference:
      'Controls public grounds, community halls, footpaths, and temporary structure rules; fee schedules vary by ward/zone and must be checked on the official civic portal.',
  },
]);

export const PATHWAY_OPTIONS = Object.freeze([
  {
    id: 'permission_planning',
    label: 'Plan Event Permissions',
    description:
      'Identify which authorities must be consulted before holding a public gathering, procession, festival, concert, or community event.',
  },
  {
    id: 'crowd_fire_safety',
    label: 'Crowd & Fire Safety Setup',
    description:
      'Check NDMA-aligned crowd capacity, ingress/egress flow, barricading, electrical/fire readiness, PA systems, and accessibility needs.',
  },
  {
    id: 'emergency_access',
    label: 'Emergency Access & Evacuation',
    description:
      'Verify unobstructed fire lanes, ambulance corridors, marked exits, assembly points, lighting, and standby first-aid coordination.',
  },
  {
    id: 'safety_complaint',
    label: 'Report Safety Concern / Complaint',
    description:
      'Triage immediate life-safety emergencies (112/101/108) versus non-emergency overcrowding, blocked exits, noise, or missing-permit complaints.',
  },
]);

export const VENUE_TYPES = Object.freeze([
  {
    id: 'open_ground',
    label: 'Open Public Ground / Park / Maidan',
    requiresMunicipalGroundCheck: true,
    riskNote: 'Check perimeter fencing, exit gate count, lighting, uneven ground, and ambulance vehicle access.',
  },
  {
    id: 'public_road',
    label: 'Public Road / Street / Procession Route',
    requiresTrafficCoordination: true,
    riskNote: 'Requires clear emergency vehicle lanes, bottle-neck mapping, and local police route approval.',
  },
  {
    id: 'enclosed_auditorium',
    label: 'Enclosed Hall / Auditorium / Indoor Venue',
    requiresFireCapacityCheck: true,
    riskNote: 'Verify approved occupancy limit, unlocked outward-opening exits, sprinklers, and emergency lighting.',
  },
  {
    id: 'temporary_pandal',
    label: 'Temporary Pandal / Stage / Tent Structure',
    requiresStructuralAndFireCheck: true,
    riskNote: 'Requires structural stability verification, flame-retardant material norms, and electrical safety inspection.',
  },
]);

export const CONCERN_TYPES = Object.freeze([
  {
    id: 'immediate_crush_or_stampede',
    label: 'Active crush, surging crowd, or stampede risk',
    isEmergency: true,
    recommendedNumbers: ['112', '100', '108'],
    actionNote: 'Call emergency services immediately. Do not wait to file an online portal complaint.',
  },
  {
    id: 'fire_or_smoke',
    label: 'Fire, smoke, gas leak, or sparking electrical panel',
    isEmergency: true,
    recommendedNumbers: ['101', '112'],
    actionNote: 'Call Fire Services (101) or ERSS (112) immediately and move away via marked exits.',
  },
  {
    id: 'structural_collapse',
    label: 'Collapsing stage, pandal, barricade, or falling overhead rig',
    isEmergency: true,
    recommendedNumbers: ['112', '101', '108'],
    actionNote: 'Call ERSS (112) and Ambulance (108) immediately. Keep clear of the collapse zone.',
  },
  {
    id: 'blocked_exits_pre_event',
    label: 'Blocked fire exit or missing emergency lane (non-active hazard)',
    isEmergency: false,
    recommendedNumbers: ['100', '101'],
    actionNote: 'Document safe observations without entering danger zones and report to local Fire/Police and Municipal authority.',
  },
  {
    id: 'overcrowding_or_no_permit',
    label: 'Suspected overcrowding, missing barricades, or unpermitted event',
    isEmergency: false,
    recommendedNumbers: ['100'],
    actionNote: 'Notify local Police Station / Commissionerate or District Control Room; if surging begins, escalate immediately to 112.',
  },
  {
    id: 'noise_violation',
    label: 'Excessive loudspeaker noise or 10 PM–6 AM violation',
    isEmergency: false,
    recommendedNumbers: ['100', '112'],
    actionNote: 'Under Noise Pollution (Regulation and Control) Rules, 2000, designated Police/DM authorities enforce night-time limits.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_ndma_portal',
    title: 'National Disaster Management Authority (NDMA) — Crowd Management Framework',
    authority: 'National Disaster Management Authority (NDMA), Government of India',
    sourceUrl: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-12-20',
    geography: 'India (National)',
    ruleVersion: 'NDMA-CM-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Framework guidance covering ingress/circulation/egress planning, density limits, unified command rooms, signage, PA systems, and medical standby. Not a local permit portal.',
  },
  {
    id: 'src_erss_112',
    title: 'Emergency Response Support System (ERSS 112)',
    authority: 'Ministry of Home Affairs (MHA)',
    sourceUrl: 'https://112.gov.in/',
    lastVerifiedAt: '2026-12-22',
    geography: 'India (Pan-India Emergency Number)',
    ruleVersion: 'ERSS-112-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Unified single emergency number (112) integrating Police, Fire, and Medical response across participating States/UTs.',
  },
  {
    id: 'src_mha_portal',
    title: 'Ministry of Home Affairs (MHA) — Public Order & Police Framework',
    authority: 'Ministry of Home Affairs, Government of India',
    sourceUrl: 'https://www.mha.gov.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'India (National)',
    ruleVersion: 'MHA-PO-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Central policy portal. Policing and public order are State List subjects; operational event permissions are issued by State/District authorities.',
  },
  {
    id: 'src_indiacode_noise',
    title: 'India Code — Environment (Protection) Act, 1986 & Noise Pollution Rules, 2000',
    authority: 'Legislative Department, Ministry of Law & Justice',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-15',
    geography: 'India (National)',
    ruleVersion: 'NPR-2000-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Statutory repository for ambient noise standards (day 6 AM–10 PM, night 10 PM–6 AM; 100 m Silence Zone) and written loudspeaker permission requirements.',
  },
  {
    id: 'src_cpcb_portal',
    title: 'Central Pollution Control Board (CPCB) — Ambient Noise Standards',
    authority: 'Central Pollution Control Board',
    sourceUrl: 'https://cpcb.nic.in/',
    lastVerifiedAt: '2026-12-15',
    geography: 'India (National)',
    ruleVersion: 'CPCB-NOISE-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Published zone-wise dB(A) Leq limits: Industrial (75/70), Commercial (65/55), Residential (55/45), Silence Zone (50/40).',
  },
  {
    id: 'src_constitution_art19',
    title: 'Constitution of India — Article 19(1)(b) & 19(3) (Peaceful Assembly)',
    authority: 'Legislative Department, Government of India',
    sourceUrl: 'https://legislative.gov.in/constitution-of-india/',
    lastVerifiedAt: '2026-12-10',
    geography: 'India (National)',
    ruleVersion: 'CONST-ART19-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Protects the right to assemble peaceably and without arms, subject to reasonable restrictions for sovereignty, integrity, and public order.',
  },
  {
    id: 'src_cpgrams',
    title: 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-19',
    geography: 'India (Central & State Escalation)',
    ruleVersion: 'CPGRAMS-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Formal administrative grievance channel for non-emergency service lapses. Not for live emergencies, stampedes, or immediate fire hazards.',
  },
  {
    id: 'src_accessible_india',
    title: 'Accessible India Campaign — Public Venue Accessibility Reference',
    authority: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    sourceUrl: 'https://accessibleindia.gov.in/',
    lastVerifiedAt: '2026-11-28',
    geography: 'India (National)',
    ruleVersion: 'RPWD-ACC-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Accessibility reference for step-free entry/exit ramps, wheelchair viewing zones, accessible restrooms, and visual/audio emergency alerts.',
  },
  {
    id: 'src_mohua',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) — Urban Governance Reference',
    authority: 'MoHUA, Government of India',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-05',
    geography: 'India (Urban Local Bodies)',
    ruleVersion: 'MOHUA-ULB-2026',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'National urban policy reference. Ground booking fees and temporary structure bylaws are set individually by each municipal corporation.',
  },
  {
    id: 'src_nalsa',
    title: 'National Legal Services Authority (NALSA) — Legal Aid Reference',
    authority: 'National Legal Services Authority',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-12',
    geography: 'India (National)',
    ruleVersion: 'NALSA-2026',
    tier: 'central',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Legal services information for eligible citizens affected by safety negligence or seeking public-interest remedies. Not a substitute for an emergency helpline.',
  },
  {
    id: 'src_india_states',
    title: 'National Portal of India — Official Websites of States & UTs',
    authority: 'National Informatics Centre (NIC)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-14',
    geography: 'India (All States & UTs)',
    ruleVersion: 'NIC-DIR-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Starting directory to locate official State Police, Fire Services, District Collector, and Municipal portals for jurisdictions not yet individually profiled.',
  },
  {
    id: 'src_mh_fire',
    title: 'Maharashtra Fire & Emergency Services — Official NOC Portal',
    authority: 'Directorate of Maharashtra Fire Services',
    sourceUrl: 'https://mahafireservice.gov.in/',
    lastVerifiedAt: '2026-12-20',
    geography: 'Maharashtra',
    ruleVersion: 'MH-FIRE-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Fire NOC portal, station locator, and licensed agency reference. Fees and temporary pandal inspection rules vary by local planning authority.',
  },
  {
    id: 'src_mh_mumbai_police',
    title: 'Mumbai Police — Commissionerate Portal',
    authority: 'Greater Mumbai Police',
    sourceUrl: 'https://mumbaipolice.gov.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'Maharashtra (Mumbai Commissionerate)',
    ruleVersion: 'MUM-POL-2026',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Commissionerate jurisdiction: verify event, loudspeaker, and safety clearance instructions directly through local police station and licensing wing.',
  },
  {
    id: 'src_mh_bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM) — Civic Services Portal',
    authority: 'Brihanmumbai Municipal Corporation',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-17',
    geography: 'Maharashtra (Mumbai)',
    ruleVersion: 'BMC-2026',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Municipal ground booking, ward office permissions, and civic safety complaints. Fee tables are not mirrored here — check ward circulars.',
  },
  {
    id: 'src_mh_grievance',
    title: 'Maharashtra Aaple Sarkar Grievance Portal',
    authority: 'Government of Maharashtra',
    sourceUrl: 'https://grievances.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-16',
    geography: 'Maharashtra',
    ruleVersion: 'MH-GRV-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Non-emergency state grievance redressal portal for delayed responses or municipal/departmental follow-up.',
  },
  {
    id: 'src_ka_fire',
    title: 'Karnataka State Fire & Emergency Services Portal',
    authority: 'Karnataka State Fire & Emergency Services (KSFES)',
    sourceUrl: 'https://ksfes.karnataka.gov.in/',
    lastVerifiedAt: '2026-12-21',
    geography: 'Karnataka',
    ruleVersion: 'KA-FIRE-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Official fire safety compliance and NOC gateway for Karnataka. Check local fire station requirements for temporary stages and high-density venues.',
  },
  {
    id: 'src_ka_bcp',
    title: 'Bengaluru City Police Portal',
    authority: 'Bengaluru City Police (Commissionerate)',
    sourceUrl: 'https://bangalurupolice.gov.in/',
    lastVerifiedAt: '2026-12-19',
    geography: 'Karnataka (Bengaluru Commissionerate)',
    ruleVersion: 'BCP-2026',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Commissionerate rules apply in Bengaluru; non-Commissionerate Karnataka districts route through District Magistrate / Superintendent of Police.',
  },
  {
    id: 'src_ka_bbmp',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Portal',
    authority: 'BBMP',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'Karnataka (Bengaluru)',
    ruleVersion: 'BBMP-2026',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Municipal ground reservations, ward clearances, and civic grievance routing. Local fees and advance notice rules must be confirmed on the portal.',
  },
  {
    id: 'src_ka_sevasindhu',
    title: 'Seva Sindhu — Karnataka Citizen Services Portal',
    authority: 'Government of Karnataka',
    sourceUrl: 'https://sevasindhu.karnataka.gov.in/',
    lastVerifiedAt: '2026-12-17',
    geography: 'Karnataka',
    ruleVersion: 'KA-SS-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Unified state portal for selected department services and status checks; availability of specific event permissions varies by district.',
  },
  {
    id: 'src_tn_fire',
    title: 'Tamil Nadu Fire & Rescue Services (TNFRS) Portal',
    authority: 'Tamil Nadu Fire and Rescue Services',
    sourceUrl: 'https://www.tnfrs.tn.gov.in/',
    lastVerifiedAt: '2026-12-19',
    geography: 'Tamil Nadu',
    ruleVersion: 'TN-FIRE-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'State fire safety portal and directory. Temporary gathering fire-safety clearances must be confirmed with the jurisdictional Divisional Fire Officer.',
  },
  {
    id: 'src_tn_gcc',
    title: 'Greater Chennai Corporation (GCC) Portal',
    authority: 'Greater Chennai Corporation',
    sourceUrl: 'https://chennaicorporation.gov.in/',
    lastVerifiedAt: '2026-12-18',
    geography: 'Tamil Nadu (Chennai)',
    ruleVersion: 'GCC-2026',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Civic body portal for Chennai ground/hall bookings, sanitation, and local complaints. Other Tamil Nadu districts use respective Corporations/Municipalities.',
  },
  {
    id: 'src_tn_edistrict',
    title: 'Tamil Nadu e-District Portal',
    authority: 'Government of Tamil Nadu',
    sourceUrl: 'https://tnedistrict.tn.gov.in/',
    lastVerifiedAt: '2026-12-14',
    geography: 'Tamil Nadu',
    ruleVersion: 'TN-EDIST-2026',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'State citizen portal reference; check whether temporary event permissions require physical submission at the local DSP/Collectorate.',
  },
  {
    id: 'src_dl_fire_stale',
    title: 'Delhi Fire Services — Official Portal (Review Overdue)',
    authority: 'Delhi Fire Services, GNCTD',
    sourceUrl: 'https://dfs.delhigovt.nic.in/',
    lastVerifiedAt: '2026-04-10',
    geography: 'NCT of Delhi',
    ruleVersion: 'DL-FIRE-2025',
    tier: 'state',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Last verified over 180 days ago — auto-flagged [OUTDATED]. Confirm current temporary-structure inspection rules and circular updates directly on the portal.',
  },
  {
    id: 'src_dl_police',
    title: 'Delhi Police — Commissionerate Portal',
    authority: 'Delhi Police (under MHA)',
    sourceUrl: 'https://delhipolice.gov.in/',
    lastVerifiedAt: '2026-05-01',
    geography: 'NCT of Delhi',
    ruleVersion: 'DL-POL-2025',
    tier: 'district',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'Auto-flagged [OUTDATED] (>180 days). Delhi Police reports to MHA (not the state government), creating a unique NCT jurisdictional split with MCD/NDMC.',
  },
  {
    id: 'src_dl_mcd',
    title: 'Municipal Corporation of Delhi (MCD) Portal',
    authority: 'Municipal Corporation of Delhi',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-11',
    geography: 'NCT of Delhi (MCD areas)',
    ruleVersion: 'MCD-2026',
    tier: 'local_body',
    freshnessState: 'verified',
    dataKind: 'official_reference',
    coverageNote:
      'MCD covers most Delhi wards; NDMC and Delhi Cantonment Board govern separate pockets with distinct booking rules.',
  },
  {
    id: 'src_up_fire',
    title: 'Uttar Pradesh Fire & Emergency Services Portal',
    authority: 'UP Fire & Emergency Services',
    sourceUrl: 'https://fire.up.gov.in/',
    lastVerifiedAt: '2026-11-25',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-FIRE-2026',
    tier: 'state',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    coverageNote:
      'Flagged [CONFLICT]: Some major UP cities operate under Police Commissionerate rules while non-Commissionerate districts route through DM/ADM/SDM — advance notice timelines and single-window steps differ locally.',
  },
  {
    id: 'src_up_edistrict',
    title: 'Uttar Pradesh e-District Portal',
    authority: 'Government of Uttar Pradesh',
    sourceUrl: 'https://edistrict.up.gov.in/',
    lastVerifiedAt: '2026-11-20',
    geography: 'Uttar Pradesh',
    ruleVersion: 'UP-EDIST-2026',
    tier: 'district',
    freshnessState: 'conflicting',
    dataKind: 'official_reference',
    coverageNote:
      'Flagged [CONFLICT]: District portals may link offline Magistrate desk forms alongside online single-window workflows depending on district circular.',
  },
  {
    id: 'src_demo_local_schedule_unavailable',
    title: 'Illustrative Example: Ward Fire-Lane Clearance Circular (Offline/Unavailable)',
    authority: 'Illustrative Local Body Example (Non-Official Fixture)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-01',
    geography: 'Illustrative / Demo Only',
    ruleVersion: 'DEMO-UNAVAIL-1',
    tier: 'local_body',
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    coverageNote:
      'Demonstrates transparent [UNAVAILABLE] handling when a municipality publishes a notice only on an offline ward noticeboard or unreachable PDF. Do not invent values.',
  },
  {
    id: 'src_demo_conflict_lead_time',
    title: 'Illustrative Example: Conflicting Advance-Notice Windows (Police vs Municipal Circular)',
    authority: 'Illustrative District Example (Non-Official Fixture)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-01',
    geography: 'Illustrative / Demo Only',
    ruleVersion: 'DEMO-CONFLICT-1',
    tier: 'district',
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    coverageNote:
      'Demonstrates transparent [CONFLICT] handling when one agency lists one advance-notice window and another lists a longer window. Always follow the strictest confirmed requirement and seek written clarification.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'national_central',
    label: 'Central / Pan-India Baseline',
    stateSystem: 'National Statutory Framework',
    policingModel: 'Varies by State/UT (Commissionerate or District Magistrate)',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-22',
    ruleVersion: 'NAT-2026.12',
    primaryAuthority: 'NDMA / MHA / CPCB (Framework); Local Police, Fire & Municipal Body (Operational)',
    feeDisclosure: 'Not published nationally — fees are set locally by state police, fire, and municipal bodies.',
    leadTimeDisclosure: 'No single pan-India statutory lead time; check local Police/DM/Municipal circulars well in advance.',
    conflictNote: '',
    sourceIds: [
      'src_ndma_portal',
      'src_erss_112',
      'src_mha_portal',
      'src_indiacode_noise',
      'src_cpcb_portal',
      'src_constitution_art19',
      'src_cpgrams',
      'src_accessible_india',
      'src_mohua',
    ],
    tierContacts: {
      central: {
        name: 'NDMA / MHA / CPCB / CPGRAMS',
        role: 'National crowd-safety framework, ERSS 112, noise rules, and central grievance escalation.',
        portalUrl: 'https://ndma.gov.in/',
      },
      state: {
        name: 'Respective State Police & Fire Services',
        role: 'State Police Act enforcement, Fire NOC rules, and SPCB noise compliance.',
        portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
      },
      district: {
        name: 'District Magistrate / Police Commissioner & DDMA',
        role: 'Operational permission coordination, safety briefing, and emergency access oversight.',
        portalUrl: 'https://112.gov.in/',
      },
      local_body: {
        name: 'Municipal Corporation / Nagar Palika / Gram Panchayat',
        role: 'Public ground booking, temporary structure checks, sanitation, and local ward notices.',
        portalUrl: 'https://mohua.gov.in/',
      },
    },
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra (Mumbai Commissionerate Example)',
    stateSystem: 'State Police Act + Maharashtra Fire Prevention & Life Safety Measures Act',
    policingModel: 'Commissionerate in Mumbai/major cities; DM/SP in rural districts',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-20',
    ruleVersion: 'MH-2026.12',
    primaryAuthority: 'Mumbai Police / Local Police Station, Maharashtra Fire Services, and BMC / ULB',
    feeDisclosure: 'Ground, pandal, and fire-inspection fees vary by ward and venue category — verify on BMC / local ULB portal.',
    leadTimeDisclosure: 'Apply ahead of local festival/commissionerate deadlines; exact cut-off days are not hardcoded here.',
    conflictNote: '',
    sourceIds: ['src_mh_fire', 'src_mh_mumbai_police', 'src_mh_bmc', 'src_mh_grievance', 'src_ndma_portal', 'src_erss_112'],
    tierContacts: {
      central: {
        name: 'NDMA & CPCB Baseline Framework',
        role: 'National mass-gathering safety and Noise Rules 2000 standards.',
        portalUrl: 'https://ndma.gov.in/',
      },
      state: {
        name: 'Directorate of Maharashtra Fire Services & Aaple Sarkar',
        role: 'Fire NOC portal and non-emergency state grievance redressal.',
        portalUrl: 'https://mahafireservice.gov.in/',
      },
      district: {
        name: 'Greater Mumbai Police (or District Magistrate outside Commissionerates)',
        role: 'Law-and-order, loudspeaker, and route/crowd safety clearances.',
        portalUrl: 'https://mumbaipolice.gov.in/',
      },
      local_body: {
        name: 'Brihanmumbai Municipal Corporation (BMC / MCGM) Ward Office',
        role: 'Public ground/pandal permission, structural safety checks, and sanitation.',
        portalUrl: 'https://portal.mcgm.gov.in/',
      },
    },
  },
  {
    id: 'karnataka',
    label: 'Karnataka (Bengaluru Commissionerate Example)',
    stateSystem: 'Karnataka Police Act + KSFES Fire Safety Framework',
    policingModel: 'Commissionerate in Bengaluru/selected cities; DM/SP in other districts',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-21',
    ruleVersion: 'KA-2026.12',
    primaryAuthority: 'Bengaluru City Police, KSFES, and BBMP (or local ULB)',
    feeDisclosure: 'Not listed here — verify current municipal ground and fire NOC fees on BBMP / KSFES portals.',
    leadTimeDisclosure: 'Exact advance-notice windows vary by event scale and Police Commissionerate circular.',
    conflictNote: '',
    sourceIds: ['src_ka_fire', 'src_ka_bcp', 'src_ka_bbmp', 'src_ka_sevasindhu', 'src_ndma_portal', 'src_erss_112'],
    tierContacts: {
      central: {
        name: 'NDMA & ERSS 112',
        role: 'Crowd-management guidance and unified emergency response.',
        portalUrl: 'https://ndma.gov.in/',
      },
      state: {
        name: 'Karnataka State Fire & Emergency Services (KSFES) / Seva Sindhu',
        role: 'Fire clearance gateway and state citizen service portal.',
        portalUrl: 'https://ksfes.karnataka.gov.in/',
      },
      district: {
        name: 'Bengaluru City Police (or local District Magistrate / SP)',
        role: 'Public gathering, loudspeaker, and safety plan permission.',
        portalUrl: 'https://bangalurupolice.gov.in/',
      },
      local_body: {
        name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
        role: 'Municipal ground reservation, ward clearance, and waste/sanitation planning.',
        portalUrl: 'https://bbmp.gov.in/',
      },
    },
  },
  {
    id: 'tamil_nadu',
    label: 'Tamil Nadu (Chennai Example)',
    stateSystem: 'Tamil Nadu Public Resort/Police Framework + TNFRS',
    policingModel: 'Commissionerate in Chennai/major cities; Collector/SP in other districts',
    freshnessState: 'verified',
    lastVerifiedAt: '2026-12-19',
    ruleVersion: 'TN-2026.12',
    primaryAuthority: 'Local Police Commissionerate / SP, TNFRS, and Greater Chennai Corporation (GCC)',
    feeDisclosure: 'Ground, electrical, and fire-safety inspection charges vary locally — verify on GCC / TNFRS portals.',
    leadTimeDisclosure: 'Confirm local DSP / Commissionerate filing cut-offs before booking venue or printing tickets.',
    conflictNote: '',
    sourceIds: ['src_tn_fire', 'src_tn_gcc', 'src_tn_edistrict', 'src_ndma_portal', 'src_erss_112'],
    tierContacts: {
      central: {
        name: 'NDMA & Noise Rules 2000',
        role: 'Crowd safety framework and ambient noise standards.',
        portalUrl: 'https://ndma.gov.in/',
      },
      state: {
        name: 'Tamil Nadu Fire & Rescue Services (TNFRS) / TN e-District',
        role: 'Fire safety directory and state citizen services.',
        portalUrl: 'https://www.tnfrs.tn.gov.in/',
      },
      district: {
        name: 'Police Commissionerate / District Collector & SP',
        role: 'Event safety review, loudspeaker approval, and crowd-control oversight.',
        portalUrl: 'https://tnedistrict.tn.gov.in/',
      },
      local_body: {
        name: 'Greater Chennai Corporation (GCC) / Local Municipality',
        role: 'Hall/ground booking, temporary structure rules, and civic complaints.',
        portalUrl: 'https://chennaicorporation.gov.in/',
      },
    },
  },
  {
    id: 'delhi_nct',
    label: 'NCT of Delhi [OUTDATED — Verification Overdue]',
    stateSystem: 'Delhi Police (under MHA) + Delhi Fire Services + MCD / NDMC / Cantt',
    policingModel: 'Police Commissionerate under MHA (distinct from municipal control)',
    freshnessState: 'outdated',
    lastVerifiedAt: '2026-04-10',
    ruleVersion: 'DL-2025.04',
    primaryAuthority: 'Delhi Police, Delhi Fire Services, and MCD / NDMC / Delhi Cantt (area-dependent)',
    feeDisclosure: 'Unverified / outdated record — confirm current fees directly with MCD/NDMC and licensing wing.',
    leadTimeDisclosure: 'Unverified / outdated record — confirm current notice window directly with Delhi Police and DFS.',
    conflictNote: 'Delhi Police and Delhi Fire Services links in this catalog were last verified >180 days ago and are flagged [OUTDATED]. Verify live instructions before relying on them.',
    sourceIds: ['src_dl_fire_stale', 'src_dl_police', 'src_dl_mcd', 'src_ndma_portal', 'src_erss_112'],
    tierContacts: {
      central: {
        name: 'Ministry of Home Affairs (MHA) / NDMA',
        role: 'NCT policing oversight and national crowd safety standards.',
        portalUrl: 'https://www.mha.gov.in/',
      },
      state: {
        name: 'Delhi Fire Services (DFS) [OUTDATED]',
        role: 'Temporary pandal and indoor venue fire clearance guidance.',
        portalUrl: 'https://dfs.delhigovt.nic.in/',
      },
      district: {
        name: 'Delhi Police (Local District / Licensing Unit) [OUTDATED]',
        role: 'Public assembly, procession, and loudspeaker permissions.',
        portalUrl: 'https://delhipolice.gov.in/',
      },
      local_body: {
        name: 'Municipal Corporation of Delhi (MCD)',
        role: 'Civic grounds, park permissions, and sanitation (verify if venue is NDMC/Cantt).',
        portalUrl: 'https://mcdonline.nic.in/',
      },
    },
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh [CONFLICT — Mixed Commissionerate/DM Rules]',
    stateSystem: 'UP Police Act (mixed Commissionerate & non-Commissionerate districts) + UP Fire Services',
    policingModel: 'Mixed: Commissionerate in designated cities; District Magistrate/ADM elsewhere',
    freshnessState: 'conflicting',
    lastVerifiedAt: '2026-11-25',
    ruleVersion: 'UP-2026.11',
    primaryAuthority: 'City Police Commissionerate OR District Magistrate / ADM + UP Fire Services + Local ULB',
    feeDisclosure: 'Fees vary by district magistrate circular and municipal corporation — not hardcoded here.',
    leadTimeDisclosure: 'Conflicting workflows exist between Commissionerate and DM-led districts; confirm the strictest local window in writing.',
    conflictNote: 'Rules differ depending on whether the city is a Police Commissionerate or DM/ADM district. Confirm the exact single-window or offline Magistrate desk procedure locally.',
    sourceIds: ['src_up_fire', 'src_up_edistrict', 'src_ndma_portal', 'src_erss_112', 'src_india_states'],
    tierContacts: {
      central: {
        name: 'NDMA & CPGRAMS',
        role: 'National crowd-safety benchmark and central grievance fallback.',
        portalUrl: 'https://ndma.gov.in/',
      },
      state: {
        name: 'UP Fire & Emergency Services [CONFLICT]',
        role: 'Fire NOC rules; confirm whether city follows Commissionerate or DM routing.',
        portalUrl: 'https://fire.up.gov.in/',
      },
      district: {
        name: 'District Magistrate / ADM or Police Commissionerate [CONFLICT]',
        role: 'Lead event permission authority; verify exact office on e-District.',
        portalUrl: 'https://edistrict.up.gov.in/',
      },
      local_body: {
        name: 'Nagar Nigam / Nagar Palika / Gram Panchayat',
        role: 'Public ground booking and sanitation arrangements.',
        portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
      },
    },
  },
  {
    id: 'other_state_ut',
    label: 'Other State / Union Territory [INCOMPLETE]',
    stateSystem: 'State-specific rules not yet individually profiled in this catalog',
    policingModel: 'Unknown — verify whether Commissionerate or DM/SP model applies',
    freshnessState: 'incomplete',
    lastVerifiedAt: '2026-12-14',
    ruleVersion: 'OTHER-2026.12',
    primaryAuthority: 'Verify via National Portal of India directory (Police, Fire Services, Collectorate, ULB)',
    feeDisclosure: 'Not available in this catalog — do not assume fees from another state.',
    leadTimeDisclosure: 'Not available in this catalog — confirm notice deadlines with local Police/DM office.',
    conflictNote: 'Local rules for this State/UT have not been verified in our static catalog. Use the official NIC State/UT directory to reach the correct government portal.',
    sourceIds: ['src_india_states', 'src_ndma_portal', 'src_erss_112', 'src_indiacode_noise', 'src_cpgrams'],
    tierContacts: {
      central: {
        name: 'NDMA / MHA / ERSS 112',
        role: 'Pan-India emergency response and crowd safety reference.',
        portalUrl: 'https://ndma.gov.in/',
      },
      state: {
        name: 'Official State/UT Portal Directory',
        role: 'Locate your State Police, Fire Services, and SPCB websites.',
        portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
      },
      district: {
        name: 'Local District Collectorate / SP / DDMA',
        role: 'Confirm offline or online event permission desk and notice window.',
        portalUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
      },
      local_body: {
        name: 'Local Municipal Corporation / Panchayat Office',
        role: 'Confirm ground booking, temporary structure NOC, and complaint desk.',
        portalUrl: 'https://mohua.gov.in/',
      },
    },
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc_venue_site_map',
    label: 'Scaled site layout sketch showing entry/exit gates, stage, barricades, and crowd zones',
    appliesTo: ['permission_planning', 'crowd_fire_safety', 'emergency_access'],
    requiredWhen: 'always',
    whyItMatters: 'Helps Police, Fire, and DDMA check pinch points, crowd capacity, and safe dispersal.',
  },
  {
    id: 'doc_emergency_lane_plan',
    label: 'Marked fire-tender & ambulance access corridor plan (unobstructed widths & turning radius)',
    appliesTo: ['permission_planning', 'crowd_fire_safety', 'emergency_access'],
    requiredWhen: 'always',
    whyItMatters: 'Prevents parked vehicles or stalls from blocking emergency responders.',
  },
  {
    id: 'doc_venue_owner_consent',
    label: 'Written venue owner/landlord NOC or municipal ground booking confirmation',
    appliesTo: ['permission_planning'],
    requiredWhen: 'always',
    whyItMatters: 'Establishes lawful permission to occupy the ground, park, or indoor hall.',
  },
  {
    id: 'doc_crowd_estimate_schedule',
    label: 'Expected peak footfall estimate, ingress/egress timing, and volunteer/steward count',
    appliesTo: ['permission_planning', 'crowd_fire_safety'],
    requiredWhen: 'always',
    whyItMatters: 'Supports safe density planning and shift staffing rather than guesswork.',
  },
  {
    id: 'doc_structural_stability',
    label: 'Temporary stage/pandal structural stability certificate from qualified engineer',
    appliesTo: ['permission_planning', 'crowd_fire_safety'],
    requiredWhen: 'temporary_structure',
    whyItMatters: 'Confirms temporary rigs, gates, and platforms can safely handle crowd and wind loads.',
  },
  {
    id: 'doc_electrical_fire_noc',
    label: 'Electrical safety & fire-equipment readiness checklist / Fire NOC application receipt',
    appliesTo: ['permission_planning', 'crowd_fire_safety', 'emergency_access'],
    requiredWhen: 'high_risk_or_structure',
    whyItMatters: 'Short-circuits and flammable tent fabrics are leading causes of event fires.',
  },
  {
    id: 'doc_pa_loudspeaker_request',
    label: 'Written loudspeaker / PA system permission note with zone type & end-time (before 10 PM)',
    appliesTo: ['permission_planning', 'crowd_fire_safety'],
    requiredWhen: 'loudspeaker',
    whyItMatters: 'Required under Noise Pollution (Regulation and Control) Rules, 2000.',
  },
  {
    id: 'doc_route_and_barricade',
    label: 'Procession route map highlighting intersections, bottlenecks, and dispersal zones',
    appliesTo: ['permission_planning', 'emergency_access'],
    requiredWhen: 'public_road',
    whyItMatters: 'Coordinates public road safety and keeps cross-traffic emergency paths clear.',
  },
  {
    id: 'doc_medical_first_aid',
    label: 'Standby first-aid booth, drinking water, ambulance tie-up, and nearest hospital list',
    appliesTo: ['crowd_fire_safety', 'emergency_access'],
    requiredWhen: 'large_crowd',
    whyItMatters: 'Reduces response time for heatstroke, fainting, and crowd-crush injuries.',
  },
  {
    id: 'doc_accessibility_plan',
    label: 'Step-free entry/exit ramp, wheelchair refuge area, and visual/audio emergency signage plan',
    appliesTo: ['crowd_fire_safety', 'emergency_access'],
    requiredWhen: 'always',
    whyItMatters: 'Ensures persons with disabilities, elders, and families can evacuate safely.',
  },
  {
    id: 'doc_complaint_observation',
    label: 'Safe, factual observation summary (date, time, venue area, hazard type — no personal IDs)',
    appliesTo: ['safety_complaint'],
    requiredWhen: 'always',
    whyItMatters: 'Gives officials actionable facts without risking bystander safety or oversharing personal data.',
  },
  {
    id: 'doc_complaint_exit_check',
    label: 'Note of specific blocked gate, missing signage, or obscured fire lane (observed from safe distance)',
    appliesTo: ['safety_complaint'],
    requiredWhen: 'always',
    whyItMatters: 'Allows inspectors to pinpoint and clear the hazard rapidly.',
  },
  {
    id: 'doc_complaint_permit_query',
    label: 'Publicly displayed notice details (organizer banner name, approved date/time if posted)',
    appliesTo: ['safety_complaint'],
    requiredWhen: 'always',
    whyItMatters: 'Helps police/municipal desks verify whether an active permission covers the event.',
  },
]);

export const SAFETY_READINESS_CHECKS = Object.freeze([
  {
    id: 'safe_separate_ingress_egress',
    category: 'Crowd Flow',
    label: 'Separate entry (ingress) and exit (egress) routes with outward-opening unlocked gates',
  },
  {
    id: 'safe_barricade_queue',
    category: 'Crowd Flow',
    label: 'Regulated queuing (serpentine barricades) with break-away/release points for surges',
  },
  {
    id: 'safe_fire_lane_clear',
    category: 'Emergency Access',
    label: 'Unobstructed fire-tender & ambulance lane kept clear of stalls, ropes, and parked vehicles',
  },
  {
    id: 'safe_illuminated_exits',
    category: 'Emergency Access',
    label: 'Backup emergency lighting and high-contrast multilingual exit signage visible in smoke/dark',
  },
  {
    id: 'safe_pa_rumor_control',
    category: 'Communication',
    label: 'Independent battery-backed PA system ready to issue calm announcements and counter rumours',
  },
  {
    id: 'safe_medical_hydration',
    category: 'Medical',
    label: 'Drinking water points, shade/ventilation, and marked first-aid stations near high-density zones',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    stage: 1,
    title: 'Map Venue & Competent Authority',
    detail: 'Confirm whether your venue falls under Police Commissionerate or DM/ADM jurisdiction, plus the specific municipal body and fire office.',
  },
  {
    stage: 2,
    title: 'Draft Safety, Access & Noise Plan',
    detail: 'Prepare scaled site layout, fire/ambulance corridor map, capacity limit, PA time compliance (before 10 PM outdoor), and accessibility access.',
  },
  {
    stage: 3,
    title: 'Apply Through Official Channels',
    detail: 'Submit applications to the official Municipal, Fire, and Police offices directly (never through unofficial brokers). Save official acknowledgement receipts.',
  },
  {
    stage: 4,
    title: 'Pre-Event Inspection & Unified Command Setup',
    detail: 'Verify temporary stage stability, electrical isolation, unlocked exits, signage, and volunteer briefing before gates open.',
  },
  {
    stage: 5,
    title: 'Active Monitoring & Rapid Escalation',
    detail: 'Monitor crowd density throughout ingress, peak, and egress. If crush, fire, or collapse risk emerges, call 112 / 101 / 108 immediately.',
  },
  {
    stage: 6,
    title: 'Post-Event Debrief / Formal Complaint Follow-Up',
    detail: 'For organizers: clear debris and restore public access. For residents raising concerns: retain acknowledgement numbers for municipal/state escalation.',
  },
]);

export const STATUS_DECODER = Object.freeze([
  {
    code: 'VERIFIED',
    badge: '[VERIFIED]',
    meaning: 'Official HTTPS .gov.in/.nic.in source reviewed within the last 180 days. Still confirm local circulars before taking action.',
  },
  {
    code: 'OUTDATED',
    badge: '[OUTDATED]',
    meaning: 'Source verification is older than 180 days. Rules, portals, or fee schedules may have changed — re-verify directly on the official site.',
  },
  {
    code: 'CONFLICT',
    badge: '[CONFLICT]',
    meaning: 'Different authorities (e.g., Commissionerate vs DM, or Police vs Municipal circular) publish differing steps or notice periods.',
  },
  {
    code: 'INCOMPLETE',
    badge: '[INCOMPLETE]',
    meaning: 'Local rules for this State/UT or municipality are not yet profiled here. Do not assume another state’s fees or rules apply.',
  },
  {
    code: 'UNAVAILABLE',
    badge: '[UNAVAILABLE]',
    meaning: 'Official circular or schedule is only offline or unreachable. This guide never invents missing values.',
  },
  {
    code: 'OFFLINE',
    badge: '[OFFLINE]',
    meaning: 'Browser appears offline. Local guidance stays usable, but external official links require an internet connection.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    level: 'Immediate Life-Safety Emergency',
    channel: 'ERSS 112 / Police 100 / Fire 101 / Ambulance 108',
    when: 'Active stampede, crowd crush, fire, smoke, structural collapse, or serious injury.',
    sourceUrl: 'https://112.gov.in/',
    warning: 'Never wait for an online grievance portal during an active danger.',
  },
  {
    step: 2,
    level: 'On-Site Control Room / Local Station & Municipal Desk',
    channel: 'Venue Unified Command, Local Police Station, or Municipal Ward Office',
    when: 'Non-active hazards: blocked exits, missing signage, excessive noise, or unverified permit.',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    warning: 'Document safely from a public area; do not confront crowds or enter restricted hazards.',
  },
  {
    step: 3,
    level: 'District Administration / DDMA / State Portal',
    channel: 'District Magistrate / Collector, Police Commissionerate Grievance Cell, or State Portal (e.g. Aaple Sarkar)',
    when: 'Unresolved safety lapse, repeated violations, or lack of written response to a prior complaint.',
    sourceUrl: 'https://grievances.maharashtra.gov.in/',
    warning: 'Attach only factual summaries and prior acknowledgement dates — avoid oversharing sensitive IDs.',
  },
  {
    step: 4,
    level: 'Central / Statutory Oversight & Legal Aid',
    channel: 'CPGRAMS (pgportal.gov.in) or NALSA / SLSA / DLSA Legal Aid',
    when: 'Systemic administrative failure or need for free legal guidance regarding public-safety duties.',
    sourceUrl: 'https://pgportal.gov.in/',
    warning: 'CPGRAMS handles administrative grievances only, not live dispatch or emergency rescue.',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Outdated or broken official URL' },
  { id: 'authority_change', label: 'Authority or Commissionerate jurisdiction change' },
  { id: 'rule_version', label: 'Updated safety rule / circular version' },
  { id: 'conflicting_guidance', label: 'Conflicting local vs state procedure' },
  { id: 'accessibility_issue', label: 'Accessibility or screen-reader issue' },
  { id: 'privacy_concern', label: 'Privacy or data-minimization concern' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Commissionerate System',
    definition: 'Urban policing structure where a Police Commissioner exercises specified licensing, assembly, and public-order powers instead of the District Magistrate.',
  },
  {
    term: 'Ingress / Circulation / Egress',
    definition: 'The three NDMA crowd-management phases: arriving/entering (ingress), moving inside the venue (circulation), and safely dispersing/exiting (egress).',
  },
  {
    term: 'Fire Lane / Emergency Access Corridor',
    definition: 'A continuously unobstructed path wide enough for fire tenders and ambulances to reach the venue and exit without reversing through crowds.',
  },
  {
    term: 'Silence Zone',
    definition: 'An area of at least 100 metres around hospitals, educational institutions, courts, or notified places under Noise Pollution Rules, 2000.',
  },
  {
    term: 'Fire NOC',
    definition: 'No Objection Certificate issued by the jurisdictional Fire & Emergency Services department confirming fire-prevention compliance.',
  },
  {
    term: 'Unified Command Room',
    definition: 'A shared coordination desk linking police, fire, medical, municipal officials, and organizers during high-footfall public events.',
  },
]);
