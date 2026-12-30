// Official pages are navigation references only.
// Null publication dates mean the official page does not state a publication date.
// Verification dates match recorded checks in this repository; never bump without re-checking the live page.
export const RULE_VERSION = 'IH-2026.2';
export const CORRECTION_TRACKER_URL = 'https://github.com/GoldRay19/Civic-Help-Setu/issues';

const checked = '2026-07-18';

export const SOURCES = {

  emergency: {
    title: 'Dial 112 Emergency Response Support System',
    authority: 'Ministry of Home Affairs',
    level: 'Central',
    geography: 'India',
    url: 'https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'National emergency response number (112) information for immediate danger.',
  },
  sachet: {
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    authority: 'National Disaster Management Authority (NDMA)',
    level: 'Central',
    geography: 'India',
    url: 'https://sachet.ndma.gov.in/',
    published: null,
    verified: '2026-12-27',
    version: 'Web portal',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Official public hazard alerts and advisories issued by central and state disaster authorities.',
  },
  cpcb: {
    title: 'SPCBs and PCCs official directory',
    authority: 'Central Pollution Control Board (CPCB)',
    level: 'Central',
    geography: 'India',
    url: 'https://cpcb.gov.in/spcbs-pccs',
    published: null,
    verified: '2026-12-20',
    version: 'Web directory',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Central directory listing every State Pollution Control Board and UT Pollution Control Committee.',
  },
  cpgrams: {
    title: 'CPGRAMS — Public Grievance Portal',
    authority: 'Department of Administrative Reforms and Public Grievances',
    level: 'Central',
    geography: 'India',
    url: 'https://pgportal.gov.in/',
    published: null,
    verified: '2026-12-27',
    version: 'Web portal',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Non-emergency central public grievance portal for escalating unresolved administrative complaints.',
  },
  directory: {
    title: 'Government directory',
    authority: 'National Portal of India',
    level: 'Central',
    geography: 'India',
    url: 'https://www.india.gov.in/directory',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Official directory of central, state, district, and local government websites across India.',
  },
  mpcb: {
    title: 'Pollution complaints FAQ',
    authority: 'Maharashtra Pollution Control Board',
    level: 'State',
    geography: 'Maharashtra',
    url: 'https://mpcb.gov.in/en/faq',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State environmental board FAQ covering air, water, noise, and industrial pollution complaints.',
  },
  tnpcb: {
    title: 'Pollution complaint help desk',
    authority: 'Tamil Nadu Pollution Control Board',
    level: 'State',
    geography: 'Tamil Nadu',
    url: 'https://www.tnpcb.gov.in/helpdesk.php',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State environmental board help desk for public pollution complaints and regional contacts.',
  },
  gpcb: {
    title: 'Online complaints and grievance page',
    authority: 'Gujarat Pollution Control Board',
    level: 'State',
    geography: 'Gujarat',
    url: 'https://gpcb.gujarat.gov.in/webpages/complaints.html',
    published: null,
    verified: '2026-11-25',
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State environmental board portal for filing and checking industrial pollution complaints.',
  },
  kspcb: {
    title: 'Karnataka State Pollution Control Board portal',
    authority: 'Karnataka State Pollution Control Board',
    level: 'State',
    geography: 'Karnataka',
    url: 'https://kspcb.karnataka.gov.in/',
    published: null,
    verified: '2026-05-12',
    version: 'Web portal',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State environmental board portal; verify current complaint link directly before relying.',
  },
  dpcc: {
    title: 'Delhi Pollution Control Committee portal',
    authority: 'Delhi Pollution Control Committee',
    level: 'State',
    geography: 'Delhi',
    url: 'https://dpcc.delhigovt.nic.in/',
    published: null,
    verified: '2026-12-01',
    version: 'Web portal',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Pollution control committee portal for environmental complaints within NCT of Delhi.',
  },
  uppcb: {
    title: 'Uttar Pradesh Pollution Control Board portal',
    authority: 'Uttar Pradesh Pollution Control Board',
    level: 'State',
    geography: 'Uttar Pradesh',
    url: 'https://www.uppcb.up.gov.in/',
    published: null,
    verified: '2026-08-22',
    version: 'Web portal',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State environmental board portal for regional office listings and environmental disclosures.',
  },
  delhi: {
    title: 'Directorate of Industrial Safety and Health',
    authority: 'Delhi Labour Department',
    level: 'State',
    geography: 'Delhi',
    url: 'https://labour.delhi.gov.in/labour/directorate-industrial-safety-and-health',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State inspectorate covering factory and workplace industrial safety concerns in Delhi.',
  },
  maDistrict: {
    title: 'Key disaster management institutions',
    authority: 'Maharashtra State Disaster Management Authority',
    level: 'District',
    geography: 'Maharashtra',
    url: 'https://sdma.maharashtra.gov.in/en/key-disaster-management-institutions-in-the-maharashtra/',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Directory explaining District Disaster Management Authorities and district coordination in Maharashtra.',
  },
  upDistrict: {
    title: 'About district disaster management authorities',
    authority: 'Uttar Pradesh State Disaster Management Authority',
    level: 'District',
    geography: 'Uttar Pradesh',
    url: 'https://www.sdma.up.gov.in/public/about-ddma',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State overview of District Disaster Management Authorities (DDMAs) in Uttar Pradesh.',
  },
  maDish: {
    title: 'Directorate of Industrial Safety and Health',
    authority: 'Maharashtra Labour Department',
    level: 'State',
    geography: 'Maharashtra',
    url: 'https://labour.maharashtra.gov.in/en/allied-offices/directorate-of-industrial-safety-and-health',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'State directorate covering workplace safety and factory inspection concerns in Maharashtra.',
  },
  mumbai: {
    title: 'Disaster Management Department',
    authority: 'Brihanmumbai Municipal Corporation',
    level: 'Local',
    geography: 'Mumbai municipal area, Maharashtra',
    url: 'https://dm.mcgm.gov.in/home',
    published: null,
    verified: checked,
    version: 'Web page',
    ruleVersion: RULE_VERSION,
    roleSummary: 'Municipal disaster management coordination page for Brihanmumbai (confirm ward office for non-emergency issues).',
  },
};

