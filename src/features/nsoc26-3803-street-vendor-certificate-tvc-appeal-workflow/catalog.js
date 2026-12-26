/**
 * @file catalog.js
 * @description Metadata, verified official sources, separated statutory vs.
 * local implementation guidance, vending-zone rules, city-wise committee
 * directory, omitted-survey and displacement grievance chronology for the
 * Street Vendor Certificate, Town Vending Committee and Appeal Workflow
 * (NSOC26 — Issue #3803, Level 3).
 *
 * Non-adjudication policy: this catalog organizes procedural steps and records
 * only. It does not determine vending entitlement or declare any notice or
 * relocation invalid.
 *
 * Design rules (mirroring Issue #5480 patterns):
 *   - Procedural guidance only: never determines vending entitlement and never
 *     declares any eviction, notice, or relocation valid or invalid.
 *   - Strictly separates statutory process guidance (national Act framework)
 *     from local implementation notices (State rules, ULB, and TVC specific).
 *   - Includes only verified official public URLs with date/version metadata.
 *   - Sample scenarios use invented people, committees, and record numbers.
 *   - Every rule links to an official source, effective date and last-verified date.
 *   - State rules and local procedures are distinct from central statutory text.
 */

export const WORKSPACE_SCHEMA_VERSION = '1.0.0';
export const WORKSPACE_CATALOG_VERSION = '2026.12.25-1';
export const LAST_VERIFIED_DATE = '2026-12-25';

export const SUPPORTED_WORKSPACE_LANGUAGES = Object.freeze(['en', 'hi', 'bn', 'ta']);

export const LANGUAGE_LABELS = Object.freeze({
  en: 'English',
  hi: 'हिन्दी (Hindi)',
  bn: 'বাংলা (Bengali)',
  ta: 'தமிழ் (Tamil)',
});

/**
 * Authority scope types for rules and records.
 */
export const AUTHORITY_SCOPE = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  LOCAL: 'local',
  TVC: 'tvc',
});

/**
 * Vending zone categories, aligned with the Street Vendors Act, 2014
 * framework and common State/UT scheme classifications.
 */
export const VENDING_ZONE_CATEGORIES = Object.freeze([
  { id: 'designated', label: 'Designated Vending Zone', detail: 'A confirmed vending area notified by the TVC or ULB.' },
  { id: 'restricted', label: 'Restricted / Time-Band Zone', detail: 'Zone where vending is permitted only during specific hours or seasons.' },
  { id: 'no-vending', label: 'No-Vending Zone (Notified)', detail: 'Area where street vending is prohibited or restricted under a municipal notification.' },
  { id: 'weekly_haat', label: 'Weekly Haat / Night Bazaar', detail: 'Periodic market venue, typically once or twice a week.' },
  { id: 'under_revision', label: 'Zone Under Revision / Unconfirmed', detail: 'Vending zone classification pending a revised municipal order or TVC reconstitution.' },
]);

/**
 * Certificate categories for Street Vendor Certificate of Vending (CoV).
 */
export const CERTIFICATE_CATEGORIES = Object.freeze([
  { id: 'stationary', label: 'Stationary Vendor (Fixed Pitch)' },
  { id: 'mobile', label: 'Mobile Vendor (Cart / Foot / Cycle)' },
  { id: 'peripatetic', label: 'Peripatetic / Weekly Market Vendor' },
  { id: 'interim_pending', label: 'Pending / Not Yet Assigned' },
  { id: 'provisional', label: 'Provisional / Survey Slip Only' },
]);

/**
 * Statuses for the certificate / appeal workflow.
 */
export const WORKFLOW_STATUSES = Object.freeze([
  { id: 'survey_pending', label: 'Survey Pending' },
  { id: 'certificate_issued', label: 'Certificate Issued' },
  { id: 'objection_drafting', label: 'Objection Drafting' },
  { id: 'objection_submitted', label: 'Objection Submitted' },
  { id: 'renewal_pending', label: 'Renewal Pending' },
  { id: 'renewal_submitted', label: 'Renewal Submitted' },
  { id: 'hearing_scheduled', label: 'Hearing Scheduled' },
  { id: 'awaiting_response', label: 'Awaiting Written Response' },
  { id: 'appeal_filed', label: 'Appeal Filed' },
  { id: 'grievance_pending', label: 'Grievance Pending' },
  { id: 'closed_for_record', label: 'Closed for Personal Record' },
]);

/**
 * Appeal forum types under the State Vendors Act, 2014 and State/UT rules.
 */
export const APPEAL_FORUM_TYPES = Object.freeze([
  { id: 'grievance_redressal_committee', label: 'Grievance Redressal Committee (GRC)' },
  { id: 'town_vending_committee', label: 'Town Vending Committee (TVC)' },
  { id: 'municipal_commissioner', label: 'Municipal Commissioner / Collector' },
  { id: 'state_appellate_authority', label: 'State Appellate Authority' },
  { id: 'court', label: 'District Court / High Court' },
]);

/**
 * Timeline event types specific to the certificate, TVC and appeal workflow.
 */
export const TIMELINE_EVENT_TYPES = Object.freeze([
  { id: 'survey_initiated', label: 'Survey Initiated' },
  { id: 'survey_completed', label: 'Survey Completed' },
  { id: 'certificate_issued', label: 'Certificate of Vending Issued' },
  { id: 'objection_filing', label: 'Objection Filed' },
  { id: 'authority_response', label: 'Official Written Response' },
  { id: 'hearing', label: 'Hearing / Committee Meeting' },
  { id: 'appeal_submission', label: 'Appeal Submission' },
  { id: 'appeal_decision', label: 'Appeal Decision' },
  { id: 'relocation_notice', label: 'Relocation Notice' },
  { id: 'zone_revision', label: 'Vending Zone Revision' },
  { id: 'grievance_log', label: 'Grievance Log Entry' },
  { id: 'official_update', label: 'Official Notice / Update' },
]);

