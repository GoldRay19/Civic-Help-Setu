/**
 * @file catalog.js
 * @description Jurisdiction-aware catalogue of official sources, tier rules,
 * decision-point options, document preparation checklists, process stages,
 * status explanations, safe escalation ladders, illustrative data-quality
 * samples, and plain-language glossary for Municipal Cremation Ground and
 * Burial Service Records Access Guide (#6967).
 *
 * Integrity rules:
 * - Every `official_reference` URL is a verified HTTPS government/statutory portal.
 * - Zero fabricated fees, phone numbers, street addresses, or SLA promises.
 * - Sample data-quality entries carry `dataKind: 'illustrative_demo'`.
 * - Every rule and source carries authority, sourceUrl, lastVerifiedAt,
 *   geography, and ruleVersion.
 */

export const GUIDE_META = Object.freeze({
  issueRef: '#6967',
  schemaVersion: 'chs-cremation-burial-records-access/v1',
  defaultRuleVersion: '2026.12',
  defaultReferenceDate: '2026-12-28',
  maxFreshAgeDays: 180,
  disclaimerTitle: 'Information & Navigation Aid Only',
  disclaimerBody:
    'Civic Help Setu is NOT a government portal, records office, or emergency dispatch service. It does not accept official applications, verify eligibility, deliver or approve government services, make legal determinations of heirship or plot title, or guarantee outcomes.',
  privacyNotice:
    'Privacy-Minimized Guidance: Do not enter deceased names, cause of death, next-of-kin names, phone numbers, email addresses, Aadhaar/PAN IDs, death-certificate numbers, OTPs, passwords, bank/UPI details, or exact grave GPS coordinates. No file uploads are requested or accepted.',
});

