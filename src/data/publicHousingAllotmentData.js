/**
 * @file publicHousingAllotmentData.js
 * @description Structured reference data, jurisdiction-separated authorities,
 * draw/waitlist notice records, amendment history, guided journey steps,
 * evidence checklist items, and plain-language glossary for the
 * Public Housing Allotment Draw Result and Waitlist Correction Explorer (#6130).
 *
 * IMPORTANT:
 * - Zero real personal data, credentials, OTPs, Aadhaar/PAN, phone numbers, or bank details.
 * - Does NOT fabricate live draw outcomes, personal waitlist ranks, deadlines, fees, approvals, or contacts.
 * - Illustrative/incomplete/unavailable/stale/conflicting records are explicitly tagged for review.
 */

export const SCHEMA_VERSION = 'chs-public-housing-allotment/v1';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([
  'chs-public-housing-allotment/v0',
  'chs-public-housing-allotment/v1',
]);

export const DEFAULT_REFERENCE_DATE = '2026-12-26';

export const INDEPENDENT_DISCLAIMER =
  'Civic Help Setu is an independent civic-information platform, not a government housing authority. This explorer organizes published procedures and helps you prepare notes and evidence; it does not conduct draws, confirm live allotment status, make eligibility decisions, submit official applications, or guarantee outcomes.';

export const NO_LIVE_DATA_NOTICE =
  'Civic Help Setu does not pull live draw results, waitlist positions, fees, deadlines, or personal application records from government portals. Always verify current dates, fees, and individual status directly on the responsible authority portal.';

export const PRIVACY_NOTICE =
  'Do not enter passwords, OTPs, full Aadhaar/PAN/Voter ID/passport numbers, bank account numbers, IFSC codes, phone numbers, or email addresses. Keep personal document uploads off this page; only save non-sensitive notes and masked reference suffixes (for example, last 4 characters) if you opt in to local browser storage.';

export const USER_NOTE_BADGE_LABEL = 'Your Personal Note — Not Official Status';

export const JURISDICTION_TIERS = Object.freeze([
  {
    id: 'national',
    label: 'National',
    shortLabel: 'National',
    order: 1,
    description: 'Central ministries and national housing scheme frameworks (policy and overarching portals; actual draw/waitlist administration is usually delegated to state or local bodies).',
  },
  {
    id: 'state',
    label: 'State / UT',
    shortLabel: 'State / UT',
    order: 2,
    description: 'State or Union Territory housing boards, urban development departments, and state-wide reservation, draw, and grievance rules.',
  },
  {
    id: 'district',
    label: 'District',
    shortLabel: 'District',
    order: 3,
    description: 'District-level screening committees, District Collector / Nodal Officer review desks, and local beneficiary verification offices.',
  },
  {
    id: 'municipal',
    label: 'Municipal / ULB',
    shortLabel: 'Municipal',
    order: 4,
    description: 'Municipal Corporations, Municipalities, and Urban Local Bodies handling ward-level verification, objection registers, and local draw notices.',
  },
  {
    id: 'agency',
    label: 'Housing Agency / Authority',
    shortLabel: 'Agency',
    order: 5,
    description: 'Dedicated development or housing authorities (such as city development authorities or state housing boards) managing scheme-specific draws, waitlists, corrigenda, and post-draw scrutiny.',
  },
]);

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  SUPERSEDED: 'superseded',
  INCOMPLETE: 'incomplete',
  UNAVAILABLE: 'unavailable',
  UNVERIFIED: 'unverified',
});

export const CONTENT_KINDS = Object.freeze({
  OFFICIAL_SOURCE: 'official_source',
  GENERAL_GUIDANCE: 'general_guidance',
});

export const RECORD_CATEGORIES = Object.freeze([
  { id: 'draw_notice', label: 'Draw Notice & Methodology' },
  { id: 'waitlist', label: 'Waitlist & Priority Order' },
  { id: 'correction_window', label: 'Correction & Objection Window' },
  { id: 'grievance', label: 'Grievance & Escalation Procedure' },
  { id: 'general_guidance', label: 'General Preparation Guidance' },
]);

export const JOURNEY_STATES = Object.freeze([
  'loading',
  'ready',
  'empty',
  'offline',
  'error',
]);

/**
 * Public record catalog covering all 5 jurisdiction tiers and all verification/review states.
 * Notice: no individual applicant names, no fabricated live deadlines, no fabricated fees or phone numbers.
 */
