/**
 * Authoritative source catalog, jurisdiction taxonomy, billing dispute types,
 * escalation stages, plain-language glossary, multilingual-ready UI strings,
 * and explicitly marked illustrative examples for the Telecom Complaint
 * Escalation & Network Outage Evidence Workbench (#6078).
 *
 * Civic boundaries:
 * - Only vetted official Government of India `.gov.in` URLs already referenced
 *   in this repository are listed as authoritative pointers.
 * - Zero fabricated phone numbers, email addresses, fees, live statuses, or
 *   guaranteed deadlines.
 * - Illustrative state/district/municipal/provider-level records are explicitly
 *   flagged `isSyntheticExample: true` with invented reference IDs and zero PII.
 */

export const WORKBENCH_REFERENCE_DATE = '2026-12-29';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const NON_AUTHORITY_DISCLAIMER =
  'Civic Help Setu is an independent civic-information platform, not a government authority, regulator, consumer commission, or telecom provider. This workbench helps residents understand published processes and organize private evidence locally in the browser. It does not file complaints, issue official decisions, determine eligibility or compensation, or guarantee resolution.';

export const PRIVACY_NOTICE =
  'Collect the minimum facts only. Do not enter OTPs, passwords, SIM PIN/PUK, full account or docket numbers, full call-detail records (CDRs), Aadhaar, PAN, bank account numbers, IFSC codes, card details, UPI IDs, personal phone numbers, or other subscribers’ details. Sensitive patterns are flagged and redacted from logs, audit history, and exports.';

export const CONTENT_KINDS = Object.freeze({
  AUTHORITATIVE_SOURCE: 'authoritative_source',
  SYNTHETIC_EXAMPLE: 'synthetic_example',
  GENERAL_GUIDANCE: 'general_guidance',
  USER_NOTE: 'user_note',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'conflicting',
  'unavailable',
  'superseded',
  'incomplete',
]);

export const SERVICE_TYPES = Object.freeze(['Mobile', 'Broadband', 'Landline']);

export const TICKET_RESPONSES = Object.freeze([
  'Awaiting response',
  'Unresolved after response',
  'Resolved',
]);

export const APPEAL_STATES = Object.freeze([
  'Not appealed',
  'Appeal pending',
  'Provider stages exhausted, still unresolved',
  'Resolved on appeal',
]);

export const BILLING_DISPUTE_CATEGORIES = Object.freeze([
  { id: 'unauthorized_vas', label: 'Unauthorized value-added service (VAS) or add-on charge' },
  { id: 'roaming_or_data', label: 'Incorrect roaming, tariff, or data-usage charge' },
  { id: 'post_disconnection', label: 'Billing after disconnection or mobile number porting' },
  { id: 'outage_rental', label: 'Recurring rental billed during extended service outage' },
  { id: 'duplicate_charge', label: 'Duplicate bill payment or unreflected recharge credit' },
  { id: 'other_billing', label: 'Other billing discrepancy (describe without bank details)' },
]);

export const BILLING_DISPUTE_STATUSES = Object.freeze([
  'Preparing evidence',
  'Written protest sent to provider',
  'Provider under review (user-recorded)',
  'Credit or adjustment received (user-recorded)',
  'Unresolved — ready to review escalation route',
]);

export const OUTAGE_IMPACT_TYPES = Object.freeze([
  'Complete loss of signal or internet',
  'Intermittent drops / frequent disconnections',
  'Severe speed degradation',
  'Voice call drops / incoming calls failing',
  'SMS / OTP delivery delay or failure',
]);

/**
 * Distinct jurisdiction boundaries.
 * Rules from different authorities must NEVER be combined into one unqualified checklist.
 */
