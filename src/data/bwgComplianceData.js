/**
 * Data contracts, multilingual-ready plain-language copy, glossary, journey steps,
 * and source-provenance seed records for:
 * Municipal Bulk Waste Generator Compliance Guidance and Notice Tracker (#6111)
 *
 * Integrity rules:
 * - Civic Help Setu is an independent civic-information platform, NOT a government authority.
 * - National, state, district, municipal, and agency-specific rules are kept separate.
 * - Unverified, unavailable, incomplete, stale, superseded, and conflicting records are
 *   explicitly flagged rather than smoothed over or guessed.
 * - Fees, live case statuses, deadlines, eligibility decisions, approvals, and contacts are
 *   NEVER fabricated. Unknown local fields remain `null`.
 * - Zero real personal data, credentials, or IDs appear in this file.
 */

export const BWG_PLATFORM_DISCLAIMER = Object.freeze({
  title: 'Independent Civic Information — Not an Official Authority',
  body:
    'Civic Help Setu is an independent civic-information platform. This workspace helps residents, housing societies, and small establishments understand published bulk-waste rules and organise their own records. It does not represent any municipal corporation or regulator, cannot accept official filings, does not make legal or eligibility determinations, and cannot guarantee any outcome.',
});

export const BWG_PRIVACY_NOTICE = Object.freeze({
  title: 'Data Minimization & Local-Only Privacy',
  body:
    'Do not enter passwords, OTPs, Aadhaar/PAN or full identity numbers, bank credentials, personal phone numbers, email addresses, or copies of identity documents. Sensitive patterns are blocked or redacted locally. Saved tracking drafts stay in this browser only after you explicitly save them and can be erased anytime.',
});

export const JURISDICTION_LEVELS = Object.freeze({
  NATIONAL: 'national',
  STATE: 'state',
  DISTRICT: 'district',
  MUNICIPAL: 'municipal',
  AGENCY: 'agency',
});

export const JURISDICTION_TIERS = Object.freeze([
  {
    id: JURISDICTION_LEVELS.NATIONAL,
    label: 'National Rules',
    shortLabel: 'National',
    description: 'Central ministries and statutory frameworks published for India as a whole.',
  },
  {
    id: JURISDICTION_LEVELS.STATE,
    label: 'State / UT Rules',
    shortLabel: 'State / UT',
    description: 'State Urban Development departments and State Pollution Control Boards (SPCBs/PCCs).',
  },
  {
    id: JURISDICTION_LEVELS.DISTRICT,
    label: 'District Coordination',
    shortLabel: 'District',
    description: 'District-level monitoring committees and Collector/DM coordination directives.',
  },
  {
    id: JURISDICTION_LEVELS.MUNICIPAL,
    label: 'Municipal / ULB Rules',
    shortLabel: 'Municipal',
    description: 'City/town corporation bye-laws, local user charges, ward notices, and collection windows.',
  },
  {
    id: JURISDICTION_LEVELS.AGENCY,
    label: 'Agency-Specific',
    shortLabel: 'Agency',
    description: 'Technical guidance from bodies such as CPCB or authorised processing/collection agencies.',
  },
]);

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  UNVERIFIED: 'unverified',
  UNAVAILABLE: 'unavailable',
  INCOMPLETE: 'incomplete',
  STALE: 'stale',
  SUPERSEDED: 'superseded',
  CONFLICTING: 'conflicting',
});

export const GUIDANCE_KINDS = Object.freeze({
  VERIFIED_SOURCE: 'verified_source',
  GENERAL_GUIDANCE: 'general_guidance',
});

export const RECORD_TYPES = Object.freeze({
  OBLIGATION: 'obligation',
  OFFICIAL_NOTICE: 'official_notice',
  COLLECTION_ARRANGEMENT: 'collection_arrangement',
  OBJECTION_ROUTE: 'objection_route',
});

export const RECORD_TYPE_LABELS = Object.freeze({
  [RECORD_TYPES.OBLIGATION]: 'Local Obligation',
  [RECORD_TYPES.OFFICIAL_NOTICE]: 'Official Notice Guide',
  [RECORD_TYPES.COLLECTION_ARRANGEMENT]: 'Collection Arrangement',
  [RECORD_TYPES.OBJECTION_ROUTE]: 'Objection / Clarification Route',
});