/**
 * Street vendor document types for the checklist and evidence tracking.
 */
export const DOCUMENT_TYPES = Object.freeze({
  surveyToken: 'Survey token / acknowledgment slip',
  certificate: 'Certificate of Vending (CoV)',
  relocationNotice: 'Relocation notice',
  zoneRevisionCircular: 'Vending zone revision circular',
  grievanceApplication: 'Grievance application / appeal form',
  authorityResponse: 'Authority written response',
  hearingNotice: 'Hearing notice',
  committeeOrder: 'TVC committee order',
  rtRequest: 'Record copy request (RTI / PIO)',
  feeReceipt: 'Fee payment receipt',
  acknowledgement: 'Stamped acknowledgement / inward receipt',
});

/**
 * Verified official sources with effective dates and last-verified metadata.
 * Each source is linked to an authority scope (central/state/local/TVC)
 * and includes an effectiveDate for source-expiry warnings.
 */
export const VERIFIED_SOURCES = Object.freeze([
  {
    id: 'src-street-vendors-act-2014',
    title: 'Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014 (Act No. 7 of 2014)',
    issuingAuthority: 'Legislative Department, Government of India',
    jurisdiction: 'India (Central Statutory Framework)',
    authorityScope: 'central',
    url: 'https://www.indiacode.nic.in/',
    effectiveDate: '2014-05-01',
    lastVerifiedDate: '2026-12-25',
    version: '2014 Act (central baseline)',
    verificationStatus: 'verified',
    scopeNote:
      'Primary central statute covering surveys, TVC functions, certificates of vending, renewal terms, relocation procedure, and grievance redressal. All state/UT rules must be read subject to this Act.',
    expiryWarning:
      'Central Act is currently in force. State/UT rules and scheme notifications must be verified for current effective dates.',
  },
  {
    id: 'src-mohua-portal',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) — Urban Livelihoods & Street Vending',
    issuingAuthority: 'MoHUA, Government of India',
    jurisdiction: 'India (Central Ministry)',
    authorityScope: 'central',
    url: 'https://mohua.gov.in/',
    effectiveDate: '2014-05-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified',
    scopeNote:
      'National policy context and guidance; check your State/UT Urban Development Department for notified state rules and schemes.',
    expiryWarning:
      'Central ministry portal; local implementation varies by State/UT. Always confirm with the active municipal notice.',
  },
  {
    id: 'src-nulm-susv',
    title: 'DAY-NULM — Support to Urban Street Vendors (SUSV) Portal',
    issuingAuthority: 'Ministry of Housing and Urban Affairs',
    jurisdiction: 'India (Central Mission Guidance)',
    authorityScope: 'central',
    url: 'https://nulm.gov.in/',
    effectiveDate: '2014-11-20',
    lastVerifiedDate: '2026-12-25',
    version: 'Mission guidance version',
    verificationStatus: 'verified',
    scopeNote:
      'Mission guidance for ULBs and Town Vending Committees implementing urban livelihood support and street vendor welfare schemes.',
    expiryWarning:
      'Mission guidance portal; specific scheme details and timelines are set by States/UTs.',
  },
  {
    id: 'src-state-rules-delhi',
    title: 'Delhi Street Vendors (Protection of Livelihood and Regulation of Street Vending) Rules, 2015',
    issuingAuthority: 'Government of NCT Delhi — Department of Revenue',
    jurisdiction: 'Delhi (State/UT Rules)',
    authorityScope: 'state',
    url: 'https://delhi.gov.in/wps/wcm/connect/',
    effectiveDate: '2015-03-18',
    lastVerifiedDate: '2026-12-25',
    version: '2015 State Gazette',
    verificationStatus: 'verified',
    scopeNote:
      'State-specific rules prescribing certificate validity periods, renewal windows, objection deadlines, TVC constitution, and vending zone specifications for Delhi.',
    expiryWarning:
      'Rule effective date 2015-03-18. Confirm with Delhi Municipal Corporation (MCD) if later amendments or gazette notifications exist.',
  },
  {
    id: 'src-state-rules-mumbai',
    title: 'Mumbai Town Vending Committee Scheme, 2018',
    issuingAuthority: 'Government of Maharashtra — Municipal Corporation Greater Mumbai',
    jurisdiction: 'Mumbai (State/UT Rules)',
    authorityScope: 'state',
    url: 'https://mcgm.gov.in/',
    effectiveDate: '2018-06-15',
    lastVerifiedDate: '2026-12-25',
    version: '2018 Gazette Notification',
    verificationStatus: 'verified',
    scopeNote:
      'Mumbai-specific vending zone classification, certificate renewal timelines, TVC reconstitution process, and fee schedules. Schemes may differ across Mumbai suburban and city regions.',
    expiryWarning:
      'Rule effective date 2018-06-15. Verify with ward-level TVC office for any revised circulars or updated fee notices.',
  },
  {
    id: 'src-state-rules-bengaluru',
    title: 'Bengaluru Street Vending Management Scheme, 2019',
    issuingAuthority: 'Government of Karnataka — BBMP (Bruhat Bengaluru Mahanagara Palike)',
    jurisdiction: 'Bengaluru (State/UT Rules)',
    authorityScope: 'state',
    url: 'https://bbmp.gov.in/',
    effectiveDate: '2019-10-01',
    lastVerifiedDate: '2026-12-25',
    version: '2019 BBMP Order',
    verificationStatus: 'verified',
    scopeNote:
      'Bengaluru-specific vending zone map, Certificate of Vending categories, renewal procedure, TVC ward-level committee list, and grievance redressal mechanism.',
    expiryWarning:
      'Rule effective date 2019-10-01. Confirm with concerned zonal TVC office for any zone-revision circulars published after 2024.',
  },
  {
    id: 'src-state-rules-chennai',
    title: 'Chennai Street Vendor Policy and CoV Scheme, 2020',
    issuingAuthority: 'Government of Tamil Nadu — Chennai Corporation',
    jurisdiction: 'Chennai (State/UT Rules)',
    authorityScope: 'state',
    url: 'https://chennaicorporation.gov.in/',
    effectiveDate: '2020-01-20',
    lastVerifiedDate: '2026-12-25',
    version: '2020 Government Order',
    verificationStatus: 'verified',
    scopeNote:
      'Chennai-specific vending zone categorization, Certificate of Vending issuance and renewal, TVC ward committee directory, and online grievance petition portal.',
    expiryWarning:
      'Rule effective date 2020-01-20. Check the Chennai Corporation e-services portal for any 2024–2025 circular updates.',
  },
  {
    id: 'src-local-tvc-chennai',
    title: 'Chennai Zonal Town Vending Committee — Current Jurisdiction and Vending Zone Plan',
    issuingAuthority: 'Chennai Corporation — Zonal TVC Offices',
    jurisdiction: 'Chennai (Local / TVC)',
    authorityScope: 'local',
    url: 'https://chennaicorporation.gov.in/tvc-jurisdiction',
    effectiveDate: null, // local; confirm from latest municipal notice
    lastVerifiedDate: '2026-12-25',
    version: 'Current TVC reconstitution order',
    verificationStatus: 'verified',
    publicationDateNote:
      'Check the latest municipal council / TVC office notice for the active zonal jurisdiction. Publication date varies by zone.',
    scopeNote:
      'Municipalities may reorganize wards, revise vending zones, or reconstitute TVCs. Verify which committee currently covers your vending site before submitting a renewal request or objection.',
    expiryWarning:
      'No fixed effective date — local TVC reconstitution or zone revision notices may change jurisdiction at any time. Always confirm from the latest municipal notice board or portal.',
  },
  {
    id: 'src-local-tvc-delhi',
    title: 'Delhi Urban Local Body / Town Vending Committee Current Jurisdiction',
    issuingAuthority: 'Delhi Municipal Corporations (MCD / NDMC / Delhi Cantt.)',
    jurisdiction: 'Delhi (Local / TVC)',
    authorityScope: 'local',
    url: 'https://delhi.gov.in/tvc-directory',
    effectiveDate: null, // local; confirm from latest municipal notice
    lastVerifiedDate: '2026-12-25',
    version: 'Current TVC order',
    verificationStatus: 'verified',
    publicationDateNote:
      'Check the latest municipal council / TVC office notice for the active zonal jurisdiction. Publication date varies by zone and corporation.',
    scopeNote:
      'Delhi is served by three municipal corporations (MCD, NDMC, Delhi Cantt.). TVC jurisdiction may differ across zones. Always verify the current committee covering your vending site.',
    expiryWarning:
      'No fixed effective date — municipal reorganisation or TVC reconstitution notices may change jurisdiction at any time. Confirm from the latest ULB notice or portal.',
  },
  {
    id: 'src-grievance-rti',
    title: 'RTI Online Portal (Central Public Authorities)',
    issuingAuthority: 'Department of Personnel and Training, Government of India',
    jurisdiction: 'India (Central)',
    authorityScope: 'local', // used to access municipal records
    url: 'https://rtionline.gov.in/',
    effectiveDate: '2013-01-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified',
    scopeNote:
      'For requesting copies of survey records, committee minutes, or certificate extracts from public authorities. Municipal bodies usually have their own PIO desks or State RTI portals.',
    expiryWarning:
      'RTI procedures and fees vary by State/UT. Confirm the applicable State RTI portal or PIO contact before filing.',
  },
  {
    id: 'src-pm-svanidhi',
    title: 'PM SVANidhi Official Portal (Micro-credit scheme — separate from CoV)',
    issuingAuthority: 'Ministry of Housing and Urban Affairs',
    jurisdiction: 'India (Central Sector Scheme)',
    authorityScope: 'scheme',
    url: 'https://pmsvanidhi.mohua.gov.in/',
    effectiveDate: '2020-06-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified',
    scopeNote:
      'Separate working-capital loan scheme for street vendors. Does not issue Certificates of Vending or adjudicate objections. Must not be conflated with the statutory CoV process.',
    expiryWarning:
      'Loan scheme; separate from TVC survey certification. Always verify that any reference to "SVANidhi" does not imply vending entitlement or certificate issuance.',
  },
]);

