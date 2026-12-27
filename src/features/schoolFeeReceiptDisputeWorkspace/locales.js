/**
 * @file locales.js
 * @description Multilingual-ready UI strings (English & Hindi) for the School Fee
 * Receipt Dispute and Published Fee Order Comparison Workspace (#6094).
 */

export const SUPPORTED_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

export const MESSAGES = {
  en: {
    skipLink: 'Skip to workspace content',
    backLink: 'Back to Civic Learning Tools',
    kicker: 'Civic Help Setu • Independent Education Fee Guidance',
    title: 'School Fee Receipt Dispute & Published Fee Order Comparison Workspace',
    lead:
      'Compare school fee receipts line-by-line against versioned, jurisdiction-specific published fee orders, check freshness and conflicts, and organize evidence for the competent education authority.',
    nonOfficialBannerTitle: 'Independent Civic Tool — Not a Government Authority',
    nonOfficialBannerBody:
      'Civic Help Setu does not verify fees officially, adjudicate disputes, issue legal findings, submit complaints on your behalf, or guarantee refunds or outcomes. User-entered notes and comparisons are NEVER official case status.',
    privacyBanner:
      'Privacy notice: Do not enter student Aadhaar numbers, passwords, OTPs, bank account numbers, UPI IDs, or identity document scans. Sensitive patterns are automatically redacted from exports and audit logs.',
    offlineBanner:
      'You appear to be offline. Drafts and comparisons remain available locally in this browser; official portal links require an internet connection.',
    progressLabel: 'Evidence preparation progress',
    jurisdictionLabel: 'Active education jurisdiction (isolated rules)',
    tabs: {
      overview: '1. Authority & Terms',
      orders: '2. Published Orders',
      compare: '3. Compare Receipt',
      evidence: '4. Evidence & Log',
      review: '5. Review & Audit',
      export: '6. Summary & Export',
    },
    relatedNote:
      'Looking for scholarships/RTE fee waivers instead? Use the Scholarship & Fee Waiver Comparison tool. For general government service fees, use the Fee & Receipt Verification Directory.',
  },
  hi: {
    skipLink: 'कार्यक्षेत्र की सामग्री पर जाएँ',
    backLink: 'नागरिक शिक्षण उपकरणों पर वापस जाएँ',
    kicker: 'सिविक हेल्प सेतु • स्वतंत्र शिक्षा शुल्क मार्गदर्शन',
    title: 'स्कूल शुल्क रसीद विवाद एवं प्रकाशित शुल्क आदेश तुलना कार्यक्षेत्र',
    lead:
      'स्कूल शुल्क रसीदों की तुलना राज्य/अधिकार क्षेत्र के प्रकाशित शुल्क आदेशों से करें, आदेश की अद्यतन स्थिति व विरोधाभास जाँचें, और सक्षम शिक्षा प्राधिकारी के लिए साक्ष्य व्यवस्थित करें।',
    nonOfficialBannerTitle: 'स्वतंत्र नागरिक उपकरण — कोई सरकारी प्राधिकारी नहीं',
    nonOfficialBannerBody:
      'सिविक हेल्प सेतु आधिकारिक रूप से शुल्क सत्यापित नहीं करता, कानूनी निर्णय नहीं देता, आपकी ओर से शिकायत दर्ज नहीं करता, और परिणाम की गारंटी नहीं देता। उपयोगकर्ता द्वारा दर्ज टिप्पणियाँ कभी भी आधिकारिक केस स्थिति नहीं होती हैं।',
    privacyBanner:
      'गोपनीयता सूचना: छात्र आधार नंबर, पासवर्ड, ओटीपी, बैंक खाता संख्या, यूपीआई आईडी या पहचान दस्तावेज़ दर्ज न करें। निर्यात और ऑडिट लॉग में संवेदनशील विवरण स्वतः छिपा दिए जाते हैं।',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। ड्राफ्ट और तुलना इस ब्राउज़र में स्थानीय रूप से उपलब्ध रहेंगे; आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    progressLabel: 'साक्ष्य तैयारी प्रगति',
    jurisdictionLabel: 'सक्रिय शिक्षा अधिकार क्षेत्र (पृथक नियम)',
    tabs: {
      overview: '1. प्राधिकारी व शब्दावली',
      orders: '2. प्रकाशित आदेश',
      compare: '3. रसीद तुलना',
      evidence: '4. साक्ष्य व लॉग',
      review: '5. समीक्षा व ऑडिट',
      export: '6. सारांश व निर्यात',
    },
    relatedNote:
      'छात्रवृत्ति या आरटीई शुल्क छूट के लिए अलग छात्रवृत्ति तुलना उपकरण देखें। सामान्य सरकारी सेवा शुल्क के लिए शुल्क एवं रसीद सत्यापन निर्देशिका का उपयोग करें।',
  },
};

export function getMessages(locale) {
  return MESSAGES[locale] || MESSAGES.en;
}