export const REGIONS = [
  'Maharashtra',
  'Tamil Nadu',
  'Delhi',
  'Uttar Pradesh',
  'Gujarat',
  'Karnataka',
  'Other or unknown',
];
export const CONCERNS = [
  'Air, water or odour concern',
  'Workplace safety concern',
  'Public area concern',
  'Unclear concern',
];

  emergency: { title: 'Dial 112 Emergency Response Support System', authority: 'Ministry of Home Affairs', geography: 'India', url: 'https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss', published: null, verified: checked, version: 'Web page' },
  directory: { title: 'Government directory', authority: 'National Portal of India', geography: 'India', url: 'https://www.india.gov.in/directory', published: null, verified: checked, version: 'Web page' },
  mpcb: { title: 'Pollution complaints FAQ', authority: 'Maharashtra Pollution Control Board', geography: 'Maharashtra', url: 'https://mpcb.gov.in/en/faq', published: null, verified: checked, version: 'Web page' },
  tnpcb: { title: 'Pollution complaint help desk', authority: 'Tamil Nadu Pollution Control Board', geography: 'Tamil Nadu', url: 'https://www.tnpcb.gov.in/helpdesk.php', published: null, verified: checked, version: 'Web page' },
  delhi: { title: 'Directorate of Industrial Safety and Health', authority: 'Delhi Labour Department', geography: 'Delhi', url: 'https://labour.delhi.gov.in/labour/directorate-industrial-safety-and-health', published: null, verified: checked, version: 'Web page' },
  maDistrict: { title: 'Key disaster management institutions', authority: 'Maharashtra State Disaster Management Authority', geography: 'Maharashtra', url: 'https://sdma.maharashtra.gov.in/en/key-disaster-management-institutions-in-the-maharashtra/', published: null, verified: checked, version: 'Web page' },
  upDistrict: { title: 'About district disaster management authorities', authority: 'Uttar Pradesh State Disaster Management Authority', geography: 'Uttar Pradesh', url: 'https://www.sdma.up.gov.in/public/about-ddma', published: null, verified: checked, version: 'Web page' },
  maDish: { title: 'Directorate of Industrial Safety and Health', authority: 'Maharashtra Labour Department', geography: 'Maharashtra', url: 'https://labour.maharashtra.gov.in/en/allied-offices/directorate-of-industrial-safety-and-health', published: null, verified: checked, version: 'Web page' },
  mumbai: { title: 'Disaster Management Department', authority: 'Brihanmumbai Municipal Corporation', geography: 'Mumbai municipal area, Maharashtra', url: 'https://dm.mcgm.gov.in/home', published: null, verified: checked, version: 'Web page' },
  cpcb: { title: 'Central Pollution Control Board consent directions', authority: 'Central Pollution Control Board', geography: 'Central/India', url: 'https://cpcb.gov.in/', published: null, verified: checked, version: 'Web page' },
  mpcz: { title: 'Madhya Pradesh Pollution Control Board', authority: 'Madhya Pradesh Pollution Control Board', geography: 'Madhya Pradesh', url: 'https://mpcz.gov.in/', published: null, verified: checked, version: 'Web page' },
  kspcb: { title: 'Karnataka State Pollution Control Board', authority: 'Karnataka State Pollution Control Board', geography: 'Karnataka', url: 'https://kspcb.karnataka.gov.in/', published: null, verified: checked, version: 'Web page' },
  tnpcb_help: { title: 'Tamil Nadu Industrial Safety Help Desk', authority: 'Tamil Nadu Labour Department', geography: 'Tamil Nadu', url: 'https://labour.tn.gov.in/industrial-safety', published: null, verified: checked, version: 'Web page' },
};

