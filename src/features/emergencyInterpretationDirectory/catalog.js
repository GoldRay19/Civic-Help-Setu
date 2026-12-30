/**
 * Official government sources, multilingual language index (with native script,
 * BCP-47 tags, and transliteration aliases), and emergency control room / help
 * desk records (#8045).
 *
 * Provenance rules:
 * - `dataKind: 'official_reference'` -> Public government portals and documented
 *   national/state short codes. Unconfirmed per-language live interpretation
 *   coverage is NEVER invented; it is marked `unconfirmed` or `not_published`.
 * - `dataKind: 'illustrative_demo'` -> Privacy-safe sample records used solely
 *   to demonstrate verified, stale, conflicting-contact, incomplete, and
 *   source-unavailable states without exposing personal data or inventing real
 *   phone numbers/timelines.
 */

export const DIRECTORY_META = {
  referenceDate: '2026-12-30',
  deskAgingAfterDays: 14,
  deskStaleAfterDays: 30,
  policyAgingAfterDays: 90,
  policyStaleAfterDays: 180,
  disclaimer:
    'This directory combines verified links to official Indian government portals with explicitly marked unconfirmed interpretation entries and illustrative status samples. It does not guarantee live interpreter staffing, route emergency calls, or submit corrections to any government server.',
};

export const DATA_KIND_LABELS = {
  official_reference: 'Official government reference',
  illustrative_demo: 'Illustrative status sample (verify officially)',
};

export const RECORD_STATUS_META = {
  verified: {
    label: 'Published & current',
    symbol: '✓',
    tone: 'success',
    description: 'Verified within the freshness window with source URL and channel details.',
  },
  unconfirmed: {
    label: 'Interpretation unconfirmed',
    symbol: '?',
    tone: 'warning',
    description: 'Channel exists officially, but live language interpretation coverage is not centrally confirmed.',
  },
  stale: {
    label: 'Stale — re-verify locally',
    symbol: '⏱',
    tone: 'warning',
    description: 'Last verified date is older than the recommended freshness window.',
  },
  conflicting: {
    label: 'Conflicting contact details',
    symbol: '!',
    tone: 'danger',
    description: 'Two published sources list different contact details or text alternatives.',
  },
  incomplete: {
    label: 'Incomplete disclosure',
    symbol: '…',
    tone: 'neutral',
    description: 'One or more required language, operating condition, or text-alternative fields are missing.',
  },
  unavailable: {
    label: 'Source feed unavailable',
    symbol: '×',
    tone: 'danger',
    description: 'The upstream source could not be reached. Use the official portal links below.',
  },
};

export const INTERPRETATION_STATUS_META = {
  confirmed: {
    label: 'Confirmed in cited source',
    symbol: '✓',
    tone: 'success',
  },
  unconfirmed: {
    label: 'Unconfirmed — verify before relying',
    symbol: '?',
    tone: 'warning',
  },
  relay_only: {
    label: 'Callback / relay referral only',
    symbol: '⇄',
    tone: 'neutral',
  },
  not_published: {
    label: 'Not published by source',
    symbol: '—',
    tone: 'neutral',
  },
  unavailable: {
    label: 'Unavailable / suspended',
    symbol: '×',
    tone: 'danger',
  },
};

export const CHANNEL_LABELS = {
  voice: 'Voice call',
  sms: 'SMS / Text',
  mobile_app: 'Mobile app / SOS',
  web_portal: 'Web portal',
  email: 'Email',
  video_relay: 'Video / Sign relay',
  walk_in: 'Walk-in help desk',
};

