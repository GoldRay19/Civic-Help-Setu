/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the
 * Public Toilet Maintenance Contract and Service Quality Complaint Tracker (#7327).
 * Official source record titles remain in their published language.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main tracker content',
    eyebrow: 'Civic Sanitation & Accountability Guide',
    badge: 'Independent · Non-Live Local Tool',
    title: 'Public Toilet Maintenance Contract and Service Quality Complaint Tracker',
    subtitle:
      'City-level guide to report unusable facilities, water/sanitation gaps, accessibility failures, and unclear user charges — route to the right agency, check contract disclosures, and keep a local follow-up history.',
    languageLabel: 'Language',
    simulateStateLabel: 'View state',
    offlineBanner:
      '[OFFLINE] No internet connection detected. Local guidance, checklists, and follow-up history remain usable; external .gov.in / .nic.in links require connectivity.',
    disclaimerHeading: 'Important safeguard notice',
    disclaimerBody:
      'Civic Help Setu is an independent informational platform. It is NOT affiliated with any government agency, does NOT integrate live toilet or contractor status, does NOT submit official complaints, and does NOT guarantee outcomes. Do not enter Aadhaar, phone numbers, emails, OTPs, bank/UPI details, home addresses, or live ticket IDs.',
    tabs: {
      route: '1. Route & Agency',
      contract: '2. Contract & Fee Check',
      evidence: '3. Evidence Checklist',
      history: '4. Follow-Up History',
      escalation: '5. Escalation Ladder',
      sources: '6. Sources & Freshness',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdiction: 'City / Jurisdiction',
      ownership: 'Facility Type / Ownership',
      category: 'Issue Category',
      tier: 'Authority Tier Focus',
    },
    storage: {
      heading: 'Local Browser Storage (Consent-Gated)',
      consentLabel:
        'Save my selections, checklist progress, and redacted follow-up history locally in this browser only (nothing is sent to any server).',
      savedNotice: 'Saved locally with automatic sensitive-data redaction.',
      notSavedNotice: 'Storage is OFF — zero data is written to localStorage.',
      withdrawBtn: 'Withdraw Consent & Purge Data',
      exportTxtBtn: 'Export Redacted Summary (.txt)',
      exportJsonBtn: 'Export Redacted JSON (.json)',
    },
    states: {
      loadingTitle: 'Loading tracker guidance',
      loadingMessage: 'Preparing local jurisdiction catalog and privacy checks...',
      emptyTitle: 'No local follow-up entries yet',
      emptyMessage:
        'Use the Route & Agency tab to pick your city and issue, then record follow-up dates here if you wish.',
      errorTitle: 'Unable to display local view',
      errorMessage: 'A simulated or local view error occurred. You can safely reset to the ready state.',
      resetBtn: 'Return to Tracker',
    },
  },
  hi: {
    skipLink: 'मुख्य ट्रैकर सामग्री पर जाएँ',
    eyebrow: 'नागरिक स्वच्छता एवं जवाबदेही मार्गदर्शिका',
    badge: 'स्वतंत्र · गैर-लाइव स्थानीय टूल',
    title: 'सार्वजनिक शौचालय रखरखाव अनुबंध एवं सेवा गुणवत्ता शिकायत ट्रैकर',
    subtitle:
      'अनुपयोगी शौचालय, पानी/सफाई की कमी, दिव्यांग पहुँच बाधा और अस्पष्ट शुल्क की शिकायत हेतु शहर-स्तरीय मार्गदर्शन — सही एजेंसी चुनें, अनुबंध विवरण जाँचें और स्थानीय फॉलो-अप इतिहास सहेजें।',
    languageLabel: 'भाषा',
    simulateStateLabel: 'दृश्य स्थिति',
    offlineBanner:
      '[OFFLINE] इंटरनेट कनेक्शन उपलब्ध नहीं है। स्थानीय मार्गदर्शन, चेकलिस्ट और फॉलो-अप इतिहास उपलब्ध हैं; बाहरी .gov.in / .nic.in लिंक के लिए इंटरनेट आवश्यक है।',
    disclaimerHeading: 'महत्वपूर्ण सुरक्षा सूचना',
    disclaimerBody:
      'सिविक हेल्प सेतु एक स्वतंत्र सूचना मंच है। यह किसी सरकारी विभाग से संबद्ध नहीं है, लाइव स्थिति नहीं दिखाता, आधिकारिक शिकायत दर्ज नहीं करता और परिणाम की गारंटी नहीं देता। आधार, फ़ोन, ईमेल, ओटीपी, बैंक/यूपीआई विवरण, घर का पता या लाइव टिकट नंबर दर्ज न करें।',
    tabs: {
      route: '1. सही एजेंसी चुनें',
      contract: '2. अनुबंध व शुल्क जाँच',
      evidence: '3. साक्ष्य चेकलिस्ट',
      history: '4. फॉलो-अप इतिहास',
      escalation: '5. एस्केलेशन क्रम',
      sources: '6. स्रोत व ताज़गी',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdiction: 'शहर / क्षेत्राधिकार',
      ownership: 'सुविधा प्रकार / स्वामित्व',
      category: 'समस्या श्रेणी',
      tier: 'प्राधिकरण स्तर',
    },
    storage: {
      heading: 'स्थानीय ब्राउज़र संग्रहण (सहमति आधारित)',
      consentLabel:
        'मेरे चयन, चेकलिस्ट प्रगति और संवेदनशील-जानकारी-रहित फॉलो-अप इतिहास केवल इस ब्राउज़र में सहेजें (किसी सर्वर पर कुछ नहीं भेजा जाता)।',
      savedNotice: 'स्वचालित गोपनीयता रिडैक्शन के साथ स्थानीय रूप से सहेजा गया।',
      notSavedNotice: 'संग्रहण बंद है — localStorage में कोई डेटा नहीं लिखा गया।',
      withdrawBtn: 'सहमति वापस लें व डेटा मिटाएँ',
      exportTxtBtn: 'रिडैक्टेड सारांश निर्यात (.txt)',
      exportJsonBtn: 'रिडैक्टेड JSON निर्यात (.json)',
    },
    states: {
      loadingTitle: 'मार्गदर्शिका लोड हो रही है',
      loadingMessage: 'स्थानीय क्षेत्राधिकार सूची और गोपनीयता जाँच तैयार की जा रही है...',
      emptyTitle: 'अभी कोई स्थानीय फॉलो-अप प्रविष्टि नहीं',
      emptyMessage:
        'पहले टैब से अपना शहर व समस्या चुनें और आवश्यकता होने पर फॉलो-अप तिथियाँ यहाँ दर्ज करें।',
      errorTitle: 'स्थानीय दृश्य लोड नहीं हो सका',
      errorMessage: 'एक अस्थायी दृश्य त्रुटि आई है। आप सुरक्षित रूप से मुख्य दृश्य पर लौट सकते हैं।',
      resetBtn: 'ट्रैकर पर लौटें',
    },
  },
});

export function getCopy(lang = 'en') {
  return lang === 'hi' ? COPY.hi : COPY.en;
}
