/**
 * @file catalog.js
 * @description Official-source-linked reference catalog for the Government
 * Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334).
 *
 * Civic Help Setu is an independent informational platform. Do not invent fees,
 * SLA deadlines, or live statuses. Every rule, fee, limit, and authority detail
 * links to an official source with jurisdiction and last-verified date.
 */

export const HUB_META = Object.freeze({
  issueId: 7334,
  title: 'Government Scheme Beneficiary Data Correction and Identity Mismatch Hub',
  lastReviewed: '2026-12-29',
  reviewCycleDays: 90,
  disclaimer:
    'Civic Help Setu is an independent informational platform and is NOT affiliated with any government ministry, UIDAI, NPCI, PFMS, or bank. This tool provides plain-language guidance only — it cannot access live portals, verify identity, check payment status, or guarantee approval.',
  credentialWarning:
    'Never share OTPs, Aadhaar/bank PINs, MPINs, CVVs, net-banking passwords, or full unredacted document scans with agents, helpers, phone callers, WhatsApp groups, or this website. Official portals never ask for your PIN or OTP over a phone call.',
  noLiveIntegrationNotice:
    'No live integration: Statuses, Aadhaar-NPCI mapping, PFMS payment traces, and portal deadlines must be checked directly on the official government portals linked below.',
});

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'uidai_portal',
    title: 'UIDAI Official Portal & Resident Update Guidelines',
    authority: 'Unique Identification Authority of India (UIDAI)',
    jurisdiction: 'Central (All-India)',
    url: 'https://uidai.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Governs Aadhaar demographic update policy (Name update generally up to 2 times in a lifetime; Date of Birth generally 1 time in a lifetime; standard centre demographic update fee ₹75, biometric update ₹125).',
  },
  {
    id: 'myaadhaar_portal',
    title: 'myAadhaar Self-Service & Bank Seeding Status Portal',
    authority: 'UIDAI',
    jurisdiction: 'Central (All-India)',
    url: 'https://myaadhaar.uidai.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Resident login portal for online Document Update (PoI/PoA revalidation free until 2027-06-14; ₹75 offline), address update, update history, and Bank Seeding Status (NPCI mapper reflection).',
    validUntil: '2027-06-14',
    ruleNote: 'Free online Document Update window valid through 2027-06-14; offline centre fee is ₹75.',
  },
  {
    id: 'uidai_email_free_window',
    title: 'UIDAI Aadhaar App Free Email Update Window',
    authority: 'UIDAI',
    jurisdiction: 'Central (All-India)',
    url: 'https://uidai.gov.in/en/my-aadhaar/about-your-aadhaar/updating-data-on-aadhaar.html',
    lastVerified: '2026-12-29',
    tag: 'ESTIMATED',
    validUntil: '2026-12-31',
    summary:
      'Time-bound promotional window allowing email updates on the official Aadhaar App without the ₹75 demographic fee through 2026-12-31. Re-verify on uidai.gov.in after that date.',
  },
  {
    id: 'npci_dbt_mapper',
    title: 'NPCI Aadhaar Mapper & DBT Seeding Guidance',
    authority: 'National Payments Corporation of India (NPCI)',
    jurisdiction: 'Central (All-India)',
    url: 'https://www.npci.org.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Explains the distinction between bank KYC linking (possible in multiple accounts) and DBT Aadhaar Seeding on the NPCI mapper (only ONE active account receives Aadhaar-based DBT credits at a time; latest bank consent overwrites prior mapping).',
  },
  {
    id: 'pfms_portal',
    title: 'PFMS — Know Your Payment & DBT Status Tracker',
    authority: 'Controller General of Accounts, Ministry of Finance',
    jurisdiction: 'Central (All-India)',
    url: 'https://pfms.nic.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Official portal to track Direct Benefit Transfer disbursements and view rejection/failure reasons such as account mismatch, inactive account, or Aadhaar-not-seeded errors.',
  },
  {
    id: 'dbt_bharat',
    title: 'DBT Bharat — Direct Benefit Transfer Mission Portal',
    authority: 'DBT Mission, Cabinet Secretariat',
    jurisdiction: 'Central (All-India)',
    url: 'https://dbtbharat.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Central overview of Aadhaar-based Direct Benefit Transfer rules, scheme onboarding, and citizen guidance across ministries.',
  },
  {
    id: 'incometax_efiling',
    title: 'Income Tax Department e-Filing Portal',
    authority: 'Central Board of Direct Taxes (CBDT)',
    jurisdiction: 'Central (All-India)',
    url: 'https://www.incometax.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'PAN-Aadhaar link status verification and taxpayer profile reference; PAN data corrections are routed via authorized Protean (NSDL) or UTIITSL portals.',
  },
  {
    id: 'protean_pan',
    title: 'Protean (NSDL) PAN Correction & Reprint Services',
    authority: 'Protean eGov Technologies (authorized by Income Tax Dept.)',
    jurisdiction: 'Central (All-India)',
    url: 'https://www.proteantech.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Official Indian-address PAN correction fee: ₹107 (physical card + standard docs), ₹101 (paperless Aadhaar e-KYC/e-Sign + physical card), ₹72 (e-PAN only, standard), ₹66 (e-PAN only, paperless), ₹50 (reprint without changes). Address sync via Aadhaar e-KYC is free.',
  },
  {
    id: 'utiitsl_pan',
    title: 'UTIITSL PAN Change / Correction Portal',
    authority: 'UTIITSL (authorized by Income Tax Dept.)',
    jurisdiction: 'Central (All-India)',
    url: 'https://www.pan.utiitsl.com/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Second authorized agency for PAN change/correction applications (name, date of birth, father’s name, address, photo/signature).',
  },
  {
    id: 'crs_orgi',
    title: 'Civil Registration System (CRS) — Birth & Death Records',
    authority: 'Office of the Registrar General & Census Commissioner, India',
    jurisdiction: 'Central / State Registrars',
    url: 'https://dc.crsorgi.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Statutory birth certificate registration portal. Corrections to clerical errors or name insertion follow the Registration of Births and Deaths Act rules via the local municipal/panchayat Registrar; procedures and fees vary by state.',
  },
  {
    id: 'digilocker',
    title: 'DigiLocker — Official Digital Document Wallet',
    authority: 'Ministry of Electronics & Information Technology (MeitY)',
    jurisdiction: 'Central (All-India)',
    url: 'https://www.digilocker.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Fetch issuer-verified copies of Aadhaar, PAN, school marksheets, and state certificates to compare spelling/DoB discrepancies before applying for updates.',
  },
  {
    id: 'pm_kisan',
    title: 'PM-KISAN Official Portal (Farmers Corner)',
    authority: 'Ministry of Agriculture & Farmers Welfare',
    jurisdiction: 'Central (All-India)',
    url: 'https://pmkisan.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Provides e-KYC, "Updation of Self Registered Farmer", "Know Your Status", and name correction as per Aadhaar for landholding farmer beneficiaries.',
  },
  {
    id: 'nsp_portal',
    title: 'National Scholarship Portal (NSP)',
    authority: 'Ministry of Electronics & IT / Participating Ministries',
    jurisdiction: 'Central & Participating States',
    url: 'https://scholarships.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Handles One-Time Registration (OTR), Aadhaar e-KYC, and bank-seeding checks for central/state scholarship schemes. Correction windows close on scheme-specific deadlines published each academic cycle.',
  },
  {
    id: 'nfsa_portal',
    title: 'National Food Security Portal (NFSA / ONORC)',
    authority: 'Department of Food & Public Distribution',
    jurisdiction: 'Central / State Food Departments',
    url: 'https://nfsa.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Links to State/UT PDS ration card portals. Member name, DoB, address, and Fair Price Shop changes are executed by the respective State Food & Civil Supplies department.',
  },
  {
    id: 'eshram_portal',
    title: 'e-Shram Unorganised Worker Portal',
    authority: 'Ministry of Labour & Employment',
    jurisdiction: 'Central (All-India)',
    url: 'https://eshram.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Allows registered unorganised workers to update profile details (address, bank account, occupation, and sync name/DoB via Aadhaar e-KYC).',
  },
  {
    id: 'nsap_portal',
    title: 'National Social Assistance Programme (NSAP)',
    authority: 'Ministry of Rural Development',
    jurisdiction: 'Central / State Social Welfare Departments',
    url: 'https://nsap.nic.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Covers old-age, widow, and disability pensions. Disbursement verification and beneficiary bank/demographic corrections are processed through State/District Social Welfare offices.',
  },
  {
    id: 'pmjay_portal',
    title: 'Ayushman Bharat PM-JAY Beneficiary Portal',
    authority: 'National Health Authority (NHA)',
    jurisdiction: 'Central / State Health Agencies',
    url: 'https://beneficiary.nha.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Supports Aadhaar-based e-KYC and beneficiary profile verification; name/family-record discrepancies may require State Health Agency (SHA) or Ayushman Mitra review.',
  },
  {
    id: 'pmay_portal',
    title: 'PMAY-G Official Portal (Rural Housing)',
    authority: 'Ministry of Rural Development',
    jurisdiction: 'Central / State Rural Development',
    url: 'https://pmayg.nic.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Rural housing beneficiary registry; bank account freezes, name mismatches, or FTO rejections are corrected through Block/District Programme Officers.',
  },
  {
    id: 'lpg_dbt_portal',
    title: 'MyLPG / PAHAL (DBTL) Official Portal',
    authority: 'Ministry of Petroleum & Natural Gas',
    jurisdiction: 'Central (All-India)',
    url: 'https://www.mylpg.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Consumer LPG KYC, Aadhaar seeding check, and PAHAL subsidy routing via oil marketing company (Indane, Bharatgas, HP Gas) distributors.',
  },
  {
    id: 'cpgrams_portal',
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    authority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    jurisdiction: 'Central (All-India)',
    url: 'https://pgportal.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'Official escalation portal for unresolved Central ministry/department beneficiary correction delays and bank/DBT grievances. Filing is free.',
  },
  {
    id: 'rbi_ombudsman',
    title: 'RBI Integrated Ombudsman Scheme (CMS Portal)',
    authority: 'Reserve Bank of India',
    jurisdiction: 'Central (All-India)',
    url: 'https://cms.rbi.org.in/',
    lastVerified: '2026-12-29',
    tag: 'VERIFIED',
    summary:
      'If a bank fails to process KYC correction or NPCI DBT seeding/deseeding after written complaint (30-day wait or unsatisfactory reply), citizens can escalate free via CMS.',
  },
  {
    id: 'mh_aaple_sarkar',
    title: 'Maharashtra Aaple Sarkar & Grievance Portal',
    authority: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    url: 'https://aaplesarkar.mahaonline.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'State citizen service and certificate delivery portal for Maharashtra; state-specific fee schedules and service timelines are published on the portal.',
  },
  {
    id: 'up_jansunwai',
    title: 'Uttar Pradesh Jansunwai Samadhan Portal',
    authority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    url: 'https://jansunwai.up.nic.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Integrated grievance redressal portal for Uttar Pradesh state schemes, ration cards, and district-level beneficiary record disputes.',
  },
  {
    id: 'ka_seva_sindhu',
    title: 'Karnataka Seva Sindhu Portal',
    authority: 'Government of Karnataka',
    jurisdiction: 'Karnataka',
    url: 'https://sevasindhu.karnataka.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Unified state portal for Karnataka citizen services, certificates, and welfare schemes; check service-specific Sakala timelines on-portal.',
  },
  {
    id: 'tn_esevai',
    title: 'Tamil Nadu e-Sevai (TNeGA) Portal',
    authority: 'Tamil Nadu e-Governance Agency',
    jurisdiction: 'Tamil Nadu',
    url: 'https://www.tnesevai.tn.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Official Tamil Nadu portal for state certificates and e-Sevai assisted corrections; verify district centre fees and documents directly on-portal.',
  },
  {
    id: 'dl_edistrict',
    title: 'Delhi e-District Portal',
    authority: 'Government of NCT of Delhi',
    jurisdiction: 'NCT of Delhi',
    url: 'https://edistrict.delhigovt.nic.in/',
    lastVerified: '2026-12-29',
    tag: 'STATE_VARIES',
    summary:
      'Official portal for Delhi state welfare schemes, income/caste/domicile certificates, and citizen record correction applications.',
  },
  {
    id: 'india_gov_directory',
    title: 'National Portal of India — State Portals Directory',
    authority: 'National Informatics Centre (NIC)',
    jurisdiction: 'All States & UTs',
    url: 'https://www.india.gov.in/',
    lastVerified: '2026-12-29',
    tag: 'UNAVAILABLE',
    summary:
      'Use this official directory to find verified State/UT food, pension, e-District, and grievance portals when local state fee/portal rules are not individually catalogued here.',
  },
]);

