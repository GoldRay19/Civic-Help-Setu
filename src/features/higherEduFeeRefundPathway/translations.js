/**
 * Plain-language UI translations (English and Hindi) for the
 * Higher Education Fee Refund & Institutional Grievance Pathway (#7497).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Higher Education · Citizen Workflow',
    title: 'Higher Education Fee Refund & Institutional Grievance Pathway',
    subtitle:
      'Traceable, privacy-safe planning tool for admission withdrawal refunds, caution deposits, withheld certificates, scholarship adjustments, and institutional grievance escalations across UGC, AICTE, and state jurisdictions.',
    skipToMain: 'Skip to main workflow content',
    informationalBannerTitle: 'Informational Guidance Only — Not an Official Decision',
    informationalBannerBody:
      'Rules, cutoff dates, and refund notices vary by regulator, academic session, and institution. Unverified or missing sources are flagged explicitly and never shown as confirmed facts.',
    privacyBannerTitle: 'Privacy-by-Design — Local Browser Storage Only',
    privacyBannerBody:
      'Do not enter Aadhaar, PAN, bank account numbers, OTPs, passwords, or real roll numbers. Free-text entries are checked for blocked secrets and auto-redacted for common personal identifiers.',
    offlineBanner:
      'You are currently offline. Local drafts, checklists, and unverified community notes remain available in this browser.',
    roleLabel: 'Simulated Role',
    storageLabel: 'Storage',
    compactPrint: 'Compact print',
    exitCompactPrint: 'Exit compact print',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    resetDemo: 'Reset demo data',
    tabs: {
      queue: 'Case Queue',
      review: 'Pathway & Review',
      sources: 'Sources & Config',
      community: 'Community Reports (Unverified)',
      versions: 'Versions & RACI',
      intake: 'New Draft (Privacy)',
    },
    metrics: {
      totalCases: 'Active local cases',
      openHolds: 'Open ambiguity holds',
      uncertainCases: 'Needs verification / conflict',
      escalationReady: 'Escalation ready',
      flaggedSources: 'Stale / conflicting / missing sources',
      communityCount: 'Unverified community reports',
    },
  },
  hi: {
    eyebrow: 'उच्च शिक्षा · नागरिक कार्यप्रवाह',
    title: 'उच्च शिक्षा शुल्क वापसी और संस्थागत शिकायत मार्ग',
    subtitle:
      'प्रवेश वापसी शुल्क रिफंड, कॉशन डिपॉज़िट, रोके गए मूल प्रमाणपत्र, छात्रवृत्ति समायोजन और UGC/AICTE/राज्य शिकायत निवारण के लिए गोपनीयता-सुरक्षित योजना उपकरण।',
    skipToMain: 'मुख्य सामग्री पर जाएँ',
    informationalBannerTitle: 'केवल सूचनात्मक मार्गदर्शन — आधिकारिक निर्णय नहीं',
    informationalBannerBody:
      'नियम, अंतिम तिथियाँ और रिफंड परिपत्र नियामक, शैक्षणिक सत्र और संस्थान के अनुसार बदलते हैं। अपुष्ट या अनुपलब्ध स्रोत कभी भी पुष्ट तथ्य के रूप में नहीं दिखाए जाते।',
    privacyBannerTitle: 'गोपनीयता-प्रथम — केवल स्थानीय ब्राउज़र स्टोरेज',
    privacyBannerBody:
      'आधार, पैन, बैंक खाता संख्या, OTP, पासवर्ड या वास्तविक रोल नंबर दर्ज न करें। व्यक्तिगत पहचानकर्ता स्वतः छिपाए जाते हैं।',
    offlineBanner:
      'आप अभी ऑफ़लाइन हैं। स्थानीय ड्राफ़्ट और चेकलिस्ट इस ब्राउज़र में उपलब्ध रहते हैं।',
    roleLabel: 'सिम्युलेटेड भूमिका',
    storageLabel: 'स्टोरेज',
    compactPrint: 'प्रिंट दृश्य',
    exitCompactPrint: 'प्रिंट दृश्य बंद करें',
    exportJson: 'JSON निर्यात',
    exportCsv: 'CSV निर्यात',
    resetDemo: 'डेमो डेटा रीसेट',
    tabs: {
      queue: 'केस सूची',
      review: 'मार्ग और समीक्षा',
      sources: 'स्रोत और सेटिंग',
      community: 'सामुदायिक रिपोर्ट (अपुष्ट)',
      versions: 'संस्करण और RACI',
      intake: 'नया ड्राफ़्ट (गोपनीयता)',
    },
    metrics: {
      totalCases: 'सक्रिय स्थानीय केस',
      openHolds: 'लंबित अस्पष्टता रोक',
      uncertainCases: 'सत्यापन आवश्यक / विरोधाभास',
      escalationReady: 'उच्च स्तर हेतु तैयार',
      flaggedSources: 'पुराने / विरोधाभासी / अनुपलब्ध स्रोत',
      communityCount: 'अपुष्ट सामुदायिक रिपोर्ट',
    },
  },
});
