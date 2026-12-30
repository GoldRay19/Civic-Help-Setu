/**
 * Prison Visitor Procedure and Legal Communication Information Guide (#7808).
 *
 * Strictly public-source, jurisdiction-aware reference catalog covering:
 * - Official prison visitor procedures
 * - Permitted identity documents
 * - Appointment channels
 * - Accessibility arrangements
 * - Legal communication routes
 *
 * Safety & provenance guardrails:
 * - Zero restricted facility details (no barracks, cells, wards, gate protocols,
 *   security rosters, escort/movement schedules, prisoner names/IDs, or case data).
 * - Never implies that any visit request is approved, scheduled, or guaranteed.
 * - Uses only public official sources already recorded in repository documentation.
 * - Every record carries publicationDate, effectiveDate, lastVerifiedDate,
 *   lastLinkCheckedDate, linkStatus, and confirmationStatus.
 */

export const SCHEMA_VERSION = 1;
export const CATALOG_LAST_REVIEWED = '2026-12-30';
export const STALE_AFTER_DAYS = 90;
export const LINK_MAX_AGE_DAYS = 90;

export const OFFICIAL_ALLOWLIST_HOSTS = Object.freeze([
  'dslsa.org',
]);

export const JURISDICTIONS = Object.freeze([
  {
    id: 'all',
    label: 'All jurisdictions',
    stateSubjectNote: 'Prisons are a State subject under the Seventh Schedule of the Constitution of India.',
    hasStatePrisonPortal: false,
  },
  {
    id: 'IN-UNION',
    label: 'India (National / MHA / NALSA)',
    stateSubjectNote: 'National frameworks, e-Mulakat hub, and statutory legal aid entitlements serve as baseline references.',
    hasStatePrisonPortal: false,
  },
  {
    id: 'IN-DL',
    label: 'NCT of Delhi',
    stateSubjectNote: 'Delhi Prisons Department governs central jail complexes at Tihar, Rohini, and Mandoli.',
    hasStatePrisonPortal: true,
  },
  {
    id: 'IN-MH',
    label: 'Maharashtra',
    stateSubjectNote: 'Maharashtra Prisons and Correctional Services administers state prisons under the Home Department.',
    hasStatePrisonPortal: true,
  },
  {
    id: 'IN-TN',
    label: 'Tamil Nadu',
    stateSubjectNote: 'Tamil Nadu Prison and Correctional Services Department issues state-specific interview circulars.',
    hasStatePrisonPortal: true,
  },
  {
    id: 'IN-WB',
    label: 'West Bengal',
    stateSubjectNote: 'West Bengal Department of Correctional Administration governs state correctional homes.',
    hasStatePrisonPortal: true,
  },
  {
    id: 'IN-KA',
    label: 'Karnataka',
    stateSubjectNote: 'This catalog cites KSLSA (verified official legal aid portal) only; no Karnataka Prisons portal is verified here yet, so prison-side visitor rules require direct confirmation with the concerned Karnataka authority.',
    hasStatePrisonPortal: false,
  },
]);

export const TOPICS = Object.freeze([
  { id: 'all', label: 'All topics' },
  { id: 'visitor-procedures', label: 'Visitor procedures' },
  { id: 'identity-documents', label: 'Permitted ID documents' },
  { id: 'appointment-channels', label: 'Appointment channels' },
  { id: 'accessibility', label: 'Accessibility arrangements' },
  { id: 'legal-communication', label: 'Legal communication routes' },
]);

export const DISALLOWED_RESTRICTED_FIELDS = Object.freeze([
  'prisonerName',
  'inmateName',
  'detaineeName',
  'prisonerId',
  'inmateId',
  'barrack',
  'barrackLocation',
  'cellNumber',
  'cellLocation',
  'wardLocation',
  'escortSchedule',
  'movementSchedule',
  'shiftRoster',
  'guardRoster',
  'securityRoster',
  'securityProtocol',
  'gateProcedureInternal',
  'headcount',
  'cameraBlindSpot',
  'caseNumber',
  'firNumber',
  'cnrNumber',
  'chargeSheet',
  'aadhaar',
  'pan',
  'dateOfBirth',
  'dob',
  'personalPhone',
  'personalEmail',
  'medicalRecord',
  'healthDiagnosis',
  'visitorIdNumber',
  'visitorHomeAddress',
  'visitApproved',
  'bookingApproved',
  'approvalConfirmed',
  'slotGuaranteed',
]);