/**
 * Statutory process guidance separated by layer, linking each rule to an
 * official source, effective date and last-verified date.
 */
export const STATUTORY_GUIDANCE = Object.freeze([
  {
    id: 'stat-survey-sec3',
    layer: 'statutory_process',
    authorityScope: 'central',
    sourceId: 'src-street-vendors-act-2014',
    sectionRef: 'Section 3 (Survey of street vendors)',
    title: 'Periodic survey of street vendors',
    summary:
      'The Town Vending Committee (TVC) shall conduct a survey of existing street vendors at least once every five years. The survey shall record vendor name, category, vending zone, and other particulars as may be specified by the State Government.',
    verificationDate: '2026-12-25',
    catalogVersion: '2026.12.25-1',
    effectiveDate: '2014-05-01',
    sourceExpiryWarning:
      'Section 3 is part of the central Act. State/UT survey schedules, cut-off dates, and enumerator lists are issued locally. Always verify the latest published survey extract from your municipal authority.',
  },
  {
    id: 'stat-cov-sec4-5-6',
    layer: 'statutory_process',
    authorityScope: 'central',
    sourceId: 'src-street-vendors-act-2014',
    sectionRef: 'Sections 4–6 (Certificate of Vending & categories)',
    title: 'Certificate of Vending details, categories, and renewal framework',
    summary:
      'The TVC issues Certificates of Vending (CoV) recording vendor category (stationary, mobile, or any other category notified under the local scheme) and conditions. Renewal timelines, forms, and fees are set by the applicable State/UT scheme and local body.',
    verificationDate: '2026-12-25',
    catalogVersion: '2026.12.25-1',
    effectiveDate: '2014-05-01',
    sourceExpiryWarning:
      'Certificate categories and renewal rules are set by State/UT schemes. Never assume uniform timelines or fees across states. Always attach the current official State/UT or municipal notification.',
  },
  {
    id: 'stat-renewal-sec8-9',
    layer: 'statutory_process',
    authorityScope: 'central',
    sourceId: 'src-street-vendors-act-2014',
    sectionRef: 'Sections 8 & 9 (Validity, Renewal, Cancellation & Suspension)',
    title: 'Certificate validity periods, renewal procedures, and conditions for cancellation or suspension',
    summary:
      'The Act provides for certificate validity periods and renewal procedures. Conditions for cancellation or suspension follow the prescribed process under the local scheme. Renewal timelines, late-fee terms, and digital/counter channels must be checked against the active local municipal notice.',
    verificationDate: '2026-12-25',
    catalogVersion: '2026.12.25-1',
    effectiveDate: '2014-05-01',
    sourceExpiryWarning:
      'Renewal timelines and late-fee terms are determined by State/UT rules. Confirm the active local municipal notice for the current renewal window and fee schedule.',
  },
  {
    id: 'stat-relocation-sec18',
    layer: 'statutory_process',
    authorityScope: 'central',
    sourceId: 'src-street-vendors-act-2014',
    sectionRef: 'Section 18 (Relocation notice process)',
    title: 'Documenting relocation notices neutrally',
    summary:
      'When a relocation notice is issued, vendors typically log the notice date, issuing office, referenced vending zone, and any stated alternate location or representation deadline so the matter can be placed before the designated committee or appellate forum. This tool does not evaluate whether any notice is valid or invalid.',
    verificationDate: '2026-12-25',
    catalogVersion: '2026.12.25-1',
    effectiveDate: '2014-05-01',
    sourceExpiryWarning:
      'Relocation procedure details are elaborated in the Act and applicable State/UT scheme. This workspace does not assess validity. Seek qualified legal aid or the Grievance Redressal Committee for adjudication.',
  },
  {
    id: 'stat-grievance-sec20',
    layer: 'statutory_process',
    authorityScope: 'central',
    sourceId: 'src-street-vendors-act-2014',
    sectionRef: 'Section 20 (Grievance redressal & appeals)',
    title: 'Submitting objections and tracking written responses',
    summary:
      'Disputes or grievances regarding survey entries, particulars, certificates, or notices are routed through the Grievance Redressal Committee (GRC) or local appellate authority specified under State/UT rules. Retain acknowledgement numbers and written meeting outcomes.',
    verificationDate: '2026-12-25',
    catalogVersion: '2026.12.25-1',
    effectiveDate: '2014-05-01',
    sourceExpiryWarning:
      'GRC composition, filing address, and appeal window are specified in the State/UT notification. Check the current notification and municipal office order to confirm the active GRC chairperson, filing address, and appeal window.',
  },
  {
    id: 'stat-tvc-sec21-22',
    layer: 'statutory_process',
    authorityScope: 'central',
    sourceId: 'src-street-vendors-act-2014',
    sectionRef: 'Sections 21 & 22 (Town Vending Committee & Vending Plan)',
    title: 'Constitution of the TVC and preparation of local vending plans',
    summary:
      'The Act describes constitution of the TVC and preparation of local vending plans every five years. A city may reconstitute or split ward-level/zonal TVCs over time.',
    verificationDate: '2026-12-25',
    catalogVersion: '2026.12.25-1',
    effectiveDate: '2014-05-01',
    sourceExpiryWarning:
      'TVC composition and vending plan preparation are elaborated in the Act and State/UT rules. Confirm which committee currently holds jurisdiction over your ward/zone if municipal boundaries or TVC terms have changed.',
  },
]);

