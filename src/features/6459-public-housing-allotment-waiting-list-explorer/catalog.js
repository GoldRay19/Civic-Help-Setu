/**
 * @file catalog.js
 * @description Authoritative public portal references, record-origin distinctions,
 * process lifecycle stages, document dependency templates, and clearly marked
 * synthetic practice records for the Public Housing Allotment Waiting List,
 * Draw Result and Refund Reconciliation Explorer (#6458).
 *
 * Reliability notice: Do NOT invent contact phone numbers, fees, statutory
 * deadlines, income eligibility thresholds, or adjudication outcomes here. Always
 * direct residents to confirm current rules directly on the official authority portal.
 */

export const TRACKER_REFERENCE_DATE = '2026-12-26';
export const STALE_SOURCE_THRESHOLD_DAYS = 90;

export const NON_DETERMINATION_NOTICE =
  'Transparency & non-determination notice: This explorer helps residents organize published public housing waiting-list notices, draw outcomes, process stages, source citations, document dependencies, and refund/reconciliation follow-ups. It does NOT determine eligibility, lottery outcomes, waiting-list rank, fee amounts, or statutory deadlines.';

export const PRIVACY_NOTICE =
  'Privacy guardrail: Never enter passwords, OTPs, PINs, full Aadhaar/PAN/voter/passport numbers, bank account details, or copies of sensitive identity documents. Use masked references only (for example, last 2–3 characters).';

export const SYNTHETIC_RECORDS_NOTICE =
  'Illustrative records notice: Sample waiting-list notices, draw outcomes, community observations, and private notes shown by default are synthetic practice entries created to demonstrate tracking workflows — not live applicant lists or official findings.';

export const RECORD_ORIGINS = [
  {
    id: 'official',
    label: 'Public Official Record',
    shortLabel: 'Official Record',
    description:
      'Published notices, circulars, or portal references sourced directly from a statutory housing authority or government grievance portal. Always check the official URL and last-verified date.',
  },
  {
    id: 'community',
    label: 'Community Observation (Unverified)',
    shortLabel: 'Community Observation',
    description:
      'Unverified resident-submitted observations about portal notices or process friction. Never treat community observations as official findings or binding authority decisions.',
  },
  {
    id: 'private_note',
    label: 'Private User Note (Local Only)',
    shortLabel: 'Private Note',
    description:
      'Personal notes stored only in your browser (or session memory). Used to prepare enquiries, track acknowledgement references, and record follow-up reminders.',
  },
];

export const RECORD_CATEGORIES = [
  { id: 'allotment_notice', label: 'Allotment / Draw Notice' },
  { id: 'waiting_list', label: 'Waiting List Publication' },
  { id: 'draw_result', label: 'Draw Result' },
  { id: 'document_verification', label: 'Document Verification Stage' },
  { id: 'refund_or_cancellation', label: 'Refund / Cancellation Guidance' },
];

export const PUBLISHED_STATUS_OPTIONS = [
  { id: 'published', label: 'Published on official portal' },
  { id: 'open_for_review', label: 'Open for verification / review' },
  { id: 'stage_updated', label: 'Stage update noticed' },
  { id: 'awaiting_update', label: 'Awaiting authority publication' },
  { id: 'archived', label: 'Archived / superseded' },
  { id: 'source_unavailable', label: 'Source snapshot unavailable' },
];

/**
 * Verified official public portals checked on 2026-12-26.
 * No phone numbers, fees, deadlines, or eligibility figures are hardcoded here.
 */
