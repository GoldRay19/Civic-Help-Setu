/**
 * @file catalog.js
 * @description Strictly separated authoritative reference metadata and editorial
 * explanations/examples for Issue #6217:
 * "Apprenticeship Establishment Compliance and Training Record Verification Navigator".
 *
 * GOVERNANCE RULES:
 * - Every government-facing claim lives in `AUTHORITATIVE_SOURCE_RECORDS` or carries
 *   explicit `jurisdiction`, `sourceUrl`, `effectiveDate`, `publicationDate`, and
 *   `lastVerifiedDate` fields.
 * - Editorial explanations and worked examples live separately in `EDITORIAL_GUIDES`
 *   and are tagged `recordKind: 'editorial_example'`, `isEditorialExample: true`.
 * - Never fabricate notification numbers, helpline numbers, stipend rupee amounts,
 *   SLA deadlines, or live government portal status. Where exact values vary by
 *   notification, explicitly instruct readers to confirm on the official portal.
 * - Official URLs are restricted to HTTPS `.gov.in` and `.nic.in` domains.
 */

export const CATALOG_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-26';
export const DEFAULT_STALE_THRESHOLD_DAYS = 180;

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'www.apprenticeshipindia.gov.in',
  'apprenticeshipindia.gov.in',
  'nats.education.gov.in',
  'dgt.gov.in',
  'www.msde.gov.in',
  'msde.gov.in',
  'www.indiacode.nic.in',
  'indiacode.nic.in',
  'pgportal.gov.in',
  'www.skillindiadigital.gov.in',
  'skillindiadigital.gov.in',
  'rdsdemaharashtra.dgt.gov.in',
  'grievanceredressal.dvet.gov.in',
  'mahaswayam.gov.in',
  'rdsdekarnataka.dgt.gov.in',
  'www.rdsdetamilnadu.dgt.gov.in',
  'rdsdeuttarpradesh.dgt.gov.in',
  'sewayojan.up.nic.in',
  'education.gov.in',
  'www.education.gov.in',
]);

export const JURISDICTIONS = Object.freeze([
  {
    code: 'IN',
    label: 'India (Central Baseline)',
    statutoryAuthority: 'Directorate General of Training (DGT) / MSDE & MoE (BOAT / BOPT)',
    grievancePortal: 'https://pgportal.gov.in/',
    regionalDeskUrl: 'https://www.msde.gov.in/',
    regionalDeskLabel: 'MSDE Official Portal & RDSDE Directory',
    notes:
      'Central baseline under the Apprentices Act, 1961 and Apprenticeship Rules, 1992. State-specific administrative offices handle regional supervision.',
  },
  {
    code: 'MH',
    label: 'Maharashtra',
    statutoryAuthority: 'RDSDE Maharashtra (Mumbai) / DVET Maharashtra / BOAT Western Region',
    grievancePortal: 'https://grievanceredressal.dvet.gov.in/',
    regionalDeskUrl: 'https://rdsdemaharashtra.dgt.gov.in/',
    regionalDeskLabel: 'RDSDE Maharashtra Portal',
    notes:
      'Confirm whether the contract is registered on central NAPS/NATS portals or a Maharashtra state-linked programme (DVET/Mahaswayam) before filing a grievance.',
  },
  {
    code: 'TN',
    label: 'Tamil Nadu',
    statutoryAuthority: 'RDSDE Tamil Nadu (Chennai) / BOAT Southern Region',
    grievancePortal: 'https://pgportal.gov.in/',
    regionalDeskUrl: 'https://www.rdsdetamilnadu.dgt.gov.in/',
    regionalDeskLabel: 'RDSDE Tamil Nadu Portal',
    notes:
      'Trade apprentices route through NAPS / RDSDE Tamil Nadu; Graduate and Technician apprentices route through NATS (Southern Region).',
  },
  {
    code: 'KA',
    label: 'Karnataka',
    statutoryAuthority: 'RDSDE Karnataka (Bengaluru) / BOAT Southern Region',
    grievancePortal: 'https://pgportal.gov.in/',
    regionalDeskUrl: 'https://rdsdekarnataka.dgt.gov.in/',
    regionalDeskLabel: 'RDSDE Karnataka Portal',
    notes:
      'Verify contract registration and attendance approval with RDSDE Karnataka (for NAPS) or the regional BOAT office (for NATS).',
  },
  {
    code: 'UP',
    label: 'Uttar Pradesh',
    statutoryAuthority: 'RDSDE Uttar Pradesh (Kanpur) / BOAT Northern Region',
    grievancePortal: 'https://pgportal.gov.in/',
    regionalDeskUrl: 'https://rdsdeuttarpradesh.dgt.gov.in/',
    regionalDeskLabel: 'RDSDE Uttar Pradesh Portal',
    notes:
      'Separate statutory contract portals (NAPS/NATS) from state listing portals (Sewayojan). Always verify where the signed contract is registered.',
  },
]);

