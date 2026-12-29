/**
 * @file translations.js
 * @description Bilingual UI labels (English & Hindi) for Issue #7494.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to explorer workspace',
    eyebrow: 'Rural Public Works Transparency',
    badgeText: 'Informational Guide',
    title: 'Rural Public Works Social Audit Document Explorer',
    subtitle:
      'Explore social audit document packets, check authority mapping and state rule variations, inspect cross-document conflicts, verify source freshness, and keep unverified community notes strictly separate from official records.',
    disclaimerHeading: 'Not a Government Portal, Audit Finding, or Legal Determination',
    disclaimerBody:
      'Sample work packets shown here are illustrative examples with masked IDs — not live government records or findings of wrongdoing. Confirm current rules and documents directly on official .gov.in / .nic.in portals.',
    safetyHeading: 'Safety & Anti-Retaliation Reminder',
    safetyBody:
      'Never store Aadhaar, PAN, bank account, job card numbers, phone numbers, exact home coordinates, or named allegations in shared notes. If you face threats or retaliation, contact official legal aid (NALSA) or appropriate authorities.',
    offlineNotice:
      'You are currently offline. Cached catalog exploration and local privacy-safe checklists remain available, but external official portals cannot be reached.',
    printCompact: 'Compact Print View',
    printStandard: 'Standard View',
    clearLocalData: 'Clear Local Data',
    exportJson: 'Export JSON Snapshot',
    tabs: {
      explorer: 'Document Explorer',
      workflow: 'Workflow & Authorities',
      checklists: 'Checklists & Print',
      sources: 'Sources & Freshness',
      community: 'Community Reports (Unverified)',
      escalation: 'Escalation & Glossary',
    },
  },
  hi: {
    skipLink: 'एक्सप्लोरर कार्यक्षेत्र पर जाएं',
    eyebrow: 'ग्रामीण सार्वजनिक कार्य पारदर्शिता',
    badgeText: 'सूचनात्मक मार्गदर्शिका',
    title: 'ग्रामीण सार्वजनिक कार्य सोशल ऑडिट दस्तावेज़ एक्सप्लोरर',
    subtitle:
      'सोशल ऑडिट दस्तावेज़ पैकेट देखें, प्राधिकारी मैपिंग व राज्य नियमों के अंतर जांचें, दस्तावेज़ों के बीच असंगतियाँ देखें, आधिकारिक स्रोतों की ताज़गी परखें और असत्यापित सामुदायिक रिपोर्टों को आधिकारिक रिकॉर्ड से अलग रखें।',
    disclaimerHeading: 'यह सरकारी पोर्टल, ऑडिट निर्णय या कानूनी सलाह नहीं है',
    disclaimerBody:
      'यहाँ दिखाए गए कार्य पैकेट केवल उदाहरण (illustrative samples) हैं, लाइव सरकारी रिकॉर्ड नहीं। कृपया वर्तमान नियम और दस्तावेज़ सीधे आधिकारिक .gov.in / .nic.in पोर्टल पर सत्यापित करें।',
    safetyHeading: 'सुरक्षा और गोपनीयता चेतावनी',
    safetyBody:
      'आधार, पैन, बैंक खाता, जॉब कार्ड नंबर, फ़ोन नंबर, सटीक जीपीएस निर्देशांक या व्यक्तिगत नाम वाले आरोप साझा नोट्स में न सहेजें। किसी भी धमकी की स्थिति में NALSA कानूनी सहायता या सक्षम अधिकारी से संपर्क करें।',
    offlineNotice:
      'आप अभी ऑफ़लाइन हैं। स्थानीय कैटलॉग और चेकलिस्ट उपलब्ध हैं, लेकिन बाहरी सरकारी पोर्टल नहीं खुलेंगे।',
    printCompact: 'संक्षिप्त प्रिंट दृश्य',
    printStandard: 'सामान्य दृश्य',
    clearLocalData: 'स्थानीय डेटा हटाएं',
    exportJson: 'JSON स्नैपशॉट निर्यात करें',
    tabs: {
      explorer: 'दस्तावेज़ एक्सप्लोरर',
      workflow: 'प्रक्रिया व प्राधिकारी',
      checklists: 'चेकलिस्ट व प्रिंट',
      sources: 'स्रोत व ताज़गी',
      community: 'सामुदायिक रिपोर्ट (असत्यापित)',
      escalation: 'एस्केलेशन व शब्दावली',
    },
  },
});
