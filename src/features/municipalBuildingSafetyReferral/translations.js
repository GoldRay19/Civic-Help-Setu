/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy for Issue #6927:
 * Municipal Building Safety Complaint and Structural Risk Referral.
 */

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    title: 'Municipal Building Safety Complaint & Structural Risk Referral',
    subtitle:
      'Jurisdiction-aware guidance across central standards, state municipal acts, district disaster/legal safeguards, and local-body engineering desks.',
    nonGovBanner:
      'Information and navigation aid only. Civic Help Setu is not a government service, structural engineering assessment, legal determination, or emergency dispatch system, and does not guarantee any outcome.',
    offlineBanner:
      'Offline mode active: rules, checklists, and local notes stay available in your browser. Verify live official portals once connectivity returns.',
    loadingTitle: 'Loading building safety workflow...',
    loadingBody: 'Preparing jurisdiction profiles, checklist items, and source freshness metadata.',
    errorTitle: 'Unable to load building safety guidance',
    errorBody:
      'A temporary loading error occurred. Retry to reload the local ruleset. For active structural danger, call 112 directly.',
    retryButton: 'Retry loading',
    langLabel: 'Language',
    compactToggle: 'Compact / Print View',
    clearDataBtn: 'Clear Local Data',
    clearDataDone: 'All local checklist ticks and tracker notes cleared.',
    storageLabelLocal: 'Local browser storage active (never uploaded)',
    storageLabelMemory: 'In-memory session mode (storage unavailable)',
    tabs: {
      planner: '1. Guided Referral',
      documents: '2. Checklist & Privacy',
      stages: '3. Stages & Statuses',
      sources: '4. Official Sources',
      tracker: '5. Tracker & Feedback',
    },
    emergencyNote:
      'Immediate hazard (tilting, falling debris, loud cracks)? Move to a safe open area and call 112 / Fire & Rescue directly. This tool cannot dispatch help.',
    footerScope:
      'Disclaimer: Static reference snapshot only. Always confirm active municipal notices, section numbers, and structural safety advice with the competent local authority or a licensed structural engineer.',
  },
  hi: {
    skipLink: 'मुख्य कार्यप्रवाह सामग्री पर जाएँ',
    title: 'नगरपालिका भवन सुरक्षा शिकायत और संरचनात्मक जोखिम मार्गदर्शन',
    subtitle:
      'केंद्रीय मानकों, राज्य नगरपालिका अधिनियमों, जिला आपदा/विधिक सुरक्षा और स्थानीय निकाय इंजीनियरिंग कार्यालयों के लिए क्षेत्राधिकार-आधारित सहायता।',
    nonGovBanner:
      'यह केवल सूचना और मार्गदर्शन सहायता है। सिविक हेल्प सेतु कोई सरकारी सेवा, संरचनात्मक इंजीनियरिंग जांच, कानूनी निर्णय या आपातकालीन डिस्पैच प्रणाली नहीं है, और न ही किसी परिणाम की गारंटी देता है।',
    offlineBanner:
      'ऑफ़लाइन मोड सक्रिय: नियम, चेकलिस्ट और स्थानीय नोट्स आपके ब्राउज़र में उपलब्ध रहते हैं। इंटरनेट लौटने पर आधिकारिक पोर्टल की पुष्टि करें।',
    loadingTitle: 'भवन सुरक्षा मार्गदर्शन लोड हो रहा है...',
    loadingBody: 'क्षेत्राधिकार प्रोफ़ाइल, दस्तावेज़ सूची और स्रोत ताज़गी जानकारी तैयार की जा रही है।',
    errorTitle: 'भवन सुरक्षा मार्गदर्शन लोड नहीं हो सका',
    errorBody:
      'अस्थायी त्रुटि हुई। पुनः प्रयास करें। तत्काल भवन गिरने के खतरे में सीधे 112 पर कॉल करें।',
    retryButton: 'पुनः लोड करें',
    langLabel: 'भाषा',
    compactToggle: 'कॉम्पैक्ट / प्रिंट दृश्य',
    clearDataBtn: 'स्थानीय डेटा साफ़ करें',
    clearDataDone: 'सभी स्थानीय चेकलिस्ट और ट्रैकर नोट्स हटा दिए गए।',
    storageLabelLocal: 'स्थानीय ब्राउज़र संग्रह सक्रिय (कहीं अपलोड नहीं होता)',
    storageLabelMemory: 'सत्र मेमोरी मोड (स्टोरेज अनुपलब्ध)',
    tabs: {
      planner: '1. मार्गदर्शन',
      documents: '2. चेकलिस्ट और गोपनीयता',
      stages: '3. चरण और स्थितियाँ',
      sources: '4. आधिकारिक स्रोत',
      tracker: '5. ट्रैकर और सुधार',
    },
    emergencyNote:
      'तत्काल खतरा (इमारत झुकना, मलबा गिरना, तेज़ दरार की आवाज़)? तुरंत सुरक्षित खुले स्थान पर जाएँ और सीधे 112 / फायर ब्रिगेड को कॉल करें।',
    footerScope:
      'अस्वीकरण: यह केवल संदर्भ स्नैपशॉट है। वर्तमान नोटिस, धारा और सुरक्षा निर्णय की पुष्टि स्थानीय निकाय या पंजीकृत संरचनात्मक इंजीनियर से करें।',
  },
});

export function getUiCopy(language = 'en') {
  return language === 'hi' ? UI_COPY.hi : UI_COPY.en;
}
