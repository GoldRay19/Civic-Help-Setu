/**
 * @file i18n.js
 * @description Multilingual UI copy (English verified baseline, Hindi and
 * Marathi full key parity with English fallback) and plain-language glossary
 * for railway disruption support (#8037).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: 'en', label: 'English', nativeLabel: 'English' }),
  Object.freeze({ code: 'hi', label: 'Hindi (starter)', nativeLabel: 'हिन्दी (प्रारंभिक)' }),
  Object.freeze({ code: 'mr', label: 'Marathi (starter)', nativeLabel: 'मराठी (प्रारंभिक)' }),
]);

const EN_MESSAGES = Object.freeze({
  eyebrow: 'Civic Help Setu · Rail Disruption Guide (#8037)',
  title: 'Railway Disruption & Stranded Passenger Support Navigator',
  subtitle:
    'Plain-language guidance for major rail disruptions and emergencies: official railway alerts, station assistance, helpline 139, accessibility help, authorised refund/TDR and complaint channels, and offline reference cards.',
  noLiveFeedTitle: 'No real-time train status feed connected',
  noLiveFeedBody:
    'This tool does NOT display live train running status, confirmed cancellations, platform changes, seat availability, or refund approval timelines. Always verify live updates on NTES (enquiry.indianrail.gov.in), IRCTC, Helpline 139, or the station announcement desk.',
  privacyBanner:
    'Privacy & data minimisation: Never enter PNR numbers, Aadhaar/PAN, phone numbers, OTPs, emails, UPI IDs, or bank credentials. Local notes automatically redact sensitive values before saving or exporting.',
  offlineBanner:
    'Offline mode detected: Bundled guidance, saved offline reference cards, and redacted local notes remain available. External official links cannot be verified until you reconnect.',
  lowBandwidthOn: 'Low-bandwidth mode: On',
  lowBandwidthOff: 'Low-bandwidth mode: Off',
  languageLabel: 'Language',
  stateLabel: 'View state',
  stateOptions: Object.freeze({
    ready: 'Normal guidance view',
    loading: 'Loading state',
    empty: 'Empty state',
    stale: 'Stale-data state',
    error: 'Error state',
    unavailable_source: 'Unavailable-source state',
  }),
  staleBannerTitle: 'Stale guidance warning',
  staleBannerBody:
    'One or more operational references exceed the 7-day freshness threshold relative to the selected review date. Confirm current status directly with official railway channels before travelling.',
  unavailableSourceBannerTitle: 'Official source currently unavailable',
  unavailableSourceBannerBody:
    'At least one official source endpoint could not be retrieved in this snapshot. Do not treat cached notes as live updates; use Helpline 139 or in-person station help desks.',
  tabs: Object.freeze({
    finder: 'Station & Disruption Finder',
    channels: 'Official Channels & Helplines',
    offline: 'Offline Reference Cards',
    sources: 'Sources & Freshness',
    glossary: 'Plain-Language Glossary',
  }),
  stats: Object.freeze({
    advisories: 'Unique notices',
    cancelled: 'Cancelled services',
    duplicates: 'Duplicate notices grouped',
    unavailableContacts: 'Unavailable station contacts',
    staleOrUnavailable: 'Stale / unavailable sources',
  }),
  filters: Object.freeze({
    searchLabel: 'Search station, train corridor, district, or keyword',
    searchPlaceholder: 'e.g. Nagpur, CSMT, Howrah, cancelled, wheelchair...',
    stateLabel: 'State / UT',
    districtLabel: 'District',
    stationLabel: 'Station',
    serviceStatusLabel: 'Service status',
    categoryLabel: 'Disruption category',
    freshnessLabel: 'Freshness status',
    allOption: 'All',
    accessibilityOnly: 'Accessibility / Divyangjan support notes only',
    groupDuplicates: 'Group duplicate notices (recommended)',
    resetButton: 'Clear all filters',
  }),
  labels: Object.freeze({
    sourceUrl: 'Official source',
    jurisdiction: 'Jurisdiction',
    lastVerified: 'Last verified',
    owner: 'Source owner',
    illustrativeBadge: 'Illustrative reference — NOT a live alert',
    cancelledBadge: 'Cancelled service guidance',
    duplicateBadge: 'Duplicate notice detected',
    unavailableContactTitle: 'Station desk contact unavailable in catalog',
    unavailableContactBody:
      'We do not invent unverified local phone numbers. Use the verified fallback channels below.',
    refundTitle: 'Authorised refund / TDR guidance',
    accessibilityTitle: 'Accessibility & Divyangjan support',
    saveCard: 'Save card offline',
    savedCard: 'Saved offline',
    removeCard: 'Remove saved',
    printCards: 'Print reference cards',
    downloadCards: 'Download offline cards (.txt)',
    copyCard: 'Copy text',
    copied: 'Copied',
    copyFailed: 'Copy unavailable — select text or download.',
    retry: 'Retry loading',
    localNoteTitle: 'Personal stranded-journey checklist note (local only)',
    localNoteHint:
      'Stored only in this browser. Do not include PNR, phone, OTP, Aadhaar/PAN, email, or ticket IDs. Sensitive text is masked automatically.',
    saveNote: 'Save redacted note',
    clearNote: 'Clear note',
    uncertaintyPrefix: 'Uncertainty & limits:',
  }),
  emptyState: Object.freeze({
    title: 'No matching disruption notices found',
    message:
      'No bundled notices match the active station, district, or status filters. Clear filters to view all official guidance and fallback channels.',
  }),
  loadingState: Object.freeze({
    title: 'Loading railway disruption guidance',
    message: 'Preparing official source metadata, station filters, and offline reference cards...',
  }),
  errorState: Object.freeze({
    title: 'Unable to load railway disruption feed',
    message:
      'The disruption snapshot could not be loaded right now. Bundled Helpline 139 guidance and offline reference cards remain usable below.',
  }),
  unavailableSourceState: Object.freeze({
    title: 'Official source temporarily unavailable',
    message:
      'External railway advisory sources could not be verified in this session. Never assume a train is running or cancelled without checking NTES, Helpline 139, or the Station Master desk.',
  }),
});

const HI_MESSAGES = Object.freeze({
  eyebrow: 'सिविक हेल्प सेतु · रेल व्यवधान मार्गदर्शक (#8037)',
  title: 'रेलवे व्यवधान एवं फंसे यात्रियों हेतु सहायता मार्गदर्शक',
  subtitle:
    'बड़े रेल व्यवधान और आपात स्थिति के लिए सरल जानकारी: आधिकारिक रेलवे सूचना, स्टेशन सहायता, हेल्पलाइन 139, दिव्यांगजन सहायता, अधिकृत रिफंड/TDR व शिकायत माध्यम, और ऑफ़लाइन संदर्भ कार्ड।',
  noLiveFeedTitle: 'कोई लाइव ट्रेन स्थिति फ़ीड जुड़ा नहीं है',
  noLiveFeedBody:
    'यह उपकरण लाइव ट्रेन स्थिति, पुष्ट रद्दीकरण, प्लेटफ़ॉर्म बदलाव या रिफंड समयसीमा नहीं दिखाता। कृपया हमेशा NTES (enquiry.indianrail.gov.in), IRCTC, हेल्पलाइन 139 या स्टेशन सहायता डेस्क से पुष्टि करें।',
  privacyBanner:
    'गोपनीयता: PNR, आधार/पैन, फ़ोन नंबर, OTP, ईमेल, UPI या बैंक जानकारी न लिखें। स्थानीय नोट सहेजने से पहले संवेदनशील जानकारी अपने-आप छुपाई जाती है।',
  offlineBanner:
    'ऑफ़लाइन स्थिति: सहेजे गए संदर्भ कार्ड और स्थानीय नोट उपलब्ध हैं। इंटरनेट वापस आने तक बाहरी लिंक जांचे नहीं जा सकते।',
  lowBandwidthOn: 'कम-बैंडविड्थ मोड: चालू',
  lowBandwidthOff: 'कम-बैंडविड्थ मोड: बंद',
  languageLabel: 'भाषा',
  stateLabel: 'डेटा स्थिति',
  tabs: Object.freeze({
    finder: 'स्टेशन व व्यवधान खोज',
    channels: 'आधिकारिक माध्यम व हेल्पलाइन',
    offline: 'ऑफ़लाइन संदर्भ कार्ड',
    sources: 'स्रोत व ताज़गी',
    glossary: 'सरल शब्दावली',
  }),
  filters: Object.freeze({
    ...EN_MESSAGES.filters,
    searchLabel: 'स्टेशन, मार्ग, जिला या शब्द खोजें',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    districtLabel: 'जिला',
    stationLabel: 'स्टेशन',
    serviceStatusLabel: 'सेवा स्थिति',
    categoryLabel: 'व्यवधान प्रकार',
    freshnessLabel: 'ताज़गी स्थिति',
    allOption: 'सभी',
    accessibilityOnly: 'केवल दिव्यांगजन / सुगम्यता सहायता',
    groupDuplicates: 'डुप्लीकेट सूचनाएँ एक साथ दिखाएँ',
    resetButton: 'सभी फ़िल्टर हटाएँ',
  }),
});

const MR_MESSAGES = Object.freeze({
  eyebrow: 'सिव्हिक हेल्प सेतू · रेल्वे व्यत्यय मार्गदर्शक (#8037)',
  title: 'रेल्वे व्यत्यय व अडकलेल्या प्रवाशांसाठी सहाय्य मार्गदर्शक',
  subtitle:
    'मोठ्या रेल्वे व्यत्यय व आपत्कालीन परिस्थितीसाठी सोप्या भाषेतील माहिती: अधिकृत रेल्वे सूचना, स्थानक सहाय्य, हेल्पलाइन 139, दिव्यांगजन सहाय्य, अधिकृत परतावा/TDR व तक्रार मार्ग, आणि ऑफलाइन संदर्भ कार्ड्स.',
  noLiveFeedTitle: 'थेट (लाइव्ह) रेल्वे स्थिती फीड जोडलेला नाही',
  noLiveFeedBody:
    'हे साधन थेट गाडीची स्थिती, निश्चित रद्दीकरण, फलाट बदल किंवा परतावा मुदत दाखवत नाही. नेहमी NTES (enquiry.indianrail.gov.in), IRCTC, हेल्पलाइन 139 किंवा स्थानक सहाय्य डेस्कवरून खात्री करा.',
  privacyBanner:
    'गोपनीयता: PNR, आधार/पॅन, फोन नंबर, OTP, ईमेल, UPI किंवा बँक तपशील टाकू नका. स्थानिक नोंदी जतन करताना संवेदनशील माहिती आपोआप लपवली जाते.',
  offlineBanner:
    'ऑफलाइन स्थिती: जतन केलेली संदर्भ कार्ड्स आणि स्थानिक नोंदी उपलब्ध आहेत. पुन्हा कनेक्ट होईपर्यंत बाहेरील दुवे तपासता येणार नाहीत.',
  lowBandwidthOn: 'कमी-बँडविड्थ मोड: चालू',
  lowBandwidthOff: 'कमी-बँडविड्थ मोड: बंद',
  languageLabel: 'भाषा',
  stateLabel: 'डेटा स्थिती',
  tabs: Object.freeze({
    finder: 'स्थानक व व्यत्यय शोध',
    channels: 'अधिकृत मार्ग व हेल्पलाइन',
    offline: 'ऑफलाइन संदर्भ कार्ड्स',
    sources: 'स्रोत व अद्ययावतता',
    glossary: 'सोपी शब्दसूची',
  }),
  filters: Object.freeze({
    ...EN_MESSAGES.filters,
    searchLabel: 'स्थानक, मार्ग, जिल्हा किंवा शब्द शोधा',
    stateLabel: 'राज्य / केंद्रशासित प्रदेश',
    districtLabel: 'जिल्हा',
    stationLabel: 'स्थानक',
    serviceStatusLabel: 'सेवा स्थिती',
    categoryLabel: 'व्यत्यय प्रकार',
    freshnessLabel: 'अद्ययावतता स्थिती',
    allOption: 'सर्व',
    accessibilityOnly: 'फक्त दिव्यांगजन / सुलभता सहाय्य',
    groupDuplicates: 'दुबार सूचना एकत्र दाखवा',
    resetButton: 'सर्व फिल्टर काढा',
  }),
});

export const MESSAGES = Object.freeze({
  en: EN_MESSAGES,
  hi: HI_MESSAGES,
  mr: MR_MESSAGES,
});

export function getMessages(lang = 'en') {
  const selected = MESSAGES[lang] || EN_MESSAGES;
  return {
    ...EN_MESSAGES,
    ...selected,
    stateOptions: {
      ...EN_MESSAGES.stateOptions,
      ...(selected.stateOptions || {}),
    },
    tabs: {
      ...EN_MESSAGES.tabs,
      ...(selected.tabs || {}),
    },
    stats: {
      ...EN_MESSAGES.stats,
      ...(selected.stats || {}),
    },
    filters: {
      ...EN_MESSAGES.filters,
      ...(selected.filters || {}),
    },
    labels: {
      ...EN_MESSAGES.labels,
      ...(selected.labels || {}),
    },
  };
}
