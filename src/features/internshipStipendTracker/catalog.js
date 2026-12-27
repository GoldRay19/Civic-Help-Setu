/**
 * Structured, versioned public source catalog, jurisdiction boundaries,
 * engagement-track separation, and plain-language workflow checklist for #6095.
 *
 * Every official URL below is drawn from authoritative Indian public/academic
 * portals already vetted inside this repository. No phone numbers, fees,
 * statutory deadlines, or eligibility determinations are fabricated.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-27';
export const DEFAULT_MAX_AGE_DAYS = 90;

export const JURISDICTIONS = Object.freeze({
  IN: {
    code: 'IN',
    label: 'National (Central Baseline)',
    boundaryLevel: 'national',
    note: 'Central portals and legislation baseline. Always confirm whether a state, university, or contract-specific authority applies separately.',
  },
  MH: {
    code: 'MH',
    label: 'Maharashtra',
    boundaryLevel: 'state',
    note: 'Maharashtra state grievance and regional directorate channels. Do not combine Maharashtra rules with another state’s checklist.',
  },
  KA: {
    code: 'KA',
    label: 'Karnataka',
    boundaryLevel: 'state',
    note: 'Karnataka higher-education and regional apprenticeship channels. Verify applicability to your institution or establishment.',
  },
  TN: {
    code: 'TN',
    label: 'Tamil Nadu',
    boundaryLevel: 'state',
    note: 'Tamil Nadu state portal and regional apprenticeship channels. Verify whether your placement falls under a central or state authority.',
  },
  UP: {
    code: 'UP',
    label: 'Uttar Pradesh',
    boundaryLevel: 'state',
    note: 'Uttar Pradesh state grievance and regional directorate channels. Listing portals differ from statutory grievance portals.',
  },
  DL: {
    code: 'DL',
    label: 'Delhi (NCT)',
    boundaryLevel: 'state',
    note: 'NCT of Delhi public grievance and higher-education channels. Central universities or private firms may follow different routes.',
  },
  UNSPECIFIED: {
    code: 'UNSPECIFIED',
    label: 'Unsure / Verify jurisdiction first',
    boundaryLevel: 'unverified',
    note: 'Jurisdiction is not confirmed yet. Showing national reference starting points only — confirm the exact authority before escalating.',
  },
});

export const ENGAGEMENT_TRACKS = Object.freeze({
  academic_internship: {
    id: 'academic_internship',
    label: 'Academic / College-Linked Internship',
    shortLabel: 'Academic Internship',
    scopeNote:
      'Placements coordinated through a university, college, or placement cell. Institution grievance policies and UGC student redressal channels may be relevant starting points.',
  },
  direct_private_internship: {
    id: 'direct_private_internship',
    label: 'Direct / Private Employer Internship',
    shortLabel: 'Private Employer',
    scopeNote:
      'Direct written agreements with a private organisation or host. Published labour/legal-aid portals help you verify process; this tool cannot decide employment classification or entitlement.',
  },
  registered_apprenticeship: {
    id: 'registered_apprenticeship',
    label: 'Registered Apprenticeship (NAPS / NATS)',
    shortLabel: 'Registered Apprenticeship',
    scopeNote:
      'Contracts formally registered on Apprenticeship India (NAPS) or the NATS portal. Rules and grievance desks differ from unregistered internships.',
  },
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'superseded',
  'incomplete',
  'unavailable',
]);

export const EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'offer_terms',
    label: 'Written offer letter or internship agreement (stipend clause highlighted privately)',
    required: true,
    note: 'Keep the original privately. Record only non-sensitive dates, amount, and payment schedule here.',
  },
  {
    id: 'attendance_log',
    label: 'Attendance record, work log, or supervisor-approved timesheet summary',
    required: true,
    note: 'Helpful to check whether payment conditions in your written terms were met.',
  },
  {
    id: 'written_followup',
    label: 'Dated written follow-up sent to coordinator, HR, or payroll',
    required: true,
    note: 'Use factual, neutral language and record only the date, channel, and non-sensitive summary.',
  },
  {
    id: 'acknowledgement_proof',
    label: 'Written acknowledgement, ticket reference, or receipt',
    required: false,
    note: 'Store full ticket IDs or private emails securely outside this tool if sensitive.',
  },
  {
    id: 'deduction_note',
    label: 'Itemised written explanation for any deduction or hold',
    required: false,
    note: 'Optional unless a partial payment or hold was communicated.',
  },
  {
    id: 'policy_snapshot',
    label: 'Screenshot or saved copy of the authority or institution policy checked (with date)',
    required: false,
    note: 'Useful when notices change or are later superseded.',
  },
]);

export const WORKFLOW_STEPS = Object.freeze([
  {
    id: 'step-scope',
    title: 'Confirm jurisdiction & placement track',
    detail: 'Pick the state or national boundary and whether the placement is academic, direct/private, or a registered apprenticeship. Never mix checklists across authorities.',
  },
  {
    id: 'step-terms',
    title: 'Record non-sensitive written terms',
    detail: 'Log role label, stipend schedule, expected payment day, and attendance conditions without passwords, OTPs, or full identity/bank numbers.',
  },
  {
    id: 'step-milestones',
    title: 'Track each stipend milestone',
    detail: 'Add expected vs recorded amounts per period. Overdue or partial figures here are user-entered notes, not official entitlement rulings.',
  },
  {
    id: 'step-evidence',
    title: 'Build an acknowledgement chronology',
    detail: 'Record follow-ups, replies, and document checklist items in date order so your summary stays clear and verifiable.',
  },
  {
    id: 'step-routes',
    title: 'Check verified routes & export summary',
    detail: 'Review jurisdiction-matched official sources, check freshness/conflict flags, then print or download a privacy-redacted summary.',
  },
]);

/**
 * Initial curated catalog of official source records with full provenance,
 * jurisdiction isolation, freshness windows, and version/amendment history.
 */
