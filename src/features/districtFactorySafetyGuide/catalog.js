/**
 * @file catalog.js
 * @description Official government sources, state/district/department routing profiles,
 * inspection notice explanations, statutory safety records, confidential reporting rules,
 * status milestones, and privacy-safe illustrative sample data for Issue #6457:
 * District Factory Safety Inspection Notice and Worker Complaint Escalation Guide.
 *
 * Baseline & honesty policy:
 * - Every official source uses strict HTTPS on an allowlisted `.gov.in` / `.nic.in` host.
 * - `lastVerifiedDate` values preserve recorded verification dates from this repository
 *   and are never bumped without re-checking the live official page. `null` indicates a
 *   source listed from official directory/search references whose live page check date is
 *   not yet recorded.
 * - This feature is an educational preparation guide and local-only reference tracker:
 *   it does NOT submit complaints/applications, fetch live government docket status,
 *   verify legal eligibility, or promise anonymity or enforcement outcomes.
 */

export const CATALOG_REFERENCE_DATE = '2026-12-30';
export const RULE_VERSION = 'DFSG-2026.1';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 90,
  staleDays: 180,
});

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'dgfasli.gov.in',
  'shramsuvidha.gov.in',
  'clc.gov.in',
  'labour.gov.in',
  'samadhan.labour.gov.in',
  'dgms.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'indiacode.nic.in',
  'pib.gov.in',
  'nalsa.gov.in',
  'pencil.gov.in',
  'mha.gov.in',
  'sachet.ndma.gov.in',
  'cpcb.gov.in',
  'india.gov.in',
  'labour.maharashtra.gov.in',
  'mpcb.gov.in',
  'sdma.maharashtra.gov.in',
  'labour.tn.gov.in',
  'dish.tn.gov.in',
  'tnpcb.gov.in',
  'labour.karnataka.gov.in',
  'kspcb.karnataka.gov.in',
  'dish.gujarat.gov.in',
  'gpcb.gujarat.gov.in',
  'labour.delhi.gov.in',
  'dpcc.delhigovt.nic.in',
  'uplabour.gov.in',
  'uppcb.up.gov.in',
  'sdma.up.gov.in',
]);

export const BOUNDARY_GUARDRAIL =
  'Educational Guide Only — No Official Submission or Eligibility Check: Civic Help Setu does NOT submit complaints or compliance replies to government authorities, cannot verify legal eligibility or binding jurisdiction, does NOT connect to live government status systems, and makes NO promise of anonymity or enforcement outcomes. Keep personal references on a private device and network — never on employer-owned hardware or office Wi-Fi.';

export const URGENT_HELP_STRIP = Object.freeze({
  title: 'Immediate Danger, Rescue, Free Legal Aid & Scam Warnings',
  items: Object.freeze([
    Object.freeze({
      code: '112',
      label: 'Emergency (ERSS)',
      detail: 'Immediate fire, chemical leak, machine entrapment, collapse, or physical threat.',
      tel: 'tel:112',
    }),
    Object.freeze({
      code: '1098',
      label: 'Childline',
      detail: 'Urgent rescue reporting for suspected child (<14) or hazardous adolescent (14–18) labour.',
      tel: 'tel:1098',
    }),
    Object.freeze({
      code: '15100',
      label: 'NALSA Legal Aid',
      detail: 'Free legal advice and representation for eligible workers facing retaliation or disputes.',
      tel: 'tel:15100',
    }),
    Object.freeze({
      code: '1930',
      label: 'Cyber Crime Helpline',
      detail: 'Report fake complaint-fee demands, phishing links, or OTP scams.',
      tel: 'tel:1930',
    }),
  ]),
  feeNote:
    'Official labour and factory-safety portals do NOT charge worker complaint-filing fees via private agents. Never share Aadhaar biometrics, passwords, or OTPs.',
});

