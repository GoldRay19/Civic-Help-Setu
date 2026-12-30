/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy for Issue #6925 workspace
 * chrome, safety disclaimers, navigation tabs, and storage controls.
 * Jurisdiction profiles, source caveats, and sample labels remain English-only
 * for accurate statutory naming and are noted transparently.
 */

const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    title: 'Street Lighting Failure Mapping & Ward-Level Repair SLA Monitor',
    subtitle:
      'Jurisdiction-aware navigation across central, state, district, and local-body street lighting teams, with non-personal pole/corridor SLA tracking and verified official sources.',
    scopeBadge: 'Information & Navigation Aid Only',
    notGovtNoticeTitle: 'Not a government service or live complaint portal',
    notGovtNoticeBody:
      'Civic Help Setu does not dispatch repair crews, lodge official grievances, verify municipal ownership, or guarantee repair outcomes. Always submit complaints on the official portal or helpline listed below.',
    emergencyTitle: 'Immediate electrical hazard?',
    emergencyBody:
      'Stay clear of hanging wires, sparking junction boxes, leaning poles, or waterlogged energised poles. Call 112 (ERSS) and your local DISCOM fault helpline (1912 where active) immediately.',
    offlineTitle: 'Offline mode active',
    offlineBody:
      'External government portal links may not open without internet. Local routing rules, checklists, failure-map notes, and saved tracker records remain usable on this device.',
    loadingTitle: 'Loading street lighting jurisdiction guide...',
    loadingBody: 'Preparing authority routing rules, source freshness checks, and local workspace state.',
    errorTitle: 'Unable to display the guide right now',
    errorBody:
      'A display error interrupted this workspace. Retry to reload local rules without losing saved notes.',
    retryBtn: 'Retry loading guide',
    langToggleLabel: 'हिन्दी (UI)',
    compactOn: 'Exit Compact / Print View',
    compactOff: 'Compact / Print View',
    storageLocal: 'Saved locally in this browser only',
    storageMemory: 'Session-only memory storage (localStorage unavailable)',
    clearDataBtn: 'Clear Local Data',
    clearDataDone: 'Cleared all local checklist ticks, pole observations, and tracker notes.',
    bilingualNote:
      'Language note: Workspace chrome switches to Hindi; detailed statutory titles, portal caveats, and checklist items remain in English to preserve official naming.',
    tabs: {
      planner: '1. Guided Routing & SLA',
      map: '2. Failure Map & SLA Monitor',
      documents: '3. Checklist & Lifecycle',
      sources: '4. Official Sources',
      tracker: '5. Tracker & Corrections',
    },
  },
  hi: {
    skipLink: 'मुख्य कार्यप्रवाह सामग्री पर जाएँ',
    title: 'स्ट्रीट लाइटिंग खराबी मैपिंग एवं वार्ड-स्तरीय मरम्मत SLA मॉनिटर',
    subtitle:
      'केंद्र, राज्य, जिला और स्थानीय निकाय की स्ट्रीट लाइटिंग इकाइयों की पहचान, गैर-व्यक्तिगत पोल/कॉरिडोर SLA ट्रैकिंग और सत्यापित आधिकारिक स्रोतों के साथ नागरिक मार्गदर्शक।',
    scopeBadge: 'केवल सूचना एवं मार्गदर्शन सहायता',
    notGovtNoticeTitle: 'यह सरकारी सेवा या लाइव शिकायत पोर्टल नहीं है',
    notGovtNoticeBody:
      'Civic Help Setu न तो मरम्मत दल भेजता है, न आधिकारिक शिकायत दर्ज करता है, न स्वामित्व प्रमाणित करता है और न ही मरम्मत की गारंटी देता है। शिकायत हमेशा नीचे दिए गए आधिकारिक पोर्टल या हेल्पलाइन पर ही दर्ज करें।',
    emergencyTitle: 'तत्काल विद्युत खतरा है?',
    emergencyBody:
      'लटकते तारों, स्पार्किंग जंक्शन बॉक्स, झुके पोल या पानी भरे बिजली पोल से दूर रहें। तुरंत 112 (ERSS) और जहाँ सक्रिय हो वहाँ स्थानीय DISCOM हेल्पलाइन 1912 पर कॉल करें।',
    offlineTitle: 'ऑफ़लाइन मोड सक्रिय',
    offlineBody:
      'इंटरनेट के बिना बाहरी सरकारी लिंक नहीं खुल सकते। स्थानीय मार्गदर्शक नियम, चेकलिस्ट, मैप नोट्स और सहेजे गए ट्रैकर रिकॉर्ड इस डिवाइस पर उपलब्ध हैं।',
    loadingTitle: 'स्ट्रीट लाइटिंग क्षेत्राधिकार गाइड लोड हो रहा है...',
    loadingBody: 'प्राधिकरण नियम, स्रोत ताज़गी जाँच और स्थानीय कार्यक्षेत्र तैयार किया जा रहा है।',
    errorTitle: 'अभी यह गाइड प्रदर्शित नहीं हो सका',
    errorBody:
      'अस्थायी त्रुटि के कारण कार्यक्षेत्र रुक गया। सहेजे गए नोट्स खोए बिना फिर से प्रयास करें।',
    retryBtn: 'फिर से लोड करें',
    langToggleLabel: 'English (UI)',
    compactOn: 'सामान्य दृश्य पर लौटें',
    compactOff: 'संक्षिप्त / प्रिंट दृश्य',
    storageLocal: 'केवल इस ब्राउज़र में स्थानीय रूप से सहेजा गया',
    storageMemory: 'केवल वर्तमान सत्र की मेमोरी में (localStorage अनुपलब्ध)',
    clearDataBtn: 'स्थानीय डेटा साफ़ करें',
    clearDataDone: 'सभी स्थानीय चेकलिस्ट टिक, पोल अवलोकन और ट्रैकर नोट्स हटा दिए गए।',
    bilingualNote:
      'भाषा टिप्पणी: मुख्य नियंत्रण हिन्दी में हैं; सटीक आधिकारिक नाम बनाए रखने के लिए विस्तृत अधिनियम शीर्षक, पोर्टल चेतावनियाँ और चेकलिस्ट अंग्रेज़ी में हैं।',
    tabs: {
      planner: '1. प्राधिकरण एवं SLA मार्गदर्शन',
      map: '2. खराबी मैप व SLA मॉनिटर',
      documents: '3. चेकलिस्ट एवं प्रक्रिया चरण',
      sources: '4. आधिकारिक स्रोत',
      tracker: '5. ट्रैकर एवं सुधार सुझाव',
    },
  },
});

export function getUiCopy(language = 'en') {
  return language === 'hi' ? UI_COPY.hi : UI_COPY.en;
}
