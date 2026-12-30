/**
 * Official sources, language registry, state/jurisdiction profiles, and
 * privacy-safe directory records for the Emergency Help Desk Multilingual
 * Interpretation Access Directory (#8045).
 *
 * IMPORTANT PROVENANCE NOTE:
 * - Entries marked `dataKind: 'official_reference'` point to real national or
 *   state government portals already verified in this repository.
 * - District/help-desk records marked `dataKind: 'illustrative_demo'` model
 *   directory states (confirmed, unconfirmed interpretation, conflicting
 *   contact details, stale data, unavailable source, incomplete record) WITHOUT
 *   inventing live phone numbers, coverage guarantees, or response timelines.
 */

export const DIRECTORY_META = {
  id: 'emergency-help-desk-multilingual-directory',
  title: 'Emergency Help Desk Multilingual Interpretation Access Directory',
  subtitle:
    'Find government emergency control rooms and public help desks by language, check text alternatives for voice channels, spot unconfirmed or conflicting contact details, and prepare privacy-safe correction drafts.',
  referenceDate: '2026-12-30',
  recordAgingAfterDays: 14,
  recordStaleAfterDays: 30,
  sourceAgingAfterDays: 90,
  sourceStaleAfterDays: 180,
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official government reference portal',
  illustrative_demo: 'Illustrative demo record — verify locally before use',
};

export const CHANNEL_TYPE_LABELS = {
  voice: 'Voice call',
  sms_text: 'SMS / text',
  web_portal: 'Web portal / form',
  mobile_app: 'Mobile app',
  video_relay: 'Video relay / sign language',
  email_text: 'Email / written desk',
  walk_in: 'Walk-in help desk',
  broadcast_cap: 'Text alert broadcast (CAP)',
};

export const INTERPRETATION_STATUS_META = {
  confirmed: {
    label: 'Confirmed in cited source',
    tone: 'success',
    description:
      'Cited source states language or accessible support. Still re-verify operating hours locally during active emergencies.',
  },
  partial: {
    label: 'Partial / conditional interpretation',
    tone: 'warning',
    description:
      'Support is limited by shift window, callback, or specific languages. Keep a text alternative ready.',
  },
  unconfirmed: {
    label: 'Unconfirmed interpretation',
    tone: 'danger',
    description:
      'No verified source confirms live interpreter staffing, dialect coverage, or SLA. Do not assume interpretation is available.',
  },
  unavailable: {
    label: 'Not available / source unreachable',
    tone: 'muted',
    description:
      'Interpretation support is either unavailable or its upstream source could not be retrieved during verification.',
  },
};

export const RECORD_STATUS_META = {
  verified: {
    label: 'Verified reference',
    tone: 'success',
    priority: 3,
  },
  conflicting: {
    label: 'Conflicting contact details',
    tone: 'danger',
    priority: 1,
  },
  unconfirmed: {
    label: 'Unconfirmed interpretation',
    tone: 'warning',
    priority: 2,
  },
  stale: {
    label: 'Stale verification',
    tone: 'warning',
    priority: 4,
  },
  unavailable: {
    label: 'Source unavailable',
    tone: 'muted',
    priority: 5,
  },
  incomplete: {
    label: 'Incomplete coverage record',
    tone: 'warning',
    priority: 6,
  },
};