export const OFFICIAL_SOURCES = Object.freeze({
  dgfasli: {
    id: 'dgfasli',
    title: 'DGFASLI / DGOSH — Factory Advice, Statutes & Dock Safety',
    authority: 'Directorate General Factory Advice Service & Labour Institutes (MoLE)',
    level: 'Central',
    jurisdiction: 'India (Central technical coordination & major-port dock safety)',
    url: 'https://dgfasli.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-22',
    roleSummary:
      'OSH statutes (Factories Act, 1948 & OSHWC Code, 2020), model safety rules, statutory format guidance, and technical coordination with State DISH offices.',
  },
  shramSuvidha: {
    id: 'shramSuvidha',
    title: 'Shram Suvidha Portal (LIN & Inspection Reports)',
    authority: 'Ministry of Labour & Employment, Government of India',
    level: 'Central',
    jurisdiction: 'India (Central & participating State inspectorates)',
    url: 'https://shramsuvidha.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-20',
    roleSummary:
      'Unified Labour Identification Number (LIN), annual returns, and randomized web-based inspection notices/reports for registered establishments.',
  },
  clcStates: {
    id: 'clcStates',
    title: 'CLC(C) State Labour Departments Directory',
    authority: 'Chief Labour Commissioner (Central)',
    level: 'Central',
    jurisdiction: 'All States & UTs + Central Sphere RLC(C)/ALC(C)',
    url: 'https://clc.gov.in/state-labour-departments/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-22',
    roleSummary:
      'Official directory to verify Central vs State sphere contacts and locate your exact State/UT labour department website.',
  },
  moleStates: {
    id: 'moleStates',
    title: 'MoLE State Government Labour Departments List',
    authority: 'Ministry of Labour & Employment',
    level: 'Central',
    jurisdiction: 'All States & UTs',
    url: 'https://www.labour.gov.in/state-government-labour-departments',
    publishedDate: null,
    lastVerifiedDate: null,
    roleSummary:
      'Ministry directory linking to State and UT labour department websites. Confirm live link availability directly.',
  },
  samadhan: {
    id: 'samadhan',
    title: 'SAMADHAN Portal (Central Sphere Claims & Disputes)',
    authority: 'Ministry of Labour & Employment / CLC(C)',
    level: 'Central',
    jurisdiction: 'Central Sphere (and listed state integrations)',
    url: 'https://samadhan.labour.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-22',
    roleSummary:
      'Portal for wage, overtime, gratuity, and industrial-dispute filings. Requires OTP/identity verification; employer is notified in personal claims.',
  },
  dgms: {
    id: 'dgms',
    title: 'Directorate General of Mines Safety (DGMS)',
    authority: 'Ministry of Labour & Employment',
    level: 'Central',
    jurisdiction: 'India — Mines, quarries, and oilfields (Central Sphere)',
    url: 'https://www.dgms.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-22',
    roleSummary:
      'Safety inspections, accident reporting, and statutory compliance for mines and oilfields outside State factory inspectorate jurisdiction.',
  },
  indiaCode: {
    id: 'indiaCode',
    title: 'India Code — Central Acts Repository',
    authority: 'Legislative Department, Ministry of Law & Justice',
    level: 'Central',
    jurisdiction: 'India',
    url: 'https://www.indiacode.nic.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-20',
    roleSummary:
      'Official text of OSHWC Code, 2020 (Sec. 34–35, 39(3), 121), Factories Act, 1948 (Sec. 7A, 41, 118A), Code on Wages, 2019, and IR Code, 2020.',
  },
  rtiOnline: {
    id: 'rtiOnline',
    title: 'RTI Online Portal (DoPT)',
    authority: 'Department of Personnel & Training',
    level: 'Central',
    jurisdiction: 'India (Central Public Authorities)',
    url: 'https://rtionline.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-20',
    roleSummary:
      'Reference for RTI procedural tracking; note RTI Act Sec. 8(1)(g) and OSHWC Sec. 39(3) protect confidential complaint sources from disclosure.',
  },
  cpgrams: {
    id: 'cpgrams',
    title: 'CPGRAMS — Public Grievance Portal',
    authority: 'Department of Administrative Reforms & Public Grievances',
    level: 'Central',
    jurisdiction: 'India (Central ministries & linked State cells)',
    url: 'https://pgportal.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-27',
    roleSummary:
      'Non-emergency escalation portal for prolonged administrative inaction on labour/safety complaints. Unverified anonymous filings are not acted upon.',
  },
  pib: {
    id: 'pib',
    title: 'Press Information Bureau (Official Releases)',
    authority: 'Ministry of Information & Broadcasting',
    level: 'Central',
    jurisdiction: 'India',
    url: 'https://pib.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-20',
    roleSummary:
      'Official notifications on labour-code enforcement timelines and scope notes (including Whistle Blowers Protection Act commencement status).',
  },
  nalsa: {
    id: 'nalsa',
    title: 'NALSA Free Legal Aid & District Legal Services Authorities',
    authority: 'National Legal Services Authority',
    level: 'District',
    jurisdiction: 'All Districts in India (Helpline 15100)',
    url: 'https://nalsa.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-22',
    roleSummary:
      'Locate your District Legal Services Authority (DLSA) for free legal advice on retaliation risks, safety complaints, and formal claims.',
  },
  pencil: {
    id: 'pencil',
    title: 'PENCIL Portal — Child & Adolescent Labour Reporting',
    authority: 'Ministry of Labour & Employment',
    level: 'District',
    jurisdiction: 'All Districts in India (District Nodal Officers)',
    url: 'https://pencil.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-22',
    roleSummary:
      'Report suspected child (<14 yrs) or hazardous adolescent (14–18 yrs) employment in factories to the District Nodal Officer.',
  },
  emergency112: {
    id: 'emergency112',
    title: 'Dial 112 Emergency Response Support System',
    authority: 'Ministry of Home Affairs',
    level: 'Central',
    jurisdiction: 'India',
    url: 'https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'National emergency response line (112) for immediate life-safety, fire, gas leak, or workplace injury emergencies.',
  },
  sachet: {
    id: 'sachet',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    authority: 'National Disaster Management Authority (NDMA)',
    level: 'Central',
    jurisdiction: 'India',
    url: 'https://sachet.ndma.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-27',
    roleSummary:
      'Official public hazard alerts and advisories for off-site industrial or environmental emergencies.',
  },
  cpcbDirectory: {
    id: 'cpcbDirectory',
    title: 'CPCB Directory of SPCBs & PCCs',
    authority: 'Central Pollution Control Board',
    level: 'Central',
    jurisdiction: 'All States & UTs',
    url: 'https://cpcb.gov.in/spcbs-pccs',
    publishedDate: null,
    lastVerifiedDate: '2026-12-20',
    roleSummary:
      'Locate the responsible State Pollution Control Board (SPCB) or UT Pollution Control Committee (PCC) for factory emissions, effluent, or hazardous waste.',
  },
  indiaDirectory: {
    id: 'indiaDirectory',
    title: 'National Portal of India — Government Directory',
    authority: 'National Informatics Centre (NIC)',
    level: 'District',
    jurisdiction: 'India — Central, State, and District websites',
    url: 'https://www.india.gov.in/directory',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Verify official district collectorate, fire service, and state-department `.gov.in` / `.nic.in` portals.',
  },
  mhDish: {
    id: 'mhDish',
    title: 'Directorate of Industrial Safety & Health (DISH), Maharashtra',
    authority: 'Maharashtra Labour Department',
    level: 'State',
    jurisdiction: 'Maharashtra',
    url: 'https://labour.maharashtra.gov.in/en/allied-offices/directorate-of-industrial-safety-and-health',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Factory registration, licensing, safety inspections, accident inquiries, and OSH notices across Maharashtra districts.',
  },
  mhMpcb: {
    id: 'mhMpcb',
    title: 'Maharashtra Pollution Control Board (MPCB) — Complaints FAQ',
    authority: 'Maharashtra Pollution Control Board',
    level: 'State',
    jurisdiction: 'Maharashtra',
    url: 'https://mpcb.gov.in/en/faq',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Industrial air, water, odour, and hazardous-waste complaint guidance in Maharashtra.',
  },
  mhDdma: {
    id: 'mhDdma',
    title: 'District Disaster Management Institutions — Maharashtra',
    authority: 'Maharashtra State Disaster Management Authority',
    level: 'District',
    jurisdiction: 'Maharashtra (all districts)',
    url: 'https://sdma.maharashtra.gov.in/en/key-disaster-management-institutions-in-the-maharashtra/',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Explains District Disaster Management Authority (DDMA) coordination for Major Accident Hazard (MAH) off-site risks.',
  },
  tnLabour: {
    id: 'tnLabour',
    title: 'Tamil Nadu Labour Department Portal',
    authority: 'Government of Tamil Nadu',
    level: 'State',
    jurisdiction: 'Tamil Nadu',
    url: 'https://labour.tn.gov.in/',
    publishedDate: null,
    lastVerifiedDate: null,
    roleSummary:
      'State labour department gateway for Tamil Nadu wage/dispute offices and industrial safety directorate notices.',
  },
  tnDish: {
    id: 'tnDish',
    title: 'Directorate of Industrial Safety & Health (DISH), Tamil Nadu',
    authority: 'Government of Tamil Nadu',
    level: 'State',
    jurisdiction: 'Tamil Nadu',
    url: 'https://dish.tn.gov.in/',
    publishedDate: null,
    lastVerifiedDate: null,
    roleSummary:
      'Official Tamil Nadu DISH portal for factory safety licensing, inspections, and statutory compliance records. Confirm live link directly.',
  },
  tnPcb: {
    id: 'tnPcb',
    title: 'Tamil Nadu Pollution Control Board — Complaint Help Desk',
    authority: 'Tamil Nadu Pollution Control Board',
    level: 'State',
    jurisdiction: 'Tamil Nadu',
    url: 'https://www.tnpcb.gov.in/helpdesk.php',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Regional office contacts and public complaint help desk for factory emissions or effluent in Tamil Nadu.',
  },
  kaLabour: {
    id: 'kaLabour',
    title: 'Karnataka Department of Labour Portal',
    authority: 'Government of Karnataka',
    level: 'State',
    jurisdiction: 'Karnataka',
    url: 'https://labour.karnataka.gov.in/',
    publishedDate: null,
    lastVerifiedDate: null,
    roleSummary:
      'Verify district Labour Officer vs Department of Factories, Boilers, Industrial Safety & Health links in Karnataka.',
  },
  kaPcb: {
    id: 'kaPcb',
    title: 'Karnataka State Pollution Control Board (KSPCB)',
    authority: 'Karnataka State Pollution Control Board',
    level: 'State',
    jurisdiction: 'Karnataka',
    url: 'https://kspcb.karnataka.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-05-12',
    roleSummary:
      'Environmental complaint portal for Karnataka. Last recorded check is over 180 days old — verify the current complaint link before relying.',
  },
  gjDish: {
    id: 'gjDish',
    title: 'Directorate of Industrial Safety & Health (DISH), Gujarat',
    authority: 'Government of Gujarat',
    level: 'State',
    jurisdiction: 'Gujarat',
    url: 'https://dish.gujarat.gov.in/',
    publishedDate: null,
    lastVerifiedDate: null,
    roleSummary:
      'Gujarat factory safety, inspection, and hazardous-unit compliance portal. Confirm live page availability directly.',
  },
  gjPcb: {
    id: 'gjPcb',
    title: 'Gujarat Pollution Control Board — Online Complaints',
    authority: 'Gujarat Pollution Control Board',
    level: 'State',
    jurisdiction: 'Gujarat',
    url: 'https://gpcb.gujarat.gov.in/webpages/complaints.html',
    publishedDate: null,
    lastVerifiedDate: '2026-11-25',
    roleSummary:
      'Online complaint filing and status instructions for industrial pollution in Gujarat.',
  },
  dlDish: {
    id: 'dlDish',
    title: 'Directorate of Industrial Safety & Health — NCT of Delhi',
    authority: 'Delhi Labour Department',
    level: 'State',
    jurisdiction: 'NCT of Delhi',
    url: 'https://labour.delhi.gov.in/labour/directorate-industrial-safety-and-health',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Delhi factory safety inspectorate covering notices, registrations, and workplace safety complaints.',
  },
  dlPcb: {
    id: 'dlPcb',
    title: 'Delhi Pollution Control Committee (DPCC)',
    authority: 'Delhi Pollution Control Committee',
    level: 'State',
    jurisdiction: 'NCT of Delhi',
    url: 'https://dpcc.delhigovt.nic.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-12-01',
    roleSummary:
      'Environmental complaint portal for industrial emissions, effluent, and waste within NCT of Delhi.',
  },
  upLabour: {
    id: 'upLabour',
    title: 'Uttar Pradesh Labour Department Portal',
    authority: 'Government of Uttar Pradesh',
    level: 'State',
    jurisdiction: 'Uttar Pradesh',
    url: 'https://uplabour.gov.in/',
    publishedDate: null,
    lastVerifiedDate: null,
    roleSummary:
      'Regional Labour Department and Directorate of Factories information for Uttar Pradesh. Confirm live link directly.',
  },
  upPcb: {
    id: 'upPcb',
    title: 'Uttar Pradesh Pollution Control Board (UPPCB)',
    authority: 'Uttar Pradesh Pollution Control Board',
    level: 'State',
    jurisdiction: 'Uttar Pradesh',
    url: 'https://www.uppcb.up.gov.in/',
    publishedDate: null,
    lastVerifiedDate: '2026-08-22',
    roleSummary:
      'Regional office listings and environmental disclosures for industrial units in Uttar Pradesh.',
  },
  upDdma: {
    id: 'upDdma',
    title: 'About District Disaster Management Authorities — UP',
    authority: 'Uttar Pradesh State Disaster Management Authority',
    level: 'District',
    jurisdiction: 'Uttar Pradesh (all districts)',
    url: 'https://www.sdma.up.gov.in/public/about-ddma',
    publishedDate: null,
    lastVerifiedDate: '2026-07-18',
    roleSummary:
      'Explains District Disaster Management Authority (DDMA) off-site coordination for major industrial hazards in Uttar Pradesh.',
  },
});