export const JURISDICTION_LEVELS = Object.freeze([
  {
    id: 'national',
    label: 'National / Central',
    shortLabel: 'National',
    authorityExamples: 'TRAI, DoT, DARPG (CPGRAMS), Department of Consumer Affairs (NCH / e-Jagriti)',
    boundaryNote:
      'Central regulations, public grievance facilitation after provider stages, and national consumer-dispute portals. Does not replace provider complaint centres.',
  },
  {
    id: 'state',
    label: 'State / Telecom Circle (LSA)',
    shortLabel: 'State / LSA',
    authorityExamples: 'Licensed Service Area (LSA) units, State Consumer Disputes Redressal Commission',
    boundaryNote:
      'Provider appellate authorities and consumer forums operate by circle/LSA or state territorial jurisdiction. Confirm the exact circle or state before relying on a route.',
  },
  {
    id: 'district',
    label: 'District',
    shortLabel: 'District',
    authorityExamples: 'District Consumer Disputes Redressal Commission (DCDRC), District Telecom Committee',
    boundaryNote:
      'District consumer commissions handle deficiency-in-service disputes within statutory monetary and territorial limits; verify fees and jurisdiction directly on e-Jagriti.',
  },
  {
    id: 'municipal',
    label: 'Municipal / Local Body',
    shortLabel: 'Municipal',
    authorityExamples: 'Municipal corporation, ward office, public works road-cut restoration desk',
    boundaryNote:
      'Local bodies regulate road excavation, trench restoration, and local Right-of-Way permissions that may cause fibre cuts. They do not adjudicate telecom bills.',
  },
  {
    id: 'agency',
    label: 'Provider / Agency',
    shortLabel: 'Agency / Provider',
    authorityExamples: 'Telecom Service Provider (TSP) Complaint Centre & Appellate Authority',
    boundaryNote:
      'First-level complaint handling and internal appeals sit with your specific provider and plan terms. Always verify current contacts on the provider portal or TRAI directory.',
  },
]);

/**
 * Local client-side workflow guard (NOT server-side authentication).
 */
export const ACTOR_ROLES = Object.freeze([
  {
    id: 'resident',
    label: 'Resident (Read & Organize Evidence)',
    description:
      'Can log private outage windows, masked complaint tickets, billing disputes, personal notes, and export a redacted summary. Cannot alter official source verification status.',
    canReviewRecords: false,
    canUpdateStatus: false,
    canPublishAmendment: false,
  },
  {
    id: 'reviewer',
    label: 'Reviewer (Local Workflow Guard)',
    description:
      'Local demonstration mode only — not server authentication. Unlocks source validation, duplicate review, reviewer notes, status changes, and amendment archiving.',
    canReviewRecords: true,
    canUpdateStatus: true,
    canPublishAmendment: true,
  },
]);

/**
 * Cross-navigation links to existing Civic Help Setu tools so residents can
 * discover adjacent workflows without duplicating their exact purpose.
 */
export const RELATED_CIVIC_TOOLS = Object.freeze([
  {
    to: '/learn/telecom-outage-planner',
    label: 'Telecom Outage Evidence Planner (PNG preview attachments)',
    scope: 'Focused single-case outage window log with local redacted PNG screenshot previews.',
  },
  {
    to: '/learn/3163-telecom-complaint-escalation',
    label: 'Telecom Complaint Escalation Route Guide (#3163)',
    scope: 'Provider- and circle-oriented complaint escalation overview.',
  },
  {
    to: '/learn/telecom-tower-permission-register',
    label: 'Telecom Tower Permission Notice Register (#6127)',
    scope: 'Right-of-Way, tower siting, and EMF notice tracking.',
  },
  {
    to: '/learn/public-utility-outage-correlation-dashboard',
    label: 'Public Utility Outage Correlation Dashboard (#6963)',
    scope: 'Cross-utility correlation across power, water, drainage, gas, streetlights, and telecom.',
  },
]);

/**
 * Authoritative sources vetted in this repository plus clearly labelled
 * synthetic illustrative records demonstrating every integrity state.
 */