export const PUBLIC_HOUSING_RECORDS = Object.freeze([
  {
    id: 'nat-mohua-pmay-u-framework',
    noticeCode: 'NAT-PMAYU-REF-01',
    title: 'PMAY-U National Scheme Framework & Portal Guidance',
    plainTitle: 'National Rules for Urban Housing Schemes (Official Portal Reference)',
    category: 'draw_notice',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
    jurisdiction: {
      level: 'national',
      region: 'All India',
      district: '',
      localBody: '',
    },
    sourceUrl: 'https://pmay-urban.gov.in/',
    publicationDate: '2024-09-01',
    effectiveDate: '2024-09-01',
    lastVerifiedAt: '2026-12-10',
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary: 'Outlines national-level verticals and official portal pointers. Individual housing allotment draws, waitlist publication, and category corrections are issued separately by participating State/UT agencies and Urban Local Bodies.',
    plainSummary: 'The central ministry sets broad scheme rules, while your state or city housing office actually runs the draw and handles waitlist corrections.',
    nextStepGuidance: 'Use this only to confirm which scheme vertical applies, then switch to your State, District, Municipal, or Agency record for draw results and correction windows.',
    correctionWindowNote: 'Not applicable at national level. Check your specific scheme implementing agency notice for active correction or objection dates.',
    grievanceChannelNote: 'Check the State Level Nodal Agency (SLNA) or local Urban Local Body grievance section linked from the official portal; do not send sensitive identity documents via third-party websites.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v1.0',
        date: '2024-09-01',
        summary: 'Initial reference record pointing to the official PMAY-Urban national portal.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
    ],
    amendments: [],
    reviewerNotes: [
      {
        id: 'rn-nat-1',
        authorRole: 'admin',
        note: 'Verified official HTTPS domain (pmay-urban.gov.in). Individual live draw schedules intentionally omitted to avoid stale/fabricated dates.',
        recordedAt: '2026-12-10',
      },
    ],
  },
  {
    id: 'state-mh-housing-dept-rules',
    noticeCode: 'STATE-MH-HD-REF-02',
    title: 'Maharashtra Housing Department — Draw & Grievance Policy Reference',
    plainTitle: 'Maharashtra State Rules for Housing Draws and Complaints',
    category: 'grievance',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Housing Department, Government of Maharashtra',
    jurisdiction: {
      level: 'state',
      region: 'Maharashtra',
      district: '',
      localBody: '',
    },
    sourceUrl: 'https://housing.maharashtra.gov.in/',
    publicationDate: '2025-02-15',
    effectiveDate: '2025-03-01',
    lastVerifiedAt: '2026-12-01',
    reviewIntervalDays: 60,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary: 'State-level policy portal for housing department circulars, governing statutory bodies, and appellate grievance pathways. Scheme-specific draw booklets and correction deadlines vary by board and project.',
    plainSummary: 'Check Maharashtra state housing circulars here before relying on forwarded messages. Each housing board publishes its own draw booklet and correction dates.',
    nextStepGuidance: 'Confirm the specific board or development authority named on your application acknowledgement before filing a written correction or grievance.',
    correctionWindowNote: 'Set per scheme advertisement/corrigendum published by the respective board. Always verify on the board portal.',
    grievanceChannelNote: 'Submit grievances only through the authority desk or official grievance portal named in the project notice, retaining the official acknowledgement number.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v1.0',
        date: '2025-02-15',
        summary: 'Added state department policy portal reference.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
      {
        version: 'v1.1',
        date: '2026-12-01',
        summary: 'Re-verified portal link and confirmed separation from board-level draw notices.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
    ],
    amendments: [
      {
        id: 'amd-mh-1',
        date: '2026-12-01',
        type: 'verification_refresh',
        summary: 'Clarified that state circulars do not replace board-specific draw booklets.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-mh-1',
        authorRole: 'admin',
        note: 'Kept state policy distinct from MHADA agency-specific draw workflow.',
        recordedAt: '2026-12-01',
      },
    ],
  },
  {
    id: 'state-ka-ashraya-stale-ref',
    noticeCode: 'STATE-KA-RGRHCL-REF-03',
    title: 'Karnataka Housing Portal — Prior Verification Cycle Reference',
    plainTitle: 'Karnataka State Housing Reference (Needs Freshness Check)',
    category: 'waitlist',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Rajiv Gandhi Housing Corporation Ltd. (RGRHCL) / State Housing Dept., Karnataka',
    jurisdiction: {
      level: 'state',
      region: 'Karnataka',
      district: '',
      localBody: '',
    },
    sourceUrl: 'https://ashraya.karnataka.gov.in/',
    publicationDate: '2024-06-10',
    effectiveDate: '2024-07-01',
    lastVerifiedAt: '2025-11-15',
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary: 'Historical pointer to the state housing beneficiary and waitlist tracking portal. Verification timestamp exceeds the 90-day review interval; treat procedure details as stale until re-checked.',
    plainSummary: 'This Karnataka reference has not been re-checked recently. Open the official site directly to confirm current waitlist and correction rules.',
    nextStepGuidance: 'Re-verify the live notice and correction deadline directly on the official state portal before acting.',
    correctionWindowNote: 'Unknown / stale — do not rely on older cycle dates.',
    grievanceChannelNote: 'Use the current grievance desk or helpline published on the official state portal after checking freshness.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v1.0',
        date: '2024-06-10',
        summary: 'Recorded state housing portal URL and waitlist overview.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
    ],
    amendments: [],
    reviewerNotes: [
      {
        id: 'rn-ka-1',
        authorRole: 'admin',
        note: 'Due for periodic re-verification; automatically flagged as stale by freshness check.',
        recordedAt: '2025-11-15',
      },
    ],
  },
  {
    id: 'dist-nodal-scrutiny-incomplete',
    noticeCode: 'DIST-GEN-REF-04',
    title: 'District Nodal Verification Desk — Missing Source Notice Example',
    plainTitle: 'District Scrutiny & Objection Desk (Incomplete Record — Under Review)',
    category: 'correction_window',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'District Housing Nodal Verification Committee (Illustrative Record)',
    jurisdiction: {
      level: 'district',
      region: 'Sample State (Unassigned District)',
      district: 'Pending Verification',
      localBody: '',
    },
    sourceUrl: '',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-10-01',
    reviewIntervalDays: 30,
    verificationStatus: VERIFICATION_STATUSES.INCOMPLETE,
    summary: 'Represents a district-level scrutiny/objection desk where the official circular URL and publication/effective dates have not yet been attached. Flagged as incomplete so reviewers do not publish unverified claims.',
    plainSummary: 'This district record is missing its official source link and dates. Do not treat it as confirmed until a verified circular is added.',
    nextStepGuidance: 'Request or look up the signed district circular at the District Collectorate or Nodal Officer notice board before relying on any correction timeline.',
    correctionWindowNote: 'Unconfirmed — official circular URL and dates missing.',
    grievanceChannelNote: 'Verify the designated District Nodal Officer desk from the official district administration website.',
    missingFields: ['sourceUrl', 'publicationDate', 'effectiveDate'],
    conflictNote: '',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v0.1',
        date: '2026-10-01',
        summary: 'Placeholder created during inventory review; missing signed circular link and dates.',
        status: VERIFICATION_STATUSES.INCOMPLETE,
      },
    ],
    amendments: [],
    reviewerNotes: [
      {
        id: 'rn-dist-1',
        authorRole: 'admin',
        note: 'Blocked from approval until sourceUrl, publicationDate, and effectiveDate are verified.',
        recordedAt: '2026-10-01',
      },
    ],
  },
  {
    id: 'muni-ulb-objection-register-conflict',
    noticeCode: 'MUNI-ULB-REF-05',
    title: 'Municipal ULB Provisional List — Conflicting Correction Window Notices',
    plainTitle: 'City Municipal List Objection Steps (Conflicting Sources Flagged)',
    category: 'correction_window',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Municipal Corporation Housing Cell (Illustrative Conflict Case)',
    jurisdiction: {
      level: 'municipal',
      region: 'Maharashtra',
      district: 'Pune',
      localBody: 'Municipal Housing Cell (Example Reference)',
    },
    sourceUrl: 'https://pmay-urban.gov.in/',
    publicationDate: '2026-11-01',
    effectiveDate: '2026-11-05',
    lastVerifiedAt: '2026-12-18',
    reviewIntervalDays: 30,
    verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
    summary: 'Two referenced municipal summaries describe different correction submission channels (in-person ward register vs online portal upload). Flagged as conflicting until the latest signed municipal corrigendum is confirmed.',
    plainSummary: 'Two sources disagree on where to submit corrections. Check the latest signed notice from your ward housing office before sending documents.',
    nextStepGuidance: 'Do not rely on conflicting summaries. Ask the municipal housing cell for the latest signed corrigendum number and keep a stamped receipt for any written objection.',
    correctionWindowNote: 'CONFLICTING: Check whether your ward requires physical objection register entry, portal upload, or both.',
    grievanceChannelNote: 'Escalate unresolved procedure conflicts to the Municipal Housing Cell officer named on the official city portal.',
    missingFields: [],
    conflictNote: 'Source A cites ward-office physical objection register while Source B cites online portal upload; reviewer reconciliation required.',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v1.0',
        date: '2026-11-01',
        summary: 'Captured municipal objection procedure summary.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
      {
        version: 'v1.1',
        date: '2026-12-18',
        summary: 'Flagged as conflicting after alternate submission channel circular was reported.',
        status: VERIFICATION_STATUSES.CONFLICTING,
      },
    ],
    amendments: [
      {
        id: 'amd-muni-1',
        date: '2026-12-18',
        type: 'conflict_flagged',
        summary: 'Conflict recorded between ward-office counter submission and online upload guidance.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-muni-1',
        authorRole: 'admin',
        note: 'Cannot be marked verified until the signed municipal corrigendum resolves the submission channel mismatch.',
        recordedAt: '2026-12-18',
      },
    ],
  },
  {
    id: 'agency-mhada-draw-v1-superseded',
    noticeCode: 'AGY-MHADA-REF-06-OLD',
    title: 'MHADA Housing Lottery Portal — Older Process Reference (Superseded)',
    plainTitle: 'Old MHADA Draw Reference (Replaced by Newer Record)',
    category: 'draw_notice',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    jurisdiction: {
      level: 'agency',
      region: 'Maharashtra',
      district: '',
      localBody: 'MHADA Board Schemes',
    },
    sourceUrl: 'https://housing.mhada.gov.in/',
    publicationDate: '2023-05-01',
    effectiveDate: '2023-05-01',
    lastVerifiedAt: '2025-01-10',
    reviewIntervalDays: 60,
    verificationStatus: VERIFICATION_STATUSES.SUPERSEDED,
    summary: 'Preserved strictly for amendment history. Superseded by the updated MHADA draw/waitlist verification and grievance reference (AGY-MHADA-REF-06).',
    plainSummary: 'This older record is kept only for history. Follow the newer MHADA reference record instead.',
    nextStepGuidance: 'Open the superseding record AGY-MHADA-REF-06 and verify live notices directly on housing.mhada.gov.in.',
    correctionWindowNote: 'Superseded — see AGY-MHADA-REF-06.',
    grievanceChannelNote: 'Superseded — use current grievance guidance on the official MHADA portal.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: '',
    supersededById: 'agency-mhada-draw-v2-current',
    versionHistory: [
      {
        version: 'v1.0',
        date: '2023-05-01',
        summary: 'Initial MHADA draw process reference.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
      {
        version: 'v1.1',
        date: '2026-12-05',
        summary: 'Marked superseded when v2 reference was published.',
        status: VERIFICATION_STATUSES.SUPERSEDED,
      },
    ],
    amendments: [
      {
        id: 'amd-mhada-old-1',
        date: '2026-12-05',
        type: 'superseded',
        summary: 'Replaced by agency-mhada-draw-v2-current to reflect clearer separation of waitlist vs draw stages.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-mhada-old-1',
        authorRole: 'admin',
        note: 'Retained in archive for auditable amendment history.',
        recordedAt: '2026-12-05',
      },
    ],
  },
  {
    id: 'agency-mhada-draw-v2-current',
    noticeCode: 'AGY-MHADA-REF-06',
    title: 'MHADA Draw Results, Waitlist & Post-Draw Correction Reference',
    plainTitle: 'MHADA Lottery Results, Waitlist & Correction Steps',
    category: 'draw_notice',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    jurisdiction: {
      level: 'agency',
      region: 'Maharashtra',
      district: '',
      localBody: 'MHADA Board Schemes',
    },
    sourceUrl: 'https://housing.mhada.gov.in/',
    publicationDate: '2026-12-05',
    effectiveDate: '2026-12-05',
    lastVerifiedAt: '2026-12-15',
    reviewIntervalDays: 60,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    summary: 'Agency-level portal reference covering lottery booklets, provisional/final winner and waitlist publications, and post-draw document scrutiny/objection channels. Individual board schemes maintain separate timelines and rules.',
    plainSummary: 'MHADA runs separate lotteries for each board and scheme. Check your exact scheme code, read whether the list is provisional or final, and keep track of waitlist updates only on the official portal.',
    nextStepGuidance: 'Match the advertisement/scheme code on your acknowledgement slip with the official booklet on housing.mhada.gov.in before checking waitlist status or correction windows.',
    correctionWindowNote: 'Specific scrutiny/appeal windows are published in each scheme advertisement or corrigendum; no single universal window applies across boards.',
    grievanceChannelNote: 'Use the official MHADA portal grievance mechanism or board office cited in your scheme booklet. Never pay agents for waitlist movement or draw allotment.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v2.0',
        date: '2026-12-05',
        summary: 'Supersedes AGY-MHADA-REF-06-OLD with explicit provisional-vs-final list guidance and no-agent caution.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
    ],
    amendments: [
      {
        id: 'amd-mhada-v2-1',
        date: '2026-12-05',
        type: 'supersedes_previous',
        summary: 'Replaces agency-mhada-draw-v1-superseded; separates scheme-specific deadlines from general guidance.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-mhada-v2-1',
        authorRole: 'admin',
        note: 'Verified official HTTPS domain; no live draw numbers, winner names, or fees stored locally.',
        recordedAt: '2026-12-15',
      },
    ],
  },
  {
    id: 'agency-dda-housing-unavailable',
    noticeCode: 'AGY-DDA-REF-07',
    title: 'DDA Housing Allotment Portal — Notice Snapshot Unavailable',
    plainTitle: 'DDA Housing Notice (Source Currently Unavailable)',
    category: 'waitlist',
    contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
    issuingAuthority: 'Delhi Development Authority (DDA)',
    jurisdiction: {
      level: 'agency',
      region: 'Delhi (NCT)',
      district: '',
      localBody: 'DDA Housing Schemes',
    },
    sourceUrl: 'https://dda.gov.in/',
    publicationDate: '2026-08-01',
    effectiveDate: '2026-08-01',
    lastVerifiedAt: '2026-12-20',
    reviewIntervalDays: 60,
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    summary: 'The specific waitlist corrigendum document referenced in an earlier check could not be retrieved reliably. Users should visit the official DDA housing portal directly instead of relying on cached copies.',
    plainSummary: 'The linked notice could not be loaded during the last check. Go directly to the official DDA website to check for active notices.',
    nextStepGuidance: 'Check dda.gov.in directly for current scheme circulars and housing draw updates; retry or flag if a new PDF URL is published.',
    correctionWindowNote: 'Unavailable — check live portal directly.',
    grievanceChannelNote: 'Verify the current DDA grievance/public hearing desk directly on dda.gov.in.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: 'Referenced scheme PDF returned intermittent retrieval failure during review on 2026-12-20; no content fabricated.',
    supersededById: null,
    versionHistory: [
      {
        version: 'v1.0',
        date: '2026-08-01',
        summary: 'Initial DDA housing portal reference.',
        status: VERIFICATION_STATUSES.VERIFIED,
      },
      {
        version: 'v1.1',
        date: '2026-12-20',
        summary: 'Flagged as unavailable pending updated scheme corrigendum link.',
        status: VERIFICATION_STATUSES.UNAVAILABLE,
      },
    ],
    amendments: [
      {
        id: 'amd-dda-1',
        date: '2026-12-20',
        type: 'availability_issue',
        summary: 'Marked unavailable due to unreachable PDF target during review.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-dda-1',
        authorRole: 'admin',
        note: 'Flagged unavailable instead of guessing scheme dates or rules.',
        recordedAt: '2026-12-20',
      },
    ],
  },
  {
    id: 'guidance-general-correction-prep',
    noticeCode: 'GUIDE-GEN-08',
    title: 'General Guidance: Preparing a Waitlist or Draw Discrepancy Request',
    plainTitle: 'General Guide: How to Prepare a Correction Request',
    category: 'general_guidance',
    contentKind: CONTENT_KINDS.GENERAL_GUIDANCE,
    issuingAuthority: 'Civic Help Setu Editorial Guidance (Not a Government Authority)',
    jurisdiction: {
      level: 'national',
      region: 'General (Non-binding)',
      district: '',
      localBody: '',
    },
    sourceUrl: 'https://pmay-urban.gov.in/',
    publicationDate: '2026-12-01',
    effectiveDate: '2026-12-01',
    lastVerifiedAt: '2026-12-20',
    reviewIntervalDays: 120,
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    summary: 'Non-binding plain-language preparation checklist for residents organizing a factual discrepancy note (such as a category typo, name mismatch, or missing acknowledgement reference). Always follow the issuing authority’s published instructions first.',
    plainSummary: 'General tips to help you stay organized before contacting your housing office. These tips are NOT official government rules.',
    nextStepGuidance: 'Match these general tips against your own scheme booklet, and submit requests only through the official channel named by the housing authority.',
    correctionWindowNote: 'General guidance only — deadlines are always defined by the specific authority notice.',
    grievanceChannelNote: 'Keep your stamped counter receipt or portal acknowledgement number safe, and avoid sharing passwords, OTPs, or full identity numbers publicly.',
    missingFields: [],
    conflictNote: '',
    unavailableNote: '',
    supersededById: null,
    versionHistory: [
      {
        version: 'v1.0',
        date: '2026-12-01',
        summary: 'Published general civic preparation checklist clearly separated from verified official sources.',
        status: VERIFICATION_STATUSES.UNVERIFIED,
      },
    ],
    amendments: [],
    reviewerNotes: [],
  },
]);

