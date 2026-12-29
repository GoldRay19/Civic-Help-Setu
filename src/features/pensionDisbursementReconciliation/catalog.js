/**
 * @file catalog.js
 * @description Grounded official-source registry, jurisdiction variations (Central, State/UT,
 * District, Local Body), payment-status explainers, and sample synthetic cases for Issue #6872.
 *
 * Non-inference & provenance guarantees:
 * - Every source states issuing authority, HTTPS URL, lastVerifiedDate, applicableGeography,
 *   and ruleOrNoticeVersion explicitly.
 * - publicationDate is kept null wherever a primary circular/gazette PDF date is not pinned.
 * - Incomplete, conflicting, outdated, and unavailable official information is surfaced
 *   transparently rather than flattened into a single universal rule.
 */

export const NON_GOVERNMENT_NOTICE =
  'Information and navigation aid only: Civic Help Setu is not a government service, treasury, bank, legal authority, or emergency dispatch system. It does not check live government databases, file grievances, determine eligibility, or guarantee pension payment or arrears.';

export const PRIVACY_SAFEGUARD_NOTICE =
  'Do not enter Aadhaar numbers, Aadhaar VIDs, biometrics, OTPs, PINs, passwords, full bank account numbers, PAN, or IFSC codes. Keep personal reconciliation notes private and use the last 4 characters of a PPO or ticket number at most.';