export const REGIONS = ['Maharashtra', 'Tamil Nadu', 'Delhi', 'Uttar Pradesh', 'Madhya Pradesh', 'Karnataka', 'Central/India', 'Other or unknown'];
export const CONCERNS = ['Air, water or odour concern', 'Workplace safety concern', 'Public area concern', 'Unclear concern'];

export const STAGES = ['Preparing a report', 'Reported, awaiting response', 'Following up'];
export const LOCAL_AREAS = ['Mumbai municipal area', 'Other or unknown'];
export const AUTHORITY_LEVELS = ['Central', 'State', 'District', 'Local'];

export const ROUTES = {
  Maharashtra: { pollution: 'mpcb', workplace: 'maDish', district: 'maDistrict' },

  'Tamil Nadu': { pollution: 'tnpcb' },
  Delhi: { pollution: 'dpcc', workplace: 'delhi' },
  'Uttar Pradesh': { pollution: 'uppcb', district: 'upDistrict' },
  Gujarat: { pollution: 'gpcb' },
  Karnataka: { pollution: 'kspcb' },

  'Tamil Nadu': { pollution: 'tnpcb', workplace: 'tnpcb_help' },
  Delhi: { workplace: 'delhi' },
  'Uttar Pradesh': { district: 'upDistrict' },
  'Madhya Pradesh': { district: 'mpcz' },
  Karnataka: { district: 'kspcb' },
  'Central/India': { pollution: 'cpcb' },

};>>

export const GOVERNANCE_TIERS = [
  {
    level: 'Central',
    heading: 'Central / Union level',
    typicalBodies: 'MHA (112), NDMA (SACHET), CPCB, DARPG (CPGRAMS)',
    scope: 'Sets national frameworks, issues CAP public hazard alerts, hosts the SPCB/PCC directory, and offers non-emergency grievance escalation. Does not replace state inspection or local response.',
  },
  {
    level: 'State',
    heading: 'State / UT level',
    typicalBodies: 'State Pollution Control Board (SPCB/PCC) & Directorate of Industrial Safety and Health (DISH)',
    scope: 'Regulates industrial air, water, and hazardous waste complaints (SPCB/PCC) and factory/workplace safety (DISH). Scope and complaint portals differ by state or UT.',
  },
  {
    level: 'District',
    heading: 'District level',
    typicalBodies: 'District Magistrate / Collector & District Disaster Management Authority (DDMA)',
    scope: 'Coordinates off-site emergency planning, multi-agency incidents affecting surrounding communities, and district-level public safety escalation.',
  },
  {
    level: 'Local',
    heading: 'Local body level',
    typicalBodies: 'Municipal Corporation / Municipality / Ward Office / Gram Panchayat',
    scope: 'Handles local public-area nuisances, drains, local alerts, and municipal disaster control desks where constituted. Powers depend on municipal or panchayat rules.',
  },
];

export const CHECKLIST = [
  'Stay away from the affected area and follow official safety instructions.',
  'Note the approximate time and general area only if it is safe to do so.',
  'Describe only what you directly observed and mark uncertainty clearly.',
  'Keep any existing official acknowledgement privately.',
  'Check the linked authority page for its current reporting channel.',
];