export const PATHWAYS = Object.freeze([
  {
    id: 'trade',
    label: 'Trade Apprenticeship (Designated & Optional)',
    portalName: 'Apprenticeship India (NAPS)',
    portalUrl: 'https://www.apprenticeshipindia.gov.in/',
    adminBody: 'Directorate General of Training (DGT), MSDE & RDSDE / SAA',
    certificateIssued: 'National Apprenticeship Certificate (NAC) or Optional Trade Certificate',
    eligibilitySummary:
      'Covers designated and optional trades registered under the Apprentices Act framework (including ITI and non-ITI pathways where notified). Confirm exact trade eligibility and duration on Apprenticeship India.',
    contractFlow: [
      'Establishment registers on Apprenticeship India and publishes an approved trade opportunity.',
      'Candidate completes profile, applies, and receives an apprenticeship contract offer.',
      'Candidate reviews and signs/accepts the contract electronically on the portal.',
      'Competent Apprenticeship Adviser (RDSDE / SAA) approves the contract where required by trade category.',
    ],
    assessmentBody: 'DGT / NCVET-aligned assessment body (AITT for designated trades; notified assessing body for optional trades).',
    keyDistinction:
      'Managed through Apprenticeship India (NAPS), NOT through the NATS higher-education portal.',
  },
  {
    id: 'graduate',
    label: 'Graduate Apprenticeship',
    portalName: 'National Apprenticeship Training Scheme (NATS 2.0)',
    portalUrl: 'https://nats.education.gov.in/',
    adminBody: 'Ministry of Education (MoE) through Regional BOAT / BOPT Boards',
    certificateIssued: 'Certificate of Proficiency (CoP)',
    eligibilitySummary:
      'Designed for degree-holding graduates in engineering, technology, or eligible general streams covered by notified NATS rules. Confirm current academic eligibility window directly on NATS 2.0.',
    contractFlow: [
      'Establishment registers under NATS 2.0 and notifies graduate training slots.',
      'Graduate registers on NATS 2.0 and applies to a registered establishment.',
      'Both parties execute the apprenticeship contract through the NATS 2.0 portal.',
      'Regional Board (BOAT / BOPT) reviews contract enrolment and training period records.',
    ],
    assessmentBody: 'Internal establishment training evaluation and regional BOAT/BOPT completion verification under NATS rules.',
    keyDistinction:
      'Uses NATS 2.0 and regional BOAT/BOPT Boards rather than Apprenticeship India (NAPS).',
  },
  {
    id: 'technician',
    label: 'Technician Apprenticeship (Diploma & Vocational)',
    portalName: 'National Apprenticeship Training Scheme (NATS 2.0)',
    portalUrl: 'https://nats.education.gov.in/',
    adminBody: 'Ministry of Education (MoE) through Regional BOAT / BOPT Boards',
    certificateIssued: 'Certificate of Proficiency (CoP)',
    eligibilitySummary:
      'Covers diploma holders (Technician) and eligible vocational certificate holders (Technician — Vocational) under notified rules. Verify discipline eligibility and training term on NATS 2.0.',
    contractFlow: [
      'Establishment registers technician/diploma training seats on NATS 2.0.',
      'Diploma or vocational candidate registers and receives an offer through the portal.',
      'Contract details (discipline, duration, stipend basis, training location) are signed digitally.',
      'Regional BOAT / BOPT Board validates contract registration and tracks completion status.',
    ],
    assessmentBody: 'Establishment competency evaluation and regional BOAT/BOPT records verification.',
    keyDistinction:
      'Distinct from ITI/designated trade NAPS contracts — diploma/vocational technician contracts sit on NATS 2.0.',
  },
]);

export const MILESTONE_STAGES = Object.freeze([
  { id: 'contract', label: 'Contract', order: 1 },
  { id: 'training', label: 'Training', order: 2 },
  { id: 'examination', label: 'Examination & Assessment', order: 3 },
  { id: 'completion', label: 'Completion & Certification', order: 4 },
]);

/**
 * AUTHORITATIVE SOURCE RECORDS
 * Strict separation: every entry represents a published legal/portal reference
 * with explicit provenance fields. Never mix editorial worked examples here.
 */