export const STATES = Object.freeze([
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    inspectorateName: 'Directorate of Industrial Safety & Health (DISH), Maharashtra',
    primarySourceId: 'mhDish',
    environmentSourceId: 'mhMpcb',
    districtSourceId: 'mhDdma',
    districts: Object.freeze([
      'Pune',
      'Thane',
      'Mumbai Suburban',
      'Nagpur',
      'Nashik',
      'Chhatrapati Sambhajinagar',
    ]),
    districtNote:
      'Verify the specific district DISH Deputy/Assistant Director circle office before filing; industrial belts (MIDC estates) may also involve regional MPCB offices and the District Collectorate / DDMA for Major Accident Hazard units.',
    variationNote:
      'DISH covers factory safety, boiler coordination, and statutory notices; wage, bonus, or conciliation disputes route separately to the State Labour Commissionerate (or CLC(C) for Central Sphere establishments).',
    isFallback: false,
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    inspectorateName: 'Directorate of Industrial Safety & Health (DISH), Tamil Nadu',
    primarySourceId: 'tnDish',
    environmentSourceId: 'tnPcb',
    districtSourceId: 'indiaDirectory',
    districts: Object.freeze([
      'Chennai',
      'Coimbatore',
      'Tiruppur',
      'Kancheepuram',
      'Hosur (Krishnagiri)',
      'Madurai',
    ]),
    districtNote:
      'Check the district Joint/Deputy Director of Industrial Safety & Health circle on dish.tn.gov.in; for SIPCOT/industrial estate emissions verify the district TNPCB office.',
    variationNote:
      'DISH inspects factory safety and hazardous processes while the Tamil Nadu Labour Department handles minimum wages, shops, and industrial disputes.',
    isFallback: false,
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    inspectorateName: 'Department of Factories, Boilers, Industrial Safety & Health, Karnataka',
    primarySourceId: 'kaLabour',
    environmentSourceId: 'kaPcb',
    districtSourceId: 'indiaDirectory',
    districts: Object.freeze([
      'Bengaluru Urban',
      'Bengaluru Rural',
      'Mysuru',
      'Belagavi',
      'Dakshina Kannada',
      'Dharwad',
    ]),
    districtNote:
      'Confirm whether the factory falls under an urban Bengaluru division or a regional Factories & Boilers division; note the KSPCB source date is stale and should be re-checked directly.',
    variationNote:
      'Karnataka integrates Boilers inspection alongside Factories & Industrial Safety & Health; confirm the district Labour Officer separately for wage claims.',
    isFallback: false,
  },
  {
    id: 'gujarat',
    name: 'Gujarat',
    inspectorateName: 'Directorate of Industrial Safety & Health (DISH), Gujarat',
    primarySourceId: 'gjDish',
    environmentSourceId: 'gjPcb',
    districtSourceId: 'indiaDirectory',
    districts: Object.freeze([
      'Ahmedabad',
      'Surat',
      'Vadodara',
      'Bharuch (Ankleshwar)',
      'Rajkot',
      'Jamnagar',
    ]),
    districtNote:
      'Chemical and GIDC clusters (e.g., Ankleshwar, Vapi, Vatva) involve coordinated oversight across DISH regional offices, GPCB regional officers, and the District Collectorate / Local Crisis Group.',
    variationNote:
      'Verify Gujarat DISH portal live availability and district circle jurisdiction directly before submitting statutory records or complaints.',
    isFallback: false,
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi',
    inspectorateName: 'Directorate of Industrial Safety & Health, Labour Dept, NCT of Delhi',
    primarySourceId: 'dlDish',
    environmentSourceId: 'dlPcb',
    districtSourceId: 'indiaDirectory',
    districts: Object.freeze([
      'North West Delhi',
      'South Delhi',
      'East Delhi',
      'West Delhi',
      'Central Delhi',
      'Shahdara',
    ]),
    districtNote:
      'Central Government / PSU / Railway / Bank / Airport workplaces located inside Delhi fall under Central Sphere (CLC(C) / SAMADHAN), not the NCT Labour Department.',
    variationNote:
      'Verify district Labour Office vs Chief Inspector of Factories / DISH office and DPCC for pollution/emissions concerns.',
    isFallback: false,
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    inspectorateName: 'Directorate of Factories, Labour Department, Uttar Pradesh',
    primarySourceId: 'upLabour',
    environmentSourceId: 'upPcb',
    districtSourceId: 'upDdma',
    districts: Object.freeze([
      'Gautam Buddha Nagar (Noida)',
      'Ghaziabad',
      'Kanpur Nagar',
      'Lucknow',
      'Agra',
      'Varanasi',
    ]),
    districtNote:
      'Check the regional Assistant/Deputy Director of Factories office alongside the district Labour Commissionerate and DDMA for off-site hazardous-unit emergencies.',
    variationNote:
      'Confirm UP Labour portal live URL and applicable state rules directly; Central Sphere units in UP route to CLC(C) / DGMS.',
    isFallback: false,
  },
  {
    id: 'other_state_ut',
    name: 'Other State / Union Territory (Do Not Substitute)',
    inspectorateName: 'Respective State Chief Inspector of Factories / DISH / UT Labour Dept',
    primarySourceId: 'clcStates',
    environmentSourceId: 'cpcbDirectory',
    districtSourceId: 'indiaDirectory',
    districts: Object.freeze([]),
    districtNote:
      'Never submit to another state’s portal. Use the CLC(C) State Labour Departments Directory, CPCB SPCB/PCC Directory, and National Portal of India Directory to locate your exact `.gov.in` or `.nic.in` office.',
    variationNote:
      'Forms, notice-reply windows, fee rules, and online inspection portals vary significantly by State and UT.',
    isFallback: true,
  },
]);