export const AGENCIES = Object.freeze([
  {
    id: 'uidai',
    name: 'UIDAI / Aadhaar Seva Kendra',
    level: 'Central Statutory Authority',
    handles: ['name', 'dob', 'address'],
    cannotChange: [
      'Bank account IFSC or NPCI DBT bank choice (handled by bank branch)',
      'State ration card family member list',
      'Scheme eligibility approval or stalled instalment release',
    ],
    feeSummary: '₹75 standard demographic update at centre (₹125 with biometrics). Online Document Update PoI/PoA revalidation free until 2027-06-14.',
    feeTag: 'VERIFIED',
    limitSummary: 'Name: generally max 2 updates in lifetime. DoB: generally max 1 update in lifetime (exception process via Regional Office for special cases).',
    sourceIds: ['uidai_portal', 'myaadhaar_portal'],
    lastVerified: '2026-12-29',
  },
  {
    id: 'pan_agencies',
    name: 'Income Tax Dept. (Protean / UTIITSL)',
    level: 'Central Tax Authority (authorized portals)',
    handles: ['name', 'dob', 'address'],
    cannotChange: [
      'Aadhaar demographic records',
      'Bank DBT mapper status',
      'Scheme beneficiary enrolment list',
    ],
    feeSummary: '₹101–₹107 (physical PAN card, Indian address); ₹66–₹72 (e-PAN only); ₹50 (reprint without changes); Aadhaar-synced address update is free.',
    feeTag: 'VERIFIED',
    limitSummary: 'Supporting proof required for every name or DoB change; avoid multiple pending PAN applications.',
    sourceIds: ['incometax_efiling', 'protean_pan', 'utiitsl_pan'],
    lastVerified: '2026-12-29',
  },
  {
    id: 'crs_registrar',
    name: 'Local Registrar of Births & Deaths (CRS / Municipal / Panchayat)',
    level: 'Local / State Statutory Registrar',
    handles: ['name', 'dob'],
    cannotChange: [
      'Aadhaar or PAN automatically (you must apply to UIDAI/PAN after receiving the corrected birth certificate)',
      'Bank KYC or NPCI mapper records',
    ],
    feeSummary: 'Varies by State/UT municipal rules and delay period; check your local Registrar notice before paying.',
    feeTag: 'STATE_VARIES',
    limitSummary: 'Clerical errors or name-inclusion timelines depend on state Registration of Births and Deaths rules.',
    sourceIds: ['crs_orgi'],
    lastVerified: '2026-12-29',
  },
  {
    id: 'bank_npci',
    name: 'Your Bank Branch & NPCI DBT Mapper',
    level: 'Banking Channel / Payment Rail',
    handles: ['bank_detail', 'name', 'address'],
    cannotChange: [
      'Aadhaar demographic details (bank copies from your Aadhaar/KYC proof)',
      'Scheme sanction order or Ministry beneficiary list',
    ],
    feeSummary: '₹0 (free) for KYC update and NPCI Aadhaar DBT seeding/consent submission at your bank branch.',
    feeTag: 'VERIFIED',
    limitSummary: 'Only ONE bank account can hold active DBT Aadhaar seeding on the NPCI mapper at any time. Latest successful consent overrides earlier banks.',
    sourceIds: ['npci_dbt_mapper', 'myaadhaar_portal'],
    lastVerified: '2026-12-29',
  },
  {
    id: 'pfms',
    name: 'PFMS (Public Financial Management System)',
    level: 'Central Payment Tracking System',
    handles: ['bank_detail'],
    cannotChange: [
      'Does NOT edit Aadhaar, bank account numbers, or scheme eligibility directly',
      'Diagnostic & payment-status verification portal only',
    ],
    feeSummary: '₹0 (free informational lookup).',
    feeTag: 'VERIFIED',
    limitSummary: 'Shows payment credit/rejection reason if scheme routes through PFMS; citizens must contact scheme nodal office or bank to fix rejected records.',
    sourceIds: ['pfms_portal', 'dbt_bharat'],
    lastVerified: '2026-12-29',
  },
  {
    id: 'scheme_nodal',
    name: 'Scheme Implementing Department / Nodal Officer',
    level: 'Central / State / District Office',
    handles: ['name', 'dob', 'address', 'bank_detail'],
    cannotChange: [
      'UIDAI Aadhaar database or PAN records',
      'NPCI central mapper flag (must be updated through your bank)',
    ],
    feeSummary: 'Generally ₹0 on official portals; optional CSC facilitation fee varies by State/UT.',
    feeTag: 'STATE_VARIES',
    limitSummary: 'Re-syncs scheme database after upstream Aadhaar, birth record, or bank/NPCI corrections are completed.',
    sourceIds: ['pm_kisan', 'nsp_portal', 'nfsa_portal', 'eshram_portal', 'nsap_portal', 'pmjay_portal', 'pmay_portal', 'lpg_dbt_portal'],
    lastVerified: '2026-12-29',
  },
  {
    id: 'grievance_cpgrams',
    name: 'CPGRAMS / State Grievance / RBI Ombudsman',
    level: 'Escalation & Redressal',
    handles: ['name', 'dob', 'address', 'bank_detail'],
    cannotChange: [
      'Does not bypass missing statutory proof or lifetime update limits',
      'Cannot guarantee benefit release without verified eligibility',
    ],
    feeSummary: '₹0 (free to file grievance or Banking Ombudsman complaint).',
    feeTag: 'VERIFIED',
    limitSummary: 'RBI CMS Ombudsman generally requires waiting 30 days after a written complaint to the bank (or receiving an unsatisfactory/no reply).',
    sourceIds: ['cpgrams_portal', 'rbi_ombudsman'],
    lastVerified: '2026-12-29',
  },
]);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'central_all_india',
    name: 'Central / All-India Baseline',
    level: 'Central',
    statePortalLabel: 'National Portal of India / CPGRAMS',
    statePortalUrl: 'https://pgportal.gov.in/',
    grievancePortalName: 'CPGRAMS (pgportal.gov.in)',
    grievancePortalUrl: 'https://pgportal.gov.in/',
    localOfficeHint: 'Nearest Aadhaar Seva Kendra, home bank branch, or Block/District scheme nodal office.',
    cscFeeNote: 'Official self-service portals do not charge agent fees. Authorised CSC/kiosk charges vary by State/UT notification.',
    slaNote: 'No single nationwide SLA covers every scheme. Check scheme-specific portal notices and bank acknowledgement timelines.',
    tag: 'VERIFIED',
    lastVerified: '2026-12-29',
    sourceIds: ['uidai_portal', 'npci_dbt_mapper', 'cpgrams_portal'],
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    level: 'State',
    statePortalLabel: 'Aaple Sarkar (aaplesarkar.mahaonline.gov.in)',
    statePortalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    grievancePortalName: 'Aaple Sarkar Grievance Redressal / CPGRAMS',
    grievancePortalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    localOfficeHint: 'Setu / Aaple Sarkar Seva Kendra, Taluka Tehsil office, or District Social Welfare / Food office.',
    cscFeeNote: 'State service-centre fee schedules are published inside Aaple Sarkar per service; verify receipt before paying.',
    slaNote: 'Notified Right to Services timelines vary by department and are listed inside Aaple Sarkar (not hard-coded here).',
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
    sourceIds: ['mh_aaple_sarkar', 'uidai_portal', 'cpgrams_portal'],
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    level: 'State',
    statePortalLabel: 'Jansunwai Samadhan (jansunwai.up.nic.in)',
    statePortalUrl: 'https://jansunwai.up.nic.in/',
    grievancePortalName: 'Jansunwai Samadhan Portal',
    grievancePortalUrl: 'https://jansunwai.up.nic.in/',
    localOfficeHint: 'Jan Seva Kendra (JSK), Tehsil / Block Development Office (BDO), or District Supply / Social Welfare Office.',
    cscFeeNote: 'State kiosk/JSK user charges vary by notified circular; collect an official printed slip with reference number.',
    slaNote: 'Exact disposal timelines depend on the scheme department; track via Jansunwai registration slip (no live status here).',
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
    sourceIds: ['up_jansunwai', 'uidai_portal', 'cpgrams_portal'],
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    level: 'State',
    statePortalLabel: 'Seva Sindhu (sevasindhu.karnataka.gov.in)',
    statePortalUrl: 'https://sevasindhu.karnataka.gov.in/',
    grievancePortalName: 'Seva Sindhu / Sakala Grievance Channels',
    grievancePortalUrl: 'https://sevasindhu.karnataka.gov.in/',
    localOfficeHint: 'Karnataka One / Grama One / Bangalore One centre, Nadakacheri, or Taluka Food/Welfare office.',
    cscFeeNote: 'Official facilitation charges at Grama One / Karnataka One differ by service and are printed on the receipt.',
    slaNote: 'Service delivery deadlines are published under Karnataka Sakala rules per department; verify on Seva Sindhu.',
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
    sourceIds: ['ka_seva_sindhu', 'uidai_portal', 'cpgrams_portal'],
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    level: 'State',
    statePortalLabel: 'TNeGA e-Sevai (tnesevai.tn.gov.in)',
    statePortalUrl: 'https://www.tnesevai.tn.gov.in/',
    grievancePortalName: 'TNeGA e-Sevai / CPGRAMS',
    grievancePortalUrl: 'https://www.tnesevai.tn.gov.in/',
    localOfficeHint: 'Authorised TNeGA e-Sevai centre, Taluk Supply Office, or District Collectorate grievance counter.',
    cscFeeNote: 'Standardised e-Sevai service charges depend on certificate/correction type; request an official receipt.',
    slaNote: 'Exact timelines vary by certificate/scheme; verify directly on TNeGA e-Sevai or District office notice board.',
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
    sourceIds: ['tn_esevai', 'uidai_portal', 'cpgrams_portal'],
  },
  {
    id: 'delhi_nct',
    name: 'NCT of Delhi',
    level: 'Union Territory',
    statePortalLabel: 'Delhi e-District (edistrict.delhigovt.nic.in)',
    statePortalUrl: 'https://edistrict.delhigovt.nic.in/',
    grievancePortalName: 'Delhi e-District / CPGRAMS',
    grievancePortalUrl: 'https://edistrict.delhigovt.nic.in/',
    localOfficeHint: 'SDM / Revenue Office counter, Circle Food & Supply Office (FSO), or District Social Welfare Office.',
    cscFeeNote: 'Online self-application for most corrections is ₹0; confirm if any specific certificate attracts a statutory fee.',
    slaNote: 'Timelines are notified per service on e-District Delhi; check the acknowledgement slip for the due date.',
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
    sourceIds: ['dl_edistrict', 'uidai_portal', 'cpgrams_portal'],
  },
  {
    id: 'other_state_ut',
    name: 'Other State / UT (Not Individually Listed)',
    level: 'State / UT (Unverified Local Rules)',
    statePortalLabel: 'National Portal of India Directory (india.gov.in)',
    statePortalUrl: 'https://www.india.gov.in/',
    grievancePortalName: 'CPGRAMS (Central) / Your State Grievance Portal via india.gov.in',
    grievancePortalUrl: 'https://pgportal.gov.in/',
    localOfficeHint: 'District Collectorate citizen counter, Block/Taluka office, or verified State e-District portal.',
    cscFeeNote: 'Local state/kiosk fees are NOT catalogued here — verify on your State/UT official government website before paying.',
    slaNote: 'State-specific turnaround times are NOT available in this guide. Check the issuing department acknowledgement slip.',
    tag: 'UNAVAILABLE',
    lastVerified: '2026-12-29',
    sourceIds: ['india_gov_directory', 'cpgrams_portal', 'uidai_portal'],
  },
]);