export const AUTHORITATIVE_SOURCE_RECORDS = Object.freeze([
  {
    id: 'src-act-1961-foundation',
    topic: 'establishment_registration',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'contract',
    title: 'Apprentices Act, 1961 — Statutory Framework & Contract Obligation',
    authority: 'Government of India — India Code Legislative Repository',
    summary:
      'Establishes the statutory obligation to execute a written apprenticeship contract between apprentice and establishment, register qualifying establishments, and oversee training through competent Apprenticeship Advisers or Boards.',
    verifiedRuleText:
      'Every apprenticeship engagement covered under the Act requires a registered contract specifying trade/discipline, training duration, and applicable terms under notified Apprenticeship Rules. Verify exact section text on India Code.',
    sourceUrl: 'https://www.indiacode.nic.in/',
    publicationDate: '1961-12-12',
    effectiveDate: '1962-03-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Baseline central statute; read together with subsequent amendments and Apprenticeship Rules.',
  },
  {
    id: 'src-naps-portal-workflow',
    topic: 'portal_workflow',
    conflictGroup: 'portal-track-split',
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade'],
    stage: 'contract',
    title: 'Apprenticeship India (NAPS) — Trade Establishment & Contract Workflow',
    authority: 'Directorate General of Training (DGT), MSDE',
    summary:
      'Designated and optional trade establishments register on Apprenticeship India to post opportunities, issue digital contracts, submit attendance, and initiate assessments.',
    verifiedRuleText:
      'Trade contracts, establishment linkage, attendance approvals, and assessment scheduling for designated and optional trades are managed exclusively via the Apprenticeship India portal.',
    sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
    publicationDate: '2023-08-01',
    effectiveDate: '2023-08-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Active portal workflow for NAPS / designated & optional trade contracts.',
  },
  {
    id: 'src-nats-portal-workflow',
    topic: 'portal_workflow',
    conflictGroup: 'portal-track-split',
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['graduate', 'technician'],
    stage: 'contract',
    title: 'NATS 2.0 Portal — Graduate & Technician Contract Workflow',
    authority: 'Ministry of Education (MoE) — BOAT / BOPT Regional Boards',
    summary:
      'Graduate, Technician (Diploma), and Technician (Vocational) apprenticeships are registered and monitored through the NATS 2.0 portal and regional BOAT/BOPT Boards.',
    verifiedRuleText:
      'Establishments engaging graduate or technician apprentices must use NATS 2.0 for enrolment, contract execution, monthly reporting, and Certificate of Proficiency (CoP) workflows.',
    sourceUrl: 'https://nats.education.gov.in/',
    publicationDate: '2024-01-15',
    effectiveDate: '2024-01-15',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Replaces legacy NATS workflows; confirm current portal notices directly on NATS 2.0.',
  },
  {
    id: 'src-stipend-current-basis',
    topic: 'stipend',
    conflictGroup: 'stipend-notification-basis',
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'training',
    title: 'Stipend Entitlement & DBT Disbursement Guidance',
    authority: 'Ministry of Skill Development and Entrepreneurship (MSDE)',
    summary:
      'Minimum stipend obligations are set by notified Apprenticeship Rules and scheme circulars. Do not rely on older flat-rate summaries without checking the currently effective gazette notification.',
    verifiedRuleText:
      'Establishments must pay stipend at or above the applicable statutory minimum notified for the trade/category and training year, with any government share routed under active scheme DBT guidelines. Exact current rupee bands must be confirmed on the official portal.',
    sourceUrl: 'https://www.msde.gov.in/',
    publicationDate: '2024-09-10',
    effectiveDate: '2024-09-10',
    lastVerifiedDate: '2026-12-26',
    status: 'conflicting',
    supersededBy: null,
    changeNote:
      'CONFLICT NOTICE: Secondary summaries mix percentage-of-minimum-wage rules and qualification-based revision tables from different dates. Verify the exact gazette notification applicable to your contract date.',
  },
  {
    id: 'src-stipend-legacy-circular',
    topic: 'stipend',
    conflictGroup: 'stipend-notification-basis',
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade'],
    stage: 'training',
    title: 'Historical Trade Stipend Circular Reference (Superseded)',
    authority: 'Directorate General of Training (DGT), MSDE',
    summary:
      'Earlier circular referenced historical pre-revision stipend schedules that have since been replaced by updated Apprenticeship Rules notifications.',
    verifiedRuleText:
      'Retained only for historical contract verification when reviewing older completed training periods. Do not use for new contracts without checking the superseding notification.',
    sourceUrl: 'https://dgt.gov.in/',
    publicationDate: '2019-09-25',
    effectiveDate: '2019-09-25',
    lastVerifiedDate: '2025-11-01',
    status: 'superseded',
    supersededBy: 'src-stipend-current-basis',
    changeNote: 'Superseded by later stipend guidance; retained solely for audit trail of older contracts.',
  },
  {
    id: 'src-attendance-leave-rules',
    topic: 'attendance',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'training',
    title: 'Attendance Recording, Hours of Work & Leave Tracking',
    authority: 'Directorate General of Training (DGT), MSDE',
    summary:
      'Published rules require establishments to maintain attendance records and approve monthly training attendance before stipend settlement and assessment eligibility checks.',
    verifiedRuleText:
      'Apprentices must ensure monthly attendance is recorded and verified on the applicable portal (Apprenticeship India or NATS 2.0). Exact leave entitlements and permissible absence limits follow the Apprenticeship Rules, 1992 and notified amendments.',
    sourceUrl: 'https://dgt.gov.in/',
    publicationDate: '2024-04-01',
    effectiveDate: '2024-04-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Cross-check establishment holiday calendar and portal attendance lock date.',
  },
  {
    id: 'src-assessment-certification-naps',
    topic: 'assessment',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade'],
    stage: 'examination',
    title: 'Trade Apprenticeship Assessment & NAC Certification',
    authority: 'Directorate General of Training (DGT) / Skill India Digital Hub',
    summary:
      'Completion of trade apprenticeship requires portal attendance completion, assessment registration, practical/theory evaluation, and certificate generation via DGT / SIDH.',
    verifiedRuleText:
      'Establishments must submit completion confirmation and sessional/practical marks where required so eligible apprentices can appear for notified assessment and receive their digital certificate.',
    sourceUrl: 'https://www.skillindiadigital.gov.in/',
    publicationDate: '2025-01-10',
    effectiveDate: '2025-01-10',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Digital credentials sync between Apprenticeship India and Skill India Digital Hub (SIDH).',
  },
  {
    id: 'src-assessment-cop-nats',
    topic: 'assessment',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['graduate', 'technician'],
    stage: 'completion',
    title: 'Graduate & Technician Certificate of Proficiency (CoP)',
    authority: 'Ministry of Education (MoE) — BOAT / BOPT',
    summary:
      'Graduate and Technician apprentices completing approved contracts receive a Certificate of Proficiency (CoP) through the NATS 2.0 / regional BOAT-BOPT workflow.',
    verifiedRuleText:
      'CoP issuance depends on contract completion confirmation by the establishment and regional Board record reconciliation on NATS 2.0.',
    sourceUrl: 'https://nats.education.gov.in/',
    publicationDate: '2024-08-15',
    effectiveDate: '2024-08-15',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Confirm regional Board verification steps inside your NATS 2.0 dashboard.',
  },
  {
    id: 'src-stale-state-advisory-note',
    topic: 'circular_tracking',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'MH',
    pathways: ['trade'],
    stage: 'contract',
    title: 'Maharashtra DVET / RDSDE Regional Apprenticeship Circular (Needs Re-Verification)',
    authority: 'DVET Maharashtra / RDSDE Maharashtra',
    summary:
      'Regional administrative notice describing state-linked establishment onboarding steps. Marked older than the freshness review threshold.',
    verifiedRuleText:
      'Check DVET Maharashtra grievance desk and RDSDE Maharashtra directly to confirm whether regional onboarding instructions have been amended since last verification.',
    sourceUrl: 'https://rdsdemaharashtra.dgt.gov.in/',
    publicationDate: '2024-02-10',
    effectiveDate: '2024-02-15',
    lastVerifiedDate: '2025-10-15',
    status: 'stale',
    supersededBy: null,
    changeNote: 'Review overdue: last verified more than 180 days ago. Verify live regional instructions.',
  },
  {
    id: 'src-tn-regional-desk',
    topic: 'grievance',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'TN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'completion',
    title: 'Tamil Nadu Regional Apprenticeship Supervision & Grievance Routing',
    authority: 'RDSDE Tamil Nadu (Chennai)',
    summary:
      'Regional point of contact information for unresolved trade apprenticeship contract, transfer, and record grievances in Tamil Nadu.',
    verifiedRuleText:
      'Keep written acknowledgement references from the establishment and portal ticket before escalating unresolved matters to RDSDE Tamil Nadu or CPGRAMS.',
    sourceUrl: 'https://www.rdsdetamilnadu.dgt.gov.in/',
    publicationDate: '2024-07-01',
    effectiveDate: '2024-07-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Confirm office desk details directly on the official RDSDE Tamil Nadu portal.',
  },
  {
    id: 'src-ka-regional-desk',
    topic: 'grievance',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'KA',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'completion',
    title: 'Karnataka Regional Apprenticeship Supervision & Grievance Routing',
    authority: 'RDSDE Karnataka (Bengaluru)',
    summary:
      'Regional directory reference for unresolved apprenticeship contract approvals, training transfers, and delayed assessment matters in Karnataka.',
    verifiedRuleText:
      'Use portal-level grievance options first, then approach the competent Regional Apprenticeship Adviser (RDSDE Karnataka) or regional BOAT office.',
    sourceUrl: 'https://rdsdekarnataka.dgt.gov.in/',
    publicationDate: '2024-07-01',
    effectiveDate: '2024-07-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Verify current submission instructions directly on the portal.',
  },
  {
    id: 'src-up-regional-desk',
    topic: 'grievance',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'UP',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'completion',
    title: 'Uttar Pradesh Regional Supervision & State Portal Distinction',
    authority: 'RDSDE Uttar Pradesh (Kanpur)',
    summary:
      'Distinguishes central statutory contract registration (NAPS/NATS) from state employment/listing notices (Sewayojan).',
    verifiedRuleText:
      'Escalations must go to the authority corresponding to the portal where the signed contract is registered — RDSDE Uttar Pradesh for NAPS or BOAT Northern Region for NATS.',
    sourceUrl: 'https://rdsdeuttarpradesh.dgt.gov.in/',
    publicationDate: '2024-07-12',
    effectiveDate: '2024-07-12',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Do not file central Act contract grievances on notice-listing portals alone.',
  },
  {
    id: 'src-cpgrams-escalation',
    topic: 'grievance',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'completion',
    title: 'CPGRAMS — Formal Public Grievance Escalation Route',
    authority: 'DARPG, Government of India',
    summary:
      'National grievance escalation portal when portal tickets, establishment communications, and regional Apprenticeship Adviser follow-ups remain unresolved.',
    verifiedRuleText:
      'Submit structured factual grievances quoting masked contract/ticket reference numbers and dates without uploading unnecessary bank credentials or identity scans on third-party tools.',
    sourceUrl: 'https://pgportal.gov.in/',
    publicationDate: '2024-03-01',
    effectiveDate: '2024-03-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Escalation channel only — try establishment & portal helpdesk first.',
  },
  {
    id: 'src-mh-dvet-grievance',
    topic: 'grievance',
    conflictGroup: null,
    recordKind: 'authoritative_rule',
    isEditorialExample: false,
    jurisdiction: 'MH',
    pathways: ['trade'],
    stage: 'completion',
    title: 'DVET Maharashtra Grievance Redressal Portal',
    authority: 'Directorate of Vocational Education & Training (DVET), Maharashtra',
    summary:
      'State-level grievance route for vocational and apprenticeship training matters administered through DVET Maharashtra.',
    verifiedRuleText:
      'Verify whether your contract falls under state DVET or central RDSDE supervision before filing. Keep the returned grievance acknowledgement number privately.',
    sourceUrl: 'https://grievanceredressal.dvet.gov.in/',
    publicationDate: '2024-06-01',
    effectiveDate: '2024-06-01',
    lastVerifiedDate: '2026-12-26',
    status: 'current',
    supersededBy: null,
    changeNote: 'Check portal availability directly before submitting.',
  },
]);