export const SPHERES = Object.freeze([
  {
    id: 'state_private',
    label: 'State Sphere — Private Factory / Workshop / State PSU',
    note: 'Routine factory safety, statutory records, and inspection notices are handled by your State DISH / Chief Inspector of Factories.',
  },
  {
    id: 'central_sphere',
    label: 'Central Sphere — Mine, Oilfield, Major Port, Railway, Defence, or Central PSU',
    note: 'State DISH officers do NOT govern mines (DGMS) or major-port dock safety (DGFASLI); wages/IR route to CLC(C) via SAMADHAN.',
  },
  {
    id: 'contract_outsourced',
    label: 'Contract / Outsourced Worker Deployed Inside a Factory',
    note: 'Jurisdiction follows the PRINCIPAL EMPLOYER’s establishment sphere (IR Code Sec. 2(b) / OSHWC Code), not only the staffing agency’s office.',
  },
  {
    id: 'unsure',
    label: 'Not Sure (Check Sphere First)',
    note: 'Check your payslip, appointment letter, workplace statutory notice board, or LIN on Shram Suvidha before selecting an office.',
  },
]);

export const CONCERN_TYPES = Object.freeze([
  {
    id: 'factory_safety_hazard',
    label: 'Unguarded Machinery, Blocked Exits, Fire, PPE, or Unsafe Work Conditions',
    departmentType: 'State DISH / Chief Inspector of Factories',
    steps: Object.freeze([
      'Move away from immediate danger; for active fire, gas leak, or entrapment call 112 right away.',
      'Confirm State vs Central sphere and locate the district DISH / Factory Inspectorate circle.',
      'Prepare factual observations (shift, bay/area, hazard type, date/time) on a personal device without copying trade secrets.',
      'If filing a safety inspection complaint, explicitly note whether you withhold consent to source disclosure under OSHWC Sec. 39(3) / Factories Act Sec. 118A.',
    ]),
    documents: Object.freeze([
      'Factory legal name, unit address, and Principal Employer name (if contract worker)',
      'Your own employment proof (ID card, payslip, or gate pass — keep copies privately)',
      'Dated factual hazard log (location, time, risk observed, anonymized witness count)',
      'Existing notice board details or LIN (only if publicly displayed to workers)',
    ]),
    confidentialitySummary:
      'OSHWC Code Sec. 39(3) (and legacy Factories Act Sec. 118A) bars inspectors from disclosing the source of a safety complaint without consent, overriding RTI. This is NOT guaranteed anonymity — small teams may still infer who complained.',
  },
  {
    id: 'inspection_notice_compliance',
    label: 'Understanding or Responding to an Inspection Notice / Improvement Order',
    departmentType: 'State DISH / Shram Suvidha Inspectorate',
    steps: Object.freeze([
      'Verify the notice reference number, issuing officer designation, inspection date, and statutory section cited.',
      'Cross-check whether the notice appears on the official Shram Suvidha or State DISH portal (watch for fake/fraudulent notices).',
      'Gather the specific statutory safety registers, test certificates, and corrective-action proof referenced in the notice.',
      'Submit the formal compliance reply only through the official portal or designated DISH office within the stated statutory window.',
    ]),
    documents: Object.freeze([
      'Copy of the inspection notice / observation memo and LIN',
      'Approved factory layout plan, licence copy, and Notice of Occupation',
      'Updated corrective-action report with dated photos or third-party test certificates',
      'Competent-person certificates for lifts, hoists, chains, or pressure vessels (if cited)',
    ]),
    confidentialitySummary:
      'Compliance replies are formal establishment filings and are NOT confidential worker complaints. Redact unrelated worker PII before sharing sample records externally.',
  },
  {
    id: 'chemical_pollution_offsite',
    label: 'Chemical Leak, Smoke Plume, Effluent Discharge, or Off-Site Hazard',
    departmentType: 'State Pollution Control Board (SPCB/PCC) + District DDMA + DISH',
    steps: Object.freeze([
      'If there is an active plume, odour causing distress, or spill threatening residents, evacuate upwind, call 112, and check SACHET alerts.',
      'For off-site community risk, coordinate with the District Magistrate / DDMA Local Crisis Group.',
      'For emissions, effluent, or hazardous waste outside factory walls, report to your SPCB/PCC regional office.',
      'For inside-plant worker exposure, report separately to State DISH / Chief Inspector of Factories.',
    ]),
    documents: Object.freeze([
      'Approximate date, time window, wind/odour notes observed from a safe distance',
      'General industrial estate/landmark (avoid posting your exact home address publicly)',
      'Any SACHET alert reference or earlier complaint docket number',
      'For establishments: On-Site Emergency Plan & MSDS summary (submitted to official authority only)',
    ]),
    confidentialitySummary:
      'SPCB/PCC portals typically require contact details for complaint tracking; verify privacy prompts directly on your state board portal.',
  },
  {
    id: 'accident_dangerous_occurrence',
    label: 'Workplace Accident, Serious Injury, Fatality, or Dangerous Occurrence',
    departmentType: 'State DISH + District Magistrate / Emergency 112',
    steps: Object.freeze([
      'Ensure immediate medical rescue and call 112; preserve the scene safely except to prevent further harm.',
      'Establishments must submit statutory accident / dangerous-occurrence intimation to DISH within the state-notified timeframe.',
      'Workers or families should keep medical discharge summaries, FIR/MLC copy (if filed), and employment proof privately.',
      'Seek free legal advice on compensation/retaliation risks via NALSA (15100) or the District Legal Services Authority.',
    ]),
    documents: Object.freeze([
      'Accident/near-miss register entry (for establishments) and shift attendance record',
      'Hospital/medical records (kept strictly private — do NOT upload publicly)',
      'Photos/notes of unsafe condition only if safely and lawfully taken',
      'Insurance / ESIC details (if covered) and prior DISH intimation acknowledgement',
    ]),
    confidentialitySummary:
      'Formal accident inquiries and compensation proceedings record witness and claimant identities; OSHWC Sec. 39(3) protects safety-tip sources, not formal tribunal claimants.',
  },
  {
    id: 'wage_retaliation_escalation',
    label: 'Unpaid Wages, Overtime, Deduction, or Retaliation After Raising Safety Issue',
    departmentType: 'State Labour Commissionerate / CLC(C) SAMADHAN + NALSA 15100',
    steps: Object.freeze([
      'Distinguish safety complaints (DISH) from monetary/dismissal claims (Labour Commissioner / CLC(C) SAMADHAN).',
      'Document any sudden shift change, suspension, threat, or wage deduction chronologically on a personal device.',
      'Contact NALSA Helpline 15100 or a registered trade union before signing any coerced resignation or settlement.',
      'Remember individual monetary claims require notice to the employer — complete anonymity is not possible.',
    ]),
    documents: Object.freeze([
      'Appointment letter, payslips, bank salary credit history, and shift schedule',
      'Neutral chronology of retaliation events and prior safety-complaint docket number (kept private)',
      'Written show-cause, transfer, or termination notices received by you',
      'EPF/ESIC passbook (only your own account) if deductions are disputed',
    ]),
    confidentialitySummary:
      'Employer MUST be notified in personal wage, overtime, gratuity, or dismissal disputes (Code on Wages Sec. 45 / SAMADHAN). Consider collective trade-union filing if retaliation risk is high.',
  },
  {
    id: 'child_adolescent_labour',
    label: 'Suspected Child (<14 yrs) or Hazardous Adolescent (14–18 yrs) Labour',
    departmentType: 'District Nodal Officer (PENCIL) + Childline 1098 + DISH',
    steps: Object.freeze([
      'For immediate danger or trafficking indicators, call 1098 (Childline) or 112 right away.',
      'For non-immediate reporting, use the official PENCIL Portal to route to the District Nodal Officer (DNO).',
      'Record only observable facts (location, approximate shift hours, visible hazard) without photographing children’s faces publicly.',
      'Save the PENCIL Complaint Reference Number privately for follow-up.',
    ]),
    documents: Object.freeze([
      'Factory/workshop name, landmark, and shift timings observed safely',
      'Brief factual description of work observed (no unredacted photos of minors)',
      'Any prior 1098 / local labour office acknowledgement number',
    ]),
    confidentialitySummary:
      'PENCIL collects contact/incident details to route to the District Nodal Officer and prevent spam; absolute anonymity cannot be promised if witness testimony is needed.',
  },
]);

