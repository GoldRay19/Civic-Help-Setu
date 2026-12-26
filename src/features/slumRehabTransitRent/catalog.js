/**
 * @file catalog.js
 * @description Source-provenance catalog, separated jurisdiction layers, plain-language
 * glossary, multilingual-ready UI messages, evidence checklists, milestone definitions,
 * grievance ownership matrix, and strictly synthetic sample records (#6132).
 *
 * IMPORTANT:
 * - Zero real personal data, credentials, Aadhaar/PAN, phone numbers, or bank accounts.
 * - Sample notices, rent ledger items, and milestones are clearly labelled synthetic examples
 *   for organising resident records. Never fabricate live case statuses or official approvals.
 * - Extends (does not duplicate) the static reference guide at:
 *   /nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference
 */

export const CATALOG_REFERENCE_DATE = '2026-12-26';
export const DEFAULT_STALE_AFTER_DAYS = 90;
export const EXPIRING_SOON_DAYS = 14;

export const NON_AUTHORITY_DISCLAIMER =
  'Civic Help Setu is an independent civic-information platform. It is NOT a government authority, Slum Rehabilitation Authority, or developer portal. This tracker helps residents understand published processes and organize personal evidence; it does NOT make eligibility or legal determinations, submit official applications, verify live payment status, or guarantee outcomes.';

export const PRIVACY_MINIMIZATION_NOTICE =
  'Privacy protection: Do NOT enter passwords, OTPs, full Aadhaar/PAN/Voter ID/passport numbers, bank account numbers, IFSC codes, UPI IDs, or personal phone numbers. Sensitive text is automatically flagged and redacted before saving locally or exporting.';

export const RELATED_REFERENCE_GUIDE = Object.freeze({
  to: '/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference',
  label: 'Static Reference Guide: Urban Slum Rehabilitation & Transit-Rent Entitlement',
});