/**
 * EDITORIAL GUIDES & ILLUSTRATIVE EXAMPLES
 * Kept explicitly separate from `AUTHORITATIVE_SOURCE_RECORDS`.
 */
export const EDITORIAL_GUIDES = Object.freeze([
  {
    id: 'ed-stipend-example',
    topic: 'stipend',
    recordKind: 'editorial_example',
    isEditorialExample: true,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'training',
    title: 'Example: How to Verify a Monthly Stipend Calculation (Editorial Illustration)',
    authority: 'Civic Help Setu Editorial Team (Not an Official Rule)',
    summary:
      'Illustrative walkthrough showing what to compare when checking your own payslip or stipend statement — without assuming a fixed statutory rupee amount.',
    editorialBody:
      'Example checklist (invented scenario): Compare (1) your signed contract stipend clause, (2) approved attendance days for the month on the portal, (3) any written contract amendment effective date, and (4) payment credit date in your personal records. Never paste bank account numbers or IFSC codes into this navigator.',
    relatedSourceId: 'src-stipend-current-basis',
    sourceUrl: 'https://www.msde.gov.in/',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    status: 'editorial',
  },
  {
    id: 'ed-interruption-log-example',
    topic: 'interruption',
    recordKind: 'editorial_example',
    isEditorialExample: true,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'training',
    title: 'Example: Documenting a Training Interruption or Establishment Change',
    authority: 'Civic Help Setu Editorial Team (Not an Official Rule)',
    summary:
      'Plain-language editorial template showing how to keep a clean timeline if training pauses, shifts to another branch, or an establishment merges/closes.',
    editorialBody:
      'Record only neutral facts in your private folder: date of interruption notice, written reason (e.g. medical leave or establishment relocation), portal ticket date, masked acknowledgement reference (e.g. TRF-****-18), and expected resumption or transfer date confirmed by the competent Apprenticeship Adviser / Board.',
    relatedSourceId: 'src-act-1961-foundation',
    sourceUrl: 'https://dgt.gov.in/',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    status: 'editorial',
  },
  {
    id: 'ed-amendment-walkthrough',
    topic: 'amendment',
    recordKind: 'editorial_example',
    isEditorialExample: true,
    jurisdiction: 'IN',
    pathways: ['trade', 'graduate', 'technician'],
    stage: 'contract',
    title: 'Example: Checking a Contract Amendment Before Re-Signing',
    authority: 'Civic Help Setu Editorial Team (Not an Official Rule)',
    summary:
      'Editorial reminder of fields to compare side-by-side whenever an establishment proposes changing training location, duration, or stipend terms.',
    editorialBody:
      'Before accepting an amended contract online, compare old vs new trade/discipline name, training start and end dates, stipend clause, workplace unit, and supervisor role. Save a dated note of what changed and confirm the competent authority approves the amendment where required.',
    relatedSourceId: 'src-naps-portal-workflow',
    sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    status: 'editorial',
  },
]);

