/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for
 * Issue #7509: Civic Service Content Ownership and Multi-Review Publishing Workflow.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: 'en', label: 'English' }),
  Object.freeze({ code: 'hi', label: 'हिन्दी (Hindi)' }),
]);

export const UI_COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Civic Governance · Issue #7509',
    title: 'Civic Service Content Ownership & Multi-Review Publishing Workflow',
    subtitle:
      'Govern how civic guidance is owned, source-verified, reviewed across independent roles, held for ambiguity, versioned, and published with visible official provenance — strictly informational, never an official decision or submission.',
    bannerHeading: 'Informational Guidance Only — Not an Official Decision or Submission',
    bannerBody:
      'This workspace manages civic service content quality, ownership, and multi-review sign-offs. It never submits applications, issues statutory determinations, or requests passwords, OTPs, or sensitive citizen case files.',
    offlineNotice:
      'You are currently offline. You can inspect cached catalog records and record local practice transitions; official external links require an active connection.',
    loadingTitle: 'Loading content ownership workflow',
    loadingMessage: 'Preparing governance roles, source provenance, and review queues...',
    errorTitle: 'Could not load content ownership workflow',
    errorMessage: 'An unexpected error prevented reading workflow catalog data. Retry or continue with offline documentation.',
    tabs: Object.freeze({
      queue: 'Workflow Queue',
      workbench: 'Review & Ambiguity',
      history: 'Versions & Audit',
      policy: 'Ownership & Policy',
      intake: 'New Draft & Privacy',
    }),
    printOn: 'Exit Compact Print View',
    printOff: 'Compact Print View',
    resetLocal: 'Reset Local Practice Data',
  }),
  hi: Object.freeze({
    eyebrow: 'नागरिक शासन · मुद्दा #7509',
    title: 'नागरिक सेवा सामग्री स्वामित्व एवं बहु-समीक्षा प्रकाशन कार्यप्रवाह',
    subtitle:
      'नागरिक मार्गदर्शन का स्वामित्व, आधिकारिक स्रोत सत्यापन, स्वतंत्र बहु-समीक्षा, अस्पष्टता रोक (होल्ड), संस्करण इतिहास और सुरक्षित प्रकाशन — केवल सूचनात्मक सहायता, कोई आधिकारिक निर्णय या आवेदन नहीं।',
    bannerHeading: 'केवल सूचनात्मक मार्गदर्शन — आधिकारिक निर्णय या आवेदन नहीं',
    bannerBody:
      'यह कार्यक्षेत्र सामग्री की गुणवत्ता, स्वामित्व और बहु-समीक्षा अनुमोदन का प्रबंधन करता है। यह कोई सरकारी आवेदन जमा नहीं करता और न ही पासवर्ड, OTP या संवेदनशील नागरिक दस्तावेज़ मांगता है।',
    offlineNotice:
      'आप वर्तमान में ऑफ़लाइन हैं। आप स्थानीय रिकॉर्ड देख और अभ्यास समीक्षा कर सकते हैं; बाहरी आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'सामग्री स्वामित्व कार्यप्रवाह लोड हो रहा है',
    loadingMessage: 'भूमिकाएँ, स्रोत प्रमाण और समीक्षा सूची तैयार की जा रही है...',
    errorTitle: 'सामग्री स्वामित्व कार्यप्रवाह लोड नहीं हो सका',
    errorMessage: 'डेटा पढ़ने में त्रुटि आई। पुनः प्रयास करें।',
    tabs: Object.freeze({
      queue: 'कार्यप्रवाह सूची',
      workbench: 'समीक्षा व अस्पष्टता',
      history: 'संस्करण व ऑडिट',
      policy: 'स्वामित्व व नीति',
      intake: 'नया मसौदा व गोपनीयता',
    }),
    printOn: 'प्रिंट दृश्य बंद करें',
    printOff: 'सरल प्रिंट दृश्य',
    resetLocal: 'स्थानीय अभ्यास डेटा रीसेट करें',
  }),
});