export const MISMATCH_TYPES = Object.freeze([
  {
    id: 'name',
    label: 'Name Mismatch (Spelling, Initials, Order, or Marriage)',
    plainExplanation:
      'Occurs when initials (e.g., "R. Kumar" vs "Rajesh Kumar"), missing middle names, spelling typos, transliteration gaps, or post-marriage surname changes cause Aadhaar, bank, PAN, and scheme databases to reject e-KYC or DBT payments.',
    goldenRule:
      'Fix the single "source of truth" identity document FIRST (usually Birth Certificate / 10th Certificate / Gazette, then Aadhaar), and only AFTER it updates should you sync Bank KYC, PAN, and the scheme portal.',
    primaryAgencyIds: ['uidai', 'bank_npci', 'pan_agencies', 'scheme_nodal'],
    correctionOrder: [
      'Compare exact character-by-character spelling across Aadhaar, Birth/School Certificate, Bank Passbook, and Scheme acknowledgement (using DigiLocker where available).',
      'Pick the authoritative base document you legally want all records to match (avoid creating a third spelling).',
      'If Aadhaar itself is misspelled, update Name at an Aadhaar Seva Kendra (subject to the general 2-times-in-lifetime limit) and wait for the updated e-Aadhaar.',
      'Update Bank KYC Name at your home branch using updated Aadhaar + PAN/supporting proof, and re-confirm NPCI DBT mapping if payments failed.',
      'Update the specific scheme portal (or request nodal officer re-verification) so its database matches the updated Aadhaar character-for-character.',
    ],
    evidenceChecklist: [
      { id: 'name_poi', label: 'Valid Proof of Identity showing the correct target spelling (Passport, Voter ID, PAN, or Government Service ID)', required: true },
      { id: 'name_base_record', label: 'Birth certificate or Matriculation/10th board certificate (strongly recommended as primary anchor record)', required: true },
      { id: 'name_gazette_marriage', label: 'Marriage certificate or official Gazette notification (required if changing full name or post-marriage surname beyond minor spelling)', required: false },
      { id: 'name_aadhaar_copy', label: 'Self-attested copy of current Aadhaar / e-Aadhaar (do NOT send unredacted copies to strangers)', required: true },
      { id: 'name_bank_passbook', label: 'Bank passbook front page showing current account-holder spelling (for branch KYC sync)', required: false },
      { id: 'name_scheme_slip', label: 'Scheme rejection message or screenshot showing the mismatch error (crop/hide OTPs & full IDs)', required: false },
    ],
    commonTraps: [
      'Paying an agent to edit the scheme portal before fixing Aadhaar — the next automated e-KYC cycle will reject it again.',
      'Exceeding the standard 2-time Aadhaar name-update limit with minor trial-and-error edits.',
      'Using abbreviations/initials in one record and expanded names in another.',
    ],
    sourceIds: ['uidai_portal', 'myaadhaar_portal', 'protean_pan', 'digilocker'],
  },
  {
    id: 'dob',
    label: 'Date of Birth (DoB) / Age Mismatch',
    plainExplanation:
      'Occurs when one record shows only a birth year (e.g., 1985 vs 01/01/1985), transposed day/month (04/07 vs 07/04), or a clerical typo that breaks scholarship, pension age-band, Aadhaar e-KYC, or exam/scheme eligibility.',
    goldenRule:
      'Treat Date of Birth edits with extreme care: UIDAI generally allows only ONE DoB update in a lifetime under normal rules. Verify your Birth Certificate or 10th Board Certificate BEFORE submitting.',
    primaryAgencyIds: ['crs_registrar', 'uidai', 'pan_agencies', 'scheme_nodal'],
    correctionOrder: [
      'Confirm the exact legal DoB from your primary statutory source (Birth Certificate from CRS Registrar or Matriculation/10th Board Certificate).',
      'If the Birth Certificate itself has a clerical error, apply FIRST to the local Registrar of Births & Deaths (CRS / Municipal / Panchayat) under State RBD rules.',
      'Submit your one-time UIDAI DoB update at an Aadhaar Seva Kendra with original statutory proof. Keep the Update Request Number (URN) slip securely.',
      'If you have already exhausted the 1-time limit, stop submitting repeat requests — consult the official UIDAI Regional Office exception-handling procedure.',
      'After Aadhaar updates, align PAN (via Protean/UTIITSL) and request re-verification on the affected scheme portal (note: age-gated schemes like NSAP pensions or scholarships may re-check eligibility).',
    ],
    evidenceChecklist: [
      { id: 'dob_birth_cert', label: 'Original Birth Certificate issued by Municipal/Panchayat Registrar (CRS) or State authority', required: true },
      { id: 'dob_school_cert', label: '10th/Matriculation Board Certificate or SSLC showing exact DD/MM/YYYY', required: false },
      { id: 'dob_passport', label: 'Valid Indian Passport (accepted PoB where applicable)', required: false },
      { id: 'dob_prior_urn', label: 'Previous Aadhaar update acknowledgement / rejection slip (only if applying under exception process)', required: false },
      { id: 'dob_scheme_notice', label: 'Scheme notice or scholarship portal defect memo showing DoB mismatch', required: false },
    ],
    commonTraps: [
      'Using an estimated year of birth instead of DD/MM/YYYY — some portals reject year-only DoB entries.',
      'Wasting the single standard Aadhaar DoB update with an unverified or handwritten document.',
      'Assuming a school transfer certificate or PAN alone overrides a statutory birth certificate in every state.',
    ],
    sourceIds: ['uidai_portal', 'crs_orgi', 'protean_pan', 'digilocker'],
  },
  {
    id: 'address',
    label: 'Address / Migration / District Mismatch',
    plainExplanation:
      'Occurs after moving districts/states, rural-to-urban boundary changes, PIN code updates, or mismatched domicile/ration-card addresses — blocking local verification, Fair Price Shop access, or state-specific benefits.',
    goldenRule:
      'Check whether the scheme requires a "current residence" address (e.g., LPG delivery, ONORC ration portability) or a "domicile/permanent" address (e.g., state scholarships/housing). Update Aadhaar address first if e-KYC overwrites scheme fields.',
    primaryAgencyIds: ['uidai', 'pan_agencies', 'scheme_nodal'],
    correctionOrder: [
      'Confirm whether updating your address affects domicile-based eligibility in your home state before editing.',
      'Update address on myAadhaar (online if you have valid Proof of Address and mobile OTP) or at an Aadhaar Seva Kendra.',
      'Re-sync address in Bank KYC (especially if passbook or cheque delivery is needed) and LPG distributor if moving residence.',
      'For PAN, if Aadhaar is already linked, you can use the free Aadhaar e-KYC address sync facility.',
      'For Ration Card (NFSA), apply to your State Food & Civil Supplies department — or verify ONORC portability if migration is temporary.',
    ],
    evidenceChecklist: [
      { id: 'addr_poa', label: 'Valid Proof of Address (Passport, Voter ID, utility bill, bank statement/passbook, or registered rent agreement as accepted by UIDAI)', required: true },
      { id: 'addr_pin_check', label: 'Verified PIN code, Village/Ward, and District/State spelling matching India Post / local body boundary', required: true },
      { id: 'addr_hof_consent', label: 'Head of Family (HoF) relationship proof & consent (only if using HoF-based Aadhaar address update)', required: false },
      { id: 'addr_domicile_note', label: 'Domicile/Residence certificate (if required separately by State scholarship, pension, or housing scheme)', required: false },
    ],
    commonTraps: [
      'Updating Aadhaar to a temporary hostel/rental address and accidentally losing state-domicile checks without keeping prior proof.',
      'Confusing PIN code mismatches with wrong district jurisdiction on ration card portals.',
      'Uploading blurry or expired (>3 months for utility bills where specified) address proofs.',
    ],
    sourceIds: ['uidai_portal', 'myaadhaar_portal', 'protean_pan', 'nfsa_portal'],
  },
  {
    id: 'bank_detail',
    label: 'Bank Account, IFSC, or Aadhaar-NPCI DBT Seeding Mismatch',
    plainExplanation:
      'Most "approved but not credited" benefit failures happen because bank KYC linking is confused with NPCI DBT seeding. You can link Aadhaar KYC to multiple banks, but ONLY ONE bank account holds active DBT seeding on the NPCI mapper at a time.',
    goldenRule:
      'Check THREE things in order: (1) Account is active (not dormant/frozen/closed), (2) Name matches Aadhaar character-for-character, (3) NPCI Bank Seeding Status on myAadhaar points to your intended active bank.',
    primaryAgencyIds: ['bank_npci', 'pfms', 'scheme_nodal', 'grievance_cpgrams'],
    correctionOrder: [
      'Check payment rejection reason on PFMS (Know Your Payment / DBT Status Tracker) using official portal only.',
      'Log in to myAadhaar directly and check "Bank Seeding Status" to see which bank (if any) currently holds your active NPCI DBT mapping.',
      'Verify with your intended bank branch that the account is active (not dormant/KYC-frozen/minor-to-major pending), IFSC is updated (post-bank merger), and account-holder name matches Aadhaar.',
      'Submit a written Aadhaar Seeding / NPCI DBT Mapping Consent Form at your intended home branch (free) and collect a stamped acknowledgement slip. Wait roughly 2–7 working days for mapper reflection.',
      'Re-check myAadhaar Bank Seeding Status. Once Active on the right bank, ask the scheme nodal officer to re-initiate/re-validate failed payment.',
    ],
    evidenceChecklist: [
      { id: 'bank_passbook', label: 'Updated bank passbook front page showing correct Account Holder Name, Account Number, and post-merger IFSC', required: true },
      { id: 'bank_aadhaar_copy', label: 'Self-attested Aadhaar copy for branch KYC/NPCI consent (never share OTP with bank staff or agents)', required: true },
      { id: 'bank_npci_form', label: 'Signed NPCI Aadhaar Seeding / DBT Consent Form (available free at branch; keep dated acknowledgement)', required: true },
      { id: 'bank_kyc_active', label: 'Confirmation that account is NOT dormant, KYC-frozen, joint-restricted, or minor-account restricted', required: true },
      { id: 'bank_pfms_reason', label: 'Noted PFMS rejection reason code (e.g., Aadhaar not seeded, account closed, name mismatch)', required: false },
    ],
    commonTraps: [
      'Assuming "Aadhaar is linked to my bank" means DBT seeding is active — KYC linking ≠ NPCI DBT mapping.',
      'Receiving subsidies silently into an old zero-balance/dormant account from years ago because it was last seeded on NPCI.',
      'Using an outdated IFSC code after public-sector bank mergers.',
      'Sharing OTP or net-banking password with anyone promising "instant DBT seeding".',
    ],
    sourceIds: ['npci_dbt_mapper', 'pfms_portal', 'myaadhaar_portal', 'dbt_bharat', 'rbi_ombudsman'],
  },
]);

