/**
 * @file translations.js
 * @description Bilingual English / Hindi copy for the Public Transport Disruption
 * and Passenger Rights Hub (#7484).
 */

export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi']);

const COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Civic Help Setu · Source-Backed Rights Hub',
    title: 'Public Transport Disruption & Passenger Rights Hub',
    subtitle:
      'Jurisdiction-aware authority routing, passenger rights references, conflict review, and privacy-minimised disruption logging across Indian bus, metro, and rail systems.',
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
      records: '2. Advisories vs Reports',
      conflicts: '3. Conflicts & Audit',
      log: '4. Log Report & Export',
      sources: '5. Sources & Checklist',
    }),
    leavesNotice: '(leaves Civic Help Setu)',
  }),
  hi: Object.freeze({
    eyebrow: 'सिविक हेल्प सेतु · स्रोत-आधारित अधिकार केंद्र',
    title: 'सार्वजनिक परिवहन व्यवधान और यात्री अधिकार केंद्र',
    subtitle:
      'भारतीय बस, मेट्रो और रेल सेवाओं के लिए क्षेत्राधिकार-आधारित प्राधिकरण मार्गदर्शन, यात्री अधिकार संदर्भ, विवाद समीक्षा और गोपनीयता-सुरक्षित लॉगिंग।',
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
      records: '2. सूचनाएँ बनाम रिपोर्ट',
      conflicts: '3. विवाद व ऑडिट',
      log: '4. रिपोर्ट व निर्यात',
      sources: '5. स्रोत व चेकलिस्ट',
    }),
    leavesNotice: '(सिविक हेल्प सेतु से बाहर जाता है)',
  }),
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
