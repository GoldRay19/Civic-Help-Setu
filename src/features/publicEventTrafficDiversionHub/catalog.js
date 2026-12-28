/**
 * Curated catalog for Public Event Permission and Temporary Traffic Diversion
 * Information Hub (#6959).
 *
 * Every official URL below is a clean HTTPS `.gov.in` or `.nic.in` reference
 * already present in repository datasets. Records with imperfect, historical,
 * conflicting, or unavailable details are labeled transparently and must never
 * be read as live traffic clearance, legal advice, or approval guarantees.
 */

export const HUB_RULE_VERSION = '2026.12.2';

export const HUB_LAST_REVIEWED_AT = '2026-12-28';

export const EMERGENCY_CONTACTS = Object.freeze([
  { number: '112', label: 'National Emergency Response Support System (ERSS)' },
  { number: '100', label: 'Police Control Room' },
  { number: '101', label: 'Fire and Rescue Services' },
  { number: '108', label: 'Emergency Ambulance Service' },
]);

export const LEGAL_AID_HELPLINE = Object.freeze({
  number: '15100',
  label: 'NALSA Free Legal Services Helpline (verify availability locally)',
  url: 'https://nalsa.gov.in/',
});

export const JURISDICTION_TIERS = Object.freeze([
  {
    id: 'central',
    label: 'Central Government',
    shortLabel: 'Central',
    description:
      'Constitutional framework, central statutes, noise-pollution standards, National Highway corridor coordination, and national crowd-safety guidance.',
    keyDifference:
      'Sets baseline laws and technical frameworks. Usually does NOT issue local street-event or neighbourhood procession permits directly, except on National Highways or centrally controlled premises.',
    typicalRoles: [
      'Legislative / constitutional framing (Article 19(1)(b) & 19(3))',
      'Environment & noise rules under Environment (Protection) Act, 1986',
      'National Highway right-of-way coordination (MoRTH / highway authority)',
      'National mass-gathering safety guidance (NDMA) and central grievance intake (CPGRAMS)',
    ],
  },
  {
    id: 'state',
    label: 'State / Union Territory',
    shortLabel: 'State / UT',
    description:
      'State Police Acts, Commissionerate traffic-police powers, State Pollution Control Boards, Fire & Emergency Services, and state motor-vehicle/transport rules.',
    keyDifference:
      'In Police Commissionerate cities (e.g., Delhi, Mumbai, Bengaluru), the Police Commissioner or Traffic Police wing handles event & diversion permissions. Rules, fees, and notice periods vary sharply by state.',
    typicalRoles: [
      'Law-and-order permission for rallies, processions, and large public gatherings',
      'Temporary traffic diversion, no-parking, and carriageway closure orders',
      'State fire-safety NOC for temporary pandals, stages, or enclosed crowds',
      'State PCB noise-limit implementation and silence-zone restrictions',
    ],
  },
  {
    id: 'district',
    label: 'District Administration',
    shortLabel: 'District',
    description:
      'District Magistrate / Collector, Sub-Divisional Magistrate (SDM), Superintendent of Police (SP), and District Disaster Management Authority (DDMA).',
    keyDifference:
      'Outside Commissionerate cities, the District Magistrate and SP generally coordinate multi-agency NOCs, prohibitory/assembly orders, and district-level traffic closure notifications.',
    typicalRoles: [
      'Issuing or reviewing public-order and road-closure orders in non-commissionerate areas',
      'Coordinating police, health, fire, PWD, and local-body inputs',
      'Receiving appeals or written queries when local permissions conflict or stall',
      'DDMA oversight for high-density gatherings, extreme weather, or evacuation plans',
    ],
  },
  {
    id: 'local',
    label: 'Local Body (ULB / Panchayat)',
    shortLabel: 'Local Body',
    description:
      'Municipal corporations, municipalities, cantonment boards, ward offices, or Gram Panchayats managing parks, grounds, streets, sanitation, and temporary structures.',
    keyDifference:
      'Controls civic land/venue booking, temporary stall/hoarding permissions, waste-disposal obligations, street-light/barricade clearances, and municipal road-use conditions. Never replaces police or traffic approval.',
    typicalRoles: [
      'Ground, park, community hall, or civic-plaza reservation and usage NOC',
      'Temporary stage, tent, banner, food-stall, and sanitation/waste conditions',
      'Local-road utility and post-event restoration deposits or inspections',
      'Ward-level civic grievance handling for noise, blockage, or uncleaned venues',
    ],
  },
]);