export const AUTHORITATIVE_SOURCES = [
  {
    id: 'src-mhada-portal',
    title: 'MHADA Housing Lottery & Application Portal (IHLMS)',
    officialUrl: 'https://housing.mhada.gov.in/',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    publicationDate: '2026-01-15',
    effectiveDate: '2026-01-15',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'allotment_notice',
    scopeNote:
      'Official portal for MHADA scheme notifications, application workflows, and published lottery status updates. Confirm active brochures, dates, and fee schedules directly on the portal.',
  },
  {
    id: 'src-mhada-main',
    title: 'MHADA Official Authority Portal',
    officialUrl: 'https://www.mhada.gov.in/',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'waiting_list',
    scopeNote:
      'Main authority portal hosting board circulars, notices, public disclosures, and official contact channels. Do not rely on third-party mirrors for deadlines or contacts.',
  },
  {
    id: 'src-dda-eservices',
    title: 'DDA e-Services & Housing Portal',
    officialUrl: 'https://eservices.dda.org.in/',
    jurisdiction: 'Delhi (NCT)',
    authority: 'Delhi Development Authority (DDA)',
    publicationDate: '2026-02-01',
    effectiveDate: '2026-02-01',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'allotment_notice',
    scopeNote:
      'Official portal for DDA housing scheme circulars, brochures, online registration, and applicant status checks. Verify active scheme rules on the portal.',
  },
  {
    id: 'src-dda-main',
    title: 'DDA Main Official Website',
    officialUrl: 'https://dda.gov.in/',
    jurisdiction: 'Delhi (NCT)',
    authority: 'Delhi Development Authority (DDA)',
    publicationDate: '2026-01-10',
    effectiveDate: '2026-01-10',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'waiting_list',
    scopeNote:
      'Official DDA site for public notices, housing draw announcements, corrigenda, and authority disclosures.',
  },
  {
    id: 'src-tnhb-sales',
    title: 'TNHB Online Property Sales & Allotment Portal',
    officialUrl: 'https://propertysales.tnhb.tn.gov.in/',
    jurisdiction: 'Tamil Nadu',
    authority: 'Tamil Nadu Housing Board (TNHB)',
    publicationDate: '2026-03-01',
    effectiveDate: '2026-03-01',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'allotment_notice',
    scopeNote:
      'Official portal for TNHB online allotment listings, application tracking, and customer status checks. Confirm scheme-specific rules directly on the portal.',
  },
  {
    id: 'src-tnhb-main',
    title: 'Tamil Nadu Housing Board Official Website',
    officialUrl: 'https://tnhb.tn.gov.in/',
    jurisdiction: 'Tamil Nadu',
    authority: 'Tamil Nadu Housing Board (TNHB)',
    publicationDate: '2026-01-20',
    effectiveDate: '2026-01-20',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'waiting_list',
    scopeNote:
      'Official TNHB website for notifications, scheme details, guidelines, and published updates.',
  },
  {
    id: 'src-pmay-urban',
    title: 'PMAY-Urban 2.0 Official Portal (MoHUA)',
    officialUrl: 'https://pmaymis.gov.in/',
    jurisdiction: 'Central / Pan-India',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    publicationDate: '2026-01-01',
    effectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'document_verification',
    scopeNote:
      'Central MoHUA portal for PMAY-Urban scheme information and status portals. Verify vertical-specific criteria and state nodal processes directly on the portal.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralised Public Grievance Redress & Monitoring System',
    officialUrl: 'https://pgportal.gov.in/',
    jurisdiction: 'Central / Pan-India',
    authority: 'DARPG, Government of India',
    publicationDate: '2025-10-15',
    effectiveDate: '2025-10-15',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'grievance_process',
    scopeNote:
      'Official 24x7 central public grievance portal for central ministries and routing guidance. Check jurisdiction before choosing CPGRAMS versus state housing board grievance portals.',
  },
  {
    id: 'src-stale-archive-snapshot',
    title: 'Illustrative Older Waiting-List Notice Snapshot (Practice Entry)',
    officialUrl: 'https://housing.mhada.gov.in/',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    publicationDate: '2026-06-01',
    effectiveDate: '2026-06-01',
    lastVerifiedDate: '2026-07-10',
    availability: 'available',
    category: 'waiting_list',
    isSyntheticSnapshot: true,
    scopeNote:
      'Practice entry intentionally carrying an older verification date (>90 days) to demonstrate stale-source warnings. Do not treat as a current notice; check the live portal.',
  },
  {
    id: 'src-unavailable-feed-snapshot',
    title: 'Illustrative Unavailable Regional Draw Feed (Practice Entry)',
    officialUrl: 'https://tnhb.tn.gov.in/',
    jurisdiction: 'Tamil Nadu',
    authority: 'Tamil Nadu Housing Board (TNHB)',
    publicationDate: '2026-09-12',
    effectiveDate: '2026-09-12',
    lastVerifiedDate: '2026-09-12',
    availability: 'unavailable',
    availabilityReason:
      'Automated snapshot could not be retrieved for this practice entry. Check the official TNHB portal directly for current published notices.',
    category: 'refund_or_cancellation',
    isSyntheticSnapshot: true,
    scopeNote:
      'Practice entry demonstrating graceful unavailable-source handling without fabricating notice status or refund rules.',
  },
  {
    id: 'src-ka-janaspandana',
    title: 'Karnataka Janaspandana (iPGRS) Grievance Portal',
    officialUrl: 'https://janaspandana.karnataka.gov.in/',
    jurisdiction: 'Karnataka',
    authority: 'Government of Karnataka — iPGRS',
    publicationDate: '2025-11-15',
    effectiveDate: '2025-11-15',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'grievance_process',
    scopeNote:
      'Official integrated public grievance redressal portal for Karnataka state departments. Verify routing department before filing.',
  },
  {
    id: 'src-khb-main',
    title: 'Karnataka Housing Board (KHB) Official Website',
    officialUrl: 'https://www.khb.karnataka.gov.in/',
    jurisdiction: 'Karnataka',
    authority: 'Karnataka Housing Board (KHB)',
    publicationDate: '2026-02-15',
    effectiveDate: '2026-02-15',
    lastVerifiedDate: '2026-12-26',
    availability: 'available',
    category: 'allotment_notice',
    scopeNote:
      'Official KHB website for housing notifications, project circulars, and allotment announcements. Verify brochures and current instructions directly.',
  },
];