export const OFFICIAL_SOURCES = Object.freeze([
  // ── CENTRAL AUTHORITIES ──────────────────────────────────────────────────
  Object.freeze({
    id: 'cpao-central-civil',
    title: 'Central Pension Accounting Office (CPAO) — Civil Pension Portal',
    authority: 'Central Pension Accounting Office, Ministry of Finance (Govt. of India)',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (Central Civil Ministries & Departments)',
    sourceKind: 'disbursement_portal',
    url: 'https://cpao.nic.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'CPAO Central Civil e-PPO & PDA Revision Framework (catalog review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Central civil pensioner e-PPO tracking, Special Seal Authority (SSA) status, and revision routing to Pension Disbursing Authority (PDA) banks.',
    limitations:
      'Does not cover Railways, Posts, Telecom, Defence, State government employees, EPFO EPS-95, or NSAP social welfare pensions.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'doppw-policy',
    title: 'Department of Pension & Pensioners’ Welfare (DoPPW)',
    authority: 'Ministry of Personnel, Public Grievances and Pensions (Govt. of India)',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (Central Civil Pensioners)',
    sourceKind: 'statutory_framework',
    url: 'https://doppw.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'CCS (Pension) Rules framework & DoPPW circulars (catalog review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Policy circulars on Central civil pension disbursement, dearness relief (DR), family pension transition, and grievance redressal timelines.',
    limitations:
      'Central civil rules do not govern State/UT welfare schemes, corporate trusts, or municipal pension funds.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'cpengrams-portal',
    title: 'CPENGRAMS — Central Pension Grievance Redressal',
    authority: 'DoPPW / DARPG, Government of India',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (Central Ministries, CPAO, Defence/Railways/Posts/Telecom)',
    sourceKind: 'grievance_portal',
    url: 'https://pgportal.gov.in/pension',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'CPENGRAMS Public Grievance Portal (catalog review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Formal online grievance lodging and status tracking for Central government pensioners after approaching the disbursing bank or parent department.',
    limitations:
      'Complaints for State/UT welfare pensions or private EPF trusts are frequently closed or forwarded as out of jurisdiction.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'sparsh-defence',
    title: 'SPARSH — System for Pension Administration (Raksha)',
    authority: 'PCDA (Pensions), Ministry of Defence (Govt. of India)',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (Defence Pensioners migrated to SPARSH)',
    sourceKind: 'disbursement_portal',
    url: 'https://sparsh.defencepension.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'SPARSH Direct Disbursement & Life-Cert Workflow (catalog review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Legacy defence pensioners not yet migrated to SPARSH still receive disbursement through banks/DPDOs, creating split-track confusion.',
    whatItCovers:
      'Defence PPO verification, monthly pension slip download, data correction requests, and SPARSH grievance registration.',
    limitations:
      'Applies only to Defence pensioners. Confirm whether your PPO has migrated to SPARSH before submitting a life certificate or grievance to a legacy bank.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'epfo-main',
    title: 'EPFO Member & Pensioner Portal (EPS-95)',
    authority: 'Employees’ Provident Fund Organisation, Ministry of Labour & Employment',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (EPF / EPS-95 covered establishments)',
    sourceKind: 'scheme_portal',
    url: 'https://www.epfindia.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'EPS-95 Pensioner Services (catalog review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'EPS-95 PPO details, Jeevan Pramaan linkage, passbook/pension status references, and regional PF office directory.',
    limitations:
      'Exempted/private superannuation trusts may disburse separately from EPFO regional offices.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'epfigms-grievance',
    title: 'EPFiGMS — EPFO Grievance Management System',
    authority: 'Employees’ Provident Fund Organisation (Govt. of India)',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (EPS-95 & PF subscribers)',
    sourceKind: 'grievance_portal',
    url: 'https://epfigms.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'EPFiGMS Grievance Portal (catalog review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Dedicated grievance routing to the concerned Regional PF Commissioner for missing EPS-95 monthly credits, PPO corrections, or arrears.',
    limitations:
      'Requires PF/PPO/UAN reference on the official site directly — never share those numbers in this guide.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'jeevan-pramaan',
    title: 'Jeevan Pramaan — Digital Life Certificate (DLC)',
    authority: 'Ministry of Electronics & IT / NIC (Govt. of India)',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (participating Pension Disbursing Authorities)',
    sourceKind: 'verification_portal',
    url: 'https://jeevanpramaan.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'DLC / Pramaan ID Verification Guide (catalog review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'A generated Pramaan ID does not guarantee bank/treasury sync; several State schemes still require separate annual physical verification.',
    whatItCovers:
      'Digital life certificate generation and acknowledgement retrieval for onboarded Central, State, and EPFO authorities.',
    limitations:
      'Check directly whether your Pension Disbursing Authority accepts Jeevan Pramaan instead of a paper or physical-verification form.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'nsap-portal',
    title: 'NSAP — National Social Assistance Programme',
    authority: 'Ministry of Rural Development, Government of India',
    jurisdictionLevel: 'central',
    applicableGeography: 'All States & UTs (Central component of IGNOAPS, IGNWPS, IGNDPS)',
    sourceKind: 'scheme_portal',
    url: 'https://nsap.nic.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'NSAP Central-Share DBT Guidelines (catalog review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Monthly pension amounts combine a Central NSAP share with varying State top-ups, which may be credited on different dates or ledgers.',
    whatItCovers:
      'Scheme-level beneficiary tracking references, sanction counts, and DBT transfer guidelines for NSAP old-age, widow, and disability pensions.',
    limitations:
      'State-only welfare pensions (non-NSAP) and State top-up arrears are tracked exclusively on State portals.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'pfms-gov-portal',
    title: 'PFMS — Public Financial Management System (Know Your Payment)',
    authority: 'Office of the Controller General of Accounts, Ministry of Finance',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (Central & PFMS-routed DBT pension credits)',
    sourceKind: 'disbursement_portal',
    url: 'https://pfms.gov.in/SitePages/KnowYourPayment_Dw_NewNew.aspx',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'PFMS DBT Tracker (domain transition notice, catalog review 2026-12-29)',
    verificationStatus: 'conflicting',
    conflictOrGapNote:
      'Official references still circulate both pfms.nic.in and pfms.gov.in, and some State-treasury-only top-ups never appear in PFMS DBT lookup.',
    whatItCovers:
      'Public DBT credit/rejection status lookup for schemes pushed through PFMS (batch generation, bank validation, NPCI failure reasons).',
    limitations:
      'Does not display internal bank hold reasons or purely State-treasury/municipal payroll runs outside PFMS.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'pfms-legacy-nic',
    title: 'PFMS Legacy Portal URL (pfms.nic.in)',
    authority: 'Controller General of Accounts, Ministry of Finance',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (legacy bookmark reference)',
    sourceKind: 'disbursement_portal',
    url: 'https://pfms.nic.in/',
    lastVerifiedDate: '2026-10-15',
    publicationDate: null,
    ruleOrNoticeVersion: 'Legacy pfms.nic.in domain bookmark (prior to pfms.gov.in shift)',
    verificationStatus: 'outdated',
    conflictOrGapNote:
      'Older circulars cite pfms.nic.in; verify that your browser lands on the updated pfms.gov.in portal before trusting status lookups.',
    whatItCovers:
      'Historical reference URL cited in printed bank passbooks and older district handouts.',
    limitations:
      'Do not treat a failed or redirected legacy bookmark as proof that your pension payment was stopped.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'rbi-cms-ombudsman',
    title: 'RBI Complaint Management System (Integrated Ombudsman Scheme)',
    authority: 'Reserve Bank of India',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (regulated banks & pension-disbursing bank branches)',
    sourceKind: 'banking_regulator',
    url: 'https://cms.rbi.org.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Reserve Bank — Integrated Ombudsman Scheme, 2021 (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Escalation for bank-side pension delays, failed DBT reversals, delayed DR/arrears credit, or non-response after 30 days of written bank complaint.',
    limitations:
      'Only covers regulated banking-channel deficiency; does not resolve government sanction delays, missing PPOs, or eligibility disputes.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'nalsa-legal-aid',
    title: 'NALSA — Free Legal Aid & Senior Citizen Assistance',
    authority: 'National Legal Services Authority (India)',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (via State SLSAs & District DLSAs)',
    sourceKind: 'legal_aid_portal',
    url: 'https://nalsa.gov.in/legal-aid/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Legal Services Authorities Act framework (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Free legal representation and Lok Adalat referrals for eligible residents, senior citizens, persons with disabilities, and women facing prolonged pension denial.',
    limitations:
      'Eligibility for free legal aid depends on statutory criteria verified by the respective SLSA/DLSA.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'csc-assisted-desk',
    title: 'Common Services Centres (CSC) Assisted Access Directory',
    authority: 'Ministry of Electronics & IT, Government of India',
    jurisdictionLevel: 'central',
    applicableGeography: 'All India (village & urban assisted service centres)',
    sourceKind: 'verification_portal',
    url: 'https://www.csc.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'CSC Citizen Assisted Services Directory (review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Service availability and official nominal facilitation fees vary by State/UT and centre; confirm fee receipts before paying.',
    whatItCovers:
      'Assisted digital life certificates, status printing, and portal grievance submission for residents without smartphones or reliable internet.',
    limitations:
      'CSC operators cannot approve pensions, override treasury holds, or ask for your ATM PIN/OTP.',
    isPublicView: true,
  }),

  // ── STATE / UT AUTHORITIES ───────────────────────────────────────────────
  Object.freeze({
    id: 'mh-sjsa',
    title: 'Maharashtra Social Justice & Special Assistance Department (SJSA)',
    authority: 'Social Justice & Special Assistance Dept., Govt. of Maharashtra',
    jurisdictionLevel: 'state',
    applicableGeography: 'Maharashtra (Sanjay Gandhi Niradhar, Shravan Bal & NSAP schemes)',
    sourceKind: 'scheme_portal',
    url: 'https://sjsa.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Maharashtra SJSA Special Assistance Framework (review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Public scheme guidelines are posted online, but individual monthly disbursement ledgers often require Tehsil/District office or DBT portal confirmation.',
    whatItCovers:
      'Policy notices and scheme frameworks for Shravan Bal Seva State Pension and Sanjay Gandhi Niradhar Anudan Yojana.',
    limitations:
      'Does not display live treasury scroll numbers for individual beneficiaries.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'mh-sevaarth',
    title: 'Maharashtra Mahakosh / Sevaarth (Treasury & State Employee Pension)',
    authority: 'Directorate of Accounts & Treasuries, Govt. of Maharashtra',
    jurisdictionLevel: 'state',
    applicableGeography: 'Maharashtra (State Government Employees & Treasury)',
    sourceKind: 'treasury_portal',
    url: 'https://sevaarth.mahakosh.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Mahakosh / Sevaarth e-Payroll & Pension Backend (review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Mainly a DDO/treasury backend; retirees normally need their Drawing & Disbursing Officer (DDO) or District Treasury to pull returned bill remarks.',
    whatItCovers:
      'Official State treasury gateway for employee payroll/pension processing and Mahakosh links.',
    limitations:
      'Not used for NSAP/SJSA social assistance pensions.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'mh-aaple-sarkar',
    title: 'Maharashtra Aaple Sarkar Grievance Portal',
    authority: 'Government of Maharashtra',
    jurisdictionLevel: 'state',
    applicableGeography: 'Maharashtra (State departments & district offices)',
    sourceKind: 'grievance_portal',
    url: 'https://aaplesarkar.mahaonline.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Aaple Sarkar RTS & Grievance Portal (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'State-level grievance filing and Right to Public Services (RTS) timeline tracking for Maharashtra departments.',
    limitations:
      'Central civil, Defence/SPARSH, and EPFO complaints must go through Central portals instead.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'up-sspy',
    title: 'Uttar Pradesh Integrated Social Pension Portal (SSPY)',
    authority: 'Social Welfare / Women Welfare / Divyangjan Depts., Govt. of Uttar Pradesh',
    jurisdictionLevel: 'state',
    applicableGeography: 'Uttar Pradesh (Old Age, Destitute Women/Widow, Divyangjan Pensions)',
    sourceKind: 'disbursement_portal',
    url: 'https://sspy-up.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'SSPY Integrated DBT & Quarterly Payment List (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Public payment-cycle lists, e-KYC / Aadhaar-seeding prompts, and separate scheme desks for old-age, widow, and disability pensions in UP.',
    limitations:
      'Note that disbursement often posts quarterly rather than monthly — verify your scheme’s cycle before flagging a single missing month.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'up-jansunwai',
    title: 'Uttar Pradesh Jansunwai (IGRS) Grievance Portal',
    authority: 'Chief Minister Office / UP Administration',
    jurisdictionLevel: 'state',
    applicableGeography: 'Uttar Pradesh (State & District offices)',
    sourceKind: 'grievance_portal',
    url: 'https://jansunwai.up.nic.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Jansunwai IGRS Routing (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Formal state grievance filing routed to District Social Welfare Officer, Probation Officer, or District Treasury.',
    limitations:
      'Bank-side NPCI/IFSC holds may still require branch intervention or RBI CMS escalation.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'rj-rajssp',
    title: 'Rajasthan Social Security Pension Portal (RajSSP)',
    authority: 'Social Justice & Empowerment Dept., Govt. of Rajasthan',
    jurisdictionLevel: 'state',
    applicableGeography: 'Rajasthan (Old Age, Widow, Disability & Farmer Pensions)',
    sourceKind: 'disbursement_portal',
    url: 'https://ssp.rajasthan.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'RajSSP Annual Physical Verification & PPO Tracking (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'PPO payment ledger status, bill-sanction stage, and mandatory annual physical verification tracking (Jan Aadhaar / e-Mitra / biometric).',
    limitations:
      'Jeevan Pramaan alone does not satisfy RajSSP’s separate annual physical verification requirement.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'br-sspmis',
    title: 'Bihar SSPMIS — Social Security Pension Management System',
    authority: 'Department of Social Welfare, Govt. of Bihar',
    jurisdictionLevel: 'state',
    applicableGeography: 'Bihar (MVPY, Laxmibai, Bihar Disability & NSAP schemes)',
    sourceKind: 'disbursement_portal',
    url: 'https://www.sspmis.bihar.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Bihar SSPMIS Beneficiary Status & Sanction Reports (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Beneficiary payment status check, district/block sanction reports, and annual e-KYC/life-authentication alerts.',
    limitations:
      'Bank rejection remediation often requires visiting the local Block / BDO or District Social Security Cell with passbook proof.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'ka-sevasindhu',
    title: 'Karnataka Seva Sindhu (Social Security Services)',
    authority: 'Directorate of Electronic Delivery of Citizen Services, Govt. of Karnataka',
    jurisdictionLevel: 'state',
    applicableGeography: 'Karnataka (Sandhya Suraksha, Widow, Disability & NSAP)',
    sourceKind: 'scheme_portal',
    url: 'https://sevasindhu.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Seva Sindhu Citizen Services Portal (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Unified intake and application/acknowledgement tracking for Karnataka social security pensions administered through Revenue/Taluk offices.',
    limitations:
      'Detailed bank-credit reconciliation happens separately through Khajane-2 / DBT Karnataka or Nadakacheri counters.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'ka-khajane2',
    title: 'Karnataka Khajane-2 Integrated State Treasury',
    authority: 'Department of Treasuries, Govt. of Karnataka',
    jurisdictionLevel: 'state',
    applicableGeography: 'Karnataka (State Treasury & Employee Pensions)',
    sourceKind: 'treasury_portal',
    url: 'https://khajane2.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Khajane-2 Treasury Portal (review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Public views show high-level treasury information; rejected pension bill vouchers generally require Taluk/District Treasury inquiry.',
    whatItCovers:
      'Official State treasury system processing Karnataka employee pensions and treasury-backed welfare disbursements.',
    limitations:
      'Does not cover Central civil, Defence, or EPFO payments.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'ka-ipgrs',
    title: 'Karnataka iPGRS (Janaspandana) Grievance Portal',
    authority: 'Government of Karnataka',
    jurisdictionLevel: 'state',
    applicableGeography: 'Karnataka (All State departments & districts)',
    sourceKind: 'grievance_portal',
    url: 'https://ipgrs.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Janaspandana Integrated Grievance System (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'State grievance tracking across Revenue, Social Security, and Treasury offices in Karnataka.',
    limitations:
      'Keep grievance descriptions free of sensitive personal numbers when noting tickets locally.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'tn-agae-cag',
    title: 'AG (A&E) Tamil Nadu Pension Portal (CAG Hosted)',
    authority: 'Principal Accountant General (Accounts & Entitlements), Tamil Nadu',
    jurisdictionLevel: 'state',
    applicableGeography: 'Tamil Nadu (State Employee Pensions & PPO Authorization)',
    sourceKind: 'treasury_portal',
    url: 'https://cag.gov.in/ae/tamil-nadu/en',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Migrated CAG AE Tamil Nadu Portal (review 2026-12-29)',
    verificationStatus: 'conflicting',
    conflictOrGapNote:
      'Migrated from legacy agae.tn.nic.in to cag.gov.in/ae/tamil-nadu/en. Printed handbooks and search results still circulate the old URL.',
    whatItCovers:
      'State employee pension authorization, PPO intimation status, and entitlement tracking for Tamil Nadu retirees.',
    limitations:
      'Covers State employee pensions only; social welfare pensions (OAP/Destitute Widow) follow Revenue/Taluk offices.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'tn-agae-legacy',
    title: 'Legacy AG (A&E) Tamil Nadu URL (agae.tn.nic.in)',
    authority: 'Principal Accountant General (A&E), Tamil Nadu',
    jurisdictionLevel: 'state',
    applicableGeography: 'Tamil Nadu (legacy bookmark only)',
    sourceKind: 'treasury_portal',
    url: 'https://agae.tn.nic.in/',
    lastVerifiedDate: '2026-09-20',
    publicationDate: null,
    ruleOrNoticeVersion: 'Legacy pre-migration URL (superseded by cag.gov.in/ae/tamil-nadu/en)',
    verificationStatus: 'outdated',
    conflictOrGapNote:
      'Outdated URL kept solely to warn residents: use https://cag.gov.in/ae/tamil-nadu/en instead of relying on stale bookmarks.',
    whatItCovers:
      'Legacy pointer previously printed on pension booklets.',
    limitations:
      'May fail, redirect, or omit updated status notices.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'tn-cmcell',
    title: 'Tamil Nadu CM Special Cell (Grievance Redressal)',
    authority: 'Chief Minister’s Special Cell, Govt. of Tamil Nadu',
    jurisdictionLevel: 'state',
    applicableGeography: 'Tamil Nadu (State & District Collectorates)',
    sourceKind: 'grievance_portal',
    url: 'https://cmcell.tn.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'CM Special Cell Petition Portal (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Online petition submission and routing to District Collector / Special Tahsildar (Social Security Schemes) or Treasury offices.',
    limitations:
      'Does not override Central civil/EPFO escalation channels.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'wb-jaibangla',
    title: 'West Bengal Jai Bangla Social Security Portal',
    authority: 'Government of West Bengal (Nodal Departments: SC/ST/Social Welfare)',
    jurisdictionLevel: 'state',
    applicableGeography: 'West Bengal (Old Age, Taposili Bandhu, Jai Johar, Manabik)',
    sourceKind: 'disbursement_portal',
    url: 'https://jaibangla.wb.gov.in/',
    lastVerifiedDate: '2026-11-10',
    publicationDate: null,
    ruleOrNoticeVersion: 'Jai Bangla Umbrella Portal (public lookup gap noted 2026-11-10)',
    verificationStatus: 'unavailable',
    conflictOrGapNote:
      'Public unauthenticated payment-status lookup has intermittent availability and scheme-specific login gates. Confirm disbursement directly at your BDO, SDO, or Municipal office if online lookup fails.',
    whatItCovers:
      'Umbrella portal for West Bengal social pension registrations and nodal-department processing.',
    limitations:
      'Unavailable online status does NOT confirm rejection; always cross-check with bank passbook and BDO/Municipal acknowledgement slip.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'dl-social-welfare',
    title: 'Delhi Social Welfare Department (Old-Age & Disability Pension)',
    authority: 'Department of Social Welfare, GNCT of Delhi',
    jurisdictionLevel: 'state',
    applicableGeography: 'NCT of Delhi (Old-Age & Disability Financial Assistance)',
    sourceKind: 'scheme_portal',
    url: 'https://socialwelfare.delhi.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'GNCTD Old-Age / Disability Assistance Rules (review 2026-12-29)',
    verificationStatus: 'conflicting',
    conflictOrGapNote:
      'Jurisdiction split: Old-Age & Disability pensions sit with Social Welfare, Widow pensions sit with WCD Delhi, and NDMC-area residents may have a separate local-body portal.',
    whatItCovers:
      'Rules, notices, and District Social Welfare Officer contacts for Delhi old-age and disability pension payments.',
    limitations:
      'Do NOT route Delhi Widow / Women-in-Distress pension complaints here — use WCD Delhi instead.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'dl-wcd',
    title: 'Delhi Women & Child Development (Widow / Women in Distress Pension)',
    authority: 'Department of Women & Child Development, GNCT of Delhi',
    jurisdictionLevel: 'state',
    applicableGeography: 'NCT of Delhi (Widow / Women-in-Distress Financial Assistance)',
    sourceKind: 'scheme_portal',
    url: 'https://wcd.delhi.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Delhi Women-in-Distress Pension Rules (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Separate authority guidelines and district office routing for Delhi Widow / Women-in-Distress pension non-receipt.',
    limitations:
      'Does not administer old-age or disability pensions.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'dl-pgms',
    title: 'Delhi PGMS — Public Grievance Monitoring System',
    authority: 'GNCT of Delhi',
    jurisdictionLevel: 'state',
    applicableGeography: 'NCT of Delhi (GNCTD Departments)',
    sourceKind: 'grievance_portal',
    url: 'https://pgms.delhi.gov.in/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'Delhi PGMS Tracking Portal (review 2026-12-29)',
    verificationStatus: 'verified',
    conflictOrGapNote: '',
    whatItCovers:
      'Grievance escalation to GNCTD Social Welfare, WCD, and district offices for unresolved pension payment gaps.',
    limitations:
      'Does not cover NDMC/MCD employee pensions or Central civil/Defence pensions.',
    isPublicView: true,
  }),

  // ── DISTRICT LEVEL GUIDANCE ──────────────────────────────────────────────
  Object.freeze({
    id: 'district-treasury-pao',
    title: 'District Treasury / Sub-Treasury & District Social Welfare Office',
    authority: 'Concerned State District Treasury / Collectorate (check local district directory)',
    jurisdictionLevel: 'district',
    applicableGeography: 'District-level across India (varies by State & Treasury code)',
    sourceKind: 'district_notice',
    url: 'https://www.india.gov.in/',
    lastVerifiedDate: '2026-11-15',
    publicationDate: null,
    ruleOrNoticeVersion: 'Generic National Portal Directory (live district notices not indexed)',
    verificationStatus: 'unavailable',
    conflictOrGapNote:
      'Live district treasury bill-return registers, counter timings, and special verification camps are not centrally published. Verify at your specific district website or Collectorate counter.',
    whatItCovers:
      'Directory entry point to locate your district administration for returned treasury vouchers, physical life-certificate sync, and written acknowledgement slips.',
    limitations:
      'Civic Help Setu does not mirror real-time district treasury scrolls or office closure notices.',
    isPublicView: true,
  }),

  // ── LOCAL BODY LEVEL GUIDANCE ────────────────────────────────────────────
  Object.freeze({
    id: 'local-ndmc-pension',
    title: 'New Delhi Municipal Council (NDMC) Pension Portal',
    authority: 'New Delhi Municipal Council (Urban Local Body)',
    jurisdictionLevel: 'local_body',
    applicableGeography: 'NDMC area, New Delhi (example ULB pension cell)',
    sourceKind: 'local_body_portal',
    url: 'https://online.ndmc.gov.in/wpension/',
    lastVerifiedDate: '2026-12-29',
    publicationDate: null,
    ruleOrNoticeVersion: 'NDMC Local-Body Pension Portal (review 2026-12-29)',
    verificationStatus: 'partial',
    conflictOrGapNote:
      'Applies only inside NDMC municipal limits — neighbouring MCD, Delhi Cantonment, and GNCTD areas follow different authorities.',
    whatItCovers:
      'Illustrative Urban Local Body (ULB) portal where municipal residents/employees track local-body pension processing.',
    limitations:
      'Do not use this portal outside NDMC jurisdiction; contact your own Municipal Corporation / Nagar Palika Pension Cell.',
    isPublicView: true,
  }),
  Object.freeze({
    id: 'local-gram-panchayat-bdo',
    title: 'Gram Panchayat / Block Development Office (BDO) Verification Desk',
    authority: 'Local Rural Body / Block Office (via State Panchayati Raj & NSAP framework)',
    jurisdictionLevel: 'local_body',
    applicableGeography: 'Rural India (NSAP / State social pension verification desks)',
    sourceKind: 'local_body_portal',
    url: 'https://nsap.nic.in/',
    lastVerifiedDate: '2026-11-20',
    publicationDate: null,
    ruleOrNoticeVersion: 'Rural NSAP Field Verification Role (not a disbursement authority)',
    verificationStatus: 'out_of_scope',
    conflictOrGapNote:
      'Gram Panchayats and Ward offices typically verify life/residence records and forward files — they normally CANNOT release treasury funds or reverse bank DBT rejections.',
    whatItCovers:
      'Explains the boundary between local verification desks (BDO/Taluk/Panchayat Secretary) and disbursing authorities (State Treasury/Bank/PFMS).',
    limitations:
      'Exact forwarding officer (BDO, Tehsildar, Panchayat Secretary, or Talathi) differs by State.',
    isPublicView: true,
  }),
]);

export const JURISDICTION_PROFILES = Object.freeze([
  Object.freeze({
    id: 'central_generic',
    name: 'All India / Central Authority Track',
    type: 'central',
    defaultSourceIds: ['cpao-central-civil', 'doppw-policy', 'cpengrams-portal', 'pfms-gov-portal', 'jeevan-pramaan', 'rbi-cms-ombudsman', 'nalsa-legal-aid'],
    summary: 'Follows Central authority portals (CPAO, SPARSH, EPFO) with bank-channel fallback to RBI CMS.',
    variationNote: 'Always confirm whether your PPO sits under CPAO (civil), Railways/Posts/Telecom, SPARSH (defence), or EPFO before escalating.',
    localBodyUrbanNote: 'Urban municipal offices cannot override Central pension disbursement or bank DBT holds.',
    localBodyRuralNote: 'Gram Panchayats can help print notices or direct you to a CSC/bank branch, not alter Central PPO records.',
    disbursementCadence: 'Usually monthly (confirm DR arrears schedule directly with your PDA).',
    annualVerificationNote: 'Standard Jeevan Pramaan window is typically 1 Nov–30 Nov (80+ early window 1 Oct); SPARSH follows your profile due date.',
  }),
  Object.freeze({
    id: 'maharashtra',
    name: 'Maharashtra',
    type: 'state',
    sourceIds: ['mh-sjsa', 'mh-sevaarth', 'mh-aaple-sarkar', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'State welfare schemes run under SJSA (Shravan Bal / Sanjay Gandhi Niradhar); State employee pensions route via Mahakosh/Sevaarth.',
    variationNote: 'Beneficiary-level welfare payment status is often confirmed at Tehsil / Sanjay Gandhi Committee / District Treasury rather than publicly online.',
    localBodyUrbanNote: 'Municipal Corporation pension cells handle only municipal employees; social pension queries go to Tehsildar / Collectorate.',
    localBodyRuralNote: 'Talathi / Gram Sevak verifies life/income/residence, while sanction & disbursement move through Tehsil and Treasury.',
    disbursementCadence: 'Verify monthly vs batch credit schedule directly with your Tehsil / Treasury notice.',
    annualVerificationNote: 'Confirm State-specific life-certificate / DBT Aadhaar-seeding notices annually.',
  }),
  Object.freeze({
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    type: 'state',
    sourceIds: ['up-sspy', 'up-jansunwai', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'Integrated portal (SSPY) splits old-age (Social Welfare), widow (Women Welfare), and disability (Divyangjan) desks.',
    variationNote: 'Many UP social pension installments release quarterly — confirm the quarter schedule before reporting a single skipped month.',
    localBodyUrbanNote: 'Urban Nagar Nigam / Palika counters may assist with verification slips; fund release remains with SSPY/District officer & PFMS.',
    localBodyRuralNote: 'Block Development Office (BDO) / Village Secretary handles verification forwarding to District Social Welfare / Probation / Divyangjan office.',
    disbursementCadence: 'Frequently quarterly batch DBT release for SSPY schemes (verify current cycle on sspy-up.gov.in).',
    annualVerificationNote: 'e-KYC and Aadhaar-seeded bank mapping are regularly enforced before quarterly release.',
  }),
  Object.freeze({
    id: 'rajasthan',
    name: 'Rajasthan',
    type: 'state',
    sourceIds: ['rj-rajssp', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'RajSSP tracks PPO payment ledgers and mandatory annual physical verification for State social pensions.',
    variationNote: 'Missing annual physical verification on RajSSP (via e-Mitra / biometric / face auth) pauses payment even if a Central Jeevan Pramaan ID exists.',
    localBodyUrbanNote: 'Municipal bodies coordinate ward verification camps; pension sanctions remain with Sub-Divisional Officer (SDO) / SJED.',
    localBodyRuralNote: 'Panchayat Samiti / BDO and e-Mitra kiosks support physical verification; treasury release stays State-level.',
    disbursementCadence: 'Monthly billing cycle visible in RajSSP bill-sanction stage (subject to verification hold).',
    annualVerificationNote: 'Separate annual physical verification on RajSSP is required within the State-notified window.',
  }),
  Object.freeze({
    id: 'bihar',
    name: 'Bihar',
    type: 'state',
    sourceIds: ['br-sspmis', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'SSPMIS tracks MVPY, Laxmibai, disability, and NSAP pension batches with district/block status reports.',
    variationNote: 'Bank rejection codes (IFSC merger / dormant account / NPCI inactive) typically require Block office / RTPS counter correction.',
    localBodyUrbanNote: 'Urban local body / Ward offices do not disburse SSPMIS funds; visit District Social Security Cell or Nagar Nikay RTPS counter.',
    localBodyRuralNote: 'Block Development Office (BDO) handles bank-detail updates and re-verification forwarding.',
    disbursementCadence: 'Monthly/batch DBT release subject to active bank-account validation.',
    annualVerificationNote: 'Periodic annual e-KYC / life authentication must be confirmed via SSPMIS or Block counter.',
  }),
  Object.freeze({
    id: 'karnataka',
    name: 'Karnataka',
    type: 'state',
    sourceIds: ['ka-sevasindhu', 'ka-khajane2', 'ka-ipgrs', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'Social security intake runs through Seva Sindhu / Nadakacheri; State treasury vouchers settle via Khajane-2.',
    variationNote: 'Separate systems hold application status (Seva Sindhu) vs treasury voucher settlement (Khajane-2), so check both when sanctioned-not-paid.',
    localBodyUrbanNote: 'Ward/ULB offices assist citizens with referrals; Revenue/Taluk Social Security desks control social pension orders.',
    localBodyRuralNote: 'Nadakacheri / Grama One / Taluk Office handles verification and order corrections.',
    disbursementCadence: 'Verify monthly DBT batch release vs treasury voucher status.',
    annualVerificationNote: 'Confirm State-notified Aadhaar-KYC / life-certificate schedule via Taluk office.',
  }),
  Object.freeze({
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    type: 'state',
    sourceIds: ['tn-agae-cag', 'tn-agae-legacy', 'tn-cmcell', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'State employee pensions sit with AG (A&E) Tamil Nadu (migrated to cag.gov.in); social welfare pensions run via Special Tahsildar (SSS) & District Collectorates.',
    variationNote: 'Outdated bookmarks to agae.tn.nic.in cause false "portal down" confusion. Always check the migrated CAG portal for employee PPO status.',
    localBodyUrbanNote: 'Corporation/Municipality handles only its own municipal staff pensions; OAP/widow schemes go to Special Tahsildar (SSS).',
    localBodyRuralNote: 'Village Administrative Officer (VAO) / Tahsildar processes field verification for social security pensions.',
    disbursementCadence: 'Monthly (verify treasury/bank credit dates after bank IFSC mergers).',
    annualVerificationNote: 'Confirm State Treasury / Special Tahsildar life-certificate renewal notice.',
  }),
  Object.freeze({
    id: 'west_bengal',
    name: 'West Bengal',
    type: 'state',
    sourceIds: ['wb-jaibangla', 'pfms-gov-portal', 'district-treasury-pao', 'rbi-cms-ombudsman'],
    summary: 'Social security schemes run through Jai Bangla with scheme-specific nodal departments (SC/ST/Social Welfare).',
    variationNote: 'Public online status lookup has availability gaps and login gates — treat an unavailable portal as "unconfirmed", not "stopped".',
    localBodyUrbanNote: 'Municipal/KMC counters handle acknowledgement copies and forwarding; treasury release stays State-controlled.',
    localBodyRuralNote: 'BDO / Duare Sarkar camp acknowledgement slips are key proof for manual reconciliation.',
    disbursementCadence: 'Verify monthly batch release with bank passbook and nodal BDO/Municipal office.',
    annualVerificationNote: 'Follow scheme-specific verification notices from your nodal BDO/SDO/Municipal office.',
  }),
  Object.freeze({
    id: 'delhi_nct',
    name: 'Delhi (NCT)',
    type: 'state',
    sourceIds: ['dl-social-welfare', 'dl-wcd', 'dl-pgms', 'local-ndmc-pension', 'pfms-gov-portal', 'rbi-cms-ombudsman'],
    summary: 'Split-department model: Social Welfare runs old-age/disability pensions, WCD runs widow pensions, and NDMC/MCD/Cantonment have local-body boundaries.',
    variationNote: 'Misrouting a widow pension issue to Social Welfare (or an NDMC case to GNCTD PGMS) is a frequent cause of delayed replies.',
    localBodyUrbanNote: 'Confirm whether your address sits under NDMC (online.ndmc.gov.in/wpension/), MCD, or Delhi Cantonment before filing.',
    localBodyRuralNote: 'Rural/peri-urban villages inside NCT still follow the District Social Welfare or WCD officer boundary.',
    disbursementCadence: 'Confirm current monthly/quarterly release schedule with the administering GNCTD department.',
    annualVerificationNote: 'Check life-certificate / e-KYC notices published separately by Social Welfare and WCD.',
  }),
]);

export const PAYMENT_STATUS_EXPLAINERS = Object.freeze([
  Object.freeze({
    id: 'sanctioned_bill_pending',
    label: 'Sanctioned / PPO Issued — Bill Not Generated',
    heldBy: 'Sanctioning Dept / Treasury / DDO',
    meaning:
      'Approval exists on paper, but the treasury or payment agency has not yet placed your pension into a live disbursement batch.',
    safeAction:
      'Carry your sanction order / masked PPO reference to the Treasury/DDO or Social Welfare desk and request the bill-generation date and acknowledgement number.',
    sourceId: 'district-treasury-pao',
  }),
  Object.freeze({
    id: 'sent_to_bank_failed',
    label: 'Pushed to Bank / PFMS — Credit Failed or Returned',
    heldBy: 'Bank Branch / NPCI Mapper / PFMS',
    meaning:
      'Funds were initiated, but the bank rejected or returned them — commonly due to dormant/KYC-expired account, merged IFSC, name mismatch, or inactive Aadhaar-NPCI mapping.',
    safeAction:
      'Update bank KYC and ask the branch in writing for the exact rejection code (do not accept verbal guesses). Once corrected, inform the sanctioning office to re-push the failed batch.',
    sourceId: 'pfms-gov-portal',
  }),
  Object.freeze({
    id: 'life_cert_mismatch',
    label: 'Life Certificate Pending / Submitted But Not Synced',
    heldBy: 'PDA Bank / SPARSH / State Verification Portal',
    meaning:
      'A verification certificate is overdue or was submitted under a mismatched PPO, wrong agency, or non-accepted channel (e.g., Jeevan Pramaan where State physical verification is mandatory).',
    safeAction:
      'Verify the Pramaan ID / physical verification receipt matches the active administering authority (not a pre-SPARSH bank or wrong department). Request written confirmation of sync.',
    sourceId: 'jeevan-pramaan',
  }),
  Object.freeze({
    id: 'split_share_partial',
    label: 'Partial Credit / Central Share Only / Missing DR Arrears',
    heldBy: 'State Top-Up Ledger / Disbursing Authority',
    meaning:
      'NSAP combines Central + State shares, and employee pensions separate basic pension from DR revisions. One component may credit weeks before another.',
    safeAction:
      'Log each component separately in the Reconciliation tab, keep bank statement lines covering the last 6 months, and ask the authority which component batch is pending.',
    sourceId: 'nsap-portal',
  }),
  Object.freeze({
    id: 'duplicate_or_recovery_hold',
    label: 'Held for Verification / Overpayment Recovery Notice',
    heldBy: 'Treasury Audit / Disbursing Bank / EPFO',
    meaning:
      'An automated de-duplication flag, scheme overlap check, or audit calculation paused disbursement or started a recovery deduction.',
    safeAction:
      'Request a written breakup showing the calculation, legal/circular basis, and notice date BEFORE consenting to lump-sum recovery. Free legal aid (DLSA/NALSA) may assist eligible seniors.',
    sourceId: 'nalsa-legal-aid',
  }),
  Object.freeze({
    id: 'portal_unavailable_status',
    label: 'Online Status Blank / Portal Unavailable',
    heldBy: 'Public Portal / Unconfirmed',
    meaning:
      'An unavailable, slow, or migrated website does NOT prove your pension is cancelled. Always verify through passbook entries and a stamped office acknowledgement.',
    safeAction:
      'Compare against your updated bank passbook, check for a newer migrated URL (e.g., pfms.gov.in or cag.gov.in), and record the portal outage date.',
    sourceId: 'pfms-gov-portal',
  }),
]);

/**
 * Purely synthetic demonstration entries used ONLY when the user clicks "Load synthetic example".
 */
export const SYNTHETIC_SAMPLE_ENTRIES = Object.freeze([
  Object.freeze({
    id: 'sample-1',
    month: '2026-08',
    expectedAmount: 2500,
    creditedAmount: 2500,
    status: 'credited',
    referenceHint: '****1024',
    note: 'Synthetic demo: regular full credit posted.',
  }),
  Object.freeze({
    id: 'sample-2',
    month: '2026-09',
    expectedAmount: 2500,
    creditedAmount: 1000,
    status: 'partial',
    referenceHint: '****1088',
    note: 'Synthetic demo: Central share received; State top-up pending.',
  }),
  Object.freeze({
    id: 'sample-3',
    month: '2026-10',
    expectedAmount: 2500,
    creditedAmount: 0,
    status: 'returned',
    referenceHint: '****1102',
    note: 'Synthetic demo: returned after bank IFSC merger.',
  }),
  Object.freeze({
    id: 'sample-4',
    month: '2026-11',
    expectedAmount: 2500,
    creditedAmount: 0,
    status: 'missing',
    referenceHint: '',
    note: 'Synthetic demo: no credit or bank alert received.',
  }),
  Object.freeze({
    id: 'sample-5',
    month: '2026-12',
    expectedAmount: 2500,
    creditedAmount: 0,
    status: 'pending',
    referenceHint: '****1199',
    note: 'Synthetic demo: batch shown pending at treasury.',
  }),
]);
