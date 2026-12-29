/**
 * @file catalog.js
 * @description Jurisdiction-aware official reference catalog, decision options,
 * process stages, evidence checklists, and freshness definitions for the
 * Air Pollution Grievance Evidence and Multi-Authority Routing System (#6883 / #6863).
 *
 * IMPORTANT:
 * - Information and navigation aid only — never submits complaints, replaces
 *   official authorities, offers legal determinations, or dispatches emergency help.
 * - `publishedDate` is intentionally `null` whenever a source webpage does not
 *   state a single canonical publication date. Do not fabricate dates, fees, or SLAs.
 * - `lastVerifiedDate` records the latest manual catalog verification entry.
 */

export const MODULE_META = Object.freeze({
  issueNumber: 6883,
  linkedBaselineIssue: 6863,
  routeSlug: 'air-pollution-grievance-routing',
  ruleVersion: '2026.12.28-r1',
  defaultReferenceDate: '2026-12-28',
  maxFreshnessAgeDays: 180,
  storagePolicy:
    'In-memory browser session state only. No cookies, no localStorage, no sessionStorage, no analytics, and no server upload.',
  scopeDisclaimer:
    'Civic Help Setu is an independent information and navigation aid. It is not a government service, legal determination, emergency dispatch system, or guarantee of eligibility, inspection, or outcome.',
  emergencyPhoneIndia: '112',
});

export const FRESHNESS_STATUSES = Object.freeze([
  'active',
  'stale',
  'conflicting',
  'expired',
  'unverified',
  'unavailable',
]);

export const FRESHNESS_META = Object.freeze({
  active: {
    label: 'Verified / Active',
    shortLabel: 'Active',
    description:
      'Reviewed within the current verification window with required authority, geography, HTTPS URL, and version metadata.',
  },
  stale: {
    label: 'Outdated — Re-verify',
    shortLabel: 'Stale',
    description:
      'Older than the 180-day review window. Confirm current links, offices, and notices directly on the issuing authority portal before acting.',
  },
  conflicting: {
    label: 'Conflicting Guidance — Link Withheld',
    shortLabel: 'Conflicting',
    description:
      'Two or more official references disagree or this entry is under maintainer review. Clickable action links are withheld until resolved.',
  },
  expired: {
    label: 'Expired Notice — Link Withheld',
    shortLabel: 'Expired',
    description:
      'The referenced notice or validity window has passed. Check the issuing authority portal for the current active notification.',
  },
  unverified: {
    label: 'Incomplete Metadata — Link Withheld',
    shortLabel: 'Unverified',
    description:
      'Required source metadata, URL validation, or date ordering failed verification checks. Do not rely on this entry as authoritative.',
  },
  unavailable: {
    label: 'Unavailable for Jurisdiction',
    shortLabel: 'Unavailable',
    description:
      'No verified jurisdiction-specific source is currently catalogued for this selection. Use the national directory fallback to locate your competent authority.',
  },
});

export const URGENCY_OPTIONS = Object.freeze([
  {
    id: 'no_immediate_danger',
    label: 'No immediate danger / non-emergency grievance',
    description: 'Ongoing smoke, dust, open burning, odour, or follow-up on a previously reported issue.',
  },
  {
    id: 'immediate_danger',
    label: 'Immediate health or safety danger right now',
    description: 'Visible toxic gas leak, active large fire, acute breathing distress, or hazardous plume.',
  },
  {
    id: 'unsure',
    label: 'Unsure whether the situation is safe',
    description: 'Take the safe emergency route first rather than pausing to prepare documentation.',
  },
]);

