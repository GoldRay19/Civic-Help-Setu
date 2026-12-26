/**
 * Catalog for the Public Telecom Tower Permission Notice & Community Information Register.
 *
 * Truthfulness rules:
 * - Only verified Government of India portal URLs (dot.gov.in ecosystem) are listed as authoritative links.
 * - No live fees, deadlines, approvals, or personal contacts are fabricated.
 * - Illustrative municipal/district notice records are explicitly marked `isSyntheticExample: true`
 *   with invented identifiers so contributors and residents can test every review flag safely.
 */

export const REGISTER_REFERENCE_DATE = '2026-12-26';
export const STALE_AFTER_DAYS = 180;
export const AGING_AFTER_DAYS = 90;

export const NON_AUTHORITY_DISCLAIMER =
  'Civic Help Setu is an independent civic-information platform, not a government authority or telecom regulator. This register helps residents review published notices, verify official source links, and organize evidence. It does not grant approvals, determine legality, or guarantee outcomes.';

export const JURISDICTION_LEVELS = [
  {
    id: 'national',
    label: 'National',
    scopeNote: 'Central Ministry / Department rules and nationwide portals.',
  },
  {
    id: 'state',
    label: 'State / UT',
    scopeNote: 'State IT/Telecom policy, Right of Way portals, and nodal departments.',
  },
  {
    id: 'district',
    label: 'District',
    scopeNote: 'District Collector / District Magistrate / District-level committee notices.',
  },
  {
    id: 'municipal',
    label: 'Municipal / Local Body',
    scopeNote: 'Municipal corporation, council, or panchayat tower permission and site notices.',
  },
  {
    id: 'agency',
    label: 'Agency-specific',
    scopeNote: 'Sector agencies such as civil aviation, forest, railway, or heritage authorities.',
  },
];

export const VERIFICATION_STATUSES = [
  'verified',
  'unverified',
  'stale',
  'unavailable',
  'superseded',
  'conflicting',
  'incomplete',
];

export const CONTENT_KINDS = {
  AUTHORITATIVE_SOURCE: 'authoritative_source',
  GENERAL_GUIDANCE: 'general_guidance',
  SYNTHETIC_EXAMPLE: 'synthetic_example',
  USER_NOTE: 'user_note',
};

export const ACTOR_ROLES = [
  {
    id: 'resident',
    label: 'Resident (drafts & personal notes)',
    canSubmitDraft: true,
    canAddUserNote: true,
    canReviewRecords: false,
    canUpdateStatus: false,
  },
  {
    id: 'reviewer',
    label: 'Community Reviewer (flagging & notes)',
    canSubmitDraft: true,
    canAddUserNote: true,
    canReviewRecords: true,
    canUpdateStatus: true,
  },
];

/**
 * Authoritative National Reference Links (kept separate from State/District/Municipal/Agency notices).
 * Every URL uses HTTPS and points to a Government of India (.gov.in) domain.
 */
