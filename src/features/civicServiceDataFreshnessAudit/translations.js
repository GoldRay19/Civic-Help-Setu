export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Admin Data Quality & Verification Guide',
    title: 'Civic Service Data Freshness and Official Source Audit Dashboard',
    subtitle:
      'Review official source URLs, last-verified dates, recorded broken links, conflicting eligibility details, stale guidance, evidence snapshots, and citizen-facing warning notices across jurisdictions.',
    disclaimerTitle: 'Independent Informational Platform — Not a Government Service or Live Monitor',
    disclaimerBody:
      'Civic Help Setu is an independent informational platform. It has no government affiliation and does not guarantee application or audit outcomes. No live link crawling, automated government API sync, or central backend review is active in this workspace. All link checks and snapshots shown here are illustrative recorded snapshots or local browser notes saved on your device.',
    offlineBanner:
      'You are currently offline. Cached illustrative audit records remain readable and local review notes stay in this browser tab until you are back online.',
    storageResetLabel: 'Clear local audit data',
    compactPrintLabel: 'Compact print view',
    exportJsonLabel: 'Export safe JSON',
    tabs: {
      overview: 'Overview & Routing',
      queue: 'Review Queue',
      conflicts: 'Conflicts & Stale',
      snapshots: 'Evidence Snapshots',
      checklists: 'Checklists & Warnings',
      sources: 'Sources & Follow-Up',
    },
    labels: {
      jurisdiction: 'Jurisdiction',
      service: 'Civic service',
      referenceDate: 'Audit reference date',
      statusFilter: 'Status filter',
      search: 'Search rules, URLs, or authorities',
      noLiveStatus: 'Snapshot status only — no live crawl',
      missingValue: 'Not verified / missing from official source',
      localOnlyNotice: 'Stored locally in this browser only — not transmitted to any server.',
    },
    loading: {
      title: 'Loading freshness audit workspace',
      message: 'Preparing jurisdiction-aware source audit records and review queue...',
    },
    error: {
      title: 'Unable to load freshness audit catalog',
      message: 'The audit dataset could not be initialized in this session. Retry to reload the bundled illustrative records.',
    },
  },
  hi: {
    eyebrow: 'प्रशासनिक डेटा गुणवत्ता और सत्यापन मार्गदर्शिका',
    title: 'नागरिक सेवा डेटा ताज़गी और आधिकारिक स्रोत ऑडिट डैशबोर्ड',
    subtitle:
      'विभिन्न अधिकार क्षेत्रों में आधिकारिक स्रोत URL, अंतिम सत्यापन तिथियों, दर्ज टूटे लिंक, परस्पर विरोधी पात्रता विवरण, पुराने मार्गदर्शन, साक्ष्य स्नैपशॉट और नागरिक चेतावनियों की समीक्षा करें।',
    disclaimerTitle: 'स्वतंत्र सूचनात्मक मंच — सरकारी सेवा या लाइव मॉनिटर नहीं',
    disclaimerBody:
      'Civic Help Setu एक स्वतंत्र सूचनात्मक मंच है। इसका किसी सरकारी विभाग से संबंध नहीं है और यह किसी परिणाम की गारंटी नहीं देता। इस कार्यस्थान में कोई लाइव लिंक क्रॉलिंग या स्वचालित सरकारी API सिंक सक्रिय नहीं है। यहां दिखाए गए लिंक जांच और स्नैपशॉट केवल उदाहरण के रूप में दर्ज रिकॉर्ड या आपके ब्राउज़र में स्थानीय नोट्स हैं।',
    offlineBanner:
      'आप वर्तमान में ऑफ़लाइन हैं। सहेजे गए उदाहरण ऑडिट रिकॉर्ड पढ़ने योग्य रहेंगे और स्थानीय समीक्षा नोट्स इस ब्राउज़र में सुरक्षित रहेंगे।',
    storageResetLabel: 'स्थानीय ऑडिट डेटा साफ़ करें',
    compactPrintLabel: 'संकुचित प्रिंट दृश्य',
    exportJsonLabel: 'सुरक्षित JSON निर्यात करें',
    tabs: {
      overview: 'सारांश और रूटिंग',
      queue: 'समीक्षा कतार',
      conflicts: 'विरोधाभास और पुराने रिकॉर्ड',
      snapshots: 'साक्ष्य स्नैपशॉट',
      checklists: 'चेकलिस्ट और चेतावनियां',
      sources: 'स्रोत और आगे के कदम',
    },
    labels: {
      jurisdiction: 'अधिकार क्षेत्र',
      service: 'नागरिक सेवा',
      referenceDate: 'ऑडिट संदर्भ तिथि',
      statusFilter: 'स्थिति फ़िल्टर',
      search: 'नियम, URL या प्राधिकरण खोजें',
      noLiveStatus: 'केवल स्नैपशॉट स्थिति — लाइव क्रॉल नहीं',
      missingValue: 'सत्यापित नहीं / आधिकारिक स्रोत में अनुपलब्ध',
      localOnlyNotice: 'केवल इस ब्राउज़र में स्थानीय रूप से सहेजा गया — किसी सर्वर पर नहीं भेजा जाता।',
    },
    loading: {
      title: 'डेटा ताज़गी ऑडिट कार्यस्थान लोड हो रहा है',
      message: 'अधिकार-क्षेत्र आधारित स्रोत रिकॉर्ड और समीक्षा कतार तैयार की जा रही है...',
    },
    error: {
      title: 'ऑडिट कैटलॉग लोड करने में असमर्थ',
      message: 'इस सत्र में ऑडिट डेटासेट प्रारंभ नहीं हो सका। उदाहरण रिकॉर्ड पुनः लोड करने के लिए दोबारा प्रयास करें।',
    },
  },
});