export const LANGUAGE_REGISTRY = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    aliases: ['eng', 'english', 'angrezi', 'अंग्रेज़ी'],
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    aliases: ['hindi', 'hindee', 'hindustani', 'हिन्दी', 'हिंदी', 'hindi language'],
  },
  {
    code: 'bn',
    label: 'Bengali',
    nativeLabel: 'বাংলা',
    aliases: ['bengali', 'bangla', 'bangali', 'বাংলা', 'banga'],
  },
  {
    code: 'or',
    label: 'Odia',
    nativeLabel: 'ଓଡ଼ିଆ',
    aliases: ['odia', 'oriya', 'uriya', 'odisha', 'ଓଡ଼ିଆ', 'ଓଡିଆ'],
  },
  {
    code: 'ml',
    label: 'Malayalam',
    nativeLabel: 'മലയാളം',
    aliases: ['malayalam', 'malayali', 'malayāḷam', 'മലയാളം'],
  },
  {
    code: 'as',
    label: 'Assamese',
    nativeLabel: 'অসমীয়া',
    aliases: ['assamese', 'asomiya', 'oxomiya', 'asamiya', 'অসমীয়া', 'অসমীয়া'],
  },
  {
    code: 'ta',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    aliases: ['tamil', 'tamizh', 'thamizh', 'தமிழ்'],
  },
  {
    code: 'te',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    aliases: ['telugu', 'telgu', 'తెలుగు'],
  },
  {
    code: 'mr',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    aliases: ['marathi', 'marati', 'मराठी'],
  },
  {
    code: 'kn',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    aliases: ['kannada', 'kanada', 'cannada', 'ಕನ್ನಡ'],
  },
  {
    code: 'ins',
    label: 'Indian Sign Language (ISL)',
    nativeLabel: 'भारतीय सांकेतिक भाषा',
    aliases: [
      'isl',
      'sign language',
      'indian sign language',
      'deaf',
      'hard of hearing',
      'sanketik',
      'sanketik bhasha',
      'भारतीय सांकेतिक भाषा',
      'video relay',
    ],
  },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'erss-112',
    title: 'Emergency Response Support System (ERSS — 112)',
    owner: 'Ministry of Home Affairs (MHA), Government of India',
    jurisdiction: 'National',
    url: 'https://112.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'Official national emergency portal listing ERSS channels. Verify state-level language routing and text-relay availability on your state page.',
  },
  {
    id: 'ndma-main',
    title: 'National Disaster Management Authority (NDMA)',
    owner: 'NDMA, Government of India',
    jurisdiction: 'National',
    url: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'National disaster preparedness guidance and institutional directory links.',
  },
  {
    id: 'ndm-india',
    title: 'MHA Disaster Management Division (NDM India)',
    owner: 'Ministry of Home Affairs, Government of India',
    jurisdiction: 'National',
    url: 'https://ndmindia.mha.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'National Emergency Operation Centre reference portal and advisories.',
  },
  {
    id: 'sachet-cap',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    owner: 'NDMA / Department of Telecommunications',
    jurisdiction: 'National',
    url: 'https://sachet.ndma.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'Public text-based disaster alert feed supporting accessible multi-language alerts where published by state authorities.',
  },
  {
    id: 'ndrf-main',
    title: 'National Disaster Response Force (NDRF)',
    owner: 'NDRF, Ministry of Home Affairs',
    jurisdiction: 'National',
    url: 'https://ndrf.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote: 'National response force official portal and public notices.',
  },
  {
    id: 'depwd-guidelines',
    title: 'DEPwD — Harmonised Accessibility Guidelines (2021)',
    owner: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    jurisdiction: 'National',
    url: 'https://depwd.gov.in/en/document/harmonised-guidelines-standards-for-universal-accessibility-in-india-2021/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'Statutory accessibility reference covering communication access and inclusive public spaces.',
  },
  {
    id: 'osdma-contacts',
    title: 'Odisha SDMA (OSDMA) — Emergency Contacts',
    owner: 'Odisha State Disaster Management Authority',
    jurisdiction: 'State — Odisha',
    url: 'https://www.osdma.org/emergency-contacts/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'Published state emergency control room contact directory. Confirm individual district language staffing locally.',
  },
  {
    id: 'ksdma-main',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    owner: 'Kerala State Disaster Management Authority',
    jurisdiction: 'State — Kerala',
    url: 'https://sdma.kerala.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'State disaster authority portal. Re-verify DEOC operating hours and interpreter rosters before travel or referral.',
  },
  {
    id: 'asdma-main',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    owner: 'Assam State Disaster Management Authority',
    jurisdiction: 'State — Assam',
    url: 'https://asdma.assam.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'State disaster authority portal for Assam control-room advisories and notices.',
  },
  {
    id: 'pgportal-main',
    title: 'CPGRAMS Public Grievance Portal',
    owner: 'DARPG, Government of India',
    jurisdiction: 'National',
    url: 'https://pgportal.gov.in/',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'Official written/text portal for reporting outdated public directories or accessibility barriers (non-emergency).',
  },
  {
    id: 'india-gov-states',
    title: 'National Portal of India — States & UTs Directory',
    owner: 'National Informatics Centre (NIC), Government of India',
    jurisdiction: 'National',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    lastVerifiedAt: '2026-12-27',
    dataKind: 'official_reference',
    coverageNote:
      'Official starting point to locate verified state government and district collectorate websites.',
  },
  {
    id: 'archived-interpretation-circular',
    title: 'Archived Control Room Communication Note (stale reference)',
    owner: 'Historical reference snapshot (verify replacement)',
    jurisdiction: 'National',
    url: 'https://ndma.gov.in/',
    lastVerifiedAt: '2026-03-10',
    dataKind: 'illustrative_demo',
    coverageNote:
      'Intentionally stale reference entry (>180 days) demonstrating how outdated linked sources propagate warnings to directory records.',
  },
];

