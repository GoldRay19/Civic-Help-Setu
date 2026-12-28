/**
 * Plain-language UI strings for English (en) and Hindi (hi).
 * Safety warnings and official-source notices remain explicit in both languages.
 */

const EN = {
  eyebrow: 'Independent Civic Guide • Issue #7320',
  badge: 'Safety-first • Offline-ready • Local only',
  title: 'Wildlife Conflict Compensation & Forest Department Response Guide',
  subtitle:
    'State-aware civic guidance for prioritizing official responders, staying safe around wildlife, documenting damage without exposing sensitive data, and checking verified official compensation rules.',
  disclaimerTitle: 'Independent informational guide — not a government portal',
  disclaimerBody:
    'Civic Help Setu is not affiliated with any Forest Department or government agency. This tool does not dispatch responders, submit claims, guarantee compensation, or display live government case status. Keep all identity, bank, medical, and exact GPS details off this browser tool.',
  offlineBanner:
    'You appear to be offline. Bundled reference rules, safety triage, checklists, and locally saved notes continue working on this device. Official portal links require internet access.',
  freshnessPrefix: 'Catalog reference date:',
  tabs: {
    response: '1. Safety & Response',
    routing: '2. State Rules & Routing',
    evidence: '3. Evidence & Notes',
    compensation: '4. Process & Sources',
    glossary: '5. Plain Glossary',
  },
  stateControls: {
    ready: 'Guide view',
    loading: 'Preview loading state',
    empty: 'Preview empty notes',
    error: 'Preview error state',
  },
  languageLabel: 'Language',
  clearLocalBtn: 'Clear local data',
  clearConfirm: 'Local checklist ticks, incident notes, and correction drafts were cleared from this device.',
  storageFallback: 'Browser storage is unavailable; changes are kept only in temporary session memory.',
  corruptRecovery: 'Previously saved local data was unreadable and has been safely reset.',
  noLiveStatus: 'No live government status or dispatch integration',
};

const HI = {
  eyebrow: 'स्वतंत्र नागरिक मार्गदर्शिका • Issue #7320',
  badge: 'सुरक्षा-प्राथमिकता • ऑफ़लाइन-सक्षम • केवल स्थानीय',
  title: 'वन्यजीव संघर्ष मुआवज़ा एवं वन विभाग प्रतिक्रिया मार्गदर्शिका',
  subtitle:
    'अधिकृत वन विभाग/आपातकालीन प्रतिक्रिया को प्राथमिकता देने, सुरक्षित रहने, संवेदनशील जानकारी साझा किए बिना नुकसान का दस्तावेज़ीकरण करने और राज्य-वार आधिकारिक नियमों को जांचने के लिए नागरिक मार्गदर्शिका।',
  disclaimerTitle: 'स्वतंत्र सूचनात्मक मार्गदर्शिका — सरकारी पोर्टल नहीं',
  disclaimerBody:
    'Civic Help Setu किसी भी वन विभाग या सरकारी एजेंसी से संबद्ध नहीं है। यह टूल रेस्क्यू टीम नहीं भेजता, दावा जमा नहीं करता, मुआवज़े की गारंटी नहीं देता और लाइव केस स्थिति नहीं दिखाता। कृपया आधार, पैन, बैंक खाता, चिकित्सा निदान या सटीक GPS विवरण यहाँ दर्ज न करें।',
  offlineBanner:
    'आप ऑफ़लाइन दिखाई दे रहे हैं। सुरक्षा निर्देश, चेकलिस्ट और स्थानीय नोट्स इस डिवाइस पर काम करते रहेंगे। आधिकारिक सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
  freshnessPrefix: 'कैटलॉग संदर्भ तिथि:',
  tabs: {
    response: '1. सुरक्षा व प्रतिक्रिया',
    routing: '2. राज्य नियम व रूटिंग',
    evidence: '3. साक्ष्य व नोट्स',
    compensation: '4. प्रक्रिया व स्रोत',
    glossary: '5. सरल शब्दावली',
  },
  stateControls: {
    ready: 'गाइड दृश्य',
    loading: 'लोडिंग स्थिति देखें',
    empty: 'खाली नोट्स देखें',
    error: 'त्रुटि स्थिति देखें',
  },
  languageLabel: 'भाषा',
  clearLocalBtn: 'स्थानीय डेटा हटाएँ',
  clearConfirm: 'इस डिवाइस से स्थानीय चेकलिस्ट, नोट्स और सुधार ड्राफ़्ट हटा दिए गए हैं।',
  storageFallback: 'ब्राउज़र स्टोरेज उपलब्ध नहीं है; परिवर्तन केवल इस सत्र की मेमोरी में सुरक्षित हैं।',
  corruptRecovery: 'पहले से सहेजा गया स्थानीय डेटा पढ़ने योग्य नहीं था और सुरक्षित रूप से रीसेट कर दिया गया है।',
  noLiveStatus: 'कोई लाइव सरकारी स्थिति या डिस्पैच एकीकरण नहीं',
};

const DICTIONARIES = { en: EN, hi: HI };

export function getTranslations(lang = 'en') {
  return DICTIONARIES[lang] || EN;
}

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);
