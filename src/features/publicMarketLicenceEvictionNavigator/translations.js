/**
 * @file translations.js
 * @description Plain-language UI labels in English and Hindi for the Public
 * Market Licence Renewal and Eviction Grievance Navigator (#7333).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    skipLink: 'Skip to main navigator content',
    eyebrow: 'Local Body & Market Guide',
    title: 'Public Market Licence Renewal and Eviction Grievance Navigator',
    subtitle:
      'Jurisdiction-aware guide for market stall licence renewals, fee disputes, show-cause or eviction notices, allotment records, and official appeal or grievance channels. Every rule links to an official source.',
    languageLabel: 'Language',
    disclaimerLabel: 'Independent informational platform',
    statusNotLive: 'Reference guide only — no live licence, payment, or eviction status is connected.',
    tabs: {
      route: 'Routing & Summary',
      docs: 'Evidence Checklist',
      notice: 'Notice Timeline',
      fees: 'Fee & Allotment',
      escalation: 'Appeals & Grievance',
      sources: 'Official Sources',
      correction: 'Flag Outdated Rule',
      glossary: 'Plain Glossary',
    },
    controls: {
      jurisdiction: 'Jurisdiction / Local Body',
      marketType: 'Market Type',
      issueType: 'Main Situation',
      noticeType: 'Notice Received',
      consentSave: 'I understand and consent to saving a redacted draft in this browser only.',
      saveDraft: 'Save Draft Locally',
      clearDraft: 'Clear Saved Data',
      exportText: 'Download Summary (.txt)',
      exportJson: 'Download Summary (.json)',
    },
    states: {
      loadingTitle: 'Loading market navigator',
      loadingMessage: 'Preparing jurisdiction-aware rules and official source references...',
      emptyTitle: 'No matching source records',
      emptyMessage: 'Try clearing the search query or selecting a different freshness or category filter.',
      errorTitle: 'Unable to display navigator view',
      errorMessage: 'An unexpected display error occurred. Your local browser data was not sent anywhere.',
    },
  },
  hi: {
    skipLink: 'मुख्य नेविगेटर सामग्री पर जाएँ',
    eyebrow: 'स्थानीय निकाय और बाज़ार मार्गदर्शिका',
    title: 'सार्वजनिक बाज़ार लाइसेंस नवीनीकरण और बेदखली शिकायत नेविगेटर',
    subtitle:
      'बाज़ार स्टॉल लाइसेंस नवीनीकरण, शुल्क विवाद, कारण-बताओ या बेदखली नोटिस, आवंटन रिकॉर्ड और आधिकारिक अपील/शिकायत माध्यमों के लिए क्षेत्राधिकार-आधारित मार्गदर्शिका। हर नियम आधिकारिक स्रोत से जुड़ा है।',
    languageLabel: 'भाषा',
    disclaimerLabel: 'स्वतंत्र सूचनात्मक मंच',
    statusNotLive: 'केवल संदर्भ मार्गदर्शिका — कोई लाइव लाइसेंस, भुगतान या बेदखली स्थिति जुड़ी नहीं है।',
    tabs: {
      route: 'रूटिंग और सारांश',
      docs: 'दस्तावेज़ सूची',
      notice: 'नोटिस समयरेखा',
      fees: 'शुल्क और आवंटन',
      escalation: 'अपील और शिकायत',
      sources: 'आधिकारिक स्रोत',
      correction: 'गलत/पुरानी जानकारी बताएँ',
      glossary: 'सरल शब्दावली',
    },
    controls: {
      jurisdiction: 'क्षेत्राधिकार / स्थानीय निकाय',
      marketType: 'बाज़ार का प्रकार',
      issueType: 'मुख्य स्थिति',
      noticeType: 'प्राप्त नोटिस',
      consentSave: 'मैं समझता/समझती हूँ और केवल इस ब्राउज़र में रेडैक्टेड ड्राफ्ट सहेजने की सहमति देता/देती हूँ।',
      saveDraft: 'स्थानीय रूप से सहेजें',
      clearDraft: 'सहेजा डेटा हटाएँ',
      exportText: 'सारांश डाउनलोड करें (.txt)',
      exportJson: 'सारांश डाउनलोड करें (.json)',
    },
    states: {
      loadingTitle: 'बाज़ार नेविगेटर लोड हो रहा है',
      loadingMessage: 'क्षेत्राधिकार नियम और आधिकारिक स्रोत तैयार किए जा रहे हैं...',
      emptyTitle: 'कोई मेल खाने वाला स्रोत नहीं मिला',
      emptyMessage: 'खोज शब्द हटाएँ या दूसरा फ़िल्टर चुनें।',
      errorTitle: 'नेविगेटर दृश्य प्रदर्शित नहीं हो सका',
      errorMessage: 'एक अस्थायी त्रुटि हुई। आपका कोई भी डेटा कहीं भेजा नहीं गया।',
    },
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