export const INSPECTION_NOTICE_TYPES = Object.freeze([
  {
    id: 'routine-risk-based',
    category: 'routine',
    title: 'Routine / Risk-Based Inspection Notice',
    shortCode: 'Shram Suvidha / DISH',
    statutoryBasis: 'OSHWC Code Sec. 34–35; Factories Act Sec. 8–9',
    severity: 'info',
    workerExplanation:
      'An inspector-cum-facilitator visits to check general safety, hours, welfare facilities, and statutory registers. Workers may speak factually about unsafe conditions; a visit is not automatically tied to a complaint.',
    establishmentExplanation:
      'Scheduled or randomized web-based inspection notice linked to your LIN. Keep approved layout plans, statutory registers, test certificates, and Safety Committee minutes ready for verification.',
    recordsReviewed: Object.freeze([
      'Factory licence, approved layout plan & LIN details',
      'Attendance, hours & overtime registers',
      'Welfare provisions (drinking water, toilets, first aid, canteen/creche where applicable)',
    ]),
    nextStepTip:
      'Confirm the inspection order number on Shram Suvidha or your State DISH portal before sharing records or allowing entry to unverified visitors.',
    sourceId: 'shramSuvidha',
  },
  {
    id: 'improvement-notice',
    category: 'corrective',
    title: 'Improvement Notice / Compliance Observation Memo',
    shortCode: 'Corrective Action',
    statutoryBasis: 'OSHWC Code Sec. 35; State Factory Rules',
    severity: 'warning',
    workerExplanation:
      'Lists specific defects found during inspection (such as missing machine guards, obstructed fire exits, or expired lift certificates) and directs the occupier to fix them within a stated timeframe.',
    establishmentExplanation:
      'Formal written notice specifying non-compliances and a rectification window. Respond within the official timeframe with documented corrective evidence — missing deadlines can escalate to prosecution or prohibition orders.',
    recordsReviewed: Object.freeze([
      'Specific observation item list and cited statutory sections',
      'Photographic/engineering proof of defect rectification',
      'Updated Safety Committee action-taken entry',
    ]),
    nextStepTip:
      'Check the exact deadline printed on the official notice itself; timelines vary by state rules and hazard severity.',
    sourceId: 'dgfasli',
  },
  {
    id: 'prohibition-stop-work',
    category: 'urgent',
    title: 'Prohibition / Stop-Work Order (Imminent Danger)',
    shortCode: 'Imminent Hazard',
    statutoryBasis: 'Factories Act Sec. 40 / 40A; OSHWC Code Sec. 35(1)(c)',
    severity: 'danger',
    workerExplanation:
      'Issued when machinery, boilers, buildings, or chemical processes pose immediate danger to life or limb. Work in the prohibited zone must pause until certified safe by the inspectorate.',
    establishmentExplanation:
      'Legally binding direction prohibiting use of unsafe plant, process, or building section until defects are eliminated and official clearance is recorded. Operating in breach carries severe statutory penalties.',
    recordsReviewed: Object.freeze([
      'Stability certificate / competent-person structural or equipment report',
      'Hazardous-process risk assessment & emergency shutdown logs',
      'Written re-inspection clearance from DISH / Chief Inspector',
    ]),
    nextStepTip:
      'If workers are ordered to keep working inside a prohibited area, leave the hazard zone safely and dial 112 / alert DISH and NALSA (15100).',
    sourceId: 'indiaCode',
  },
  {
    id: 'accident-inquiry-notice',
    category: 'investigation',
    title: 'Accident / Dangerous Occurrence Inquiry Notice',
    shortCode: 'Post-Incident',
    statutoryBasis: 'OSHWC Code Sec. 10–11; Factories Act Sec. 88–88A',
    severity: 'danger',
    workerExplanation:
      'Issued after a serious injury, fatality, explosion, toxic leak, or major structural collapse to examine root causes, safety lapses, and statutory compliance.',
    establishmentExplanation:
      'Requires preserving the incident site (except rescue), filing mandatory accident/dangerous-occurrence reports, and producing shift, training, medical, and maintenance records to the inquiring officer.',
    recordsReviewed: Object.freeze([
      'Accident & dangerous occurrence register',
      'Pre-incident maintenance, PPE issue & safety training records',
      'Medical/hospital reports and statutory intimation acknowledgement',
    ]),
    nextStepTip:
      'Workers/families should keep independent copies of medical discharge records and seek NALSA (15100) guidance if compensation or intimidation arises.',
    sourceId: 'dgfasli',
  },
  {
    id: 'equipment-pressure-notice',
    category: 'corrective',
    title: 'Lifting Gear, Hoist, Lift & Pressure Vessel Safety Notice',
    shortCode: 'Statutory Test',
    statutoryBasis: 'Factories Act Sec. 28, 29, 31; OSHWC Standards',
    severity: 'warning',
    workerExplanation:
      'Flags missing or expired competent-person safety certificates for cranes, hoists, lifts, chains, or pressurized tanks/boilers that can burst or fail under load.',
    establishmentExplanation:
      'Requires halting uncertified equipment until a recognized competent person completes statutory inspection/testing and issues valid certificates displayed or filed as required by state rules.',
    recordsReviewed: Object.freeze([
      'Hoist, lift, crane, and lifting-tackle examination certificates',
      'Pressure plant / air receiver / boiler inspection certificates',
      'Safe Working Load (SWL) markings on shop-floor equipment',
    ]),
    nextStepTip:
      'Verify that the competent person’s authorization certificate is valid in your specific state before relying on any test report.',
    sourceId: 'mhDish',
  },
  {
    id: 'hazardous-process-mah',
    category: 'investigation',
    title: 'Hazardous Process / On-Site Emergency Plan Notice',
    shortCode: 'MAH / Chemical',
    statutoryBasis: 'Factories Act Chapter IVA (Sec. 41A–41H); OSHWC Sec. 18 & 36',
    severity: 'warning',
    workerExplanation:
      'Applies to factories handling hazardous chemicals or processes. Workers have statutory rights to hazard information, Safety Data Sheets (MSDS), protective gear, and medical surveillance.',
    establishmentExplanation:
      'Requires updated Material Safety Data Sheets, worker training logs, periodic health examinations, tested On-Site Emergency Plan, and coordination with District DDMA for off-site plans.',
    recordsReviewed: Object.freeze([
      'Safety Policy, MSDS/chemical inventory & process safety dossier',
      'On-Site Emergency Plan & mock-drill log',
      'Occupational Health Centre / AFIH medical examination records',
    ]),
    nextStepTip:
      'Confirm state-specific hazardous-process rules and SPCB consent conditions alongside DISH inspection notices.',
    sourceId: 'cpcbDirectory',
  },
]);