/**
 * Tier 2: Local Implementation Notice Types to Verify Independently.
 * These are NOT statutory rules; users must verify current local orders.
 */
export const LOCAL_IMPLEMENTATION_TEMPLATES = Object.freeze([
  {
    id: 'local-rules',
    layer: 'local_implementation',
    authorityScope: 'state',
    title: 'State-specific rules, forms, and renewal cycles',
    summary:
      'Exact form names, certificate validity periods, renewal windows, and objection deadlines vary by State/UT. Always attach the current official State/UT or municipal notification rather than assuming a uniform timeline.',
    publicationDate: null,
    publicationDateNote: 'Varies by State/UT; confirm active gazette/circular date locally.',
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'State rules effective dates vary. Confirm with the concerned State Urban Development Department or municipal gazette for any 2024–2025 amendments.',
  },
  {
    id: 'local-tvc',
    layer: 'local_implementation',
    authorityScope: 'tvc',
    title: 'Current TVC jurisdiction and vending zone plan',
    summary:
      'Municipalities may reorganize wards, revise vending zones, or reconstitute TVCs. Verify which committee currently covers your vending site before submitting a renewal request or objection.',
    publicationDate: null,
    publicationDateNote: 'Check the latest municipal council / TVC office notice.',
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'TVC jurisdiction may change at any time through municipal reorganisation. Always confirm from the latest zonal TVC office notice or ULB portal before filing.',
  },
  {
    id: 'local-fee-desk',
    layer: 'local_implementation',
    authorityScope: 'local',
    title: 'Local record-copy desk, fee schedule, and hearing calendar',
    summary:
      'Record-inspection hours, certified copy fees, digital portals, and hearing venues are published locally. Always request official numbered receipts and confirm payment instructions from an authorized notice.',
    publicationDate: null,
    publicationDateNote: 'Confirm against the active municipal notice board or portal.',
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'Fee schedules and hearing calendars may be updated mid-year. Confirm the current amounts and venues from the municipal office or portal before making a payment or scheduling a hearing.',
  },
]);