export const RECORDS_TO_RETAIN = Object.freeze([
  {
    id: 'rec-contract-copy',
    stage: 'contract',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Signed Apprenticeship Contract Summary / Reference',
    whyKeep: 'Confirms trade/discipline, training period, establishment name, and agreed stipend terms.',
    safeRetentionTip: 'Keep the official PDF offline in your private folder. In this tool, store only a masked reference.',
  },
  {
    id: 'rec-amendment-history',
    stage: 'contract',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Written Contract Amendment or Novation Confirmations',
    whyKeep: 'Proves exact effective dates if training duration, location, or establishment changed.',
    safeRetentionTip: 'Note the revision date and approving authority role; do not upload identity scans here.',
  },
  {
    id: 'rec-attendance-logs',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Monthly Approved Attendance Confirmations',
    whyKeep: 'Links stipend eligibility and assessment readiness to verified training days.',
    safeRetentionTip: 'Keep a simple month-by-month date log (e.g. "Oct 2026 — Approved").',
  },
  {
    id: 'rec-training-diary',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Training Diary / Work Module Sign-Offs',
    whyKeep: 'Demonstrates practical modules covered with your mentor or supervisor.',
    safeRetentionTip: 'Summarize completed module titles and sign-off dates; omit proprietary company secrets.',
  },
  {
    id: 'rec-stipend-dates',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Stipend Payment Date & Status Notes',
    whyKeep: 'Helps spot delayed months or missed government-share reconciliations early.',
    safeRetentionTip: 'Track payment month and "Received / Pending" status only — never bank account or IFSC.',
  },
  {
    id: 'rec-interruption-proof',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Authorized Break / Transfer Correspondence',
    whyKeep: 'Prevents unexplained gaps during training completion review or transfer approval.',
    safeRetentionTip: 'Keep neutral dates and portal ticket references; do not store raw medical files in browser tools.',
  },
  {
    id: 'rec-assessment-ack',
    stage: 'examination',
    pathways: ['trade'],
    title: 'Assessment Registration & Hall Ticket Acknowledgement',
    whyKeep: 'Documents exam eligibility, attempt date, and assessing body reference.',
    safeRetentionTip: 'Store only the masked assessment acknowledgement number and date locally.',
  },
  {
    id: 'rec-completion-cert',
    stage: 'completion',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Completion Confirmation & Final Certificate (NAC / CoP)',
    whyKeep: 'Primary proof of completed apprenticeship training from DGT/SIDH or BOAT/BOPT.',
    safeRetentionTip: 'Download from the official portal and verify details promptly for spelling/date mismatches.',
  },
]);