export const PROCESS_STAGES = [
  {
    id: 'stage-notification',
    order: 1,
    title: 'Scheme Notification & Brochure Check',
    summary:
      'Confirm the official notification number, issuing housing board, publication/effective date, and corrigenda directly on the authority portal.',
    verifyPoints: [
      'Match the notice URL to an official authority domain before reading or acting.',
      'Check whether any addendum or corrigendum supersedes the earlier PDF.',
      'Do not rely on unofficial agents or messaging-app forwards for dates or fees.',
    ],
    documentDependencies: [
      'Official scheme notification / brochure reference (no sensitive personal copy needed here)',
      'Corrigendum log reference (if issued by the authority)',
    ],
  },
  {
    id: 'stage-application',
    order: 2,
    title: 'Application Acknowledgement & Recordkeeping',
    summary:
      'After applying exclusively through the official portal, preserve only a masked reference note in this tracker and keep original receipts safely offline.',
    verifyPoints: [
      'Record only the masked acknowledgement format (never passwords, OTPs, or full ID numbers).',
      'Check the current published fee/refund policy directly in the official brochure — this tool does not estimate fees.',
    ],
    documentDependencies: [
      'Official submission acknowledgement reference (store masked locally)',
      'Official receipt reference from authorized payment channel (check brochure for refund terms)',
    ],
  },
  {
    id: 'stage-waiting-list',
    order: 3,
    title: 'Provisional / Final Waiting List Publication',
    summary:
      'Review published list versions, category labels, and any published objection or verification window listed by the issuing housing authority.',
    verifyPoints: [
      'Distinguish provisional/draft lists from final published allotment or waiting lists.',
      'Compare publication date and effective date whenever a revised list appears.',
      'Community observations about missing updates are unverified until confirmed on the official portal.',
    ],
    documentDependencies: [
      'Published provisional/final list version or circular date',
      'Screenshot or PDF citation note of the official notice header (personal details redacted)',
    ],
  },
  {
    id: 'stage-draw',
    order: 4,
    title: 'Lottery Draw Publication & Outcome',
    summary:
      'Review published draw results, winning unit numbers, and any published correction or re-draw notice listed by the issuing housing authority.',
    verifyPoints: [
      'Match the draw notice to an official authority domain before relying on outcomes.',
      'Verify that the published draw date, unit identifiers, and allotment status are current.',
      'Community observations about draw discrepancies are unverified until confirmed on the official portal.',
    ],
    documentDependencies: [
      'Published draw result notice or circular date',
      'Official draw outcome reference (personal allotment details redacted)',
    ],
  },
  {
    id: 'stage-verification',
    order: 5,
    title: 'Document Verification & Deficiency Follow-Up',
    summary:
      'Check which supporting documents the issuing authority explicitly specifies in its brochure or deficiency notice, and track pending vs submitted status without uploading originals here.',
    verifyPoints: [
      'Follow only the official document list published in your specific scheme notice.',
      'Log notice issue date, requested clarification item, and official submission mode.',
    ],
    documentDependencies: [
      'Authority-issued deficiency or verification call notice reference',
      'Checklist of documents explicitly named in the official brochure (verify locally; never upload full IDs here)',
    ],
  },
  {
    id: 'stage-grievance',
    order: 6,
    title: 'Enquiry, Grievance Filing & Response Tracking',
    summary:
      'Prepare a factual, chronological enquiry citing notice references and dates, submit it through the official housing board or state/central grievance portal, and track acknowledgement updates.',
    verifyPoints: [
      'Verify the appropriate first-level authority before escalating to a state grievance portal or CPGRAMS.',
      'State only verifiable dates, notice numbers, and masked references — never frame allegations as established findings.',
      'Keep copies of official responses with receipt dates and next follow-up actions.',
    ],
    documentDependencies: [
      'Chronological summary of prior official notices and enquiries',
      'Official grievance acknowledgement reference (masked in this tracker)',
      'Written official response record (when received)',
    ],
  },
  {
    id: 'stage-refund',
    order: 7,
    title: 'Refund / Cancellation & Reconciliation',
    summary:
      'Track refund requests, cancellation notices, and reconciliation against paid amounts. Verify refund timelines and policy directly in the official brochure.',
    verifyPoints: [
      'Confirm the refund eligibility policy and timeline directly in the official scheme brochure.',
      'Record only masked payment reference numbers; never store full bank account or payment details.',
      'If a refund is pending, cite the original payment acknowledgement reference and the authority\'s published refund processing time.',
    ],
    documentDependencies: [
      'Official refund/cancellation policy reference from the scheme brochure',
      'Original payment acknowledgement reference (masked locally)',
      'Any issued refund or rejection circular reference',
    ],
  },
];