export const AUTHORITATIVE_REFERENCES = [
  {
    id: 'ref-dot-main',
    issuingAuthority: 'Department of Telecommunications (DoT), Government of India',
    jurisdiction: { level: 'national', name: 'India (All States / UTs)', code: 'IN' },
    title: 'DoT Official Portal — Telecom Policy & Right of Way Framework',
    summary:
      'Primary national department portal for telecom infrastructure rules, circulars, and Telecommunications (Right of Way) Rules, 2024 notifications.',
    sourceUrl: 'https://dot.gov.in',
    sourceVersion: 'index-v1',
    publicationDate: '',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: REGISTER_REFERENCE_DATE,
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    reviewNote:
      'Portal domain verified. Confirm exact rule text, amendments, and applicable circulars directly on dot.gov.in before relying on any requirement.',
    isSyntheticExample: false,
  },
  {
    id: 'ref-dot-gatishakti',
    issuingAuthority: 'Department of Telecommunications (DoT), Government of India',
    jurisdiction: { level: 'national', name: 'India (All States / UTs)', code: 'IN' },
    title: 'GatiShakti Sanchar Portal — Right of Way (RoW) Coordination',
    summary:
      'Centralised portal ecosystem for telecom infrastructure Right of Way applications connecting service providers with central, state, and local bodies.',
    sourceUrl: 'https://gatishaktisanchar.gov.in',
    sourceVersion: 'index-v1',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: REGISTER_REFERENCE_DATE,
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    reviewNote:
      'Portal domain verified. Application availability, fees, and timelines vary by state/local body integration — do not assume fees or deadlines here.',
    isSyntheticExample: false,
  },
  {
    id: 'ref-dot-tarang',
    issuingAuthority: 'Department of Telecommunications (DoT) — TERM Cells',
    jurisdiction: { level: 'national', name: 'India (All States / UTs)', code: 'IN' },
    title: 'Tarang Sanchar Portal — Mobile Tower Location & EMF Compliance',
    summary:
      'Official public portal to inspect registered mobile tower locations, operator EMF self-certification status, and how to request a TERM Cell emission test.',
    sourceUrl: 'https://tarangsanchar.gov.in',
    sourceVersion: 'index-v1',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: REGISTER_REFERENCE_DATE,
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    reviewNote:
      'Portal domain verified. Any fee or testing timeline must be checked directly on tarangsanchar.gov.in at the time of request.',
    isSyntheticExample: false,
  },
];

/**
 * Sample register notices — ALL explicitly marked `isSyntheticExample: true`
 * using fictional wards/references and ZERO personal data.
 * They demonstrate every verification state, amendment chain, conflict, staleness,
 * unavailability, and jurisdiction separation.
 */