export const APPRENTICE_MILESTONES = Object.freeze([
  {
    id: 'ms-c1',
    stage: 'contract',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Confirm the correct official portal for your pathway',
    detail: 'Trade/optional → Apprenticeship India (NAPS). Graduate/Technician → NATS 2.0.',
    sourceId: 'src-naps-portal-workflow',
  },
  {
    id: 'ms-c2',
    stage: 'contract',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Verify establishment registration and contract terms before signing',
    detail: 'Check trade/discipline, training unit location, duration, and stipend clause.',
    sourceId: 'src-act-1961-foundation',
  },
  {
    id: 'ms-c3',
    stage: 'contract',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Record contract acceptance date and masked reference locally',
    detail: 'Save a non-sensitive masked ID so you can track approval status without re-sharing personal IDs.',
    sourceId: 'src-act-1961-foundation',
  },
  {
    id: 'ms-t1',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Track monthly attendance submission and establishment approval',
    detail: 'Follow up in writing before portal lock dates if attendance remains pending.',
    sourceId: 'src-attendance-leave-rules',
  },
  {
    id: 'ms-t2',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Reconcile monthly stipend status against contract terms',
    detail: 'Confirm current applicable rate on the official portal before raising a discrepancy query.',
    sourceId: 'src-stipend-current-basis',
  },
  {
    id: 'ms-t3',
    stage: 'training',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Log any training break, transfer, or contract amendment in writing',
    detail: 'Document effective date, reason, and competent authority acknowledgement.',
    sourceId: 'src-act-1961-foundation',
  },
  {
    id: 'ms-e1',
    stage: 'examination',
    pathways: ['trade'],
    title: 'Confirm assessment eligibility and practical/sessional mark submission',
    detail: 'Verify the establishment uploaded completion and sessional entries on Apprenticeship India.',
    sourceId: 'src-assessment-certification-naps',
  },
  {
    id: 'ms-e2',
    stage: 'examination',
    pathways: ['graduate', 'technician'],
    title: 'Verify completion evaluation with mentor and regional BOAT/BOPT tracker',
    detail: 'Confirm training period dates and evaluation records match your NATS 2.0 contract.',
    sourceId: 'src-assessment-cop-nats',
  },
  {
    id: 'ms-f1',
    stage: 'completion',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Download official certificate (NAC / CoP) and check accuracy',
    detail: 'Inspect name, trade/discipline, training dates, and establishment details immediately upon issue.',
    sourceId: 'src-assessment-certification-naps',
  },
  {
    id: 'ms-f2',
    stage: 'completion',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Raise portal correction or CPGRAMS escalation if certification is delayed',
    detail: 'Quote prior masked ticket dates and establishment confirmations when escalating.',
    sourceId: 'src-cpgrams-escalation',
  },
]);

