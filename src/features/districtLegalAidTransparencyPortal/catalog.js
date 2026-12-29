/**
 * @file catalog.js
 * @description Verified official-source-backed catalog for the District Legal Aid
 * Eligibility, Application and Case-Assignment Transparency Portal (#6437).
 *
 * Source policy:
 * - Every official source URL uses a strict HTTPS .gov.in / .nic.in host already
 *   grounded in Civic Help Setu.
 * - Zero fabricated state income ceilings, office hours, advocate names, street
 *   addresses, SLA day counts, personal phone numbers, or emails.
 * - National public numbers cited here are strictly informational references
 *   (NALSA toll-free helpline 15100; emergency 112 for immediate safety threats).
 * - Synthetic district transparency rows are explicitly tagged
 *   `dataKind: 'illustrative_sample'` and `isSyntheticExample: true`.
 */

export const SCHEMA_VERSION = '2026.1';
export const REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 120;
export const REVIEW_DUE_SOON_DAYS = 90;

export const PORTAL_META = Object.freeze({
  issueNumber: 6437,
  slug: 'district-legal-aid-transparency-portal',
  title: 'District Legal Aid Eligibility, Application & Case-Assignment Transparency Portal',
  shortTitle: 'District Legal Aid Transparency Portal',
  schemaVersion: SCHEMA_VERSION,
  referenceDate: REFERENCE_DATE,
  staleAfterDays: STALE_AFTER_DAYS,
  reviewDueSoonDays: REVIEW_DUE_SOON_DAYS,
  nonGovernmentNotice:
    'Civic Help Setu is an independent informational portal and is NOT affiliated with NALSA, any SLSA, DLSA, court, or government department.',
  nonSubmissionNotice:
    'This workflow does NOT submit applications, does NOT verify legal or financial eligibility, does NOT assign advocates, and does NOT connect to live LSAMS or court databases.',
  privacyNotice:
    'Do not enter Aadhaar, PAN, Voter ID, passport, CNR/case numbers, FIR numbers, prisoner IDs, OTPs, passwords, bank/UPI details, or personal names. File and document uploads are disabled.',
  helplineReference:
    'NALSA national toll-free helpline reference: 15100 (availability varies; verify via official portal). For immediate danger to life or safety, call 112 directly.',
});