export const SCHEMES = Object.freeze([
  {
    id: 'pm_kisan',
    name: 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)',
    category: 'Agriculture / DBT',
    portalUrl: 'https://pmkisan.gov.in/',
    authorityLabel: 'Ministry of Agriculture & Farmers Welfare / State Nodal Officer',
    typicalMismatchNotes: {
      name: 'Use "Name Correction as per Aadhaar" / Farmers Corner on pmkisan.gov.in after fixing Aadhaar spelling.',
      dob: 'Age/DoB checks follow land-record & Aadhaar consistency; contact State/District Nodal Officer if locked.',
      address: 'Village/Block/District mapping ties to land records (Patwari/Lekhpal verification may be required).',
      bank_detail: 'Payments route via Aadhaar-based DBT (NPCI mapper). Check Bank Seeding Status on myAadhaar and Land Seeding + e-KYC status on pmkisan.gov.in.',
    },
    sourceIds: ['pm_kisan', 'npci_dbt_mapper', 'pfms_portal'],
    tag: 'VERIFIED',
    lastVerified: '2026-12-29',
  },
  {
    id: 'nsp_scholarship',
    name: 'National Scholarship Portal (NSP)',
    category: 'Education / Scholarship',
    portalUrl: 'https://scholarships.gov.in/',
    authorityLabel: 'NSP / Institute Nodal Officer / District/State Scholarship Officer',
    typicalMismatchNotes: {
      name: 'OTR (One-Time Registration) & Aadhaar e-KYC require exact match with 10th/institution records; verify defect-window deadlines.',
      dob: 'DoB must align between school/board certificate, Aadhaar, and OTR profile.',
      address: 'Domicile state drives many state-quota scholarships; verify before updating permanent address.',
      bank_detail: 'Scholarships use Aadhaar-seeded DBT accounts. Ensure student’s own bank account is active and NPCI-seeded (avoid joint/parent accounts unless scheme expressly allows).',
    },
    sourceIds: ['nsp_portal', 'npci_dbt_mapper', 'pfms_portal'],
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
  },
  {
    id: 'pds_ration',
    name: 'NFSA / PDS Ration Card (incl. ONORC Portability)',
    category: 'Food Security',
    portalUrl: 'https://nfsa.gov.in/',
    authorityLabel: 'State/UT Food & Civil Supplies Department',
    typicalMismatchNotes: {
      name: 'Member name corrections must be submitted to your State PDS portal or Taluk/Circle Food Office.',
      dob: 'Age/DoB mismatches affect household head eligibility; check State Food department rules.',
      address: 'Permanent transfer requires State PDS portal update; temporary migrants can check ONORC portability rules.',
      bank_detail: 'Only applicable in states/UTs running cash-transfer DBT in lieu of grain; check State Food department notice.',
    },
    sourceIds: ['nfsa_portal', 'uidai_portal'],
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
  },
  {
    id: 'eshram',
    name: 'e-Shram (Unorganised Workers Portal)',
    category: 'Labour & Social Security',
    portalUrl: 'https://eshram.gov.in/',
    authorityLabel: 'Ministry of Labour & Employment',
    typicalMismatchNotes: {
      name: 'Name syncs directly from Aadhaar e-KYC; update Aadhaar first, then refresh e-Shram profile.',
      dob: 'DoB syncs from Aadhaar; verify statutory birth proof before triggering Aadhaar update.',
      address: 'Current and permanent addresses can be updated on eshram.gov.in via Aadhaar-linked mobile OTP.',
      bank_detail: 'Update bank account details and confirm NPCI Aadhaar seeding so future linked benefits route properly.',
    },
    sourceIds: ['eshram_portal', 'uidai_portal', 'npci_dbt_mapper'],
    tag: 'VERIFIED',
    lastVerified: '2026-12-29',
  },
  {
    id: 'nsap_pension',
    name: 'NSAP Pension (Old-Age, Widow, Disability)',
    category: 'Social Welfare Pension',
    portalUrl: 'https://nsap.nic.in/',
    authorityLabel: 'State / District Social Welfare Department (BDO/Tehsil)',
    typicalMismatchNotes: {
      name: 'Name mismatch between Aadhaar, bank passbook, and pension sanction register freezes disbursement until district officer clears it.',
      dob: 'Age thresholds govern pension eligibility; statutory birth/medical age proof is scrutinized strictly.',
      address: 'Moving blocks/districts requires transfer clearance through District Social Welfare Office.',
      bank_detail: 'Check annual life-certificate/re-KYC and active NPCI DBT seeding; dormant accounts commonly trigger bounces.',
    },
    sourceIds: ['nsap_portal', 'pfms_portal', 'npci_dbt_mapper'],
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
  },
  {
    id: 'pmjay',
    name: 'Ayushman Bharat PM-JAY',
    category: 'Health Protection',
    portalUrl: 'https://beneficiary.nha.gov.in/',
    authorityLabel: 'National Health Authority (NHA) / State Health Agency (SHA)',
    typicalMismatchNotes: {
      name: 'Minor spelling differences between SECC/ration source data and Aadhaar can trigger manual SHA review via Ayushman Mitra.',
      dob: 'Year-of-birth discrepancies often need matching supporting proof during e-KYC.',
      address: 'Hospital empanelment is portable nationwide, though family records link to the source state database.',
      bank_detail: 'PM-JAY is cashless hospital care (not a cash DBT grant); bank details are normally NOT required for card e-KYC.',
    },
    sourceIds: ['pmjay_portal', 'uidai_portal'],
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
  },
  {
    id: 'pmay',
    name: 'PMAY-G (Pradhan Mantri Awas Yojana – Gramin)',
    category: 'Housing / DBT',
    portalUrl: 'https://pmayg.nic.in/',
    authorityLabel: 'Ministry of Rural Development / Block & District Programme Officer',
    typicalMismatchNotes: {
      name: 'Name must match Aadhaar and bank passbook to clear FTO (Fund Transfer Order) verification.',
      dob: 'Age/DoB checks verify adult beneficiary status with Block Programme Officer.',
      address: 'Geo-tagged house location is tied to the sanctioned Panchayat; report boundary errors to Block office.',
      bank_detail: 'FTO rejection due to frozen account, wrong IFSC, or inactive NPCI seeding must be cleared by updating bank details at Block office and confirming branch seeding.',
    },
    sourceIds: ['pmay_portal', 'pfms_portal', 'npci_dbt_mapper'],
    tag: 'STATE_VARIES',
    lastVerified: '2026-12-29',
  },
  {
    id: 'lpg_dbt',
    name: 'PAHAL / DBTL (LPG Subsidy)',
    category: 'Energy Subsidy / DBT',
    portalUrl: 'https://www.mylpg.in/',
    authorityLabel: 'Oil Marketing Company Distributor (Indane / Bharatgas / HP Gas)',
    typicalMismatchNotes: {
      name: 'LPG consumer connection name should align with Aadhaar for seamless e-KYC and subsidy mapping.',
      dob: 'Rarely blocks subsidy unless flagged during e-KYC mismatch review.',
      address: 'Connection transfer between addresses/distributors is processed through your OMC distributor portal.',
      bank_detail: 'Subsidy uses NPCI Aadhaar-seeded bank account. If you switch DBT bank for another scheme, LPG subsidy also shifts to the newly seeded account.',
    },
    sourceIds: ['lpg_dbt_portal', 'npci_dbt_mapper', 'dbt_bharat'],
    tag: 'VERIFIED',
    lastVerified: '2026-12-29',
  },
]);

