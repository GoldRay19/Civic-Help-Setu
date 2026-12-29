/**
 * @file translations.js
 * @description Bilingual plain-language UI copy (English & Hindi) with clear
 * fallback disclosure for Consumer Product Recall and Public Safety Notice
 * Aggregation (#7488).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ id: 'en', label: 'English' }),
  Object.freeze({ id: 'hi', label: 'हिन्दी (Hindi)' }),
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to recall aggregation workspace',
    eyebrow: 'Consumer Safety & Accountability',
    title: 'Consumer Product Recall & Public Safety Notice Aggregation',
    subtitle:
      'Jurisdiction-aware aggregation of dated official notices with uncertainty badges, conflict review, immutable audit history, privacy-safe citizen reports, and regulator routing.',
    disclaimerTitle: 'Independent Informational Platform — Not a Government Portal',
    disclaimerBody:
      'Civic Help Setu is not affiliated with CCPA, FSSAI, BIS, CDSCO, or any State FDA/Commission. Records marked "Illustrative" are practice examples paired with real agency portals — never live recall orders. This tool does not make legal determinations, declare products safe, or submit government complaints.',
    offlineNotice:
      'You are offline. Local aggregation filters, checklists, conflict reviews, and saved drafts stay available in your browser; official government portals require internet access.',
    langLabel: 'Language',
    refDateLabel: 'Reference date',
    compactModeLabel: 'Low-bandwidth compact view',
    fallbackNote: '',
    tabs: {
      notices: '1. Aggregated Notices',
      matcher: '2. Match Product / Batch',
      conflicts: '3. Conflicts & Audit',
      routing: '4. Authority Routing',
      reports: '5. User Reports (Unverified)',
      checklist: '6. Checklist & Export',
      sources: '7. Authorities & Sources',
      glossary: '8. Glossary',
    },
    states: {
      loadingTitle: 'Loading recall aggregation workspace',
      loadingMessage: 'Preparing regulator directory, source-freshness checks, and local audit state...',
      errorTitle: 'Unable to display workspace',
      errorMessage: 'A local state issue occurred. Retry or reset to default practice records.',
      emptyNoticesTitle: 'No official notices match these filters',
      emptyNoticesMessage:
        'Try broadening the state, category, status, or search term — or toggle superseded/unknown-scope records. An empty list is NOT a safety clearance.',
    },
  },
  hi: {
    skipLink: 'उत्पाद रिकॉल कार्यक्षेत्र पर जाएँ',
    eyebrow: 'उपभोक्ता सुरक्षा और जवाबदेही',
    title: 'उपभोक्ता उत्पाद रिकॉल और सार्वजनिक सुरक्षा सूचना एकत्रीकरण',
    subtitle:
      'आधिकारिक तिथियुक्त सूचनाओं, अनिश्चितता स्थितियों, विवाद समीक्षा, ऑडिट इतिहास, गोपनीयता-सुरक्षित नागरिक रिपोर्ट और नियामक रूटिंग के लिए राज्य-आधारित कार्यक्षेत्र।',
    disclaimerTitle: 'स्वतंत्र सूचनात्मक मंच — सरकारी पोर्टल नहीं',
    disclaimerBody:
      'Civic Help Setu का CCPA, FSSAI, BIS, CDSCO या किसी राज्य FDA/आयोग से कोई संबंध नहीं है। "Illustrative" चिह्नित रिकॉर्ड अभ्यास उदाहरण हैं। यह टूल कानूनी निर्णय नहीं लेता, उत्पाद को सुरक्षित घोषित नहीं करता, और सरकारी शिकायत दर्ज नहीं करता।',
    offlineNotice:
      'आप ऑफ़लाइन हैं। स्थानीय फ़िल्टर, चेकलिस्ट और समीक्षा ड्राफ्ट डिवाइस पर उपलब्ध हैं; आधिकारिक पोर्टल के लिए इंटरनेट आवश्यक है।',
    langLabel: 'भाषा',
    refDateLabel: 'संदर्भ तिथि',
    compactModeLabel: 'लो-बैंडविड्थ संक्षिप्त दृश्य',
    fallbackNote:
      'सूचना: मुख्य शीर्षक और मार्गदर्शन हिन्दी में हैं; विस्तृत अभ्यास रिकॉर्ड और तकनीकी ऑडिट विवरण अंग्रेज़ी में प्रदर्शित होते हैं।',
    tabs: {
      notices: '1. एकीकृत सूचनाएँ',
      matcher: '2. उत्पाद / बैच जाँच',
      conflicts: '3. विवाद और ऑडिट',
      routing: '4. प्राधिकरण रूटिंग',
      reports: '5. असत्यापित रिपोर्ट',
      checklist: '6. चेकलिस्ट और निर्यात',
      sources: '7. स्रोत निर्देशिका',
      glossary: '8. शब्दावली',
    },
    states: {
      loadingTitle: 'कार्यक्षेत्र लोड हो रहा है',
      loadingMessage: 'नियामक निर्देशिका, तिथि जाँच और स्थानीय ऑडिट डेटा तैयार किया जा रहा है...',
      errorTitle: 'कार्यक्षेत्र प्रदर्शित नहीं हो सका',
      errorMessage: 'एक स्थानीय त्रुटि हुई। पुनः प्रयास करें या डिफ़ॉल्ट रिकॉर्ड पर रीसेट करें।',
      emptyNoticesTitle: 'इन फ़िल्टर से कोई आधिकारिक सूचना नहीं मिली',
      emptyNoticesMessage:
        'राज्य, श्रेणी या खोज शब्द बदलकर देखें। खाली सूची को सरकारी सुरक्षा प्रमाणपत्र न मानें।',
    },
  },
});

export function getCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}
