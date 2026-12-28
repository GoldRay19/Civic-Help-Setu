/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the
 * Municipal Streetlight Outage and Electrical Hazard Escalation System (#7332).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    eyebrow: 'Civic Infrastructure & Safety Guide',
    title: 'Municipal Streetlight Outage and Electrical Hazard Escalation',
    subtitle:
      'Jurisdiction-aware reporting preparation for dark streets, repeated outages, exposed wiring, and hazardous poles — with agency routing, asset references, duplicate grouping, and privacy-safe local tracking.',
    disclaimerTitle: 'Independent Informational Platform — Not a Government Service',
    disclaimerBody:
      'Civic Help Setu is an independent informational and navigation aid. It is not affiliated with any municipality, DISCOM, highway authority, or emergency service, does not dispatch repair crews, does not show live complaint status, and cannot guarantee repair outcomes.',
    languageLabel: 'Language',
    offlineNotice:
      '[OFFLINE] You appear to be offline. Local guidance, routing rules, checklists, and duplicate-grouping previews remain available. External official links require internet access.',
    tabs: {
      route: '1. Route & Hazard Triage',
      assets: '2. Asset & Duplicates',
      evidence: '3. Evidence Checklist',
      tracker: '4. Local Status Tracker',
      escalation: '5. Escalation & Status Meanings',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdictionLabel: 'City / State / Jurisdiction',
      issueCategoryLabel: 'Issue type',
      roadOwnershipLabel: 'Road or asset ownership',
      assetRefLabel: 'Public asset reference (optional)',
      assetRefHint: 'Pole stencil, feeder box ID, or landmark code (e.g., W12-P04). Do not enter phone numbers, Aadhaar, or house numbers.',
      wardLabel: 'Ward / Zone (optional)',
      corridorLabel: 'Public corridor or landmark description',
      corridorPlaceholder: 'e.g., Market Link Road near bus stop crossing',
      priorFailuresLabel: 'Times previously reported / failed',
      simulateLoading: 'Preview loading state',
      simulateEmpty: 'Preview empty state',
      simulateError: 'Preview error state',
      resetView: 'Return to workflow',
    },
    privacy: {
      heading: 'Privacy & Consent-Gated Local Saving',
      consentLabel:
        'Allow saving my redacted draft notes and local status tracker in this browser only (localStorage). Nothing is sent anywhere.',
      saveBtn: 'Save locally (redacted)',
      clearBtn: 'Withdraw consent & clear saved data',
      exportTxtBtn: 'Export summary (.txt)',
      exportJsonBtn: 'Export summary (.json)',
      noConsentNote: 'Zero data is stored in localStorage until you check the consent box above.',
    },
    loadingTitle: 'Loading streetlight escalation guide',
    loadingMessage: 'Preparing local jurisdiction routing rules and official reference catalog...',
    emptyTitle: 'No matching source records',
    emptyMessage: 'No official or illustrative records match the selected filters. Adjust filters or return to the full catalog.',
    errorTitle: 'Unable to display local guide view',
    errorMessage: 'An unexpected local view error occurred. No personal data was transmitted. Retry to reload the local catalog safely.',
    provenanceHeading: 'Point-of-Use Provenance',
  },
  hi: {
    eyebrow: 'नागरिक बुनियादी ढांचा और सुरक्षा मार्गदर्शिका',
    title: 'नगरपालिका स्ट्रीटलाइट खराबी और विद्युत खतरा एस्केलेशन',
    subtitle:
      'अंधेरी सड़कों, बार-बार होने वाली खराबी, खुले तारों और खतरनाक खंभों के लिए क्षेत्राधिकार-आधारित रिपोर्टिंग तैयारी, एजेंसी रूटिंग, एसेट संदर्भ, डुप्लिकेट समूहीकरण और गोपनीयता-सुरक्षित स्थानीय ट्रैकिंग।',
    disclaimerTitle: 'स्वतंत्र सूचनात्मक मंच — कोई सरकारी सेवा नहीं',
    disclaimerBody:
      'Civic Help Setu एक स्वतंत्र सूचना और मार्गदर्शन उपकरण है। यह किसी नगर निगम, बिजली कंपनी (DISCOM), राजमार्ग प्राधिकरण या आपातकालीन सेवा से संबद्ध नहीं है, न ही लाइव शिकायत स्थिति दिखाता है और न ही परिणाम की गारंटी देता है।',
    languageLabel: 'भाषा',
    offlineNotice:
      '[OFFLINE] आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय रूटिंग नियम, चेकलिस्ट और डुप्लिकेट समूहीकरण पूर्वावलोकन उपलब्ध हैं। आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    tabs: {
      route: '1. रूटिंग और सुरक्षा जांच',
      assets: '2. एसेट और डुप्लिकेट',
      evidence: '3. साक्ष्य चेकलिस्ट',
      tracker: '4. स्थानीय स्थिति ट्रैकर',
      escalation: '5. एस्केलेशन और स्थिति अर्थ',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdictionLabel: 'शहर / राज्य / क्षेत्राधिकार',
      issueCategoryLabel: 'समस्या का प्रकार',
      roadOwnershipLabel: 'सड़क या खंभे का स्वामित्व',
      assetRefLabel: 'सार्वजनिक एसेट संदर्भ (वैकल्पिक)',
      assetRefHint: 'खंभे या फीडर बॉक्स पर लिखा सार्वजनिक कोड (जैसे W12-P04)। फ़ोन नंबर, आधार या घर का नंबर न लिखें।',
      wardLabel: 'वार्ड / ज़ोन (वैकल्पिक)',
      corridorLabel: 'सार्वजनिक सड़क या लैंडमार्क विवरण',
      corridorPlaceholder: 'जैसे: बाज़ार लिंक रोड बस स्टॉप क्रॉसिंग के पास',
      priorFailuresLabel: 'पहले कितनी बार रिपोर्ट या खराबी हुई',
      simulateLoading: 'लोडिंग अवस्था देखें',
      simulateEmpty: 'खाली अवस्था देखें',
      simulateError: 'त्रुटि अवस्था देखें',
      resetView: 'मार्गदर्शिका पर लौटें',
    },
    privacy: {
      heading: 'गोपनीयता और सहमति-आधारित स्थानीय सहेजना',
      consentLabel:
        'मेरे संपादित (redacted) ड्राफ्ट और स्थानीय ट्रैकर को केवल इस ब्राउज़र (localStorage) में सहेजने की अनुमति दें। कुछ भी बाहर नहीं भेजा जाता।',
      saveBtn: 'स्थानीय रूप से सहेजें',
      clearBtn: 'सहमति हटाएं और डेटा मिटाएं',
      exportTxtBtn: 'सारांश निर्यात (.txt)',
      exportJsonBtn: 'सारांश निर्यात (.json)',
      noConsentNote: 'जब तक आप सहमति बॉक्स नहीं चुनते, localStorage में कुछ भी सहेजा नहीं जाता।',
    },
    loadingTitle: 'स्ट्रीटलाइट एस्केलेशन मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'स्थानीय क्षेत्राधिकार नियम और आधिकारिक स्रोत सूची तैयार हो रही है...',
    emptyTitle: 'कोई मिलते-जुलते स्रोत रिकॉर्ड नहीं मिले',
    emptyMessage: 'चुने गए फ़िल्टर से कोई रिकॉर्ड मेल नहीं खाता। फ़िल्टर बदलें या पूरी सूची देखें।',
    errorTitle: 'स्थानीय मार्गदर्शिका दृश्य दिखाने में असमर्थ',
    errorMessage: 'एक अप्रत्याशित स्थानीय त्रुटि हुई। कोई व्यक्तिगत डेटा नहीं भेजा गया। पुनः प्रयास करें।',
    provenanceHeading: 'स्रोत एवं सत्यापन विवरण (Provenance)',
  },
};

export function getCopy(lang = 'en') {
  return lang === 'hi' ? COPY.hi : COPY.en;
}