export const STATUTORY_SAFETY_RECORDS = Object.freeze([
  {
    id: 'rec-licence-plan',
    category: 'licensing',
    title: 'Factory Licence, Notice of Occupation & Approved Layout Plan',
    keptBy: 'Factory Occupier / Manager',
    workerAccess: 'Summary particulars & statutory notices must be displayed on workplace notice boards; full plans stay with management and DISH.',
    statutoryBasis: 'Factories Act Sec. 6–7 / OSHWC Code Sec. 3 & 19',
    whatToCheck: 'Legal entity name, occupier/manager name, licensed worker count, installed power, and exit/fire-route layout match reality.',
    sourceId: 'dgfasli',
  },
  {
    id: 'rec-safety-committee',
    category: 'governance',
    title: 'Safety Committee Minutes & Action-Taken Register',
    keptBy: 'Occupier (mandatory for specified/hazardous factories)',
    workerAccess: 'Equal worker-representative seats apply where mandated; representatives review minutes and track unresolved hazards.',
    statutoryBasis: 'Factories Act Sec. 41G / OSHWC Code Sec. 22',
    whatToCheck: 'Regular meeting dates, hazard items raised by worker reps, target dates, and documented closures.',
    sourceId: 'indiaCode',
  },
  {
    id: 'rec-testing-certs',
    category: 'equipment',
    title: 'Hoist, Lift, Lifting Tackle, Pressure Vessel & Stability Certificates',
    keptBy: 'Occupier / Chief Maintenance Engineer',
    workerAccess: 'Safe Working Load (SWL) and inspection-due tags should be visible on equipment; full certificates are verified during inspections.',
    statutoryBasis: 'Factories Act Sec. 28, 29, 31 / State Rules',
    whatToCheck: 'Inspection date, next-due date, competent person authorization number, and stamped Safe Working Load.',
    sourceId: 'dgfasli',
  },
  {
    id: 'rec-health-medical',
    category: 'health',
    title: 'Worker Health & Periodic Medical Examination Register',
    keptBy: 'Certifying Surgeon / Factory Medical Officer (AFIH)',
    workerAccess: 'Workers are entitled to know their own fitness/exposure examination findings; coworkers’ medical data must stay confidential.',
    statutoryBasis: 'Factories Act Sec. 41C / OSHWC Code Sec. 6 & 18',
    whatToCheck: 'Pre-employment and periodic check-up dates for hazardous-process staff, without sharing others’ medical records.',
    sourceId: 'dgfasli',
  },
  {
    id: 'rec-accident-nearmiss',
    category: 'incidents',
    title: 'Accident, Injury, Near-Miss & Dangerous Occurrence Register',
    keptBy: 'Occupier / Safety Officer',
    workerAccess: 'Workers involved in an incident should keep their own private dated note and medical discharge summary alongside official filings.',
    statutoryBasis: 'Factories Act Sec. 88–88A / OSHWC Code Sec. 10–11',
    whatToCheck: 'Date, shift, area, injury category, corrective steps taken, and proof of statutory intimation to DISH.',
    sourceId: 'shramSuvidha',
  },
  {
    id: 'rec-msds-emergency',
    category: 'chemical',
    title: 'On-Site Emergency Plan, Mock-Drill Log & MSDS Sheets',
    keptBy: 'Occupier / Site Incident Controller (hazardous units)',
    workerAccess: 'Chemical hazards, safe-handling steps, emergency exits, and alarm/evacuation instructions must be accessible in understandable language.',
    statutoryBasis: 'Factories Act Sec. 41B / OSHWC Code Sec. 18 & 36',
    whatToCheck: 'Plain-language chemical hazard sheets, emergency contacts, mock-drill frequency, and DDMA coordination notes.',
    sourceId: 'mhDdma',
  },
]);