export const EXCLUDED_ITEMS = Object.freeze([
  {
    id: 'ex-approval',
    title: 'Visit approval, slot confirmation, or entry guarantees',
    reason:
      'Submitting a registration request on an official portal does not mean the visit is approved. Only the concerned prison authority can approve, reschedule, or deny a visit request.',
  },
  {
    id: 'ex-facility-security',
    title: 'Restricted facility layout, security, escort, and roster details',
    reason:
      'Barrack/cell/ward locations, guard or staff rosters, escort schedules, movement logs, headcounts, and internal security procedures are never published.',
  },
  {
    id: 'ex-personal-identity',
    title: 'Individual prisoner records and visitor identity numbers',
    reason:
      'Names, inmate IDs, FIR/CNR/case numbers, medical records, Aadhaar/PAN numbers, and visitor addresses or ID numbers are excluded to protect privacy and safety.',
  },
  {
    id: 'ex-unofficial-channels',
    title: 'Unverified phone numbers, third-party booking agents, or guessed timings',
    reason:
      'Only public official portals are cited. Local counter timings, holiday closures, and direct facility contacts must be confirmed directly with the authority.',
  },
]);

export const READINESS_CHECKLIST = Object.freeze([
  {
    id: 'chk-jurisdiction',
    label: 'Confirmed the State or Union Territory that administers the facility (prisons are a State subject).',
    topic: 'visitor-procedures',
  },
  {
    id: 'chk-official-portal',
    label: 'Opened only the official .gov.in / .nic.in / SLSA portal — not a third-party agent or unofficial form.',
    topic: 'appointment-channels',
  },
  {
    id: 'chk-id-rules',
    label: 'Verified the exact list of accepted original photo IDs required by that state and facility (without entering ID numbers here).',
    topic: 'identity-documents',
  },
  {
    id: 'chk-non-approval',
    label: 'Understood that submitting an appointment request is pending authority review and does not guarantee approval.',
    topic: 'appointment-channels',
  },
  {
    id: 'chk-accessibility',
    label: 'Contacted the official authority in advance if wheelchair access, seating, or communication accommodations are needed.',
    topic: 'accessibility',
  },
  {
    id: 'chk-legal-route',
    label: 'Separated routine family visit enquiries from free legal aid (Section 12(g) / NALSA 15100) or privileged counsel interviews.',
    topic: 'legal-communication',
  },
]);

/**
 * Bundled public official reference records.
 * Every sourceUrl comes strictly from verified official portals already documented
 * in docs/prison-legal-aid-navigator.md and src/data/legalAidDirectoryData.js.
 */
