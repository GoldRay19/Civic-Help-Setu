/**
 * Authoritative reference catalog, jurisdiction-separated rule records,
 * source amendment history, terminology glossary, multilingual labels, and
 * synthetic sample scenarios for the Employment Exchange Registration Renewal
 * & Profile Correction Casebook (#6100).
 *
 * IMPORTANT:
 * - Zero fabricated live deadlines, exact fee schedules, phone numbers, or outcomes.
 * - National, state, district, municipal, and agency-specific rules are stored
 *   and labelled separately so residents never conflate jurisdictions.
 * - Records that lack verified state-specific extracts or are awaiting fresh
 *   verification explicitly carry non-verified status flags.
 */

export const CATALOG_VERSION = '2026.12.1';
export const STALE_THRESHOLD_DAYS = 180;

export const JURISDICTION_LEVELS = Object.freeze([
  { id: 'all', label: 'All Jurisdictions' },
  { id: 'national', label: 'National' },
  { id: 'state', label: 'State / UT' },
  { id: 'district', label: 'District Exchange' },
  { id: 'municipal', label: 'Municipal Facilitation' },
  { id: 'agency', label: 'Agency-Specific' },
]);

export const VERIFICATION_STATUSES = Object.freeze({
  verified: {
    id: 'verified',
    label: 'Verified Source',
    description: 'Link and scope checked against published official portal.',
  },
  stale: {
    id: 'stale',
    label: 'Stale — Review Needed',
    description: `Last verified more than ${STALE_THRESHOLD_DAYS} days ago. Re-check with the authority.`,
  },
  unverified: {
    id: 'unverified',
    label: 'Unverified',
    description: 'Not yet independently verified against a current official circular.',
  },
  incomplete: {
    id: 'incomplete',
    label: 'Incomplete Record',
    description: 'Key published details (fees, window, or contact route) are missing from this record.',
  },
  unavailable: {
    id: 'unavailable',
    label: 'Source Unavailable',
    description: 'Referenced page or local notification could not be accessed at review time.',
  },
  conflicting: {
    id: 'conflicting',
    label: 'Conflicting Guidance',
    description: 'Two published references appear to differ; confirm directly with the issuing authority.',
  },
  superseded: {
    id: 'superseded',
    label: 'Superseded Version',
    description: 'Replaced by a newer version or amendment. Retained for audit history only.',
  },
});

export const WORKSPACE_FIELDS = Object.freeze([
  {
    key: 'State or UT',
    label: 'State or UT',
    type: 'text',
    maxLength: 120,
    placeholder: 'Enter state or UT (e.g., Maharashtra, Tamil Nadu, Delhi)',
    helper: 'Renewal windows and correction rules differ by State/UT.',
    required: true,
  },
  {
    key: 'District or employment exchange',
    label: 'District or employment exchange',
    type: 'text',
    maxLength: 120,
    placeholder: 'Enter district or employment exchange office name',
    helper: 'The local office that holds your registration record.',
    required: true,
  },
  {
    key: 'Registration category',
    label: 'Registration category',
    type: 'textarea',
    maxLength: 240,
    placeholder: 'Example: Graduate / Diploma / Skill certificate / Renewal',
    helper: 'General category only — do not enter full registration numbers.',
    required: false,
  },
  {
    key: 'Renewal window shown',
    label: 'Renewal window shown',
    type: 'text',
    maxLength: 120,
    placeholder: 'Example: Shown on portal as 3-year cycle (confirm locally)',
    helper: 'Copy only what the official portal displays; leave blank if unknown.',
    required: false,
  },
  {
    key: 'Profile detail to update',
    label: 'Profile detail to update',
    type: 'text',
    maxLength: 120,
    placeholder: 'Example: Education qualification, address, or job preference',
    helper: 'Describe the field category — do not type Aadhaar, phone, or email.',
    required: false,
  },
  {
    key: 'Portal or office channel',
    label: 'Portal or office channel',
    type: 'text',
    maxLength: 120,
    placeholder: 'Example: Official State portal / District office counter',
    helper: 'Record whether online, assisted kiosk, or in-person route applies.',
    required: false,
  },
  {
    key: 'Last acknowledgement date',
    label: 'Last acknowledgement date',
    type: 'date',
    maxLength: 20,
    placeholder: '',
    helper: 'Date of your last receipt or renewal confirmation, if known.',
    required: false,
  },
  {
    key: 'Follow-up date',
    label: 'Follow-up date',
    type: 'date',
    maxLength: 20,
    placeholder: '',
    helper: 'Personal reminder date only (not an official government deadline).',
    required: false,
  },
]);

