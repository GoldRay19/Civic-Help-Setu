/**
 * @file translations.js
 * @description Plain-language multilingual UI strings (en, hi) for the
 * Municipal Cremation Ground and Burial Service Records Access Guide (#6967).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const STRINGS = {
  en: {
    eyebrow: 'Civic Records & Local Services • #6967',
    title: 'Municipal Cremation Ground and Burial Service Records Access Guide',
    subtitle:
      'A respectful, jurisdiction-aware guide to identify the right record custodian, prepare documents safely, understand process stages and statuses, and find official escalation routes across central, state, district, and local bodies.',
    badgeText: 'Guidance Only',
    offlineBanner:
      '[OFFLINE] You appear to be offline. Local guidance and checklist tools still work, but official government links require an internet connection and live portal status cannot be checked.',
    tabs: {
      guide: 'Guided Flow',
      documents: 'Document Prep',
      stages: 'Stages & Status',
      escalation: 'Safe Escalation',
      sources: 'Sources & Freshness',
      correction: 'Report Correction',
      glossary: 'Glossary',
    },
    notGovernmentLabel: 'Scope boundary',
    notEmergencyNote:
      'Not an emergency dispatch system. For urgent last-rites assistance or immediate emergencies, contact your local municipal helpline or emergency services directly.',
    consentLabel:
      'Save redacted preparation notes & checklist on this device only (opt-in)',
    consentHint:
      'Zero data is written to browser storage until you opt in. Notes are automatically redacted and never sent to any server or government office.',
    printBtn: 'Print Guide',
    exportTxtBtn: 'Export Redacted Summary (.txt)',
    exportJsonBtn: 'Export Redacted JSON',
    clearDataBtn: 'Clear Local Notes & Withdraw Consent',
  },
  hi: {
    eyebrow: 'नागरिक अभिलेख एवं स्थानीय सेवाएँ • #6967',
    title: 'नगर निगम श्मशान घाट एवं कब्रिस्तान सेवा अभिलेख पहुँच मार्गदर्शिका',
    subtitle:
      'सही अभिलेख संरक्षक की पहचान करने, दस्तावेज़ सुरक्षित रूप से तैयार करने, प्रक्रिया के चरण व स्थिति समझने, और केंद्र, राज्य, ज़िला व स्थानीय निकायों में सुरक्षित शिकायत/अपील मार्ग खोजने हेतु एक सम्मानजनक मार्गदर्शिका।',
    badgeText: 'केवल मार्गदर्शन',
    offlineBanner:
      '[ऑफ़लाइन] आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय मार्गदर्शन और चेकलिस्ट उपलब्ध हैं, लेकिन आधिकारिक सरकारी लिंक देखने के लिए इंटरनेट आवश्यक है।',
    tabs: {
      guide: 'मार्गदर्शित प्रवाह',
      documents: 'दस्तावेज़ तैयारी',
      stages: 'चरण और स्थिति',
      escalation: 'सुरक्षित शिकायत मार्ग',
      sources: 'स्रोत एवं अद्यतन स्थिति',
      correction: 'सुधार रिपोर्ट करें',
      glossary: 'शब्दावली',
    },
    notGovernmentLabel: 'कार्यक्षेत्र की सीमा',
    notEmergencyNote:
      'यह आपातकालीन डिस्पैच प्रणाली नहीं है। तत्काल सहायता या अंतिम संस्कार सेवा के लिए कृपया स्थानीय नगर हेल्पलाइन या आपातकालीन सेवाओं से सीधे संपर्क करें।',
    consentLabel:
      'संशोधित (रेडैक्टेड) तैयारी नोट्स और चेकलिस्ट केवल इस डिवाइस पर सहेजें (वैकल्पिक)',
    consentHint:
      'आपकी स्पष्ट सहमति के बिना ब्राउज़र में कुछ भी सहेजा नहीं जाता। नोट्स सहेजने से पहले निजी जानकारी हटाई जाती है और किसी सर्वर पर नहीं भेजी जाती।',
    printBtn: 'मार्गदर्शिका प्रिंट करें',
    exportTxtBtn: 'रेडैक्टेड सारांश डाउनलोड (.txt)',
    exportJsonBtn: 'रेडैक्टेड JSON डाउनलोड',
    clearDataBtn: 'स्थानीय नोट्स हटाएँ और सहमति वापस लें',
  },
};

export function getTranslations(lang = 'en') {
  return STRINGS[lang] || STRINGS.en;
}