export const SAMPLE_NOTICES = [
  {
    id: 'notice-nat-row-2024',
    noticeRef: 'REF-NAT-ROW-2024',
    siteRef: 'NATIONAL-RULE-ROW',
    title: 'Telecommunications (Right of Way) Rules, 2024 — National Reference',
    issuingAuthority: 'Department of Telecommunications (DoT), Ministry of Communications',
    jurisdiction: { level: 'national', name: 'India (Central Rules)', code: 'IN' },
    summary:
      'National framework under the Telecommunications Act, 2023 governing Right of Way procedures for telecom infrastructure across India. State and local bodies may publish implementation circulars separately.',
    sourceUrl: 'https://dot.gov.in',
    sourceVersion: 'v2-2024-rules',
    publicationDate: '2024-09-17',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: REGISTER_REFERENCE_DATE,
    verificationStatus: 'verified',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    supersedesId: 'notice-nat-row-2016',
    versionHistory: [
      {
        version: 'v1-2016-rules',
        publicationDate: '2016-11-15',
        effectiveDate: '2016-11-15',
        status: 'superseded',
        note: 'Earlier Indian Telegraph Right of Way Rules, 2016 superseded by the 2024 Rules effective 2025-01-01.',
      },
    ],
    reviewerNotes: [
      {
        id: 'rn-nat-1',
        createdAt: '2026-12-26T08:00:00Z',
        actorRole: 'reviewer',
        text: 'General national framework reference only. Check exact gazette text and state adoption orders on official .gov.in portals.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-nat-1',
        at: '2026-12-26T08:00:00Z',
        actorRole: 'reviewer',
        action: 'record_indexed',
        summary: 'Indexed national Right of Way rules pointer linking to dot.gov.in.',
      },
    ],
  },
  {
    id: 'notice-nat-row-2016',
    noticeRef: 'REF-NAT-ROW-2016',
    siteRef: 'NATIONAL-RULE-ROW',
    title: 'Indian Telegraph Right of Way Rules, 2016 (Historical)',
    issuingAuthority: 'Department of Telecommunications (DoT), Ministry of Communications',
    jurisdiction: { level: 'national', name: 'India (Historical)', code: 'IN' },
    summary:
      'Retained strictly for historical comparison of older telecom tower permissions. Superseded by the Telecommunications (Right of Way) Rules, 2024 effective 2025-01-01.',
    sourceUrl: 'https://dot.gov.in',
    sourceVersion: 'v1-2016-rules',
    publicationDate: '2016-11-15',
    effectiveDate: '2016-11-15',
    lastVerifiedAt: '2025-01-10',
    verificationStatus: 'superseded',
    contentKind: CONTENT_KINDS.AUTHORITATIVE_SOURCE,
    isSyntheticExample: false,
    supersededById: 'notice-nat-row-2024',
    versionHistory: [],
    reviewerNotes: [
      {
        id: 'rn-nat-2016',
        createdAt: '2025-01-10T09:00:00Z',
        actorRole: 'reviewer',
        text: 'Marked superseded so residents do not cite outdated 2016 procedural timelines as current rules.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-nat-2016',
        at: '2025-01-10T09:00:00Z',
        actorRole: 'reviewer',
        action: 'status_superseded',
        summary: 'Marked superseded by Telecommunications (Right of Way) Rules, 2024.',
      },
    ],
  },
  {
    id: 'notice-state-sample-1',
    noticeRef: 'DEMO-ST-2026-014',
    siteRef: 'DEMO-STATE-POLICY',
    title: '[Illustrative] State IT Department Rooftop Telecom Policy Addendum',
    issuingAuthority: 'Example State Department of Information Technology (Synthetic)',
    jurisdiction: { level: 'state', name: 'Sample State A (Illustrative)', code: 'DEMO-ST-A' },
    summary:
      'Illustrative state-level record showing how state-specific circulars stay clearly separated from national DoT rules. Replace with a verified state portal circular before public use.',
    sourceUrl: 'https://gatishaktisanchar.gov.in',
    sourceVersion: 'v1-draft',
    publicationDate: '2026-02-10',
    effectiveDate: '2026-03-01',
    lastVerifiedAt: '2026-03-05',
    verificationStatus: 'stale',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    versionHistory: [],
    reviewerNotes: [
      {
        id: 'rn-st-1',
        createdAt: '2026-03-05T10:00:00Z',
        actorRole: 'reviewer',
        text: 'Last checked over 180 days ago. Verify the current state circular directly on the state RoW portal.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-st-1',
        at: '2026-03-05T10:00:00Z',
        actorRole: 'reviewer',
        action: 'seed_synthetic_example',
        summary: 'Added illustrative stale state policy entry for workflow demonstration.',
      },
    ],
  },
  {
    id: 'notice-district-sample-1',
    noticeRef: 'DEMO-DIST-2026-041',
    siteRef: 'DEMO-WARD-12-EAST',
    title: '[Illustrative] District Telecom Committee Public Notice — Ward 12 (Synthetic)',
    issuingAuthority: 'Sample District Collectorate / Telecom Committee (Synthetic)',
    jurisdiction: { level: 'district', name: 'Sample District North (Illustrative)', code: 'DEMO-DIST-N' },
    summary:
      'Synthetic district notice for testing conflicting record review alongside a municipal ward entry for the same fictional site.',
    sourceUrl: 'https://dot.gov.in',
    sourceVersion: 'v1-notice',
    publicationDate: '2026-10-12',
    effectiveDate: '2026-10-20',
    lastVerifiedAt: '2026-11-01',
    verificationStatus: 'conflicting',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    versionHistory: [],
    reviewerNotes: [
      {
        id: 'rn-dist-1',
        createdAt: '2026-11-02T11:30:00Z',
        actorRole: 'reviewer',
        text: 'Conflict flagged: synthetic district notice lists different site coordinates category than the municipal notice for DEMO-WARD-12-EAST. Confirm with the competent authority.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-dist-1',
        at: '2026-11-02T11:30:00Z',
        actorRole: 'reviewer',
        action: 'flag_conflict',
        summary: 'Flagged synthetic conflict against municipal notice DEMO-MUN-2026-088.',
      },
    ],
  },
  {
    id: 'notice-municipal-sample-1',
    noticeRef: 'DEMO-MUN-2026-088',
    siteRef: 'DEMO-WARD-12-EAST',
    title: '[Illustrative] Municipal Notice: Proposed Rooftop Mast — Ward 12 East (Synthetic)',
    issuingAuthority: 'Sample Municipal Corporation — Town Planning Wing (Synthetic)',
    jurisdiction: { level: 'municipal', name: 'Sample City — Ward 12 East (Illustrative)', code: 'DEMO-MUN-W12' },
    summary:
      'Illustrative municipal notice entry showing required metadata (authority, jurisdiction, source URL, publication date, verification status). Contains no real address, owner, or operator data.',
    sourceUrl: 'https://gatishaktisanchar.gov.in',
    sourceVersion: 'v1-amendment-0',
    publicationDate: '2026-10-18',
    effectiveDate: '2026-10-25',
    lastVerifiedAt: '2026-11-15',
    verificationStatus: 'unverified',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    versionHistory: [],
    reviewerNotes: [],
    changeHistory: [
      {
        id: 'ch-mun-1',
        at: '2026-11-15T09:15:00Z',
        actorRole: 'resident',
        action: 'draft_submitted',
        summary: 'Submitted synthetic municipal notice draft awaiting independent source verification.',
      },
    ],
  },
  {
    id: 'notice-municipal-unavailable-1',
    noticeRef: 'DEMO-MUN-2026-019',
    siteRef: 'DEMO-WARD-04-WEST',
    title: '[Illustrative] Ward 04 Archive Notice — Source Portal Unavailable (Synthetic)',
    issuingAuthority: 'Sample Municipal Council (Synthetic)',
    jurisdiction: { level: 'municipal', name: 'Sample Town — Ward 04 West (Illustrative)', code: 'DEMO-MUN-W04' },
    summary:
      'Demonstrates how a record is retained and clearly flagged when a previously linked municipal notice PDF or portal URL is temporarily unreachable.',
    sourceUrl: 'https://dot.gov.in',
    sourceVersion: 'v1-archived',
    publicationDate: '2026-04-02',
    effectiveDate: '2026-04-10',
    lastVerifiedAt: '2026-04-12',
    verificationStatus: 'unavailable',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    versionHistory: [],
    reviewerNotes: [
      {
        id: 'rn-mun-u1',
        createdAt: '2026-11-20T14:00:00Z',
        actorRole: 'reviewer',
        text: 'External notice link could not be confirmed; retained for audit history and flagged unavailable.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-mun-u1',
        at: '2026-11-20T14:00:00Z',
        actorRole: 'reviewer',
        action: 'flag_unavailable',
        summary: 'Marked record unavailable pending working official notice URL.',
      },
    ],
  },
  {
    id: 'notice-agency-incomplete-1',
    noticeRef: 'DEMO-AGY-2026-007',
    siteRef: 'DEMO-HERITAGE-BUFFER',
    title: '[Illustrative] Heritage / Special Zone NOC Check — Incomplete Entry (Synthetic)',
    issuingAuthority: 'Sample Heritage / Sector Agency (Synthetic)',
    jurisdiction: { level: 'agency', name: 'Special Protected Buffer Zone (Illustrative)', code: 'DEMO-AGY-01' },
    summary:
      'Demonstrates how agency-specific clearances (e.g., heritage, aviation, forest, railway) remain distinct and are flagged when publication/effective dates or source documents are missing.',
    sourceUrl: '',
    sourceVersion: 'v0-incomplete',
    publicationDate: '',
    effectiveDate: '',
    lastVerifiedAt: '',
    verificationStatus: 'incomplete',
    contentKind: CONTENT_KINDS.SYNTHETIC_EXAMPLE,
    isSyntheticExample: true,
    versionHistory: [],
    reviewerNotes: [
      {
        id: 'rn-agy-1',
        createdAt: '2026-12-01T12:00:00Z',
        actorRole: 'reviewer',
        text: 'Missing official source URL and publication date. Do not treat as an active clearance or restriction.',
      },
    ],
    changeHistory: [
      {
        id: 'ch-agy-1',
        at: '2026-12-01T12:00:00Z',
        actorRole: 'reviewer',
        action: 'flag_incomplete',
        summary: 'Flagged incomplete agency notice awaiting official document reference.',
      },
    ],
  },
];