/**
 * Exactly 8 checklist items divided into Required vs Optional evidence/actions.
 * Preserves the baseline 1/8 = 13% progress contract for backwards compatibility.
 */
export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'ee-check-1',
    label: 'Issuing employment exchange identified',
    requirement: 'required',
    guidance: 'Confirm which State/UT employment department and district exchange holds your record.',
    evidenceType: 'Previous registration slip or masked acknowledgement',
  },
  {
    id: 'ee-check-2',
    label: 'Official State portal located',
    requirement: 'required',
    guidance: 'Verify the portal ends in .gov.in or .nic.in before entering credentials on the official site.',
    evidenceType: 'Bookmarked official portal address',
  },
  {
    id: 'ee-check-3',
    label: 'Renewal window checked',
    requirement: 'required',
    guidance: 'Check current State/UT rules for active validity, grace period, lapse, or re-registration.',
    evidenceType: 'Screenshot or note of published rule date (no OTP/passwords)',
  },
  {
    id: 'ee-check-4',
    label: 'Profile corrections identified',
    requirement: 'required',
    guidance: 'List which details (education, skills, trade, or contact) need correction before starting.',
    evidenceType: 'Summary list of fields to verify',
  },
  {
    id: 'ee-check-5',
    label: 'Evidence and fees checked',
    requirement: 'required',
    guidance: 'Confirm required vs optional supporting certificates and whether any fee is officially published.',
    evidenceType: 'Qualification certificate note or fee receipt status',
  },
  {
    id: 'ee-check-6',
    label: 'Offline support route confirmed if needed',
    requirement: 'optional',
    guidance: 'If the portal is down or a field is locked, ask whether in-person or assisted CSC/counter service exists.',
    evidenceType: 'Office timing note or published helpdesk channel',
  },
  {
    id: 'ee-check-7',
    label: 'Acknowledgement retained',
    requirement: 'optional',
    guidance: 'Keep the official receipt/reference privately in your own records (store only masked ref here).',
    evidenceType: 'Masked acknowledgement reference (e.g., XXXX-0042)',
  },
  {
    id: 'ee-check-8',
    label: 'Employment expectations understood',
    requirement: 'optional',
    guidance: 'Registration updates your jobseeker profile and does not guarantee interviews or employment.',
    evidenceType: 'Personal note confirming next official step',
  },
]);

export const GUIDED_STEPS = Object.freeze([
  {
    stepNumber: 1,
    title: 'Identify the responsible authority',
    plainSummary: 'Find out whether your registration sits with a State/UT employment department, a district employment exchange, or an agency-specific portal.',
    officialNote: 'Jurisdiction determines which renewal window and correction form apply.',
    termKeys: ['jurisdiction', 'employment-exchange'],
  },
  {
    stepNumber: 2,
    title: 'Check the current source and freshness',
    plainSummary: 'Open the official .gov.in or .nic.in portal to confirm the latest rule date. Watch for stale, superseded, or conflicting notices.',
    officialNote: 'Do not rely on forwarded messages or third-party websites for deadlines or fees.',
    termKeys: ['superseded', 'last-verified'],
  },
  {
    stepNumber: 3,
    title: 'Gather required and optional evidence',
    plainSummary: 'Separate what the office requires (such as qualification proof for an update) from optional records (such as prior acknowledgement notes).',
    officialNote: 'Keep original documents and full ID numbers off this preparation tool.',
    termKeys: ['evidence-bundle'],
  },
  {
    stepNumber: 4,
    title: 'Complete renewal or correction only on the official channel',
    plainSummary: 'Log in directly on the official portal or visit the notified exchange office. If online editing is blocked, ask for the documented offline route.',
    officialNote: 'Civic Help Setu never submits applications, accesses accounts, or collects OTPs.',
    termKeys: ['offline-route', 'acknowledgement'],
  },
  {
    stepNumber: 5,
    title: 'Record your user-entered follow-up separately',
    plainSummary: 'Log enquiry dates, masked references, and responses in your Casebook chronology so you can print a clear summary if you need to follow up.',
    officialNote: 'Notes you enter here are marked "User-entered" and are never an official case status.',
    termKeys: ['user-entered', 'live-status'],
  },
]);

