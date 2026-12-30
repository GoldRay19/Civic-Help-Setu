/**
 * @file translations.js
 * @description English and Hindi UI chrome copy for Issue #6893.
 * Statutory names, URLs, and legal terms stay faithful to official records.
 */

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    badgeIndependent: 'Information & Navigation Aid Only — Not a Government Portal',
    title: 'Land Record Mutation, Inheritance and Appeal Workflow Navigator',
    subtitle:
      'Find the relevant central, state, district, or local-body authority, check official-source freshness and known portal conflicts, prepare non-sensitive documents, and understand revenue-appeal vs civil-court escalation.',
    disclaimerLead: 'Important scope notice:',
    disclaimerBody:
      'Civic Help Setu does NOT accept applications, decide mutations, grant approvals, provide legal determinations, guarantee eligibility/outcomes, or dispatch emergency help. Revenue mutation entries are fiscal records and do not by themselves prove conclusive legal title.',
    languageToggleLabel: 'Language',
    loadingText: 'Loading jurisdiction rules and official-source metadata…',
    offlineBanner:
      'You are offline. The built-in workflow guide, terminology reference, and local checklist remain available, but external .gov.in / .nic.in links and live portal status checks require an internet connection.',
    onlineRestored: 'Connection restored. You can verify official government links directly.',
    tabs: {
      navigator: 'Guided Navigator',
      documents: 'Documents & Checklist',
      authorities: 'Authorities & Terms',
      sources: 'Sources & Freshness',
      correction: 'Report Correction',
      privacy: 'Privacy & Local Notes',
    },
    errorBoundaryTitle: 'Something went wrong in this guide',
    errorBoundaryBody:
      'A rendering error interrupted the workflow panel. No personal data was transmitted. You can reset the view below.',
    errorBoundaryReset: 'Reload workflow view',
  },
  hi: {
    skipLink: 'मुख्य वर्कफ़्लो सामग्री पर जाएं',
    badgeIndependent: 'केवल सूचना एवं मार्गदर्शन सहायक — सरकारी पोर्टल नहीं',
    title: 'भूमि अभिलेख नामांतरण, उत्तराधिकार और अपील वर्कफ़्लो मार्गदर्शक',
    subtitle:
      'केंद्र, राज्य, जिला या स्थानीय निकाय के उपयुक्त कार्यालय की पहचान करें, आधिकारिक स्रोतों की अद्यतन स्थिति और पोर्टल अंतर देखें, दस्तावेज़ तैयार करें और राजस्व अपील बनाम दीवानी न्यायालय मार्ग समझें।',
    disclaimerLead: 'महत्वपूर्ण कार्यक्षेत्र सूचना:',
    disclaimerBody:
      'Civic Help Setu न तो आवेदन स्वीकार करता है, न नामांतरण स्वीकृत/अस्वीकृत करता है, न कानूनी निर्णय देता है और न ही पात्रता या परिणाम की गारंटी देता है। राजस्व नामांतरण वित्तीय रिकॉर्ड है और अकेले अंतिम कानूनी स्वामित्व प्रमाणित नहीं करता।',
    languageToggleLabel: 'भाषा',
    loadingText: 'क्षेत्राधिकार नियम और आधिकारिक स्रोत मेटाडेटा लोड हो रहे हैं…',
    offlineBanner:
      'आप ऑफ़लाइन हैं। मार्गदर्शिका, शब्दावली और स्थानीय चेकलिस्ट उपलब्ध हैं, लेकिन बाहरी .gov.in / .nic.in लिंक देखने के लिए इंटरनेट आवश्यक है।',
    onlineRestored: 'इंटरनेट कनेक्शन पुनः जुड़ गया। अब आधिकारिक पोर्टल लिंक सत्यापित किए जा सकते हैं।',
    tabs: {
      navigator: 'मार्गदर्शित वर्कफ़्लो',
      documents: 'दस्तावेज़ एवं चेकलिस्ट',
      authorities: 'प्राधिकरण एवं शब्दावली',
      sources: 'स्रोत एवं अद्यतन स्थिति',
      correction: 'त्रुटि रिपोर्ट',
      privacy: 'गोपनीयता एवं स्थानीय नोट्स',
    },
    errorBoundaryTitle: 'इस मार्गदर्शक में कोई तकनीकी त्रुटि आई',
    errorBoundaryBody:
      'पैनल दिखाते समय त्रुटि हुई। कोई भी व्यक्तिगत डेटा सर्वर पर नहीं भेजा गया। आप नीचे से दृश्य रीसेट कर सकते हैं।',
    errorBoundaryReset: 'वर्कफ़्लो पुनः लोड करें',
  },
});

export function getUiCopy(lang) {
  return lang === 'hi' ? UI_COPY.hi : UI_COPY.en;
}
