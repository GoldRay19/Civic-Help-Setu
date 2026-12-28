/**
 * @file translations.js
 * @description Plain-language multilingual UI strings (en, hi) for the
 * Government Service Delivery Guarantee Deadline and Compensation Guide (#6949).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const EN_STRINGS = {
  eyebrow: 'Service Delivery Guarantees • #6949',
  title: 'Government Service Delivery Guarantee Deadline and Compensation Guide',
  subtitle:
    'A jurisdiction-aware guide to identify the correct designated authority, verify statutory deadlines vs. Citizen Charter goals, prepare documents safely, understand penalty and compensation distinctions, and find official escalation routes across central, state, district, and local bodies.',
  badgeText: 'Guidance Only',
  offlineBanner:
    '[OFFLINE] You appear to be offline. Local guidance, deadline helper, and checklists still work, but official government links require an internet connection and live portal status cannot be checked.',
  tabs: {
    guide: 'Guided Flow',
    documents: 'Document Prep',
    stages: 'Stages & Status',
    escalation: 'Safe Escalation',
    sources: 'Sources & Freshness',
    correction: 'Report Correction',
    glossary: 'Glossary',
  },
  scopeBoundaryLabel: 'Scope boundary',
  scopeBoundaryNote:
    'Civic Help Setu is an information and navigation aid only. It does NOT accept government applications, calculate binding legal deadlines, approve compensation claims, act as an emergency dispatch system, or guarantee any outcome.',
  consentLabel:
    'Save redacted preparation notes & checklist on this device only (opt-in)',
  consentHint:
    'Zero data is written to browser storage until you opt in. Notes are automatically redacted and never sent to any server or government office.',
  printBtn: 'Print Guide',
  exportTxtBtn: 'Export Redacted Summary (.txt)',
  exportJsonBtn: 'Export Redacted JSON',
  clearDataBtn: 'Clear Local Notes & Withdraw Consent',
};

const HI_STRINGS = {
  eyebrow: 'सेवा प्रदाय गारंटी • #6949',
  title: 'सरकारी सेवा प्रदाय गारंटी समय-सीमा और मुआवजा मार्गदर्शिका',
  subtitle:
    'केंद्र, राज्य, ज़िला और स्थानीय निकायों में सही नामित प्राधिकारी की पहचान करने, वैधानिक समय-सीमा बनाम सिटीज़न चार्टर लक्ष्यों को समझने, दस्तावेज़ सुरक्षित तैयार करने, दंड और मुआवज़े का अंतर जानने और आधिकारिक अपील मार्ग खोजने के लिए मार्गदर्शिका।',
  badgeText: 'केवल मार्गदर्शन',
  offlineBanner:
    '[ऑफ़लाइन] आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय मार्गदर्शन, समय-सीमा सहायक और चेकलिस्ट उपलब्ध हैं, लेकिन आधिकारिक सरकारी लिंक देखने के लिए इंटरनेट आवश्यक है।',
  tabs: {
    guide: 'मार्गदर्शित प्रवाह',
    documents: 'दस्तावेज़ तैयारी',
    stages: 'चरण और स्थिति',
    escalation: 'सुरक्षित अपील मार्ग',
    sources: 'स्रोत एवं अद्यतन स्थिति',
    correction: 'सुधार रिपोर्ट करें',
    glossary: 'शब्दावली',
  },
  scopeBoundaryLabel: 'कार्यक्षेत्र की सीमा',
  scopeBoundaryNote:
    'सिविक हेल्प सेतु केवल सूचना और नेविगेशन सहायक है। यह सरकारी आवेदन स्वीकार नहीं करता, बाध्यकारी कानूनी समय-सीमा या मुआवज़ा पात्रता तय नहीं करता, आपातकालीन डिस्पैच प्रणाली नहीं है, और किसी परिणाम की गारंटी नहीं देता।',
  consentLabel:
    'संशोधित (रेडैक्टेड) तैयारी नोट्स और चेकलिस्ट केवल इस डिवाइस पर सहेजें (वैकल्पिक)',
  consentHint:
    'आपकी स्पष्ट सहमति के बिना ब्राउज़र में कुछ भी सहेजा नहीं जाता। नोट्स सहेजने से पहले निजी जानकारी हटाई जाती है और किसी सर्वर पर नहीं भेजी जाती।',
  printBtn: 'मार्गदर्शिका प्रिंट करें',
  exportTxtBtn: 'रेडैक्टेड सारांश डाउनलोड (.txt)',
  exportJsonBtn: 'रेडैक्टेड JSON डाउनलोड',
  clearDataBtn: 'स्थानीय नोट्स हटाएँ और सहमति वापस लें',
};

export function getTranslations(lang = 'en') {
  return lang === 'hi' ? HI_STRINGS : EN_STRINGS;
}