export const COMMON_SCENARIOS = Object.freeze([
  {
    id: 'renewal-approaching',
    title: 'Renewal window is approaching',
    summary: 'Confirm whether your State/UT portal allows early online renewal and keep a dated note of the published cycle before it closes.',
    promptQuestion: 'What is the current online renewal procedure and acknowledgement method for my State/UT employment exchange?',
  },
  {
    id: 'appears-expired',
    title: 'Registration appears expired',
    summary: 'Check the published lapse, grace-period, or re-registration rule before creating a duplicate account.',
    promptQuestion: 'When a registration has lapsed, does the exchange allow late renewal/restoration or require fresh registration?',
  },
  {
    id: 'contact-or-education-correction',
    title: 'Contact or qualification details need correction',
    summary: 'Verify which fields can be edited online and which require in-person verification with supporting certificates.',
    promptQuestion: 'Which profile fields can be corrected online, and which require verification at the district employment exchange?',
  },
  {
    id: 'portal-unavailable',
    title: 'State portal is unavailable',
    summary: 'Ask the issuing authority whether an offline counter, assisted service centre, or extended guidance notice has been issued.',
    promptQuestion: 'Is there an official offline or assisted route while the employment exchange portal is unavailable?',
  },
]);

/**
 * Jurisdiction-separated public source records with full provenance,
 * amendment/version history, and realistic status/conflict/staleness flags.
 * Zero fabricated live deadlines, exact fee numbers, or personal data.
 */