export const STATE_OPTIONS = Object.freeze([
  {
    id: 'delhi',
    label: 'Delhi (NCT)',
    regionType: 'union_territory',
    ncrEligible: true,
    ncrDefault: true,
    spcbSourceId: 'dpcc-main',
    note: 'NCT Delhi falls under DPCC at UT level, MCD/local body for municipal waste & dust, and CAQM regional directions for NCR.',
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra',
    regionType: 'state',
    ncrEligible: false,
    ncrDefault: false,
    spcbSourceId: 'mpcb-main',
    note: 'Statewide pollution regulation is handled by MPCB; municipal dust and open-burning enforcement varies by urban local body (e.g., BMC for Mumbai).',
  },
  {
    id: 'tamil_nadu',
    label: 'Tamil Nadu',
    regionType: 'state',
    ncrEligible: false,
    ncrDefault: false,
    spcbSourceId: 'tnpcb-main',
    note: 'TNPCB regulates industrial and statutory air pollution matters; local civic nuisance varies by corporation, municipality, or panchayat.',
  },
  {
    id: 'karnataka',
    label: 'Karnataka',
    regionType: 'state',
    ncrEligible: false,
    ncrDefault: false,
    spcbSourceId: 'kspcb-main',
    note: 'KSPCB handles state pollution compliance; municipal waste burning and local construction dust within Bengaluru involve BBMP.',
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh',
    regionType: 'state',
    ncrEligible: true,
    ncrDefault: false,
    spcbSourceId: 'uppcb-main',
    note: 'UPPCB applies statewide, while NCR districts in Uttar Pradesh also fall under CAQM regional air-quality directions.',
  },
  {
    id: 'haryana',
    label: 'Haryana',
    regionType: 'state',
    ncrEligible: true,
    ncrDefault: false,
    spcbSourceId: 'hspcb-main',
    note: 'HSPCB applies statewide, while NCR districts in Haryana also fall under CAQM regional air-quality directions.',
  },
  {
    id: 'west_bengal',
    label: 'West Bengal',
    regionType: 'state',
    ncrEligible: false,
    ncrDefault: false,
    spcbSourceId: 'wbpcb-main',
    note: 'WBPCB handles state air-pollution compliance; confirm local urban/rural body rules directly with your municipal office or block.',
  },
  {
    id: 'gujarat',
    label: 'Gujarat',
    regionType: 'state',
    ncrEligible: false,
    ncrDefault: false,
    spcbSourceId: 'gpcb-main',
    note: 'GPCB regulates industrial air pollution statewide; municipal dust and burning complaints depend on the concerned local body.',
  },
  {
    id: 'other_unknown',
    label: 'Other State / Union Territory / Unsure',
    regionType: 'fallback',
    ncrEligible: false,
    ncrDefault: false,
    spcbSourceId: null,
    note: 'No state-specific SPCB/PCC portal is catalogued here yet. Do not apply another state’s rules; use CPCB and the National Government Directory to locate your local board.',
  },
]);

export const LOCAL_BODY_OPTIONS = Object.freeze([
  {
    id: 'delhi_mcd',
    label: 'Municipal Corporation of Delhi (MCD) area',
    appliesTo: ['delhi'],
    localSourceIds: ['mcd-grievance'],
    roleNote: 'Handles local civic grievances including municipal dust and open garbage burning within MCD wards.',
  },
  {
    id: 'mumbai_bmc',
    label: 'Brihanmumbai Municipal Corporation (BMC / Mumbai)',
    appliesTo: ['maharashtra'],
    localSourceIds: ['bmc-complaints', 'bmc-dust-guidelines'],
    roleNote: 'Issues Mumbai-specific air pollution mitigation guidelines and receives local municipal complaints.',
  },
  {
    id: 'bengaluru_bbmp',
    label: 'Bruhat Bengaluru Mahanagara Palike (BBMP / Bengaluru)',
    appliesTo: ['karnataka'],
    localSourceIds: ['bbmp-portal'],
    roleNote: 'Local civic body for Bengaluru municipal waste, road dust, and local works coordination.',
  },
  {
    id: 'other_municipal',
    label: 'Other Municipal Corporation / Council / Nagar Panchayat',
    appliesTo: ['all'],
    localSourceIds: [],
    roleNote: 'Rules and complaint portals vary by municipality. Confirm your exact urban local body via the National Government Directory.',
  },
  {
    id: 'rural_panchayat',
    label: 'Rural / Gram Panchayat / Block area',
    appliesTo: ['all'],
    localSourceIds: [],
    roleNote: 'Coordinate through the Gram Panchayat, Block Office, or District Collectorate and the relevant State Pollution Control Board.',
  },
  {
    id: 'unknown_local',
    label: 'Unsure of local body',
    appliesTo: ['all'],
    localSourceIds: [],
    roleNote: 'Start by checking your district and state pollution board directory rather than assuming a municipal rule applies.',
  },
]);