export const DEFAULT_CHECKLIST_ITEMS = [
  {
    id: 'chk-verify-url',
    stageId: 'stage-notification',
    title: 'Verified scheme notice URL belongs to the official housing authority domain',
    required: true,
    checked: false,
    note: 'Confirm HTTPS and official portal suffix before relying on any circular.',
  },
  {
    id: 'chk-corrigendum',
    stageId: 'stage-notification',
    title: 'Checked for newer corrigenda or revised effective dates',
    required: true,
    checked: false,
    note: 'Compare publication date and last-verified date for stale-source warnings.',
  },
  {
    id: 'chk-masked-ack',
    stageId: 'stage-application',
    title: 'Recorded application/acknowledgement reference using masked format only',
    required: true,
    checked: false,
    note: 'Exclude passwords, OTPs, full Aadhaar/PAN, and bank account numbers.',
  },
  {
    id: 'chk-brochure-rules',
    stageId: 'stage-application',
    title: 'Confirmed current fee, refund, and eligibility rules directly in the official brochure',
    required: true,
    checked: false,
    note: 'Do not rely on third-party fee or deadline summaries.',
  },
  {
    id: 'chk-list-version',
    stageId: 'stage-waiting-list',
    title: 'Confirmed whether the published list is provisional, revised, or final',
    required: true,
    checked: false,
    note: 'Track status history whenever a revised list replaces an earlier one.',
  },
  {
    id: 'chk-draw-version',
    stageId: 'stage-draw',
    title: 'Confirmed whether the published draw result is final or subject to re-draw',
    required: true,
    checked: false,
    note: 'Track status history whenever a revised draw result replaces an earlier one.',
  },
  {
    id: 'chk-doc-deps',
    stageId: 'stage-verification',
    title: 'Mapped every document dependency cited in the official notice (offline originals kept safe)',
    required: true,
    checked: false,
    note: 'Keep sensitive ID scans offline; only track readiness status here.',
  },
  {
    id: 'chk-factual-draft',
    stageId: 'stage-grievance',
    title: 'Reviewed enquiry draft to ensure neutral, factual wording without unverified allegations',
    required: true,
    checked: false,
    note: 'Cite only official notice references, dates, and observed portal statuses.',
  },
  {
    id: 'chk-followup-route',
    stageId: 'stage-grievance',
    title: 'Identified the official grievance portal for the relevant jurisdiction',
    required: false,
    checked: false,
    note: 'Use state grievance portal (e.g. Aaple Sarkar, PGMS, Janaspandana, Mudhalvarin Mugavari) or CPGRAMS where applicable.',
  },
  {
    id: 'chk-refund-policy',
    stageId: 'stage-refund',
    title: 'Confirmed refund eligibility policy and timeline directly in the official brochure',
    required: true,
    checked: false,
    note: 'Do not rely on third-party fee or deadline summaries.',
  },
];