export const DATA_CONDITION_GUIDANCE = Object.freeze({
  missing: {
    label: 'Missing Document or Record',
    severity: 'warning',
    guidance:
      'Do not guess or fabricate values. Request an official duplicate or issuer-verified copy first (e.g., DigiLocker, CRS municipal registrar, board duplicate certificate, or bank passbook re-issue). Leave fields blank until verified.',
  },
  conflicting: {
    label: 'Conflicting Values Across Documents',
    severity: 'warning',
    guidance:
      'Do not submit conflicting proofs to two agencies simultaneously. Anchor all edits to one primary statutory document (Birth Certificate / 10th Certificate / Gazette), update Aadhaar first, then cascade downstream.',
  },
  expired: {
    label: 'Expired Proof, Window, or Fee Schedule',
    severity: 'alert',
    guidance:
      'Expired proofs (such as old utility bills beyond agency validity) or lapsed promotional fee waivers can trigger rejection or unexpected charges. Confirm current validity directly on the official portal before submitting.',
  },
  unavailable: {
    label: 'Official Rule or Live Status Unavailable',
    severity: 'info',
    guidance:
      'Civic Help Setu has no live backend integration with UIDAI, NPCI, PFMS, or State portals. Where local state fees, SLAs, or portal statuses are marked [UNAVAILABLE] or [STATE_VARIES], check the linked official portal directly.',
  },
  unknown: {
    label: 'Unsure What Caused the Mismatch',
    severity: 'info',
    guidance:
      'Start with three read-only checks on official portals: (1) compare exact spelling/DoB on your documents, (2) check Bank Seeding Status on myAadhaar, and (3) check rejection reason on PFMS or the scheme portal.',
  },
});