export const LANGUAGE_CATALOG = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    script: 'Latin',
    aliases: ['english', 'eng', 'angrezi', 'angreji'],
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    script: 'Devanagari',
    aliases: ['hindi', 'hin', 'hindustani', 'हिंदी', 'हिन्दी', 'rajbhasha'],
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    script: 'Bengali',
    aliases: ['bengali', 'bangla', 'ben', 'bangali', 'বাংলা', 'bangla bhasha'],
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    script: 'Tamil',
    aliases: ['tamil', 'tamizh', 'tam', 'தமிழ்', 'thamizh'],
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    script: 'Telugu',
    aliases: ['telugu', 'tel', 'telgu', 'తెలుగు'],
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    script: 'Devanagari',
    aliases: ['marathi', 'mar', 'मराठी'],
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    script: 'Malayalam',
    aliases: ['malayalam', 'mal', 'malyalam', 'മലയാളം'],
  },
  {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    script: 'Odia',
    aliases: ['odia', 'oriya', 'ori', 'oria', 'ଓଡ଼ିଆ', 'ଓଡିଆ'],
  },
  {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    script: 'Bengali-Assamese',
    aliases: ['assamese', 'asomiya', 'asm', 'axomiya', 'অসমীয়া', 'অসমীয়া'],
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    script: 'Kannada',
    aliases: ['kannada', 'kan', 'kanada', 'ಕನ್ನಡ'],
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    script: 'Gujarati',
    aliases: ['gujarati', 'guj', 'gujrati', 'ગુજરાતી'],
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    script: 'Gurmukhi',
    aliases: ['punjabi', 'panjabi', 'pan', 'ਪੰਜਾਬੀ'],
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    script: 'Perso-Arabic',
    aliases: ['urdu', 'urd', 'اردو'],
  },
  {
    code: 'ins',
    name: 'Indian Sign Language (ISL)',
    nativeName: 'भारतीय सांकेतिक भाषा (ISL)',
    script: 'Visual-Gestural',
    aliases: [
      'isl',
      'indian sign language',
      'sign language',
      'deaf',
      'hard of hearing',
      'sanketik bhasha',
      'sanketik',
      'सांकेतिक भाषा',
      'भारतीय सांकेतिक भाषा',
      'caption',
      'relay',
    ],
  },
  {
    code: 'und',
    name: 'Language coverage not published',
    nativeName: 'Unspecified',
    script: 'N/A',
    aliases: ['unknown', 'unspecified', 'not published', 'unconfirmed'],
  },
];