export const GEOGRAPHY_PROFILES = Object.freeze([
  {
    id: 'general-india',
    label: 'General India (All Tiers Overview)',
    governanceModel: 'varies',
    stateLabel: 'India (National & Multi-State Baseline)',
    commissionerateNote:
      'Confirm whether your city uses a Police Commissionerate system or a District Magistrate / Superintendent of Police system.',
    leadTimeNote:
      'Lead times differ widely across states and municipalities—often days to several weeks before the event. Always verify the current local circular.',
  },
  {
    id: 'delhi',
    label: 'Delhi (NCT) — Commissionerate & MCD',
    governanceModel: 'commissionerate',
    stateLabel: 'National Capital Territory of Delhi',
    commissionerateNote:
      'Delhi Police licensing and local police stations handle public event/procession clearance; Municipal Corporation of Delhi (MCD) handles municipal parks, grounds, and civic NOCs.',
    leadTimeNote:
      'Multi-agency clearances (Police, Traffic, Fire, MCD, Land-owning agency) may require separate submissions. Confirm exact cutoff days directly on official portals.',
  },
  {
    id: 'maharashtra-mumbai',
    label: 'Maharashtra (Mumbai) — Commissionerate & BMC',
    governanceModel: 'commissionerate',
    stateLabel: 'Mumbai, Maharashtra',
    commissionerateNote:
      'Mumbai Police and Mumbai Traffic Police issue separate assembly and traffic-diversion NOCs; BMC (MCGM) ward offices manage civic grounds, temporary structures, and cleanliness conditions.',
    leadTimeNote:
      'Check ward-level and Traffic Police notice windows separately, especially during festival seasons or near major arterial roads.',
  },
  {
    id: 'goa-north',
    label: 'Goa (North Goa) — District Magistrate & Goa Police',
    governanceModel: 'district_magistrate',
    stateLabel: 'North Goa, Goa',
    commissionerateNote:
      'Goa uses a District Magistrate + Goa Police model. Historical notices show District Magistrate North Goa and Goa Police issuing event-specific road closure and diversion orders separately.',
    leadTimeNote:
      'Event-specific diversion notices may be published shortly before race/event days and typically specify end conditions rather than guaranteed reopening times.',
  },
  {
    id: 'karnataka-bengaluru',
    label: 'Karnataka (Bengaluru) — Commissionerate & BBMP',
    governanceModel: 'commissionerate',
    stateLabel: 'Bengaluru, Karnataka',
    commissionerateNote:
      'Bengaluru City Police handle public gathering/sound and traffic coordination; BBMP oversees municipal grounds, parks, and civic restoration terms.',
    leadTimeNote:
      'Confirm whether venue land belongs to BBMP, another civic body, or a private/institutional owner before submitting police requests.',
  },
  {
    id: 'tamilnadu-chennai',
    label: 'Tamil Nadu (Chennai) — GCC & State Police',
    governanceModel: 'commissionerate',
    stateLabel: 'Chennai, Tamil Nadu',
    commissionerateNote:
      'Greater Chennai Corporation (GCC) handles civic parks, halls, and ground bookings; city police/traffic authorities handle gathering, loudspeaker, and road-use clearances.',
    leadTimeNote:
      'Booking a municipal venue does NOT grant road-closure, loudspeaker, or procession permission.',
  },
]);

export const EVENT_TYPES = Object.freeze([
  {
    id: 'neighbourhood-cultural',
    label: 'Neighbourhood cultural / community event',
    summary: 'Local festival, housing-society outreach, or ward-level gathering.',
    defaultRoadImpact: 'none',
    needsTrafficReview: false,
  },
  {
    id: 'public-rally-procession',
    label: 'Public meeting, rally, or procession',
    summary: 'Peaceful assembly, march, or moving procession on public streets.',
    defaultRoadImpact: 'partial',
    needsTrafficReview: true,
  },
  {
    id: 'road-race-marathon',
    label: 'Road race, marathon, or cycling event',
    summary: 'Timed event using public carriageways or coastal/arterial routes.',
    defaultRoadImpact: 'full',
    needsTrafficReview: true,
  },
  {
    id: 'street-festival-fair',
    label: 'Street fair, exhibition, or market event',
    summary: 'Temporary stalls, footfall management, and curbside restrictions.',
    defaultRoadImpact: 'partial',
    needsTrafficReview: true,
  },
  {
    id: 'temporary-stage-filming',
    label: 'Temporary stage, shoot, or public installation',
    summary: 'Rigging, lighting, temporary barriers, or short-duration filming.',
    defaultRoadImpact: 'partial',
    needsTrafficReview: true,
  },
]);