export const SOURCE_RECORDS = Object.freeze([
  {
    id: 'nat-ncs-portal',
    title: 'National Career Service (NCS) Portal — Jobseeker Registration & Profile Overview',
    issuingAuthority: 'Directorate General of Employment (DGE), Ministry of Labour & Employment',
    jurisdictionLevel: 'national',
    jurisdictionName: 'India (National)',
    sourceUrl: 'https://www.ncs.gov.in/',
    publicationDate: '2015-07-20',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: '2026-12-01',
    verificationStatus: 'verified',
    sourceVersion: 'v3.2',
    completeness: 'complete',
    missingDetails: [],
    supersededBy: null,
    conflictsWith: [],
    renewalRule: 'National portal aggregates career services; actual employment exchange renewal cycles remain governed by the respective State/UT department.',
    feesNote: 'Do not pay unverified intermediaries. Confirm any applicable charge directly on the official portal.',
    summary: 'Official national portal for jobseeker career services, counselling links, and pointers to State/UT employment services.',
    amendmentHistory: [
      {
        version: 'v3.0',
        date: '2024-06-15',
        note: 'Baseline reference catalogued for national career service navigation.',
      },
      {
        version: 'v3.2',
        date: '2026-12-01',
        note: 'Confirmed HTTPS portal accessibility and separation from State/UT exchange renewal rules.',
      },
    ],
  },
  {
    id: 'nat-dge-framework',
    title: 'Directorate General of Employment — Published Policy & Exchange Framework',
    issuingAuthority: 'Directorate General of Employment (DGE), Government of India',
    jurisdictionLevel: 'national',
    jurisdictionName: 'India (National)',
    sourceUrl: 'https://dge.gov.in/',
    publicationDate: '2023-04-01',
    effectiveDate: '2023-04-01',
    lastVerifiedAt: '2026-11-15',
    verificationStatus: 'verified',
    sourceVersion: 'v2.1',
    completeness: 'complete',
    missingDetails: [],
    supersededBy: null,
    conflictsWith: [],
    renewalRule: 'Sets broad employment service framework; operational renewal intervals and transfer procedures vary across States/UTs.',
    feesNote: 'Refer to the published State/UT order for any service fee rules.',
    summary: 'Central policy reference explaining how employment exchanges operate within the national framework.',
    amendmentHistory: [
      {
        version: 'v2.1',
        date: '2026-11-15',
        note: 'Verified official policy reference URL and scope boundary note.',
      },
    ],
  },
  {
    id: 'nat-services-discovery-v1',
    title: 'National Government Services Portal — Employment Exchange Listing (Archived Snapshot)',
    issuingAuthority: 'National Informatics Centre (NIC), Government of India',
    jurisdictionLevel: 'national',
    jurisdictionName: 'India (National)',
    sourceUrl: 'https://services.india.gov.in/',
    publicationDate: '2022-03-10',
    effectiveDate: '2022-03-10',
    lastVerifiedAt: '2024-08-10',
    verificationStatus: 'superseded',
    sourceVersion: 'v1.0',
    completeness: 'partial',
    missingDetails: ['Updated deep-links to individual State portals'],
    supersededBy: 'nat-services-discovery-v2',
    conflictsWith: [],
    renewalRule: 'Superseded snapshot kept strictly for audit comparison. Use v2.0 for active discovery.',
    feesNote: 'Not applicable — archived navigation snapshot.',
    summary: 'Earlier directory snapshot retained to preserve source version history.',
    amendmentHistory: [
      {
        version: 'v1.0',
        date: '2024-08-10',
        note: 'Marked superseded after portal listing refresh.',
      },
    ],
  },
  {
    id: 'nat-services-discovery-v2',
    title: 'National Government Services Portal — State/UT Employment Services Directory',
    issuingAuthority: 'National Informatics Centre (NIC), Government of India',
    jurisdictionLevel: 'national',
    jurisdictionName: 'India (National)',
    sourceUrl: 'https://services.india.gov.in/',
    publicationDate: '2025-02-01',
    effectiveDate: '2025-02-01',
    lastVerifiedAt: '2026-12-10',
    verificationStatus: 'verified',
    sourceVersion: 'v2.0',
    completeness: 'complete',
    missingDetails: [],
    supersededBy: null,
    conflictsWith: [],
    renewalRule: 'Use this directory to locate your State/UT-specific employment exchange registration or renewal service page.',
    feesNote: 'Confirm fees only on the linked official State/UT service page.',
    summary: 'Central starting directory pointing residents to official State/UT employment exchange services.',
    amendmentHistory: [
      {
        version: 'v1.0',
        date: '2022-03-10',
        note: 'Initial service directory entry.',
      },
      {
        version: 'v2.0',
        date: '2026-12-10',
        note: 'Refreshed reference replacing v1.0; verified directory host.',
      },
    ],
  },
  {
    id: 'state-renewal-window-template',
    title: 'State / UT Employment Department — Renewal Cycle & Lapse Rules',
    issuingAuthority: 'Respective State / UT Department of Employment & Training',
    jurisdictionLevel: 'state',
    jurisdictionName: 'State / UT-Specific (Verify Locally)',
    sourceUrl: 'https://services.india.gov.in/',
    publicationDate: '2024-01-15',
    effectiveDate: '2024-01-15',
    lastVerifiedAt: '2025-05-01',
    verificationStatus: 'stale',
    sourceVersion: 'v1.4',
    completeness: 'partial',
    missingDetails: [
      'State-specific renewal interval (varies by State/UT)',
      'Exact grace period or late-renewal restoration order',
      'Online vs in-person qualification verification cutoffs',
    ],
    supersededBy: null,
    conflictsWith: ['district-counter-update-note'],
    renewalRule: 'Different States/UTs publish different renewal cycles and grace rules. Never assume another State’s rule applies to your registration.',
    feesNote: 'Not listed here — verify directly with your State/UT employment portal.',
    summary: 'Placeholder umbrella record flagging that State/UT renewal schedules must be checked individually and re-verified periodically.',
    amendmentHistory: [
      {
        version: 'v1.2',
        date: '2024-01-15',
        note: 'Initial State/UT separation template.',
      },
      {
        version: 'v1.4',
        date: '2025-05-01',
        note: 'Flagged incomplete because State-level circulars differ and require per-State verification.',
      },
    ],
  },
  {
    id: 'district-counter-update-note',
    title: 'District Employment Exchange — In-Person Qualification & Address Correction Notice',
    issuingAuthority: 'District Employment Exchange Office (Local Jurisdiction)',
    jurisdictionLevel: 'district',
    jurisdictionName: 'District-Specific (Verify Locally)',
    sourceUrl: 'https://www.india.gov.in/',
    publicationDate: '2024-09-01',
    effectiveDate: '2024-09-01',
    lastVerifiedAt: '2025-06-01',
    verificationStatus: 'conflicting',
    sourceVersion: 'v1.1',
    completeness: 'partial',
    missingDetails: [
      'Office counter hours and appointment slot availability',
      'Specific original-versus-photocopy instructions',
    ],
    supersededBy: null,
    conflictsWith: ['state-renewal-window-template'],
    renewalRule: 'Some district offices require in-person verification for qualification/caste/address changes even where State portals advertise online editing.',
    feesNote: 'Unverified locally — confirm before paying any fee.',
    summary: 'Highlights common conflict between State-level online guidance and district-level counter verification requirements.',
    amendmentHistory: [
      {
        version: 'v1.1',
        date: '2025-06-01',
        note: 'Marked conflicting with State umbrella guidance; residents should confirm directly with their district office.',
      },
    ],
  },
  {
    id: 'municipal-assisted-kiosk',
    title: 'Municipal / Assisted Service Centre — Document Scan & Helpdesk Access',
    issuingAuthority: 'Urban Local Body / Notified Citizen Facilitation Centre',
    jurisdictionLevel: 'municipal',
    jurisdictionName: 'Municipal / Ward-Level (Availability Varies)',
    sourceUrl: 'https://www.india.gov.in/',
    publicationDate: '2024-11-01',
    effectiveDate: '2024-11-01',
    lastVerifiedAt: null,
    verificationStatus: 'unavailable',
    sourceVersion: 'v0.9',
    completeness: 'incomplete',
    missingDetails: [
      'Active ward-level facilitation centre directory',
      'Confirmed service availability status',
      'Published assisted-filing charge schedule (if any)',
    ],
    supersededBy: null,
    conflictsWith: [],
    renewalRule: 'Municipal facilitation centres do not hold employment exchange records; they may only assist with portal access where officially notified.',
    feesNote: 'Unavailable — check published rate board at the notified centre before using paid assistance.',
    summary: 'Distinguishes municipal/assisted helpdesks from the actual employment exchange authority.',
    amendmentHistory: [
      {
        version: 'v0.9',
        date: '2024-11-01',
        note: 'Recorded as unavailable pending local ward-level notification link.',
      },
    ],
  },
  {
    id: 'agency-labour-guidance',
    title: 'Ministry of Labour & Employment — General Career & Labour Guidance',
    issuingAuthority: 'Ministry of Labour & Employment, Government of India',
    jurisdictionLevel: 'agency',
    jurisdictionName: 'Central Agency Guidance',
    sourceUrl: 'https://labour.gov.in/',
    publicationDate: '2025-01-10',
    effectiveDate: '2025-01-10',
    lastVerifiedAt: '2026-10-20',
    verificationStatus: 'verified',
    sourceVersion: 'v1.0',
    completeness: 'complete',
    missingDetails: [],
    supersededBy: null,
    conflictsWith: [],
    renewalRule: 'Agency-level employment policy notices complement, but do not override, State/UT registration rules.',
    feesNote: 'Policy reference only; not a fee-collecting portal.',
    summary: 'Agency-specific reference for labour, skilling, and employment-service circulars.',
    amendmentHistory: [
      {
        version: 'v1.0',
        date: '2026-10-20',
        note: 'Verified official ministry domain and scope statement.',
      },
    ],
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    id: 'employment-exchange',
    term: 'Employment Exchange',
    plainDefinition: 'A public office (often run by a State/UT government) where jobseekers register their education and work profile for career services and notified vacancies.',
  },
  {
    id: 'jurisdiction',
    term: 'Jurisdiction',
    plainDefinition: 'Which level of government (National, State/UT, District, Municipal, or Agency) sets the rule and handles your record.',
  },
  {
    id: 'live-status',
    term: 'Live Status',
    plainDefinition: 'Official real-time status from a government portal. Civic Help Setu does NOT show live status; confirm directly on the official portal.',
  },
  {
    id: 'user-entered',
    term: 'User-entered Update',
    plainDefinition: 'A note or evidence item you typed yourself to stay organized. It is NOT officially verified by any government authority.',
  },
  {
    id: 'superseded',
    term: 'Superseded Record',
    plainDefinition: 'An older published notice or snapshot that has been replaced by a newer version. Kept only so you can see what changed.',
  },
  {
    id: 'last-verified',
    term: 'Last-Verified Timestamp',
    plainDefinition: 'The date a source link and scope were last checked against the published government page. Older records are flagged as stale.',
  },
  {
    id: 'evidence-bundle',
    term: 'Required vs Optional Evidence',
    plainDefinition: 'Required items are checks or documents commonly requested to complete a step; optional items are helpful backup records you may keep privately.',
  },
  {
    id: 'offline-route',
    term: 'Offline Support Route',
    plainDefinition: 'An official in-person counter or notified helpdesk option published by an authority when an online portal is unavailable or a field is locked.',
  },
  {
    id: 'acknowledgement',
    term: 'Acknowledgement',
    plainDefinition: 'An official receipt, slip, or reference generated by the portal or office confirming you submitted a renewal or correction request.',
  },
]);