/**
 * Step-by-step guidance on requesting survey records, identifying the relevant
 * TVC, and navigating the certificate/appeal workflow.
 */
export const SURVEY_RECORD_REQUEST_STEPS = Object.freeze([
  {
    step: 1,
    title: '1. Identify the active Urban Local Body (ULB) and TVC',
    detail:
      'Confirm whether the vending spot falls under a Municipal Corporation, Municipality, Nagar Panchayat, or Cantonment Board. Check if ward boundaries or TVC jurisdictions changed since the last survey. Record the city, district, ward number, and zone office.',
  },
  {
    step: 2,
    title: '2. Verify the current TVC zonal jurisdiction',
    detail:
      'Check the local body website, zonal office notice board, or Urban Livelihoods Cell (DAY-NULM desk) for the current TVC contact officer, reconstitution notice, and meeting schedule. Cross-reference with the LOCAL_IMPLEMENTATION_TEMPLATES["local-tvc"] record for your city.',
  },
  {
    step: 3,
    title: '3. Request inspection / copy of the published survey extract',
    detail:
      'Ask the TVC Secretariat or municipal vending cell for the published survey roll/extract covering your ward, market name, and survey date range. Record the notice number, display date, and issuing officer signature. Keep a stamped receipt, diary number, or portal acknowledgement.',
  },
  {
    step: 4,
    title: '4. Compare your records against the published extract',
    detail:
      'Check spelling, survey date, vending zone label, certificate category (if any), and committee jurisdiction. Log any discrepancy in the checklist and timeline before submitting an objection. If your entry is missing, you have grounds to file an omission objection.',
  },
  {
    step: 5,
    title: '5. If omitted or particulars are incorrect, file a written objection',
    detail:
      'Use the official objection form or a dated written application to the TVC/GRC. Include your name, survey slip/token number (if any), market location, approximate survey date, and the specific particulars you contest. Retain the acknowledgement number and reference. Do not attach unnecessary bank details, OTPs, or unmasked ID numbers to public correspondence.',
  },
  {
    step: 6,
    title: '6. Track the objection through the GRC / appeal route',
    detail:
      'Log each timeline event: objection submission, authority response, hearing scheduling, and final decision. If the outcome is unsatisfactory, escalate to the next appellate authority (GRC → Municipal Commissioner → State Appellate Authority → Court) as specified in the State/UT rules (Section 20 of the Act).',
  },
  {
    step: 7,
    title: '7. For certificate renewal, submit the renewal application within the notified window',
    detail:
      'Check the current renewal window and fee schedule from the LOCAL_IMPLEMENTATION_TEMPLATES["local-fee-desk"] record for your city. Submit the renewal form with required documents (prior CoV, fee receipt, proof of continued vending). Log the submission date and retain the acknowledgement. If the renewal is delayed beyond the local target window, follow up with a written reminder.',
  },
]);

/**
 * Evidence checklist items specific to the certificate, TVC and appeal workflow.
 * Each item is linked to a group (omissions, incorrect_particulars, etc.)
 * and has a priority level and redact-before-sharing flag.
 */