export const CREDENTIAL_SAFETY_RULES = Object.freeze([
  {
    id: 'no_otp',
    title: 'Never share OTPs',
    detail: 'Do not read out Aadhaar, bank, or scheme-portal OTPs to phone callers, intermediaries, WhatsApp contacts, or unverified centres.',
  },
  {
    id: 'no_pin_password',
    title: 'Never share PINs, MPINs, CVVs, or passwords',
    detail: 'No official government agency or bank asks for UPI PIN, ATM PIN, CVV, or net-banking passwords to fix a beneficiary mismatch or release DBT funds.',
  },
  {
    id: 'verify_domain',
    title: 'Check official domains before logging in',
    detail: 'Stick strictly to verified domains (.gov.in, .nic.in, npci.org.in, official bank domains, proteantech.in, pan.utiitsl.com). Beware lookalike "scheme-refund" SMS links and APKs.',
  },
  {
    id: 'minimize_copies',
    title: 'Use Masked Aadhaar & collect receipts',
    detail: 'Where legally accepted, use Masked Aadhaar (last 4 digits visible) and write the purpose + date across photocopies. Always collect a dated URN/acknowledgement slip.',
  },
  {
    id: 'no_paid_guarantees',
    title: 'Reject guaranteed-approval offers',
    detail: 'No third-party agent can guarantee approval, bypass lifetime Aadhaar update limits, or fast-track PFMS payments for a fee.',
  },
]);