export const EMPLOYER_COMPLIANCE_CHECKLIST = Object.freeze([
  {
    id: 'emp-1',
    category: 'Registration',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Maintain active establishment profile on the applicable statutory portal',
    detail: 'Use Apprenticeship India (NAPS) for trade apprentices and NATS 2.0 for graduate/technician seats.',
    sourceId: 'src-act-1961-foundation',
  },
  {
    id: 'emp-2',
    category: 'Contracts',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Execute written/digital apprenticeship contracts prior to training start',
    detail: 'Avoid informal verbal arrangements; ensure trade, duration, unit location, and stipend clause are accurate.',
    sourceId: 'src-act-1961-foundation',
  },
  {
    id: 'emp-3',
    category: 'Contracts',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Submit amendments or transfer/novation requests formally with written notice',
    detail: 'Never unilaterally alter training duration, location, or stipend terms outside the portal workflow.',
    sourceId: 'src-naps-portal-workflow',
  },
  {
    id: 'emp-4',
    category: 'Stipend & Attendance',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Approve monthly attendance records accurately and on time',
    detail: 'Unapproved attendance blocks stipend processing and creates downstream assessment delays.',
    sourceId: 'src-attendance-leave-rules',
  },
  {
    id: 'emp-5',
    category: 'Stipend & Attendance',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Pay at least the currently notified minimum stipend for the contract category',
    detail: 'Verify current gazette notifications directly on MSDE/DGT/NATS portals before each training cycle.',
    sourceId: 'src-stipend-current-basis',
  },
  {
    id: 'emp-6',
    category: 'Training Quality',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Assign a qualified mentor/supervisor and maintain practical training logs',
    detail: 'Ensure training syllabus aligns with the notified trade or engineering/diploma discipline.',
    sourceId: 'src-attendance-leave-rules',
  },
  {
    id: 'emp-7',
    category: 'Assessment & Completion',
    pathways: ['trade'],
    title: 'Submit completion status and practical/sessional marks for trade assessment',
    detail: 'Timely upload enables NAC assessment scheduling without penalizing the apprentice.',
    sourceId: 'src-assessment-certification-naps',
  },
  {
    id: 'emp-8',
    category: 'Assessment & Completion',
    pathways: ['graduate', 'technician'],
    title: 'Confirm contract completion on NATS 2.0 for CoP verification',
    detail: 'Respond promptly to BOAT/BOPT queries on dates or completion records.',
    sourceId: 'src-assessment-cop-nats',
  },
  {
    id: 'emp-9',
    category: 'Records & Grievances',
    pathways: ['trade', 'graduate', 'technician'],
    title: 'Designate an internal coordinator and issue written acknowledgements for queries',
    detail: 'Written acknowledgement dates help both parties resolve record discrepancies before escalation.',
    sourceId: 'src-cpgrams-escalation',
  },
]);