/**
 * Clearly labelled synthetic practice records illustrating official notices,
 * stale/unavailable source states, community observations, and private user notes.
 * None of these contain invented fees, contacts, deadlines, eligibility rules, or outcomes.
 */
export const SAMPLE_TRACKER_RECORDS = [
  {
    id: 'rec-mh-official-01',
    origin: 'official',
    isSynthetic: true,
    title: 'Illustrative Notice: Waiting-List Verification Stage Reference (Maharashtra)',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    category: 'waiting_list',
    publishedDate: '2026-12-01',
    effectiveDate: '2026-12-01',
    currentStatus: 'open_for_review',
    sourceId: 'src-mhada-portal',
    summary:
      'Synthetic practice record showing how an official published waiting-list notice is tracked alongside document dependencies and milestones. Confirm actual schemes and schedules on the live MHADA portal.',
    notices: [
      {
        id: 'not-mh-1',
        noticeRef: 'MHADA/WL/SYNTH-2026/01',
        title: 'Provisional waiting-list verification guidance (illustrative)',
        issuedDate: '2026-12-01',
        note: 'Synthetic reference only; check official portal for active notifications and dates.',
      },
    ],
    documentDependencies: [
      {
        id: 'dep-mh-1',
        name: 'Official application acknowledgement copy (offline)',
        status: 'ready',
        sourceNote: 'Verify required format in active scheme brochure.',
      },
      {
        id: 'dep-mh-2',
        name: 'Scheme-specific verification checklist from official notice',
        status: 'pending',
        sourceNote: 'Do not upload identity documents into this tracker.',
      },
    ],
    milestones: [
      { id: 'ms-mh-1', label: 'Notice reference logged', date: '2026-12-01', state: 'completed' },
      { id: 'ms-mh-2', label: 'Check live portal for corrigendum', date: '2026-12-10', state: 'in_progress' },
      { id: 'ms-mh-3', label: 'Document verification stage confirmation', date: '', state: 'pending' },
    ],
    acknowledgementRefs: [
      {
        id: 'ack-mh-1',
        maskedRef: 'MHD-***-42',
        channel: 'Official portal reference (illustrative)',
        loggedDate: '2026-12-02',
      },
    ],
    followUpActions: [
      {
        id: 'fa-mh-1',
        action: 'Verify current published waiting-list circular directly on housing.mhada.gov.in',
        owner: 'Resident',
        dueLabel: 'Before taking action (confirm portal date)',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-12-01',
        status: 'published',
        note: 'Illustrative notice recorded as published.',
        sourceLabel: 'Official portal reference',
      },
      {
        date: '2026-12-05',
        status: 'open_for_review',
        note: 'Marked open for verification review against official brochure.',
        sourceLabel: 'Official portal reference',
      },
    ],
  },
  {
    id: 'rec-mh-stale-02',
    origin: 'official',
    isSynthetic: true,
    title: 'Illustrative Older Notice: Stale Source Verification Example (Maharashtra)',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    category: 'allotment_notice',
    publishedDate: '2026-06-01',
    effectiveDate: '2026-06-01',
    currentStatus: 'stage_updated',
    sourceId: 'src-stale-archive-snapshot',
    summary:
      'Synthetic practice record linked to an older verification snapshot (>90 days old) to show how stale-source warnings alert residents to re-verify on the live official portal.',
    notices: [
      {
        id: 'not-mh-2',
        noticeRef: 'MHADA/ARC/SYNTH-2026/02',
        title: 'Earlier allotment notice snapshot (re-verify required)',
        issuedDate: '2026-06-01',
        note: 'Last verified date is intentionally stale to trigger review warning.',
      },
    ],
    documentDependencies: [
      {
        id: 'dep-mh-3',
        name: 'Latest corrigendum check against live portal',
        status: 'pending',
        sourceNote: 'Confirm whether an updated circular replaced this snapshot.',
      },
    ],
    milestones: [
      { id: 'ms-mh-4', label: 'Earlier notice captured', date: '2026-06-01', state: 'completed' },
      { id: 'ms-mh-5', label: 'Freshness re-verification overdue', date: '2026-07-10', state: 'attention' },
    ],
    acknowledgementRefs: [],
    followUpActions: [
      {
        id: 'fa-mh-2',
        action: 'Open official portal and flag source update via Correction / Reporting tab if superseded',
        owner: 'Resident / Maintainer',
        dueLabel: 'Confirm on live portal',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-06-01',
        status: 'published',
        note: 'Initial illustrative snapshot logged.',
        sourceLabel: 'Archived snapshot',
      },
      {
        date: '2026-07-10',
        status: 'stage_updated',
        note: 'Last verified date recorded (now older than 90 days).',
        sourceLabel: 'Archived snapshot',
      },
    ],
  },
  {
    id: 'rec-dl-draw-03',
    origin: 'official',
    isSynthetic: true,
    title: 'Illustrative Process Record: Draw Result & Grievance Tracking (Delhi)',
    jurisdiction: 'Delhi (NCT)',
    authority: 'Delhi Development Authority (DDA)',
    category: 'draw_result',
    publishedDate: '2026-12-10',
    effectiveDate: '2026-12-10',
    currentStatus: 'published',
    sourceId: 'src-dda-eservices',
    summary:
      'Synthetic practice record mapping how a resident organizes a housing draw result and cross-references the official Delhi DDA portal without assuming outcomes or entitlements.',
    notices: [
      {
        id: 'not-dl-1',
        noticeRef: 'DDA/DR/SYNTH-2026/03',
        title: 'Official draw result publication (illustrative)',
        issuedDate: '2026-12-10',
        note: 'Verify current DDA scheme draw instructions on eservices.dda.org.in.',
      },
    ],
    documentDependencies: [
      {
        id: 'dep-dl-1',
        name: 'Chronological draw outcome summary (factual, no PII)',
        status: 'ready',
        sourceNote: 'Generated via Draw Result tab.',
      },
      {
        id: 'dep-dl-2',
        name: 'Official grievance portal acknowledgement reference',
        status: 'pending',
        sourceNote: 'Store masked reference only after filing on the official portal.',
      },
    ],
    milestones: [
      { id: 'ms-dl-1', label: 'Official portal URLs verified', date: '2026-12-10', state: 'completed' },
      { id: 'ms-dl-2', label: 'Prepare factual enquiry draft', date: '', state: 'pending' },
    ],
    acknowledgementRefs: [],
    followUpActions: [
      {
        id: 'fa-dl-1',
        action: 'Check whether draw result belongs to DDA housing portal first before filing on PGMS',
        owner: 'Resident',
        dueLabel: 'Verify official routing',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-12-10',
        status: 'published',
        note: 'Synthetic reference added for process-guidance demonstration.',
        sourceLabel: 'DDA official portal reference',
      },
    ],
  },
  {
    id: 'rec-tn-refund-04',
    origin: 'official',
    isSynthetic: true,
    title: 'Illustrative Record: Refund & Cancellation Guidance (Tamil Nadu)',
    jurisdiction: 'Tamil Nadu',
    authority: 'Tamil Nadu Housing Board (TNHB)',
    category: 'refund_or_cancellation',
    publishedDate: '2026-09-12',
    effectiveDate: '2026-09-12',
    currentStatus: 'source_unavailable',
    sourceId: 'src-unavailable-feed-snapshot',
    summary:
      'Synthetic practice entry demonstrating what happens when an upstream notice snapshot is unavailable: the tracker flags the gap and points to tnhb.tn.gov.in rather than inventing status or refund rules.',
    notices: [
      {
        id: 'not-tn-1',
        noticeRef: 'TNHB/RFD/SYNTH-2026/04',
        title: 'Snapshot unavailable — verify live portal',
        issuedDate: '2026-09-12',
        note: 'Do not infer refund timelines or approval status while the source snapshot is unavailable.',
      },
    ],
    documentDependencies: [
      {
        id: 'dep-tn-1',
        name: 'Fresh check of official TNHB website notification page',
        status: 'pending',
        sourceNote: 'Verify publication date directly at tnhb.tn.gov.in.',
      },
    ],
    milestones: [
      { id: 'ms-tn-1', label: 'Snapshot retrieval attempted', date: '2026-09-12', state: 'attention' },
    ],
    acknowledgementRefs: [],
    followUpActions: [
      {
        id: 'fa-tn-1',
        action: 'Manually confirm notice status on tnhb.tn.gov.in or propertysales.tnhb.tn.gov.in',
        owner: 'Resident',
        dueLabel: 'Before acting',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-09-12',
        status: 'source_unavailable',
        note: 'Practice snapshot marked unavailable to validate fallback UX.',
        sourceLabel: 'Unavailable source indicator',
      },
    ],
  },
  {
    id: 'rec-ka-community-05',
    origin: 'community',
    isSynthetic: true,
    title: 'Community Observation: Draw Outcome PDF Link Reported Slow (Karnataka)',
    jurisdiction: 'Karnataka',
    authority: 'Karnataka Housing Board (KHB)',
    category: 'document_verification',
    publishedDate: '2026-12-18',
    effectiveDate: '2026-12-18',
    currentStatus: 'awaiting_update',
    sourceId: 'src-khb-main',
    summary:
      'UNVERIFIED synthetic community observation: Residents noted an intermittent delay loading a draw result page during peak hours. This is NOT an official outage declaration or policy change.',
    notices: [],
    documentDependencies: [
      {
        id: 'dep-ka-1',
        name: 'Independent verification on khb.karnataka.gov.in',
        status: 'pending',
        sourceNote: 'Verify officially before relying on community notes.',
      },
    ],
    milestones: [
      { id: 'ms-ka-1', label: 'Observation logged (unverified)', date: '2026-12-18', state: 'in_progress' },
    ],
    acknowledgementRefs: [],
    followUpActions: [
      {
        id: 'fa-ka-1',
        action: 'Cross-check live portal status directly; do not treat observation as an official finding',
        owner: 'Community / Resident',
        dueLabel: 'Optional check',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-12-18',
        status: 'awaiting_update',
        note: 'Community observation added as unverified note.',
        sourceLabel: 'Community observation (unverified)',
      },
    ],
  },
  {
    id: 'rec-central-private-06',
    origin: 'private_note',
    isSynthetic: true,
    title: 'Private Note: Personal Document Readiness Check (PMAY-U 2.0 / Draw)',
    jurisdiction: 'Central / Pan-India',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    category: 'document_verification',
    publishedDate: '2026-12-20',
    effectiveDate: '2026-12-20',
    currentStatus: 'open_for_review',
    sourceId: 'src-pmay-urban',
    summary:
      'Local-only synthetic private note illustrating how residents track their own preparation reminders separately from official public records and community observations.',
    notices: [],
    documentDependencies: [
      {
        id: 'dep-in-1',
        name: 'Offline checklist of brochure-specified documents',
        status: 'pending',
        sourceNote: 'Stored offline only; never enter full ID numbers here.',
      },
    ],
    milestones: [
      { id: 'ms-in-1', label: 'Draft reminder saved locally', date: '2026-12-20', state: 'completed' },
    ],
    acknowledgementRefs: [
      {
        id: 'ack-in-1',
        maskedRef: 'CPG-***-19',
        channel: 'Example masked grievance ref (illustrative)',
        loggedDate: '2026-12-20',
      },
    ],
    followUpActions: [
      {
        id: 'fa-in-1',
        action: 'Confirm whether query should go to state housing board first before CPGRAMS',
        owner: 'Self (local note)',
        dueLabel: 'Before filing',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-12-20',
        status: 'open_for_review',
        note: 'Private local reminder created.',
        sourceLabel: 'Private user note',
      },
    ],
  },
  {
    id: 'rec-mh-refund-07',
    origin: 'official',
    isSynthetic: true,
    title: 'Illustrative Record: Refund Request & Reconciliation (Maharashtra)',
    jurisdiction: 'Maharashtra',
    authority: 'Maharashtra Housing and Area Development Authority (MHADA)',
    category: 'refund_or_cancellation',
    publishedDate: '2026-11-15',
    effectiveDate: '2026-11-15',
    currentStatus: 'open_for_review',
    sourceId: 'src-mhada-portal',
    summary:
      'Synthetic practice record tracking a refund request against a previous allotment, including payment reference and reconciliation steps. Confirm refund policy directly on the MHADA portal.',
    notices: [
      {
        id: 'not-mh-3',
        noticeRef: 'MHADA/RFD/SYNTH-2026/07',
        title: 'Illustrative refund request reference (practice entry)',
        issuedDate: '2026-11-15',
        note: 'Synthetic reference only; confirm refund eligibility and timeline on the live portal.',
      },
    ],
    documentDependencies: [
      {
        id: 'dep-mh-4',
        name: 'Original payment acknowledgement reference (offline, masked)',
        status: 'ready',
        sourceNote: 'Masked reference only; never store full bank or payment details.',
      },
      {
        id: 'dep-mh-5',
        name: 'Refund policy checklist from scheme brochure',
        status: 'pending',
        sourceNote: 'Confirm refund eligibility and processing time on the official portal.',
      },
    ],
    milestones: [
      { id: 'ms-mh-6', label: 'Refund request initiated', date: '2026-11-15', state: 'completed' },
      { id: 'ms-mh-7', label: 'Refund policy verified on portal', date: '', state: 'pending' },
    ],
    acknowledgementRefs: [
      {
        id: 'ack-mh-2',
        maskedRef: 'MHD-***-17',
        channel: 'Official portal reference (illustrative)',
        loggedDate: '2026-11-16',
      },
    ],
    followUpActions: [
      {
        id: 'fa-mh-3',
        action: 'Track refund status on MHADA portal and escalate via grievance if overdue',
        owner: 'Resident',
        dueLabel: 'Before taking action (confirm portal date)',
        completed: false,
      },
    ],
    statusHistory: [
      {
        date: '2026-11-15',
        status: 'open_for_review',
        note: 'Refund request recorded with masked payment reference.',
        sourceLabel: 'Official portal reference',
      },
      {
        date: '2026-11-20',
        status: 'open_for_review',
        note: 'Checked portal for refund processing timeline.',
        sourceLabel: 'Official portal reference',
      },
    ],
  },
];