export const GLOSSARY = Object.freeze([
  {
    term: 'Aadhaar KYC Linking vs. NPCI DBT Seeding',
    definition:
      'KYC linking lets a bank verify your identity (possible at multiple banks). NPCI DBT seeding tells the payment system which ONE bank account should receive Aadhaar-based government benefit transfers.',
  },
  {
    term: 'NPCI Mapper',
    definition:
      'The central registry maintained by NPCI that maps an Aadhaar number to one active bank’s IIN/code for Direct Benefit Transfer credits. The latest successful bank consent overwrites prior mapping.',
  },
  {
    term: 'PFMS (Public Financial Management System)',
    definition:
      'A Ministry of Finance portal where citizens can look up DBT payment credit or rejection reasons for participating schemes. It is read-only for citizens and does not edit personal records.',
  },
  {
    term: 'e-KYC',
    definition:
      'Electronic Know Your Customer verification using Aadhaar OTP or biometric authentication. If your name/DoB in a scheme differs from Aadhaar, e-KYC often fails until both match.',
  },
  {
    term: 'URN / SRN (Update Request Number)',
    definition:
      'The receipt tracking number issued after submitting a demographic update request to UIDAI. Never post your URN publicly alongside personal details.',
  },
  {
    term: 'Source of Truth Document',
    definition:
      'The primary legal document (usually Birth Certificate or 10th Board Certificate) whose spelling and date of birth you choose to align all other identity and scheme records against.',
  },
  {
    term: 'FTO (Fund Transfer Order)',
    definition:
      'An electronic payment order generated by scheme departments (such as PMAY-G or MGNREGA) instructing PFMS/banks to credit approved funds to a beneficiary.',
  },
  {
    term: 'Verification Tags',
    definition:
      '[VERIFIED] = checked against official source on lastVerified date; [STATE_VARIES] = differs by State/UT; [ESTIMATED] = typical/time-bound figure needing re-check; [EXPIRED] = past validUntil date; [UNAVAILABLE] = not catalogued or no live integration; [CONFLICTING] = differing values across sources.',
  },
]);