export const GUIDE_RECORDS = Object.freeze([
  {
    id: 'proc-mha-model-framework',
    topic: 'visitor-procedures',
    jurisdiction: 'IN-UNION',
    title: 'National Baseline: Model Prison Manual 2016 & 2023 Model Act',
    summary:
      'Ministry of Home Affairs benchmark frameworks covering general visitor interview standards, humane custody safeguards, and legal aid coordination. Because prisons are a State subject, each State/UT determines whether and how provisions are adopted in its own jail manual.',
    officialAuthority: 'Ministry of Home Affairs — Prison Reforms Division',
    sourceTitle: 'Ministry of Home Affairs (India)',
    sourceUrl: 'https://www.mha.gov.in',
    publishedDate: '2016-05-01',
    effectiveDate: '2023-05-12',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Model frameworks are not uniformly binding; confirm which state jail manual rules and circulars are currently notified for the specific State/UT.',
    confirmationChannel: 'Concerned State/UT Prison Department official portal',
    ruleScope: 'national-baseline',
    tags: ['mha', 'model-manual', 'state-subject', 'procedure'],
  },
  {
    id: 'proc-dl-prisons',
    topic: 'visitor-procedures',
    jurisdiction: 'IN-DL',
    title: 'Delhi Prisons Department Visitor Procedure Notice Hub',
    summary:
      'Official portal of the Prisons Department, Government of NCT of Delhi, covering published general visitor circulars and notices for the Tihar, Rohini, and Mandoli complexes. Restricted internal facility details and live schedules are not mirrored here.',
    officialAuthority: 'Prisons Department, Government of NCT of Delhi',
    sourceTitle: 'Delhi Prisons Official Portal',
    sourceUrl: 'https://tiharprisons.delhi.gov.in/',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Visiting days, holiday closures, and temporary operational restrictions change by official circular and must be confirmed directly on the Delhi Prisons portal before travelling.',
    confirmationChannel: 'Delhi Prisons official portal / official superintendent enquiry desk',
    ruleScope: 'state-specific',
    tags: ['delhi', 'tihar', 'rohini', 'mandoli', 'visitor-rules'],
  },
  {
    id: 'proc-mh-prisons',
    topic: 'visitor-procedures',
    jurisdiction: 'IN-MH',
    title: 'Maharashtra Prisons & Correctional Services Visitor Procedures',
    summary:
      'Official portal of Maharashtra Prisons and Correctional Services under the Home Department, Government of Maharashtra, for published departmental visitor circulars covering central, district, and open prisons.',
    officialAuthority: 'Maharashtra Prisons and Correctional Services',
    sourceTitle: 'Maharashtra Prisons Official Portal',
    sourceUrl: 'https://mahaprisons.gov.in/',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Facility-level interview timings, visitor counts per meeting, and holiday suspensions are governed by local notices and must be confirmed directly.',
    confirmationChannel: 'Maharashtra Prisons portal notices',
    ruleScope: 'state-specific',
    tags: ['maharashtra', 'mahaprisons', 'visitor-rules'],
  },
  {
    id: 'proc-tn-prisons',
    topic: 'visitor-procedures',
    jurisdiction: 'IN-TN',
    title: 'Tamil Nadu Prison & Correctional Services Visitor Procedures',
    summary:
      'Official portal for Tamil Nadu prison administration notices, welfare publications, and departmental interview rules. This guide intentionally omits restricted security procedures and unit-level timings.',
    officialAuthority: 'Tamil Nadu Prison and Correctional Services Department',
    sourceTitle: 'Tamil Nadu Prison & Correctional Services',
    sourceUrl: 'https://prisons.tn.gov.in',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Confirm applicable state interview frequency, accompaniment rules, and holiday closures directly with the department or official superintendent desk.',
    confirmationChannel: 'Tamil Nadu Prisons portal / official authority desk',
    ruleScope: 'state-specific',
    tags: ['tamil-nadu', 'visitor-rules', 'procedure'],
  },
  {
    id: 'proc-wb-prisons',
    topic: 'visitor-procedures',
    jurisdiction: 'IN-WB',
    title: 'West Bengal Correctional Administration Visitor Procedures',
    summary:
      'Official portal of the West Bengal Department of Correctional Administration covering public notices and general visitor interview frameworks for correctional homes.',
    officialAuthority: 'West Bengal Department of Correctional Administration',
    sourceTitle: 'West Bengal Correctional Administration',
    sourceUrl: 'https://wbcorrectionalservices.gov.in',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Holiday restrictions, interview windows, and correctional-home-specific procedural notices must be verified directly before visiting.',
    confirmationChannel: 'West Bengal Correctional Administration official portal',
    ruleScope: 'state-specific',
    tags: ['west-bengal', 'correctional-home', 'visitor-rules'],
  },
  {
    id: 'id-union-emulakat',
    topic: 'identity-documents',
    jurisdiction: 'IN-UNION',
    title: 'Permitted Identity Documents — General e-Mulakat Guidance',
    summary:
      'Official visit requests generally require a valid government-issued photo identity document (such as those accepted on the NPIP e-Mulakat registration workflow) and original ID inspection as notified by the state authority. Do not enter Aadhaar, PAN, or ID numbers in this guide.',
    officialAuthority: 'Ministry of Home Affairs / NIC — NPIP e-Mulakat',
    sourceTitle: 'NPIP e-Mulakat Visit Registration',
    sourceUrl: 'https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx',
    publishedDate: '2016-01-01',
    effectiveDate: '2016-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Exact permitted identity documents (and rules for accompanying minors or foreign nationals) vary by state jail manual and facility circular.',
    confirmationChannel: 'Official e-Mulakat portal and concerned state prison authority',
    ruleScope: 'national-baseline',
    tags: ['identity', 'photo-id', 'emulakat', 'documents'],
  },
  {
    id: 'id-dl-state-check',
    topic: 'identity-documents',
    jurisdiction: 'IN-DL',
    title: 'Delhi Visitor Identity Document Rules — Confirm Current Circular',
    summary:
      'Delhi follows state-specific visitor verification rules published by the Delhi Prisons Department alongside e-Mulakat booking. Because accepted document combinations and minor-accompaniment proofs may be updated by administrative notice, check the latest official Delhi Prisons circular before travel.',
    officialAuthority: 'Prisons Department, Government of NCT of Delhi',
    sourceTitle: 'Delhi Prisons Official Portal',
    sourceUrl: 'https://tiharprisons.delhi.gov.in/',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'No machine-readable Delhi permitted-ID schedule is verified in this dataset; confirm exact acceptable IDs and relationship proof directly.',
    confirmationChannel: 'Delhi Prisons official portal / official enquiry desk',
    ruleScope: 'state-specific',
    tags: ['delhi', 'identity', 'documents', 'minor-proof'],
  },
  {
    id: 'id-mh-state-check',
    topic: 'identity-documents',
    jurisdiction: 'IN-MH',
    title: 'Maharashtra Visitor Identity Document Rules — Confirm Current Circular',
    summary:
      'Maharashtra Prisons enforces state-notified photo ID and visitor verification requirements for physical and video interviews. Always verify the current document checklist directly with the Maharashtra Prisons portal or concerned superintendent office.',
    officialAuthority: 'Maharashtra Prisons and Correctional Services',
    sourceTitle: 'Maharashtra Prisons Official Portal',
    sourceUrl: 'https://mahaprisons.gov.in/',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'State-specific accepted ID lists and photocopy requirements are not guaranteed to match national templates and require direct confirmation.',
    confirmationChannel: 'Maharashtra Prisons official portal notices',
    ruleScope: 'state-specific',
    tags: ['maharashtra', 'identity', 'documents'],
  },
  {
    id: 'appt-union-eprisons',
    topic: 'appointment-channels',
    jurisdiction: 'IN-UNION',
    title: 'ePrisons India / National Prisons Information Portal (NPIP)',
    summary:
      'Official MHA / NIC national portal hosting the public e-Mulakat entry point across participating States and UTs. This guide is informational only: submitting a request online creates a pending enquiry reference and never implies approval.',
    officialAuthority: 'Ministry of Home Affairs / National Informatics Centre',
    sourceTitle: 'ePrisons India — MHA / NIC',
    sourceUrl: 'https://eprisons.nic.in',
    publishedDate: '2016-01-01',
    effectiveDate: '2016-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'published-general',
    confirmationReason:
      'Portal access is published nationally; individual facility participation and final visit request approval are always determined by the concerned prison authority.',
    confirmationChannel: 'ePrisons / NPIP official portal',
    ruleScope: 'national-baseline',
    tags: ['eprisons', 'npip', 'appointment', 'online-channel'],
  },
  {
    id: 'appt-union-emulakat',
    topic: 'appointment-channels',
    jurisdiction: 'IN-UNION',
    title: 'e-Mulakat Physical & Video Visit Request Channel',
    summary:
      'Public online channel for submitting physical or video interview requests to participating facilities. A submitted request remains subject to verification and authority decision; this guide never displays booking statuses or implies approval.',
    officialAuthority: 'Ministry of Home Affairs / NIC — NPIP',
    sourceTitle: 'NPIP e-Mulakat Visit Registration',
    sourceUrl: 'https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx',
    publishedDate: '2016-01-01',
    effectiveDate: '2016-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Facility participation, available video/physical slots, and approval status can only be confirmed by the official e-Mulakat status page or concerned authority.',
    confirmationChannel: 'NPIP e-Mulakat official portal',
    ruleScope: 'national-baseline',
    tags: ['emulakat', 'video-visit', 'physical-visit', 'pending-review'],
  },
  {
    id: 'appt-tn-state-channel',
    topic: 'appointment-channels',
    jurisdiction: 'IN-TN',
    title: 'Tamil Nadu Visit Appointment Channel Confirmation',
    summary:
      'Use the official Tamil Nadu Prison and Correctional Services portal alongside e-Mulakat to check whether a facility accepts online appointment requests or requires counter registration.',
    officialAuthority: 'Tamil Nadu Prison and Correctional Services Department',
    sourceTitle: 'Tamil Nadu Prison & Correctional Services',
    sourceUrl: 'https://prisons.tn.gov.in',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Online vs. in-person booking availability varies by facility; confirm directly before travelling, and never assume a request is accepted without official confirmation.',
    confirmationChannel: 'Tamil Nadu Prisons official portal / official enquiry desk',
    ruleScope: 'state-specific',
    tags: ['tamil-nadu', 'appointment', 'booking-channel'],
  },
  {
    id: 'access-union-model-guidance',
    topic: 'accessibility',
    jurisdiction: 'IN-UNION',
    title: 'Accessibility Arrangements for Visitors with Disabilities & Older Adults',
    summary:
      'National prison reform frameworks encourage accessible visitor facilities, assistance for persons with disabilities and elderly visitors, and accessible video-visit options where notified. Because site-level availability varies widely, always seek direct confirmation in advance.',
    officialAuthority: 'Ministry of Home Affairs — Prison Reforms Division',
    sourceTitle: 'Ministry of Home Affairs (India)',
    sourceUrl: 'https://www.mha.gov.in',
    publishedDate: '2016-05-01',
    effectiveDate: '2016-05-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'No verified facility-level inventory of wheelchair ramps, accessible seating, assistive hearing loops, or sign-language interpreters is published in this dataset.',
    confirmationChannel: 'Concerned facility superintendent office or State Prison Department',
    ruleScope: 'national-baseline',
    tags: ['accessibility', 'disability', 'wheelchair', 'sign-language', 'older-adults'],
  },
  {
    id: 'access-wb-state-check',
    topic: 'accessibility',
    jurisdiction: 'IN-WB',
    title: 'West Bengal Correctional Home Accessibility Confirmation',
    summary:
      'For mobility, sensory, or communication accommodations at correctional homes in West Bengal, check notices on the official Correctional Administration portal and request confirmation in advance from the concerned authority.',
    officialAuthority: 'West Bengal Department of Correctional Administration',
    sourceTitle: 'West Bengal Correctional Administration',
    sourceUrl: 'https://wbcorrectionalservices.gov.in',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Advance arrangements (such as step-free access or companion assistance) require direct confirmation from the concerned correctional home authority.',
    confirmationChannel: 'West Bengal Correctional Administration portal / superintendent office',
    ruleScope: 'state-specific',
    tags: ['west-bengal', 'accessibility', 'disability', 'advance-notice'],
  },
  {
    id: 'legal-union-nalsa',
    topic: 'legal-communication',
    jurisdiction: 'IN-UNION',
    title: 'NALSA Free Legal Aid (Section 12(g)) & Legal Helpline 15100',
    summary:
      'Under Section 12(g) of the Legal Services Authorities Act, 1987, persons in custody are eligible for free legal aid without an income ceiling. NALSA operates the national legal helpline (15100) and coordinates Prison Legal Aid Clinics (PLACs) through State and District Legal Services Authorities.',
    officialAuthority: 'National Legal Services Authority (NALSA)',
    sourceTitle: 'National Legal Services Authority (NALSA)',
    sourceUrl: 'https://nalsa.gov.in/',
    publishedDate: '1987-10-11',
    effectiveDate: '1995-11-09',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'published-general',
    confirmationReason:
      'Statutory eligibility is published nationally; specific PLAC visiting days and privileged lawyer interview slots are set locally by DLSAs and prison authorities.',
    confirmationChannel: 'NALSA helpline 15100 or concerned SLSA/DLSA',
    ruleScope: 'national-baseline',
    tags: ['nalsa', 'section-12g', 'free-legal-aid', '15100', 'plac'],
  },
  {
    id: 'legal-union-plac-schedule',
    topic: 'legal-communication',
    jurisdiction: 'IN-UNION',
    title: 'Prison Legal Aid Clinic (PLAC) Weekly Schedules — Direct Confirmation',
    summary:
      'Weekly clinic days, jail-visiting lawyer attendance, and advance notice rules for privileged counsel interviews are managed locally by each District Legal Services Authority (DLSA) and prison superintendent rather than through a single national feed.',
    officialAuthority: 'NALSA / Respective SLSA & DLSA',
    sourceTitle: 'National Legal Services Authority (NALSA)',
    sourceUrl: 'https://nalsa.gov.in/',
    publishedDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedDate: '2026-09-01',
    lastLinkCheckedDate: '2026-09-01',
    linkStatus: 'outdated',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Local clinic hours and legal interview procedures change periodically and are not mirrored in a verified national schedule. Verify directly with the concerned DLSA.',
    confirmationChannel: 'Concerned DLSA office or NALSA helpline 15100',
    ruleScope: 'national-baseline',
    tags: ['plac', 'counsel-interview', 'schedule', 'outdated-check'],
  },
  {
    id: 'legal-dl-dslsa',
    topic: 'legal-communication',
    jurisdiction: 'IN-DL',
    title: 'Delhi State Legal Services Authority (DSLSA)',
    summary:
      'State legal services authority coordinating free legal aid panels and jail legal aid clinics across Delhi districts. Helpline 1516 was recorded in the repository legal aid directory on 2026-03-05.',
    officialAuthority: 'Delhi State Legal Services Authority (DSLSA)',
    sourceTitle: 'Delhi State Legal Services Authority',
    sourceUrl: 'https://dslsa.org',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-03-05',
    lastLinkCheckedDate: '2026-03-05',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Source check date (2026-03-05) exceeds the 90-day freshness threshold; re-verify the link and current legal clinic timings directly on dslsa.org.',
    confirmationChannel: 'DSLSA official portal / NALSA 15100',
    ruleScope: 'state-specific',
    tags: ['delhi', 'dslsa', 'legal-aid', 'stale-link'],
  },
  {
    id: 'legal-mh-slsa',
    topic: 'legal-communication',
    jurisdiction: 'IN-MH',
    title: 'Maharashtra State Legal Services Authority',
    summary:
      'Official state portal coordinating District Legal Services Authorities and custody legal representation across Maharashtra. Last recorded in the repository legal aid directory on 2026-02-28.',
    officialAuthority: 'Maharashtra State Legal Services Authority',
    sourceTitle: 'Maharashtra State Legal Services Authority',
    sourceUrl: 'https://legalservices.maharashtra.gov.in',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-02-28',
    lastLinkCheckedDate: '2026-02-28',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Source check date (2026-02-28) exceeds the 90-day freshness threshold; confirm link availability and current DLSA legal interview process directly.',
    confirmationChannel: 'Maharashtra SLSA official portal / NALSA 15100',
    ruleScope: 'state-specific',
    tags: ['maharashtra', 'slsa', 'dlsa', 'legal-aid', 'stale-link'],
  },
  {
    id: 'legal-ka-kslsa',
    topic: 'legal-communication',
    jurisdiction: 'IN-KA',
    title: 'Karnataka State Legal Services Authority (KSLSA)',
    summary:
      'Official state portal coordinating District Legal Services Authorities and free legal aid in Karnataka. Last recorded in the repository legal aid directory on 2026-03-01. No Karnataka Prisons department portal is verified in this catalog yet.',
    officialAuthority: 'Karnataka State Legal Services Authority (KSLSA)',
    sourceTitle: 'Karnataka State Legal Services Authority',
    sourceUrl: 'https://kslsa.kar.nic.in',
    publishedDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-03-01',
    lastLinkCheckedDate: '2026-03-01',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Source check date (2026-03-01) exceeds the 90-day freshness threshold, and prison-side Karnataka visitor circulars require direct confirmation via official Home Department channels.',
    confirmationChannel: 'KSLSA official portal / NALSA 15100',
    ruleScope: 'state-specific',
    tags: ['karnataka', 'kslsa', 'dlsa', 'legal-aid', 'stale-link'],
  },
  {
    id: 'legal-union-cpgrams',
    topic: 'legal-communication',
    jurisdiction: 'IN-UNION',
    title: 'CPGRAMS — Service-Delivery Grievance Portal (Not RTI)',
    summary:
      'Official Government of India portal for service-delivery grievances concerning central ministries and participating state departments. CPGRAMS does not process Right to Information (RTI) applications.',
    officialAuthority: 'Government of India — DARPG',
    sourceTitle: 'CPGRAMS — Government of India',
    sourceUrl: 'https://pgportal.gov.in',
    publishedDate: '2019-01-01',
    effectiveDate: '2019-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'published-general',
    confirmationReason:
      'Use CPGRAMS for grievance redress only; confirm whether the concerned state prison department handles grievances via a separate state portal.',
    confirmationChannel: 'CPGRAMS official portal (pgportal.gov.in)',
    ruleScope: 'national-baseline',
    tags: ['cpgrams', 'grievance', 'not-rti'],
  },
  {
    id: 'legal-union-rti',
    topic: 'legal-communication',
    jurisdiction: 'IN-UNION',
    title: 'RTI Online — Formal Public Information Requests',
    summary:
      'Central portal for filing Right to Information requests and first appeals to central public authorities. Because prisons are generally administered by States, requests for state prison records normally go to the respective State RTI authority.',
    officialAuthority: 'Government of India — DoPT',
    sourceTitle: 'RTI Online — Government of India',
    sourceUrl: 'https://rtionline.gov.in',
    publishedDate: '2013-01-01',
    effectiveDate: '2013-01-01',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'direct-confirmation-required',
    confirmationReason:
      'Confirm the correct Public Information Officer (central vs. state) before filing, and note statutory privacy/security exemptions for personal or restricted records.',
    confirmationChannel: 'RTI Online (central) or concerned State RTI portal',
    ruleScope: 'national-baseline',
    tags: ['rti', 'information-request', 'state-pio'],
  },
  {
    id: 'legal-union-nhrc',
    topic: 'legal-communication',
    jurisdiction: 'IN-UNION',
    title: 'National Human Rights Commission (NHRC) Complaint Portal',
    summary:
      'Official portal for submitting and tracking complaints regarding alleged human rights violations or custodial welfare negligence. Do not publish case details or personal identifiers on public civic sites.',
    officialAuthority: 'National Human Rights Commission (NHRC) India',
    sourceTitle: 'National Human Rights Commission (NHRC) India',
    sourceUrl: 'https://nhrc.nic.in',
    publishedDate: '1993-10-12',
    effectiveDate: '1993-10-12',
    lastVerifiedDate: '2026-12-26',
    lastLinkCheckedDate: '2026-12-26',
    linkStatus: 'verified',
    confirmationStatus: 'published-general',
    confirmationReason:
      'Portal filing procedures are public; immediate custody welfare emergencies require contacting the concerned official authority directly.',
    confirmationChannel: 'NHRC official portal (nhrc.nic.in)',
    ruleScope: 'national-baseline',
    tags: ['nhrc', 'custody-welfare', 'human-rights', 'escalation'],
  },
]);