/**
 * Guided Citizen Journey steps (plain-language, progressive, non-adjudicative).
 */
export const CITIZEN_JOURNEY_STEPS = Object.freeze([
  {
    id: 'step-identify-authority',
    order: 1,
    title: 'Identify your exact scheme and issuing authority',
    plainTitle: '1. Find which office runs your draw',
    description: 'Confirm whether your notice comes from a National framework, State/UT housing department, District desk, Municipal/ULB office, or dedicated Housing Agency (such as MHADA or DDA). Rules differ across every level.',
    officialCheckTip: 'Check the logo, scheme code, and issuing department printed on your official acknowledgement slip — not forwarded screenshots.',
  },
  {
    id: 'step-check-source-freshness',
    order: 2,
    title: 'Check list type, version, and source freshness',
    plainTitle: '2. Check if the list is provisional, final, or outdated',
    description: 'Verify whether the notice is a draft/provisional list, final draw result, waitlist update, or corrigendum (amendment). Watch for Stale, Conflicting, Superseded, Incomplete, or Unavailable badges.',
    officialCheckTip: 'Never rely on an older brochure if a newer corrigendum has been issued for the same scheme code.',
  },
  {
    id: 'step-compare-discrepancy',
    order: 3,
    title: 'Document the exact discrepancy in plain facts',
    plainTitle: '3. Write down what looks wrong (facts only)',
    description: 'Note only factual differences between your acknowledgement and the published list (for example: reservation category code mismatch, spelling error, missing application entry, or waitlist serial jump).',
    officialCheckTip: 'Avoid putting full Aadhaar/PAN numbers, OTPs, passwords, bank numbers, or private ID scans into informal messages or this tool.',
  },
  {
    id: 'step-prepare-evidence',
    order: 4,
    title: 'Organize required vs optional evidence safely',
    plainTitle: '4. Gather the right documents (keep originals safe)',
    description: 'Separate items explicitly requested by your authority notice (Required) from helpful supporting notes (Optional). Confirm the current document list directly on the issuing authority booklet.',
    officialCheckTip: 'Keep originals secure and submit only copies specifically required by the official portal or office.',
  },
  {
    id: 'step-submit-official-channel',
    order: 5,
    title: 'Submit through the authority’s published channel & keep receipt',
    plainTitle: '5. File directly with the housing office and save proof',
    description: 'Civic Help Setu does not submit requests on your behalf. File inside the authority’s official correction window and keep the dated portal acknowledgement or stamped counter receipt.',
    officialCheckTip: 'If an authority does not resolve the objection through the first desk, check the scheme booklet for the next designated grievance/appellate officer.',
  },
]);