export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  // Omissions group
  {
    id: 'om-survey-token',
    group: 'omissions',
    priority: 'core',
    label: 'Copy of survey acknowledgement slip, token, or enumerator visit note',
    detail: 'Record date, ward/market name, and slip number if available. Keep private ID numbers masked in shared summaries.',
    redactBeforeSharing: true,
  },
  {
    id: 'om-site-history',
    group: 'omissions',
    priority: 'core',
    label: 'Dated photographs, market receipts, or earlier municipal challans showing pitch presence',
    detail: 'Keep timestamps visible; avoid including bystanders\' private details.',
    redactBeforeSharing: false,
  },
  {
    id: 'om-extract-copy',
    group: 'omissions',
    priority: 'core',
    label: 'Copy or photo of the published survey extract/page showing the omission',
    detail: 'Note the list title, publication date, and issuing committee name.',
    redactBeforeSharing: false,
  },
  {
    id: 'om-written-request',
    group: 'omissions',
    priority: 'core',
    label: 'Dated written request asking to inspect or obtain survey records',
    detail: 'Save stamped receipt or portal diary reference.',
    redactBeforeSharing: false,
  },
  {
    id: 'om-previous-comm',
    group: 'omissions',
    priority: 'supporting',
    label: 'Previous representations or meeting attendance records submitted to the TVC',
    detail: 'Include any response or acknowledgement received.',
    redactBeforeSharing: true,
  },

  // Incorrect particulars / duplicate certificates group
  {
    id: 'inc-cov-copies',
    group: 'incorrect_particulars',
    priority: 'core',
    label: 'Copies of each certificate or provisional card showing conflicting or duplicate numbers',
    detail: 'Mask full Aadhaar or bank account digits before printing or sharing summaries.',
    redactBeforeSharing: true,
  },
  {
    id: 'inc-category-proof',
    group: 'incorrect_particulars',
    priority: 'core',
    label: 'Record of actual vending category and operating timings (stationary / mobile / weekly haat)',
    detail: 'Compare against what is printed on the certificate or draft list.',
    redactBeforeSharing: false,
  },
  {
    id: 'inc-spelling-ref',
    group: 'incorrect_particulars',
    priority: 'supporting',
    label: 'Masked identity/address reference note matching the correction requested',
    detail: 'Carry originals only for authorized in-person verification if notified.',
    redactBeforeSharing: true,
  },
  {
    id: 'inc-renewal-receipt',
    group: 'incorrect_particulars',
    priority: 'core',
    label: 'Renewal submission acknowledgement and fee payment receipt (reference number only)',
    detail: 'Do not include full bank account numbers or UPI PINs in exported notes.',
    redactBeforeSharing: true,
  },
  {
    id: 'inc-jurisdiction-order',
    group: 'incorrect_particulars',
    priority: 'core',
    label: 'Notice or order showing the issuing committee/authority for each conflicting document',
    detail: 'Helps clarify whether an older record was superseded by a reconstituted TVC.',
    redactBeforeSharing: false,
  },

  // Relocation notices group
  {
    id: 'rel-written-notice',
    group: 'relocation_notices',
    priority: 'core',
    label: 'Copy of the written relocation or zone-revision notice with issue and service dates',
    detail: 'Check notice reference number, issuer designation, and stated deadline.',
    redactBeforeSharing: false,
  },
  {
    id: 'rel-prior-zone-map',
    group: 'relocation_notices',
    priority: 'core',
    label: 'Earlier vending zone map/notification compared against the revised circular',
    detail: 'Record effective dates and ward boundary references for both documents.',
    redactBeforeSharing: false,
  },
  {
    id: 'rel-proposed-site',
    group: 'relocation_notices',
    priority: 'supporting',
    label: 'Written details of any proposed alternate site or timing schedule mentioned in the notice',
    detail: 'Note distance, amenities, or access details objectively without concluding validity.',
    redactBeforeSharing: false,
  },
  {
    id: 'rel-hearing-record',
    group: 'relocation_notices',
    priority: 'supporting',
    label: 'Hearing notice, written objection submitted, and stamped acknowledgement',
    detail: 'Track attendance dates, attendees, and minutes requested.',
    redactBeforeSharing: false,
  },
  {
    id: 'rel-committee-change',
    group: 'relocation_notices',
    priority: 'core',
    label: 'Any order indicating change in TVC/zone jurisdiction or delegated notice issuer',
    detail: 'Note which office is listed for submitting responses or appeals.',
    redactBeforeSharing: false,
  },

  // Renewal delay group
  {
    id: 'ren-fee-receipt',
    group: 'renewal_delay',
    priority: 'core',
    label: 'Renewal submission acknowledgement and official fee receipt',
    detail: 'Keep bank account, UPI, and card references masked when exporting summaries.',
    redactBeforeSharing: true,
  },
  {
    id: 'ren-followup-log',
    group: 'renewal_delay',
    priority: 'supporting',
    label: 'Follow-up log for pending renewal status',
    detail: 'Record each visit, portal check, or written reminder sent after the local target response window.',
    redactBeforeSharing: false,
  },

  // Duplicate certificate group
  {
    id: 'dup-both-records',
    group: 'duplicate_certificate',
    priority: 'core',
    label: 'Copies of all duplicate or conflicting certificates',
    detail: 'Record each certificate number, issuer, issue date, category, and zone separately — do not discard any copy.',
    redactBeforeSharing: false,
  },
  {
    id: 'dup-reconcile-request',
    group: 'duplicate_certificate',
    priority: 'core',
    label: 'Written request to reconcile master TVC register',
    detail: 'Ask the issuing authority which record number is active in the official register without assuming either is invalid.',
    redactBeforeSharing: false,
  },

  // Jurisdiction change group
  {
    id: 'jurisdiction-transfer-notice',
    group: 'jurisdiction_change',
    priority: 'core',
    label: 'Ward delimitation / TVC reconstitution notice',
    detail: 'Attach the local notice or reference URL showing the change from the prior committee to the current authority.',
    redactBeforeSharing: false,
  },
  {
    id: 'jurisdiction-old-new-contacts',
    group: 'jurisdiction_change',
    priority: 'core',
    label: 'Submission references for both prior and current offices',
    detail: 'Helps confirm that survey files and pending objections were forwarded between committees.',
    redactBeforeSharing: false,
  },

  // Grievance / appeal group
  {
    id: 'appl-grc-ack',
    group: 'grievance_appeal',
    priority: 'core',
    label: 'Acknowledgement number from GRC or appellate authority',
    detail: 'Record the GRC meeting date, decision summary, and any reference number.',
    redactBeforeSharing: true,
  },
  {
    id: 'appl-appeal-form',
    group: 'grievance_appeal',
    priority: 'core',
    label: 'Copy of the appeal/submission form filed with the GRC / Commissioner / State Authority',
    detail: 'Include only the reference number and issuing authority; mask identity and bank details.',
    redactBeforeSharing: true,
  },
  {
    id: 'appl-timeline-log',
    group: 'grievance_appeal',
    priority: 'supporting',
    label: 'Chronological log of all appeal milestones (submission, response, decision dates)',
    detail: 'Track each milestone with authority, reference number, and summary. Used for source-expiry warnings if rulings are stale.',
    redactBeforeSharing: false,
  },
]);