export const JURISDICTION_TIERS = Object.freeze([
  {
    id: 'central',
    label: 'Central / Statutory Framework',
    shortLabel: 'Central',
    authoritySummary:
      'Office of the Registrar General & Census Commissioner (CRS), MoHUA, Legislative Dept. (India Code), DGDE (Cantonments), Central Waqf Council, DARPG (CPGRAMS), DoPT (RTI Online).',
    scopeNote:
      'Sets the statutory civil-registration framework (Registration of Births and Deaths Act, 1969), national grievance/RTI portals, and urban local-body policy. Does not hold individual municipal cremation or burial registers.',
  },
  {
    id: 'state',
    label: 'State / Union Territory Government',
    shortLabel: 'State / UT',
    authoritySummary:
      'State Urban Development / Municipal Administration Dept., Panchayati Raj Dept., Chief Registrar of Births & Deaths, State Grievance Portal, State Waqf Board.',
    scopeNote:
      'Prescribes state municipal/panchayat rules, delayed-registration procedures, record retention periods, certified-extract fees, and appellate grievance channels.',
  },
  {
    id: 'district',
    label: 'District Administration & Revenue',
    shortLabel: 'District',
    authoritySummary:
      'District Collector / Magistrate, Sub-Divisional Magistrate (SDM), Tehsildar / Revenue Land Records Office, District Registrar of Births & Deaths.',
    scopeNote:
      'Handles underlying land-survey/title records (separate from burial registers), orders for delayed death registration beyond statutory local windows, and district-level supervisory escalation.',
  },
  {
    id: 'local_body',
    label: 'Local Body / Facility Custodian',
    shortLabel: 'Local Body',
    authoritySummary:
      'Municipal Corporation, Municipal Council / Nagar Panchayat, Gram Panchayat, Cantonment Board, or authorised Cemetery Board / Public Trust.',
    scopeNote:
      'Maintains day-to-day cremation/burial entry registers, acknowledgement slips, plot/niche logs, facility fee receipts, and local Registrar of Births & Deaths counters.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'national_generic',
    label: 'Other / Unlisted State or UT (General Framework)',
    tier: 'central',
    primaryAuthority: 'Confirm via State/UT Directory & Local Body Office',
    grievanceAuthority: 'State Grievance Portal or CPGRAMS (for central bodies)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    grievanceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: '2026.12-in',
    dataQuality: 'incomplete',
    note: 'State-specific municipal cremation/burial record rules are not catalogued here. Use the National Portal of India directory to open your State/UT local-body portal and confirm rules directly.',
  },
  {
    id: 'delhi',
    label: 'Delhi (NCT)',
    tier: 'state',
    primaryAuthority: 'Municipal Corporation of Delhi (MCD) / NDMC / Delhi Cantonment Board',
    grievanceAuthority: 'MCD Public Grievance / State Grievance Desk / RTI Online',
    sourceUrl: 'https://mcdonline.nic.in/portal',
    grievanceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: '2026.12-dl',
    dataQuality: 'verified',
    note: 'Municipal cremation/burial registers are administered by the respective urban local body (MCD, NDMC) or Cantonment Board within its ward/zone. Verify current zone instructions on the official portal.',
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra',
    tier: 'state',
    primaryAuthority: 'Municipal Corporation (e.g., BMC/MCGM), Municipal Council, or Gram Panchayat',
    grievanceAuthority: 'Urban Local Body Ward Office / State Grievance Portal',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    grievanceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: '2026.12-mh',
    dataQuality: 'verified',
    note: 'Crematorium and cemetery registers are held locally by the Health / Burial Department of the Municipal Corporation, Municipal Council, or Gram Panchayat. Confirm local bye-laws directly.',
  },
  {
    id: 'karnataka',
    label: 'Karnataka',
    tier: 'state',
    primaryAuthority: 'BBMP / Urban Local Body / Gram Panchayat',
    grievanceAuthority: 'Local Body Commissioner / District Administration / State Portal',
    sourceUrl: 'https://bbmp.gov.in/',
    grievanceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: '2026.12-ka',
    dataQuality: 'verified',
    note: 'Public crematoria and burial grounds in Bengaluru fall under BBMP; other cities and villages fall under their respective ULBs or Gram Panchayats. Check official notices for extract procedures.',
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh',
    tier: 'state',
    primaryAuthority: 'Nagar Nigam / Nagar Palika / Nagar Panchayat / Gram Panchayat',
    grievanceAuthority: 'Jansunwai / IGRS Uttar Pradesh & District Magistrate Office',
    sourceUrl: 'https://panchayatiraj.up.nic.in/',
    grievanceUrl: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: '2026.12-up',
    dataQuality: 'verified',
    note: 'Urban cremation/burial registers sit with municipal bodies, rural sites with Gram Panchayats, and underlying land survey records sit separately with District Revenue (Bhulekh).',
  },
  {
    id: 'mixed_border',
    label: 'Peri-Urban / Cantonment / Multi-Body Boundary (Uncertain)',
    tier: 'district',
    primaryAuthority: 'Verify Jurisdiction with District Collector / SDM / Municipal Ward Office',
    grievanceAuthority: 'District Grievance Desk / Official RTI Request',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    grievanceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: '2026.12-mixed',
    dataQuality: 'conflicting',
    note: 'Overlapping municipal expansion, revenue-village, and cantonment boundaries often have conflicting register custody claims. Seek written confirmation of the current custodian before submitting an application.',
  },
]);

export const MANAGING_BODIES = Object.freeze([
  { id: 'municipal_corp', label: 'Municipal Corporation / City Body' },
  { id: 'municipal_council', label: 'Municipal Council / Nagar Panchayat' },
  { id: 'gram_panchayat', label: 'Gram Panchayat (Rural)' },
  { id: 'cantonment', label: 'Cantonment Board' },
  { id: 'waqf_or_trust', label: 'State Waqf Board / Community Trust' },
  { id: 'unsure', label: 'Unsure / Disputed / Mixed Custody' },
]);

