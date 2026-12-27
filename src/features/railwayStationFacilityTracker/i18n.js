/**
 * @file i18n.js
 * @description Multilingual-ready UI message catalog and plain-language
 * glossary explaining official railway complaint terminology (#6105).
 * English is the verified baseline; Hindi and Marathi provide starter
 * key parity with automatic fallback to English.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi (starter)', nativeLabel: 'हिन्दी (प्रारंभिक)' },
  { code: 'mr', label: 'Marathi (starter)', nativeLabel: 'मराठी (प्रारंभिक)' },
]);

export const MESSAGES = Object.freeze({
  en: {
    kicker: 'Independent civic information · Issue #6105',
    title: 'Railway Station Passenger Facility Complaint & Divisional Escalation Tracker',
    subtitle:
      'Organize official railway complaint references for lifts, drinking water, signage, toilets, and passenger assistance with clear division-specific routing and source provenance.',
    disclaimerTitle: 'Independent civic-information tool — not a government authority',
    disclaimerBody:
      'Civic Help Setu does not operate railway services, submit official complaints, display live status, or guarantee outcomes. Always confirm rules, deadlines, and contacts on official railway portals.',
    privacyNote:
      'Privacy & data minimization: Do not enter passwords, OTPs, full Aadhaar/PAN/ID numbers, bank credentials, full PNR/ticket numbers, or medical/disability certificate numbers. Sensitive values are automatically redacted in logs, notes, and exports.',
    lowBandwidthOn: 'Low-bandwidth mode: On',
    lowBandwidthOff: 'Low-bandwidth mode: Off',
    roleLabel: 'Workspace view',
    roleCitizen: 'Citizen view',
    roleReviewer: 'Reviewer view (demo)',
    offlineBanner:
      'You appear to be offline. Saved local drafts and bundled reference records remain available, but external source links cannot be checked until you reconnect.',
    loadingTitle: 'Loading facility references…',
    errorTitle: 'Unable to display records',
    retryButton: 'Retry loading',
    emptyTitle: 'No matching facility records',
    emptyBody: 'Try clearing one or more filters to view published references and general guidance.',
    clearFilters: 'Clear filters',
    printSummary: 'Print summary',
    exportText: 'Download text summary',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    userNoteWarning: 'User-entered note — NOT an official railway case status',
    verifiedSourceBadge: 'Published official source',
    generalGuidanceBadge: 'General guidance (not a rule)',
    tabs: {
      directory: 'Facility Directory',
      journey: 'Guided Journey',
      chronology: 'Evidence Chronology',
      review: 'Review & Audit',
      glossary: 'Glossary & Boundaries',
    },
  },
  hi: {
    kicker: 'स्वतंत्र नागरिक जानकारी · मुद्दा #6105',
    title: 'रेलवे स्टेशन यात्री सुविधा शिकायत एवं मंडल एस्केलेशन ट्रैकर',
    subtitle:
      'लिफ्ट, पेयजल, संकेत पट्ट, शौचालय और यात्री सहायता से जुड़े आधिकारिक शिकायत संदर्भ और मंडल-स्तरीय मार्ग स्पष्ट स्रोत के साथ समझें।',
    disclaimerTitle: 'स्वतंत्र नागरिक जानकारी उपकरण — सरकारी प्राधिकरण नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु कोई सरकारी संस्था नहीं है और शिकायत दर्ज नहीं करता। नियम, समयसीमा और संपर्क केवल आधिकारिक रेलवे पोर्टल पर ही सत्यापित करें।',
    tabs: {
      directory: 'सुविधा निर्देशिका',
      journey: 'मार्गदर्शित यात्रा',
      chronology: 'साक्ष्य समयरेखा',
      review: 'समीक्षा और ऑडिट',
      glossary: 'शब्दावली और सीमाएँ',
    },
  },
  mr: {
    kicker: 'स्वतंत्र नागरी माहिती · मुद्दा #6105',
    title: 'रेल्वे स्थानक प्रवासी सुविधा तक्रार व विभागीय वाढीव मार्गदर्शक',
    subtitle:
      'लिफ्ट, पिण्याचे पाणी, दिशादर्शक फलक, स्वच्छतागृह आणि प्रवासी सहाय्य यासाठी अधिकृत तक्रार संदर्भ व विभागीय मार्ग स्पष्ट स्रोतांसह समजून घ्या.',
    disclaimerTitle: 'स्वतंत्र नागरी माहिती साधन — सरकारी प्राधिकरण नाही',
    disclaimerBody:
      'सिव्हिक हेल्प सेतू हे सरकारी प्राधिकरण नाही आणि थेट तक्रार दाखल करत नाही. नियम, मुदत आणि संपर्क नेहमी अधिकृत रेल्वे संकेतस्थळावर तपासा.',
    tabs: {
      directory: 'सुविधा निर्देशिका',
      journey: 'मार्गदर्शित प्रवास',
      chronology: 'पुरावा कालक्रम',
      review: 'पुनरावलोकन व ऑडिट',
      glossary: 'शब्दकोश व सीमा',
    },
  },
});

export function getMessages(lang = 'en') {
  const base = MESSAGES.en;
  const selected = MESSAGES[lang] || base;
  return {
    ...base,
    ...selected,
    tabs: {
      ...base.tabs,
      ...(selected.tabs || {}),
    },
  };
}

export const GLOSSARY_TERMS = Object.freeze([
  {
    key: 'railmadad',
    term: 'RailMadad',
    plainMeaning:
      'Indian Railways’ official unified grievance portal and helpline reference for passenger complaints across stations and trains.',
    officialUrl: 'https://railmadad.indianrailways.gov.in/',
  },
  {
    key: 'cpgrams',
    term: 'CPGRAMS',
    plainMeaning:
      'Centralised Public Grievance Redress and Monitoring System (PGPortal) — a national escalation portal for unresolved central government grievances.',
    officialUrl: 'https://pgportal.gov.in/',
  },
  {
    key: 'drm',
    term: 'DRM (Divisional Railway Manager)',
    plainMeaning:
      'The head of a railway division (a regional sub-unit inside a railway zone). Handles divisional escalation when a station-level complaint stays unresolved.',
    officialUrl: 'https://indianrailways.gov.in/',
  },
  {
    key: 'sr_dcm',
    term: 'Sr. DCM (Senior Divisional Commercial Manager)',
    plainMeaning:
      'The divisional officer generally overseeing passenger amenities, ticketing, commercial facilities, and public grievance coordination.',
    officialUrl: 'https://indianrailways.gov.in/',
  },
  {
    key: 'zone_division',
    term: 'Zone vs Division',
    plainMeaning:
      'Indian Railways groups stations into regional Zones (e.g., Central Railway, Western Railway), and splits each Zone into smaller Divisions that manage day-to-day stations.',
    officialUrl: 'https://indianrailways.gov.in/',
  },
  {
    key: 'rpf_grp',
    term: 'RPF vs GRP',
    plainMeaning:
      'RPF (Railway Protection Force) is a central railway force protecting railway property and assisting passengers. GRP (Government Railway Police) is under the State Police for law-and-order matters.',
    officialUrl: 'https://indianrailways.gov.in/',
  },
  {
    key: 'divyangjan',
    term: 'Divyangjan Assistance',
    plainMeaning:
      'Accessibility support for persons with disabilities (step-free routes, wheelchairs, accessible toilets, boarding assistance). Use the linked Divyangjan guide for journey preparation.',
    officialUrl: 'https://indianrailways.gov.in/',
  },
  {
    key: 'fob',
    term: 'FOB (Foot Over Bridge)',
    plainMeaning:
      'A pedestrian bridge crossing railway tracks between platforms. Lift and ramp outages on FOBs should be reported with the exact platform numbers affected.',
    officialUrl: 'https://indianrailways.gov.in/',
  },
]);