export const OFFICIAL_SOURCES = [
  {
    id: 'erss-112',
    title: 'ERSS 112 — Emergency Response Support System (MHA)',
    url: 'https://112.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'mha-erss',
    category: 'Unified Emergency Dispatch',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    owner: 'Ministry of Home Affairs (MHA) & State/UT PSAPs',
    summary:
      'Official portal for India’s unified emergency number 112 supporting voice, SMS, email, web request, and 112 India mobile app SOS.',
  },
  {
    id: 'ndma-main',
    title: 'National Disaster Management Authority (NDMA)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'sdma-ddma',
    category: 'Disaster Control Room Standards',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'NDMA, Government of India',
    summary:
      'Statutory guidelines on disaster preparedness, inclusive relief communication, and emergency operation centres.',
  },
  {
    id: 'sachet-ndma',
    title: 'SACHET — Common Alerting Protocol (CAP) Portal',
    url: 'https://sachet.ndma.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'sdma-ddma',
    category: 'Official Text Alerts',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 30,
    owner: 'NDMA / State Disaster Management Authorities',
    summary:
      'Official geo-targeted text alert portal issuing multi-state disaster warnings published by NDMA, IMD, and SDMAs.',
  },
  {
    id: 'ndmindia-mha',
    title: 'MHA Disaster Management Division (NDM India)',
    url: 'https://ndmindia.mha.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'sdma-ddma',
    category: 'National Control Room Framework',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'Ministry of Home Affairs',
    summary:
      'Central disaster management advisories and coordination framework for State/District Emergency Operation Centres.',
  },
  {
    id: 'islrtc-main',
    title: 'Indian Sign Language Research & Training Centre (ISLRTC)',
    url: 'https://islrtc.nic.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'depwd',
    category: 'Sign Language Reference & Training',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'DEPwD, Ministry of Social Justice & Empowerment',
    summary:
      'Autonomous national body promoting Indian Sign Language (ISL). Note: reference/training body, not an emergency dispatch room.',
  },
  {
    id: 'depwd-main',
    title: 'Department of Empowerment of Persons with Disabilities (DEPwD)',
    url: 'https://www.depwd.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'depwd',
    category: 'Accessible Communication Standards',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'Ministry of Social Justice & Empowerment',
    summary:
      'Official portal for RPwD Act accessibility frameworks, Divyangjan support resources, and barrier-free communication guidance.',
  },
  {
    id: 'telemanas-main',
    title: 'Tele MANAS — National Tele-Mental Health Programme (MoHFW)',
    url: 'https://telemanas.mohfw.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'health',
    category: 'Public Mental Health Helpline',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    owner: 'Ministry of Health & Family Welfare (MoHFW)',
    summary:
      'Official portal for toll-free mental health support helpline 14416 operated across States/UTs through state Tele MANAS cells.',
  },
  {
    id: 'mwcd-main',
    title: 'Ministry of Women and Child Development (MWCD)',
    url: 'https://wcd.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'wcd',
    category: 'Women & Child Helpline Frameworks',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'Ministry of Women and Child Development',
    summary:
      'Official framework portal covering Women Helpline (181) and Child Helpline (1098) integration guidelines.',
  },
  {
    id: 'osdma-contacts',
    title: 'Odisha SDMA (OSDMA) — Emergency Contacts',
    url: 'https://www.osdma.org/emergency-contacts/',
    jurisdiction: 'State — Odisha',
    stateId: 'odisha',
    departmentId: 'sdma-ddma',
    category: 'State Control Room Directory',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    owner: 'Odisha State Disaster Management Authority',
    summary:
      'State-published emergency contact portal for SEOC and District Emergency Operation Centres in Odisha.',
  },
  {
    id: 'ksdma-main',
    title: 'Kerala State Disaster Management Authority (KSDMA)',
    url: 'https://sdma.kerala.gov.in/',
    jurisdiction: 'State — Kerala',
    stateId: 'kerala',
    departmentId: 'sdma-ddma',
    category: 'State Control Room Directory',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    owner: 'Kerala SDMA',
    summary:
      'Official Kerala SDMA portal publishing advisories and State/District EOC control room information.',
  },
  {
    id: 'asdma-main',
    title: 'Assam State Disaster Management Authority (ASDMA)',
    url: 'https://asdma.assam.gov.in/',
    jurisdiction: 'State — Assam',
    stateId: 'assam',
    departmentId: 'sdma-ddma',
    category: 'State Control Room Directory',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 90,
    owner: 'Assam SDMA',
    summary:
      'Official Assam SDMA portal covering flood/disaster response control rooms and public advisories.',
  },
  {
    id: 'cpgrams-main',
    title: 'CPGRAMS Public Grievance Portal',
    url: 'https://pgportal.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'grievance',
    category: 'Official Correction & Grievance Escalation',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'DARPG, Government of India',
    summary:
      'Official portal to submit accessibility complaints or outdated help-desk information grievances to responsible ministries.',
  },
  {
    id: 'india-states-ut',
    title: 'National Portal of India — States & Union Territories',
    url: 'https://www.india.gov.in/official-website-states-and-union-territories',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'grievance',
    category: 'Jurisdiction Lookup',
    lastVerifiedAt: '2026-12-30',
    dataKind: 'official_reference',
    freshnessSlaDays: 180,
    owner: 'National Informatics Centre (NIC)',
    summary:
      'Authoritative directory linking to official State and UT portals to verify local control room phone numbers.',
  },
  {
    id: 'archived-language-bulletin',
    title: 'Archived Emergency Communication Bulletin (stale reference sample)',
    url: 'https://ndma.gov.in/',
    jurisdiction: 'National (India)',
    stateId: 'all',
    departmentId: 'sdma-ddma',
    category: 'Archived Reference',
    lastVerifiedAt: '2026-03-10',
    dataKind: 'illustrative_demo',
    freshnessSlaDays: 180,
    summary:
      'Deliberately dated sample source (>180 days old) used to verify stale-source propagation warnings.',
  },
];