export const RECORD_TYPES = Object.freeze([
  {
    id: 'cremation_slip',
    label: 'Cremation Entry / Acknowledgement Slip Copy',
    shortLabel: 'Cremation Slip',
    purpose: 'Confirm that cremation took place at a facility and locate the entry register number/period.',
  },
  {
    id: 'burial_register',
    label: 'Burial / Plot Register Extract',
    shortLabel: 'Burial Register',
    purpose: 'Request a permitted extract or verification from the cemetery/burial register (subject to privacy/access rules).',
  },
  {
    id: 'fee_receipt',
    label: 'Duplicate Facility / Booking Fee Receipt',
    shortLabel: 'Fee Receipt',
    purpose: 'Check or obtain a copy of an official municipal cremation/burial user-fee receipt.',
  },
  {
    id: 'correction_mismatch',
    label: 'Clerical Mismatch / Spelling Correction Enquiry',
    shortLabel: 'Correction Enquiry',
    purpose: 'Ask the custodian how to reconcile clerical spelling/date differences between facility slip and civil registration records.',
  },
  {
    id: 'death_cert_link',
    label: 'Reconciling Facility Record with Death Registration',
    shortLabel: 'Death Registration Link',
    purpose: 'Understand how a cremation/burial slip relates to statutory death registration under the RBD Act, 1969 (CRS).',
  },
  {
    id: 'land_vs_register',
    label: 'Separating Burial Register from Underlying Land Record',
    shortLabel: 'Land vs. Register',
    purpose: 'Identify which office holds site land-survey/ownership records versus day-to-day burial registers.',
  },
]);