export const JURISDICTION_LEVELS = Object.freeze([
  {
    id: 'national',
    label: 'National Policy',
    shortLabel: 'National',
    scope: 'Union Ministry guidelines, overarching urban housing mission standards, and central grievance escalation portals.',
    boundaryRule: 'National guidelines do not set city-specific transit rent amounts or project cut-off dates.',
    officialPortals: [
      {
        label: 'Ministry of Housing & Urban Affairs (MoHUA)',
        url: 'https://mohua.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
      {
        label: 'PMAY-Urban Official Portal',
        url: 'https://pmay-urban.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
      {
        label: 'CPGRAMS National Grievance Portal',
        url: 'https://pgportal.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
    ],
  },
  {
    id: 'state',
    label: 'State Legislation & Housing Policy',
    shortLabel: 'State',
    scope: 'State-level Slum Areas acts, rehabilitation eligibility frameworks, cut-off date resolutions, and appellate tribunal rules.',
    boundaryRule: 'State rules apply only within that state and must not be mixed with another state\'s statutory scheme.',
    officialPortals: [
      {
        label: 'Maharashtra Housing & Area Development Authority (MHADA)',
        url: 'https://www.mhada.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
      {
        label: 'PMAY-U MIS Official Portal (State/City Tracking)',
        url: 'https://pmaymis.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
    ],
  },
  {
    id: 'district',
    label: 'District Collector / Competent Authority',
    shortLabel: 'District',
    scope: 'District-level land record verification, revenue survey clearances, grievance redressal committees, and collectorate appeals.',
    boundaryRule: 'District revenue orders govern specific taluka/survey boundaries only.',
    officialPortals: [
      {
        label: 'CPGRAMS (Escalation to State/District Nodal Officer)',
        url: 'https://pgportal.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
    ],
  },
  {
    id: 'municipal',
    label: 'Municipal Corporation / ULB',
    shortLabel: 'Municipal',
    scope: 'Local ward enumeration, building commencement/occupation records, civic utility disconnection/restoration notices, and municipal land NOCs.',
    boundaryRule: 'Municipal circulars apply only to wards inside that urban local body.',
    officialPortals: [
      {
        label: 'PMAY-Urban ULB Guidelines Hub',
        url: 'https://pmay-urban.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
    ],
  },
  {
    id: 'agency',
    label: 'Agency-Specific / Project Authority (e.g., SRA)',
    shortLabel: 'Agency',
    scope: 'Project-specific Letter of Intent (LOI), Annexure-II eligibility lists, transit-rent circulars, developer escrow/cheque schedules, and project grievance cells.',
    boundaryRule: 'Agency circulars and project rent orders apply only to the named scheme/project code.',
    officialPortals: [
      {
        label: 'Slum Rehabilitation Authority (SRA) Portal',
        url: 'https://sra.gov.in/',
        lastVerifiedAt: '2026-12-26',
      },
    ],
  },
]);

export const VERIFICATION_STATUS_META = Object.freeze({
  verified: { label: 'Verified Official Source', tone: 'verified', reviewFlag: false },
  unverified: { label: 'Unverified — Check Official Portal', tone: 'warn', reviewFlag: true },
  stale: { label: 'Stale — Refresh Required', tone: 'warn', reviewFlag: true },
  unavailable: { label: 'Source Unavailable', tone: 'error', reviewFlag: true },
  conflicting: { label: 'Conflicting Records — Flagged', tone: 'error', reviewFlag: true },
  superseded: { label: 'Superseded Version', tone: 'muted', reviewFlag: true },
  incomplete: { label: 'Incomplete Record — Missing Fields', tone: 'warn', reviewFlag: true },
});

export const RECORD_ORIGIN_META = Object.freeze({
  official_published: {
    label: 'Published Official Source',
    shortLabel: 'Official source',
    isOfficial: true,
    note: 'Derived from a linked government/authority publication with recorded verification metadata.',
  },
  general_guidance: {
    label: 'General Civic Guidance',
    shortLabel: 'Guidance only',
    isOfficial: false,
    note: 'Plain-language orientation. Not a legal determination or project-specific order.',
  },
  user_entered: {
    label: 'User-Entered Note / Record (Not Official Status)',
    shortLabel: 'User-entered',
    isOfficial: false,
    note: 'Logged locally by the resident for personal tracking. Never represents official confirmation.',
  },
});

export const GUIDED_JOURNEY_STEPS = Object.freeze([
  {
    id: 'step-jurisdiction',
    order: 1,
    title: 'Confirm which authority & rule layer applies',
    plainLanguage:
      'Slum rehabilitation rules differ by state, city, and project. Separate National guidelines, State acts, District revenue orders, Municipal notices, and Agency/project circulars before comparing entitlements.',
    sourceType: 'general_guidance',
    evidenceHint: 'Check the letterhead and project code on the notice you received.',
  },
  {
    id: 'step-notice',
    order: 2,
    title: 'Log the official notice, publication date & source version',
    plainLanguage:
      'Record the notice reference (masked for safety), issuing authority, publication date, effective date, and official URL. Flag older versions if an amendment or corrigendum was issued.',
    sourceType: 'official_published',
    evidenceHint: 'Keep track of superseded notices instead of deleting them so you can prove timeline changes.',
  },
  {
    id: 'step-milestones',
    order: 3,
    title: 'Track rehabilitation milestones without assuming approvals',
    plainLanguage:
      'Compare published project stages—survey/enumeration, Annexure eligibility list, Letter of Intent (LOI), vacating notice, transit accommodation/rent order, construction, and permanent allotment—against official proof.',
    sourceType: 'general_guidance',
    evidenceHint: 'Mark missing confirmations as "Unverified" rather than relying on informal verbal promises.',
  },
  {
    id: 'step-transit-rent',
    order: 4,
    title: 'Reconcile transit-rent orders with your personal payment log',
    plainLanguage:
      'Transit rent is paid according to the applicable project order or agreement. Log each payment month privately as a user-entered note and compare it with any officially published disbursement confirmation.',
    sourceType: 'user_entered',
    evidenceHint: 'Never enter bank account numbers, IFSC, or UPI IDs—only record the month, status, and masked receipt reference.',
  },
  {
    id: 'step-grievance',
    order: 5,
    title: 'Identify grievance ownership & escalate in writing',
    plainLanguage:
      'If a notice conflicts, rent is delayed, or a name is missing from a published list, check which office owns that stage first (Project Cell, Cooperative Society/Developer desk, Competent Authority, Appellate Committee, or State/National Grievance portal).',
    sourceType: 'general_guidance',
    evidenceHint: 'Save the written acknowledgement number and date after every submission.',
  },
  {
    id: 'step-export',
    order: 6,
    title: 'Review redactions & print/export your neutral evidence summary',
    plainLanguage:
      'Before printing or sharing with a legal-aid clinic, housing society, or authority desk, confirm all sensitive identifiers are masked and user-entered notes remain clearly separated from official records.',
    sourceType: 'general_guidance',
    evidenceHint: 'Use the printable view or download a redacted text/JSON packet.',
  },
]);

export const EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'ev-notice-copy',
    label: 'Published project notice or circular copy (with date & letterhead)',
    required: true,
    stage: 'Notice & Source',
    plainTip: 'Confirms which authority issued the instruction and whether it is still current.',
  },
  {
    id: 'ev-annexure-ref',
    label: 'Published eligibility list / Annexure reference (masked unit code only)',
    required: true,
    stage: 'Eligibility & Survey',
    plainTip: 'Avoid posting full public lists or other residents\' names in shared notes.',
  },
  {
    id: 'ev-transit-order',
    label: 'Applicable transit-rent order, agreement schedule, or amendment circular',
    required: true,
    stage: 'Transit Rent',
    plainTip: 'Used to compare expected payment periods against actual receipts.',
  },
  {
    id: 'ev-acknowledgement',
    label: 'Written grievance or discrepancy request acknowledgement receipt',
    required: true,
    stage: 'Grievance',
    plainTip: 'Keep the inward stamp date and docket reference; redact personal phone/email before sharing.',
  },
  {
    id: 'ev-vacating-memo',
    label: 'Signed handover or vacating date memo (if already shifted to transit)',
    required: false,
    stage: 'Milestone',
    plainTip: 'Optional until shifting occurs; helpful to confirm when transit-rent eligibility started under the order.',
  },
  {
    id: 'ev-amendment-copy',
    label: 'Earlier notice version or corrigendum copy (when rules conflict)',
    required: false,
    stage: 'Notice & Source',
    plainTip: 'Helpful for demonstrating superseded or conflicting published terms.',
  },
  {
    id: 'ev-site-photo-note',
    label: 'Dated non-identifying note of project notice board display',
    required: false,
    stage: 'Milestone',
    plainTip: 'Do not photograph residents\' identity documents or private interiors.',
  },
]);

export const OFFICIAL_GLOSSARY = Object.freeze([
  {
    term: 'Annexure-II (Eligibility List)',
    plainMeaning: 'A published list prepared by the competent authority recording which surveyed structures/households meet the notified cut-off rules. Being absent from a draft list may allow a verification appeal—always confirm the current official rule.',
  },
  {
    term: 'Cut-off Date',
    plainMeaning: 'The government-notified date on or before which residence/structure proof is assessed under a specific state or city scheme. Cut-off dates vary by state and resolution.',
  },
  {
    term: 'Letter of Intent (LOI)',
    plainMeaning: 'A conditional project permission issued by the rehabilitation authority setting out scheme obligations. An LOI alone does not guarantee completion date or allotment handover.',
  },
  {
    term: 'Transit Accommodation / Transit Rent',
    plainMeaning: 'Temporary housing or a periodic monetary rent allowance provided under the project agreement/order while permanent rehabilitation units are constructed.',
  },
  {
    term: 'Corrigendum / Superseding Circular',
    plainMeaning: 'An official amendment that modifies or replaces an earlier notice. Always compare publication and effective dates before relying on an older copy.',
  },
  {
    term: 'Grievance Redressal Committee (GRC)',
    plainMeaning: 'A notified administrative body or officer designated to hear disputes over eligibility, transit rent delays, or allotment discrepancies under the applicable state act.',
  },
  {
    term: 'User-Entered vs. Official Status',
    plainMeaning: 'Notes and payment logs typed by a resident help track personal follow-up, but only a published order or signed authority communication counts as official confirmation.',
  },
]);

export const GRIEVANCE_OWNERSHIP_MATRIX = Object.freeze([
  {
    stage: 'Survey / Draft List Missing Entry',
    primaryOwner: 'Competent Authority / Survey Cell',
    jurisdiction: 'agency',
    escalationOwner: 'Appellate / Grievance Redressal Committee (State Act)',
    officialPortal: 'https://sra.gov.in/',
    expectedEvidence: 'Published draft reference, masked structure code, proof checklist prescribed by the notice.',
    statusNote: 'Exact filing windows must be verified from the current project notice.',
  },
  {
    stage: 'Delayed or Disputed Transit Rent',
    primaryOwner: 'Project Rehabilitation Cell / Rent Monitoring Desk',
    jurisdiction: 'agency',
    escalationOwner: 'Chief Executive / Grievance Redressal Committee',
    officialPortal: 'https://sra.gov.in/',
    expectedEvidence: 'Applicable rent order, vacating/handover date reference, written calculation request.',
    statusNote: 'Civic Help Setu does not verify live disbursements or calculate statutory interest.',
  },
  {
    stage: 'Conflicting Municipal / Ward Notice',
    primaryOwner: 'Municipal Ward Office / ULB Housing Desk',
    jurisdiction: 'municipal',
    escalationOwner: 'District Collector / Municipal Commissioner Grievance Cell',
    officialPortal: 'https://pmay-urban.gov.in/',
    expectedEvidence: 'Copies of both conflicting notices showing publication dates and issuing offices.',
    statusNote: 'Do not merge municipal circulars with unrelated state scheme orders.',
  },
  {
    stage: 'Land Record / Boundary Discrepancy',
    primaryOwner: 'District Revenue / Land Records Competent Authority',
    jurisdiction: 'district',
    escalationOwner: 'District Collector Appellate Desk',
    officialPortal: 'https://pgportal.gov.in/',
    expectedEvidence: 'Masked survey reference, notice date, written discrepancy summary.',
    statusNote: 'Property title and ownership cannot be determined on this platform.',
  },
  {
    stage: 'Unresolved Systemic Delay / Escalation',
    primaryOwner: 'State Housing / Urban Development Nodal Officer',
    jurisdiction: 'state',
    escalationOwner: 'CPGRAMS (Union/State Routing Portal)',
    officialPortal: 'https://pgportal.gov.in/',
    expectedEvidence: 'Previous acknowledgement docket numbers, chronology export, redacted summary.',
    statusNote: 'Check portal routing eligibility before submitting an escalation.',
  },
]);

export const MILESTONE_STAGES = Object.freeze([
  { id: 'ms-survey', order: 1, label: 'Survey & Enumeration' },
  { id: 'ms-eligibility', order: 2, label: 'Eligibility List (Draft / Final)' },
  { id: 'ms-loi', order: 3, label: 'Project Approval / LOI' },
  { id: 'ms-vacate', order: 4, label: 'Vacating Notice & Handover' },
  { id: 'ms-transit', order: 5, label: 'Transit Housing / Rent Period' },
  { id: 'ms-construction', order: 6, label: 'Rehab Building Construction' },
  { id: 'ms-allotment', order: 7, label: 'Permanent Allotment & Possession' },
]);

/**
 * Strictly synthetic, non-PII seed records illustrating all required states:
 * active verified, stale, superseded, conflicting, incomplete, unavailable, and user-entered.
 */
export const SAMPLE_NOTICE_RECORDS = Object.freeze([
  {
    id: 'ntc-agency-001',
    noticeRef: 'DEMO-SRA/PROJ-EAST/TR/2026/104',
    title: 'Sample Transit-Rent Payment Schedule & Grievance Desk Circular (Illustrative)',
    projectCode: 'DEMO-WARD-E14',
    unitRef: 'TENEMENT-B12-04',
    issuingAuthority: 'Slum Rehabilitation Authority — Project Monitoring Cell (Illustrative Record)',
    jurisdiction: 'agency',
    recordOrigin: 'official_published',
    sourceUrl: 'https://sra.gov.in/',
    publicationDate: '2026-10-15',
    effectiveDate: '2026-11-01',
    lastVerifiedAt: '2026-12-10',
    verificationStatus: 'verified',
    version: '2.0',
    summary:
      'Illustrative project circular showing how an agency-specific transit-rent schedule and grievance desk notice should be tracked separately from general housing policy. Verify actual amounts and schedules directly on the official authority portal.',
    grievanceOwner: 'Project Rehabilitation Cell — Rent Monitoring Desk',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-04-10',
        status: 'superseded',
        summary: 'Initial illustrative schedule superseded by revised grievance escalation instructions.',
        sourceUrl: 'https://sra.gov.in/',
      },
      {
        version: '2.0',
        date: '2026-10-15',
        status: 'current',
        summary: 'Updated written acknowledgement procedure; prior version preserved for audit trail.',
        sourceUrl: 'https://sra.gov.in/',
      },
    ],
    milestones: [
      { stageId: 'ms-survey', status: 'confirmed_sample', date: '2025-11-12', origin: 'official_published', note: 'Illustrative published survey date.' },
      { stageId: 'ms-eligibility', status: 'confirmed_sample', date: '2026-02-20', origin: 'official_published', note: 'Illustrative Annexure reference published.' },
      { stageId: 'ms-loi', status: 'confirmed_sample', date: '2026-06-05', origin: 'official_published', note: 'Illustrative LOI issued.' },
      { stageId: 'ms-vacate', status: 'pending_verification', date: '', origin: 'user_entered', note: 'Resident note: confirm signed handover date before relying on start period.' },
      { stageId: 'ms-transit', status: 'in_progress_unverified', date: '2026-11-01', origin: 'user_entered', note: 'Log each month in the Transit-Rent Ledger; do not assume payment cleared.' },
      { stageId: 'ms-construction', status: 'not_published', date: '', origin: 'general_guidance', note: 'No verified milestone date recorded.' },
      { stageId: 'ms-allotment', status: 'not_published', date: '', origin: 'general_guidance', note: 'No verified allotment date recorded.' },
    ],
    transitRentEntries: [
      {
        id: 'rent-001',
        period: '2026-11',
        orderRef: 'DEMO-SRA/PROJ-EAST/TR/2026/104',
        amountNote: 'Per applicable project order (not hardcoded here)',
        status: 'official_confirmed_sample',
        origin: 'official_published',
        receiptRef: 'DEMO-RCPT-2611',
        loggedDate: '2026-11-18',
        note: 'Illustrative officially confirmed disbursement record.',
      },
      {
        id: 'rent-002',
        period: '2026-12',
        orderRef: 'DEMO-SRA/PROJ-EAST/TR/2026/104',
        amountNote: 'Pending written confirmation',
        status: 'user_reported_delayed',
        origin: 'user_entered',
        receiptRef: '',
        loggedDate: '2026-12-20',
        note: 'User-entered reminder: cheque/transfer confirmation not yet received.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rev-001',
        timestamp: '2026-12-10T10:00:00.000Z',
        actorRole: 'reviewer',
        note: 'Synthetic example verified against official domain rule (sra.gov.in). Real project circular URL must be linked before production use.',
      },
    ],
    changeHistory: [
      {
        id: 'chg-001',
        timestamp: '2026-10-15T09:00:00.000Z',
        actorRole: 'reviewer',
        action: 'record_amended',
        summary: 'Published v2.0 superseding v1.0 schedule notice.',
      },
      {
        id: 'chg-002',
        timestamp: '2026-12-20T14:30:00.000Z',
        actorRole: 'resident',
        action: 'rent_entry_logged',
        summary: 'Logged user-entered pending status for period 2026-12 (not official status).',
      },
    ],
  },
  {
    id: 'ntc-agency-001-v1',
    noticeRef: 'DEMO-SRA/PROJ-EAST/TR/2026/042',
    title: 'Prior Transit-Rent Schedule Circular (Superseded Illustrative Version)',
    projectCode: 'DEMO-WARD-E14',
    unitRef: 'TENEMENT-B12-04',
    issuingAuthority: 'Slum Rehabilitation Authority — Project Monitoring Cell (Illustrative Record)',
    jurisdiction: 'agency',
    recordOrigin: 'official_published',
    sourceUrl: 'https://sra.gov.in/',
    publicationDate: '2026-04-10',
    effectiveDate: '2026-04-15',
    lastVerifiedAt: '2026-05-01',
    verificationStatus: 'superseded',
    supersededById: 'ntc-agency-001',
    version: '1.0',
    summary:
      'Preserved older version kept strictly for amendment comparison. Do not use superseded notices as the current official instruction.',
    grievanceOwner: 'Project Rehabilitation Cell — Rent Monitoring Desk',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-04-10',
        status: 'superseded',
        summary: 'Superseded by DEMO-SRA/PROJ-EAST/TR/2026/104 (v2.0).',
        sourceUrl: 'https://sra.gov.in/',
      },
    ],
    milestones: [],
    transitRentEntries: [],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'chg-sup-001',
        timestamp: '2026-10-15T09:05:00.000Z',
        actorRole: 'reviewer',
        action: 'status_flagged',
        summary: 'Marked superseded following publication of v2.0 circular.',
      },
    ],
  },
  {
    id: 'ntc-national-002',
    noticeRef: 'DEMO-MOHUA/PMAY-U/GUIDE/2025/11',
    title: 'National Urban Housing Mission Operational Guidelines (Reference Layer)',
    projectCode: 'NATIONAL-POLICY',
    unitRef: '',
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    jurisdiction: 'national',
    recordOrigin: 'official_published',
    sourceUrl: 'https://pmay-urban.gov.in/',
    publicationDate: '2025-07-01',
    effectiveDate: '2025-07-01',
    lastVerifiedAt: '2026-06-15',
    verificationStatus: 'verified',
    version: '1.0',
    summary:
      'National framework reference layer only. Deliberately stale (>90 days since last verification) to demonstrate automated freshness warning and reviewer refresh workflow.',
    grievanceOwner: 'State / ULB Nodal Officer (via CPGRAMS for escalation)',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2025-07-01',
        status: 'current',
        summary: 'Baseline reference guidelines; needs freshness re-check.',
        sourceUrl: 'https://pmay-urban.gov.in/',
      },
    ],
    milestones: [],
    transitRentEntries: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'ntc-municipal-003',
    noticeRef: 'DEMO-ULB/WARD-W09/VAC/2026/077',
    title: 'Municipal Ward Enumeration Notice (Conflicting Date Example)',
    projectCode: 'DEMO-WARD-W09',
    unitRef: 'HUTMENT-C03-11',
    issuingAuthority: 'Municipal Corporation — Ward Housing Office (Illustrative Record)',
    jurisdiction: 'municipal',
    recordOrigin: 'official_published',
    sourceUrl: 'https://mohua.gov.in/',
    publicationDate: '2026-11-18',
    effectiveDate: '2026-11-20',
    lastVerifiedAt: '2026-12-01',
    verificationStatus: 'conflicting',
    conflictDetails:
      'Two displayed ward notices list different survey inspection dates. Confirm with the issuing municipal ward desk before relying on either date.',
    version: '1.1',
    summary:
      'Demonstrates conflict flagging when two overlapping notices report mismatched effective or inspection dates.',
    grievanceOwner: 'Municipal Ward Office / ULB Housing Desk',
    amendmentHistory: [
      {
        version: '1.0',
        date: '2026-11-05',
        status: 'conflicting',
        summary: 'Initial display notice with earlier date.',
        sourceUrl: 'https://mohua.gov.in/',
      },
      {
        version: '1.1',
        date: '2026-11-18',
        status: 'conflicting',
        summary: 'Conflicting revised date posted without explicit superseding order.',
        sourceUrl: 'https://mohua.gov.in/',
      },
    ],
    milestones: [],
    transitRentEntries: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'ntc-district-004',
    noticeRef: 'DEMO-DIST/REV/2026/219',
    title: 'District Land Verification Portal Link (Source Temporarily Unavailable)',
    projectCode: 'DEMO-DIST-04',
    unitRef: '',
    issuingAuthority: 'District Collectorate Revenue Branch (Illustrative Record)',
    jurisdiction: 'district',
    recordOrigin: 'official_published',
    sourceUrl: '',
    publicationDate: '2026-11-01',
    effectiveDate: '',
    lastVerifiedAt: '2026-11-05',
    verificationStatus: 'unavailable',
    version: '1.0',
    summary:
      'Demonstrates honest unavailable/incomplete labelling when an official URL or effective date has not yet been published or cannot be reached.',
    grievanceOwner: 'District Revenue / Competent Authority',
    amendmentHistory: [],
    milestones: [],
    transitRentEntries: [],
    reviewerNotes: [],
    changeHistory: [],
  },
]);