export const CATEGORY_OPTIONS = Object.freeze([
  {
    id: 'industrial_emission',
    label: 'Industrial / factory smoke, odour, or chimney emission',
    primaryTier: 'state',
    localRelevant: false,
    centralHighlight: 'cpcb-naaqs',
    guidance:
      'Industrial stack and consent conditions are typically regulated by the State Pollution Control Board / PCC (with CAQM oversight in NCR and CPCB policy standards).',
    evidenceTips: [
      'Note date, time window, wind direction (general observation), and general industrial area name.',
      'Record whether odour or visible smoke appeared during night/early morning or daytime shifts.',
      'Do not enter factory premises or confront staff; observe only from safe public areas.',
    ],
  },
  {
    id: 'construction_dust',
    label: 'Construction / demolition dust or uncovered debris',
    primaryTier: 'local',
    localRelevant: true,
    centralHighlight: 'cpcb-naaqs',
    guidance:
      'Site dust controls and debris dumping are commonly enforced first by the local municipal body, with SPCB/district escalation (and CAQM in NCR).',
    evidenceTips: [
      'Record general road/ward landmark and observable dust-control gaps (uncovered sand, missing screens, dry sweeping).',
      'Check if a public site board lists a project or municipal approval number without capturing workers’ faces or IDs.',
      'Distinguish municipal road work from private construction projects when describing the site.',
    ],
  },
  {
    id: 'open_waste_burning',
    label: 'Open garbage, leaf, or landfill burning',
    primaryTier: 'local',
    localRelevant: true,
    centralHighlight: 'cpcb-main',
    guidance:
      'Municipal bodies usually handle open waste/leaf burning first; repeated landfill fires or inaction can be escalated to district authorities and the SPCB/PCC.',
    evidenceTips: [
      'Record approximate duration, frequency (one-off vs repeated), and general ward/neighbourhood.',
      'For active spreading flames or smoke entering homes immediately, treat as an emergency and call 112.',
      'Avoid inhaling smoke while observing; maintain safe distance.',
    ],
  },
  {
    id: 'vehicular_smoke',
    label: 'Visible smoking vehicle or transit-hub pollution',
    primaryTier: 'district',
    localRelevant: true,
    centralHighlight: 'cpcb-airquality',
    guidance:
      'Individual vehicle emissions are usually enforced by district Transport / Traffic Police authorities; depot idling or bus-stand dust may also involve municipal/state agencies.',
    evidenceTips: [
      'Note time, general corridor, vehicle type (e.g., commercial bus/truck), and whether the issue is recurring at a stop.',
      'Avoid chasing vehicles or capturing bystanders’ faces; prioritize road safety.',
      'For systemic depot or fleet issues, escalate to the District Transport Office, SPCB, or CAQM (if NCR).',
    ],
  },
  {
    id: 'agricultural_residue',
    label: 'Crop stubble or rural biomass burning',
    primaryTier: 'district',
    localRelevant: true,
    centralHighlight: 'caqm-ncr',
    guidance:
      'Rural stubble/biomass burning typically involves Block/Gram Panchayat verification and District Administration (Collector / SDM / Agriculture Dept.), with SPCB and CAQM coordination in NCR states.',
    evidenceTips: [
      'Record general village/block name, date, and approximate visibility/smoke period.',
      'Do not enter private farmland or confront farmers; use district/block reporting channels.',
      'Confirm state-specific seasonal circulars directly with your District Administration.',
    ],
  },
  {
    id: 'mixed_unclear',
    label: 'Multiple sources or unsure which authority applies',
    primaryTier: 'district',
    localRelevant: true,
    centralHighlight: 'cpcb-main',
    guidance:
      'When several sources overlap (dust, burning, traffic, industry), document factual observations separately and start with District/Local intake plus your SPCB/PCC directory.',
    evidenceTips: [
      'Separate observable facts by time and source rather than combining assumptions about fault.',
      'Check ambient area readings on CPCB’s AQI portal only as background context — city AQI does not prove a single source.',
      'Ask the receiving office to record any inter-department transfer reference number.',
    ],
  },
]);