export const BWG_COPY_EN = Object.freeze({
  pageTitle: 'Municipal Bulk Waste Generator Compliance Guidance & Notice Tracker',
  pageSubtitle:
    'Plain-language guidance on published obligations, municipal notices, collection arrangements, and how to prepare an objection or clarification — keeping official sources strictly separate from your own notes.',
  tabAll: 'All Jurisdictions',
  loadingText: 'Loading published rule records and provenance metadata…',
  offlineBanner:
    'You appear to be offline. Showing the last loaded reference snapshot. Live municipal updates, deadlines, and portal availability cannot be checked while offline.',
  errorTitle: 'Could not load rule records',
  retryButton: 'Retry loading',
  emptyRecordsTitle: 'No matching compliance records',
  emptyRecordsBody:
    'No records match the current jurisdiction or search filter. Absence of a record does not mean no local obligation applies — confirm directly with your municipal office.',
  userEnteredBadge: 'User-entered note — not official case status',
  officialSourceBadge: 'Verified Official Source',
  generalGuidanceBadge: 'General Guidance (Not Authority-Specific)',
  saveDraftButton: 'Save Local Draft',
  recoverDraftButton: 'Recover Saved Draft',
  clearSavedButton: 'Clear Saved Data',
  printSummaryButton: 'Print / Preview Summary',
  copySummaryButton: 'Copy Summary Text',
});

export const BWG_GLOSSARY = Object.freeze([
  {
    term: 'Bulk Waste Generator (BWG)',
    plainMeaning:
      'Under the Solid Waste Management Rules, 2016, a building, gated housing society, hotel, market, office complex, or campus that produces large daily volumes of waste (often referenced from the 100 kg/day or 5,000 sq. m threshold in central rules — always check your own city’s bye-law, which may set stricter local thresholds).',
  },
  {
    term: 'ULB (Urban Local Body)',
    plainMeaning:
      'Your city or town government — such as a Municipal Corporation, Municipality, or Nagar Panchayat — responsible for local waste bye-laws, collection schedules, and notices.',
  },
  {
    term: 'In-Situ Processing',
    plainMeaning:
      'Handling biodegradable (wet/kitchen/garden) waste inside your own premises, for example using composting pits, vermi-composting, or an organic waste converter, rather than sending it out as mixed waste.',
  },
  {
    term: 'Show-Cause Notice',
    plainMeaning:
      'A written letter from an authorised municipal or pollution-control officer asking you to explain why action should not be taken for an alleged rule gap. It is an opportunity to submit written facts and evidence before a final order — check the exact issuing authority and date stated on your printed notice.',
  },
  {
    term: 'Objection / Clarification Route',
    plainMeaning:
      'The formal written way to ask the issuing office to correct an error (such as wrong waste quantity, premises area, or duplicate notice) or to explain how compliance is actually arranged.',
  },
  {
    term: 'SPCB / PCC / CPCB',
    plainMeaning:
      'Central Pollution Control Board (CPCB) publishes national technical guidelines; State Pollution Control Boards (SPCBs) and UT Pollution Control Committees (PCCs) operate at the state/UT level.',
  },
  {
    term: 'Superseded Record',
    plainMeaning:
      'An older published version kept for transparency and history. Do not rely on a superseded version for current action; review the newer version linked in its amendment trail.',
  },
  {
    term: 'User Charge',
    plainMeaning:
      'A fee notified by a local municipal bye-law for authorised waste collection or processing. Civic Help Setu never guesses local user charges — rely only on the current official tariff schedule published by your ULB.',
  },
]);