export const INITIAL_SOURCE_RECORDS = Object.freeze([
  {
    id: 'src-trai-tccrr-4th-2026',
    sourceRef: 'TRAI-REG-07-2026',
    topicKey: 'trai-appeal-window',
    title: 'TRAI · Telecom Consumers Complaint Redressal (Fourth Amendment) Regulations, 2026 (07 of 2026)',
    issuingAuthority: 'Telecom Regulatory Authority of India (TRAI)',
    jurisdiction: {
      level: 'national',
      name: 'India (access and internet services, subject to stated exceptions)',
      code: 'IN',
    },
    recordType: 'Binding regulation',
    sourceUrl: 'https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf#page=1',
    sourceVersion: 'Fourth Amendment (07 of 2026)',
    publicationDate: '2026-11-02',
    effectiveDate: '2026-12-02',
    lastVerifiedAt: '2026-12-26',
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Substitutes the Regulation 9(3) appeal period from 30 days to 15 days after the applicable Regulation 8 resolution limit. Most provisions commence after 30 days (others after 60 or 90 days). Some internet providers at or below 10,000 subscribers are excepted from these regulations but must maintain a suitable complaint mechanism.',
    versionHistory: [
      {
        version: 'Principal Regulations (2012, prior 30-day appeal text)',
        publicationDate: '2012-01-05',
        effectiveDate: '2012-01-05',
        status: 'superseded',
        note: 'Appeal window in Regulation 9(3) amended by Fourth Amendment (07 of 2026). Check exact commencement dates directly in the gazette PDF.',
      },
    ],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-trai-complaint-faq',
    sourceRef: 'TRAI-FAQ-COMPLAINT',
    topicKey: 'trai-appeal-window',
    title: 'TRAI · Complaint Centre and Provider Appeal FAQ',
    issuingAuthority: 'Telecom Regulatory Authority of India (TRAI)',
    jurisdiction: {
      level: 'national',
      name: 'India (provider and service-area specific)',
      code: 'IN',
    },
    recordType: 'Official guidance',
    sourceUrl: 'https://www.trai.gov.in/faqcategory/complaint',
    sourceVersion: 'FAQ snapshot (page last updated 2026-12-24)',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-12-26',
    verificationStatus: 'conflicting',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Conflict flagged: This FAQ page still cites a 30-day appeal period after the Regulation 8 limit, which conflicts with the effective Fourth Amendment (07 of 2026) substituting 15 days in Regulation 9(3). Confirm the current regulation and provider appeal instructions before acting; this workbench does not compute a binding deadline.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-dot-pg-wing',
    sourceRef: 'DOT-AR-2024-25-7.2.2',
    topicKey: 'dot-public-grievance',
    title: 'Department of Telecommunications · Grievance Redressal & Public Grievance Wing',
    issuingAuthority: 'Department of Telecommunications (DoT), Government of India',
    jurisdiction: {
      level: 'national',
      name: 'India (central public grievance route after provider stages)',
      code: 'IN',
    },
    recordType: 'Official guidance',
    sourceUrl: 'https://www.dot.gov.in/static/uploads/2025/07/ede9c96ddd5253a339f3c6f4cabbcc7d.pdf#page=260',
    sourceVersion: 'Annual Report 2024–25 · section 7.2.2',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-12-26',
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Identifies the telecom service provider as primarily responsible for service, billing, and quality grievances. The DoT Public Grievance Wing acts as a facilitator after provider-level channels are exhausted; no specific outcome is guaranteed.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-cpgrams-portal',
    sourceRef: 'DARPG-CPGRAMS',
    topicKey: 'dot-public-grievance',
    title: 'CPGRAMS · Official Central Public Grievance Portal',
    issuingAuthority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    jurisdiction: {
      level: 'national',
      name: 'India (grievances concerning central ministries/departments)',
      code: 'IN',
    },
    recordType: 'Official service portal',
    sourceUrl: 'https://pgportal.gov.in/',
    sourceVersion: 'Live portal pointer — confirm routing on portal',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-12-26',
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Use only where the DoT public-grievance facilitation route applies after exhausting both provider-level stages. CPGRAMS does not replace the provider complaint centre or appellate authority.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-nch-portal',
    sourceRef: 'DCA-NCH-1915',
    topicKey: 'consumer-billing-redressal',
    title: 'National Consumer Helpline (NCH) · Pre-litigation Consumer Guidance',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: {
      level: 'national',
      name: 'India (consumer deficiency-in-service guidance)',
      code: 'IN',
    },
    recordType: 'Official service portal',
    sourceUrl: 'https://consumerhelpline.gov.in',
    sourceVersion: 'Live portal pointer — verify scope on portal',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-12-19',
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Official consumer helpline ecosystem for billing and deficiency-in-service grievances. Separate from TRAI regulation enforcement; confirm current channels and eligibility on consumerhelpline.gov.in.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-ejagriti-portal',
    sourceRef: 'DCA-EJAGRITI',
    topicKey: 'consumer-commission-filing',
    title: 'e-Jagriti · Consumer Disputes Redressal Commission Portal',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: {
      level: 'district',
      name: 'District / State / National Consumer Commissions (verify pecuniary & territorial rules)',
      code: 'IN-CC',
    },
    recordType: 'Official filing portal',
    sourceUrl: 'https://e-jagriti.gov.in',
    sourceVersion: 'Live portal pointer — verify fees & jurisdiction on portal',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-12-19',
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Official portal for consumer commissions (DCDRC / SCDRC / NCDRC). Civic Help Setu does not verify filing fees, pecuniary thresholds, or legal merits — confirm directly on e-Jagriti.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-sanchar-saathi',
    sourceRef: 'DOT-SANCHAR-SAATHI',
    topicKey: 'fraud-vs-outage-boundary',
    title: 'DoT Sanchar Saathi (Chakshu) · Suspected Telecom Fraud Boundary',
    issuingAuthority: 'Department of Telecommunications (DoT), Government of India',
    jurisdiction: {
      level: 'national',
      name: 'India (suspected fraud impersonation — distinct from outage/billing)',
      code: 'IN',
    },
    recordType: 'Official safety portal',
    sourceUrl: 'https://sancharsaathi.gov.in',
    sourceVersion: 'Live portal pointer',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '2026-12-19',
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    summary:
      'Use for suspected fraud calls/SMS (fake KYC, disconnection threats, TRAI/police impersonation) — NOT for routine network outages or billing disputes. If financial loss occurred, report immediately on https://cybercrime.gov.in.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-synth-lsa-notice',
    sourceRef: 'DEMO-LSA-2026-004',
    topicKey: 'provider-lsa-appellate',
    title: '[Illustrative Example] Sample State / LSA Appellate Contact Checklist Template',
    issuingAuthority: 'Synthetic Demonstration Record (NOT a real authority)',
    jurisdiction: {
      level: 'state',
      name: 'Example Telecom Circle / LSA (verify your actual circle)',
      code: 'DEMO',
    },
    recordType: 'Illustrative template',
    sourceUrl: 'https://dot.gov.in',
    sourceVersion: 'v1-demo',
    publicationDate: '2026-04-10',
    effectiveDate: '2026-04-15',
    lastVerifiedAt: '2026-04-20',
    verificationStatus: 'stale',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    summary:
      'Illustrative stale record (>180 days since last verification) showing why circle-specific appellate contacts must be rechecked directly on the provider or TRAI website rather than relying on outdated templates.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-synth-municipal-row',
    sourceRef: 'DEMO-MUN-ROW-2026-11',
    topicKey: 'municipal-road-cut-fibre',
    title: '[Illustrative Example] Ward Road-Cut Restoration Notice Affecting Fibre Outage',
    issuingAuthority: 'Synthetic Municipal Works Desk (NOT a real notice)',
    jurisdiction: {
      level: 'municipal',
      name: 'Example Municipal Ward (local body boundary only)',
      code: 'DEMO-M',
    },
    recordType: 'Illustrative notice',
    sourceUrl: '',
    sourceVersion: 'v1-demo',
    publicationDate: '2026-12-01',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'incomplete',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    summary:
      'Illustrative incomplete record missing an official notice URL and verification date. Local road-cut permissions explain fibre-damage context only; municipal offices do not decide telecom billing disputes.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
  {
    id: 'src-synth-agency-mirror',
    sourceRef: 'DEMO-TSP-TARIFF-ARCHIVE',
    topicKey: 'provider-billing-terms',
    title: '[Illustrative Example] Archived Provider Tariff & Billing Terms Mirror',
    issuingAuthority: 'Synthetic Telecom Provider Notice (NOT a real link)',
    jurisdiction: {
      level: 'agency',
      name: 'Provider-specific plan terms (verify directly with your TSP)',
      code: 'DEMO-A',
    },
    recordType: 'Illustrative archive pointer',
    sourceUrl: 'https://trai.gov.in',
    sourceVersion: 'v1-demo-unavailable',
    publicationDate: '2026-06-01',
    effectiveDate: '2026-06-15',
    lastVerifiedAt: '2026-06-20',
    verificationStatus: 'unavailable',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    summary:
      'Illustrative record demonstrating how an inaccessible or removed provider PDF is flagged as unavailable for review instead of silently disappearing or guessing plan terms.',
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [],
  },
]);

/**
 * Escalation routes kept strictly separated by jurisdiction/authority boundary.
 * Never claims a guaranteed outcome or invents statutory timelines.
 */
export const ESCALATION_ROUTES = Object.freeze([
  {
    id: 'route-agency-centre',
    order: 1,
    jurisdictionLevel: 'agency',
    authority: 'Provider Complaint Centre (TSP)',
    whenToUse: 'First step for outages, speed drops, call failures, or billing disputes.',
    whatToKeep: 'Docket suffix (last 4 characters), registration IST time, acknowledgement copy, and any provider-stated target date (target date is NOT a statutory deadline).',
    sourceId: 'src-dot-pg-wing',
    caveat: 'Start a separate record when switching providers. Do not share OTPs or SIM PIN/PUK.',
  },
  {
    id: 'route-state-appellate',
    order: 2,
    jurisdictionLevel: 'state',
    authority: 'Provider Appellate Authority (Circle / LSA level)',
    whenToUse: 'After an unsatisfactory response or once you have independently verified the applicable resolution period elapsed.',
    whatToKeep: 'Stage-1 docket reference, response summary, itemized bill or outage log, and proof of appeal submission.',
    sourceId: 'src-trai-tccrr-4th-2026',
    caveat:
      'SOURCE CONFLICT ACTIVE: TRAI Fourth Amendment (2026) cites 15 days under Reg 9(3), whereas the TRAI FAQ still displays 30 days. Verify the current applicable rule and provider circle instructions promptly.',
  },
  {
    id: 'route-national-dot-cpgrams',
    order: 3,
    jurisdictionLevel: 'national',
    authority: 'DoT Public Grievance Wing / CPGRAMS',
    whenToUse: 'Only after exhausting both provider Complaint Centre and provider Appellate Authority routes.',
    whatToKeep: 'Both provider-stage references, chronology of events, and redacted outage/billing evidence.',
    sourceId: 'src-cpgrams-portal',
    caveat: 'DoT acts as a facilitator; CPGRAMS does not replace provider channels and guarantees no outcome.',
  },
  {
    id: 'route-district-consumer',
    order: 4,
    jurisdictionLevel: 'district',
    authority: 'Consumer Helpline (NCH) / Consumer Commission (DCDRC via e-Jagriti)',
    whenToUse: 'Separate consumer-law pathway for unresolved deficiency in service or disputed billing.',
    whatToKeep: 'Invoices, written protest notes, provider replies, payment receipts (with account/card numbers redacted), and chronology.',
    sourceId: 'src-ejagriti-portal',
    caveat: 'Verify territorial jurisdiction, monetary thresholds, and official fees directly on e-Jagriti. Not a substitute for legal advice.',
  },
  {
    id: 'route-municipal-row',
    order: 5,
    jurisdictionLevel: 'municipal',
    authority: 'Municipal / Local Body Works Desk (context only)',
    whenToUse: 'Only when a visible public road-cut, trenching, or civic excavation may explain a local fibre or cable outage.',
    whatToKeep: 'Date, coarse street/ward landmark, and any publicly posted municipal notice reference.',
    sourceId: 'src-synth-municipal-row',
    caveat: 'Local bodies do not adjudicate telecom billing disputes or provider SLA complaints.',
  },
]);

/**
 * Plain-language citizen journey with required vs. optional evidence.
 */
export const CITIZEN_JOURNEY_STEPS = Object.freeze([
  {
    id: 'step-service-scope',
    title: 'Step 1 · Confirm provider, service, and jurisdiction boundary',
    plainLanguage:
      'Pick your service type (mobile, broadband, or landline), State/UT or telecom circle, and a coarse town or district label. Keep one case record per provider.',
    requiredEvidence: [
      { id: 'ev-provider-alias', label: 'Provider name or alias and service type' },
      { id: 'ev-circle-locality', label: 'State/UT (circle/LSA) and coarse town or district' },
    ],
    optionalEvidence: [
      { id: 'ev-plan-label', label: 'Broad plan category (e.g., postpaid fibre — no bill account number)' },
      { id: 'ev-row-notice', label: 'Public municipal road-cut notice reference (if fibre cut is visible locally)' },
    ],
  },
  {
    id: 'step-outage-log',
    title: 'Step 2 · Record network outage intervals accurately',
    plainLanguage:
      'Log separate start and end times in India Standard Time (IST) for each drop. Leave end blank if the connection is still down — open outages are excluded from total minutes rather than estimated.',
    requiredEvidence: [
      { id: 'ev-outage-timestamps', label: 'At least one outage start time (IST) with impact description' },
    ],
    optionalEvidence: [
      { id: 'ev-speed-readings', label: 'Download/upload speed and latency readings with test conditions' },
      { id: 'ev-neighbour-check', label: 'Note whether outage appears area-wide (no other subscriber names/numbers)' },
    ],
  },
  {
    id: 'step-dockets-billing',
    title: 'Step 3 · Track complaint dockets and billing disputes separately',
    plainLanguage:
      'Record only the last 4 characters of each docket reference. Keep billing disputes (unauthorized VAS, roaming charges, post-disconnection bills) in the Billing tab with masked amounts.',
    requiredEvidence: [
      { id: 'ev-docket-ref', label: 'Provider complaint date and masked docket suffix (up to 4 chars)' },
      { id: 'ev-provider-response', label: 'Provider acknowledgement or response status (user-entered record)' },
    ],
    optionalEvidence: [
      { id: 'ev-itemized-bill', label: 'Redacted copy of itemized bill & payment receipt kept privately offline' },
      { id: 'ev-protest-letter', label: 'Summary of written billing protest (no bank, UPI, or card digits)' },
    ],
  },
  {
    id: 'step-verify-escalate',
    title: 'Step 4 · Verify official sources before escalating across authorities',
    plainLanguage:
      'Check the Sources tab for conflicts, stale dates, or unavailable links before escalating from Provider Complaint Centre → Appellate Authority → DoT/CPGRAMS or Consumer Commission.',
    requiredEvidence: [
      { id: 'ev-stage-records', label: 'Both Stage-1 and Stage-2 references retained before checking DoT/CPGRAMS' },
      { id: 'ev-source-check', label: 'Current rule text checked directly on the official .gov.in portal' },
    ],
    optionalEvidence: [
      { id: 'ev-privacy-review', label: 'Final privacy check completed before printing or exporting summary' },
    ],
  },
]);

/**
 * Plain-language glossary explaining unfamiliar official terms.
 */
export const OFFICIAL_GLOSSARY = Object.freeze([
  {
    term: 'Docket number',
    meaning: 'The tracking reference issued by your telecom provider when you register a complaint. Store only the last 4 characters in this workbench to stay private.',
  },
  {
    term: 'LSA / Telecom Circle',
    meaning: 'Licensed Service Area — the geographic region (often a state or metro area) used by telecom providers to organize complaint desks and appellate authorities.',
  },
  {
    term: 'TCCRR (2012, amended 2026)',
    meaning: 'Telecom Consumers Complaint Redressal Regulations issued by TRAI. Sets the two-tier provider framework (Complaint Centre and Appellate Authority). The 2026 Fourth Amendment changed the Reg 9(3) appeal window.',
  },
  {
    term: 'Regulation 8 / Regulation 9(3)',
    meaning: 'Regulation 8 relates to complaint-centre handling time limits; Regulation 9(3) governs the window to appeal to the provider’s Appellate Authority after that limit expires.',
  },
  {
    term: 'Appellate Authority',
    meaning: 'The senior internal appeal desk of your telecom provider (separate from the first-line complaint centre). TRAI itself does not adjudicate individual complaints.',
  },
  {
    term: 'CPGRAMS',
    meaning: 'Centralised Public Grievance Redress and Monitoring System (pgportal.gov.in). Used for central government public grievances — including DoT facilitation after provider stages are exhausted.',
  },
  {
    term: 'CDR (Call Detail Record)',
    meaning: 'A log of call times, durations, and numbers. Keep full CDRs private; never upload or export another person’s phone number.',
  },
  {
    term: 'VAS (Value-Added Service)',
    meaning: 'Optional paid add-ons (caller tunes, alerts, packs) separate from the base telecom plan. Disputed VAS charges should be documented with activation/deactivation timestamps.',
  },
  {
    term: 'DCDRC / e-Jagriti',
    meaning: 'District Consumer Disputes Redressal Commission and the Department of Consumer Affairs filing portal (e-jagriti.gov.in) for consumer deficiency-in-service complaints.',
  },
  {
    term: 'Sanchar Saathi (Chakshu)',
    meaning: 'DoT portal (sancharsaathi.gov.in) for reporting suspected telecom fraud impersonation — distinct from outages, spam, or routine billing disputes.',
  },
  {
    term: 'RoW (Right of Way)',
    meaning: 'Permissions issued by local bodies or road authorities to lay or excavate telecom fibre/cables.',
  },
  {
    term: 'Superseded / Stale / Conflicting',
    meaning: 'Superseded means replaced by a newer amendment (archived for audit). Stale means not re-verified within 180 days. Conflicting means two published sources disagree and must be checked directly.',
  },
]);

/**
 * Multilingual-ready UI message catalog (`en` default + `hi` starter pack).
 */
export const I18N_MESSAGES = Object.freeze({
  en: {
    eyebrow: 'Independent Civic Information',
    badge: 'Local-Only Evidence Workbench',
    title: 'Telecom Complaint Escalation & Network Outage Evidence Workbench',
    subtitle:
      'Organize masked complaint references, deduplicated outage logs, billing disputes, and verified jurisdiction-separated escalation routes — without exposing personal credentials or claiming official status.',
    tabSources: 'Sources & Routes',
    tabOutage: 'Outage & Dockets',
    tabBilling: 'Billing Disputes',
    tabJourney: 'Checklist & Chronology',
    tabReview: 'Change Log & Review',
    tabSummary: 'Printable Summary',
    offlineBanner:
      'Offline mode: local evidence tools and saved drafts continue working. Recheck external .gov.in source links once reconnected.',
    compactLabel: 'Low-bandwidth compact view',
    saveDraftLabel: 'Save draft in this browser (consent-gated local storage)',
    userNoteBadge: 'User-entered note — NOT official status',
    conflictHeading: 'Active Source Conflict: TRAI Appeal Window (15 days vs. 30 days)',
    loadingTitle: 'Loading telecom workbench',
    emptyTitle: 'No source records indexed',
    errorTitle: 'Unable to load telecom workbench',
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक जानकारी',
    badge: 'केवल स्थानीय साक्ष्य कार्यस्थल',
    title: 'दूरसंचार शिकायत वृद्धि एवं नेटवर्क आउटेज साक्ष्य कार्यस्थल',
    subtitle:
      'छिपे हुए (masked) शिकायत संदर्भ, नेटवर्क आउटेज समय-सारणी, बिलिंग विवाद और अधिकार-क्षेत्र के अनुसार अलग-अलग आधिकारिक वृद्धि मार्ग व्यवस्थित करें। यह कोई सरकारी प्राधिकरण नहीं है।',
    tabSources: 'स्रोत और मार्ग',
    tabOutage: 'आउटेज और टिकट',
    tabBilling: 'बिलिंग विवाद',
    tabJourney: 'चेकलिस्ट और कालक्रम',
    tabReview: 'बदलाव लॉग और समीक्षा',
    tabSummary: 'प्रिंट करने योग्य सारांश',
    offlineBanner:
      'ऑफ़लाइन मोड: आपके स्थानीय नोट्स और ड्राफ़्ट काम करते रहेंगे। इंटरनेट आने पर बाहरी .gov.in लिंक पुनः जांचें।',
    compactLabel: 'कम डेटा / संक्षिप्त दृश्य',
    saveDraftLabel: 'इस ब्राउज़र में ड्राफ़्ट सहेजें (केवल आपकी सहमति से)',
    userNoteBadge: 'उपयोगकर्ता टिप्पणी — आधिकारिक स्थिति नहीं',
    conflictHeading: 'स्रोत टकराव: TRAI अपील समय-सीमा (15 दिन बनाम 30 दिन)',
    loadingTitle: 'कार्यस्थल लोड हो रहा है',
    emptyTitle: 'कोई स्रोत रिकॉर्ड नहीं मिला',
    errorTitle: 'कार्यस्थल लोड नहीं हो सका',
  },
});