/**
 * Plain-language guided citizen journey steps distinguishing required vs optional evidence.
 * Clearly separated from authoritative determinations.
 */
export const CITIZEN_JOURNEY_STEPS = [
  {
    id: 'step-identify-layer',
    title: 'Identify the responsible jurisdiction layer',
    plainLanguage:
      'Find out whether the notice or rule comes from the National DoT framework, your State IT department, the District Committee, your Municipal body, or a special agency (like heritage or aviation).',
    officialNextStep:
      'Confirm the issuing authority name printed on the notice before citing any rule or filing a query.',
    requiredEvidence: [
      { id: 'ev-notice-copy', label: 'Copy or photo of the public notice (with personal info hidden)', required: true },
      { id: 'ev-authority-name', label: 'Exact issuing authority and jurisdiction/ward name', required: true },
    ],
    optionalEvidence: [
      { id: 'ev-past-circular', label: 'Previous notice or amendment version if the site was notified earlier', required: false },
    ],
  },
  {
    id: 'step-check-source',
    title: 'Verify the official source link and date',
    plainLanguage:
      'Open the official .gov.in portal link yourself to confirm the notice is current, not superseded by an amendment, and not copied from an outdated circular.',
    officialNextStep:
      'Check dot.gov.in, gatishaktisanchar.gov.in, or the local municipal portal for the current published version.',
    requiredEvidence: [
      { id: 'ev-source-url', label: 'Official HTTPS portal URL or gazette/circular reference number', required: true },
      { id: 'ev-checked-date', label: 'Date you checked the official portal', required: true },
    ],
    optionalEvidence: [
      { id: 'ev-screenshot', label: 'Date-stamped screenshot of the public notice webpage (redact any personal IDs)', required: false },
    ],
  },
  {
    id: 'step-check-emf',
    title: 'Review public EMF safety & tower compliance records',
    plainLanguage:
      'For questions about existing or registered mobile towers and electromagnetic field (EMF) limits, DoT provides a public transparency portal called Tarang Sanchar.',
    officialNextStep:
      'Search the registered site on tarangsanchar.gov.in. Confirm any testing fee or procedure directly on the portal.',
    requiredEvidence: [
      { id: 'ev-site-label', label: 'General neighbourhood/landmark description (avoid exact private apartment numbers)', required: true },
    ],
    optionalEvidence: [
      { id: 'ev-tarang-ref', label: 'Tarang Sanchar public compliance view date or TERM Cell enquiry reference (masked)', required: false },
    ],
  },
  {
    id: 'step-organize-questions',
    title: 'Prepare factual written questions or representations',
    plainLanguage:
      'Use clear, neutral dates and official reference numbers if you choose to submit a query, objection, or RTI request to the competent authority.',
    officialNextStep:
      'Submit any formal representation or RTI only through the competent authority’s official channel — Civic Help Setu does not submit applications.',
    requiredEvidence: [
      { id: 'ev-chronology', label: 'Dated summary distinguishing confirmed official notices from your personal notes', required: true },
    ],
    optionalEvidence: [
      { id: 'ev-community-sign', label: 'Shared community meeting minutes (avoid collecting Aadhaar, PAN, or bank details)', required: false },
      { id: 'ev-structural-note', label: 'Questions about structural stability certificate inspection (if rooftop site)', required: false },
    ],
  },
];