export const BWG_JOURNEY_STEPS = Object.freeze([
  {
    id: 'step-jurisdiction',
    order: 1,
    title: 'Confirm which rule tier applies',
    plainInstruction:
      'Read National, State/UT, District, Municipal, and Agency records separately. A central rule gives the baseline, while your local municipal corporation sets collection timings, notices, and user charges.',
    officialNextStep: 'Verify your municipality’s currently notified SWM bye-law before acting on any fee or deadline.',
    requiredEvidence: [
      { id: 'ev-ulb-name', label: 'Exact Urban Local Body / ward name from your notice or property tax header' },
    ],
    optionalEvidence: [
      { id: 'ev-byelaw-ref', label: 'Reference number/date of the local SWM bye-law cited on the notice' },
    ],
  },
  {
    id: 'step-classify',
    order: 2,
    title: 'Check premises category and segregation setup',
    plainInstruction:
      'Document how your premises handles wet (biodegradable), dry (recyclable), domestic hazardous, and garden/C&D waste. Do not guess official classification — compare published local thresholds with factual daily observations.',
    officialNextStep: 'Check whether your ULB requires formal BWG registration or self-declaration.',
    requiredEvidence: [
      { id: 'ev-segregation-log', label: 'Plain non-personal log showing wet, dry, and hazardous waste streams' },
      { id: 'ev-collection-note', label: 'Record of on-site processing or authorised collection arrangement (if any)' },
    ],
    optionalEvidence: [
      { id: 'ev-site-photo-clean', label: 'Dated photo of bin/composter area (no faces, IDs, or number plates)' },
    ],
  },
  {
    id: 'step-notice',
    order: 3,
    title: 'Read the official notice carefully',
    plainInstruction:
      'Record only non-personal metadata from the paper/PDF notice: notice reference code, issuing office title, issue date, cited rule, and stated response window. Keep the original notice safely off public portals.',
    officialNextStep: 'Confirm authenticity directly with the issuing municipal ward office if a link, fee, or payment QR looks suspicious.',
    requiredEvidence: [
      { id: 'ev-notice-ref', label: 'Notice reference number and issue date (without attaching personal IDs)' },
    ],
    optionalEvidence: [
      { id: 'ev-delivery-mode', label: 'Date and channel through which the notice was received (post, hand-delivery, email)' },
    ],
  },
  {
    id: 'step-evidence',
    order: 4,
    title: 'Organise required vs optional supporting evidence',
    plainInstruction:
      'Group factual documents chronologically: vendor/collector handover slips (with personal phone/bank details redacted), composting logs, and any prior clarification letters sent.',
    officialNextStep: 'Redact Aadhaar, PAN, phone numbers, bank details, and signatures before sharing any summary.',
    requiredEvidence: [
      { id: 'ev-handover-slips', label: 'Dated dry-waste or authorised vendor handover references (redacted)' },
    ],
    optionalEvidence: [
      { id: 'ev-maintenance-log', label: 'Routine maintenance dates for composter / OWC unit' },
      { id: 'ev-society-resolution', label: 'Non-personal summary of RWA/management waste policy decision' },
    ],
  },
  {
    id: 'step-response',
    order: 5,
    title: 'Submit objection or clarification through the official channel',
    plainInstruction:
      'Civic Help Setu prepares a printable local summary only — it does NOT submit objections to any government authority. Present your written response through the channel stated on the verified municipal notice and retain the stamped acknowledgement or docket number.',
    officialNextStep: 'Keep a dated acknowledgement receipt for every reply filed with the issuing office.',
    requiredEvidence: [
      { id: 'ev-ack-ref', label: 'Submission date and official acknowledgement/docket reference (once filed)' },
    ],
    optionalEvidence: [
      { id: 'ev-escalation-ref', label: 'Grievance or senior municipal office escalation reference, if no reply is received' },
    ],
  },
]);

/**
 * Seed public compliance records covering every provenance & review state:
 * verified, stale, incomplete, unverified, unavailable, superseded, and conflicting.
 * Note: Zero fabricated local fees, contacts, deadlines, or live statuses.
 */