/**
 * Multilingual-ready message catalog (EN complete, HI and MR key-aligned starter labels
 * ready for community-verified translation expansion).
 */
export const UI_MESSAGES = Object.freeze({
  en: {
    langName: 'English',
    kicker: 'Independent Civic Information • Slum Rehabilitation & Transit Rent',
    pageTitle: 'Slum Rehabilitation Transit Rent Payment & Notice Tracker',
    pageLead:
      'Track official notices, rehabilitation milestones, transit-rent payment logs, source amendments, and grievance ownership—keeping user-entered notes clearly separated from official records and protecting your identity.',
    tabJourney: '1. Guided Journey & Checklist',
    tabNotices: '2. Notices, Sources & Amendments',
    tabRent: '3. Transit-Rent Ledger & Milestones',
    tabGrievance: '4. Grievance Ownership & Glossary',
    tabAudit: '5. Reviewer Notes & Audit History',
    tabExport: '6. Printable Summary & Export',
    offlineBanner: 'You appear to be offline. Drafts and local records remain available in this browser; external official links require connectivity.',
    emptyNoticeState: 'No notices match the selected jurisdiction or filter. Switch filters or log a new notice record below.',
    retryLabel: 'Retry checking workspace state',
    loadingLabel: 'Loading tracker records…',
    printButton: 'Print Redacted Summary',
    resetDraftButton: 'Reset Local Demo Data',
  },
  hi: {
    langName: 'हिन्दी (Hindi)',
    kicker: 'स्वतंत्र नागरिक जानकारी • झुग्गी पुनर्वास एवं ट्रांजिट किराया',
    pageTitle: 'झुग्गी पुनर्वास ट्रांजिट किराया भुगतान और नोटिस ट्रैकर',
    pageLead:
      'आधिकारिक नोटिस, पुनर्वास चरण, ट्रांजिट किराया रिकॉर्ड, स्रोत संशोधन और शिकायत स्वामित्व को व्यवस्थित करें। उपयोगकर्ता द्वारा दर्ज नोट्स कभी भी आधिकारिक स्थिति नहीं हैं।',
    tabJourney: '1. मार्गदर्शित यात्रा और चेकलिस्ट',
    tabNotices: '2. नोटिस, स्रोत और संशोधन',
    tabRent: '3. ट्रांजिट किराया खाता और चरण',
    tabGrievance: '4. शिकायत स्वामित्व और शब्दावली',
    tabAudit: '5. समीक्षक नोट्स और ऑडिट इतिहास',
    tabExport: '6. प्रिंट योग्य सारांश और निर्यात',
    offlineBanner: 'आप ऑफ़लाइन प्रतीत होते हैं। ड्राफ्ट इस ब्राउज़र में उपलब्ध हैं; बाहरी सरकारी लिंक के लिए इंटरनेट आवश्यक है।',
    emptyNoticeState: 'चयनित अधिकार क्षेत्र या फ़िल्टर से कोई नोटिस मेल नहीं खाता। फ़िल्टर बदलें या नया रिकॉर्ड जोड़ें।',
    retryLabel: 'पुनः प्रयास करें',
    loadingLabel: 'ट्रैकर रिकॉर्ड लोड हो रहे हैं…',
    printButton: 'गोपनीयता-सुरक्षित सारांश प्रिंट करें',
    resetDraftButton: 'स्थानीय डेमो डेटा रीसेट करें',
  },
  mr: {
    langName: 'मराठी (Marathi)',
    kicker: 'स्वतंत्र नागरी माहिती • झोपडपट्टी पुनर्वसन व संक्रमण भाडे',
    pageTitle: 'झोपडपट्टी पुनर्वसन संक्रमण भाडे भरणा आणि नोटीस ट्रॅकर',
    pageLead:
      'अधिकृत नोटिसा, पुनर्वसन टप्पे, संक्रमण भाडे नोंदी, स्रोत दुरुस्त्या आणि तक्रार निवारण जबाबदारी व्यवस्थित ट्रॅक करा. वापरकर्त्याने नोंदवलेल्या टिपा अधिकृत स्थिती नसतात.',
    tabJourney: '1. मार्गदर्शित प्रवास व तपासणी यादी',
    tabNotices: '2. नोटिसा, स्रोत आणि दुरुस्त्या',
    tabRent: '3. संक्रमण भाडे नोंद आणि टप्पे',
    tabGrievance: '4. तक्रार जबाबदारी आणि शब्दकोश',
    tabAudit: '5. समीक्षक टिपा आणि ऑडिट इतिहास',
    tabExport: '6. छापण्यायोग्य सारांश आणि निर्यात',
    offlineBanner: 'तुम्ही ऑफलाइन आहात. मसुदे या ब्राउझरमध्ये उपलब्ध आहेत; अधिकृत सरकारी लिंकसाठी इंटरनेट आवश्यक आहे.',
    emptyNoticeState: 'निवडलेल्या अधिकारक्षेत्रात कोणतीही नोटीस आढळली नाही. फिल्टर बदला किंवा नवीन नोंद जोडा.',
    retryLabel: 'पुन्हा प्रयत्न करा',
    loadingLabel: 'नोंदी लोड होत आहेत…',
    printButton: 'गोपनीयता-सुरक्षित सारांश छापा',
    resetDraftButton: 'स्थानिक डेमो डेटा रीसेट करा',
  },
});

export function getUiText(locale, key) {
  const bundle = UI_MESSAGES[locale] || UI_MESSAGES.en;
  return bundle[key] || UI_MESSAGES.en[key] || key;
}