export const CONFIDENTIAL_REPORTING_RULES = Object.freeze([
  {
    id: 'rule-oshwc-39-3',
    badge: 'Confirmed Source Non-Disclosure',
    tone: 'success',
    title: 'OSHWC Code Sec. 39(3) & Legacy Factories Act Sec. 118A',
    plainExplanation:
      'Inspectors cannot disclose who filed a workplace safety complaint without your consent — and cannot tell the employer during an inspection that the visit happened because of a complaint. This overrides the RTI Act. Unauthorized disclosure by an official carries penalties under Sec. 121.',
    importantLimit:
      'NOT true anonymity: the authority knows your identity to process the complaint, and in a small team or niche shift an employer may still guess who reported.',
    sourceId: 'indiaCode',
  },
  {
    id: 'rule-rti-8-1-g',
    badge: 'Confirmed RTI Exemption',
    tone: 'info',
    title: 'RTI Act, 2005 Section 8(1)(g)',
    plainExplanation:
      'Public authorities may refuse third-party RTI requests that would endanger someone’s physical safety or expose a confidential enforcement source.',
    importantLimit:
      'Protects against third-party RTI snooping, but does NOT block court orders or disclosure required in formal personal adjudication.',
    sourceId: 'rtiOnline',
  },
  {
    id: 'rule-dopt-anonymous',
    badge: 'Confirmed Restriction',
    tone: 'warning',
    title: 'Anonymous / Pseudonymous Filings & Portal OTP Rules',
    plainExplanation:
      'Under DoPT/CVC instructions and digital portal rules (SAMADHAN, CPGRAMS), complaints without verifiable contact details are generally closed without action. Online portals require mobile OTP or email verification.',
    importantLimit:
      'Distinguish "anonymous to the authority" (usually unacted/untrackable) from "identified privately to DISH with source non-disclosure invoked under Sec. 39(3)".',
    sourceId: 'cpgrams',
  },
  {
    id: 'rule-wage-employer-notice',
    badge: 'Confirmed Limitation',
    tone: 'danger',
    title: 'Individual Wage, Overtime & Dismissal Claims Notify the Employer',
    plainExplanation:
      'When you claim unpaid wages, overtime, gratuity, bonus, or wrongful dismissal on SAMADHAN or before a Labour Commissioner, the authority MUST notify the employer to verify payroll and respond.',
    importantLimit:
      'Employer confidentiality is structurally impossible for personal recovery claims. If retaliation risk is high, speak with NALSA (15100) or a registered trade union.',
    sourceId: 'samadhan',
  },
  {
    id: 'rule-wbpa-scope',
    badge: 'Scope Warning',
    tone: 'warning',
    title: 'Whistle Blowers Protection Act, 2014 Does NOT Cover Private Factories',
    plainExplanation:
      'That statute applies only to disclosures concerning public servants and has not been brought into force/notified. Companies Act Sec. 177(9) creates internal company vigil committees — not external labour-inspectorate protection.',
    importantLimit:
      'Never assume private corporate ethics hotlines offer statutory immunity from retaliation.',
    sourceId: 'pib',
  },
]);