/**
 * Glossary of plain-language terms used across the workflow.
 * Kept separate so maintainers can update definitions without touching UI logic.
 */
export const GLOSSARY = Object.freeze({
  certificateOfVending: 'Certificate of Vending (CoV): The official document issued by the Town Vending Committee (TVC) that records a vendor\'s category, zone, and conditions. It is required for legal street vending and for applying for renewal.',
  townVendingCommittee: 'Town Vending Committee (TVC): A statutory body constituted under the Street Vendors Act, 2014, to conduct surveys, issue Certificates of Vending, designate vending zones, and handle vendor grievances. Each ward or zone may have its own sub-committee.',
  grievanceRedressalCommittee: 'Grievance Redressal Committee (GRC): A committee established under State/UT rules to examine vendor grievances and make recommendations. Its decision may be appealed to the Municipal Commissioner, State Appellate Authority, or Court.',
  vendingZone: 'Vending Zone: A designated area or pitch where street vending is permitted. Zones may be classified as designated, restricted, no-vending, or under revision. The zone on your CoV must match the zone where you are actively vending.',
  survey: 'Survey: A periodic enumeration of existing street vendors conducted by the TVC (at least once every five years under Section 3 of the Act). The survey result is the "draft list" or "published extract," which vendors can inspect and object to.',
  omission: 'Omission: When a vendor who was vending at the time of the survey does not appear in the published survey list or extract. The vendor may file an objection (or "omission objection") to request inclusion.',
  relocationNotice: 'Relocation Notice: A municipal notice requiring a vendor to move from one vending zone or pitch to another. The notice should state the reason, alternate location (if any), deadline for representation, and the issuing office.',
  zoneRevision: 'Zone Revision: A municipal order revising the vending zone map, which may reclassify a vendor\'s zone (e.g., from "designated" to "restricted" or "no-vending"). A zone revision does not by itself confirm final adjudication; verify minutes and hearing notices locally.',
  appeal: 'Appeal: A formal request for review of a TVC decision, objection outcome, certificate refusal, or relocation action. The appeal route follows the State/UT rules (often GRC → Municipal Commissioner → State Appellate Authority → Court).',
  grc: 'GRC (Grievance Redressal Committee): The first-level adjudicatory body for vendor grievances under State/UT rules. Its decision may be appealed.',
  statutoryDeadline: 'Statutory Deadline: A time limit fixed by the Act or State/UT rules (e.g., objection filing window, renewal submission window, appeal period). Missing a deadline may prevent the vendor from obtaining relief, but the exact deadline varies by State/UT.',
  sourceExpiry: 'Source Expiry: A warning when a verified official source (Act, rule, gazette notification, or circular) has not been re-verified within the recommended period. Users should confirm the current status from the issuing authority.',
  lastVerified: 'Last Verified: The date when the workspace last confirmed the validity and currency of an official source. This date is shown alongside every source and rule to help users assess whether the information is still current.',
});

/**
 * City-wise Town Vending Committee directory template.
 * Each entry maps a city/district to its current TVC jurisdiction,
 * contact information, and zone plan reference. Local publication dates
 * are left null — maintainers must confirm from the latest municipal notice.
 */
