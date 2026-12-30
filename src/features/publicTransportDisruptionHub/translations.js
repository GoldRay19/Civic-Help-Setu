/**
 * @file translations.js
 * @description Bilingual English / Hindi copy for the Public Transport Disruption
 * and Passenger Rights Hub (#7484).
 */

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi']);

const COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Civic Help Setu · Source-Backed Rights Hub',
    title: 'Public Transport Emergency Continuity & Passenger Rights Hub',
    subtitle:
      'Official emergency route and service notices, jurisdiction-aware passenger guidance, source checks, conflict review, and privacy-minimised disruption logging across Indian bus, metro, and rail systems.',
    skipToMain: 'Skip to main hub workspace',
    disclaimerTitle: 'Informational Guidance Only — No Official Determinations',
    disclaimerBody:
      'Civic Help Setu does not issue official determinations, certify service status, calculate binding refunds, or submit government applications. Sample advisories are labelled illustrative_demo, and passenger logs stay unverified in your browser.',
    offlineBanner:
      'Offline / cached guidance mode: outbound government portals cannot be checked live while offline.',
    languageLabel: 'Language',
    printSummary: 'Print summary view',
    clearData: 'Clear All Local Data',
    clearConfirmMsg: 'Local passenger reports, checklist items, and audit history cleared.',
    tabs: Object.freeze({
      pathway: '1. Routing & Rights',
      emergency: '2. Emergency Notices',
      records: '3. Advisories vs Reports',
      conflicts: '4. Conflicts & Audit',
      log: '5. Log Report & Export',
      sources: '6. Sources & Checklist',
    }),
    leavesNotice: '(leaves Civic Help Setu)',
  }),
  hi: Object.freeze({
    eyebrow: 'सिविक हेल्प सेतु · स्रोत-आधारित अधिकार केंद्र',
    title: 'सार्वजनिक परिवहन आपातकालीन निरंतरता और यात्री अधिकार केंद्र',
    subtitle:
      'भारतीय बस, मेट्रो और रेल सेवाओं के लिए आधिकारिक आपातकालीन मार्ग सूचनाएँ, क्षेत्राधिकार मार्गदर्शन, यात्री अधिकार संदर्भ और गोपनीयता-सुरक्षित लॉगिंग।',
    skipToMain: 'मुख्य कार्यक्षेत्र पर जाएं',
    disclaimerTitle: 'केवल सूचनात्मक मार्गदर्शन — कोई आधिकारिक निर्णय नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु कोई आधिकारिक निर्णय नहीं देता, सेवा की स्थिति प्रमाणित नहीं करता, बाध्यकारी रिफंड तय नहीं करता और सरकारी आवेदन जमा नहीं करता। नमूना सूचनाएँ illustrative_demo हैं और यात्री रिपोर्ट आपके ब्राउज़र में असत्यापित रहती हैं।',
    offlineBanner:
      'ऑफ़लाइन मोड: ऑफ़लाइन रहते समय बाहरी सरकारी पोर्टल की लाइव जाँच नहीं की जा सकती।',
    languageLabel: 'भाषा',
    printSummary: 'सारांश प्रिंट करें',
    clearData: 'सभी स्थानीय डेटा हटाएं',
    clearConfirmMsg: 'स्थानीय यात्री रिपोर्ट, चेकलिस्ट और ऑडिट इतिहास साफ़ कर दिए गए।',
    tabs: Object.freeze({
      pathway: '1. प्राधिकरण व अधिकार',
      emergency: '2. आपातकालीन सूचनाएँ',
      records: '3. सूचनाएँ बनाम रिपोर्ट',
      conflicts: '4. विवाद व ऑडिट',
      log: '5. रिपोर्ट व निर्यात',
      sources: '6. स्रोत व चेकलिस्ट',
    }),
    leavesNotice: '(सिविक हेल्प सेतु से बाहर जाता है)',
  }),
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