export const SAFE_EVIDENCE_MATRIX = Object.freeze([
  Object.freeze({
    safe: 'Your own ID card, appointment letter, payslips, shift roster showing your hours, and bank salary statements.',
    avoid: 'Coworkers’ unredacted Aadhaar, PAN, bank numbers, medical files, or private HR folders.',
    why: 'Proves your employment lawfully without exposing colleagues or triggering data-privacy risks.',
  }),
  Object.freeze({
    safe: 'Personal dated hazard diary written off-duty on your personal phone, referencing official notice boards or public displays.',
    avoid: 'Company trade secrets, client databases, proprietary process formulas, or restricted control-room logs.',
    why: 'Protects workers from civil or criminal counter-claims unrelated to workplace safety.',
  }),
  Object.freeze({
    safe: 'Drafting and saving docket numbers on a personal device using private mobile data.',
    avoid: 'Using employer laptops, corporate email, or office Wi-Fi to file or store complaints.',
    why: 'Corporate networks and endpoint security tools frequently log browser history and external uploads.',
  }),
]);

export const STATUS_MILESTONES = Object.freeze([
  {
    id: 'prepared_local',
    step: 1,
    label: 'Prepared locally',
    summary: 'Jurisdiction, documents, and confidentiality notes prepared on your personal device.',
    whoControls: 'You (Civic Help Setu stores notes locally only; nothing is submitted).',
    nextAction: 'Double-check the official `.gov.in` / `.nic.in` portal URL and submit directly if you choose to file.',
  },
  {
    id: 'submitted_official',
    step: 2,
    label: 'Submitted on official portal',
    summary: 'You have filed directly on an official DISH, Shram Suvidha, PENCIL, SAMADHAN, or SPCB portal and received a reference ID.',
    whoControls: 'The receiving government department.',
    nextAction: 'Store only the reference/docket number and date privately (never paste OTPs, Aadhaar, or names here).',
  },
  {
    id: 'assigned_inspection',
    step: 3,
    label: 'Assigned / Inspection scheduled',
    summary: 'The competent authority has assigned an Inspector-cum-Facilitator, Nodal Officer, or hearing date.',
    whoControls: 'The designated inspectorate or conciliation officer.',
    nextAction: 'Keep factual records ready; for OSHWC safety complaints, remember to avoid discussing the filing inside monitored work channels.',
  },
  {
    id: 'notice_or_action',
    step: 4,
    label: 'Notice issued / Compliance pending',
    summary: 'An improvement notice, prohibition order, observation memo, or inquiry direction has been recorded by the authority.',
    whoControls: 'Inspectorate verification & establishment compliance.',
    nextAction: 'Check official portal status using your private docket ID. If immediate danger persists, call 112.',
  },
  {
    id: 'followup_or_closed',
    step: 5,
    label: 'Escalated or closed',
    summary: 'Case either closed with action taken, disputed, or escalated through supervisory review / CPGRAMS / DLSA.',
    whoControls: 'Supervisory authority / appellate forum (if contested).',
    nextAction: 'For prolonged inaction on non-emergency central matters, review CPGRAMS (`pgportal.gov.in`) or consult NALSA (15100).',
  },
]);

export const PRIVACY_SAFE_SAMPLE_NOTES = Object.freeze([
  Object.freeze({
    id: 'sample-note-1',
    isSample: true,
    referenceId: 'SAMPLE-DISH-2026-104',
    stateId: 'maharashtra',
    districtName: 'Pune',
    department: 'State DISH (Safety Inspection)',
    concernLabel: 'Blocked fire exit & missing machine guard (Bay B)',
    statusId: 'assigned_inspection',
    confidentialityChoice: 'source_non_disclosure_requested',
    recordedDate: '2026-12-08',
    lastCheckedDate: '2026-12-19',
    note: '[Sample — Privacy-Safe] Synthetic walkthrough record. No complainant name, phone number, Aadhaar, or employer trade secret stored.',
  }),
  Object.freeze({
    id: 'sample-note-2',
    isSample: true,
    referenceId: 'SAMPLE-SS-2026-089',
    stateId: 'gujarat',
    districtName: 'Bharuch (Ankleshwar)',
    department: 'Shram Suvidha / DISH (Notice Review)',
    concernLabel: 'Pressure-vessel test certificate renewal check',
    statusId: 'notice_or_action',
    confidentialityChoice: 'establishment_filing_not_confidential',
    recordedDate: '2026-11-26',
    lastCheckedDate: '2026-12-15',
    note: '[Sample — Privacy-Safe] Synthetic establishment-side improvement notice check showing statutory certificate tracking.',
  }),
]);

export const CONFIDENTIALITY_CHOICES = Object.freeze([
  { id: 'source_non_disclosure_requested', label: 'Safety complaint — source non-disclosure requested (OSHWC Sec. 39(3))' },
  { id: 'establishment_filing_not_confidential', label: 'Establishment notice reply (formal filing, not confidential)' },
  { id: 'individual_claim_employer_notified', label: 'Individual wage/retaliation claim (employer notified)' },
  { id: 'portal_unconfirmed', label: 'Portal privacy/confidentiality rule not yet confirmed' },
]);