export const CROWD_SCALES = Object.freeze([
  { id: 'small', label: 'Small (under 100 people)', elevatedRisk: false },
  { id: 'medium', label: 'Medium (100 to 1,000 people)', elevatedRisk: true },
  { id: 'large', label: 'Large (over 1,000 people)', elevatedRisk: true },
]);

export const ROAD_IMPACT_OPTIONS = Object.freeze([
  { id: 'none', label: 'No public road impact (enclosed/off-street venue)' },
  { id: 'partial', label: 'Partial lane / curbside / short crossing restriction' },
  { id: 'full', label: 'Full road closure or multi-junction diversion' },
]);

export const ROAD_OWNER_OPTIONS = Object.freeze([
  { id: 'municipal', label: 'Municipal / Local Body road or park lane' },
  { id: 'state_highway', label: 'State Highway / PWD / Arterial city road' },
  { id: 'national_highway', label: 'National Highway (NH) or centrally managed stretch' },
  { id: 'unknown', label: 'Not sure who maintains the road' },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage-precheck',
    step: 1,
    title: 'Pre-Application & Authority Check',
    summary:
      'Confirm the land/road owner, governing police model (Commissionerate vs. District Magistrate), and whether the date overlaps with exams, elections, or peak traffic orders.',
    doesNotMean: 'Does not reserve a date, route, or venue.',
  },
  {
    id: 'stage-venue-noc',
    step: 2,
    title: 'Venue, Land-Owner & Civic Body NOC',
    summary:
      'Obtain written permission from the managing municipality, park authority, or private property owner, including sanitation, waste, and accessibility terms.',
    doesNotMean: 'Venue booking alone does NOT authorise road closures or loudspeakers.',
  },
  {
    id: 'stage-multi-agency',
    step: 3,
    title: 'Police, Traffic, Fire & Sound Scrutiny',
    summary:
      'Submit route/site schematics, crowd-safety arrangements, emergency corridor access, and sound-limit undertakings to the competent police, traffic, and fire offices.',
    doesNotMean: 'An application receipt or diary number is NOT a granted permission.',
  },
  {
    id: 'stage-order-issued',
    step: 4,
    title: 'Conditional Permission / Traffic Diversion Order',
    summary:
      'If approved, verify every condition in writing: exact hours, endpoints, one-way diversion order, emergency-vehicle lane rules, noise ceiling, and event-day contact officer.',
    doesNotMean: 'Civic Help Setu cannot confirm, alter, or expedite official orders.',
  },
  {
    id: 'stage-event-restoration',
    step: 5,
    title: 'Event-Day Compliance & Post-Event Restoration',
    summary:
      'Keep emergency access unobstructed, share only verified authority notices, remove barricades/signage promptly, and retain restoration receipts if a deposit applies.',
    doesNotMean: 'Do not assume a road reopens automatically at a fixed time unless the order states it.',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    id: 'not_submitted',
    label: 'Not Submitted',
    meaning: 'You are still preparing documents or verifying which office holds jurisdiction.',
    nextStep: 'Complete the authority check and prepare required site/route notes before approaching the desk.',
    isApproval: false,
  },
  {
    id: 'pending_scrutiny',
    label: 'Pending / Under Scrutiny',
    meaning: 'An office received your request and may be awaiting reports from traffic, fire, or local police stations.',
    nextStep: 'Keep your dated acknowledgement and politely check status through the official desk or portal.',
    isApproval: false,
  },
  {
    id: 'query_raised',
    label: 'Query Raised / Incomplete',
    meaning: 'The authority flagged missing documents, unclear route endpoints, or unconfirmed land-owner consent.',
    nextStep: 'Reply in writing to the specific deficiency listed and keep a copy of what you submitted.',
    isApproval: false,
  },
  {
    id: 'approved_conditional',
    label: 'Approved with Conditions',
    meaning: 'Written permission has been issued subject to stated hours, route limits, noise ceilings, and safety duties.',
    nextStep: 'Read every condition carefully—breaching time, sound, or emergency-lane terms can void permission.',
    isApproval: true,
  },
  {
    id: 'refused_modified',
    label: 'Refused / Route Modified',
    meaning: 'Permission was denied or narrowed (e.g., shorter hours or alternate route) due to traffic, safety, or public-order reasons.',
    nextStep: 'Request the decision and exact rule/order in writing before deciding whether to revise or escalate.',
    isApproval: false,
  },
  {
    id: 'superseded_expired',
    label: 'Superseded / Historical Order',
    meaning: 'A newer notification replaced this order, or the event date has passed.',
    nextStep: 'Never circulate a superseded or past diversion notice as current guidance.',
    isApproval: false,
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'central-constitution-art19',
    title: 'Constitution of India — Article 19(1)(b) & 19(3) (Peaceful Assembly)',
    authority: 'Legislative Department, Ministry of Law and Justice',
    tier: 'central',
    geography: 'India (All States & UTs)',
    geographyProfile: 'general-india',
    ruleVersion: 'COI-Art19-Baseline-2026',
    sourceUrl: 'https://legislative.gov.in/constitution-of-india/',
    lastVerifiedAt: '2026-12-10',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Establishes the constitutional right to assemble peaceably without arms, subject to reasonable restrictions under law.',
  },
  {
    id: 'central-indiacode',
    title: 'India Code — Central Acts & Current Statutory Text',
    authority: 'Legislative Department, Government of India',
    tier: 'central',
    geography: 'India (All States & UTs)',
    geographyProfile: 'general-india',
    ruleVersion: 'IndiaCode-Index-2026',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-10',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Reference repository for criminal procedure, motor-vehicle regulation, and environmental statutes. Verify state amendments separately.',
  },
  {
    id: 'central-moef-noise',
    title: 'Noise Pollution (Regulation and Control) Rules Framework',
    authority: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    tier: 'central',
    geography: 'India (enforced via State PCBs & designated authorities)',
    geographyProfile: 'general-india',
    ruleVersion: 'NoiseRules-2000-Ref',
    sourceUrl: 'https://moef.gov.in/',
    lastVerifiedAt: '2026-12-15',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Check local authority orders for loudspeaker cutoff times, silence zones (hospitals, schools, courts), and festive-day exemptions.',
  },
  {
    id: 'central-cpcb',
    title: 'Central Pollution Control Board — Environmental & Noise Standards',
    authority: 'Central Pollution Control Board (CPCB)',
    tier: 'central',
    geography: 'India (technical baseline)',
    geographyProfile: 'general-india',
    ruleVersion: 'CPCB-Portal-2026',
    sourceUrl: 'https://cpcb.nic.in/',
    lastVerifiedAt: '2026-12-15',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Publishes technical ambient-noise standards; state boards and local police enforce event-day compliance.',
  },
  {
    id: 'central-ndma-crowd',
    title: 'Mass-Gathering & Crowd Safety Framework',
    authority: 'National Disaster Management Authority (NDMA)',
    tier: 'central',
    geography: 'India (advisory framework)',
    geographyProfile: 'general-india',
    ruleVersion: 'NDMA-Guidance-2026',
    sourceUrl: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-12-18',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Guidance for crowd capacity, exits, medical posts, signage, and emergency coordination; not a permit portal.',
  },
  {
    id: 'central-morth-nh',
    title: 'National Highway Road-Use & Safety Authority Portal',
    authority: 'Ministry of Road Transport and Highways (MoRTH)',
    tier: 'central',
    geography: 'National Highway corridors across India',
    geographyProfile: 'general-india',
    ruleVersion: 'MoRTH-NH-Ref-2026',
    sourceUrl: 'https://morth.nic.in/',
    lastVerifiedAt: '2026-12-18',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Events affecting National Highways require coordination with highway authorities in addition to district/state police.',
  },
  {
    id: 'central-mha',
    title: 'Public Order & Emergency Response Framework (ERSS 112)',
    authority: 'Ministry of Home Affairs (MHA)',
    tier: 'central',
    geography: 'India',
    geographyProfile: 'general-india',
    ruleVersion: 'MHA-PublicOrder-2026',
    sourceUrl: 'https://www.mha.gov.in/',
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Central policy portal; operational event permissions are handled by State Police / Commissionerates / District Magistrates.',
  },
  {
    id: 'central-cpgrams',
    title: 'CPGRAMS — Central Public Grievance Redressal Portal',
    authority: 'DARPG, Government of India',
    tier: 'central',
    geography: 'India (central ministries & participating states)',
    geographyProfile: 'general-india',
    ruleVersion: 'CPGRAMS-2026',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Use for formal administrative grievances if a participating office fails to respond—not for live event emergencies or instant approvals.',
  },
  {
    id: 'central-nalsa',
    title: 'National Legal Services Authority (Free Legal Aid & DLSA)',
    authority: 'NALSA',
    tier: 'central',
    geography: 'India (District Legal Services Authorities)',
    geographyProfile: 'general-india',
    ruleVersion: 'NALSA-2026',
    sourceUrl: 'https://nalsa.gov.in/',
    lastVerifiedAt: '2026-12-10',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Connects eligible residents with legal advice when an event restriction or order may warrant legal review.',
  },
  {
    id: 'state-delhi-police',
    title: 'Delhi Police — Event Licensing & Public Gathering Portal',
    authority: 'Delhi Police',
    tier: 'state',
    geography: 'NCT of Delhi',
    geographyProfile: 'delhi',
    ruleVersion: 'DP-Portal-2026',
    sourceUrl: 'https://delhipolice.gov.in/',
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Check current licensing unit, local police station, and Delhi Traffic Police advisories before finalising any event date or route.',
  },
  {
    id: 'state-mumbai-police',
    title: 'Mumbai Police — Public Assembly & Procession Information',
    authority: 'Mumbai Police',
    tier: 'state',
    geography: 'Greater Mumbai, Maharashtra',
    geographyProfile: 'maharashtra-mumbai',
    ruleVersion: 'MP-Portal-2026',
    sourceUrl: 'https://mumbaipolice.gov.in/',
    lastVerifiedAt: '2026-12-18',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Separate NOCs may apply for stage/loudspeaker use and moving processions. Confirm ward-station submission rules.',
  },
  {
    id: 'state-mumbai-traffic',
    title: 'Mumbai Traffic Police — Traffic Diversion & Road-Use Coordination',
    authority: 'Mumbai Traffic Police',
    tier: 'state',
    geography: 'Greater Mumbai, Maharashtra',
    geographyProfile: 'maharashtra-mumbai',
    ruleVersion: 'MTP-Diversion-2026',
    sourceUrl: 'https://trafficpolicemumbai.maharashtra.gov.in/',
    lastVerifiedAt: '2026-12-18',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Verify official traffic advisories and diversion orders directly. This hub does not display live closures.',
  },
  {
    id: 'state-goa-police',
    title: 'Goa Police Directory (Control Room 112)',
    authority: 'Goa Police, Government of Goa',
    tier: 'state',
    geography: 'Goa',
    geographyProfile: 'goa-north',
    ruleVersion: 'GoaPolice-Dir-2026',
    sourceUrl: 'https://www.goa.gov.in/department/goa-police/',
    lastVerifiedAt: '2026-12-27',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Directory check date recorded; individual event notice publication/effective dates must be verified per order.',
  },
  {
    id: 'state-goa-ironman-pdf',
    title: 'Historical Reference: Goa Police Traffic Diversion PDF (Ribandar Causeway, 8 Oct 2023)',
    authority: 'Goa Police',
    tier: 'state',
    geography: 'Ribandar–Panaji, Goa',
    geographyProfile: 'goa-north',
    ruleVersion: 'Goa-Diversion-2023-1093',
    sourceUrl: 'https://www.goa.gov.in/wp-content/uploads/2023/10/TRAFFIC-DIVERSION.pdf',
    lastVerifiedAt: '2023-10-06',
    maxAgeDays: 1,
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    notes:
      'Historical 2023 order (DI/NB/PN/SF/GD/2023/1093) illustrating one-way diversion format and emergency access language. Do NOT use as an active diversion notice.',
  },
  {
    id: 'state-bengaluru-police',
    title: 'Bengaluru City Police Portal',
    authority: 'Bengaluru City Police',
    tier: 'state',
    geography: 'Bengaluru Urban, Karnataka',
    geographyProfile: 'karnataka-bengaluru',
    ruleVersion: 'BCP-Portal-2026',
    sourceUrl: 'https://bangalurupolice.gov.in/',
    lastVerifiedAt: '2026-12-16',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Check city police and Bengaluru Traffic Police guidance separately for public gatherings and arterial closures.',
  },
  {
    id: 'district-north-goa-triathlon',
    title: 'Historical Reference: District Magistrate North Goa Road Closure Notice (Triathlon, Nov 2023)',
    authority: 'District Magistrate, North Goa',
    tier: 'district',
    geography: 'Miramar–Caranzalem, North Goa',
    geographyProfile: 'goa-north',
    ruleVersion: 'NorthGoa-Triathlon-2023-v1',
    sourceUrl: 'https://dip.goa.gov.in/road-closure-for-triathlon-event/',
    lastVerifiedAt: '2023-11-03',
    maxAgeDays: 1,
    freshnessState: 'outdated',
    dataKind: 'official_reference',
    notes:
      'Historical example showing how District Magistrates publish closure endpoints, resident access lanes, and ambulance/fire exemptions without fixed reopening times.',
  },
  {
    id: 'district-sample-conflicting',
    title: 'Illustrative Case: Conflicting Road-Reopening Time Notices (Demo)',
    authority: 'Sample District Office (Illustrative Only)',
    tier: 'district',
    geography: 'Illustrative district scenario',
    geographyProfile: 'general-india',
    ruleVersion: 'Demo-Conflict-v1',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 30,
    freshnessState: 'conflicting',
    dataKind: 'illustrative_demo',
    conflictNote:
      'Two illustrative notices disagree on end time (18:00 vs. "until event ends"). Route details are withheld until the issuing office confirms the latest signed order.',
    notes:
      'Demonstrates how Civic Help Setu surfaces conflicting authority notices transparently instead of guessing.',
  },
  {
    id: 'district-sample-unavailable',
    title: 'Illustrative Case: Temporarily Unavailable District Circular (Demo)',
    authority: 'Sample District Magistrate Office (Illustrative Only)',
    tier: 'district',
    geography: 'Illustrative district scenario',
    geographyProfile: 'general-india',
    ruleVersion: 'Demo-Unavailable-v1',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-01',
    maxAgeDays: 30,
    freshnessState: 'unavailable',
    dataKind: 'illustrative_demo',
    availabilityNote:
      'Original PDF circular could not be retrieved during scheduled review. Do not infer approval deadlines; confirm directly with the District Collectorate desk.',
    notes:
      'Demonstrates transparent fallback when an official document is offline or moved.',
  },
  {
    id: 'local-mcd',
    title: 'Municipal Corporation of Delhi — Civic Grounds & Public Space Portal',
    authority: 'Municipal Corporation of Delhi (MCD)',
    tier: 'local',
    geography: 'MCD Jurisdiction, NCT of Delhi',
    geographyProfile: 'delhi',
    ruleVersion: 'MCD-Portal-2026',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Park/ground booking, temporary stall, and sanitation conditions only. Separate police/traffic/fire clearances may still be required.',
  },
  {
    id: 'local-bmc',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM) Portal',
    authority: 'Brihanmumbai Municipal Corporation',
    tier: 'local',
    geography: 'Greater Mumbai, Maharashtra',
    geographyProfile: 'maharashtra-mumbai',
    ruleVersion: 'BMC-Portal-2026',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Verify ward-specific booking procedures, temporary structure conditions, and waste-disposal obligations.',
  },
  {
    id: 'local-bbmp',
    title: 'BBMP Civic Services & Municipal Land Portal',
    authority: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    tier: 'local',
    geography: 'Bengaluru, Karnataka',
    geographyProfile: 'karnataka-bengaluru',
    ruleVersion: 'BBMP-Portal-2026',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Local-body portal for civic ground/road-use terms; confirm exact current circular before paying any fee or deposit.',
  },
  {
    id: 'local-gcc',
    title: 'Greater Chennai Corporation — Civic Booking & Services',
    authority: 'Greater Chennai Corporation (GCC)',
    tier: 'local',
    geography: 'Chennai, Tamil Nadu',
    geographyProfile: 'tamilnadu-chennai',
    ruleVersion: 'GCC-Portal-2026',
    sourceUrl: 'https://chennaicorporation.gov.in/',
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    freshnessState: 'verified',
    dataKind: 'official_reference',
    notes:
      'Booking a municipal venue does not grant traffic diversion or loudspeaker permission.',
  },
  {
    id: 'local-sample-incomplete',
    title: 'Illustrative Case: Ward Notice Missing Effective Dates (Demo)',
    authority: 'Sample Ward Office (Illustrative Only)',
    tier: 'local',
    geography: 'Illustrative ward scenario',
    geographyProfile: 'general-india',
    ruleVersion: 'Demo-Incomplete-v1',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-12',
    maxAgeDays: 30,
    freshnessState: 'incomplete',
    dataKind: 'illustrative_demo',
    availabilityNote:
      'Fee schedule and application lead-time fields are missing from the source notice. Treat as incomplete until confirmed at the ward office.',
    notes:
      'Demonstrates transparent disclosure of missing metadata.',
  },
]);