export const STAGE_OPTIONS = Object.freeze([
  {
    id: 'preparing',
    label: 'Preparing evidence & finding the right authority',
    whatHappensNow:
      'You are confirming which public authority holds jurisdiction and organizing objective, non-sensitive notes before contacting an official portal.',
    nextActions: [
      'Check the freshness badge on each official link below and verify rules directly on the issuing portal.',
      'Complete the privacy-safe evidence checklist before drafting any submission.',
      'Save the official complaint/acknowledgement ID immediately once you file on the authority’s own portal.',
    ],
    escalationNote: 'Do not jump straight to central escalation before confirming local/state intake unless an emergency or statutory regional direction applies.',
  },
  {
    id: 'submitted_pending',
    label: 'Submitted on official portal, awaiting acknowledgement',
    whatHappensNow:
      'Your report is with the receiving authority; Civic Help Setu cannot see, verify, or update official ticket statuses.',
    nextActions: [
      'Cross-check your submission status directly on the official portal where you filed.',
      'Keep screenshots or reference numbers privately on your own device (not in public posts).',
      'Check whether the portal lists a service-window notice or transfer office contact.',
    ],
    escalationNote: 'If no acknowledgement appears after checking spam/status pages, verify the receiving desk contact via the authority directory.',
  },
  {
    id: 'inspection_pending',
    label: 'Acknowledged / marked for field inspection or transfer',
    whatHappensNow:
      'The receiving body may transfer the file between municipal, district, transport, or pollution-board offices. Transfers can extend timelines.',
    nextActions: [
      'Record the new department name and transfer reference ID if provided on the official portal.',
      'Add dated, factual follow-up observations only if conditions persist or recur.',
      'Check whether published inspection notes or action-taken summaries are available on the official site.',
    ],
    escalationNote: 'Never assume a transfer resolves the issue; confirm which office currently owns the ticket.',
  },
  {
    id: 'delayed_no_action',
    label: 'Delayed or marked closed without visible resolution',
    whatHappensNow:
      'Published complaint timelines vary by authority and issue type. An abrupt closure or prolonged delay should be documented factually before escalating.',
    nextActions: [
      'Save the official closure remark or date-stamped status record privately.',
      'Submit a polite factual follow-up referencing the earlier acknowledgement ID to the supervisory district or state authority.',
      'If applicable, review whether CPGRAMS or a state public grievance portal accepts escalated administrative delays.',
    ],
    escalationNote: 'Do not attach sensitive ID numbers (Aadhaar, PAN, bank info) in follow-up summaries or public forums.',
  },
  {
    id: 'appeal_escalation',
    label: 'Seeking supervisory review or statutory escalation',
    whatHappensNow:
      'Formal appeals, RTI record requests, or statutory directions depend on the specific Act, state rules, and prior record trail.',
    nextActions: [
      'Compile a chronological index of dates, authorities contacted, and official reference IDs.',
      'Verify statutory provisions and appellate forums directly on official portals (e.g., Air Act 1981 on India Code, SPCB, CPCB, or CAQM for NCR).',
      'Consider independent legal aid or competent counsel before pursuing formal tribunal proceedings.',
    ],
    escalationNote: 'This tool is not legal advice and cannot determine eligibility, liability, or likelihood of success.',
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'mha-112',
    title: 'Dial 112 Emergency Response Support System (ERSS)',
    authority: 'Ministry of Home Affairs, Government of India',
    tier: 'central',
    geography: 'All India',
    url: 'https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Official web page (verified ref)',
    status: 'active',
    notes: 'Use for immediate danger, acute health distress, spreading fires, or suspected hazardous chemical/gas leaks.',
  },
  {
    id: 'cpcb-main',
    title: 'Central Pollution Control Board (CPCB)',
    authority: 'Central Pollution Control Board (MoEFCC)',
    tier: 'central',
    geography: 'All India',
    url: 'https://cpcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'National statutory board portal',
    status: 'active',
    notes: 'National policy guidance, statutory standards, regional directorates, and official SAMEER grievance guidance.',
  },
  {
    id: 'cpcb-naaqs',
    title: 'National Ambient Air Quality Standards (NAAQS, 2009)',
    authority: 'Central Pollution Control Board (MoEFCC)',
    tier: 'central',
    geography: 'All India',
    url: 'https://cpcb.gov.in/air-quality-standard/',
    publishedDate: '2009-11-18',
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'NAAQS Notification (Nov 2009)',
    status: 'active',
    notes: 'Ambient surrounding-air standards; individual industrial chimneys follow separate source-specific emission standards.',
  },
  {
    id: 'cpcb-airquality',
    title: 'CPCB National Air Quality Index (AQI) Portal',
    authority: 'Central Pollution Control Board',
    tier: 'central',
    geography: 'Participating monitoring cities across India',
    url: 'https://airquality.cpcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Official monitoring dashboard',
    status: 'active',
    notes: 'City/station ambient readings provide context only — they do not prove emissions from a single facility or vehicle.',
  },
  {
    id: 'moef-main',
    title: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    authority: 'Ministry of Environment, Forest and Climate Change',
    tier: 'central',
    geography: 'All India',
    url: 'https://moef.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Official ministry portal',
    status: 'active',
    notes: 'National environmental rules, notifications, circulars, and policy framework.',
  },
  {
    id: 'air-act-1981',
    title: 'India Code — Air (Prevention and Control of Pollution) Act, 1981',
    authority: 'Legislative Department, Ministry of Law & Justice',
    tier: 'central',
    geography: 'All India',
    url: 'https://www.indiacode.nic.in/',
    publishedDate: '1981-03-29',
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Act No. 14 of 1981 (verify amendments)',
    status: 'active',
    notes: 'Verify latest statutory amendments directly on India Code before citing specific penalty or appeal provisions.',
  },
  {
    id: 'cpgrams-portal',
    title: 'CPGRAMS — Centralized Public Grievance Redress & Monitoring System',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    tier: 'central',
    geography: 'All India (central ministries & linked departments)',
    url: 'https://pgportal.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Official grievance portal',
    status: 'active',
    notes: 'Useful for escalating unresolved administrative delays involving central bodies or linked public agencies.',
  },
  {
    id: 'india-gov-directory',
    title: 'National Portal of India — Government Directory',
    authority: 'National Portal of India (NIC)',
    tier: 'central',
    geography: 'All India',
    url: 'https://www.india.gov.in/directory',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Official directory web page',
    status: 'active',
    notes: 'Fallback directory to locate state departments, district collectorates, and local urban/rural bodies not individually listed here.',
  },
  {
    id: 'caqm-ncr',
    title: 'Commission for Air Quality Management (CAQM) — NCR & Adjoining Areas',
    authority: 'CAQM (Statutory body under CAQM Act, 2021)',
    tier: 'regional',
    geography: 'NCT Delhi & NCR/adjoining districts of Haryana, UP, and Rajasthan',
    url: 'https://caqm.nic.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'CAQM Act, 2021 portal',
    status: 'active',
    notes: 'Applies only to NCR and notified adjoining areas; do not cite CAQM/GRAP orders outside notified NCR geography.',
  },
  {
    id: 'dpcc-main',
    title: 'Delhi Pollution Control Committee (DPCC)',
    authority: 'Delhi Pollution Control Committee, GNCTD',
    tier: 'state',
    geography: 'NCT of Delhi',
    url: 'https://dpcc.delhi.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'UT pollution board portal',
    status: 'active',
    notes: 'Pollution control authority for NCT Delhi alongside municipal bodies and CAQM regional directions.',
  },
  {
    id: 'mcd-grievance',
    title: 'MCD Citizen Grievance Portal',
    authority: 'Municipal Corporation of Delhi (MCD)',
    tier: 'local',
    geography: 'MCD municipal wards, NCT of Delhi',
    url: 'https://mcdonline.nic.in/citizen/citizen-grievance',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Municipal grievance portal',
    status: 'active',
    notes: 'Local municipal intake for civic issues such as garbage burning and local road/construction dust inside MCD limits.',
  },
  {
    id: 'mpcb-main',
    title: 'Maharashtra Pollution Control Board (MPCB)',
    authority: 'Maharashtra Pollution Control Board',
    tier: 'state',
    geography: 'Maharashtra',
    url: 'https://www.mpcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal',
    status: 'active',
    notes: 'Statewide pollution compliance portal; municipal rules vary by city corporation.',
  },
  {
    id: 'bmc-complaints',
    title: 'BMC Citizen Complaints Portal (Mumbai)',
    authority: 'Brihanmumbai Municipal Corporation (BMC)',
    tier: 'local',
    geography: 'Mumbai municipal area, Maharashtra',
    url: 'https://portal.mcgm.gov.in/complaints',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Municipal complaint portal',
    status: 'active',
    notes: 'Applies ONLY inside BMC Mumbai municipal limits — not for other cities or districts in Maharashtra.',
  },
  {
    id: 'bmc-dust-guidelines',
    title: 'BMC 28-Point Air Pollution Mitigation Guidelines',
    authority: 'Brihanmumbai Municipal Corporation (Environment Dept.)',
    tier: 'local',
    geography: 'Mumbai municipal area, Maharashtra',
    url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/Environment/Docs/28%20Points%20Guidelines%20for%20Air%20Pollution%20Mitigation1.pdf',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'BMC 28-Point Guidelines PDF (check updates)',
    status: 'active',
    notes: 'Mumbai-specific construction/site mitigation reference; verify latest municipal circulars before citing.',
  },
  {
    id: 'tnpcb-main',
    title: 'Tamil Nadu Pollution Control Board (TNPCB)',
    authority: 'Tamil Nadu Pollution Control Board',
    tier: 'state',
    geography: 'Tamil Nadu',
    url: 'https://www.tnpcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal',
    status: 'active',
    notes: 'State regulator for industrial and statutory air-pollution matters in Tamil Nadu.',
  },
  {
    id: 'tnpcb-helpdesk',
    title: 'TNPCB Pollution Complaint Help Desk',
    authority: 'Tamil Nadu Pollution Control Board',
    tier: 'state',
    geography: 'Tamil Nadu',
    url: 'https://www.tnpcb.gov.in/helpdesk.php',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Official help desk web page',
    status: 'active',
    notes: 'Official TNPCB complaint intake guidance page; confirm hours and district contacts on the page.',
  },
  {
    id: 'kspcb-main',
    title: 'Karnataka State Pollution Control Board (KSPCB)',
    authority: 'Karnataka State Pollution Control Board',
    tier: 'state',
    geography: 'Karnataka',
    url: 'https://kspcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal',
    status: 'active',
    notes: 'State pollution compliance portal for Karnataka.',
  },
  {
    id: 'bbmp-portal',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    authority: 'Bruhat Bengaluru Mahanagara Palike',
    tier: 'local',
    geography: 'Bengaluru municipal area, Karnataka',
    url: 'https://bbmp.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'Municipal corporation portal',
    status: 'active',
    notes: 'Applies ONLY inside Bengaluru BBMP limits — confirm local bodies for other Karnataka districts.',
  },
  {
    id: 'uppcb-main',
    title: 'Uttar Pradesh Pollution Control Board (UPPCB)',
    authority: 'Uttar Pradesh Pollution Control Board',
    tier: 'state',
    geography: 'Uttar Pradesh',
    url: 'https://www.uppcb.com/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal (.com official host)',
    status: 'active',
    notes: 'Official UPPCB domain uses .com; NCR districts in Uttar Pradesh are additionally subject to CAQM directions.',
  },
  {
    id: 'hspcb-main',
    title: 'Haryana State Pollution Control Board (HSPCB)',
    authority: 'Haryana State Pollution Control Board',
    tier: 'state',
    geography: 'Haryana',
    url: 'https://hspcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal',
    status: 'active',
    notes: 'State pollution compliance portal; NCR districts in Haryana are additionally subject to CAQM directions.',
  },
  {
    id: 'wbpcb-main',
    title: 'West Bengal Pollution Control Board (WBPCB)',
    authority: 'West Bengal Pollution Control Board',
    tier: 'state',
    geography: 'West Bengal',
    url: 'https://wbpcb.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal',
    status: 'active',
    notes: 'State pollution compliance portal for West Bengal.',
  },
  {
    id: 'gpcb-main',
    title: 'Gujarat Pollution Control Board (GPCB)',
    authority: 'Gujarat Pollution Control Board',
    tier: 'state',
    geography: 'Gujarat',
    url: 'https://gpcb.gujarat.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-28',
    ruleVersion: 'State pollution board portal',
    status: 'active',
    notes: 'State pollution compliance portal for Gujarat.',
  },
]);

