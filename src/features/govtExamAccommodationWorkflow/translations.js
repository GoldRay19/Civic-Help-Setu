/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for Issue #7499.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: 'en', label: 'English' }),
  Object.freeze({ code: 'hi', label: 'हिन्दी' }),
]);

export const UI_COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Civic Governance Workflow',
    badge: 'Informational Guide Only',
    title: 'Government Recruitment Exam Accessibility Accommodation Workflow',
    subtitle:
      'Prepare non-medical accommodation checklists, verify official circular freshness and rule versions, track reviewer ambiguity holds, and map Central/State authority relationships without sharing credentials or sensitive health records.',
    informationalBannerTitle: 'Informational Guidance — Not an Official Submission or Decision',
    informationalBannerBody:
      'This tool never submits exam requests, verifies disability certificates, or grants scribe/extra-time approvals. Final decisions are made exclusively by the recruiting commission, examination authority, or centre superintendent on official portals.',
    privacyBannerTitle: 'Privacy-by-Design Active (Local Only)',
    privacyBannerBody:
      'Do not enter passwords, OTPs, UDID/Aadhaar/PAN, medical diagnoses, or full names. Sensitive patterns are automatically redacted before saving locally in your browser.',
    offlineBanner:
      'You are offline. Local workflow drafting, diffs, and checklists keep working, but official portal links cannot be re-checked until you reconnect.',
    roleLabel: 'Active perspective (simulated governance role):',
    tabs: Object.freeze({
      queue: 'Case Queue',
      review: 'Review & Ambiguity',
      provenance: 'Sources & Config',
      history: 'Versions & Authority',
      intake: 'New Draft',
    }),
    compactPrint: 'Compact print',
    exportJson: 'Export safe JSON',
    exportCsv: 'Export safe CSV',
    resetLocal: 'Reset local data',
    resetConfirm: 'Clear locally saved drafts and overrides and restore illustrative sample cases?',
    skipLink: 'Skip to workflow workspace',
  }),
  hi: Object.freeze({
    eyebrow: 'नागरिक शासन कार्यप्रवाह',
    badge: 'केवल सूचनात्मक मार्गदर्शिका',
    title: 'सरकारी भर्ती परीक्षा सुगम्यता एवं सुविधा कार्यप्रवाह',
    subtitle:
      'बिना किसी मेडिकल रिकॉर्ड या पासवर्ड को साझा किए, परीक्षा सुविधा (स्क्राइब, अतिरिक्त समय, सुगम्य सीटिंग) की तैयारी करें, आधिकारिक परिपत्रों की ताज़गी जांचें, अस्पष्टताओं का निस्तारण करें और अधिकार-क्षेत्र संबंध समझें।',
    informationalBannerTitle: 'केवल सूचनात्मक मार्गदर्शन — आधिकारिक आवेदन या निर्णय नहीं',
    informationalBannerBody:
      'यह टूल कोई आधिकारिक आवेदन जमा नहीं करता, प्रमाणपत्र सत्यापित नहीं करता और न ही कोई स्वीकृति देता है। अंतिम निर्णय केवल भर्ती आयोग / परीक्षा प्राधिकरण / केंद्र अधीक्षक द्वारा आधिकारिक पोर्टल पर लिया जाता है।',
    privacyBannerTitle: 'गोपनीयता-प्रथम सुरक्षा सक्रिय (केवल लोकल)',
    privacyBannerBody:
      'पासवर्ड, OTP, UDID/आधार/पैन, बीमारी का विवरण या पूरा नाम दर्ज न करें। संवेदनशील विवरण स्थानीय ब्राउज़र में सहेजे जाने से पहले स्वतः हटा दिए जाते हैं।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। लोकल ड्राफ्ट और चेकलिस्ट काम करते रहेंगे, लेकिन आधिकारिक पोर्टल लिंक को दोबारा जांचने के लिए इंटरनेट आवश्यक है।',
    roleLabel: 'सक्रिय दृष्टिकोण (सिम्युलेटेड भूमिका):',
    tabs: Object.freeze({
      queue: 'केस सूची',
      review: 'समीक्षा व अस्पष्टता',
      provenance: 'स्रोत व कॉन्फ़िग',
      history: 'संस्करण व अधिकार',
      intake: 'नया ड्राफ्ट',
    }),
    compactPrint: 'संक्षिप्त प्रिंट',
    exportJson: 'सुरक्षित JSON निर्यात',
    exportCsv: 'सुरक्षित CSV निर्यात',
    resetLocal: 'लोकल डेटा रीसेट',
    resetConfirm: 'क्या आप लोकल ड्राफ्ट और कॉन्फ़िग रीसेट करके उदाहरणात्मक नमूने बहाल करना चाहते हैं?',
    skipLink: 'कार्यप्रवाह पर जाएँ',
  }),
});
