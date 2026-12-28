/**
 * @file catalog.js
 * @description Structured catalog for Issue #6474:
 * District Registrar Marriage Certificate Correction and Delayed Registration Workflow.
 *
 * PROVENANCE POLICY:
 * - Official links reference only verified HTTPS Indian government / statutory
 *   domains checked for this workflow. Unverified local fees, private phone numbers,
 *   and live submission endpoints are never fabricated.
 * - Source entries carry explicit `lastVerifiedDate` and availability states
 *   (`verified`, `stale`, `unavailable`, `conflicting`, `incomplete`) so the UI
 *   and tests honestly surface outdated or unreachable official references.
 * - All illustrative sample cases carry `isIllustrativeSample: true`,
 *   `officiallyConfirmed: false`, and masked synthetic references.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'www.indiacode.nic.in',
  'indiacode.nic.in',
  'services.india.gov.in',
  'edistrict.delhigovt.nic.in',
  'revenue.delhi.gov.in',
  'www.igrmaharashtra.gov.in',
  'igrmaharashtra.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'portal.mcgm.gov.in',
  'tnreginet.gov.in',
  'kaveri.karnataka.gov.in',
  'edistrict.kerala.gov.in',
  'pearl.registration.kerala.gov.in',
  'igrsup.gov.in',
  'enagar.gujarat.gov.in',
  'rgmwb.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'digilocker.gov.in',
]);

export const NON_IMPERSONATION_NOTICE =
  'Independent Civic Information — Not a Government Portal. Civic Help Setu does NOT submit marriage applications, process corrections, condone registration delays, verify legal eligibility, access registrar databases, or retrieve live official status. Always confirm current rules, fees, appointments, and outcomes directly through the linked official government authority.';

export const LEGAL_FRAMEWORKS = Object.freeze([
  {
    id: 'hindu_marriage_act',
    label: 'Hindu Marriage Act, 1955 (Section 8)',
    summary:
      'Applies to already solemnised marriages where both spouses are Hindu, Buddhist, Jaina, or Sikh. State rules determine forms, fees, witnesses, and delayed registration conditions.',
    validityNote:
      'Under Section 8, omission to enter a marriage in the register does not invalidate an otherwise validly solemnised Hindu marriage, though registration provides evidentiary proof and may be compulsory under state rules.',
    witnessRule: 'Typically 2 or 3 adult witnesses with original photo ID (varies by state rules).',
    noticePeriod: 'No 30-day pre-marriage notice for already solemnised marriages; appointment queues vary by office.',
    appealBasis: 'Administrative review/appeal as provided under applicable state marriage registration rules.',
  },
  {
    id: 'special_marriage_act',
    label: 'Special Marriage Act, 1954 (Civil Marriage)',
    summary:
      'Secular civil marriage framework for Indian citizens regardless of religion. Also permits registration of already celebrated marriages under Chapter III (Section 16) where statutory conditions are met.',
    validityNote:
      'Requires statutory notice and compliance with age, prohibited relationship, and marital status conditions before the Marriage Officer.',
    witnessRule: '3 adult witnesses must appear physically with original photo ID and address proof.',
    noticePeriod: '30-day public notice period before solemnisation (or 30-day notice for registration under Section 16).',
    appealBasis:
      'Under Sections 8(2) and 17, refusal to solemnise after objection or refusal to register under Chapter III may be appealed to the District Court within 30 days of the refusal order.',
  },
  {
    id: 'state_compulsory_act',
    label: 'State Compulsory Marriage Registration Rules / Act',
    summary:
      'State-specific statutes and compulsory registration orders (e.g., Delhi, Maharashtra, Tamil Nadu, Kerala, Karnataka, Gujarat, West Bengal, UP) enacted following Supreme Court directions.',
    validityNote:
      'Local rules govern whether registration is filed with the SDM, Sub-Registrar, Municipal Corporation, or Gram Panchayat / LSGD registrar, plus late fees and condonation tiers.',
    witnessRule: 'Check the state rule schedule (commonly 2 to 3 adult witnesses who attended the marriage or can verify identity).',
    noticePeriod: 'Depends on the state act and whether the application is filed within the normal window or as a delayed registration.',
    appealBasis: 'Follow the written refusal order for departmental appeal, Registrar General escalation, or court remedy where specified.',
  },
]);

export const WORKFLOW_TYPES = Object.freeze([
  {
    id: 'registration',
    label: 'New Marriage Registration',
    shortDesc: 'Identify the competent registrar, statutory route, documents, witnesses, and appointment portal.',
  },
  {
    id: 'retrieval',
    label: 'Certificate Retrieval / Certified Copy',
    shortDesc: 'Find official download portals, certified copy procedures, and record-search steps for older entries.',
  },
  {
    id: 'correction',
    label: 'Clerical Error Correction',
    shortDesc: 'Separate minor typographical errors from substantive changes and prepare supporting evidence.',
  },
  {
    id: 'delayed_registration',
    label: 'Delayed Registration (Where Permitted)',
    shortDesc: 'Check condonation requirements, late-fee rules, explanatory affidavits, and physical verification steps.',
  },
  {
    id: 'rejection_escalation',
    label: 'Rejected Application / Escalation',
    shortDesc: 'Obtain written reasons, follow statutory appeal deadlines (including 30-day District Court appeal under SMA), or file grievances/RTI.',
  },
]);

export const CORRECTION_TYPES = Object.freeze([
  {
    id: 'clerical',
    label: 'Clerical / Typographical Error',
    allowedGuidance:
      'Minor spelling mismatches, transposed digits, or transcription typos compared to original source records may often be rectified by the issuing Registrar/SDM with an application, original certificate, documentary proof, and affidavit.',
  },
  {
    id: 'substantive',
    label: 'Substantive Change (e.g., full name change, date of marriage, party identity)',
    allowedGuidance:
      'Substantive changes that alter legal identity, marriage date, or core register entries are generally NOT accepted as simple clerical corrections. Confirm whether a fresh gazette/legal order or competent court direction is required.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    code: 'DL',
    name: 'NCT of Delhi',
    authorityName: 'Sub-Divisional Magistrate (SDM) / Marriage Registrar Office',
    nodalDepartment: 'Revenue Department, Government of NCT of Delhi',
    portalUrl: 'https://edistrict.delhigovt.nic.in/',
    appointmentUrl: 'https://edistrict.delhigovt.nic.in/',
    statusUrl: 'https://edistrict.delhigovt.nic.in/',
    residencyRule: 'Where marriage was solemnised OR where either spouse resides in Delhi within the SDM jurisdiction.',
    correctionNote:
      'Minor clerical errors are requested through the issuing SDM / e-District channel with supporting identity proofs, original certificate, and self-attested/notarized affidavit. Substantive post-registration changes are generally restricted.',
    delayedNote:
      'Marriages left unregistered can be submitted as delayed/old marriage registrations via e-District Delhi or the jurisdictional SDM with affidavit explaining the delay, ceremony proof, witnesses, and applicable late fee per current order.',
    retrievalNote:
      'Use e-District Delhi for digitally issued certificates; older manual register entries require a certified copy request at the issuing SDM office.',
    escalationNote:
      'Request a written deficiency/rejection order from the SDM. Escalate administrative delays via District Magistrate / Revenue Department grievance channels, or file a statutory appeal in District Court within 30 days for Special Marriage Act refusals.',
    districts: [
      { id: 'dl-central', name: 'Central Delhi', officeNote: 'SDM (Civil Lines / Karol Bagh / Kotwali) per current Revenue Department jurisdiction map.' },
      { id: 'dl-south', name: 'South Delhi', officeNote: 'SDM (Saket / Hauz Khas / Mehrauli); verify exact PIN/ward mapping on e-District Delhi.' },
      { id: 'dl-north', name: 'North Delhi', officeNote: 'SDM (Alipur / Model Town / Narela); confirm Tatkal vs. regular slot rules before visiting.' },
    ],
    sourceIds: ['src-delhi-edistrict', 'src-delhi-revenue'],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    authorityName: 'Registrar of Marriages / Sub-Registrar / Municipal Corporation Ward Registrar',
    nodalDepartment: 'Department of Registration and Stamps (IGR Maharashtra) / Urban Local Bodies',
    portalUrl: 'https://www.igrmaharashtra.gov.in/',
    appointmentUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    statusUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    residencyRule: 'Place of marriage solemnisation OR jurisdiction of either spouse’s residence (verify municipal ward vs. IGR Sub-Registrar coverage).',
    correctionNote:
      'File a written/online rectification representation to the exact Registrar who issued the certificate (Municipal Ward Registrar or Sub-Registrar) with original certificate, matching ID/school proofs, and notarized affidavit.',
    delayedNote:
      'Applications outside the normal filing window (commonly beyond 60–90 days depending on the applicable rule) trigger delayed registration scrutiny, an affidavit explaining the delay, ceremony proof, witnesses, and late fees published by the authority.',
    retrievalNote:
      'Check Aaple Sarkar or the issuing municipal portal (e.g., MyBMC for Greater Mumbai); older registers require certified extract applications at the original ward/sub-registrar office.',
    escalationNote:
      'Seek written refusal reasons. Use the issuing municipal/IGR appellate officer, Aaple Sarkar grievance tracking, or District Court appeal (within 30 days for SMA Sections 8(2)/17).',
    districts: [
      { id: 'mh-mumbai', name: 'Mumbai (BMC Limits)', officeNote: 'BMC Ward Office Marriage Registrar handles municipal registrations; verify whether ward office or IGR Sub-Registrar applies for your Act.' },
      { id: 'mh-pune', name: 'Pune', officeNote: 'Pune Municipal Corporation / Cantonment / Gram Panchayat Registrar or IGR Sub-Registrar depending on solemnisation venue and Act.' },
      { id: 'mh-nagpur', name: 'Nagpur', officeNote: 'Verify NMC zonal office vs. District Registrar jurisdiction prior to booking.' },
    ],
    sourceIds: ['src-mh-igr', 'src-mh-aaple', 'src-mh-mcgm'],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    authorityName: 'Sub-Registrar Office (Marriage Registrar)',
    nodalDepartment: 'Registration Department, Government of Tamil Nadu (TNREGINET)',
    portalUrl: 'https://tnreginet.gov.in/',
    appointmentUrl: 'https://tnreginet.gov.in/',
    statusUrl: 'https://tnreginet.gov.in/',
    residencyRule: 'Sub-Registrar Office covering the place of solemnisation or prescribed residential jurisdiction.',
    correctionNote:
      'Typographical/clerical discrepancies are reviewed by the registering Sub-Registrar Office with supporting school/passport records and sworn affidavit. Substantive register alterations typically require higher authority or court clearance.',
    delayedNote:
      'Under Tamil Nadu rules, delayed filings beyond the initial statutory window require online submission on TNREGINET, explanatory affidavit, proof of ceremony, witness presence, and applicable late fee.',
    retrievalNote:
      'Use TNREGINET account dashboard and certified extract services; note registration volume/year/SRO name for pre-digitisation records.',
    escalationNote:
      'Track status inside TNREGINET. Escalate stalled or rejected files to the District Registrar (Administration), Registration Department control channels, or District Court (within 30 days under SMA).',
    districts: [
      { id: 'tn-chennai', name: 'Chennai', officeNote: 'Verify SRO boundary (e.g., Central/South/North Chennai zones) on TNREGINET before appointment.' },
      { id: 'tn-coimbatore', name: 'Coimbatore', officeNote: 'Sub-Registrar Office matched to hall/residence jurisdiction; carry original witness IDs.' },
      { id: 'tn-madurai', name: 'Madurai', officeNote: 'Check SRO allocation and token timing on TNREGINET.' },
    ],
    sourceIds: ['src-tn-reginet'],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    authorityName: 'Sub-Registrar / Marriage Registrar',
    nodalDepartment: 'Department of Stamps and Registration, Government of Karnataka (Kaveri 2.0)',
    portalUrl: 'https://kaveri.karnataka.gov.in/',
    appointmentUrl: 'https://kaveri.karnataka.gov.in/',
    statusUrl: 'https://kaveri.karnataka.gov.in/',
    residencyRule: 'Sub-Registrar Office where the marriage was solemnised or where either spouse resides per state rule.',
    correctionNote:
      'Clerical errors require a representation to the original Sub-Registrar Office / Kaveri service channel with supporting official records (SSLC/passport/birth proof) and notarized affidavit.',
    delayedNote:
      'Old/unregistered marriages can be initiated through Kaveri 2.0 where permitted, with ceremony evidence, age/address proofs, witness verification, delay affidavit, and applicable penalty fee.',
    retrievalNote:
      'Digitally signed certificates are retrieved via Kaveri 2.0 using registration particulars; older manual registers require an in-person certified copy application at the issuing SRO.',
    escalationNote:
      'Obtain written objection/rejection memo. Escalate to District Registrar (Stamps & Registration) or District Court (for SMA refusals within 30 days).',
    districts: [
      { id: 'ka-bengaluru-urban', name: 'Bengaluru Urban', officeNote: 'Jurisdictional SRO mapped by ward/address on Kaveri 2.0; confirm peak slot wait times.' },
      { id: 'ka-mysuru', name: 'Mysuru', officeNote: 'Verify jurisdictional Sub-Registrar Office before fee payment.' },
    ],
    sourceIds: ['src-ka-kaveri'],
  },
  {
    code: 'KL',
    name: 'Kerala',
    authorityName: 'Local Self-Government Registrar / Sub-Registrar Office (PEARL)',
    nodalDepartment: 'Local Self Government Department (LSGD) / Registration Department, Kerala',
    portalUrl: 'https://edistrict.kerala.gov.in/',
    appointmentUrl: 'https://pearl.registration.kerala.gov.in/',
    statusUrl: 'https://edistrict.kerala.gov.in/',
    residencyRule:
      'Verify whether the marriage falls under Common Rules (Local Body Secretary/Registrar) or Special/Personal Law registration at the Sub-Registrar Office.',
    correctionNote:
      'Submit clerical correction proof to the exact issuing registrar (local body office or SRO). Do not mix Common Rules certificate requests with Special Marriage Act SRO records.',
    delayedNote:
      'Delayed registration permission and fine tiers depend on how many days/years have elapsed since solemnisation and which statutory rule applies. Confirm current fee order before filing.',
    retrievalNote:
      'Check e-District Kerala and issuing LSGD/PEARL records depending on registration type and year.',
    escalationNote:
      'Request written reasons for refusal or delay. Escalate to the Deputy Director of Panchayats / Municipal Secretary / District Registrar as applicable, or District Court for SMA appeals.',
    districts: [
      { id: 'kl-ernakulam', name: 'Ernakulam', officeNote: 'Check Kochi Corporation / local Panchayat vs. SRO jurisdiction depending on applicable rule.' },
      { id: 'kl-thiruvananthapuram', name: 'Thiruvananthapuram', officeNote: 'Confirm whether Common Rules local body or PEARL SRO portal handles your record.' },
    ],
    sourceIds: ['src-kl-edistrict', 'src-kl-pearl'],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    authorityName: 'Registrar of Marriages / Sub-Registrar (Tehsil / District)',
    nodalDepartment: 'Stamp and Registration Department, Government of Uttar Pradesh (IGRSUP)',
    portalUrl: 'https://igrsup.gov.in/',
    appointmentUrl: 'https://igrsup.gov.in/',
    statusUrl: 'https://igrsup.gov.in/',
    residencyRule: 'Sub-Registrar Office covering place of marriage or residence of either spouse.',
    correctionNote:
      'Clerical correction requests must be confirmed directly at the issuing Sub-Registrar / District Registrar office with original certificate, ID proofs, and affidavit.',
    delayedNote:
      'Delayed filings require an explanatory affidavit, ceremony proof, and applicable late fee structure published on IGRSUP. Note portal maintenance windows may interrupt status checks.',
    retrievalNote:
      'Use the Marriage Registration Verification / applicant portal on IGRSUP when online; visit the issuing SRO for older ledger entries.',
    escalationNote:
      'Request written objection notes from the Sub-Registrar and escalate to the District Registrar / Inspector General of Registration, or District Court for SMA refusals.',
    districts: [
      { id: 'up-lucknow', name: 'Lucknow', officeNote: 'Verify zonal Sub-Registrar jurisdiction on IGRSUP before visiting.' },
      { id: 'up-gbn', name: 'Gautam Buddh Nagar (Noida)', officeNote: 'Confirm tehsil/SRO mapping and physical verification schedule.' },
    ],
    sourceIds: ['src-up-igrsup'],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    authorityName: 'Registrar of Marriages (Municipal / Gram Panchayat / Taluka)',
    nodalDepartment: 'Urban Development / Revenue & Registration Authorities (e-Nagar)',
    portalUrl: 'https://enagar.gujarat.gov.in/',
    appointmentUrl: 'https://enagar.gujarat.gov.in/',
    statusUrl: 'https://enagar.gujarat.gov.in/',
    residencyRule: 'Place of solemnisation or residence within the concerned Municipal Corporation, Nagarpalika, or Gram Panchayat.',
    correctionNote:
      'Approach the issuing Registrar office with original certificate, supporting official proofs, and sworn affidavit. Confirm current local body fees and forms.',
    delayedNote:
      'Delayed registration rules and late-fee slabs differ across urban local bodies and panchayats; confirm current notification directly before paying fees.',
    retrievalNote:
      'Urban civic certificates may be queried on e-Nagar; check physical registers at Taluka/Panchayat offices for older records.',
    escalationNote:
      'Seek written rejection reasons and follow the published municipal/district appellate route.',
    districts: [
      { id: 'gj-ahmedabad', name: 'Ahmedabad', officeNote: 'Verify AMC ward zone vs. outlying Nagarpalika/Panchayat office.' },
    ],
    sourceIds: ['src-gj-enagar'],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    authorityName: 'Marriage Officer / Hindu Marriage Registrar',
    nodalDepartment: 'Registrar General of Marriages, Government of West Bengal (RGMWB)',
    portalUrl: 'https://rgmwb.gov.in/',
    appointmentUrl: 'https://rgmwb.gov.in/',
    statusUrl: 'https://rgmwb.gov.in/',
    residencyRule: 'Territorial Marriage Officer mapped to residential jurisdiction or solemnisation place under the applicable Act.',
    correctionNote:
      'Confirm whether the entry is held by a Hindu Marriage Registrar or Special Marriage Officer listed on RGMWB before submitting a correction application.',
    delayedNote:
      'Confirm delay condonation and verification rules directly with the assigned Marriage Officer and RGMWB notices.',
    retrievalNote:
      'Use RGMWB online verification/lookup where digitised; older books require certified extracts from the issuing Marriage Officer.',
    escalationNote:
      'Escalate administrative refusals to the Registrar General of Marriages office; SMA refusals may be appealed to the District Court within 30 days.',
    districts: [
      { id: 'wb-kolkata', name: 'Kolkata', officeNote: 'Confirm the specific Marriage Officer jurisdiction directory on RGMWB.' },
    ],
    sourceIds: ['src-wb-rgmwb'],
  },
  {
    code: 'OTHER',
    name: 'Other State / Union Territory',
    authorityName: 'District Registrar / Sub-Registrar / SDM / Municipal Registrar (Verify Locally)',
    nodalDepartment: 'State Registration / Revenue / Local Self-Government Department',
    portalUrl: 'https://services.india.gov.in/',
    appointmentUrl: 'https://services.india.gov.in/',
    statusUrl: 'https://services.india.gov.in/',
    residencyRule: 'Generally place of marriage solemnisation OR jurisdiction where either spouse resides for the state-prescribed minimum period.',
    correctionNote:
      'Clerical correction rules vary by state. Always confirm the exact authority, form, fee, and affidavit format published by your state portal.',
    delayedNote:
      'Delayed registration permission, condonation authority, and late-fee slabs differ sharply across states. Do not rely on another state’s timeline or fee.',
    retrievalNote:
      'Start from the National Government Services Portal to locate your state’s official marriage certificate portal.',
    escalationNote:
      'Obtain a written order stating reasons for delay or rejection. Use state appellate officers, CPGRAMS (for participating authorities), RTI, or District Court appeal (within 30 days under SMA).',
    districts: [
      { id: 'other-district', name: 'Verify local district / ward office', officeNote: 'Confirm territorial jurisdiction with the District Registrar, SDM, or Municipal Corporation before visiting.' },
    ],
    sourceIds: ['src-india-gov', 'src-indiacode-sma', 'src-indiacode-hma'],
  },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-indiacode-sma',
    title: 'Special Marriage Act, 1954 (Sections 8, 9, 10, 16, 17)',
    url: 'https://www.indiacode.nic.in/',
    jurisdiction: 'All India',
    stateCode: 'ALL',
    department: 'Legislative Department, Ministry of Law and Justice (India Code)',
    category: 'statute',
    lastVerifiedDate: '2026-12-20',
    availability: 'verified',
    note: 'Central statutory text governing civil marriage notice (30 days), objections inquiry, Chapter III registration, and 30-day District Court appeals under Sections 8(2) and 17.',
  },
  {
    id: 'src-indiacode-hma',
    title: 'Hindu Marriage Act, 1955 (Section 8 — Registration)',
    url: 'https://www.indiacode.nic.in/',
    jurisdiction: 'All India',
    stateCode: 'ALL',
    department: 'Legislative Department, Ministry of Law and Justice (India Code)',
    category: 'statute',
    lastVerifiedDate: '2026-12-20',
    availability: 'verified',
    note: 'Section 8 empowers states to make Hindu marriage registration rules; omission to register does not invalidate an otherwise lawful customary Hindu marriage.',
  },
  {
    id: 'src-india-gov',
    title: 'National Government Services Portal — Marriage Services',
    url: 'https://services.india.gov.in/',
    jurisdiction: 'All India',
    stateCode: 'ALL',
    department: 'National Informatics Centre (NIC)',
    category: 'directory',
    lastVerifiedDate: '2026-12-18',
    availability: 'verified',
    note: 'Official directory pointing citizens to state-specific marriage registration and certificate retrieval portals.',
  },
  {
    id: 'src-digilocker',
    title: 'DigiLocker — Digital Certificate Retrieval (Where Issued)',
    url: 'https://digilocker.gov.in/',
    jurisdiction: 'All India (Participating States Only)',
    stateCode: 'ALL',
    department: 'Ministry of Electronics and Information Technology (MeitY)',
    category: 'retrieval',
    lastVerifiedDate: '2026-12-15',
    availability: 'verified',
    note: 'Availability depends on whether the issuing state/department publishes marriage certificates to DigiLocker.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Public Grievance Redressal Portal',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'Central & Participating States',
    stateCode: 'ALL',
    department: 'DARPG, Government of India',
    category: 'escalation',
    lastVerifiedDate: '2026-12-22',
    availability: 'verified',
    note: 'Use for unresolved administrative delays or service grievances where the department participates; does not replace statutory court appeals.',
  },
  {
    id: 'src-rtionline',
    title: 'RTI Online — Request File Noting / Written Reasons',
    url: 'https://rtionline.gov.in/',
    jurisdiction: 'Central Authorities (States have separate RTI portals)',
    stateCode: 'ALL',
    department: 'DoPT, Government of India',
    category: 'escalation',
    lastVerifiedDate: '2026-12-22',
    availability: 'verified',
    note: 'For state registrar offices, check your state RTI portal or submit a written RTI application directly to the Public Information Officer (PIO).',
  },
  {
    id: 'src-delhi-edistrict',
    title: 'e-District Delhi — Marriage Registration & Status',
    url: 'https://edistrict.delhigovt.nic.in/',
    jurisdiction: 'NCT of Delhi',
    stateCode: 'DL',
    department: 'Revenue Department, GNCTD',
    category: 'portal',
    lastVerifiedDate: '2026-12-28',
    availability: 'verified',
    note: 'Official portal for Delhi marriage registration, delayed/old marriage applications, appointment booking, and certificate downloads.',
  },
  {
    id: 'src-delhi-revenue',
    title: 'Delhi Revenue Department — SDM / Marriage Officer Jurisdiction',
    url: 'https://revenue.delhi.gov.in/',
    jurisdiction: 'NCT of Delhi',
    stateCode: 'DL',
    department: 'Revenue Department, GNCTD',
    category: 'directory',
    lastVerifiedDate: '2026-11-10',
    availability: 'verified',
    note: 'Use to confirm Sub-Divisional Magistrate (SDM) office boundaries and published citizen charter rules.',
  },
  {
    id: 'src-mh-igr',
    title: 'IGR Maharashtra — Registration and Stamps Portal',
    url: 'https://www.igrmaharashtra.gov.in/',
    jurisdiction: 'Maharashtra',
    stateCode: 'MH',
    department: 'Department of Registration and Stamps, Maharashtra',
    category: 'portal',
    lastVerifiedDate: '2026-12-26',
    availability: 'verified',
    note: 'State registration portal; verify whether your district requires IGR Sub-Registrar filing or Municipal Ward Registrar filing.',
  },
  {
    id: 'src-mh-aaple',
    title: 'Aaple Sarkar — Maharashtra Citizen Services & Tracking',
    url: 'https://aaplesarkar.mahaonline.gov.in/',
    jurisdiction: 'Maharashtra',
    stateCode: 'MH',
    department: 'Government of Maharashtra',
    category: 'portal',
    lastVerifiedDate: '2026-12-20',
    availability: 'conflicting',
    note: 'Jurisdiction overlap flagged: urban Mumbai/Pune applicants may be routed to municipal portals (e.g., MyBMC/PMC) instead of Aaple Sarkar depending on ward and Act.',
  },
  {
    id: 'src-mh-mcgm',
    title: 'BMC (MyBMC) — Mumbai Marriage Registration Services',
    url: 'https://portal.mcgm.gov.in/',
    jurisdiction: 'Greater Mumbai, Maharashtra',
    stateCode: 'MH',
    department: 'Brihanmumbai Municipal Corporation',
    category: 'portal',
    lastVerifiedDate: '2026-12-10',
    availability: 'verified',
    note: 'Municipal portal reference for marriage registrations within BMC ward limits.',
  },
  {
    id: 'src-tn-reginet',
    title: 'TNREGINET — Tamil Nadu Registration Department',
    url: 'https://tnreginet.gov.in/',
    jurisdiction: 'Tamil Nadu',
    stateCode: 'TN',
    department: 'Commercial Taxes and Registration Department, Tamil Nadu',
    category: 'portal',
    lastVerifiedDate: '2026-12-28',
    availability: 'verified',
    note: 'Official portal for Hindu Marriage Act and Special Marriage Act registration, tracking, appointments, and certified extracts.',
  },
  {
    id: 'src-ka-kaveri',
    title: 'Kaveri 2.0 — Karnataka Stamps & Registration Portal',
    url: 'https://kaveri.karnataka.gov.in/',
    jurisdiction: 'Karnataka',
    stateCode: 'KA',
    department: 'Department of Stamps and Registration, Karnataka',
    category: 'portal',
    lastVerifiedDate: '2026-12-28',
    availability: 'verified',
    note: 'Official online portal for marriage registration submissions, fee payment, and digitally signed certificate downloads.',
  },
  {
    id: 'src-kl-edistrict',
    title: 'e-District Kerala — Civil Certificate Services',
    url: 'https://edistrict.kerala.gov.in/',
    jurisdiction: 'Kerala',
    stateCode: 'KL',
    department: 'Government of Kerala',
    category: 'retrieval',
    lastVerifiedDate: '2026-12-22',
    availability: 'verified',
    note: 'Check e-District Kerala and local body (LSGD) channels for Common Rules registrations vs. PEARL for SRO registrations.',
  },
  {
    id: 'src-kl-pearl',
    title: 'PEARL — Kerala Registration Department',
    url: 'https://pearl.registration.kerala.gov.in/',
    jurisdiction: 'Kerala',
    stateCode: 'KL',
    department: 'Registration Department, Government of Kerala',
    category: 'portal',
    lastVerifiedDate: null,
    availability: 'incomplete',
    note: 'Verification date pending manual re-check against current department notice. Confirm whether PEARL or LSGD/K-SMART applies to your marriage type.',
  },
  {
    id: 'src-up-igrsup',
    title: 'IGRSUP — Uttar Pradesh Marriage Registration Portal',
    url: 'https://igrsup.gov.in/',
    jurisdiction: 'Uttar Pradesh',
    stateCode: 'UP',
    department: 'Stamp and Registration Department, UP',
    category: 'portal',
    lastVerifiedDate: '2026-04-12',
    availability: 'stale',
    note: 'Last verified over 180 days ago. Portal maintenance windows occasionally interrupt online status checks — confirm current fee slabs and notices directly.',
  },
  {
    id: 'src-gj-enagar',
    title: 'e-Nagar Gujarat — Urban Civic Marriage Registration',
    url: 'https://enagar.gujarat.gov.in/',
    jurisdiction: 'Gujarat (Urban Local Bodies)',
    stateCode: 'GJ',
    department: 'Urban Development Department, Gujarat',
    category: 'portal',
    lastVerifiedDate: '2026-05-01',
    availability: 'unavailable',
    note: 'Marked unavailable during last manual check — verify link reachability or approach the concerned Municipal/Nagarpalika Registrar directly.',
  },
  {
    id: 'src-wb-rgmwb',
    title: 'RGMWB — Registrar General of Marriages, West Bengal',
    url: 'https://rgmwb.gov.in/',
    jurisdiction: 'West Bengal',
    stateCode: 'WB',
    department: 'Registrar General of Marriages, Government of West Bengal',
    category: 'portal',
    lastVerifiedDate: '2026-12-27',
    availability: 'verified',
    note: 'Official portal for Marriage Officer directory, online applications, and certificate retrieval.',
  },
]);

export const BASE_DOCUMENT_CHECKLIST = Object.freeze([
  {
    id: 'doc-age-proof',
    title: 'Age proof of both spouses',
    examples: 'Birth certificate, 10th/SSLC passing certificate, or valid passport.',
    workflows: ['registration', 'delayed_registration'],
    required: true,
  },
  {
    id: 'doc-address-proof',
    title: 'Jurisdiction address proof',
    examples: 'Voter ID, passport, electricity bill, registered rent agreement, or state-accepted ID showing residence in the registrar’s area.',
    workflows: ['registration', 'delayed_registration', 'correction'],
    required: true,
  },
  {
    id: 'doc-marital-status',
    title: 'Marital status affidavit / prior decree',
    examples: 'Unmarried affidavit; divorce decree or former spouse’s death certificate if applicable.',
    workflows: ['registration', 'delayed_registration'],
    required: true,
  },
  {
    id: 'doc-ceremony-proof',
    title: 'Proof of solemnisation (religious / customary marriages)',
    examples: 'Wedding invitation card, joint ceremony photos, marriage hall receipt, or religious officiant slip.',
    workflows: ['registration', 'delayed_registration'],
    required: true,
    note: 'Required for already solemnised marriages; not applicable before civil solemnisation under Special Marriage Act.',
  },
  {
    id: 'doc-witness-ids',
    title: 'Witness photo ID & address proofs + photographs',
    examples: '2–3 adult witnesses (strictly 3 under Special Marriage Act) bringing original government photo IDs and self-attested copies.',
    workflows: ['registration', 'delayed_registration'],
    required: true,
  },
  {
    id: 'doc-original-cert',
    title: 'Original marriage certificate / existing entry copy',
    examples: 'Previously issued certificate or certified extract showing the exact entry to retrieve or correct.',
    workflows: ['retrieval', 'correction', 'rejection_escalation'],
    required: true,
  },
  {
    id: 'doc-correction-proof',
    title: 'Authoritative supporting document proving the correct spelling/value',
    examples: 'School certificate, birth record, passport, or official government ID matching the requested clerical correction.',
    workflows: ['correction'],
    required: true,
  },
  {
    id: 'doc-correction-affidavit',
    title: 'Sworn / notarized correction affidavit',
    examples: 'States the exact erroneous entry, the correct entry, and confirms it is a clerical/typographical correction (not a substantive identity change).',
    workflows: ['correction'],
    required: true,
  },
  {
    id: 'doc-delay-affidavit',
    title: 'Affidavit explaining reason for delayed registration',
    examples: 'Joint affidavit signed by both spouses (check if notarisation or judicial stamp value is specified by your state).',
    workflows: ['delayed_registration'],
    required: true,
  },
  {
    id: 'doc-late-fee-receipt',
    title: 'Applicable late-fee / condonation payment receipt',
    examples: 'Pay only through the official state treasury / portal receipt channel; confirm current fee schedule.',
    workflows: ['delayed_registration'],
    required: false,
  },
  {
    id: 'doc-written-refusal',
    title: 'Written refusal / deficiency memo & acknowledgement slip',
    examples: 'Date-stamped objection memo, rejection order, or portal screenshot showing reference number and date.',
    workflows: ['rejection_escalation'],
    required: true,
  },
  {
    id: 'doc-submission-chronology',
    title: 'Timeline of submission, appointments & follow-up reminders',
    examples: 'Helps track statutory appeal windows such as the 30-day District Court appeal under SMA Sections 8(2)/17.',
    workflows: ['rejection_escalation', 'retrieval'],
    required: false,
  },
]);

export const TRACKER_STAGES = Object.freeze([
  { id: 'checking_jurisdiction', label: 'Checking Jurisdiction & Act' },
  { id: 'gathering_documents', label: 'Gathering Documents & Affidavits' },
  { id: 'appointment_booked', label: 'Appointment / Slot Scheduled (User Note)' },
  { id: 'submitted_officially', label: 'Submitted via Official Portal / Counter' },
  { id: 'deficiency_raised', label: 'Deficiency / Objection Raised' },
  { id: 'rejected_written_order', label: 'Rejected — Written Order Received' },
  { id: 'appeal_or_grievance', label: 'Appeal / Grievance / RTI Filed' },
  { id: 'certificate_collected', label: 'Certificate Retrieved / Corrected' },
]);

export const SAMPLE_CASES = Object.freeze([
  {
    id: 'sample-dl-corr-01',
    maskedReference: 'DEMO-DL-****-412',
    title: 'Illustrative: Clerical spelling mismatch in spouse surname',
    stateCode: 'DL',
    districtName: 'South Delhi',
    workflowType: 'correction',
    frameworkId: 'hindu_marriage_act',
    correctionType: 'clerical',
    authorityName: 'SDM Office (Sample Placeholder)',
    stageId: 'gathering_documents',
    eventDate: '2026-11-10',
    lastUpdatedDate: '2026-12-20',
    sanitizedNotes: 'Sample only: Preparing school certificate copy and notarized affidavit for a single-letter typo.',
    origin: 'illustrative_sample',
    isIllustrativeSample: true,
    officiallyConfirmed: false,
  },
  {
    id: 'sample-tn-delay-02',
    maskedReference: 'DEMO-TN-****-208',
    title: 'Illustrative: Delayed registration enquiry for older ceremony',
    stateCode: 'TN',
    districtName: 'Chennai',
    workflowType: 'delayed_registration',
    frameworkId: 'state_compulsory_act',
    correctionType: 'clerical',
    authorityName: 'Sub-Registrar Office (Sample Placeholder)',
    stageId: 'checking_jurisdiction',
    eventDate: '2024-06-15',
    lastUpdatedDate: '2026-12-22',
    sanitizedNotes: 'Sample only: Confirming current late-fee notice and witness requirements before booking on TNREGINET.',
    origin: 'illustrative_sample',
    isIllustrativeSample: true,
    officiallyConfirmed: false,
  },
]);

export const CROSS_LINKS = Object.freeze([
  {
    to: '/guides/marriage-registration-correction',
    label: 'Marriage Registration Checklist Guide (#4788)',
    note: 'General checklist workspace across all States/UTs.',
  },
  {
    to: '/international-services',
    label: 'Overseas Marriage Navigator (#3945)',
    note: 'Cross-border and Foreign Marriage Act guidance.',
  },
  {
    to: '/grievance-department-routing',
    label: 'Grievance Department Routing',
    note: 'General public grievance escalation pathways.',
  },
]);