export const STATE_PROFILES = [
  {
    id: 'national',
    name: 'National (All India)',
    authorityName: 'MHA / NDMA National Control Framework',
    primaryPortalId: 'erss-112',
    fallbackPortalId: 'sachet-cap',
    grievancePortalId: 'pgportal-main',
    updateOwner: 'Respective Central Ministry / Nodal Disaster Division',
    districts: [{ id: 'all-india', name: 'Pan-India (National scope)' }],
  },
  {
    id: 'odisha',
    name: 'Odisha',
    authorityName: 'Odisha State Disaster Management Authority (OSDMA)',
    primaryPortalId: 'osdma-contacts',
    fallbackPortalId: 'sachet-cap',
    grievancePortalId: 'pgportal-main',
    updateOwner: 'OSDMA / District Emergency Operations Centre (DEOC)',
    districts: [
      { id: 'state-hq', name: 'State Control Room (Odisha)' },
      { id: 'balasore', name: 'Balasore (DEOC — illustrative)' },
    ],
  },
  {
    id: 'kerala',
    name: 'Kerala',
    authorityName: 'Kerala State Disaster Management Authority (KSDMA)',
    primaryPortalId: 'ksdma-main',
    fallbackPortalId: 'erss-112',
    grievancePortalId: 'pgportal-main',
    updateOwner: 'KSDMA / District Emergency Operations Centre (DEOC)',
    districts: [
      { id: 'state-hq', name: 'State Control Room (Kerala)' },
      { id: 'wayanad', name: 'Wayanad (DEOC — illustrative)' },
    ],
  },
  {
    id: 'assam',
    name: 'Assam',
    authorityName: 'Assam State Disaster Management Authority (ASDMA)',
    primaryPortalId: 'asdma-main',
    fallbackPortalId: 'sachet-cap',
    grievancePortalId: 'pgportal-main',
    updateOwner: 'ASDMA / District Emergency Operations Centre (DEOC)',
    districts: [
      { id: 'state-hq', name: 'State Control Room (Assam)' },
      { id: 'kamrup-metro', name: 'Kamrup Metropolitan (DEOC — illustrative)' },
    ],
  },
];