export const REGISTER_STATUS_OPTIONS = Object.freeze([
  { id: 'recent_within_1yr', label: 'Recent record (within 1 year / current register)' },
  { id: 'older_archived', label: 'Older / archived register (1+ years ago)' },
  { id: 'unknown_date', label: 'Exact date or register volume unknown' },
  { id: 'record_missing_or_denied', label: 'Record reported missing, damaged, or access denied' },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-crs',
    dataKind: 'official_reference',
    title: 'Civil Registration System (CRS) — Office of Registrar General of India',
    authority: 'Office of the Registrar General & Census Commissioner, India (MHA)',
    tier: 'central',
    geography: 'India (National)',
    sourceUrl: 'https://crsorgi.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'RBD-Act-1969/2023-amend',
    freshnessState: 'verified',
    summary:
      'National portal for statutory birth and death registration. Cremation/burial facility slips are separate from the statutory Death Certificate issued by the Registrar.',
  },
  {
    id: 'src-indiacode',
    dataKind: 'official_reference',
    title: 'India Code — Statutory Repository (RBD Act & Central Acts)',
    authority: 'Legislative Department, Ministry of Law & Justice, GoI',
    tier: 'central',
    geography: 'India (National)',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'IndiaCode-2026',
    freshnessState: 'verified',
    summary:
      'Official repository of central statutes including the Registration of Births and Deaths Act, 1969 and amendments.',
  },
  {
    id: 'src-mohua',
    dataKind: 'official_reference',
    title: 'Ministry of Housing and Urban Affairs (MoHUA)',
    authority: 'MoHUA, Government of India',
    tier: 'central',
    geography: 'India (Urban Local Bodies)',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'MoHUA-2026.12',
    freshnessState: 'verified',
    summary:
      'Central ministry covering urban local-body governance policy; individual cremation/burial registers are maintained locally by states and ULBs.',
  },
  {
    id: 'src-india-states',
    dataKind: 'official_reference',
    title: 'National Portal of India — State, UT & District Website Directory',
    authority: 'National Informatics Centre (NIC), GoI',
    tier: 'central',
    geography: 'All States & UTs',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'NIC-Dir-2026',
    freshnessState: 'verified',
    summary:
      'Official directory to verify authentic State/UT, District, and local-body websites before submitting any personal record request.',
  },
  {
    id: 'src-services-india',
    dataKind: 'official_reference',
    title: 'National Government Services Portal',
    authority: 'National Informatics Centre (NIC), GoI',
    tier: 'central',
    geography: 'India (National)',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'NGSP-2026',
    freshnessState: 'verified',
    summary:
      'Aggregates official central and state citizen-service links including certificate and local-body portals.',
  },
  {
    id: 'src-cpgrams',
    dataKind: 'official_reference',
    title: 'CPGRAMS Public Grievance Portal',
    authority: 'DARPG, Government of India',
    tier: 'central',
    geography: 'India (Central & Mapped State Bodies)',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'CPGRAMS-2026',
    freshnessState: 'verified',
    summary:
      'Official public grievance portal for central authorities and participating state/UT agencies after attempting local-body resolution.',
  },
  {
    id: 'src-rti',
    dataKind: 'official_reference',
    title: 'RTI Online Portal',
    authority: 'Department of Personnel & Training (DoPT), GoI',
    tier: 'central',
    geography: 'Central Public Authorities (States have separate portals)',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'RTI-Act-2005',
    freshnessState: 'verified',
    summary:
      'Official RTI portal for central public authorities (e.g., Cantonment Boards under MoD). Municipal corporations and panchayats follow their respective State RTI portals/rules.',
  },
  {
    id: 'src-cantt',
    dataKind: 'official_reference',
    title: 'eChhawani / Cantonment Boards Portal',
    authority: 'Directorate General Defence Estates (DGDE), MoD',
    tier: 'local_body',
    geography: 'Cantonment Areas across India',
    sourceUrl: 'https://cantt.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'Cantt-2026.12',
    freshnessState: 'verified',
    summary:
      'Official portal for Cantonment Boards, which maintain public services and civic registers separately from adjoining municipal corporations.',
  },
  {
    id: 'src-waqf',
    dataKind: 'official_reference',
    title: 'Central Waqf Council / Waqf Records Guidance',
    authority: 'Ministry of Minority Affairs, GoI',
    tier: 'state',
    geography: 'Notified Waqf Properties across States',
    sourceUrl: 'https://waqf.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'Waqf-2026.12',
    freshnessState: 'verified',
    summary:
      'National entry point for notified Waqf properties. Individual kabristan burial registers are maintained by local mutawallis, managing committees, or State Waqf Boards.',
  },
  {
    id: 'src-mcd',
    dataKind: 'official_reference',
    title: 'Municipal Corporation of Delhi (MCD) Citizen Portal',
    authority: 'Municipal Corporation of Delhi',
    tier: 'local_body',
    geography: 'Delhi (MCD Jurisdiction)',
    sourceUrl: 'https://mcdonline.nic.in/portal',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'MCD-2026.12',
    freshnessState: 'verified',
    summary:
      'Official MCD citizen portal for municipal public health services, cremation/burial guidance, and grievance routing within MCD zones.',
  },
  {
    id: 'src-mcgm',
    dataKind: 'official_reference',
    title: 'Brihanmumbai Municipal Corporation (BMC / MCGM) Portal',
    authority: 'Municipal Corporation of Greater Mumbai',
    tier: 'local_body',
    geography: 'Mumbai, Maharashtra',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'BMC-2026.12',
    freshnessState: 'verified',
    summary:
      'Official BMC citizen portal for ward-level health/burial notices, civic service rules, and complaint escalation.',
  },
  {
    id: 'src-bbmp',
    dataKind: 'official_reference',
    title: 'Bruhat Bengaluru Mahanagara Palike (BBMP) Portal',
    authority: 'BBMP, Government of Karnataka',
    tier: 'local_body',
    geography: 'Bengaluru, Karnataka',
    sourceUrl: 'https://bbmp.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'BBMP-2026.12',
    freshnessState: 'verified',
    summary:
      'Official BBMP portal for municipal ward services, public crematoria/burial notices, and grievance contacts.',
  },
  {
    id: 'src-up-panchayat',
    dataKind: 'official_reference',
    title: 'Panchayati Raj Department, Uttar Pradesh',
    authority: 'Panchayati Raj Department, Govt. of Uttar Pradesh',
    tier: 'state',
    geography: 'Uttar Pradesh (Rural Gram Panchayats)',
    sourceUrl: 'https://panchayatiraj.up.nic.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'UP-PR-2026.12',
    freshnessState: 'verified',
    summary:
      'State department overseeing Gram Panchayats, which serve as the rural local-body tier for local burial/cremation ground registers and enquiries.',
  },
  {
    id: 'src-up-jansunwai',
    dataKind: 'official_reference',
    title: 'Jansunwai / IGRS Uttar Pradesh Grievance Portal',
    authority: 'Government of Uttar Pradesh',
    tier: 'state',
    geography: 'Uttar Pradesh',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'UP-IGRS-2026.12',
    freshnessState: 'verified',
    summary:
      'Official UP state grievance portal for escalating unresolved local-body or district records-access delays.',
  },
  {
    id: 'src-up-bhulekh',
    dataKind: 'official_reference',
    title: 'UP Bhulekh — Revenue Land Records Portal',
    authority: 'Board of Revenue, Government of Uttar Pradesh',
    tier: 'district',
    geography: 'Uttar Pradesh (Revenue Land Records)',
    sourceUrl: 'https://upbhulekh.gov.in/',
    lastVerifiedAt: '2026-12-28',
    ruleVersion: 'UP-Rev-2026.12',
    freshnessState: 'verified',
    summary:
      'Official portal for underlying land survey/khasra records — distinct from burial/cremation entry registers held by the managing body.',
  },
  // Illustrative demo entries showing how outdated, conflicting, unavailable, and incomplete data are surfaced transparently
  {
    id: 'demo-outdated-rule',
    dataKind: 'illustrative_demo',
    title: '[Demo] Archived Municipal Extract Fee Circular (Outdated Example)',
    authority: 'Illustrative Municipal Health Wing (Sample Only)',
    tier: 'local_body',
    geography: 'Illustrative Urban Ward (Not Real Data)',
    sourceUrl: 'https://mohua.gov.in/',
    lastVerifiedAt: '2025-03-10',
    ruleVersion: 'SAMPLE-2025.03',
    freshnessState: 'outdated',
    summary:
      'Example of an outdated entry (>180 days since last verification). Civic Help Setu flags stale circulars and asks you to verify current fees and extract rules directly with the local body.',
  },
  {
    id: 'demo-conflicting-custody',
    dataKind: 'illustrative_demo',
    title: '[Demo] Overlapping Peri-Urban Burial Ground Custody Notice (Conflict Example)',
    authority: 'Illustrative Municipal Council vs. Gram Panchayat (Sample Only)',
    tier: 'district',
    geography: 'Illustrative Peri-Urban Boundary (Not Real Data)',
    sourceUrl: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-12',
    ruleVersion: 'SAMPLE-CONFLICT-1',
    freshnessState: 'conflicting',
    summary:
      'Example where two sources disagree on which body holds the current register after ward annexation. Always obtain written confirmation from the District Collector / SDM or municipal office.',
  },
  {
    id: 'demo-unavailable-portal',
    dataKind: 'illustrative_demo',
    title: '[Demo] Legacy Digitised Cremation Register Lookup (Unavailable Example)',
    authority: 'Illustrative Local Body IT Cell (Sample Only)',
    tier: 'local_body',
    geography: 'Illustrative District (Not Real Data)',
    sourceUrl: 'https://services.india.gov.in/',
    lastVerifiedAt: '2026-11-01',
    ruleVersion: 'SAMPLE-OFFLINE-1',
    freshnessState: 'unavailable',
    summary:
      'Example showing transparent handling when an online register portal is offline, not yet digitised, or not connected to Civic Help Setu. Use the published in-person counter or written enquiry channel.',
  },
  {
    id: 'demo-incomplete-notice',
    dataKind: 'illustrative_demo',
    title: '[Demo] Unspecified Retention Period for Pre-2000 Register (Incomplete Example)',
    authority: 'Illustrative Local Archive Desk (Sample Only)',
    tier: 'state',
    geography: 'Illustrative State Rulebook (Not Real Data)',
    sourceUrl: 'https://www.indiacode.nic.in/',
    lastVerifiedAt: '2026-12-01',
    ruleVersion: 'SAMPLE-INCOMPLETE-1',
    freshnessState: 'incomplete',
    summary:
      'Example where a source does not publish retention years, certified-copy timelines, or appeal authority. Never assume a record is destroyed or free — confirm in writing.',
  },
]);