export const DOCUMENT_PREP_BY_CONCERN = {
  [CONCERNS[0]]: [
    'Approximate date, time window, and wind/visibility conditions observed from a safe distance.',
    'General landmark, industrial estate name, or public road (avoid sharing your exact home address publicly).',
    'Type of observed issue (smoke plume, odour, effluent colour, residue) marked clearly as observation, not lab finding.',
  ],
  [CONCERNS[1]]: [
    'General facility type or work area without naming co-workers or witnesses unless required by a verified official portal.',
    'Brief factual summary of the observed safety risk (e.g., blocked exit, unlabelled drum, leak) without attributing legal fault.',
    'Prior internal or official reference numbers, kept in your private records.',
  ],
  [CONCERNS[2]]: [
    'Public landmark, ward/locality name, and whether people or public roads appear affected.',
    'Whether local authorities or emergency services (112) have already been informed.',
    'Notes distinguishing first-hand observation from secondhand community reports.',
  ],
  [CONCERNS[3]]: [
    'Whether the concern appears environmental, workplace-related, or affecting a public area.',
    'Approximate time and general municipality/district so the directory office can redirect you.',
    'Questions to ask the receiving office about which authority owns the issue.',
  ],
};

export const PRIVACY_REMINDERS = [
  'Do not include Aadhaar, PAN, bank details, medical records, or unredacted IDs in general checklists or public trackers.',
  'Redact faces, license plates, phone numbers, and exact home locations before sharing anything outside an official encrypted portal.',
  'This hub collects no names, contacts, exact addresses, uploads, or free-text incident details.',
];

export const STAGE_GUIDES = {
  [STAGES[0]]: {
    statusLabel: 'Preparation stage — no report submitted through this hub',
    meaning: 'Use the verified official source below to confirm the responsible office and its current intake channel before contacting anyone.',
    residentNextStep: 'Keep your factual checklist ready and submit directly on the official authority portal if you choose to report.',
    cannotConfirm: 'Civic Help Setu cannot file on your behalf, validate legal responsibility, or predict response times.',
  },
  [STAGES[1]]: {
    statusLabel: 'Submitted externally — awaiting authority response',
    meaning: 'If you already reported directly to an official body, processing and inspection timelines are controlled solely by that office.',
    residentNextStep: 'Check status using the acknowledgement or docket number privately on the official portal. Re-verify safety first if conditions change.',
    cannotConfirm: 'Civic Help Setu has no access to government complaint systems and cannot confirm receipt or status.',
  },
  [STAGES[2]]: {
    statusLabel: 'Follow-up / escalation stage',
    meaning: 'When a complaint remains unresolved or misrouted, official options include confirming transfer status with the receiving office or using a supervisory or public grievance portal.',
    residentNextStep: 'Reference only your private acknowledgement number when contacting the authority’s supervisory desk, District DDMA, or CPGRAMS.',
    cannotConfirm: 'Civic Help Setu cannot reopen cases, direct inspections, compel action, or guarantee any outcome.',
  },
};

export const ESCALATION_OPTIONS = [
  {
    step: 1,
    level: 'State',
    title: 'Confirm receipt and jurisdiction with the primary office',
    description: 'Ask the receiving state or local office for the docket reference, which office owns the issue, and its published review or appeal process.',
    sourceId: 'cpcb',
  },
  {
    step: 2,
    level: 'District',
    title: 'District disaster coordination (off-site or community risk)',
    description: 'For concerns affecting a surrounding locality or multiple agencies, consult your State Disaster Management Authority or District Magistrate / DDMA listing.',
    sourceId: 'directory',
  },
  {
    step: 3,
    level: 'Central',
    title: 'Non-emergency public grievance escalation (CPGRAMS)',
    description: 'If a non-emergency administrative complaint stays unanswered, residents may check whether the matter falls under CPGRAMS on pgportal.gov.in.',
    sourceId: 'cpgrams',
  },
  {
    step: 4,
    level: 'Central',
    title: 'Active alerts or worsening danger',
    description: 'If smoke, odour, spill, or structural risk worsens or threatens anyone immediately, leave the area, call 112, and check SACHET official alerts.',
    sourceId: 'sachet',
  },
];

export const CORRECTION_ISSUE_TYPES = [
  'Broken or changed official link',
  'Outdated jurisdiction or authority',
  'Conflicting official guidance',
  'Accessibility or wording issue',
];
