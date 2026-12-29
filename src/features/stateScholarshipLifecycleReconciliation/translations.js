/**
 * Bilingual UI labels (English & Hindi) for the Integrated State Scholarship Lifecycle
 * and Disbursement Reconciliation Navigator (#7270).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Scholarships & Financial Aid',
    title: 'State Scholarship Lifecycle & Disbursement Reconciliation',
    subtitle:
      'Discover state and central schemes, check eligibility rules, prepare reusable documents, track verification and correction windows, and diagnose payment mismatches using official dated sources.',
    badge: 'Independent Guide',
    languageLabel: 'Language',
    stateLabel: 'Jurisdiction / State',
    disclaimerTitle: 'Important Notice — Independent Informational Tool',
    skipToContent: 'Skip to scholarship workspace',
    tabs: {
      discover: 'Schemes & Eligibility',
      documents: 'Document Checklist',
      lifecycle: 'Lifecycle & Corrections',
      reconcile: 'Payment Reconciliation',
      sources: 'Sources & Updates',
    },
    apiNotice:
      'Live PFMS and state status APIs are NOT connected. Never enter Aadhaar, PAN, OTPs, passwords, or bank account numbers here.',
    resetLocal: 'Clear local saved data',
    exportJson: 'Export JSON',
    exportCsv: 'Export Milestones CSV',
    noSchemesFound: 'No schemes match your selected filters.',
    clearFilters: 'Clear filters',
    simulateLoading: 'Check source metadata',
  },
  hi: {
    eyebrow: 'छात्रवृत्ति एवं वित्तीय सहायता',
    title: 'राज्य छात्रवृत्ति जीवनचक्र और भुगतान मिलान मार्गदर्शिका',
    subtitle:
      'राज्य और केंद्रीय योजनाओं को खोजें, पात्रता नियम जाँचें, दस्तावेज़ सूची तैयार करें, सत्यापन एवं सुधार अवधि समझें और आधिकारिक स्रोतों के आधार पर भुगतान अंतर की पहचान करें।',
    badge: 'स्वतंत्र मार्गदर्शिका',
    languageLabel: 'भाषा',
    stateLabel: 'राज्य / क्षेत्राधिकार',
    disclaimerTitle: 'महत्वपूर्ण सूचना — स्वतंत्र सूचनात्मक उपकरण',
    skipToContent: 'मुख्य कार्यक्षेत्र पर जाएँ',
    tabs: {
      discover: 'योजनाएँ एवं पात्रता',
      documents: 'दस्तावेज़ सूची',
      lifecycle: 'चरण एवं सुधार अवधि',
      reconcile: 'भुगतान मिलान',
      sources: 'स्रोत एवं अपडेट',
    },
    apiNotice:
      'लाइव PFMS या राज्य पोर्टल API इस टूल से जुड़ा नहीं है। यहाँ आधार, PAN, OTP, पासवर्ड या बैंक खाता संख्या कभी न डालें।',
    resetLocal: 'स्थानीय डेटा हटाएँ',
    exportJson: 'JSON डाउनलोड करें',
    exportCsv: 'चरण CSV डाउनलोड करें',
    noSchemesFound: 'चुने गए फ़िल्टर से कोई योजना नहीं मिली।',
    clearFilters: 'फ़िल्टर साफ़ करें',
    simulateLoading: 'स्रोत स्थिति जाँचें',
  },
});

export function getCopy(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