export const DOCUMENT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'doc-facility-id',
    label: 'Facility name, ward/locality, and managing body identified (municipal, panchayat, cantonment, waqf/trust)',
    category: 'core',
    recordTypes: ['all'],
    managingBodies: ['all'],
    privacyNote: 'Write only the public facility name and ward — do not include grave GPS coordinates.',
  },
  {
    id: 'doc-date-window',
    label: 'Approximate date, month/year, or register volume period narrowed down',
    category: 'core',
    recordTypes: ['all'],
    managingBodies: ['all'],
    privacyNote: 'Narrowing the period helps the clerk locate the register without exposing full family data.',
  },
  {
    id: 'doc-minimum-relationship',
    label: 'Relationship/standing proof requirements checked on the official notice (some registers restrict third-party access)',
    category: 'access_rule',
    recordTypes: ['cremation_slip', 'burial_register', 'correction_mismatch'],
    managingBodies: ['all'],
    privacyNote: 'Present identity/relationship documents ONLY at the official counter or verified .gov.in/.nic.in portal.',
  },
  {
    id: 'doc-original-slip-ref',
    label: 'Original cremation/burial acknowledgement slip status noted (available, lost, or never issued)',
    category: 'record_evidence',
    recordTypes: ['cremation_slip', 'fee_receipt', 'correction_mismatch', 'death_cert_link'],
    managingBodies: ['all'],
    privacyNote: 'Track possession status locally (yes/no); do NOT upload scans or type full serial IDs here.',
  },
  {
    id: 'doc-fee-receipt-status',
    label: 'Official payment mode and approximate receipt date noted (without entering card/UPI/bank numbers)',
    category: 'record_evidence',
    recordTypes: ['fee_receipt'],
    managingBodies: ['all'],
    privacyNote: 'Never enter bank account numbers, IFSC codes, UPI IDs, or transaction OTPs.',
  },
  {
    id: 'doc-mccd-check',
    label: 'Check whether a Medical Certification of Cause of Death (MCCD) or hospital discharge slip is required separately for civil death registration',
    category: 'registration',
    recordTypes: ['death_cert_link', 'correction_mismatch'],
    managingBodies: ['all'],
    privacyNote: 'Do NOT record cause of death or medical details in this guide.',
  },
  {
    id: 'doc-mismatch-table',
    label: 'List which field has a clerical mismatch (e.g., spelling, date format, facility code) without typing personal IDs',
    category: 'correction',
    recordTypes: ['correction_mismatch'],
    managingBodies: ['all'],
    privacyNote: 'Keep exact identity strings strictly in your offline notes for official submission.',
  },
  {
    id: 'doc-land-separation',
    label: 'Separate site land survey/khasra enquiry (Revenue / Tehsildar) from burial register enquiry (managing body)',
    category: 'land',
    recordTypes: ['land_vs_register'],
    managingBodies: ['all'],
    privacyNote: 'Burial register extracts do not prove private land ownership or plot title.',
  },
  {
    id: 'doc-waqf-committee',
    label: 'Check whether the local kabristan/cemetery committee or State Waqf Board holds older registers',
    category: 'authority',
    recordTypes: ['all'],
    managingBodies: ['waqf_or_trust', 'unsure'],
    privacyNote: 'Confirm custodial handover records if management changed.',
  },
  {
    id: 'doc-cantt-office',
    label: 'Confirm whether the facility falls inside notified Cantonment limits rather than the adjacent municipal corporation',
    category: 'authority',
    recordTypes: ['all'],
    managingBodies: ['cantonment', 'unsure'],
    privacyNote: 'Cantonment Boards use separate registers and central RTI jurisdiction (MoD/DGDE).',
  },
  {
    id: 'doc-archived-transfer',
    label: 'Ask whether older registers have been transferred to a central municipal record room, zonal archive, or state archive',
    category: 'archive',
    recordTypes: ['all'],
    managingBodies: ['all'],
    registerStatuses: ['older_archived', 'unknown_date', 'record_missing_or_denied'],
    privacyNote: 'Ask for the written transfer memo or record-room reference.',
  },
  {
    id: 'doc-written-acknowledgement',
    label: 'Prepared to ask for a dated written acknowledgement / diary number showing the receiving office and next step',
    category: 'followup',
    recordTypes: ['all'],
    managingBodies: ['all'],
    privacyNote: 'Store your real diary/reference number offline, not in shared screenshots.',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage-identify',
    order: 1,
    title: 'Identify Competent Custodian & Jurisdiction Tier',
    description:
      'Confirm whether the cremation ground or burial ground is managed by a Municipal Corporation, Municipal Council, Gram Panchayat, Cantonment Board, Waqf Board, or registered public trust — and confirm whether you need the facility register, the statutory Death Certificate (CRS/RBD), or underlying land records (Revenue).',
    officialStatuses: ['Jurisdiction confirmed', 'Mixed / contested boundary', 'Custody transferred to archive'],
    sourceId: 'src-india-states',
  },
  {
    id: 'stage-check-access',
    order: 2,
    title: 'Verify Access Rules, Privacy Restrictions & Fee Schedule',
    description:
      'Ask or check the official portal for who is permitted to inspect or receive a certified extract, what ID proof is required at the counter, the current published fee (if any), and whether the register is digitised or manual.',
    officialStatuses: ['Open to authorised kin', 'Restricted — written request required', 'Fee circular unverified / outdated'],
    sourceId: 'src-mohua',
  },
  {
    id: 'stage-submit',
    order: 3,
    title: 'Submit Request Through the Official Channel Only',
    description:
      'Submit the written enquiry or online application through the competent local body counter or verified .gov.in / .nic.in portal. Request a dated diary/acknowledgement number stating the receiving department.',
    officialStatuses: ['Submitted — awaiting verification', 'Acknowledgement pending', 'Incomplete — additional info requested'],
    sourceId: 'src-services-india',
  },
  {
    id: 'stage-search',
    order: 4,
    title: 'Register Search & Record Verification',
    description:
      'The custodian searches the relevant physical volume or digitised register period. Older registers may be held in zonal/central archives or may be damaged/unindexed, requiring a written non-availability or transfer note.',
    officialStatuses: ['Under search in current register', 'Referred to archive / record room', 'Record unavailable / damaged', 'Clerical mismatch flagged'],
    sourceId: 'src-crs',
  },
  {
    id: 'stage-outcome',
    order: 5,
    title: 'Receive Extract, Correction Direction, or Written Response',
    description:
      'Collect the permitted extract, duplicate slip, written non-availability note, or clerical-correction instruction from the issuing office. Remember: a cremation/burial slip does not automatically replace a statutory Death Certificate or establish land ownership.',
    officialStatuses: ['Extract / copy issued', 'Written non-availability note issued', 'Correction routed to Registrar', 'Refused with written reasons'],
    sourceId: 'src-indiacode',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    code: 'acknowledged',
    label: 'Acknowledged / Diary Number Issued',
    badge: '[RECEIVED]',
    meaning: 'The office logged receipt of your request. It does NOT mean the record has been located, verified, or approved.',
    nextAction: 'Keep the dated acknowledgement offline and ask for the official review channel if there is no published response timeline.',
  },
  {
    code: 'under_search',
    label: 'Under Manual or Archive Search',
    badge: '[SEARCHING]',
    meaning: 'Staff are checking physical volumes or older record-room bundles. Manual searches take longer when exact dates are unknown.',
    nextAction: 'Ask which office/record room holds the volume and confirm your approximate month/year window.',
  },
  {
    code: 'incomplete',
    label: 'Incomplete Information / Additional Proof Requested',
    badge: '[INFO NEEDED]',
    meaning: 'The custodian says details (e.g., date window, locality, or proof of standing) are insufficient to release a protected register extract.',
    nextAction: 'Request the exact deficiency list in writing and provide minimum required documents only via the official channel.',
  },
  {
    code: 'not_found',
    label: 'Record Not Located / Non-Availability Note',
    badge: '[NOT FOUND]',
    meaning: 'A search did not locate an entry in the checked register. This may reflect an alternate facility, wrong year, clerical misspelling, or unrecorded legacy entry.',
    nextAction: 'Ask for a signed written non-availability response stating which volumes/years were searched, and confirm if another custodian holds records.',
  },
  {
    code: 'conflicting',
    label: 'Conflicting Custody / Jurisdiction Dispute',
    badge: '[CONFLICT]',
    meaning: 'Two offices or notices point to different custodians (common after municipal boundary expansion or trust handovers).',
    nextAction: 'Ask the District Collector/SDM or Municipal Commissioner office for a written jurisdiction clarification.',
  },
  {
    code: 'refused',
    label: 'Access Refused / Restricted Record',
    badge: '[RESTRICTED]',
    meaning: 'The authority declined release citing privacy rules, lack of standing, missing retention records, or statutory exemption.',
    nextAction: 'Request the refusal in writing with the cited rule/section, then check the official appellate, grievance, or RTI route.',
  },
]);

