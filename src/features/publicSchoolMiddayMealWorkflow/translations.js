/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the
 * Public School Midday Meal Quality and Grievance Workflow (#7330).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

const COPY = {
  en: {
    eyebrow: 'PM POSHAN · Independent Civic Guide',
    badge: 'Child-Identity Safe',
    title: 'Public School Midday Meal Quality and Grievance Workflow',
    subtitle:
      'Plain-language, jurisdiction-aware guide for reporting meal quality, irregular provision, kitchen hygiene, and inclusion barriers through school, local, state, and central channels — protecting children’s identities at every step.',
    independentBanner:
      'Independent informational platform — NOT affiliated with any government department. No complaints are submitted here, no live meal status is shown, and no outcomes are guaranteed.',
    emergencyTitle: 'Immediate Health or Safety Emergency?',
    emergencyBody:
      'If any child shows acute illness after eating (vomiting, severe pain, fever, allergic reaction) or faces immediate physical danger, call 112 / 108 first before using any portal checklist.',
    languageLabel: 'Language',
    simulateLabel: 'View state preview',
    tabs: {
      route: 'Routing',
      checklist: 'Evidence Checklist',
      followUp: 'Follow-Up & Draft',
      sources: 'Official Sources',
      safety: 'Child Safety',
      glossary: 'Glossary',
      correction: 'Flag Data Issue',
    },
    controlsTitle: 'Configure your scenario',
    stateLabel: 'State / UT',
    schoolTypeLabel: 'School management type',
    concernLabel: 'Primary concern',
    suspectedIllnessLabel: 'Suspected acute illness or contamination risk (prioritises 112 / 108 & FSSAI)',
    retaliationConcernLabel: 'Concern about retaliation or identifying a specific child (enables anonymity tips)',
    routeSummaryTitle: 'Recommended oversight route',
    authorityChainLabel: 'Local escalation chain',
    feeLabel: 'Fee guidance',
    timelineLabel: 'Timeline guidance',
    sourcesLinkedLabel: 'Official sources linked',
    noLiveDataNote:
      'No live school meal or inspection feed is connected. Always confirm the dated school notice board and local serving calendar.',
    loadingTitle: 'Loading midday meal workflow',
    loadingMessage: 'Preparing jurisdiction-aware routing rules and verified official references…',
    emptyTitle: 'No matching sources found',
    emptyMessage: 'Try clearing the search query or selecting a different status filter.',
    emptyAction: 'Reset filters',
    errorTitle: 'Could not load workflow view',
    errorMessage: 'A simulated or unexpected view error occurred. You can retry without losing bundled official references.',
    retryLabel: 'Retry',
    saveConsentLabel:
      'I understand drafts stay strictly on this device in browser localStorage (no child names, photos, or server uploads). Save my redacted draft locally.',
    saveDraftBtn: 'Save redacted draft locally',
    clearDraftBtn: 'Clear local draft & withdraw consent',
    exportTxtBtn: 'Download redacted summary (.txt)',
    exportJsonBtn: 'Download redacted summary (.json)',
    copySummaryBtn: 'Copy redacted summary',
    printBtn: 'Print checklist / summary',
  },
  hi: {
    eyebrow: 'पीएम पोषण · स्वतंत्र नागरिक मार्गदर्शिका',
    badge: 'बाल-पहचान सुरक्षित',
    title: 'सरकारी स्कूल मध्याह्न भोजन गुणवत्ता एवं शिकायत मार्गदर्शिका',
    subtitle:
      'भोजन गुणवत्ता, अनियमित आपूर्ति, स्वच्छता और समावेशन बाधाओं की रिपोर्ट करने के लिए स्कूल, स्थानीय, राज्य और केंद्रीय स्तर की स्पष्ट व अधिकार-क्षेत्र आधारित मार्गदर्शिका — हर चरण में बच्चों की पहचान सुरक्षित रखें।',
    independentBanner:
      'स्वतंत्र सूचनात्मक मंच — किसी भी सरकारी विभाग से संबद्ध नहीं। यहाँ से कोई शिकायत जमा नहीं होती, कोई लाइव स्थिति नहीं दिखती, और परिणाम की गारंटी नहीं है।',
    emergencyTitle: 'तत्काल स्वास्थ्य या सुरक्षा आपातकाल?',
    emergencyBody:
      'यदि किसी बच्चे को भोजन के बाद अचानक तबीयत खराब हो (उल्टी, तेज दर्द, बुखार, एलर्जी) या तुरंत खतरा हो, तो किसी भी पोर्टल से पहले 112 / 108 पर कॉल करें।',
    languageLabel: 'भाषा',
    simulateLabel: 'स्थिति पूर्वावलोकन',
    tabs: {
      route: 'मार्गदर्शन',
      checklist: 'साक्ष्य सूची',
      followUp: 'फॉलो-अप व ड्राफ्ट',
      sources: 'आधिकारिक स्रोत',
      safety: 'बाल सुरक्षा',
      glossary: 'शब्दावली',
      correction: 'डेटा सुधार सूचना',
    },
    controlsTitle: 'अपनी स्थिति चुनें',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    schoolTypeLabel: 'विद्यालय का प्रकार',
    concernLabel: 'मुख्य चिंता',
    suspectedIllnessLabel: 'तत्काल बीमारी या संदूषण का संदेह (112 / 108 व FSSAI को प्राथमिकता)',
    retaliationConcernLabel: 'प्रतिशोध या बच्चे की पहचान उजागर होने की चिंता (गोपनीयता सुझाव दिखाएँ)',
    routeSummaryTitle: 'अनुशंसित निगरानी मार्ग',
    authorityChainLabel: 'स्थानीय एस्केलेशन क्रम',
    feeLabel: 'शुल्क जानकारी',
    timelineLabel: 'समय-सीमा जानकारी',
    sourcesLinkedLabel: 'जुड़े आधिकारिक स्रोत',
    noLiveDataNote:
      'कोई लाइव स्कूल भोजन या निरीक्षण फ़ीड जुड़ा नहीं है। हमेशा विद्यालय सूचना-पट्ट पर दिनांकित मेनू और कैलेंडर जांचें।',
    loadingTitle: 'मध्याह्न भोजन मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'अधिकार-क्षेत्र आधारित नियम और सत्यापित आधिकारिक संदर्भ तैयार किए जा रहे हैं…',
    emptyTitle: 'कोई मेल खाने वाला स्रोत नहीं मिला',
    emptyMessage: 'खोज शब्द हटाकर या दूसरा स्थिति फ़िल्टर चुनकर फिर प्रयास करें।',
    emptyAction: 'फ़िल्टर रीसेट करें',
    errorTitle: 'दृश्य लोड नहीं हो सका',
    errorMessage: 'एक अस्थायी त्रुटि हुई। आप आधिकारिक संदर्भ खोए बिना पुनः प्रयास कर सकते हैं।',
    retryLabel: 'पुनः प्रयास करें',
    saveConsentLabel:
      'मैं समझता/समझती हूँ कि ड्राफ्ट केवल इस डिवाइस के ब्राउज़र localStorage में रहेगा (कोई नाम, फ़ोटो या सर्वर अपलोड नहीं)। संशोधित ड्राफ्ट सहेजें।',
    saveDraftBtn: 'संशोधित ड्राफ्ट स्थानीय रूप से सहेजें',
    clearDraftBtn: 'स्थानीय ड्राफ्ट हटाएँ व सहमति वापस लें',
    exportTxtBtn: 'संशोधित सारांश डाउनलोड करें (.txt)',
    exportJsonBtn: 'संशोधित सारांश डाउनलोड करें (.json)',
    copySummaryBtn: 'संशोधित सारांश कॉपी करें',
    printBtn: 'सूची / सारांश प्रिंट करें',
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