/**
 * Multilingual-ready UI label dictionary (English baseline + Hindi scaffold).
 * Any missing key safely falls back to English.
 */
export const MULTILINGUAL_LABELS = Object.freeze({
  en: {
    languageName: 'English',
    eyebrow: 'Employment exchange · Profile correction casebook',
    heading: 'Employment Exchange Registration Renewal Planner',
    subtitle: 'Guide to published renewal rules, profile correction steps, evidence preparation, and jurisdiction-separated sources.',
    nonOfficialBannerTitle: 'Independent civic-information tool — not a government authority',
    nonOfficialBannerBody: 'This casebook helps you organize steps and evidence. It does not submit applications, show live status, verify eligibility, guarantee outcomes, or replace official portals.',
    userEnteredBadge: 'User-entered (not official status)',
    officialConfirmedBadge: 'Officially confirmed source',
    offlineBanner: 'You appear to be offline. Cached guidance and local draft editing remain available; external government links require connectivity.',
    draftRecoveryTitle: 'Saved draft found in this browser',
    draftRecoveryBody: 'A locally saved, redacted draft is available. Restore it or discard it to start fresh.',
    restoreDraftBtn: 'Restore saved draft',
    discardDraftBtn: 'Discard draft',
    printBtn: 'Print summary',
    exportTxtBtn: 'Download .txt notes',
    exportJsonBtn: 'Download .json bundle',
    exportCsvBtn: 'Download .csv chronology',
  },
  hi: {
    languageName: 'हिन्दी (Ready)',
    eyebrow: 'रोज़गार कार्यालय · प्रोफ़ाइल सुधार केस बुक',
    heading: 'Employment Exchange Registration Renewal Planner',
    subtitle: 'प्रकाशित नवीनीकरण नियमों, प्रोफ़ाइल सुधार चरणों, दस्तावेज़ तैयारी और अधिकार-क्षेत्र अनुसार स्रोतों के लिए मार्गदर्शिका।',
    nonOfficialBannerTitle: 'स्वतंत्र नागरिक-सूचना टूल — यह सरकारी प्राधिकरण नहीं है',
    nonOfficialBannerBody: 'यह केस बुक केवल तैयारी और दस्तावेज़ व्यवस्थित करने में मदद करती है। यह आवेदन जमा नहीं करती, लाइव स्थिति नहीं दिखाती, और परिणाम की गारंटी नहीं देती।',
    userEnteredBadge: 'उपयोगकर्ता-प्रविष्ट (आधिकारिक स्थिति नहीं)',
    officialConfirmedBadge: 'आधिकारिक रूप से सत्यापित स्रोत',
    offlineBanner: 'आप अभी ऑफ़लाइन हैं। सहेजी गई जानकारी और स्थानीय ड्राफ्ट उपलब्ध हैं; बाहरी सरकारी पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    draftRecoveryTitle: 'इस ब्राउज़र में सहेजा गया ड्राफ्ट मिला',
    draftRecoveryBody: 'संवेदनशील जानकारी हटाकर सहेजा गया ड्राफ्ट उपलब्ध है। इसे पुनर्स्थापित करें या हटाएँ।',
    restoreDraftBtn: 'ड्राफ्ट वापस लाएँ',
    discardDraftBtn: 'ड्राफ्ट हटाएँ',
    printBtn: 'सारांश प्रिंट करें',
    exportTxtBtn: '.txt नोट्स डाउनलोड करें',
    exportJsonBtn: '.json बंडल डाउनलोड करें',
    exportCsvBtn: '.csv टाइमलाइन डाउनलोड करें',
  },
});