/**
 * Required vs optional evidence checklist (never asks for passwords, OTPs, full IDs, or bank credentials).
 */
export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'ev-scheme-code',
    requirement: 'required',
    label: 'Scheme name, advertisement/notice code, and issuing authority name',
    plainLabel: 'Exact scheme code and housing office name',
    detail: 'Matches your case to the right jurisdiction tier and draw booklet.',
  },
  {
    id: 'ev-ack-ref-masked',
    requirement: 'required',
    label: 'Application acknowledgement receipt (store only last 4 chars/suffix in personal notes)',
    plainLabel: 'Application receipt (keep full number private)',
    detail: 'Proves when and under which scheme you applied without exposing full tracking codes here.',
  },
  {
    id: 'ev-published-notice-ref',
    requirement: 'required',
    label: 'Official draw/waitlist notice date, page/serial reference, or corrigendum number',
    plainLabel: 'Notice date and corrigendum number',
    detail: 'Identifies the exact published version where you noticed a discrepancy.',
  },
  {
    id: 'ev-discrepancy-summary',
    requirement: 'required',
    label: 'Short factual description of the discrepancy (no accusations or private IDs)',
    plainLabel: 'Short, factual note explaining the error',
    detail: 'Example: "Category printed differently than acknowledgement" or "Waitlist entry missing after corrigendum."',
  },
  {
    id: 'ev-submission-proof',
    requirement: 'optional',
    label: 'Previous correction/grievance acknowledgement date & channel (if already submitted)',
    plainLabel: 'Date you previously wrote to the office (if any)',
    detail: 'Helpful if you need to follow up or escalate to the next designated officer.',
  },
  {
    id: 'ev-category-proof-note',
    requirement: 'optional',
    label: 'Note confirming whether supporting certificates exist offline (do NOT enter full ID numbers)',
    plainLabel: 'Reminder of offline certificates ready for the office',
    detail: 'Track readiness locally without uploading or typing sensitive document numbers.',
  },
  {
    id: 'ev-corrigendum-snapshot',
    requirement: 'optional',
    label: 'Date you checked the official portal for amendments or portal outages',
    plainLabel: 'Date you last checked the official website',
    detail: 'Helps preserve a clean personal timeline if a page is later updated or temporarily unavailable.',
  },
]);