export const CHECKLIST_GROUPS = Object.freeze([
  {
    heading: 'Official rule & jurisdiction verification',
    items: [
      'Confirm whether the issue falls under local/municipal, district, regional (e.g., CAQM in NCR), state SPCB/PCC, or central authority.',
      'Open the linked official portal to verify the active notice number, issuing department, geography, and any effective date.',
      'Distinguish published statutory requirements from informational guidance or city-level ambient AQI context.',
    ],
  },
  {
    heading: 'Evidence & privacy-safe documentation packet',
    items: [
      'Observe only from safe public areas — do not trespass, handle unknown materials, or confront operators.',
      'Record date, time window, general area/ward landmark, and objective factual observations without naming bystanders.',
      'Save official portal acknowledgements, receipts, inspection memos, or published notices privately.',
      'Exclude sensitive identifiers (Aadhaar, PAN, phone, email, passwords, OTPs, bank details, or private medical records).',
    ],
  },
  {
    heading: 'Escalation & follow-up readiness',
    items: [
      'Track updates directly on the official portal and note any inter-department transfer reference ID privately.',
      'Escalate in order through the authority matrix if delayed or closed without explanation.',
      'Check published grievance/RTI procedures before pursuing formal statutory escalation or appeals.',
    ],
  },
]);