export const DOCUMENT_CHECKLIST_TEMPLATES = Object.freeze([
  {
    id: 'doc-event-brief',
    tier: 'local',
    stage: 'Pre-Application',
    priority: 'required',
    label: 'Written event brief (date, start/end window, event type, expected crowd range)',
    detail: 'Avoid putting personal Aadhaar, bank, or private home details in preliminary enquiry drafts.',
    when: () => true,
  },
  {
    id: 'doc-venue-consent',
    tier: 'local',
    stage: 'Venue NOC',
    priority: 'required',
    label: 'Land-owner / managing-authority consent or venue booking reference',
    detail: 'Confirm whether the park, ground, or street belongs to the ULB, PWD, highway authority, or a private owner.',
    when: () => true,
  },
  {
    id: 'doc-site-map',
    tier: 'state',
    stage: 'Multi-Agency Scrutiny',
    priority: 'required',
    label: 'Simple site layout or route schematic (entry/exit points, junctions, stage/stalls)',
    detail: 'Mark named roads and landmarks instead of sharing private GPS home coordinates.',
    when: () => true,
  },
  {
    id: 'doc-emergency-corridor',
    tier: 'state',
    stage: 'Multi-Agency Scrutiny',
    priority: 'required',
    label: 'Emergency vehicle access & ambulance/fire-lane plan',
    detail: 'Show how ambulances and fire engines pass unobstructed; prohibit stopping/parking on access lanes.',
    when: (intake) => intake.roadImpact !== 'none' || intake.crowdScale !== 'small',
  },
  {
    id: 'doc-diversion-proposal',
    tier: 'state',
    stage: 'Multi-Agency Scrutiny',
    priority: 'required',
    label: 'Proposed alternate traffic route, signage plan, and volunteer deployment list',
    detail: 'Only the competent traffic police / District Magistrate can approve a diversion order.',
    when: (intake) => intake.roadImpact !== 'none',
  },
  {
    id: 'doc-nh-coordination',
    tier: 'central',
    stage: 'Multi-Agency Scrutiny',
    priority: 'required',
    label: 'National Highway authority coordination note (corridor stretch & barricading safety)',
    detail: 'NH stretches require highway-authority coordination alongside district/state police.',
    when: (intake) => intake.roadOwner === 'national_highway',
  },
  {
    id: 'doc-sound-undertaking',
    tier: 'state',
    stage: 'Multi-Agency Scrutiny',
    priority: 'conditional',
    label: 'Amplified-sound / loudspeaker declaration (equipment count, hours, silence-zone check)',
    detail: 'Confirm local decibel ceilings and cutoff times under the Noise Pollution Rules.',
    when: (intake) => intake.usesAmplifiedSound,
  },
  {
    id: 'doc-fire-structure',
    tier: 'state',
    stage: 'Multi-Agency Scrutiny',
    priority: 'conditional',
    label: 'Temporary structure, electrical safety, and fire-extinguisher / NOC checklist',
    detail: 'Required where tents, pandals, rigging, generators, or cooking/flammable materials are used.',
    when: (intake) => intake.hasTempStructures,
  },
  {
    id: 'doc-crowd-medical',
    tier: 'district',
    stage: 'Multi-Agency Scrutiny',
    priority: 'conditional',
    label: 'Crowd-management, drinking water, step-free access, and first-aid post plan',
    detail: 'Recommended for medium and large gatherings using NDMA mass-gathering safety guidance.',
    when: (intake) => intake.crowdScale !== 'small',
  },
  {
    id: 'doc-sanitation-restore',
    tier: 'local',
    stage: 'Restoration',
    priority: 'optional',
    label: 'Waste segregation, post-event cleaning, and road/ground restoration plan',
    detail: 'Helps avoid municipal restoration penalties or delayed deposit refunds.',
    when: () => true,
  },
  {
    id: 'doc-acknowledgement-log',
    tier: 'district',
    stage: 'Tracking',
    priority: 'required',
    label: 'Retain dated acknowledgements, written queries, and final signed orders privately',
    detail: 'Store originals safely off shared devices. Do NOT upload them into Civic Help Setu.',
    when: () => true,
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_link', label: 'Broken or redirected official government URL' },
  { id: 'outdated_rule', label: 'Outdated rule version, deadline, or notice status' },
  { id: 'conflicting_authority', label: 'Conflicting authority or wrong jurisdiction tier' },
  { id: 'missing_local_rule', label: 'Missing state/district/local-body reference' },
  { id: 'wrong_diversion_notice', label: 'Incorrect or expired traffic diversion summary' },
]);

export const ESCALATION_PATHS = Object.freeze([
  {
    id: 'esc-written-reasons',
    tier: 'local',
    title: 'Request Written Reasons & Exact Rule Cited',
    when: 'Your application is stalled, narrowed, or refused verbally.',
    action:
      'Politely request the decision, specific reasons, and the exact rule or order relied upon in writing. Keep the stamped acknowledgement.',
    safetyNote: 'Civic Help Setu cannot adjudicate or overturn an authority decision.',
  },
  {
    id: 'esc-senior-officer',
    tier: 'district',
    title: 'Escalate to Senior Officer / District Magistrate / Commissionerate',
    when: 'Conflicting instructions between local offices or unanswered submission beyond stated windows.',
    action:
      'Send a factual written follow-up attaching earlier acknowledgement dates (keep personal identifiers minimal) to the next supervisory desk.',
    safetyNote: 'Follow published grievance timelines; avoid repeated informal messaging.',
  },
  {
    id: 'esc-cpgrams',
    tier: 'central',
    title: 'Official Grievance Portal (CPGRAMS / State Portal)',
    when: 'Administrative delay persists with no written response from a participating department.',
    action:
      'Submit through the official government grievance portal (CPGRAMS or your state portal) using factual timelines only.',
    url: 'https://pgportal.gov.in/',
    safetyNote: 'Not for urgent event-day closures, safety risks, or instant permit approvals.',
  },
  {
    id: 'esc-legal-aid',
    tier: 'central',
    title: 'District Legal Services Authority (DLSA) / Legal Counsel',
    when: 'A restriction appears unlawful, discriminatory, or raises constitutional Assembly concerns.',
    action:
      'Consult a qualified lawyer or approach your DLSA (national helpline 15100; confirm locally) to discuss lawful remedies.',
    url: 'https://nalsa.gov.in/',
    safetyNote: 'This hub provides navigation only—not legal advice or representation.',
  },
  {
    id: 'esc-emergency',
    tier: 'state',
    title: 'Immediate Safety / Blocked Emergency Lane',
    when: 'Someone is in immediate danger, a crowd turns unsafe, or an ambulance/fire vehicle is obstructed.',
    action:
      'Call 112 (ERSS), 100 (Police), 101 (Fire), or 108 (Ambulance) immediately and move to a safe location.',
    safetyNote: 'Civic Help Setu is NOT an emergency dispatch system.',
  },
]);

export const DEMO_SCENARIOS = Object.freeze([
  {
    id: 'normal',
    label: 'Default (All verified + labelled demos)',
    description: 'Shows verified official references alongside clearly marked historical and illustrative cases.',
  },
  {
    id: 'conflict_focus',
    label: 'Conflicting Notices View',
    description: 'Highlights how disagreeing orders suppress unverified route/time guidance.',
  },
  {
    id: 'outdated_unavailable',
    label: 'Outdated & Unavailable View',
    description: 'Surfaces historical/expired orders and offline official circulars transparently.',
  },
  {
    id: 'empty_state',
    label: 'Empty Filter Result (Test State)',
    description: 'Demonstrates safe empty-state guidance when no indexed records match the filters.',
  },
]);
