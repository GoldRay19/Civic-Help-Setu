/**
 * @file translations.js
 * @description English and Hindi UI labels for Unorganised Worker Registration
 * Correction and Scheme Linkage Guide (#6945).
 */

export const TRANSLATIONS = {
  en: {
    eyebrow: 'Civic Help Setu • Workers & Social Security',
    badge: 'Information Aid Only',
    title: 'Unorganised Worker Registration Correction & Scheme Linkage Guide',
    subtitle:
      'Navigate central, state, district, and local-body channels for e-Shram and welfare board corrections, prepare safe documents, understand statuses, and check official scheme linkages.',
    languageLabel: 'Language',
    skipLink: 'Skip to main workspace',
    offlineBanner:
      'You are currently offline. This guide works locally using its built-in snapshot; live official links require an internet connection.',
    provenanceTitle: 'Point-of-Use Provenance & Source Freshness',
    tabs: [
      { id: 'navigator', label: '1. Navigator' },
      { id: 'documents', label: '2. Document Prep' },
      { id: 'stages', label: '3. Stages & Status' },
      { id: 'schemes', label: '4. Scheme Linkage' },
      { id: 'sources', label: '5. Official Sources' },
      { id: 'escalation', label: '6. Escalation & Draft' },
      { id: 'correction', label: '7. Report Correction' },
    ],
    loadingTitle: 'Loading worker correction guide',
    loadingMessage: 'Preparing jurisdiction profiles, checklists, and official source records...',
    emptyTitle: 'No matching source records',
    emptyMessage: 'Try clearing filters or switching back to all tiers and statuses.',
    errorTitle: 'Unable to display local guide view',
    errorMessage: 'A local rendering issue occurred. Retry to restore the offline guide safely.',
    resetFilters: 'Reset Filters',
  },
  hi: {
    eyebrow: 'सिविक हेल्प सेतु • श्रमिक और सामाजिक सुरक्षा',
    badge: 'केवल सूचना सहायता',
    title: 'असंगठित श्रमिक पंजीकरण सुधार और योजना लिंकेज गाइड',
    subtitle:
      'ई-श्रम और राज्य कल्याण बोर्ड सुधार के लिए केंद्र, राज्य, जिला और स्थानीय निकाय के सही मार्ग जानें, सुरक्षित दस्तावेज़ तैयार करें, स्थिति समझें और आधिकारिक योजना लिंक देखें।',
    languageLabel: 'भाषा',
    skipLink: 'मुख्य कार्यक्षेत्र पर जाएँ',
    offlineBanner:
      'आप अभी ऑफ़लाइन हैं। यह गाइड स्थानीय स्नैपशॉट से काम करती है; लाइव सरकारी लिंक खोलने के लिए इंटरनेट चाहिए।',
    provenanceTitle: 'स्रोत विवरण और अद्यतन स्थिति',
    tabs: [
      { id: 'navigator', label: '1. मार्गदर्शक' },
      { id: 'documents', label: '2. दस्तावेज़ तैयारी' },
      { id: 'stages', label: '3. चरण और स्थिति' },
      { id: 'schemes', label: '4. योजना लिंकेज' },
      { id: 'sources', label: '5. आधिकारिक स्रोत' },
      { id: 'escalation', label: '6. शिकायत और ड्राफ़्ट' },
      { id: 'correction', label: '7. त्रुटि रिपोर्ट करें' },
    ],
    loadingTitle: 'श्रमिक सुधार गाइड लोड हो रही है',
    loadingMessage: 'क्षेत्राधिकार, चेकलिस्ट और आधिकारिक स्रोत तैयार किए जा रहे हैं...',
    emptyTitle: 'कोई मिलान करने वाला स्रोत नहीं मिला',
    emptyMessage: 'फ़िल्टर हटाएँ या सभी स्तर और स्थिति चुनें।',
    errorTitle: 'स्थानीय गाइड दृश्य दिखाने में समस्या',
    errorMessage: 'स्थानीय रेंडरिंग समस्या आई। सुरक्षित रूप से पुनः प्रयास करें।',
    resetFilters: 'फ़िल्टर रीसेट करें',
  },
};

export function getCopy(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