/**
 * Plain-language glossary explaining official housing allotment & waitlist terminology.
 */
export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Allotment Draw / Lottery',
    plainMeaning: 'A formal random selection process run by a housing authority when more eligible people apply than there are homes available.',
    caution: 'Always check the official draw recording/notice on the housing authority portal. Never pay middlemen to influence draw outcomes.',
  },
  {
    term: 'Waitlist (Waiting List)',
    plainMeaning: 'A ranked backup list published after a draw. People on the waitlist may be contacted only if earlier selected applicants withdraw, are found ineligible, or fail to complete steps.',
    caution: 'Being on a waitlist does not guarantee an allotment.',
  },
  {
    term: 'Provisional List vs Final List',
    plainMeaning: 'A provisional list is a draft published so applicants can spot mistakes and raise objections. A final list is published after the authority reviews those objections.',
    caution: 'Correction windows are usually tied to the provisional stage — check the exact scheme notice.',
  },
  {
    term: 'Corrigendum / Addendum',
    plainMeaning: 'An official update or correction issued by the authority after the original notice. It can change dates, unit counts, instructions, or procedures.',
    caution: 'If a corrigendum conflicts with an older notice, check the latest signed document from the issuing authority.',
  },
  {
    term: 'Scrutiny / Correction Window',
    plainMeaning: 'The time period specified by an authority to fix clerical errors, respond to missing-document notices, or submit written objections.',
    caution: 'Civic Help Setu does not calculate or guarantee official deadlines. Verify dates directly on the official notice.',
  },
  {
    term: 'EWS / LIG / MIG',
    plainMeaning: 'Income-group categories commonly used in Indian public housing schemes: Economically Weaker Section (EWS), Low Income Group (LIG), and Middle Income Group (MIG).',
    caution: 'Exact annual income cut-offs depend on the specific scheme, year, and state/agency notification.',
  },
  {
    term: 'Jurisdiction Tier',
    plainMeaning: 'The level of government or agency responsible for a rule (National, State/UT, District, Municipal/ULB, or dedicated Housing Agency).',
    caution: 'A rule from one state or housing board does not automatically apply to another.',
  },
  {
    term: 'Acknowledgement / Diary Number',
    plainMeaning: 'The official tracking reference issued when you submit an application, objection, or grievance at a counter or portal.',
    caution: 'Keep the original receipt safe. In this workspace, record only the last 4 characters if needed.',
  },
]);