/**
 * Plain-language glossary of official terms.
 */
export const OFFICIAL_GLOSSARY = [
  {
    term: 'Right of Way (RoW)',
    plainMeaning:
      'Official permission for telecom providers to place towers, poles, small cells, or cables on public or private property under notified rules.',
    sourceBasis: 'General guidance; refer to Telecommunications (Right of Way) Rules, 2024 on dot.gov.in.',
  },
  {
    term: 'EMF (Electromagnetic Field) Compliance',
    plainMeaning:
      'Safety limit rules for radio signals emitted by mobile towers, monitored by DoT field units. Public compliance status is listed on Tarang Sanchar.',
    sourceBasis: 'Authoritative portal: tarangsanchar.gov.in.',
  },
  {
    term: 'TERM Cell / LSA Field Unit',
    plainMeaning:
      'Regional Department of Telecommunications office responsible for auditing telecom license compliance and conducting EMF tests.',
    sourceBasis: 'General guidance; check current office details on dot.gov.in.',
  },
  {
    term: 'Superseded Notice',
    plainMeaning:
      'An older rule or notice replaced by a newer amendment or notification. It is kept only for historical comparison, not as a current requirement.',
    sourceBasis: 'Civic Help Setu register status label.',
  },
  {
    term: 'Conflicting Record',
    plainMeaning:
      'Two notices for the same site or jurisdiction show different dates, scopes, or status claims. Residents should confirm directly with the competent authority.',
    sourceBasis: 'Civic Help Setu register status label.',
  },
  {
    term: 'User-entered Note vs Official Status',
    plainMeaning:
      'A personal observation or draft logged by a resident inside this workspace. It is never an official government decision, deadline, or approval.',
    sourceBasis: 'Civic Help Setu data-integrity policy.',
  },
];