export const JURISDICTIONS = [
  { id: 'all', label: 'All jurisdictions' },
  { id: 'national', label: 'National (India)' },
  { id: 'odisha', label: 'State — Odisha' },
  { id: 'kerala', label: 'State — Kerala' },
  { id: 'assam', label: 'State — Assam' },
];

export const DESKS = [
  {
    id: 'erss-112-national',
    name: 'ERSS 112 — Unified Emergency Response Support System',
    agency: 'Ministry of Home Affairs & State/UT PSAPs',
    jurisdiction: 'National (India)',
    stateId: 'national',
    departmentId: 'mha-erss',
    status: 'unconfirmed',
    interpretationStatus: 'unconfirmed',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-30',
    noticeVersion: 'ERSS-REF-2026-12',
    operatingConditions:
      'Pan-India unified emergency number (112). Voice/SOS routing operates via state Public Safety Answering Points (PSAPs); per-language interpreter staffing varies by state and is NOT confirmed in this directory.',
    channels: [
      { type: 'voice', value: '112 (pan-India unified short code)', accessibilityNote: 'Long-press 5 or 9 on feature phones; press power button 3x on smartphones.' },
      { type: 'sms', value: 'SMS / text SOS via state ERSS integration', accessibilityNote: 'Check local state PSAP guidance for SMS syntax and availability.' },
      { type: 'mobile_app', value: '112 India Mobile App (SOS request)', accessibilityNote: 'Provides text/location SOS alternative when voice speech is difficult.' },
      { type: 'web_portal', value: 'https://112.gov.in/', accessibilityNote: 'Web request channel documented on ERSS portal.' },
      { type: 'email', value: 'Email SOS (where enabled by state PSAP)', accessibilityNote: 'Non-voice alternative; verify state address on 112.gov.in.' },
    ],
    languages: [
      { code: 'en', confirmation: 'unconfirmed', note: 'State PSAP staffing varies; no live guarantee recorded here.' },
      { code: 'hi', confirmation: 'unconfirmed', note: 'Commonly used in many PSAPs; live 24×7 availability not independently verified per district.' },
      { code: 'ins', confirmation: 'not_published', note: 'No unified national ISL video-relay SLA confirmed in the cited portal summary.' },
    ],
    sourceIds: ['erss-112', 'ndmindia-mha'],
    limitations:
      'National portal confirms unified short code 112 and multi-channel SOS modes. It does not publish a district-by-district live interpreter roster.',
  },
  {
    id: 'telemanas-14416',
    name: 'Tele MANAS — National Tele-Mental Health Helpline',
    agency: 'Ministry of Health & Family Welfare (MoHFW)',
    jurisdiction: 'National (India)',
    stateId: 'national',
    departmentId: 'health',
    status: 'unconfirmed',
    interpretationStatus: 'unconfirmed',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-30',
    noticeVersion: 'TM-REF-2026-12',
    operatingConditions:
      'Toll-free helpline 14416 routed to State/UT Tele MANAS cells. Not a substitute for immediate life-safety dispatch (use 112 for acute danger). Exact active language shifts per state cell must be confirmed on telemanas.mohfw.gov.in.',
    channels: [
      { type: 'voice', value: '14416 (toll-free national short code)', accessibilityNote: 'Routed to state cell; press option or state prompt where available.' },
      { type: 'web_portal', value: 'https://telemanas.mohfw.gov.in/', accessibilityNote: 'Information portal only; does not replace emergency text dispatch.' },
    ],
    languages: [
      { code: 'en', confirmation: 'unconfirmed', note: 'State-cell availability varies; verify on official portal.' },
      { code: 'hi', confirmation: 'unconfirmed', note: 'State-cell availability varies; verify on official portal.' },
      { code: 'ta', confirmation: 'unconfirmed', note: 'Verify current state Tele MANAS cell hours before relying.' },
      { code: 'bn', confirmation: 'unconfirmed', note: 'Verify current state Tele MANAS cell hours before relying.' },
      { code: 'ml', confirmation: 'unconfirmed', note: 'Verify current state Tele MANAS cell hours before relying.' },
      { code: 'or', confirmation: 'unconfirmed', note: 'Verify current state Tele MANAS cell hours before relying.' },
      { code: 'ins', confirmation: 'not_published', note: 'No confirmed 24×7 ISL video interpretation published in cited reference.' },
    ],
    sourceIds: ['telemanas-main'],
    limitations:
      'No text/SMS emergency dispatch channel is confirmed here. If you cannot use voice calling, consult the state portal or use ERSS 112 app/SOS.',
  },
  {
    id: 'mwcd-women-181',
    name: 'Women Helpline Scheme (181) — Policy Framework Entry',
    agency: 'Ministry of Women and Child Development (MWCD)',
    jurisdiction: 'National (India)',
    stateId: 'national',
    departmentId: 'wcd',
    status: 'unconfirmed',
    interpretationStatus: 'unconfirmed',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-30',
    noticeVersion: 'WCD-181-2026-12',
    operatingConditions:
      'Toll-free 24-hour voice framework integrated with State/UT One Stop Centres (OSCs) and ERSS 112. Local interpretation hours and non-voice/chat alternatives differ by state.',
    channels: [
      { type: 'voice', value: '181 (toll-free Women Helpline)', accessibilityNote: 'If voice speech is unsafe, use 112 India App silent SOS where active.' },
      { type: 'web_portal', value: 'https://wcd.gov.in/', accessibilityNote: 'Scheme documentation portal (no live chat verified here).' },
    ],
    languages: [
      { code: 'en', confirmation: 'unconfirmed', note: 'Depends on State/UT call-centre staffing.' },
      { code: 'hi', confirmation: 'unconfirmed', note: 'Depends on State/UT call-centre staffing.' },
      { code: 'mr', confirmation: 'unconfirmed', note: 'Regional languages depend on State/UT deployment.' },
      { code: 'ins', confirmation: 'not_published', note: 'No national ISL relay commitment confirmed.' },
    ],
    sourceIds: ['mwcd-main', 'erss-112'],
    limitations:
      'No dedicated SMS/text-only line for 181 is confirmed centrally; ERSS 112 app/web is listed as the documented non-voice fallback.',
  },
  {
    id: 'mwcd-child-1098',
    name: 'Child Helpline (1098) — Policy Framework Entry',
    agency: 'Ministry of Women and Child Development (MWCD)',
    jurisdiction: 'National (India)',
    stateId: 'national',
    departmentId: 'wcd',
    status: 'unconfirmed',
    interpretationStatus: 'unconfirmed',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-30',
    noticeVersion: 'WCD-1098-2026-12',
    operatingConditions:
      'Toll-free 24-hour emergency outreach helpline framework for children. State-level language interpretation rosters and text alternatives are not centrally verified here.',
    channels: [
      { type: 'voice', value: '1098 (toll-free Child Helpline)', accessibilityNote: 'Integrated with ERSS 112 in participating States/UTs.' },
      { type: 'web_portal', value: 'https://wcd.gov.in/', accessibilityNote: 'Official ministry information portal.' },
    ],
    languages: [
      { code: 'en', confirmation: 'unconfirmed', note: 'Confirm local state integration status.' },
      { code: 'hi', confirmation: 'unconfirmed', note: 'Confirm local state integration status.' },
      { code: 'und', confirmation: 'not_published', note: 'District-level tribal/regional language coverage not published centrally.' },
    ],
    sourceIds: ['mwcd-main', 'erss-112'],
    limitations:
      'Text alternative for 1098 is not confirmed in this reference; use ERSS 112 SOS/text channels in immediate danger.',
  },
  {
    id: 'islrtc-reference-resource',
    name: 'ISLRTC — Indian Sign Language Reference (Non-Dispatch)',
    agency: 'Indian Sign Language Research & Training Centre',
    jurisdiction: 'National (India)',
    stateId: 'national',
    departmentId: 'depwd',
    status: 'verified',
    interpretationStatus: 'relay_only',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-30',
    noticeVersion: 'ISLRTC-REF-2026-12',
    operatingConditions:
      'IMPORTANT: NOT an emergency control room. Listed as the authoritative statutory reference for Indian Sign Language (ISL) standards, dictionaries, and training under DEPwD.',
    channels: [
      { type: 'web_portal', value: 'https://islrtc.nic.in/', accessibilityNote: 'Text-accessible government portal with ISL resources.' },
      { type: 'video_relay', value: 'ISL educational resources (not 24×7 dispatch)', accessibilityNote: 'Do not use for urgent life-safety dispatch; use 112 SOS instead.' },
    ],
    languages: [
      { code: 'ins', confirmation: 'confirmed', note: 'Statutory ISL standards and training mandate confirmed at islrtc.nic.in.' },
      { code: 'en', confirmation: 'confirmed', note: 'Portal documentation available in English.' },
      { code: 'hi', confirmation: 'confirmed', note: 'Portal documentation includes Hindi.' },
    ],
    sourceIds: ['islrtc-main', 'depwd-main'],
    limitations:
      'Reference institution only — zero emergency dispatch or live interpreter booking SLA claimed.',
  },
  {
    id: 'odisha-seoc-1070-ref',
    name: 'Odisha SEOC / DEOC Disaster Control Room Framework (1070 / 1077)',
    agency: 'Odisha State Disaster Management Authority (OSDMA)',
    jurisdiction: 'State — Odisha',
    stateId: 'odisha',
    departmentId: 'sdma-ddma',
    status: 'unconfirmed',
    interpretationStatus: 'unconfirmed',
    dataKind: 'official_reference',
    lastVerifiedAt: '2026-12-30',
    noticeVersion: 'OSDMA-REF-2026-12',
    operatingConditions:
      'Standard state/district emergency operation centre codes (1070 SEOC / 1077 DEOC). Check osdma.org/emergency-contacts/ for current district listings and published operating hours.',
    channels: [
      { type: 'voice', value: '1070 (SEOC) / 1077 (DEOC standard short code)', accessibilityNote: 'Verify district-specific desk numbers on OSDMA official page.' },
      { type: 'web_portal', value: 'https://www.osdma.org/emergency-contacts/', accessibilityNote: 'Official contact directory and text updates.' },
    ],
    languages: [
      { code: 'or', confirmation: 'unconfirmed', note: 'Expected primary state language; 24×7 shift coverage not individually confirmed here.' },
      { code: 'en', confirmation: 'unconfirmed', note: 'Confirm interpreter availability with SEOC/DEOC.' },
      { code: 'hi', confirmation: 'unconfirmed', note: 'Confirm interpreter availability with SEOC/DEOC.' },
    ],
    sourceIds: ['osdma-contacts', 'sachet-ndma'],
    limitations:
      'No dedicated SMS/chat interpretation SLA published on the linked summary; SACHET provides geo-targeted text alerts.',
  },
  {
    id: 'kerala-seoc-conflicting-demo',
    name: 'Sample District Control Room — Conflicting Notice Test Record',
    agency: 'Illustrative SDMA/DDMA Record (Not Live)',
    jurisdiction: 'State — Kerala',
    stateId: 'kerala',
    departmentId: 'sdma-ddma',
    status: 'conflicting',
    interpretationStatus: 'unconfirmed',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-22',
    noticeVersion: 'DEMO-KL-CONFLICT-v2',
    operatingConditions:
      'Illustrative test entry showing conflicting published contact/channel details across two circulars. Confirm on sdma.kerala.gov.in before use.',
    channels: [
      { type: 'voice', value: '1077 (standard DEOC code — illustrative conflict entry)', accessibilityNote: 'Circular A and Circular B disagree on extension and hours.' },
      { type: 'sms', value: 'SMS fallback listed in Circular A only (unconfirmed in Circular B)', accessibilityNote: 'Marked conflicting until reconciled by district office.' },
    ],
    contactVariants: [
      {
        sourceLabel: 'Illustrative Circular A (2026-12-10)',
        contact: 'DEOC short code 1077 — lists 24×7 SMS fallback (unverified)',
        hours: '24×7 reported',
        sourceUrl: 'https://sdma.kerala.gov.in/',
      },
      {
        sourceLabel: 'Illustrative Circular B (2026-12-22)',
        contact: 'DEOC short code 1077 — voice only, states SMS desk temporarily suspended',
        hours: '08:00–20:00 for regional language desk',
        sourceUrl: 'https://sachet.ndma.gov.in/',
      },
    ],
    conflictSummary:
      'Two notices disagree on whether SMS text fallback and overnight regional-language interpretation are active.',
    languages: [
      { code: 'ml', confirmation: 'unconfirmed', note: 'Conflicting overnight hours across two sample circulars.' },
      { code: 'en', confirmation: 'unconfirmed', note: 'Hours require confirmation from District EOC.' },
      { code: 'ta', confirmation: 'unavailable', note: 'Circular B reports temporary pause in border-district Tamil desk.' },
    ],
    sourceIds: ['ksdma-main', 'sachet-ndma'],
    limitations:
      'Illustrative sample record — contains no real personal numbers or unverified street addresses. Do not treat as live status.',
  },
  {
    id: 'assam-stale-demo',
    name: 'Sample Multilingual Relief Desk — Stale Verification Test Record',
    agency: 'Illustrative SDMA/DDMA Record (Not Live)',
    jurisdiction: 'State — Assam',
    stateId: 'assam',
    departmentId: 'sdma-ddma',
    status: 'stale',
    interpretationStatus: 'unconfirmed',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-08-15',
    noticeVersion: 'DEMO-AS-STALE-v1',
    operatingConditions:
      'Illustrative record intentionally dated >30 days ago and linked to an archived stale reference source to test stale-data alerts.',
    channels: [
      { type: 'voice', value: '1070 / 1077 framework (illustrative stale record)', accessibilityNote: 'Re-verify current desk hours at asdma.assam.gov.in.' },
      { type: 'walk_in', value: 'District facilitation counter (hours stale)', accessibilityNote: 'No live accessibility check since 2026-08-15.' },
    ],
    languages: [
      { code: 'as', confirmation: 'unconfirmed', note: 'Verification older than 30 days.' },
      { code: 'bn', confirmation: 'unconfirmed', note: 'Verification older than 30 days.' },
      { code: 'hi', confirmation: 'unconfirmed', note: 'Verification older than 30 days.' },
    ],
    sourceIds: ['asdma-main', 'archived-language-bulletin'],
    limitations:
      'Both record date and linked bulletin exceed freshness SLA. Confirm directly via Assam SDMA.',
  },
  {
    id: 'sample-incomplete-desk',
    name: 'Sample Municipal Help Desk — Incomplete Coverage Disclosure',
    agency: 'Illustrative Local Body Record (Not Live)',
    jurisdiction: 'State — Odisha',
    stateId: 'odisha',
    departmentId: 'sdma-ddma',
    status: 'incomplete',
    interpretationStatus: 'not_published',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-20',
    noticeVersion: 'DEMO-INC-v1',
    operatingConditions:
      'Operating hours and text alternatives are not published in the illustrative source notice.',
    channels: [
      { type: 'voice', value: 'Local municipal helpline (no text alternative listed)', accessibilityNote: 'Voice-only disclosure; text/SMS channel missing.' },
    ],
    languages: [
      { code: 'und', confirmation: 'not_published', note: 'Supported languages and interpreter relay hours not disclosed.' },
    ],
    sourceIds: ['osdma-contacts'],
    limitations:
      'Missing language list, missing operating hours, and no published text alternative for voice callers.',
  },
  {
    id: 'sample-unavailable-source-desk',
    name: 'Sample Coastal Alert Relay Desk — Source Feed Unavailable',
    agency: 'Illustrative State Feed Entry (Not Live)',
    jurisdiction: 'State — Kerala',
    stateId: 'kerala',
    departmentId: 'sdma-ddma',
    status: 'unavailable',
    interpretationStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    lastVerifiedAt: '2026-12-01',
    noticeVersion: 'DEMO-UNAVAIL-v1',
    operatingConditions:
      'Upstream feed could not be fetched during last check. Do not assume offline status means the real control room is closed.',
    channels: [
      { type: 'web_portal', value: 'https://sdma.kerala.gov.in/', accessibilityNote: 'Fallback official portal link while feed is unavailable.' },
    ],
    languages: [
      { code: 'ml', confirmation: 'unavailable', note: 'Feed unreachable — live interpretation status unknown.' },
      { code: 'en', confirmation: 'unavailable', note: 'Feed unreachable — live interpretation status unknown.' },
    ],
    sourceIds: ['ksdma-main'],
    limitations:
      'Unavailable feed reflects a verification gap, not a confirmed outage of government emergency services.',
  },
];