export const LIFECYCLE_SCENARIOS = Object.freeze([
  {
    id: 'contract_amendment',
    label: 'Contract Amendment',
    summary: 'Training duration, unit location, trade, or stipend terms are proposed for revision.',
    requiredChecks: [
      'Compare original contract values side-by-side against the proposed amendment text.',
      'Confirm the effective date of change is stated explicitly (not left blank or backdated silently).',
      'Verify both apprentice and establishment consent inside the official portal workflow.',
      'Confirm competent Apprenticeship Adviser / Board approval where required before relying on revised terms.',
      'Keep a masked acknowledgement reference and date of submission in your private log.',
    ],
    documentationTips: [
      'Do not accept verbal-only changes to stipend or training duration.',
      'If a proposed amendment conflicts with active rules, seek written clarification via RDSDE / BOAT.',
    ],
    escalationSourceId: 'src-naps-portal-workflow',
  },
  {
    id: 'training_transfer',
    label: 'Training Transfer / Establishment Change',
    summary: 'Apprentice shifts to a different establishment due to closure, merger, relocation, or approved transfer.',
    requiredChecks: [
      'Obtain written notice from the outgoing establishment stating the last approved training date.',
      'Record completed attendance months and pending stipend months up to the exit/transfer date.',
      'Verify whether the incoming establishment is registered on the same portal (NAPS vs NATS 2.0).',
      'Confirm formal contract novation/transfer or closure approval with the competent Apprenticeship Adviser / Board.',
      'Verify prior completed training credit is documented before signing a new training term.',
    ],
    documentationTips: [
      'If an establishment closes unexpectedly, save dated proof of communication before escalating to RDSDE/BOAT.',
      'Keep personal bank details and ID document scans out of browser-based notes.',
    ],
    escalationSourceId: 'src-act-1961-foundation',
  },
  {
    id: 'delayed_certification',
    label: 'Delayed Certification (NAC / CoP)',
    summary: 'Training has ended, yet the official certificate is pending or showing mismatched details.',
    requiredChecks: [
      'Confirm training completion date is marked complete by the establishment on the official portal.',
      'For Trade (NAPS): verify practical/sessional marks and assessment status synced with SIDH.',
      'For Graduate/Technician (NATS 2.0): verify regional BOAT/BOPT completion review status.',
      'Record the date of your first written follow-up ticket with the portal helpdesk.',
      'If unresolved after regional RDSDE/BOAT escalation, prepare a factual CPGRAMS filing with masked references.',
    ],
    documentationTips: [
      'Check spelling of name, trade, and training dates against your original contract before filing a correction.',
      'This navigator does not certify compliance or issue certificates — always confirm status on official portals.',
    ],
    escalationSourceId: 'src-cpgrams-escalation',
  },
]);

export const RECOVERY_STATES = Object.freeze({
  loading: {
    title: 'Loading apprenticeship guidance records…',
    guidance: 'Retrieving local catalog records and checking source freshness dates.',
  },
  empty: {
    title: 'No matching guidance records found',
    guidance:
      'Clear your search keywords or reset the pathway, jurisdiction, or record-status filters to view all published references.',
  },
  error: {
    title: 'Unable to load guidance records',
    guidance:
      'Retry loading the catalog. If the issue persists, visit the official portals directly: Apprenticeship India (apprenticeshipindia.gov.in) or NATS 2.0 (nats.education.gov.in).',
  },
  stale: {
    title: 'Some records require re-verification',
    guidance:
      'One or more cited records were last verified more than 180 days ago. Treat them as reference leads only and verify active circulars on the linked .gov.in portal.',
  },
  unavailable: {
    title: 'Official source feed unavailable in offline mode',
    guidance:
      'This navigator does not connect live to government servers. Use the local checklist and masked acknowledgement log offline, then verify rules on the official portal when online.',
  },
});

export function buildDefaultCatalog() {
  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    referenceDate: DEFAULT_REFERENCE_DATE,
    staleThresholdDays: DEFAULT_STALE_THRESHOLD_DAYS,
    jurisdictions: JURISDICTIONS,
    pathways: PATHWAYS,
    milestoneStages: MILESTONE_STAGES,
    authoritativeRecords: AUTHORITATIVE_SOURCE_RECORDS,
    editorialGuides: EDITORIAL_GUIDES,
    recordsToRetain: RECORDS_TO_RETAIN,
    apprenticeMilestones: APPRENTICE_MILESTONES,
    employerCompliance: EMPLOYER_COMPLIANCE_CHECKLIST,
    lifecycleScenarios: LIFECYCLE_SCENARIOS,
  };
}