export function getCasebookLabel(language, key) {
  const langDict = MULTILINGUAL_LABELS[language] || MULTILINGUAL_LABELS.en;
  return langDict[key] || MULTILINGUAL_LABELS.en[key] || key;
}

/**
 * 100% synthetic sample casebook scenarios (zero real personal data).
 */
export const SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'sample-renewal',
    label: 'Load synthetic example: Approaching renewal',
    form: {
      'State or UT': 'Example State (Replace with yours)',
      'District or employment exchange': 'Example District Employment Exchange',
      'Registration category': 'Graduate — General renewal check',
      'Renewal window shown': 'Verify current cycle on official State portal',
      'Profile detail to update': 'Qualification update after graduation',
      'Portal or office channel': 'Official State portal (.gov.in / .nic.in)',
      'Last acknowledgement date': '2024-03-15',
      'Follow-up date': '2027-01-15',
    },
    checked: { 0: true, 1: true, 2: true },
    evidence: [
      {
        id: 'ev-sample-1',
        date: '2026-12-12',
        documentType: 'Portal rule check note',
        requirement: 'required',
        maskedRef: 'XXXX-0104',
        summary: 'Checked State/UT directory listing on services.india.gov.in; confirmed State portal URL separately.',
        sourceOrigin: 'user_entered',
        jurisdictionLevel: 'state',
      },
      {
        id: 'ev-sample-2',
        date: '2026-12-18',
        documentType: 'Qualification certificate checklist note',
        requirement: 'required',
        maskedRef: 'XXXX-0219',
        summary: 'Kept physical marksheet privately for verification if district office asks in person.',
        sourceOrigin: 'user_entered',
        jurisdictionLevel: 'district',
      },
    ],
    notes: 'Synthetic sample only. Replace with your own non-sensitive notes before printing.',
  },
]);
