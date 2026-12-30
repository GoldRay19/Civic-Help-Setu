/**
 * @file translations.js
 * @description English and Hindi UI copy for Issue #6916:
 * Groundwater Extraction Permission and Borewell Compliance Guide.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main guide content',
    eyebrow: 'Civic Information & Preparation Guide',
    badge: 'Information Aid Only',
    title: 'Groundwater Extraction Permission & Borewell Compliance Guide',
    subtitle:
      'Identify central, state, district, and local-body authorities, check source freshness and rule overlaps, prepare documents privately, understand process stages, and locate safe escalation routes.',
    nonAffiliationTitle: 'Not a government service or legal approval',
    nonAffiliationBody:
      'Civic Help Setu is an independent information and navigation aid. It does not issue groundwater NOCs, register borewells, verify legality, determine domestic exemptions, dispatch emergencies, or guarantee any outcome. Always confirm current rules on official .gov.in / .nic.in portals.',
    emergencyTitle: 'Safety & emergency notice',
    emergencyBody:
      'For an open, uncovered, collapsing, or abandoned borewell hazard (or acute contamination), keep people away and call 112 immediately, then alert the District Collector or local body.',
    offlineTitle: 'Offline mode active',
    offlineBody:
      'You are viewing bundled reference rules offline. External .gov.in / .nic.in links require an internet connection and may have updated since the listed last-verified date.',
    storageLabel: 'Save draft on this device (optional, local only)',
    storageMemoryNote: 'Session memory only — nothing is saved in browser storage or sent to servers.',
    storageLocalNote: 'Saved locally on this device only — zero network uploads.',
    clearDataBtn: 'Clear local data',
    clearConfirmMsg: 'Cleared local draft, notes, and private correction drafts.',
    compactBtn: 'Compact view',
    normalBtn: 'Standard view',
    loadingTitle: 'Loading compliance guide',
    loadingMessage: 'Preparing offline-ready groundwater authority rules and freshness checks...',
    errorTitle: 'Could not load compliance guide',
    errorMessage:
      'Something interrupted initialization of the local rules catalog. Retry below or check official government portals directly.',
    retryBtn: 'Retry',
    tabs: {
      workflow: 'Guided Flow',
      checklist: 'Documents & Draft',
      statuses: 'Status Meanings',
      sources: 'Source Registry',
      escalation: 'Escalation & Report',
    },
  },
  hi: {
    skipLink: 'मुख्य मार्गदर्शिका सामग्री पर जाएँ',
    eyebrow: 'नागरिक जानकारी और तैयारी मार्गदर्शिका',
    badge: 'केवल जानकारी हेतु',
    title: 'भूजल निकासी अनुमति एवं बोरवेल अनुपालन मार्गदर्शिका',
    subtitle:
      'केंद्रीय, राज्य, जिला और स्थानीय निकाय प्राधिकरणों की पहचान करें, स्रोत की अद्यतन स्थिति और नियमों के टकराव की जाँच करें, गोपनीय रूप से दस्तावेज़ तैयार करें और सुरक्षित शिकायत विकल्प जानें।',
    nonAffiliationTitle: 'यह कोई सरकारी सेवा या कानूनी अनुमति नहीं है',
    nonAffiliationBody:
      'Civic Help Setu एक स्वतंत्र सूचना और मार्गदर्शन उपकरण है। यह भूजल NOC जारी नहीं करता, बोरवेल पंजीकृत नहीं करता, कानूनी पात्रता या छूट तय नहीं करता और न ही किसी परिणाम की गारंटी देता है। अंतिम नियम हमेशा आधिकारिक .gov.in / .nic.in पोर्टल पर जाँचें।',
    emergencyTitle: 'सुरक्षा एवं आपातकालीन सूचना',
    emergencyBody:
      'खुले, असुरक्षित या बंद पड़े बोरवेल के खतरे (या गंभीर जल प्रदूषण) में लोगों को दूर रखें और तुरंत 112 पर कॉल करें, फिर जिला कलेक्टर या स्थानीय निकाय को सूचित करें।',
    offlineTitle: 'ऑफ़लाइन मोड सक्रिय',
    offlineBody:
      'आप ऑफ़लाइन संदर्भ नियम देख रहे हैं। आधिकारिक .gov.in / .nic.in लिंक खोलने के लिए इंटरनेट आवश्यक है और नियमों में अंतिम सत्यापन तिथि के बाद बदलाव हो सकता है।',
    storageLabel: 'ड्राफ़्ट केवल इसी डिवाइस पर सहेजें (वैकल्पिक)',
    storageMemoryNote: 'केवल सत्र मेमोरी — ब्राउज़र या सर्वर पर कुछ भी सहेजा नहीं जा रहा।',
    storageLocalNote: 'केवल इस डिवाइस पर स्थानीय रूप से सहेजा गया — कोई नेटवर्क अपलोड नहीं।',
    clearDataBtn: 'स्थानीय डेटा हटाएँ',
    clearConfirmMsg: 'स्थानीय ड्राफ़्ट, नोट्स और सुधार ड्राफ़्ट साफ़ कर दिए गए हैं।',
    compactBtn: 'संक्षिप्त दृश्य',
    normalBtn: 'सामान्य दृश्य',
    loadingTitle: 'मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'ऑफ़लाइन भूजल नियम और स्रोत अद्यतन जाँच तैयार की जा रही है...',
    errorTitle: 'मार्गदर्शिका लोड नहीं हो सकी',
    errorMessage:
      'स्थानीय नियम कैटलॉग प्रारंभ करने में समस्या आई। कृपया पुनः प्रयास करें या आधिकारिक सरकारी पोर्टल देखें।',
    retryBtn: 'पुनः प्रयास करें',
    tabs: {
      workflow: 'मार्गदर्शित प्रवाह',
      checklist: 'दस्तावेज़ और ड्राफ़्ट',
      statuses: 'स्थिति का अर्थ',
      sources: 'स्रोत रजिस्टर',
      escalation: 'शिकायत और सुधार',
    },
  },
});