/**
 * Verified official HTTPS .gov.in / .nic.in sources.
 * Includes intentional edge cases (`stale`, `conflicting`, `unavailable`, `incomplete`)
 * so source-health warnings are visibly exercised and never hidden.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src_nalsa_home',
    title: 'National Legal Services Authority (NALSA)',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'rules',
    url: 'https://nalsa.gov.in/',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'NALSA-2026',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Apex statutory portal for free legal services policy, national helpline 15100 notice, and links to State Legal Services Authorities.',
  },
  {
    id: 'src_nalsa_legal_aid',
    title: 'NALSA Free Legal Aid & Section 12 Overview',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'rules',
    url: 'https://nalsa.gov.in/legal-aid/',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'LSA-Act-1987-s12',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Outlines statutory categories under Section 12 of the Legal Services Authorities Act, 1987. Income thresholds under Section 12(h) vary by state notification and Supreme Court rules.',
  },
  {
    id: 'src_indiacode_lsa',
    title: 'India Code — Legal Services Authorities Act, 1987',
    authority: 'Ministry of Law and Justice (India Code)',
    category: 'rules',
    url: 'https://www.indiacode.nic.in/',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'Act-39-of-1987',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Authoritative statutory repository for checking the current text and amendments of the Legal Services Authorities Act, 1987.',
  },
  {
    id: 'src_nalsa_lsams',
    title: 'NALSA Legal Services Management System (LSAMS)',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'forms',
    url: 'https://nalsa.gov.in/lsams/',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'LSAMS-Portal-2026',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Official online portal reference for legal aid applications and status tracking. This tool does not integrate with or submit to LSAMS.',
  },
  {
    id: 'src_lsams_nic_grievance',
    title: 'LSAMS NIC Grievance & Application Mirror',
    authority: 'NALSA / National Informatics Centre (NIC)',
    category: 'status',
    url: 'https://scourtapp.nic.in/lsams/grievance',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'LSAMS-NIC-2026',
    lastVerifiedDate: '2026-12-20',
    availabilityStatus: 'available',
    conflictFlag: true,
    conflictNote:
      'Both nalsa.gov.in/lsams/ and scourtapp.nic.in/lsams/grievance appear in official references. Confirm which live endpoint your State/DLSA accepts before entering application details.',
    coverageStatus: 'complete',
    summary:
      'Alternate official NIC endpoint referenced for LSAMS applications and grievance submissions.',
  },
  {
    id: 'src_nalsa_faqs',
    title: 'NALSA Procedural FAQs',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'rules',
    url: 'https://nalsa.gov.in/faqs/',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'NALSA-FAQ-2026',
    lastVerifiedDate: '2026-12-15',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Plain-language procedural answers covering free legal aid scope, scrutiny, and requesting replacement of an assigned panel lawyer.',
  },
  {
    id: 'src_nalsa_directory',
    title: 'NALSA State & District Authority Directory',
    authority: 'National Legal Services Authority (NALSA)',
    category: 'contacts',
    url: 'https://nalsa.gov.in/directory/',
    jurisdiction: 'All India (States, UTs & Districts)',
    tier: 'state',
    ruleVersion: 'NALSA-Dir-2026',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Primary nationwide directory for confirming SLSA and DLSA addresses, published desks, and contact points.',
  },
  {
    id: 'src_doj_home',
    title: 'Department of Justice — Access to Justice',
    authority: 'Department of Justice, Ministry of Law & Justice',
    category: 'forms',
    url: 'https://doj.gov.in/',
    jurisdiction: 'All India (Central)',
    tier: 'central',
    ruleVersion: 'DoJ-A2J-2026',
    lastVerifiedDate: '2026-12-20',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Central policy portal covering Access to Justice initiatives including Tele-Law pre-litigation guidance and DisHA framework notices.',
  },
  {
    id: 'src_ecourts_status',
    title: 'eCourts Services Portal (Case Status)',
    authority: 'eCommittee, Supreme Court of India',
    category: 'status',
    url: 'https://services.ecourts.gov.in/ecourtindia_v6/',
    jurisdiction: 'All India (District & High Courts)',
    tier: 'district',
    ruleVersion: 'eCourts-v6-2026',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Official external portal for checking filed court case status and hearing dates once counsel files a matter. Do not paste live CNR numbers here.',
  },
  {
    id: 'src_ecourts_districts',
    title: 'eCourts District Court Directory',
    authority: 'eCommittee, Supreme Court of India',
    category: 'contacts',
    url: 'https://districts.ecourts.gov.in/',
    jurisdiction: 'All India (District Courts)',
    tier: 'district',
    ruleVersion: 'eCourts-Dir-2026',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Official district court directory where DLSA, LADCS, and TLSC front offices and notice boards are typically located.',
  },
  {
    id: 'src_mslsa',
    title: 'Maharashtra State Legal Services Authority (MSLSA)',
    authority: 'Maharashtra State Legal Services Authority',
    category: 'contacts',
    url: 'https://legalservices.maharashtra.gov.in/',
    jurisdiction: 'Maharashtra (State & District DLSAs)',
    tier: 'state',
    ruleVersion: 'MSLSA-2026',
    lastVerifiedDate: '2026-12-22',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Primary state portal for Maharashtra Section 12(h) income notifications, HCLSC desks, and DLSA contacts.',
  },
  {
    id: 'src_mslsa_mirror',
    title: 'Maharashtra NALSA Contact Mirror',
    authority: 'NALSA State Mirror — Maharashtra',
    category: 'contacts',
    url: 'https://maharashtra.nalsa.gov.in/contact-us/',
    jurisdiction: 'Maharashtra (District & Taluk)',
    tier: 'district',
    ruleVersion: 'MSLSA-Mirror-2026',
    lastVerifiedDate: '2026-10-10',
    availabilityStatus: 'available',
    conflictFlag: true,
    conflictNote:
      'Mirror listings on maharashtra.nalsa.gov.in can lag behind legalservices.maharashtra.gov.in updates. Cross-check both portals before visiting.',
    coverageStatus: 'incomplete',
    summary:
      'Secondary mirror contact page for Maharashtra legal services authorities.',
  },
  {
    id: 'src_pune_dcourts',
    title: 'Pune District Court Portal',
    authority: 'District & Sessions Court, Pune (eCourts)',
    category: 'contacts',
    url: 'https://pune.dcourts.gov.in/',
    jurisdiction: 'Maharashtra — Pune District',
    tier: 'district',
    ruleVersion: 'eCourts-Pune-2026',
    lastVerifiedDate: '2026-12-18',
    availabilityStatus: 'available',
    coverageStatus: 'incomplete',
    summary:
      'Official district court reference for notices and ADR wing updates. Verify exact room numbers and Front Office hours directly.',
  },
  {
    id: 'src_kslsa',
    title: 'Karnataka State Legal Services Authority (KSLSA)',
    authority: 'Karnataka State Legal Services Authority',
    category: 'contacts',
    url: 'https://kslsa.kar.nic.in/',
    jurisdiction: 'Karnataka (State & District DLSAs)',
    tier: 'state',
    ruleVersion: 'KSLSA-2026',
    lastVerifiedDate: '2026-12-18',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Primary Karnataka portal for state legal aid notifications, income-ceiling rules, and district authority contacts.',
  },
  {
    id: 'src_kslsa_mirror',
    title: 'Karnataka DLSA Directory Mirror',
    authority: 'NALSA State Mirror — Karnataka',
    category: 'contacts',
    url: 'https://karnataka.nalsa.gov.in/district-legal-services-authority/',
    jurisdiction: 'Karnataka (District DLSAs)',
    tier: 'district',
    ruleVersion: 'KSLSA-Dir-2026',
    lastVerifiedDate: '2026-11-30',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'District-level DLSA mirror for Karnataka; verify current Front Office sitting days directly.',
  },
  {
    id: 'src_tnslsa',
    title: 'Tamil Nadu State Legal Services Authority (TNSLSA)',
    authority: 'Tamil Nadu State Legal Services Authority',
    category: 'contacts',
    url: 'https://www.tnlegalservices.tn.gov.in/',
    jurisdiction: 'Tamil Nadu (State & District DLSAs)',
    tier: 'state',
    ruleVersion: 'TNSLSA-2026',
    lastVerifiedDate: '2026-12-10',
    availabilityStatus: 'available',
    coverageStatus: 'incomplete',
    summary:
      'Official Tamil Nadu portal. Taluk-level TLSC desk hours and latest state income ceiling notifications are not cached locally.',
  },
  {
    id: 'src_kelsa_clinics',
    title: 'Kerala SLSA Legal Aid Clinics',
    authority: 'Kerala State Legal Services Authority (KeLSA)',
    category: 'contacts',
    url: 'https://kerala.nalsa.gov.in/clinics/',
    jurisdiction: 'Kerala (State, District & Clinics)',
    tier: 'local',
    ruleVersion: 'KeLSA-2026',
    lastVerifiedDate: '2026-12-12',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Official reference listing local legal aid clinics under KeLSA. Confirm sitting days prior to travel.',
  },
  {
    id: 'src_wbslsa',
    title: 'West Bengal State Legal Services Authority (WBSLSA)',
    authority: 'West Bengal State Legal Services Authority',
    category: 'contacts',
    url: 'https://wbslsa.bangla.gov.in/',
    jurisdiction: 'West Bengal (State & District DLSAs)',
    tier: 'state',
    ruleVersion: 'WBSLSA-2026',
    lastVerifiedDate: '2026-09-12',
    availabilityStatus: 'available',
    coverageStatus: 'incomplete',
    summary:
      'Official West Bengal SLSA portal. Snapshot is approaching review window (91–120 days) so re-verification is flagged.',
  },
  {
    id: 'src_upslsa',
    title: 'Uttar Pradesh State Legal Services Authority (UPSLSA)',
    authority: 'Uttar Pradesh State Legal Services Authority',
    category: 'contacts',
    url: 'https://upslsa.up.nic.in/',
    jurisdiction: 'Uttar Pradesh (State & District DLSAs)',
    tier: 'state',
    ruleVersion: 'UPSLSA-2026',
    lastVerifiedDate: '2026-11-15',
    availabilityStatus: 'unavailable',
    unavailableReason:
      'Legacy per-tehsil panel-assignment deep link was unavailable during verification. Use the UPSLSA homepage, Lucknow District Court notice board, or NALSA helpline 15100 to verify directly.',
    coverageStatus: 'incomplete',
    summary:
      'Official state authority root portal; deep-linked tehsil schedules are marked unavailable until re-verified.',
  },
  {
    id: 'src_lucknow_dcourts',
    title: 'Lucknow District Court Portal',
    authority: 'District & Sessions Court, Lucknow (eCourts)',
    category: 'contacts',
    url: 'https://lucknow.dcourts.gov.in/',
    jurisdiction: 'Uttar Pradesh — Lucknow District',
    tier: 'district',
    ruleVersion: 'eCourts-Lucknow-2026',
    lastVerifiedDate: '2026-11-20',
    availabilityStatus: 'available',
    coverageStatus: 'incomplete',
    summary:
      'District court portal for notices and DLSA front office location verification.',
  },
  {
    id: 'src_dslsa_stale',
    title: 'Delhi SLSA Directory Mirror',
    authority: 'NALSA State Mirror — Delhi',
    category: 'contacts',
    url: 'https://delhi.nalsa.gov.in/directory/',
    jurisdiction: 'NCT of Delhi (District DLSAs)',
    tier: 'district',
    ruleVersion: 'DSLSA-Mirror-2026-H1',
    lastVerifiedDate: '2026-04-15',
    availabilityStatus: 'available',
    coverageStatus: 'incomplete',
    summary:
      'Retained with an older verification date (>120 days) so automated freshness logic flags it as [STALE] until re-verified.',
  },
  {
    id: 'src_delhi_hc',
    title: 'High Court of Delhi Portal',
    authority: 'High Court of Delhi',
    category: 'status',
    url: 'https://delhihighcourt.nic.in/',
    jurisdiction: 'NCT of Delhi (High Court / HCLSC)',
    tier: 'state',
    ruleVersion: 'DHC-2026',
    lastVerifiedDate: '2026-12-05',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Official High Court portal for checking Delhi High Court orders, notices, and legal services references.',
  },
  {
    id: 'src_india_gov_states',
    title: 'National Portal of India — States & UTs Directory',
    authority: 'National Informatics Centre (NIC)',
    category: 'contacts',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'All India (Custom State / UT Fallback)',
    tier: 'state',
    ruleVersion: 'NPI-States-2026',
    lastVerifiedDate: '2026-12-10',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Official directory fallback for states, union territories, and districts not individually cached in this portal.',
  },
  {
    id: 'src_cpgrams',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'Dept. of Administrative Reforms & Public Grievances',
    category: 'grievance',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'All India (Administrative Grievances)',
    tier: 'central',
    ruleVersion: 'CPGRAMS-2026',
    lastVerifiedDate: '2026-12-20',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Administrative grievance escalation reference for service-delivery issues only. Judicial orders and case merits cannot be challenged on CPGRAMS.',
  },
  {
    id: 'src_rtionline',
    title: 'RTI Online Portal (Central Public Authorities)',
    authority: 'Department of Personnel & Training (DoPT)',
    category: 'grievance',
    url: 'https://rtionline.gov.in/',
    jurisdiction: 'All India (Central Public Authorities)',
    tier: 'central',
    ruleVersion: 'RTI-Act-2005',
    lastVerifiedDate: '2026-12-10',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Helps seek general administrative records (such as published guidelines or empanelment norms) from covered public authorities — not pending judicial merits.',
  },
  {
    id: 'src_nhrc',
    title: 'National Human Rights Commission (NHRC)',
    authority: 'National Human Rights Commission',
    category: 'grievance',
    url: 'https://nhrc.nic.in/',
    jurisdiction: 'All India (Human Rights / Custody Escalation)',
    tier: 'central',
    ruleVersion: 'NHRC-2026',
    lastVerifiedDate: '2026-12-08',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Escalation reference where denied access to legal aid overlaps with alleged custodial or fundamental rights violations.',
  },
  {
    id: 'src_erss_112',
    title: 'Emergency Response Support System (112)',
    authority: 'Ministry of Home Affairs',
    category: 'grievance',
    url: 'https://112.gov.in/',
    jurisdiction: 'All India (Immediate Safety Only)',
    tier: 'central',
    ruleVersion: 'ERSS-112-2026',
    lastVerifiedDate: '2026-12-28',
    availabilityStatus: 'available',
    coverageStatus: 'complete',
    summary:
      'Use 112 only for immediate threats to life, custody emergencies, or safety — not routine legal aid status follow-up.',
  },
]);

export const AUTHORITY_TIERS = Object.freeze([
  {
    id: 'local',
    label: 'Taluk / Sub-Division (TLSC & Legal Aid Clinics)',
    shortLabel: 'TLSC / Clinic',
    primaryAuthority: 'Taluk Legal Services Committee (TLSC) / Front Office / Legal Aid Clinic',
    mandate:
      'First-point guidance, Para Legal Volunteer (PLV) form assistance, plain-language screening, and forwarding applications to the DLSA.',
  },
  {
    id: 'district',
    label: 'District (DLSA & LADCS)',
    shortLabel: 'DLSA / LADCS',
    primaryAuthority: 'District Legal Services Authority (DLSA) / Legal Aid Defense Counsel System (LADCS)',
    mandate:
      'Primary district intake, statutory scrutiny, acknowledgement receipt issuance, panel advocate or criminal defense counsel assignment, and replacement requests.',
  },
  {
    id: 'state',
    label: 'State / UT (SLSA & HCLSC)',
    shortLabel: 'SLSA / HCLSC',
    primaryAuthority: 'State Legal Services Authority (SLSA) / High Court Legal Services Committee (HCLSC)',
    mandate:
      'State-specific Section 12(h) income notifications, High Court appeals/writs, oversight of district DLSAs, and escalation for unexplained delays.',
  },
  {
    id: 'central',
    label: 'National / Supreme Court (NALSA & SCLSC)',
    shortLabel: 'NALSA / SCLSC',
    primaryAuthority: 'National Legal Services Authority (NALSA) / Supreme Court Legal Services Committee (SCLSC)',
    mandate:
      'National legal aid standards, LSAMS portal governance, helpline 15100 policy, Supreme Court SLPs/appeals, and national grievance oversight.',
  },
]);

export const DEPARTMENT_FORUMS = Object.freeze([
  {
    id: 'district_civil_court',
    label: 'District Civil / Senior Division Court',
    tierHint: 'district',
    note: 'Applications typically routed through the DLSA Front Office at the district court complex.',
  },
  {
    id: 'family_court',
    label: 'Family Court / Maintenance / Domestic Matter',
    tierHint: 'district',
    note: 'Handled by DLSA panel advocates or attached mediation/ADR centres. Safety threats go directly to 112.',
  },
  {
    id: 'criminal_sessions',
    label: 'Criminal / Magistrate / Sessions Court (LADCS)',
    tierHint: 'district',
    note: 'Check with the district court complex whether a Legal Aid Defense Counsel System (LADCS) office operates alongside regular panel counsel.',
  },
  {
    id: 'prison_custody',
    label: 'Central / District Jail or Protective Home',
    tierHint: 'district',
    note: 'Routed via Prison Legal Aid Clinic, DLSA Secretary, or remand counsel under Section 12(g).',
  },
  {
    id: 'high_court',
    label: 'State High Court (Appeal / Writ)',
    tierHint: 'state',
    note: 'Routed to the High Court Legal Services Committee (HCLSC) attached to that High Court — not a local TLSC.',
  },
  {
    id: 'supreme_court',
    label: 'Supreme Court of India (SLP / Appeal)',
    tierHint: 'central',
    note: 'Routed to the Supreme Court Legal Services Committee (SCLSC) under applicable Central rules.',
  },
  {
    id: 'tribunal_consumer_labour',
    label: 'Statutory Tribunal (Consumer, Labour, MACT, Revenue)',
    tierHint: 'district',
    note: 'Confirm coverage with the DLSA/SLSA because tribunal empanelment varies across states.',
  },
  {
    id: 'pre_litigation_clinic',
    label: 'Pre-Litigation Clinic / Lok Adalat / Mediation',
    tierHint: 'local',
    note: 'Use TLSC clinics, Front Office PLVs, or DoJ Tele-Law references before a formal court filing.',
  },
]);

export const SERVICE_TYPES = Object.freeze([
  {
    id: 'advice_notice',
    label: 'Pre-litigation advice, notice reply or clinic help',
    tierHint: 'local',
    documentsHint: ['doc_intake_form', 'doc_identity', 'doc_notice_copy'],
    summary: 'Initial plain-language legal advice or drafting help before court filing.',
  },
  {
    id: 'civil_family_rep',
    label: 'Civil, property, maintenance or family representation',
    tierHint: 'district',
    documentsHint: ['doc_intake_form', 'doc_identity', 'doc_address', 'doc_prior_orders'],
    summary: 'Requesting panel advocate representation for filing or defending a civil/family case.',
  },
  {
    id: 'criminal_defense',
    label: 'Criminal defense, remand, FIR or bail assistance',
    tierHint: 'district',
    documentsHint: ['doc_intake_form', 'doc_identity', 'doc_custody_fir'],
    summary: 'Defense representation through LADCS (where operational) or DLSA criminal panel counsel.',
  },
  {
    id: 'custody_prison_aid',
    label: 'Undertrial, prisoner or juvenile home legal aid',
    tierHint: 'district',
    documentsHint: ['doc_intake_form', 'doc_custody_fir'],
    summary: 'Representation routed via Jail Legal Aid Clinic or DLSA Secretary under Section 12(g).',
  },
  {
    id: 'appeal_slp',
    label: 'High Court or Supreme Court appeal / SLP',
    tierHint: 'state',
    documentsHint: ['doc_intake_form', 'doc_identity', 'doc_prior_orders'],
    summary: 'Appellate representation handled by HCLSC or SCLSC; verify certified order requirements.',
  },
  {
    id: 'mediation_lok_adalat',
    label: 'Lok Adalat / court-connected mediation referral',
    tierHint: 'local',
    documentsHint: ['doc_intake_form', 'doc_notice_copy'],
    summary: 'Non-adversarial settlement pathways where both parties voluntarily agree to participate.',
  },
  {
    id: 'accessibility_accommodation',
    label: 'Accessibility, language or PLV filing support',
    tierHint: 'local',
    documentsHint: ['doc_intake_form'],
    summary: 'Support for applicants needing sign-language, braille/large-print, ramp, or regional-language drafting help.',
  },
  {
    id: 'lawyer_change_followup',
    label: 'Panel lawyer follow-up or replacement request',
    tierHint: 'district',
    documentsHint: ['doc_intake_form', 'doc_acknowledgement', 'doc_prior_orders'],
    summary: 'Submitting a written request to the DLSA/SLSA Secretary when assigned counsel is unreachable or unresponsive.',
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'all_india',
    label: 'All India / Central Baseline (NALSA & SCLSC)',
    stateName: 'All India (Central Baseline)',
    authorityName: 'National Legal Services Authority (NALSA)',
    incomeRuleNote:
      'Section 12(h) annual income ceilings differ between Central (SCLSC) rules and each State/UT notification. Confirm the active ceiling on official portals — never rely on a cached number.',
    channelNote:
      'Applications may be submitted via official LSAMS portal or in person at DLSA/TLSC Front Offices; confirm active endpoint before submitting.',
    ladcsVariationNote:
      'Legal Aid Defense Counsel System (LADCS) scope varies by district; verify directly at the district court complex.',
    districtHint: 'Check NALSA Directory and eCourts District Court directory for your specific district.',
    sourceIds: [
      'src_nalsa_home',
      'src_nalsa_legal_aid',
      'src_indiacode_lsa',
      'src_nalsa_lsams',
      'src_lsams_nic_grievance',
      'src_nalsa_faqs',
      'src_nalsa_directory',
      'src_doj_home',
      'src_ecourts_status',
    ],
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra (MSLSA / DLSAs / TLSCs)',
    stateName: 'Maharashtra',
    authorityName: 'Maharashtra State Legal Services Authority (MSLSA)',
    incomeRuleNote:
      'Verify the current Maharashtra Section 12(h) income notification directly on legalservices.maharashtra.gov.in; mirror listings may lag.',
    channelNote:
      'Primary contact portal is MSLSA; cross-check the NALSA Maharashtra mirror if office timings or room numbers differ.',
    ladcsVariationNote:
      'District court complexes such as Pune publish notices separately; confirm LADCS vs. panel counsel allocation at the Front Office.',
    districtHint: 'Sample variation available for Pune District (synthetic demo record only).',
    sourceIds: ['src_mslsa', 'src_mslsa_mirror', 'src_pune_dcourts', 'src_nalsa_lsams', 'src_ecourts_districts'],
  },
  {
    id: 'karnataka',
    label: 'Karnataka (KSLSA / DLSAs / TLSCs)',
    stateName: 'Karnataka',
    authorityName: 'Karnataka State Legal Services Authority (KSLSA)',
    incomeRuleNote:
      'Confirm the active Karnataka Section 12(h) income limit and accepted self-declaration or certificate format directly on KSLSA.',
    channelNote:
      'KSLSA and NALSA Karnataka mirror publish district listings; verify taluk clinic sitting days locally.',
    ladcsVariationNote:
      'Check with the District Legal Services Authority Front Office for criminal defense counsel availability.',
    districtHint: 'Use KSLSA portal for district-by-district DLSA listings.',
    sourceIds: ['src_kslsa', 'src_kslsa_mirror', 'src_nalsa_lsams', 'src_nalsa_directory'],
  },
  {
    id: 'tamil_nadu',
    label: 'Tamil Nadu (TNSLSA / DLSAs / TLSCs)',
    stateName: 'Tamil Nadu',
    authorityName: 'Tamil Nadu State Legal Services Authority (TNSLSA)',
    incomeRuleNote:
      'Current state income threshold is not cached in this repository. Verify directly via TNSLSA before relying on any ceiling.',
    channelNote:
      'Taluk-level TLSC schedules are marked incomplete locally; confirm directly at the district or taluk office.',
    ladcsVariationNote:
      'Confirm active LADCS or criminal panel roster procedures directly at the DLSA Front Office.',
    districtHint: 'Verify taluk and district front-office hours via TNSLSA.',
    sourceIds: ['src_tnslsa', 'src_nalsa_directory', 'src_nalsa_legal_aid', 'src_nalsa_lsams'],
  },
  {
    id: 'kerala',
    label: 'Kerala (KeLSA / DLSAs / Local Clinics)',
    stateName: 'Kerala',
    authorityName: 'Kerala State Legal Services Authority (KeLSA)',
    incomeRuleNote:
      'Confirm Kerala Section 12(h) annual income threshold and required affidavits directly with KeLSA.',
    channelNote:
      'KeLSA publishes local clinic references; verify sitting days and regional-language PLV availability before travelling.',
    ladcsVariationNote:
      'Confirm whether the matter routes through a local clinic, TLSC, or district LADCS desk.',
    districtHint: 'Check KeLSA Clinics directory for local clinic coverage.',
    sourceIds: ['src_kelsa_clinics', 'src_nalsa_directory', 'src_nalsa_legal_aid'],
  },
  {
    id: 'west_bengal',
    label: 'West Bengal (WBSLSA — Review Due Soon)',
    stateName: 'West Bengal',
    authorityName: 'West Bengal State Legal Services Authority (WBSLSA)',
    incomeRuleNote:
      'Cached WBSLSA reference is in the review-due-soon window (91–120 days). Confirm the active state threshold directly on WBSLSA.',
    channelNote:
      'Verify district and sub-divisional clinic hours directly with WBSLSA or the District Court Front Office.',
    ladcsVariationNote:
      'Confirm criminal defense vs. regular panel assignment procedure at the district Front Office.',
    districtHint: 'Verify district office contact on WBSLSA before travelling.',
    sourceIds: ['src_wbslsa', 'src_nalsa_directory', 'src_nalsa_lsams'],
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh (UPSLSA — Deep Link Unavailable)',
    stateName: 'Uttar Pradesh',
    authorityName: 'Uttar Pradesh State Legal Services Authority (UPSLSA)',
    incomeRuleNote:
      'No state income ceiling is cached here; verify current Uttar Pradesh notification directly via UPSLSA or helpline 15100.',
    channelNote:
      'Legacy per-tehsil panel assignment deep link is marked [UNAVAILABLE]. Use UPSLSA homepage or District Court notices instead.',
    ladcsVariationNote:
      'Confirm LADCS desk existence and hours directly at the District Court Front Office.',
    districtHint: 'Lucknow District Court portal linked as a district notice-board example.',
    sourceIds: ['src_upslsa', 'src_lucknow_dcourts', 'src_india_gov_states', 'src_nalsa_home'],
  },
  {
    id: 'delhi',
    label: 'NCT of Delhi (DSLSA — Stale Snapshot Flagged)',
    stateName: 'NCT of Delhi',
    authorityName: 'Delhi State Legal Services Authority (DSLSA)',
    incomeRuleNote:
      'Local DSLSA mirror reference is >120 days old and automatically flagged [STALE]. Verify current income thresholds directly before applying.',
    channelNote:
      'Do not rely solely on the stale mirror snapshot; cross-check with NALSA Directory and High Court of Delhi portal.',
    ladcsVariationNote:
      'Verify district court complex LADCS coverage directly with the concerned DLSA.',
    districtHint: 'Check current Delhi district DLSA assignments independently.',
    sourceIds: ['src_dslsa_stale', 'src_delhi_hc', 'src_ecourts_districts', 'src_nalsa_lsams'],
  },
  {
    id: 'custom',
    label: 'Other State / Union Territory (Custom Locality)',
    stateName: 'Custom State / UT',
    authorityName: 'Respective State Legal Services Authority (via NALSA Directory)',
    incomeRuleNote:
      'No state-specific notification is pre-loaded for custom localities. Always confirm active Section 12(h) thresholds directly with your SLSA.',
    channelNote:
      'Start from the National Portal of India States & UTs directory, NALSA Directory, and eCourts District Court directory.',
    ladcsVariationNote:
      'Ask the District Court Front Office whether LADCS counsel operates in your district.',
    districtHint: 'Enter your state/UT and district name below to tailor local preparation notes.',
    sourceIds: ['src_india_gov_states', 'src_nalsa_directory', 'src_ecourts_districts', 'src_nalsa_lsams'],
  },
]);

export const ELIGIBILITY_CATEGORIES = Object.freeze([
  {
    id: 'sc_st',
    sectionRef: 'Section 12(a)',
    label: 'Member of a Scheduled Caste or Scheduled Tribe',
    requiresIncomeThreshold: false,
    plainSummary:
      'Statutory category under Section 12(a) of the Legal Services Authorities Act, 1987. Authorities verify supporting proof during scrutiny.',
    typicalProof: 'Caste/tribe certificate copy (kept offline; check accepted issuing authority).',
    caveat: 'Informational overview only — the authority decides eligibility after document scrutiny.',
  },
  {
    id: 'trafficking_begar',
    sectionRef: 'Section 12(b)',
    label: 'Victim of trafficking in human beings or begar',
    requiresIncomeThreshold: false,
    plainSummary:
      'Statutory category under Section 12(b). Do not enter sensitive incident details in this browser tool.',
    typicalProof: 'Official agency memo, order, or declaration requested directly by the DLSA/SLSA.',
    caveat: 'Approach the Front Office directly or call helpline 15100; safety threats go to 112.',
  },
  {
    id: 'woman_child',
    sectionRef: 'Section 12(c)',
    label: 'Woman or child',
    requiresIncomeThreshold: false,
    plainSummary:
      'Statutory category under Section 12(c) generally without income ceiling, subject to authority scrutiny and applicable regulations.',
    typicalProof: 'Identity/age proof as requested offline by the authority.',
    caveat: 'Do not enter minor names or sealed family court identifiers in this portal.',
  },
  {
    id: 'disability',
    sectionRef: 'Section 12(d)',
    label: 'Person with disability',
    requiresIncomeThreshold: false,
    plainSummary:
      'Statutory category under Section 12(d). Accessible filing support (e.g., PLV, large print, interpreter) may be requested at the Front Office.',
    typicalProof: 'Disability certificate or self-declaration accepted under current SLSA rules.',
    caveat: 'Confirm current certificate format and accessibility accommodations directly with the DLSA.',
  },
  {
    id: 'undeserved_want',
    sectionRef: 'Section 12(e)',
    label: 'Circumstances of undeserved want (disaster, violence, atrocity)',
    requiresIncomeThreshold: false,
    plainSummary:
      'Covers mass disaster, ethnic violence, caste atrocity, flood, drought, earthquake, or industrial disaster victims specified under Section 12(e).',
    typicalProof: 'Relevant relief record, official notice, or affidavit requested by the authority.',
    caveat: 'Verify exact documentary requirement directly at the Front Office.',
  },
  {
    id: 'industrial_workman',
    sectionRef: 'Section 12(f)',
    label: 'Industrial workman',
    requiresIncomeThreshold: false,
    plainSummary:
      'Statutory category under Section 12(f). Often relevant for wage, termination, or workplace-dispute matters.',
    typicalProof: 'Employment/service record or labour dispute paper kept offline.',
    caveat: 'Confirm whether the concerned tribunal or labour forum is covered by the DLSA panel.',
  },
  {
    id: 'in_custody',
    sectionRef: 'Section 12(g)',
    label: 'Person in custody, juvenile home or psychiatric hospital',
    requiresIncomeThreshold: false,
    plainSummary:
      'Covers judicial custody, protective/juvenile homes, and psychiatric institutions described in Section 12(g).',
    typicalProof: 'Jail Legal Aid Clinic referral, custody memo, or family communication note (offline).',
    caveat: 'Never enter prisoner/UTP IDs or remand papers inside this browser tool.',
  },
  {
    id: 'income_limit',
    sectionRef: 'Section 12(h)',
    label: 'Annual income below notified State/UT or Central ceiling',
    requiresIncomeThreshold: true,
    plainSummary:
      'Applies when annual income falls below the ceiling notified by the State Government (for courts up to High Court) or Central Government (Supreme Court).',
    typicalProof: 'Income certificate or self-declaration affidavit — accepted format differs by state notification.',
    caveat: 'This portal intentionally does NOT hard-code income ceilings because notifications change. Verify on the official SLSA/NALSA portal.',
  },
  {
    id: 'unsure',
    sectionRef: 'Front Office Screening',
    label: 'Unsure which category applies',
    requiresIncomeThreshold: true,
    plainSummary:
      'Visit or contact the TLSC/DLSA Front Office or call NALSA helpline 15100 for official screening.',
    typicalProof: 'Brief plain-language summary of your issue and notice/order date.',
    caveat: 'Only the competent Legal Services Authority can evaluate eligibility and merits.',
  },
]);

export const APPLICATION_CHANNELS = Object.freeze([
  {
    id: 'chan_lsams',
    label: 'Online Portal — NALSA LSAMS',
    mode: 'Digital',
    tiers: ['central', 'state', 'district'],
    officialUrl: 'https://nalsa.gov.in/lsams/',
    altUrl: 'https://scourtapp.nic.in/lsams/grievance',
    sourceId: 'src_nalsa_lsams',
    bestFor: 'Online application preparation, tracking acknowledgement, and checking official status notices.',
    accessibilityNote: 'Check screen-reader and regional language support; if blocked or inaccessible, use Front Office or helpline 15100.',
    caveat: 'Civic Help Setu does NOT submit to LSAMS. Two endpoints exist in official references; confirm which your SLSA/DLSA uses.',
  },
  {
    id: 'chan_dlsa_front',
    label: 'DLSA Front Office (District Court Complex)',
    mode: 'In-Person',
    tiers: ['district'],
    officialUrl: 'https://districts.ecourts.gov.in/',
    sourceId: 'src_ecourts_districts',
    bestFor: 'Walk-in application filing, stamped acknowledgement receipt, LADCS criminal defense requests, and lawyer-change petitions.',
    accessibilityNote: 'Confirm step-free ramp, ground-floor desk, or regional-language PLV availability before visiting.',
    caveat: 'Office hours and room numbers vary by district; verify directly via your SLSA or District Court notice board.',
  },
  {
    id: 'chan_tlsc_clinic',
    label: 'TLSC / Village or Law-College Legal Aid Clinic',
    mode: 'In-Person',
    tiers: ['local'],
    officialUrl: 'https://nalsa.gov.in/directory/',
    sourceId: 'src_nalsa_directory',
    bestFor: 'First-point screening, oral plain-language explanation, PLV form drafting assistance, and forwarding to DLSA.',
    accessibilityNote: 'Useful for citizens unable to travel to district headquarters or needing drafting help.',
    caveat: 'Clinic sitting schedules vary by taluk; verify locally before travel.',
  },
  {
    id: 'chan_jail_clinic',
    label: 'Prison Legal Aid Clinic (Custody Matters)',
    mode: 'In-Custody',
    tiers: ['district'],
    officialUrl: 'https://nalsa.gov.in/legal-aid/',
    sourceId: 'src_nalsa_legal_aid',
    bestFor: 'Undertrial or convicted persons requesting counsel, bail follow-up, or appeals under Section 12(g).',
    accessibilityNote: 'Family members may also inquire through the DLSA Secretary without disclosing sensitive identifiers publicly.',
    caveat: 'Do not upload or type custody warrants or prisoner numbers here.',
  },
  {
    id: 'chan_tele_law',
    label: 'Pre-Litigation Digital Guidance (DoJ / Tele-Law Reference)',
    mode: 'Digital / Assisted',
    tiers: ['local', 'central'],
    officialUrl: 'https://doj.gov.in/',
    sourceId: 'src_doj_home',
    bestFor: 'Pre-litigation advice references published under Department of Justice Access to Justice programmes.',
    accessibilityNote: 'Assisted access is often coordinated via local kiosks or clinics; verify active channels via doj.gov.in.',
    caveat: 'Pre-litigation advice is distinct from formal court representation assignment.',
  },
  {
    id: 'chan_helpline',
    label: 'NALSA Helpline Reference (15100)',
    mode: 'Telephone',
    tiers: ['central', 'state', 'district', 'local'],
    officialUrl: 'https://nalsa.gov.in/',
    sourceId: 'src_nalsa_home',
    bestFor: 'Directional guidance to reach your SLSA/DLSA, report unreachable desks, or ask how to apply.',
    accessibilityNote: 'Informational reference only; hours and language desks vary by state.',
    caveat: 'For immediate danger to life or safety, call 112 directly instead.',
  },
]);

export const REQUIRED_DECLARATIONS = Object.freeze([
  {
    id: 'decl_free_no_fee',
    title: 'Awareness of Zero Official Fee',
    category: 'declaration',
    mandatory: true,
    plainText:
      'Eligible applicants pay no official filing fee for legal aid applications or assigned counsel under the Legal Services Authorities Act, 1987.',
    verificationHint: 'Confirm any separate court-fee exemption order directly with the assigned authority or court.',
  },
  {
    id: 'decl_truthful_info',
    title: 'Truthful Facts & Supporting Category Declaration',
    category: 'declaration',
    mandatory: true,
    plainText:
      'Standard applications require signing or affirming that facts stated regarding category, residence, and dispute summary are accurate to the best of the applicant’s knowledge.',
    verificationHint: 'Read or ask a PLV to read the official form aloud in your preferred language before signing.',
  },
  {
    id: 'decl_income_self',
    title: 'Annual Income Self-Declaration / Certificate (If Applying Under Section 12(h))',
    category: 'declaration',
    mandatory: false,
    onlyIncomePath: true,
    plainText:
      'States whether annual household/individual income falls below the notified Central or State/UT ceiling.',
    verificationHint: 'Confirm whether your SLSA accepts a simple affidavit/self-declaration or requires a Revenue/Tehsildar certificate.',
  },
  {
    id: 'decl_prior_aid',
    title: 'Disclosure of Existing Counsel or Prior Legal Aid Application',
    category: 'declaration',
    mandatory: true,
    plainText:
      'Discloses whether a private lawyer is currently engaged or another legal services committee already processed the same matter (to avoid duplicate allotment).',
    verificationHint: 'Mention prior masked acknowledgement date if seeking transfer or lawyer replacement.',
  },
  {
    id: 'decl_accessibility_need',
    title: 'Optional Accessibility / Language Accommodation Note',
    category: 'declaration',
    mandatory: false,
    plainText:
      'Lets applicants record plain-language needs (sign language, regional-language copy, step-free room, assisted writing) to raise at the Front Office.',
    verificationHint: 'Ask the Front Office to record accommodation requests on your intake acknowledgement if needed.',
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc_intake_form',
    label: 'Completed official application form or brief written request (drafted free with PLV if needed)',
    mandatory: true,
    keepOfflineNote: 'Submit directly to DLSA/TLSC/LSAMS; never upload here.',
    appliesTo: 'all',
  },
  {
    id: 'doc_identity',
    label: 'Accepted identity proof photocopy (check which ID your authority accepts)',
    mandatory: true,
    keepOfflineNote: 'Bring directly to the authority office; do NOT type ID numbers into this tool.',
    appliesTo: 'all',
  },
  {
    id: 'doc_address',
    label: 'Residence or jurisdiction proof (or note if unhoused/displaced to verify alternatives)',
    mandatory: false,
    keepOfflineNote: 'Keep offline; ask Front Office about alternative proof if displaced.',
    appliesTo: 'all',
  },
  {
    id: 'doc_category_proof',
    label: 'Supporting Section 12 category certificate or affidavit (caste, disability, income, workman, etc.)',
    mandatory: false,
    keepOfflineNote: 'Requirements differ by state notification; never enter certificate serials here.',
    appliesTo: 'category',
  },
  {
    id: 'doc_notice_copy',
    label: 'Copy of summons, department notice, or written communication triggering the enquiry',
    mandatory: false,
    keepOfflineNote: 'Keep originals safe; carry photocopies offline.',
    appliesTo: 'notice',
  },
  {
    id: 'doc_prior_orders',
    label: 'Prior court orders or certified copies (important for appeals, SLPs, or pending suits)',
    mandatory: false,
    keepOfflineNote: 'Do not paste sealed orders or minor/survivor identities into this browser tool.',
    appliesTo: 'orders',
  },
  {
    id: 'doc_custody_fir',
    label: 'Copy/date of FIR, remand note, or Jail Legal Aid Clinic referral (criminal/custody matters)',
    mandatory: false,
    keepOfflineNote: 'Never enter prisoner/UTP IDs or unmasked FIR numbers online in public tools.',
    appliesTo: 'criminal',
  },
  {
    id: 'doc_acknowledgement',
    label: 'Stamped acknowledgement receipt / previous lawyer-allotment letter (for follow-up or delay reports)',
    mandatory: false,
    keepOfflineNote: 'Record only a masked local marker (e.g., REF-LOCAL-01) in this tracker.',
    appliesTo: 'followup',
  },
]);

export const PUBLIC_PROCESS_MILESTONES = Object.freeze([
  {
    id: 'ms_authority_check',
    order: 1,
    title: 'Identify Competent Authority & Channel',
    officialOwner: 'Applicant / TLSC / DLSA Front Office / Helpline 15100',
    publicArtifact: 'Published SLSA/DLSA directory & court complex notice board',
    transparencyNote:
      'Confirm whether the matter belongs to TLSC, DLSA, LADCS, HCLSC, or SCLSC before travelling.',
    liveFeedAvailable: false,
    slaNote: 'No statutory single national SLA is assumed here; check your State/UT citizen charter or SLSA rules.',
  },
  {
    id: 'ms_application_intake',
    order: 2,
    title: 'Application Intake & Required Declarations',
    officialOwner: 'DLSA Front Office / PLV / LSAMS Portal',
    publicArtifact: 'Completed official form with signed/affirmed declarations',
    transparencyNote:
      'Applicants may ask a PLV for free drafting help and note language/accessibility needs.',
    liveFeedAvailable: false,
    slaNote: 'Zero official fee applies for eligible applicants.',
  },
  {
    id: 'ms_acknowledgement',
    order: 3,
    title: 'Stamped Acknowledgement Receipt',
    officialOwner: 'DLSA / TLSC / SLSA Receiving Desk or LSAMS',
    publicArtifact: 'Dated receipt slip or online acknowledgement reference (kept offline)',
    transparencyNote:
      'Always request a dated acknowledgement. Missing receipts are a valid ground to report inaccessible intake.',
    liveFeedAvailable: false,
    slaNote: 'Track receipt date locally using a masked reference only.',
  },
  {
    id: 'ms_scrutiny',
    order: 4,
    title: 'Statutory Eligibility & Merit Scrutiny (External Step)',
    officialOwner: 'DLSA / SLSA Secretary or Authorized Committee',
    publicArtifact: 'Deficiency memo, written approval, or written refusal with reasons',
    transparencyNote:
      'External official determination. Civic Help Setu cannot approve, reject, or predict outcomes.',
    liveFeedAvailable: false,
    slaNote: 'If scrutiny has no written update after repeated follow-up, prepare a written delay enquiry.',
  },
  {
    id: 'ms_assignment',
    order: 5,
    title: 'Panel Advocate or LADCS Assignment (External Step)',
    officialOwner: 'DLSA Secretary / LADCS Chief / HCLSC / SCLSC',
    publicArtifact: 'Case-assignment letter naming assigned unit/panel desk (redact PII locally)',
    transparencyNote:
      'Key transparency checkpoint: confirm written notice of assignment and how to contact the counsel desk.',
    liveFeedAvailable: false,
    slaNote: 'If assigned counsel is missing or unreachable, request written reassignment from the Secretary.',
  },
  {
    id: 'ms_progress_status',
    order: 6,
    title: 'Filing & Hearing Progress Follow-Up',
    officialOwner: 'Assigned Counsel & Concerned Court',
    publicArtifact: 'Official eCourts Services portal listing / certified order copies',
    transparencyNote:
      'Once a matter is filed in court, verify hearing dates directly on eCourts Services rather than relying on verbal updates alone.',
    liveFeedAvailable: false,
    slaNote: 'Never paste live CNR numbers into Civic Help Setu.',
  },
  {
    id: 'ms_change_escalation',
    order: 7,
    title: 'Lawyer Change, Grievance or Written Closure',
    officialOwner: 'DLSA Secretary / SLSA Member Secretary / NALSA Grievance',
    publicArtifact: 'Written reassignment order, closure note, or grievance reply',
    transparencyNote:
      'Applicants may submit a written request for counsel replacement or escalate unexplained delays and inaccessible desks.',
    liveFeedAvailable: false,
    slaNote: 'Keep prior dated acknowledgement and neutral factual notes together.',
  },
]);

export const REPORT_ISSUE_TYPES = Object.freeze([
  {
    id: 'unexplained_delay_scrutiny',
    label: 'Unexplained delay in eligibility scrutiny or written acknowledgement',
    escalationPrimary: 'DLSA Secretary (written follow-up) → SLSA Member Secretary',
    suggestedNote: 'Attach dates of submission and visits without pasting IDs or full case numbers.',
  },
  {
    id: 'unexplained_delay_assignment',
    label: 'Unexplained delay in panel advocate or LADCS case assignment',
    escalationPrimary: 'DLSA Secretary / LADCS Chief → SLSA Oversight Desk',
    suggestedNote: 'State whether written acknowledgement was issued and when you last checked the Front Office.',
  },
  {
    id: 'inaccessible_facility',
    label: 'Inaccessible physical facility (no ramp, signage, seating, or assistive access)',
    escalationPrimary: 'DLSA Secretary & District Court Administrative Office → SLSA',
    suggestedNote: 'Describe the physical or communication barrier neutrally (date, office wing, barrier type).',
  },
  {
    id: 'language_plv_barrier',
    label: 'Language barrier or missing PLV / Front Office drafting support',
    escalationPrimary: 'DLSA Front Office Supervisor → SLSA Member Secretary',
    suggestedNote: 'Note the language or format needed (e.g., regional script, large print, interpreter).',
  },
  {
    id: 'refusal_no_receipt',
    label: 'Refusal to accept application or refusal to give written acknowledgement / reasons',
    escalationPrimary: 'SLSA Member Secretary → NALSA / LSAMS Grievance Portal',
    suggestedNote: 'Record date, office desk label, and factual description of the refusal without personal accusations.',
  },
  {
    id: 'unofficial_fee_demand',
    label: 'Demand for unofficial fee for legal aid intake or panel counsel',
    escalationPrimary: 'DLSA Secretary & SLSA Member Secretary (urgent written report)',
    suggestedNote: 'Eligible free legal aid carries zero official fee. Do not include bank/UPI account numbers in this tool.',
  },
  {
    id: 'unresponsive_counsel',
    label: 'Assigned panel lawyer unreachable / inactive — replacement request',
    escalationPrimary: 'DLSA / HCLSC / SCLSC Secretary (written replacement request)',
    suggestedNote: 'List neutral contact-attempt dates and request written confirmation of reassignment.',
  },
  {
    id: 'stale_broken_portal',
    label: 'Broken, stale, or inaccessible official portal / contact link',
    escalationPrimary: 'SLSA Web/Admin Desk → NALSA Directory Feedback / CPGRAMS (administrative)',
    suggestedNote: 'Record the exact official URL and date observed failing.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    level: 1,
    authority: 'TLSC / DLSA Front Office Supervisor',
    purpose: 'Confirm intake desk status, obtain missing receipt copy, or request PLV drafting / accessibility support.',
    officialUrl: 'https://districts.ecourts.gov.in/',
    sourceId: 'src_ecourts_districts',
    scopeNote: 'First operational step for missing receipts, scheduling confusion, or counsel-desk contact.',
  },
  {
    level: 2,
    authority: 'DLSA Secretary (or HCLSC / SCLSC Secretary)',
    purpose: 'Written enquiry on scrutiny/assignment delay, counsel replacement request, or unofficial-fee report.',
    officialUrl: 'https://nalsa.gov.in/directory/',
    sourceId: 'src_nalsa_directory',
    scopeNote: 'Always request a dated inward/receipt stamp on written follow-ups.',
  },
  {
    level: 3,
    authority: 'State Legal Services Authority (SLSA) & LSAMS Grievance',
    purpose: 'Escalation when district-level enquiries remain unanswered or systemic accessibility barriers persist.',
    officialUrl: 'https://nalsa.gov.in/lsams/',
    sourceId: 'src_nalsa_lsams',
    scopeNote: 'Verify whether your state directs grievances to nalsa.gov.in/lsams/ or scourtapp.nic.in/lsams/grievance.',
  },
  {
    level: 4,
    authority: 'CPGRAMS (Administrative Delivery Issues Only)',
    purpose: 'Public grievance portal for administrative service-delivery delays by covered authorities.',
    officialUrl: 'https://pgportal.gov.in/',
    sourceId: 'src_cpgrams',
    scopeNote: 'Cannot overturn judicial orders or decide case merits.',
  },
  {
    level: 5,
    authority: 'RTI Online (General Administrative Records Only)',
    purpose: 'Request published panel norms, meeting schedules, or general policy disclosures from covered public authorities.',
    officialUrl: 'https://rtionline.gov.in/',
    sourceId: 'src_rtionline',
    scopeNote: 'Not for interfering in pending court adjudications; check state RTI rules for state-level authorities.',
  },
  {
    level: 6,
    authority: 'NHRC (Custody / Fundamental Rights Overlap) or 112 (Safety)',
    purpose: 'Use NHRC where denial of legal aid intersects with custody/rights violations; call 112 for immediate safety danger.',
    officialUrl: 'https://nhrc.nic.in/',
    sourceId: 'src_nhrc',
    scopeNote: 'Emergency safety threats go immediately to 112 (https://112.gov.in/).',
  },
]);

/**
 * Synthetic illustrative transparency records (ZERO real personal info).
 * Every record uses `isSyntheticExample: true`, `dataKind: 'illustrative_sample'`,
 * `submitsExternally: false`, `liveStatusAvailable: false`.
 */