export const HELP_DESKS = [
  {
    id: 'erss-112-national',
    name: 'ERSS 112 — National Emergency Portal & App Access Reference',
    stateId: 'national',
    districtId: 'all-india',
    jurisdiction: 'National (state-level routing varies)',
    operator: 'Ministry of Home Affairs (MHA) / State ERSS Centres',
    status: 'verified',
    dataKind: 'official_reference',
    interpretationStatus: 'partial',
    interpretationNote:
      'State ERSS call centres publish local language support independently. Check your state portal before assuming a specific minority language or live interpreter.',
    primaryChannel: 'voice',
    channels: ['voice', 'web_portal', 'mobile_app'],
    supportedLanguages: ['en', 'hi'],
    unconfirmedLanguages: ['bn', 'or', 'ml', 'as', 'ta', 'te', 'mr', 'kn', 'ins'],
    contactSummary: 'Official portal: 112.gov.in (verify state-specific toll-free & text routing on portal)',
    textAlternatives: [
      {
        channel: 'web_portal',
        label: 'ERSS 112 Official Web Portal',
        detail: 'Check your state ERSS page for online SOS request and non-voice reporting instructions.',
        url: 'https://112.gov.in/',
      },
      {
        channel: 'mobile_app',
        label: '112 India official app pathway',
        detail: 'Listed on 112.gov.in as a non-voice request option where supported by the state ERSS centre.',
        url: 'https://112.gov.in/',
      },
    ],
    operatingConditions:
      'Published as 24x7 national framework; exact language desk shifts, SMS/app forwarding, and callback rules depend on each State/UT ERSS centre.',
    accessibilityNotes:
      'Prefer non-voice portal/app options when voice speech is difficult; verify whether your State ERSS supports direct video relay or ISL.',
    lastVerifiedAt: '2026-12-27',
    sourceIds: ['erss-112', 'ndm-india'],
    conflicts: [],
  },
  {
    id: 'sachet-cap-text-alerts',
    name: 'SACHET — Common Alerting Protocol (CAP) Multi-Language Text Alerts',
    stateId: 'national',
    districtId: 'all-india',
    jurisdiction: 'National (geo-targeted by state authorities)',
    operator: 'NDMA / Department of Telecommunications',
    status: 'verified',
    dataKind: 'official_reference',
    interpretationStatus: 'confirmed',
    interpretationNote:
      'Official text-first public alert dissemination platform. Alert language depends on what the issuing State/UT disaster authority publishes for that area.',
    primaryChannel: 'broadcast_cap',
    channels: ['broadcast_cap', 'web_portal', 'mobile_app'],
    supportedLanguages: ['en', 'hi', 'bn', 'or', 'ml', 'as', 'ta', 'te', 'mr', 'kn'],
    unconfirmedLanguages: ['ins'],
    contactSummary: 'One-way public alert portal: sachet.ndma.gov.in (not a two-way rescue dispatch desk)',
    textAlternatives: [
      {
        channel: 'web_portal',
        label: 'SACHET Live Alert Text Portal',
        detail: 'Screen-reader-friendly text advisories without needing a voice call.',
        url: 'https://sachet.ndma.gov.in/',
      },
      {
        channel: 'broadcast_cap',
        label: 'Geo-targeted CAP Alert Feed',
        detail: 'Displays official written alerts issued by central and state disaster authorities.',
        url: 'https://sachet.ndma.gov.in/',
      },
    ],
    operatingConditions:
      'Continuous automated dissemination when official alerts are issued. One-way notification channel only — use ERSS/SDMA for rescue requests.',
    accessibilityNotes:
      'Helpful for deaf and hard-of-hearing residents and low-bandwidth mobile connections because alerts are short text notices.',
    lastVerifiedAt: '2026-12-27',
    sourceIds: ['sachet-cap', 'ndma-main'],
    conflicts: [],
  },
  {
    id: 'osdma-state-control-demo',
    name: 'Odisha State Emergency Control Room — Directory Reference (Illustrative)',
    stateId: 'odisha',
    districtId: 'state-hq',
    jurisdiction: 'State — Odisha',
    operator: 'Odisha State Disaster Management Authority (OSDMA)',
    status: 'conflicting',
    dataKind: 'illustrative_demo',
    interpretationStatus: 'partial',
    interpretationNote:
      'Odia and English are expected on official notices, while Bengali/Hindi/ISL interpreter staffing hours remain unconfirmed in this sample record.',
    primaryChannel: 'voice',
    channels: ['voice', 'web_portal', 'email_text'],
    supportedLanguages: ['or', 'en'],
    unconfirmedLanguages: ['hi', 'bn', 'ins'],
    contactSummary: 'No live phone number stored in demo record — check osdma.org/emergency-contacts/ directly.',
    textAlternatives: [
      {
        channel: 'web_portal',
        label: 'OSDMA Emergency Contacts Page',
        detail: 'Verify published official written contact emails and district control room listings.',
        url: 'https://www.osdma.org/emergency-contacts/',
      },
      {
        channel: 'broadcast_cap',
        label: 'SACHET Odisha Alert Feed',
        detail: 'Text-based storm and hazard bulletins issued for Odisha districts.',
        url: 'https://sachet.ndma.gov.in/',
      },
    ],
    operatingConditions:
      'Conflicting published hours / routing between two source notes in this illustrative scenario. Confirm directly on OSDMA portal before relying on callback.',
    accessibilityNotes:
      'Request written confirmation via email/notice when voice instructions are unclear; verify ISL availability separately.',
    lastVerifiedAt: '2026-12-24',
    sourceIds: ['osdma-contacts', 'sachet-cap'],
    conflicts: [
      {
        id: 'osdma-hours-conflict',
        field: 'Operating hours & language desk shift',
        sourceALabel: 'OSDMA emergency contacts note (2026-12-24)',
        sourceAValue: 'Lists Odia/English control desk as 24x7 with regional shift handover.',
        sourceBLabel: 'District notice snapshot (illustrative, 2026-12-10)',
        sourceBValue: 'States Hindi/Bengali interpreter callback is daytime-only (unverified).',
        resolutionNote:
          'Treat non-Odia/non-English interpreter coverage as unconfirmed and verify directly on osdma.org/emergency-contacts/ or submit a correction draft.',
      },
      {
        id: 'osdma-text-routing-conflict',
        field: 'SMS / written escalation channel',
        sourceALabel: 'National ERSS portal reference',
        sourceAValue: 'Recommends checking state portal/app for non-voice emergency requests.',
        sourceBLabel: 'Legacy district pamphlet (illustrative)',
        sourceBValue: 'References an outdated unverified fax/SMS note with no current confirmation date.',
        resolutionNote:
          'Do not rely on unverified legacy pamphlets; check the official OSDMA and SACHET portals.',
      },
    ],
  },
  {
    id: 'ksdma-wayanad-deoc-demo',
    name: 'Wayanad DEOC — Language & Sign-Language Access Desk (Illustrative)',
    stateId: 'kerala',
    districtId: 'wayanad',
    jurisdiction: 'District — Wayanad, Kerala',
    operator: 'Kerala SDMA / Wayanad District Emergency Operations Centre',
    status: 'unconfirmed',
    dataKind: 'illustrative_demo',
    interpretationStatus: 'unconfirmed',
    interpretationNote:
      'UNCONFIRMED INTERPRETATION: Tamil, Kannada, Hindi, and ISL interpreter rosters are NOT verified in public machine-readable sources. Confirm availability locally before travel.',
    primaryChannel: 'voice',
    channels: ['voice', 'walk_in', 'web_portal'],
    supportedLanguages: ['ml', 'en'],
    unconfirmedLanguages: ['ta', 'kn', 'hi', 'ins'],
    contactSummary: 'No live phone number stored in demo record — check sdma.kerala.gov.in directly.',
    textAlternatives: [
      {
        channel: 'web_portal',
        label: 'KSDMA Official Portal',
        detail: 'Check current advisories and published district contacts on KSDMA.',
        url: 'https://sdma.kerala.gov.in/',
      },
      {
        channel: 'walk_in',
        label: 'In-person written communication card',
        detail: 'If visiting a public help desk, bring key phrases written down or use offline text notes on a phone.',
        url: 'https://sdma.kerala.gov.in/',
      },
    ],
    operatingConditions:
      'Demo entry illustrating a district desk where Malayalam and English notices exist, but cross-border language (Tamil/Kannada) and ISL interpretation are unconfirmed.',
    accessibilityNotes:
      'Deaf or hard-of-hearing callers should pair any voice attempt with a text portal check or trusted written relay.',
    lastVerifiedAt: '2026-12-20',
    sourceIds: ['ksdma-main', 'depwd-guidelines'],
    conflicts: [],
  },
  {
    id: 'asdma-kamrup-helpdesk-demo',
    name: 'Kamrup Metro Flood Help Desk — Outdated Reference (Illustrative Stale)',
    stateId: 'assam',
    districtId: 'kamrup-metro',
    jurisdiction: 'District — Kamrup Metropolitan, Assam',
    operator: 'ASDMA / District Emergency Operations Centre',
    status: 'stale',
    dataKind: 'illustrative_demo',
    interpretationStatus: 'partial',
    interpretationNote:
      'Historical reference (>30 days old) and linked to an archived source (>180 days old). Assamese/Bengali/Hindi shift hours may have changed.',
    primaryChannel: 'voice',
    channels: ['voice', 'web_portal'],
    supportedLanguages: ['as', 'bn', 'en'],
    unconfirmedLanguages: ['hi', 'ins'],
    contactSummary: 'Stale reference — verify current contact details on asdma.assam.gov.in.',
    textAlternatives: [
      {
        channel: 'web_portal',
        label: 'ASDMA Official Notices',
        detail: 'Verify updated monsoon/flood advisories and official contact sheets.',
        url: 'https://asdma.assam.gov.in/',
      },
    ],
    operatingConditions:
      'Last verification predates the 30-day operational freshness window. Seasonal monsoon desks may open or close without notice.',
    accessibilityNotes:
      'No verified video relay or live caption channel recorded. Re-check directly with ASDMA.',
    lastVerifiedAt: '2026-10-15',
    sourceIds: ['asdma-main', 'archived-interpretation-circular'],
    conflicts: [],
  },
  {
    id: 'balasore-deoc-unavailable-demo',
    name: 'Balasore District Text-Relay Feed — Source Unavailable (Illustrative)',
    stateId: 'odisha',
    districtId: 'balasore',
    jurisdiction: 'District — Balasore, Odisha',
    operator: 'District Emergency Operations Centre (Balasore)',
    status: 'unavailable',
    dataKind: 'illustrative_demo',
    interpretationStatus: 'unavailable',
    interpretationNote:
      'Upstream text-relay schedule could not be retrieved during the last check. Do NOT assume SMS, Hindi, or ISL support is active.',
    primaryChannel: 'sms_text',
    channels: ['sms_text', 'web_portal'],
    supportedLanguages: [],
    unconfirmedLanguages: ['or', 'bn', 'hi', 'en', 'ins'],
    contactSummary: 'Source feed unreachable — fall back to 112.gov.in, osdma.org, or SACHET.',
    textAlternatives: [],
    operatingConditions:
      'Record retained transparently so citizens can see the verification gap instead of hidden missing coverage.',
    accessibilityNotes:
      'Because no verified text alternative is confirmed from this source, use official fallback portals (112.gov.in, sachet.ndma.gov.in).',
    lastVerifiedAt: '',
    sourceIds: ['osdma-contacts', 'erss-112'],
    conflicts: [],
  },
  {
    id: 'cpgrams-accessible-feedback',
    name: 'CPGRAMS — Non-Emergency Directory & Accessibility Grievance Desk',
    stateId: 'national',
    districtId: 'all-india',
    jurisdiction: 'National (Central & linked State departments)',
    operator: 'DARPG, Government of India',
    status: 'incomplete',
    dataKind: 'official_reference',
    interpretationStatus: 'unconfirmed',
    interpretationNote:
      'Text-based grievance filing portal (NOT an emergency dispatch line). Real-time interpretation or ISL video support is not confirmed.',
    primaryChannel: 'web_portal',
    channels: ['web_portal', 'email_text'],
    supportedLanguages: ['en', 'hi'],
    unconfirmedLanguages: ['bn', 'or', 'ml', 'as', 'ta', 'te', 'mr', 'kn', 'ins'],
    contactSummary: 'Official web portal: pgportal.gov.in (for non-emergency corrections and service complaints only)',
    textAlternatives: [
      {
        channel: 'web_portal',
        label: 'CPGRAMS Written Filing Form',
        detail: 'Allows non-voice submission of accessibility complaints or outdated directory notices.',
        url: 'https://pgportal.gov.in/',
      },
    ],
    operatingConditions:
      'Online asynchronous portal only — never use for life-threatening emergencies or urgent rescue.',
    accessibilityNotes:
      'Works with screen readers and text input without requiring a phone call; check portal instructions for regional language filing limits.',
    lastVerifiedAt: '2026-12-27',
    sourceIds: ['pgportal-main', 'india-gov-states'],
    conflicts: [],
  },
];