export const INITIAL_SOURCE_RECORDS = Object.freeze([
  {
    id: 'src-in-ugc-samadhaan',
    title: 'UGC e-Samadhaan Student Grievance Portal',
    issuingAuthority: 'University Grants Commission (UGC)',
    jurisdiction: 'IN',
    engagementTracks: ['academic_internship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://samadhaan.ugc.ac.in/',
    publicationDate: '2023-04-11',
    effectiveDate: '2023-04-11',
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.1',
    officialSummary:
      'Published national portal for higher-education student grievances routed through institutional and statutory UGC redressal mechanisms.',
    plainGuidance:
      'Check whether your college/university is covered and keep your internal placement-cell escalation notes ready before using external portals.',
    conflictNote: '',
    reviewerNote: 'Checked portal HTTPS endpoint and scope label; verify institution coverage directly.',
    amendmentHistory: [
      {
        version: '1.0',
        recordedAt: '2025-10-01',
        status: 'superseded',
        summary: 'Initial baseline reference prior to December 2026 link and scope re-check.',
        reviewerNote: 'Superseded by v1.1 after routine freshness review.',
        actorRole: 'reviewer',
      },
    ],
  },
  {
    id: 'src-in-labour-ministry',
    title: 'Ministry of Labour & Employment Official Portal',
    issuingAuthority: 'Ministry of Labour & Employment, Government of India',
    jurisdiction: 'IN',
    engagementTracks: ['direct_private_internship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://labour.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Official ministry portal publishing central labour legislation information, notifications, and public reference links.',
    plainGuidance:
      'Confirm whether your written agreement falls under an applicable statute or purely contractual terms; this tracker cannot determine legal status.',
    conflictNote: '',
    reviewerNote: 'Publication/effective dates vary by circular; intentionally left blank rather than fabricated.',
    amendmentHistory: [],
  },
  {
    id: 'src-in-india-code',
    title: 'India Code — Official Legislation Repository',
    issuingAuthority: 'Legislative Department, Ministry of Law & Justice',
    jurisdiction: 'IN',
    engagementTracks: ['academic_internship', 'direct_private_internship', 'registered_apprenticeship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://www.indiacode.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-18',
    maxAgeDays: 120,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Official repository for central and state Acts and subordinate legislation texts published by government departments.',
    plainGuidance:
      'Use India Code to read the exact Act text rather than relying on third-party summaries or social-media claims.',
    conflictNote: '',
    reviewerNote: 'Authoritative statutory repository verified.',
    amendmentHistory: [],
  },
  {
    id: 'src-in-nalsa',
    title: 'National Legal Services Authority (NALSA) Legal Aid Info',
    issuingAuthority: 'National Legal Services Authority (NALSA)',
    jurisdiction: 'IN',
    engagementTracks: ['academic_internship', 'direct_private_internship', 'registered_apprenticeship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://nalsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-18',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Official information portal for public legal-aid institutions, state legal services authorities, and citizen guidance.',
    plainGuidance:
      'If a stipend dispute remains unresolved and eligibility or legal remedies are unclear, seek qualified guidance via legal-aid services.',
    conflictNote: '',
    reviewerNote: 'Eligibility rules must be verified directly with the relevant Legal Services Authority.',
    amendmentHistory: [],
  },
  {
    id: 'src-in-naps',
    title: 'Apprenticeship India Portal (NAPS Registered Track)',
    issuingAuthority: 'Directorate General of Training (DGT), MSDE',
    jurisdiction: 'IN',
    engagementTracks: ['registered_apprenticeship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://www.apprenticeshipindia.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-22',
    maxAgeDays: 90,
    verificationStatus: 'conflicting',
    version: '2.0',
    officialSummary:
      'National portal for designated and optional-trade apprenticeship contract registration, attendance records, and portal support.',
    plainGuidance:
      'Only use this route if your written contract is registered under NAPS. Do not mix NAPS instructions with unregistered college or private internships.',
    conflictNote:
      'Public scheme summaries vary across notification dates regarding stipend-share workflows and grievance routing between establishment, portal, and Regional Directorate. Verify the active rule printed for your contract.',
    reviewerNote: 'Flagged conflicting rather than flattened to one rule pending circular reconciliation.',
    amendmentHistory: [
      {
        version: '1.0',
        recordedAt: '2026-03-10',
        status: 'superseded',
        summary: 'Earlier portal summary listed without conflict warning between scheme versions.',
        reviewerNote: 'Preserved for audit history after conflict flag added in v2.0.',
        actorRole: 'reviewer',
      },
    ],
  },
  {
    id: 'src-in-nats',
    title: 'NATS Portal (Graduate & Diploma Apprenticeship Track)',
    issuingAuthority: 'Ministry of Education — National Apprenticeship Training Scheme',
    jurisdiction: 'IN',
    engagementTracks: ['registered_apprenticeship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://nats.education.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-06-15',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Official portal for graduate and diploma apprentice registration administered through regional Boards of Apprenticeship Training.',
    plainGuidance:
      'Confirm on your registered contract whether you are on NATS or NAPS before raising a grievance.',
    conflictNote: '',
    reviewerNote: 'Example stale record: last verified over 90 days ago; reviewer re-verification required.',
    amendmentHistory: [],
  },
  {
    id: 'src-in-cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Portal',
    issuingAuthority: 'Department of Administrative Reforms & Public Grievances (DARPG)',
    jurisdiction: 'IN',
    engagementTracks: ['academic_internship', 'direct_private_internship', 'registered_apprenticeship'],
    boundaryLevel: 'national',
    sourceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Central portal for grievances addressed to central government ministries and departments. Private employer disputes without a central public-authority role are generally outside scope.',
    plainGuidance:
      'Confirm that a central ministry or public body is responsible for the issue before filing here.',
    conflictNote: '',
    reviewerNote: 'Scope boundary clearly noted so users do not misfile private-firm disputes.',
    amendmentHistory: [],
  },
  {
    id: 'src-mh-aaple-sarkar',
    title: 'Maharashtra Aaple Sarkar Grievance Redressal',
    issuingAuthority: 'Government of Maharashtra',
    jurisdiction: 'MH',
    engagementTracks: ['academic_internship', 'direct_private_internship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://grievances.maharashtra.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-21',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'State-level grievance redressal portal for participating Maharashtra government departments and state-linked institutions.',
    plainGuidance:
      'Use only for Maharashtra state departments or covered programmes; verify department coverage before submitting.',
    conflictNote: '',
    reviewerNote: 'State boundary verified separately from central baseline.',
    amendmentHistory: [],
  },
  {
    id: 'src-mh-rdsde',
    title: 'RDSDE Maharashtra & DVET Grievance Cell',
    issuingAuthority: 'RDSDE Maharashtra (Mumbai) / DVET Maharashtra',
    jurisdiction: 'MH',
    engagementTracks: ['registered_apprenticeship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://rdsdemaharashtra.dgt.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-21',
    maxAgeDays: 90,
    verificationStatus: 'conflicting',
    version: '1.0',
    officialSummary:
      'Regional Directorate of Skill Development and Entrepreneurship for Maharashtra apprenticeship oversight.',
    plainGuidance:
      'Verify whether your registered contract sits with the central RDSDE desk or a state DVET programme before escalating.',
    conflictNote:
      'State-linked DVET schemes (https://grievanceredressal.dvet.gov.in/) and central Act contracts use separate desks; do not assume one ticket transfers to the other.',
    reviewerNote: 'Cross-reference retained as a boundary warning without conflating authorities.',
    amendmentHistory: [],
  },
  {
    id: 'src-ka-dce',
    title: 'Karnataka Department of Collegiate Education',
    issuingAuthority: 'Department of Collegiate Education, Government of Karnataka',
    jurisdiction: 'KA',
    engagementTracks: ['academic_internship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://dce.karnataka.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Official portal for Karnataka collegiate education notices and participating higher-education institutions.',
    plainGuidance:
      'Check if your college falls under Karnataka state collegiate administration before relying on notices published here.',
    conflictNote: '',
    reviewerNote: 'Jurisdiction limited to Karnataka collegiate institutions.',
    amendmentHistory: [],
  },
  {
    id: 'src-ka-rdsde',
    title: 'RDSDE Karnataka Regional Directorate',
    issuingAuthority: 'RDSDE Karnataka (Bengaluru), DGT',
    jurisdiction: 'KA',
    engagementTracks: ['registered_apprenticeship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://rdsdekarnataka.dgt.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Regional monitoring office information for registered apprenticeship contracts located in Karnataka.',
    plainGuidance:
      'Keep written attendance and establishment follow-up summaries ready before contacting the regional office.',
    conflictNote: '',
    reviewerNote: 'Verified HTTPS URL from official dgt.gov.in domain.',
    amendmentHistory: [],
  },
  {
    id: 'src-tn-portal',
    title: 'Government of Tamil Nadu Official Portal',
    issuingAuthority: 'Government of Tamil Nadu',
    jurisdiction: 'TN',
    engagementTracks: ['academic_internship', 'direct_private_internship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://www.tn.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    verificationStatus: 'incomplete',
    version: '1.0',
    officialSummary:
      'Top-level state portal directory. Department-specific internship stipend grievance page URL has not yet been confirmed.',
    plainGuidance:
      'Use this only to locate the exact Tamil Nadu department responsible for your institution or workplace.',
    conflictNote: '',
    reviewerNote: 'Flagged incomplete because deep link to a specific grievance desk is not yet verified.',
    amendmentHistory: [],
  },
  {
    id: 'src-tn-rdsde',
    title: 'RDSDE Tamil Nadu Regional Directorate',
    issuingAuthority: 'RDSDE Tamil Nadu (Chennai), DGT',
    jurisdiction: 'TN',
    engagementTracks: ['registered_apprenticeship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://www.rdsdetamilnadu.dgt.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-19',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Regional directorate information for registered trade/optional apprenticeship establishments in Tamil Nadu.',
    plainGuidance:
      'Confirm whether your contract is NAPS or NATS (Southern Region) before raising a grievance.',
    conflictNote: '',
    reviewerNote: 'Verified official dgt.gov.in subdomain.',
    amendmentHistory: [],
  },
  {
    id: 'src-up-jansunwai',
    title: 'Uttar Pradesh Jansunwai Samadhan Portal',
    issuingAuthority: 'Government of Uttar Pradesh',
    jurisdiction: 'UP',
    engagementTracks: ['academic_internship', 'direct_private_internship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Integrated state public grievance portal for Uttar Pradesh government departments and public bodies.',
    plainGuidance:
      'Confirm whether a state department has jurisdiction over your placement before registering a grievance.',
    conflictNote: '',
    reviewerNote: 'Verified official .nic.in portal.',
    amendmentHistory: [],
  },
  {
    id: 'src-up-rdsde',
    title: 'RDSDE Uttar Pradesh Regional Directorate',
    issuingAuthority: 'RDSDE Uttar Pradesh (Kanpur), DGT',
    jurisdiction: 'UP',
    engagementTracks: ['registered_apprenticeship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://rdsdeuttarpradesh.dgt.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    verificationStatus: 'unavailable',
    version: '1.0',
    officialSummary:
      'Regional directorate reference for Uttar Pradesh registered apprenticeship establishments. Live uptime and current helpdesk notice could not be confirmed.',
    plainGuidance:
      'If this regional site does not load, check the national Apprenticeship India portal directly and keep dated proof of attempts.',
    conflictNote: '',
    reviewerNote: 'Marked unavailable until live accessibility is re-confirmed during scheduled review.',
    amendmentHistory: [],
  },
  {
    id: 'src-dl-pgms',
    title: 'Delhi PGMS — Public Grievance Monitoring System',
    issuingAuthority: 'Government of NCT of Delhi',
    jurisdiction: 'DL',
    engagementTracks: ['academic_internship', 'direct_private_internship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://pgms.delhi.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    verificationStatus: 'verified',
    version: '1.0',
    officialSummary:
      'Public grievance monitoring portal covering departments under the Government of NCT of Delhi.',
    plainGuidance:
      'Verify whether the institution is under Delhi NCT or a central ministry/university before submitting.',
    conflictNote: '',
    reviewerNote: 'Official .gov.in portal checked.',
    amendmentHistory: [],
  },
  {
    id: 'src-dl-higher-ed',
    title: 'Directorate of Higher Education, Delhi',
    issuingAuthority: 'Directorate of Higher Education, GNCTD',
    jurisdiction: 'DL',
    engagementTracks: ['academic_internship'],
    boundaryLevel: 'state',
    sourceUrl: 'https://higheredn.delhi.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-12-20',
    maxAgeDays: 90,
    verificationStatus: 'unverified',
    version: '0.9',
    officialSummary:
      'Department portal for Delhi higher education. Specific internship stipend grievance circular link has not yet been independently verified.',
    plainGuidance:
      'Check notices published directly by your college placement cell alongside this portal.',
    conflictNote: '',
    reviewerNote: 'Pending independent reviewer check of circular link.',
    amendmentHistory: [],
  },
]);