export const CORRECTION_ISSUE_TYPES = [
  { id: 'stale_date', label: 'Outdated / stale verification date or notice' },
  { id: 'broken_url', label: 'Broken, redirected, or unavailable official URL' },
  { id: 'wrong_authority', label: 'Incorrect jurisdiction or responsible authority mapping' },
  { id: 'unverified_claim', label: 'Observation or wording reads like an unverified official claim' },
  { id: 'missing_notice', label: 'New official circular or corrigendum needs indexing' },
  { id: 'privacy_issue', label: 'Sensitive personal data detected in a public record' },
  { id: 'draw_discrepancy', label: 'Published draw result differs from observed outcome' },
  { id: 'refund_delay', label: 'Refund payment delayed beyond published timeline' },
];

/**
 * Non-determination notice for the draw result and reconciliation domain.
 * Residents should confirm lottery outcomes, refund eligibility, and statutory
 * deadlines directly with the issuing authority.
 */
export const NON_DETERMINATION_NOTICE_DRAW =
  'Draw outcome & refund reconciliation notice: This explorer helps residents organize published draw results, refund requests, and process stages. It does NOT determine lottery winners, refund approval amounts, or statutory deadlines. Confirm all outcomes directly on the official authority portal.';

/**
 * Non-determination notice for the waiting list domain.
 * Residents should confirm waiting-list rank, eligibility, and statutory
 * deadlines directly with the issuing authority.
 */
export const NON_DETERMINATION_NOTICE_WAITING =
  'Waiting list notice: This explorer helps residents organize published waiting-list notices and process stages. It does NOT determine waiting-list rank, eligibility, or statutory deadlines. Confirm all details directly on the official authority portal.';