export const CORRECTION_FIELDS = [
  { id: 'supported_languages', label: 'Supported languages or dialect coverage' },
  { id: 'interpretation_status', label: 'Unconfirmed / changed interpretation status' },
  { id: 'text_alternative', label: 'Text alternative for voice channel (SMS / web / app / email)' },
  { id: 'conflicting_contact', label: 'Conflicting published contact details' },
  { id: 'operating_conditions', label: 'Operating hours, shift limits, or seasonal status' },
  { id: 'accessibility_barrier', label: 'ISL / deaf / hard-of-hearing / low-bandwidth barrier' },
  { id: 'broken_source', label: 'Broken, moved, or stale official source URL' },
];

export const CITIZEN_STEPS = [
  {
    step: 1,
    title: 'For immediate danger, go straight to official national channels',
    detail:
      'This directory is an informational verification guide — it is not a dispatch service. In an active emergency, use official government channels such as 112.gov.in or state disaster portals immediately.',
  },
  {
    step: 2,
    title: 'Search by language first (script or transliteration)',
    detail:
      'Type or select your preferred language in English, native script (e.g. हिन्दी, ଓଡ଼ିଆ, മലയാളം, অসমীয়া, தமிழ்), or common spelling (e.g. bangla, oriya, tamizh, isl).',
  },
  {
    step: 3,
    title: 'Check text alternatives before attempting a voice call',
    detail:
      'When a desk is marked as a voice channel, review its listed text alternatives (web portal, app, CAP text alerts, or written email desk) — especially for deaf, hard-of-hearing, speech-disabled, or weak-signal situations.',
  },
  {
    step: 4,
    title: 'Treat unconfirmed, stale, or conflicting records cautiously',
    detail:
      'Red/amber badges indicate missing confirmation, outdated verification dates, or contradictory official notes. Always re-verify on the linked official portal before relying on interpreter availability.',
  },
  {
    step: 5,
    title: 'Prepare a redacted local correction draft',
    detail:
      'If a language listing, text alternative, or contact note is outdated, draft a privacy-safe correction note locally. Personal numbers, IDs, and reference codes are masked automatically, and nothing is submitted from this page.',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'Unconfirmed interpretation',
    definition:
      'No verified official source confirms that live human interpreters, dialect speakers, or sign-language relay staff are on duty. Civic Help Setu never assumes coverage.',
  },
  {
    term: 'Text alternative',
    definition:
      'A non-voice way to reach or receive updates from an emergency service — such as a web portal, mobile app form, SMS notice, email desk, or CAP text alert broadcast.',
  },
  {
    term: 'Conflicting contact details',
    definition:
      'Two cited sources disagree on operating hours, language shift coverage, or contact routing. Both values are shown side-by-side so you can verify with the official authority.',
  },
  {
    term: 'Transliteration search',
    definition:
      'Matches different scripts and everyday Roman spellings of the same language — for example "bangla" with "Bengali / বাংলা", "oriya" with "Odia / ଓଡ଼ିଆ", or "isl" with "Indian Sign Language".',
  },
  {
    term: 'Illustrative demo record',
    definition:
      'A privacy-safe placeholder entry demonstrating directory status badges and workflows without inventing real local phone numbers, staffing claims, or emergency timelines.',
  },
  {
    term: 'CAP (Common Alerting Protocol)',
    definition:
      'A standard text-based alert format used by India’s SACHET portal to broadcast short, accessible disaster warnings across jurisdictions.',
  },
];