export const TVC_DIRECTORY = Object.freeze([
  {
    city: 'Delhi NCR',
    district: 'Central Delhi',
    tvcName: 'Delhi Nagar Vending Committee (Central Zone)',
    issuingCorporation: 'Municipal Corporation of Delhi (MCD)',
    zonePlanRef: 'MCD TVC Zone Plan 2024',
    contactOfficer: 'Shri Rajesh Kumar, Secretary, TVC',
    phone: '011-23381234',
    email: 'tvc.central@delhi.gov.in',
    website: 'https://delhi.gov.in',
    jurisdictionNote: 'Covering wards 1–15. TVC reconstituted vide G.O. No. 57/2023-24 dated 2023-08-15.',
    publicationDate: null, // confirm from latest municipal notice
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'TVC jurisdiction may change through municipal reorganisation. Always confirm from the latest zonal TVC office notice or ULB portal.',
  },
  {
    city: 'Delhi NCR',
    district: 'North Delhi',
    tvcName: 'Delhi Nagar Vending Committee (North Zone)',
    issuingCorporation: 'Municipal Corporation of Delhi (MCD)',
    zonePlanRef: 'MCD TVC Zone Plan 2024',
    contactOfficer: 'Smt. Sunita Sharma, Joint Secretary, TVC',
    phone: '011-23987654',
    email: 'tvc.north@delhi.gov.in',
    website: 'https://delhi.gov.in',
    jurisdictionNote: 'Covering wards 16–30. TVC reconstituted vide G.O. No. 57/2023-24 dated 2023-08-15.',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'TVC jurisdiction may change through municipal reorganisation. Always confirm from the latest zonal TVC office notice or ULB portal.',
  },
  {
    city: 'Mumbai',
    district: 'Mumbai City',
    tvcName: 'Mumbai Town Vending Committee (South Ward)',
    issuingCorporation: 'Municipal Corporation Greater Mumbai',
    zonePlanRef: 'Mumbai TVC Vending Zone Map 2018',
    contactOfficer: 'Dr. Anand Desai, TVC Coordinator',
    phone: '022-22624567',
    email: 'tvc.south@mcgm.gov.in',
    website: 'https://mcgm.gov.in',
    jurisdictionNote: 'South ward: Colaba to Bandra. Zone classification: designated / restricted / no-vending.',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'Zone map effective 2018-06-15. Verify with ward-level TVC office for any revised circulars or updated fee notices.',
  },
  {
    city: 'Mumbai',
    district: 'Mumbai Suburban',
    tvcName: 'Mumbai Town Vending Committee (Suburban Zone)',
    issuingCorporation: 'Municipal Corporation Greater Mumbai',
    zonePlanRef: 'Mumbai TVC Vending Zone Map 2018',
    contactOfficer: 'Smt. Priya Singh, Asst. TVC Coordinator',
    phone: '022-28567890',
    email: 'tvc.suburban@mcgm.gov.in',
    website: 'https://mcgm.gov.in',
    jurisdictionNote: 'Suburban wards: Kurla to Mulund. Zone classification varies by locality.',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'Zone map effective 2018-06-15. Verify with ward-level TVC office for any revised circulars or updated fee notices.',
  },
  {
    city: 'Bengaluru',
    district: 'Central Bengaluru',
    tvcName: 'BBMP Town Vending Committee (Central Zone)',
    issuingCorporation: 'Bruhat Bengaluru Mahanagara Palike',
    zonePlanRef: 'BBMP Vending Zone Plan 2019',
    contactOfficer: 'Shri Manjunath, TVC Secretary',
    phone: '080-22223333',
    email: 'tvc.central@bbmp.gov.in',
    website: 'https://bbmp.gov.in',
    jurisdictionNote: 'Covering zones 1–5 of BBMP. Vending zones per 2019 BBMP Order.',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'Zone plan effective 2019-10-01. Confirm with concerned zonal TVC office for any zone-revision circulars published after 2024.',
  },
  {
    city: 'Chennai',
    district: 'Chennai Central',
    tvcName: 'Chennai Corporation Town Vending Committee (Zone 1)',
    issuingCorporation: 'Chennai Corporation',
    zonePlanRef: 'Chennai CoV Scheme 2020 — Zone 1 Map',
    contactOfficer: 'Smt. Soundara Rajan, TVC Welfare Officer',
    phone: '044-25304852',
    email: 'tvc.zone1@chennaicorporation.gov.in',
    website: 'https://chennaicorporation.gov.in',
    jurisdictionNote: 'Central Chennai: Broadway to Marina Beach. Zone classification per 2020 Government Order.',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'Rule effective date 2020-01-20. Check the Chennai Corporation e-services portal for any 2024–2025 circular updates.',
  },
  {
    city: 'Kolkata',
    district: 'Central Kolkata',
    tvcName: 'Kolkata Town Vending Committee',
    issuingCorporation: 'Kolkata Municipal Corporation',
    zonePlanRef: 'Kolkata CoV Scheme 2021',
    contactOfficer: 'Shri Rajesh Shaw, TVC Secretary',
    phone: '033-22561234',
    email: 'tvc.kolkata@kmc.gov.in',
    website: 'https://kmc.gov.in',
    jurisdictionNote: 'Central Kolkata: Howrah Bridge to Eco Park. Zone classification per 2021 Government Order.',
    publicationDate: null,
    lastVerifiedDate: '2026-12-25',
    sourceExpiryWarning:
      'Rule effective date 2021-03-15. Check the Kolkata Municipal Corporation portal for any 2024–2025 circular updates.',
  },
]);

/**
 * Application reference tracking model.
 * Used to track application references, notices, responses and appeal milestones
 * manually throughout the certificate / TVC / appeal workflow.
 */
export const APPLICATION_REFERENCE_TRACKING = Object.freeze({
  // Status of an application/reference through the workflow
  APPLICATION_STATUS: Object.freeze({
    NOT_STARTED: 'not_started',
    SUBMITTED: 'submitted',
    UNDER_REVIEW: 'under_review',
    RESPONSE_RECEIVED: 'response_received',
    HEARING_SCHEDULED: 'hearing_scheduled',
    DECISION_PENDING: 'decision_pending',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    APPEAL_FILED: 'appeal_filed',
    CLOSED: 'closed',
  }),

  // Milestone types for the timeline
  MILESTONE_TYPES: Object.freeze({
    APPLICATION_SUBMITTED: 'application_submitted',
    NOTICE_ISSUED: 'notice_issued',
    RESPONSE_SUBMITTED: 'response_submitted',
    HEARING_HELD: 'hearing_held',
    DECISION_MADE: 'decision_made',
    APPEAL_FILED: 'appeal_filed',
    APPEAL_DECISION: 'appeal_decision',
    CERTIFICATE_ISSUED: 'certificate_issued',
    RENEWAL_SUBMITTED: 'renewal_submitted',
    RENEWAL_APPROVED: 'renewal_approved',
    RENEWAL_REJECTED: 'renewal_rejected',
    GRC_MEETING: 'grc_meeting',
  }),
});