/**
 * Multilingual-ready UI copy bundles (English + Hindi starter labels).
 * Additional locales can be added following the same key shape.
 */
export const I18N_MESSAGES = {
  en: {
    eyebrow: 'Civic Information Register',
    title: 'Public Telecom Tower Permission Notice & Community Information Register',
    subtitle:
      'Review published telecom tower permission notices, keep national/state/district/municipal/agency rules clearly separated, verify official DoT links, and prepare plain-language evidence checklists.',
    disclaimerHeading: 'Independent Civic Information — Not an Official Authority',
    offlineBanner:
      'You are offline. Saved local drafts and preloaded reference pointers remain readable. Reconnect before opening live government portals.',
    userNoteWarning:
      'User-entered notes are personal tracking records only. They are never official case status, deadlines, or approvals.',
    lowBandwidthLabel: 'Compact / low-bandwidth mode',
    tabRegister: '1. Notice Register & Sources',
    tabJourney: '2. Guided Journey & Checklist',
    tabManage: '3. Add Record, Review & Audit Log',
    tabSummary: '4. Printable Summary & Drafts',
  },
  hi: {
    eyebrow: 'नागरिक सूचना रजिस्टर',
    title: 'सार्वजनिक टेलीकॉम टावर अनुमति सूचना और समुदाय जानकारी रजिस्टर',
    subtitle:
      'प्रकाशित टेलीकॉम टावर अनुमति सूचनाओं की समीक्षा करें, राष्ट्रीय/राज्य/जिला/नगरपालिका/एजेंसी नियमों को अलग-अलग देखें, आधिकारिक DoT लिंक जांचें और साक्ष्य चेकलिस्ट तैयार करें।',
    disclaimerHeading: 'स्वतंत्र नागरिक जानकारी — कोई सरकारी प्राधिकरण नहीं',
    offlineBanner:
      'आप ऑफ़लाइन हैं। सहेजे गए स्थानीय ड्राफ़्ट और पहले से लोड किए गए संदर्भ पढ़ने के लिए उपलब्ध हैं। लाइव सरकारी पोर्टल खोलने से पहले इंटरनेट से जुड़ें।',
    userNoteWarning:
      'उपयोगकर्ता द्वारा जोड़े गए नोट्स केवल व्यक्तिगत रिकॉर्ड हैं। ये आधिकारिक स्थिति, समय-सीमा या स्वीकृति नहीं हैं।',
    lowBandwidthLabel: 'कॉम्पैक्ट / कम-बैंडविड्थ मोड',
    tabRegister: '1. सूचना रजिस्टर और स्रोत',
    tabJourney: '2. मार्गदर्शित चरण और चेकलिस्ट',
    tabManage: '3. रिकॉर्ड जोड़ें, समीक्षा और ऑडिट लॉग',
    tabSummary: '4. प्रिंट सारांश और ड्राफ़्ट',
  },
};