export const INITIAL_BWG_RECORDS = Object.freeze([
  {
    id: 'nat-swm-2016-v1-superseded',
    topicKey: 'bwg-core-duties',
    recordType: RECORD_TYPES.OBLIGATION,
    jurisdictionLevel: JURISDICTION_LEVELS.NATIONAL,
    jurisdictionLabel: 'India (Central Baseline)',
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
    title: 'SWM Rules 2016 — Initial BWG Summary Record (Archived Draft)',
    plainSummary:
      'Earlier summary note preserved for amendment transparency. Superseded by the expanded national baseline record (version 2) separating segregation, in-situ wet waste handling, and hazardous stream rules.',
    officialTerms: ['Bulk Waste Generator (BWG)', 'In-Situ Processing'],
    sourceUrl: 'https://mohua.gov.in/',
    sourceName: 'MoHUA Official Portal',
    publicationDate: '2016-04-08',
    effectiveDate: '2016-04-08',
    lastVerifiedAt: '2026-06-01',
    verificationStatus: VERIFICATION_STATUSES.SUPERSEDED,
    guidanceKind: GUIDANCE_KINDS.VERIFIED_SOURCE,
    version: 1,
    supersededBy: 'nat-swm-2016-bwg-core',
    amendmentHistory: [
      {
        version: 1,
        date: '2026-06-01',
        summary: 'Initial summary snapshot captured prior to plain-language stream breakdown.',
        by: 'seed-maintainer',
      },
    ],
    collectionDetails: null,
    objectionRoute: null,
    reviewerNotes: [
      {
        at: '2026-12-10',
        by: 'system-review-note',
        note: 'Retained for version history only; superseded by nat-swm-2016-bwg-core v2.',
      },
    ],
    changeHistory: [
      { at: '2026-06-01', by: 'seed-maintainer', action: 'created', summary: 'Recorded v1 summary.' },
      { at: '2026-12-10', by: 'seed-maintainer', action: 'superseded', summary: 'Marked superseded by v2.' },
    ],
  },
  {
    id: 'nat-swm-2016-bwg-core',
    topicKey: 'bwg-core-duties',
    recordType: RECORD_TYPES.OBLIGATION,
    jurisdictionLevel: JURISDICTION_LEVELS.NATIONAL,
    jurisdictionLabel: 'India (Central Baseline)',
    issuingAuthority: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
    title: 'Solid Waste Management Rules, 2016 — Baseline Generator Duties',
    plainSummary:
      'Central baseline requires waste generators to segregate wet, dry, and domestic hazardous waste at source, avoid open burning or dumping on streets/drains, and handle biodegradable waste responsibly in coordination with local municipal bye-laws.',
    officialTerms: ['Bulk Waste Generator (BWG)', 'In-Situ Processing', 'ULB (Urban Local Body)'],
    sourceUrl: 'https://mohua.gov.in/',
    sourceName: 'MoHUA Official Portal (SWM Rules, 2016 reference)',
    publicationDate: '2016-04-08',
    effectiveDate: '2016-04-08',
    lastVerifiedAt: '2026-12-18',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    guidanceKind: GUIDANCE_KINDS.VERIFIED_SOURCE,
    version: 2,
    supersededBy: null,
    amendmentHistory: [
      {
        version: 1,
        date: '2026-06-01',
        summary: 'Initial summary snapshot (archived as nat-swm-2016-v1-superseded).',
        by: 'seed-maintainer',
      },
      {
        version: 2,
        date: '2026-12-10',
        summary: 'Separated wet, dry, and hazardous waste obligations and added ULB verification reminder.',
        by: 'seed-maintainer',
      },
    ],
    collectionDetails: null,
    objectionRoute: 'Municipal-level objections must cite the specific issuing ULB notice and local bye-law; national baseline does not process individual notices.',
    reviewerNotes: [
      {
        at: '2026-12-18',
        by: 'seed-reviewer',
        note: 'Verified official .gov.in portal link. Local fees and deadlines intentionally omitted because they are municipal-specific.',
      },
    ],
    changeHistory: [
      { at: '2026-12-10', by: 'seed-maintainer', action: 'amended', summary: 'Published version 2 replacing v1.' },
      { at: '2026-12-18', by: 'seed-reviewer', action: 'verified', summary: 'Confirmed freshness and source domain.' },
    ],
  },
  {
    id: 'agency-cpcb-bwg-guidance',
    topicKey: 'technical-processing-guidance',
    recordType: RECORD_TYPES.OBLIGATION,
    jurisdictionLevel: JURISDICTION_LEVELS.AGENCY,
    jurisdictionLabel: 'National Technical Agency (CPCB)',
    issuingAuthority: 'Central Pollution Control Board (CPCB)',
    title: 'CPCB Solid Waste Technical Guidance Reference (Re-verification Due)',
    plainSummary:
      'Reference entry pointing to CPCB’s official portal for national solid-waste technical guidance and environmental standards. Because the last verification timestamp is over 90 days old, this record is automatically flagged as stale for review.',
    officialTerms: ['SPCB / PCC / CPCB', 'In-Situ Processing'],
    sourceUrl: 'https://cpcb.nic.in/',
    sourceName: 'CPCB Official Portal',
    publicationDate: '2019-03-01',
    effectiveDate: '2019-03-01',
    lastVerifiedAt: '2026-08-15',
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    guidanceKind: GUIDANCE_KINDS.VERIFIED_SOURCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [
      { version: 1, date: '2026-08-15', summary: 'Initial technical agency link logged.', by: 'seed-maintainer' },
    ],
    collectionDetails: null,
    objectionRoute: null,
    reviewerNotes: [
      {
        at: '2026-08-15',
        by: 'seed-reviewer',
        note: 'Link active on date checked; schedule periodic re-verification every 90 days.',
      },
    ],
    changeHistory: [
      { at: '2026-08-15', by: 'seed-maintainer', action: 'created', summary: 'Added CPCB portal reference.' },
    ],
  },
  {
    id: 'state-spcb-framework-incomplete',
    topicKey: 'state-spcb-circular',
    recordType: RECORD_TYPES.OBLIGATION,
    jurisdictionLevel: JURISDICTION_LEVELS.STATE,
    jurisdictionLabel: 'State / UT (Not Yet Specified)',
    issuingAuthority: 'State Pollution Control Board / Urban Development Dept.',
    title: 'State-Level BWG Circular Placeholder — Incomplete Record',
    plainSummary:
      'State-specific BWG notifications, reporting intervals, and penalty caps differ by State/UT. No verified state circular URL or effective date is loaded in this snapshot yet, so this record is flagged incomplete.',
    officialTerms: ['SPCB / PCC / CPCB', 'Bulk Waste Generator (BWG)'],
    sourceUrl: '',
    sourceName: '',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: VERIFICATION_STATUSES.INCOMPLETE,
    guidanceKind: GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [],
    collectionDetails: null,
    objectionRoute: null,
    reviewerNotes: [
      {
        at: '2026-12-18',
        by: 'seed-reviewer',
        note: 'Awaiting verified state-specific .gov.in/.nic.in circular URL before upgrading status.',
      },
    ],
    changeHistory: [
      { at: '2026-12-18', by: 'seed-maintainer', action: 'flagged_incomplete', summary: 'Placeholder logged without inventing state rules.' },
    ],
  },
  {
    id: 'district-committee-monitoring',
    topicKey: 'district-oversight',
    recordType: RECORD_TYPES.OBLIGATION,
    jurisdictionLevel: JURISDICTION_LEVELS.DISTRICT,
    jurisdictionLabel: 'District Administration (General Guidance)',
    issuingAuthority: 'District Collector / District Environment Monitoring Committee',
    title: 'District-Level Oversight & Inter-Agency Coordination Guidance',
    plainSummary:
      'General guidance only: where municipal waste gaps affect multiple local bodies or rural-urban edges, district coordination committees may review compliance reports. Verify the current district order directly with your District Collectorate website.',
    officialTerms: ['ULB (Urban Local Body)', 'SPCB / PCC / CPCB'],
    sourceUrl: '',
    sourceName: 'General civic guidance (verify locally)',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    guidanceKind: GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [],
    collectionDetails: null,
    objectionRoute: null,
    reviewerNotes: [],
    changeHistory: [
      { at: '2026-12-18', by: 'seed-maintainer', action: 'created', summary: 'Added unverified general district guidance.' },
    ],
  },
  {
    id: 'muni-collection-schedule-unavailable',
    topicKey: 'collection-arrangements',
    recordType: RECORD_TYPES.COLLECTION_ARRANGEMENT,
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    jurisdictionLabel: 'Municipal / ULB (Locality Required)',
    issuingAuthority: 'Local Urban Local Body (ULB) — Not Yet Configured',
    title: 'Authorised Collection Schedule, Empanelled Vendors & User Charges',
    plainSummary:
      'Verified pickup timings, approved recycler lists, and user-charge tariffs are currently unavailable in this repository snapshot. Civic Help Setu never guesses municipal fees, slots, or phone numbers. Obtain the current schedule from your ward sanitation office.',
    officialTerms: ['ULB (Urban Local Body)', 'User Charge'],
    sourceUrl: '',
    sourceName: '',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    guidanceKind: GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [],
    collectionDetails: {
      pickupWindow: null,
      empanelledVendorListUrl: null,
      userChargeSummary: null,
      bookingChannel: null,
    },
    objectionRoute: null,
    reviewerNotes: [
      {
        at: '2026-12-18',
        by: 'seed-reviewer',
        note: 'Kept explicitly unavailable until a ward-verified official .gov.in/.nic.in circular is imported.',
      },
    ],
    changeHistory: [
      { at: '2026-12-18', by: 'seed-maintainer', action: 'marked_unavailable', summary: 'Confirmed no local tariff or vendor data is fabricated.' },
    ],
  },
  {
    id: 'muni-show-cause-notice-guide',
    topicKey: 'notice-checklist',
    recordType: RECORD_TYPES.OFFICIAL_NOTICE,
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    jurisdictionLabel: 'Municipal / ULB (General Pattern)',
    issuingAuthority: 'Local Urban Local Body (ULB) Health / SWM Wing',
    title: 'How to Read a Municipal Bulk Waste Compliance / Show-Cause Notice',
    plainSummary:
      'General guidance: check the notice number, issuing officer title, exact rule or bye-law cited, stated reply window, and accepted delivery channel. Never pay cash or send money via an unverified personal link; confirm authenticity at the ward office.',
    officialTerms: ['Show-Cause Notice', 'Objection / Clarification Route', 'ULB (Urban Local Body)'],
    sourceUrl: '',
    sourceName: 'General civic guidance (verify against printed notice)',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    guidanceKind: GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [],
    collectionDetails: null,
    objectionRoute: 'Follow the exact written address, portal, or office counter listed on your physical notice.',
    reviewerNotes: [],
    changeHistory: [
      { at: '2026-12-18', by: 'seed-maintainer', action: 'created', summary: 'Added plain-language notice reading guide.' },
    ],
  },
  {
    id: 'muni-objection-route-conflict-a',
    topicKey: 'objection-submission-channel',
    recordType: RECORD_TYPES.OBJECTION_ROUTE,
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    jurisdictionLabel: 'Municipal / ULB (Sample Review Pair)',
    issuingAuthority: 'Sample Municipal SWM Notice Cell (Unverified Example)',
    title: 'Sample Objection Channel Note A — In-Person Ward Counter',
    plainSummary:
      'Illustrative review record showing one published note referring to written objection submission at the ward counter. Because Note B gives a conflicting online-only instruction for the same topic and jurisdiction, both are flagged as conflicting until reviewed.',
    officialTerms: ['Objection / Clarification Route', 'Show-Cause Notice'],
    sourceUrl: '',
    sourceName: 'Unverified sample placeholder (not a real ULB rule)',
    publicationDate: '2026-10-01',
    effectiveDate: '2026-10-01',
    lastVerifiedAt: '',
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    guidanceKind: GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [],
    collectionDetails: null,
    objectionRoute: 'Sample text only: written copy at ward office counter (do not rely on this unverified example).',
    reviewerNotes: [
      {
        at: '2026-12-18',
        by: 'seed-reviewer',
        note: 'Synthetic fixture to verify conflict detection and reviewer resolution UI. No real authority or citizen data.',
      },
    ],
    changeHistory: [
      { at: '2026-10-01', by: 'seed-maintainer', action: 'created', summary: 'Added sample conflict record A.' },
    ],
    isSamplePlaceholder: true,
  },
  {
    id: 'muni-objection-route-conflict-b',
    topicKey: 'objection-submission-channel',
    recordType: RECORD_TYPES.OBJECTION_ROUTE,
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    jurisdictionLabel: 'Municipal / ULB (Sample Review Pair)',
    issuingAuthority: 'Sample Municipal SWM Notice Cell (Unverified Example)',
    title: 'Sample Objection Channel Note B — Online Portal Only',
    plainSummary:
      'Illustrative review record showing a differing instruction (online-only reply) for the same topic and jurisdiction as Note A. Both records are surfaced together with a conflict warning so readers do not rely on unconfirmed instructions.',
    officialTerms: ['Objection / Clarification Route', 'Show-Cause Notice'],
    sourceUrl: '',
    sourceName: 'Unverified sample placeholder (not a real ULB rule)',
    publicationDate: '2026-10-15',
    effectiveDate: '2026-10-15',
    lastVerifiedAt: '',
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    guidanceKind: GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [],
    collectionDetails: null,
    objectionRoute: 'Sample text only: online portal reply only (do not rely on this unverified example).',
    reviewerNotes: [
      {
        at: '2026-12-18',
        by: 'seed-reviewer',
        note: 'Synthetic fixture paired with Note A to demonstrate conflict flagging.',
      },
    ],
    changeHistory: [
      { at: '2026-10-15', by: 'seed-maintainer', action: 'created', summary: 'Added sample conflict record B.' },
    ],
    isSamplePlaceholder: true,
  },
]);