export const ESCALATION_TIERS = Object.freeze([
  {
    level: 1,
    tier: 'local_body',
    title: 'Facility Supervisor / Ward Health or Burial Officer',
    whenToUse: 'No acknowledgement slip issued, minor search delay, or confusion about which volume/register covers your date.',
    whatToAsk: 'Written acknowledgement/diary number, register custodian name/designation, and whether older volumes were moved to an archive.',
    sourceId: 'src-mohua',
  },
  {
    level: 2,
    tier: 'local_body',
    title: 'Municipal Commissioner / Executive Officer / Cantonment CEO / Board Secretary',
    whenToUse: 'Unresolved local refusal, conflicting statements between counter and ward office, or missing record-transfer confirmation.',
    whatToAsk: 'Written confirmation of custody, search status across archived volumes, or written reasons for refusal.',
    sourceId: 'src-india-states',
  },
  {
    level: 3,
    tier: 'district',
    title: 'District Collector / SDM / District Registrar (Births & Deaths)',
    whenToUse: 'Boundary/jurisdiction disputes (urban vs. rural/cantonment), delayed death registration reconciliation, or unresponsive local body.',
    whatToAsk: 'Jurisdiction clarification in writing and guidance on official delayed-registration / non-availability procedures.',
    sourceId: 'src-crs',
  },
  {
    level: 4,
    tier: 'state',
    title: 'State Public Grievance Portal (e.g., Jansunwai) / CPGRAMS (for Central Bodies)',
    whenToUse: 'After local and supervisory follow-up produces no documented response. Attach only minimum reference details through the official portal.',
    whatToAsk: 'Formal grievance tracking number and directed departmental action.',
    sourceId: 'src-cpgrams',
  },
  {
    level: 5,
    tier: 'central',
    title: 'Official RTI Application (Central Portal for Central/Cantonment; State Portal for ULBs/Panchayats)',
    whenToUse: 'When you need official confirmation of record-retention rules, register custody, transfer orders, or published inspection/fee policies (subject to privacy exemptions).',
    whatToAsk: 'Specific public-record metadata (retention period, custody authority, published rules) rather than sensitive third-party personal data.',
    sourceId: 'src-rti',
  },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_url', label: 'Broken or outdated official portal link' },
  { id: 'authority_change', label: 'Wrong managing authority / municipal boundary change' },
  { id: 'rule_version', label: 'Outdated rule version or fee/access circular' },
  { id: 'conflicting_guidance', label: 'Conflicting information between two official sources' },
  { id: 'accessibility_issue', label: 'Accessibility, language, or plain-language concern' },
  { id: 'privacy_concern', label: 'Potential sensitive-data or privacy concern' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Cremation / Burial Entry Register',
    definition:
      'The operational log maintained at a cremation ground or burial ground recording entries, dates, and facility acknowledgements. It is distinct from a statutory Death Certificate and from land-title records.',
  },
  {
    term: 'Statutory Death Certificate (CRS / RBD Act)',
    definition:
      'The official civil-registration certificate issued by the Registrar of Births and Deaths under the Registration of Births and Deaths Act, 1969 (as amended in 2023). A cremation slip alone does not automatically substitute for it.',
  },
  {
    term: 'MCCD (Medical Certification of Cause of Death)',
    definition:
      'A medical certificate issued by an attending physician/hospital when applicable. This guide does NOT ask for or store cause-of-death information.',
  },
  {
    term: 'Non-Availability Note / Certificate',
    definition:
      'A written response from an authority stating that a specific entry could not be located after searching the identified register period. Exact wording and next steps vary by state rules.',
  },
  {
    term: 'Urban Local Body (ULB)',
    definition:
      'A municipal corporation, municipal council, or nagar panchayat administering civic services (including public crematoria/burial grounds) within notified urban limits.',
  },
  {
    term: 'Cantonment Board',
    definition:
      'A statutory local civic body operating under the Ministry of Defence (DGDE) inside notified military/cantonment areas, separate from adjoining municipal corporations.',
  },
  {
    term: 'Rule Version & Last-Verified Date',
    definition:
      'Metadata showing which version of a state/local framework a card reflects and the last date Civic Help Setu reviewed its official source URL. Items older than 180 days are flagged [OUTDATED].',
  },
  {
    term: 'Register Custody vs. Land Title',
    definition:
      'Who manages day-to-day burial/cremation entries (Health/Burial Wing, Board, Trust, Panchayat) is separate from who holds underlying land-survey/ownership records (District Revenue / Estate Office).',
  },
]);