export const BASE_AUTHORITIES_MATRIX = Object.freeze([
  {
    level: 'Local / Field',
    body: 'Municipal Corporation / Council / Gram Panchayat / Ward Office',
    role: 'Initial civic intake for open waste burning, road/construction dust, local site checks, and frontline acknowledgement (where applicable).',
  },
  {
    level: 'District',
    body: 'District Collector / SDM / District Transport or Nodal Authority',
    role: 'Inter-department coordination, rural/stubble burning response, smoking-vehicle enforcement, and escalated district follow-up.',
  },
  {
    level: 'Regional (if applicable)',
    body: 'Commission for Air Quality Management (CAQM — NCR & adjoining areas only)',
    role: 'Regional air-quality directions covering notified NCR areas of Delhi, Haryana, Uttar Pradesh, and Rajasthan.',
  },
  {
    level: 'State',
    body: 'State Pollution Control Board / Pollution Control Committee (SPCB / PCC)',
    role: 'Industrial emissions, consent compliance, statutory directions, state circulars, and supervisory air-pollution oversight.',
  },
  {
    level: 'National',
    body: 'CPCB / MoEFCC / CPGRAMS',
    role: 'National ambient standards, statutory policy guidance, ambient AQI context, and central administrative grievance escalation.',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_link', label: 'Broken, redirected, or changed official URL' },
  { id: 'wrong_jurisdiction', label: 'Wrong authority or geography mapping' },
  { id: 'outdated_notice', label: 'Outdated rule, circular, or notice version' },
  { id: 'conflicting_guidance', label: 'Conflicting guidance across official portals' },
  { id: 'accessibility_issue', label: 'Accessibility or plain-language defect' },
]);

export const TIER_LABELS = Object.freeze({
  local: 'Local / Municipal',
  district: 'District',
  regional: 'Regional (NCR only)',
  state: 'State / UT',
  central: 'Central / National',
});