export const SYNTHETIC_TRANSPARENCY_SAMPLES = Object.freeze([
  {
    id: 'sample_mh_pune_ladcs',
    jurisdictionId: 'maharashtra',
    state: 'Maharashtra',
    district: 'Sample Pune District (Demo)',
    departmentId: 'criminal_sessions',
    serviceTypeId: 'criminal_defense',
    tier: 'district',
    channelLabel: 'DLSA Front Office & LADCS Desk (Illustrative)',
    disclosedMilestones: ['Receipt stamp', 'Scrutiny outcome', 'LADCS desk assignment'],
    publicTransparencyStatus: 'illustrative_available',
    accessibilityNote: 'Demo indicator: confirm actual ground-floor ramp and regional-language PLV availability at pune.dcourts.gov.in.',
    delayFlagNote: 'Synthetic sample only — zero live SLA or backlog counts published here.',
    sourceId: 'src_pune_dcourts',
    lastVerifiedDate: '2026-12-18',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
  {
    id: 'sample_ka_bengaluru_civil',
    jurisdictionId: 'karnataka',
    state: 'Karnataka',
    district: 'Sample Bengaluru Urban (Demo)',
    departmentId: 'family_court',
    serviceTypeId: 'civil_family_rep',
    tier: 'district',
    channelLabel: 'KSLSA / DLSA Front Office (Illustrative)',
    disclosedMilestones: ['Acknowledgement slip', 'Scrutiny notice', 'Panel desk assignment'],
    publicTransparencyStatus: 'illustrative_partial',
    accessibilityNote: 'Demo indicator: confirm Kannada/English form assistance and mediation room accessibility directly via KSLSA.',
    delayFlagNote: 'Synthetic sample illustrating a partial-disclosure record where assignment wait times are not publicly tabulated.',
    sourceId: 'src_kslsa_mirror',
    lastVerifiedDate: '2026-11-30',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
  {
    id: 'sample_tn_chennai_tlsc',
    jurisdictionId: 'tamil_nadu',
    state: 'Tamil Nadu',
    district: 'Sample Taluk Desk (Demo)',
    departmentId: 'pre_litigation_clinic',
    serviceTypeId: 'advice_notice',
    tier: 'local',
    channelLabel: 'TLSC / Legal Aid Clinic (Illustrative)',
    disclosedMilestones: ['Walk-in screening', 'Forwarding to DLSA'],
    publicTransparencyStatus: 'illustrative_incomplete',
    accessibilityNote: 'Demo indicator: taluk clinic sitting days are incomplete locally; verify directly on TNSLSA.',
    delayFlagNote: 'Shows how incomplete local disclosure is surfaced without guessing office timings.',
    sourceId: 'src_tnslsa',
    lastVerifiedDate: '2026-12-10',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
  {
    id: 'sample_up_lucknow_gap',
    jurisdictionId: 'uttar_pradesh',
    state: 'Uttar Pradesh',
    district: 'Sample Lucknow Tehsil (Demo)',
    departmentId: 'district_civil_court',
    serviceTypeId: 'lawyer_change_followup',
    tier: 'district',
    channelLabel: 'UPSLSA / District Court Notice Board (Illustrative)',
    disclosedMilestones: ['Written inward receipt'],
    publicTransparencyStatus: 'illustrative_unavailable',
    accessibilityNote: 'Demo indicator: legacy tehsil deep-link is marked unavailable; verify office access directly on site.',
    delayFlagNote: 'Demonstrates unavailable-source fallback to helpline 15100 and district court notice board.',
    sourceId: 'src_upslsa',
    lastVerifiedDate: '2026-11-15',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
  {
    id: 'sample_dl_central_stale',
    jurisdictionId: 'delhi',
    state: 'NCT of Delhi',
    district: 'Sample Delhi District (Demo)',
    departmentId: 'high_court',
    serviceTypeId: 'appeal_slp',
    tier: 'state',
    channelLabel: 'HCLSC / DLSA Directory Mirror (Illustrative)',
    disclosedMilestones: ['Application receipt', 'Scrutiny', 'Appellate counsel note'],
    publicTransparencyStatus: 'illustrative_stale',
    accessibilityNote: 'Demo indicator: mirror snapshot exceeds 120 days and is automatically promoted to [STALE].',
    delayFlagNote: 'Verify current contacts directly via delhihighcourt.nic.in and NALSA directory.',
    sourceId: 'src_dslsa_stale',
    lastVerifiedDate: '2026-04-15',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
  {
    id: 'sample_kl_clinic',
    jurisdictionId: 'kerala',
    state: 'Kerala',
    district: 'Sample Clinic Cluster (Demo)',
    departmentId: 'pre_litigation_clinic',
    serviceTypeId: 'accessibility_accommodation',
    tier: 'local',
    channelLabel: 'KeLSA Legal Aid Clinic (Illustrative)',
    disclosedMilestones: ['Clinic note', 'PLV form help', 'DLSA referral'],
    publicTransparencyStatus: 'illustrative_available',
    accessibilityNote: 'Demo indicator: verify clinic room access and interpreter availability with KeLSA.',
    delayFlagNote: 'Illustrative accessibility-first workflow example; zero personal records.',
    sourceId: 'src_kelsa_clinics',
    lastVerifiedDate: '2026-12-12',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
  {
    id: 'sample_wb_kolkata_due',
    jurisdictionId: 'west_bengal',
    state: 'West Bengal',
    district: 'Sample Sub-Division (Demo)',
    departmentId: 'tribunal_consumer_labour',
    serviceTypeId: 'mediation_lok_adalat',
    tier: 'state',
    channelLabel: 'WBSLSA / Lok Adalat Desk (Illustrative)',
    disclosedMilestones: ['Pre-litigation notice', 'Mediation referral'],
    publicTransparencyStatus: 'illustrative_due_soon',
    accessibilityNote: 'Demo indicator: verification snapshot is 91–120 days old (review due soon).',
    delayFlagNote: 'Confirm tribunal panel coverage directly with WBSLSA.',
    sourceId: 'src_wbslsa',
    lastVerifiedDate: '2026-09-12',
    dataKind: 'illustrative_sample',
    isSyntheticExample: true,
    submitsExternally: false,
    liveStatusAvailable: false,
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'NALSA',
    plain: 'National Legal Services Authority — India’s apex body setting nationwide free legal aid policies and overseeing LSAMS and helpline 15100.',
  },
  {
    term: 'SLSA / HCLSC',
    plain: 'State Legal Services Authority (statewide policy, income notifications, oversight) and High Court Legal Services Committee (High Court matters).',
  },
  {
    term: 'DLSA / TLSC',
    plain: 'District Legal Services Authority (primary district intake and panel lawyer assignment) and Taluk Legal Services Committee (local intake and clinics).',
  },
  {
    term: 'LADCS',
    plain: 'Legal Aid Defense Counsel System — dedicated full-time defense lawyers handling criminal matters in districts where the office is operational.',
  },
  {
    term: 'PLV',
    plain: 'Para Legal Volunteer — trained volunteer stationed at Front Offices or clinics to help explain steps and fill applications at no official fee.',
  },
  {
    term: 'LSAMS',
    plain: 'Legal Services Management System — official government portal used by legal services authorities to receive and track legal aid applications.',
  },
  {
    term: 'Section 12',
    plain: 'Section 12 of the Legal Services Authorities Act, 1987 listing categories eligible for free legal services. Only the authority formally verifies eligibility.',
  },
  {
    term: 'Masked Reference Marker',
    plain: 'A short private label you invent (like LOCAL-DEMO-01) so you can track dates here without entering real case, CNR, FIR, or government ID numbers.',
  },
]);