export const CORRECTION_FIELDS = [
  { id: 'languages', label: 'Supported languages or script labels' },
  { id: 'interpretation', label: 'Interpretation confirmation / relay status' },
  { id: 'contact', label: 'Conflicting or outdated contact details' },
  { id: 'text_alternative', label: 'Missing text / SMS / SOS / video alternative' },
  { id: 'hours', label: 'Operating conditions or hours' },
  { id: 'source_url', label: 'Broken or superseded official source URL' },
];

export const CITIZEN_STEPS = [
  {
    step: 1,
    title: 'In immediate danger, use 112 first',
    detail:
      'Dial 112, press power button 3 times on smartphones, or use the 112 India app SOS. Do not wait to check directory status during an active emergency.',
  },
  {
    step: 2,
    title: 'Search by your language or script',
    detail:
      'Type English, native script (हिन्दी, বাংলা, தமிழ், ଓଡ଼ିଆ, മലയാളം), or phonetic spelling (oriya, bangla, tamizh, ISL) to surface matching desks and text alternatives.',
  },
  {
    step: 3,
    title: 'Check confirmation badges before relying',
    detail:
      'Treat “Unconfirmed” and “Stale” badges honestly — verify active interpreter hours on the cited official portal before promising availability to someone in distress.',
  },
  {
    step: 4,
    title: 'Use a text alternative if voice calling is hard',
    detail:
      'Prefer SMS, 112 India app SOS, web requests, or email when speech, hearing, safety, or low signal prevents a voice call.',
  },
  {
    step: 5,
    title: 'Flag outdated or conflicting details safely',
    detail:
      'Prepare a privacy-redacted correction draft locally and hand it to your State/District EOC portal or CPGRAMS without attaching caller names or personal IDs.',
  },
];

export const PLAIN_LANGUAGE_GLOSSARY = [
  {
    term: 'PSAP (Public Safety Answering Point)',
    definition: 'The state or district emergency control room that receives calls and SOS messages sent to 112.',
  },
  {
    term: 'Text alternative',
    definition: 'A non-voice way to reach help — such as SMS, mobile app SOS, web form, email, or sign-language video relay.',
  },
  {
    term: 'Interpretation unconfirmed',
    definition: 'The official desk exists, but no cited public source confirms active live interpreters for that language and shift.',
  },
  {
    term: 'Conflicting contact details',
    definition: 'Two published notices disagree on a number, text alternative, or operating window. Both versions are kept visible until officially resolved.',
  },
  {
    term: 'Stale record',
    definition: 'A listing whose last-verified date (or linked source date) is older than the review window and needs re-checking.',
  },
  {
    term: 'Transliteration search',
    definition: 'Searching a language name across scripts and common English spellings — for example, “odia”, “oriya”, “ōḍiā”, or “ଓଡ଼ିଆ”.',
  },
];
