/**
 * @file translations.js
 * @description Plain-language multilingual UI strings (English & Hindi) for the
 * Public Park Tree Census and Urban Biodiversity Maintenance Register (#6958).
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Urban Ecology & Local Governance',
    badgeText: 'Information & Navigation Aid',
    title: 'Public Park Tree Census & Urban Biodiversity Maintenance Register',
    subtitle:
      'Identify the right central, state, district, or municipal authority, prepare privacy-minimized documents, understand register stages and freshness dates, and find safe escalation options.',
    disclaimerTitle: 'Independent civic-information aid — not a government service or emergency system',
    disclaimerBody:
      'Civic Help Setu does not deliver, submit, verify, or approve tree census requests, pruning permits, biodiversity entries, or legal determinations, and is not an emergency dispatch system. Official outcomes are determined solely by the relevant government authority.',
    offlineNotice:
      'Offline mode active. Bundled official links, jurisdiction guides, and locally saved redacted drafts remain available; live government portal availability cannot be checked while offline.',
    tabs: {
      workflow: 'Guided Workflow',
      register: 'Sample Register',
      jurisdictions: 'Jurisdiction Rules',
      sources: 'Official Sources',
      status: 'Status & Escalation',
    },
    controls: {
      languageLabel: 'Language',
      offlineToggle: 'Simulate offline view',
      previewStateLabel: 'View state',
      ready: 'Normal',
      loading: 'Loading',
      error: 'Error',
      retry: 'Retry',
      clearFilters: 'Clear filters',
    },
    states: {
      loadingTitle: 'Loading park tree census guide',
      loadingMessage: 'Preparing jurisdiction rules, verified official references, and register status explanations...',
      emptyTitle: 'No matching sample register records',
      emptyMessage:
        'Try clearing your search or broadening the state/tier/status filters. If your park is not listed in the illustrative demo register, use the Official Sources tab for your state or local body portal.',
      errorTitle: 'Unable to load preview',
      errorMessage: 'The simulated preview failed to load. Retry to continue using bundled offline civic reference data.',
    },
    provenanceLabels: {
      authority: 'Authority',
      sourceUrl: 'Source URL',
      lastVerified: 'Last verified',
      geography: 'Geography',
      ruleVersion: 'Rule version',
      notAvailable: 'Unavailable — verify on official portal',
    },
  },
  hi: {
    eyebrow: 'शहरी पारिस्थितिकी और स्थानीय शासन',
    badgeText: 'जानकारी व मार्गदर्शन सहायक',
    title: 'सार्वजनिक पार्क वृक्ष गणना एवं शहरी जैव विविधता रखरखाव रजिस्टर',
    subtitle:
      'सही केंद्रीय, राज्य, जिला या स्थानीय निकाय प्राधिकरण की पहचान करें, गोपनीयता-सुरक्षित दस्तावेज़ तैयार करें, प्रक्रिया चरण और स्रोत तिथि समझें, तथा सुरक्षित एस्केलेशन विकल्प देखें।',
    disclaimerTitle: 'स्वतंत्र नागरिक-सूचना उपकरण — सरकारी सेवा या आपातकालीन प्रणाली नहीं',
    disclaimerBody:
      'Civic Help Setu कोई वृक्ष गणना अनुरोध, छँटाई अनुमति, जैव विविधता प्रविष्टि या कानूनी निर्णय प्रस्तुत, सत्यापित या स्वीकृत नहीं करता, और यह आपातकालीन डिस्पैच प्रणाली नहीं है। अंतिम निर्णय केवल संबंधित सरकारी प्राधिकरण द्वारा लिया जाता है।',
    offlineNotice:
      'ऑफ़लाइन मोड सक्रिय है। बंडल किए गए आधिकारिक लिंक, अधिकार क्षेत्र मार्गदर्शिकाएँ और स्थानीय संपादित (redacted) ड्राफ्ट उपलब्ध हैं; लाइव पोर्टल स्थिति अभी जाँची नहीं जा सकती।',
    tabs: {
      workflow: 'मार्गदर्शित प्रक्रिया',
      register: 'उदाहरण रजिस्टर',
      jurisdictions: 'अधिकार क्षेत्र नियम',
      sources: 'आधिकारिक स्रोत',
      status: 'स्थिति और एस्केलेशन',
    },
    controls: {
      languageLabel: 'भाषा',
      offlineToggle: 'ऑफ़लाइन दृश्य जांचें',
      previewStateLabel: 'दृश्य स्थिति',
      ready: 'सामान्य',
      loading: 'लोड हो रहा है',
      error: 'त्रुटि',
      retry: 'पुनः प्रयास करें',
      clearFilters: 'फ़िल्टर हटाएँ',
    },
    states: {
      loadingTitle: 'पार्क वृक्ष गणना मार्गदर्शिका लोड हो रही है',
      loadingMessage: 'अधिकार क्षेत्र नियम, आधिकारिक स्रोत और रजिस्टर स्थिति विवरण तैयार किए जा रहे हैं...',
      emptyTitle: 'कोई मिलान करने वाला उदाहरण रिकॉर्ड नहीं मिला',
      emptyMessage:
        'खोज या फ़िल्टर कम करें। यदि आपका पार्क उदाहरण सूची में नहीं है, तो आधिकारिक स्रोत टैब में अपने राज्य या स्थानीय निकाय का पोर्टल देखें।',
      errorTitle: 'पूर्वावलोकन लोड नहीं हो सका',
      errorMessage: 'पूर्वावलोकन लोड करने में समस्या आई। बंडल किए गए संदर्भ डेटा को खोलने के लिए पुनः प्रयास करें।',
    },
    provenanceLabels: {
      authority: 'प्राधिकरण',
      sourceUrl: 'स्रोत URL',
      lastVerified: 'अंतिम सत्यापन',
      geography: 'भौगोलिक क्षेत्र',
      ruleVersion: 'नियम संस्करण',
      notAvailable: 'अनुपलब्ध — आधिकारिक पोर्टल पर सत्यापित करें',
    },
  },
});

export function getCopy(locale = 'en') {
  return TRANSLATIONS[locale] || TRANSLATIONS.en;
}
