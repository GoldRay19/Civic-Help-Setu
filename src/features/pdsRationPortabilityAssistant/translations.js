/**
 * @file translations.js
 * @description Bilingual UI labels (English & Hindi) for the PDS Ration
 * Portability and Entitlement Dispute Assistant (#7274).
 * Note: Official statutory references remain in English to avoid unverified
 * machine translation of legal rules.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

const COPY = {
  en: {
    eyebrow: 'Independent Informational Guide · Issue #7274',
    title: 'PDS Ration Portability & Entitlement Dispute Assistant',
    subtitle:
      'State-aware, privacy-safe guidance for ONORC portability, family-member seeding, entitlement checks, biometric failure fallbacks, dealer complaints, and grievance escalation.',
    safeguardTitle: 'Civic Safeguard Notice',
    safeguardBody:
      'Civic Help Setu is not a government portal and cannot submit complaints, modify ration cards, verify live shop stock, or guarantee outcomes. Never enter Aadhaar numbers, OTPs, full ration card numbers, phone numbers, or bank details.',
    offlineBanner:
      'Offline mode active — bundled statutory references, checklists, and complaint drafts continue to work on this device without internet.',
    skipToMain: 'Skip to main workspace',
    langLabel: 'Language',
    refDateLabel: 'Reference date',
    tabs: {
      route: '1. Route & Workflow',
      entitlement: '2. Entitlement Check',
      checklist: '3. Evidence & Draft',
      followup: '4. Local Follow-Up',
      escalation: '5. Escalation Ladder',
      sources: '6. Official Sources',
      correction: '7. Report Gap',
      glossary: '8. Glossary',
    },
    homeStateLabel: 'Home State / UT (where ration card was issued)',
    destStateLabel: 'Destination State / UT (where you need ration now)',
    issueTypeLabel: 'What problem are you facing?',
    cardCategoryLabel: 'Confirmed ration card category',
    offlineAlternativesTitle: 'Offline & Low-Connectivity Alternatives',
    authorityRouteTitle: 'State-Aware Authority & Portal Route',
    stateFeeLabel: 'Fee status',
    stateCaveatLabel: 'State-specific entitlement safeguard',
    portabilityNoticeTitle: 'Inter-State Portability (ONORC) Active',
    portabilityNoticeBody:
      'Keep your home-state ration card active — you do not need to surrender it to draw central NFSA quota in a participating destination state.',
    simulateLoading: 'Preview loading state',
    simulateError: 'Preview error state',
    resetDemo: 'Clear saved local data',
    noSavedTitle: 'No local follow-up records yet',
    noSavedBody:
      'Add a privacy-safe incident note below to keep your own offline timeline on this device.',
    untranslatedNote:
      'Statutory citations, portal names, and legal definitions stay in English so wording is not altered by unverified translation.',
  },
  hi: {
    eyebrow: 'स्वतंत्र सूचनात्मक मार्गदर्शिका · Issue #7274',
    title: 'पीडीएस राशन पोर्टेबिलिटी और अधिकार विवाद सहायक',
    subtitle:
      'वन नेशन वन राशन कार्ड (ONORC) पोर्टेबिलिटी, परिवार सदस्य सीडिंग, राशन मात्रा जाँच, बायोमेट्रिक विफलता विकल्प, डीलर शिकायत और अपील के लिए राज्य-आधारित मार्गदर्शन।',
    safeguardTitle: 'नागरिक सुरक्षा सूचना',
    safeguardBody:
      'Civic Help Setu एक स्वतंत्र मंच है, सरकारी पोर्टल नहीं। यह शिकायत जमा नहीं करता, लाइव स्टॉक सत्यापित नहीं करता, और न ही किसी परिणाम की गारंटी देता है। कृपया आधार नंबर, OTP, पूरा राशन कार्ड नंबर, मोबाइल नंबर या बैंक विवरण न दर्ज करें।',
    offlineBanner:
      'ऑफ़लाइन मोड सक्रिय — सहेजी गई वैधानिक संदर्भ सामग्री, चेकलिस्ट और शिकायत ड्राफ्ट बिना इंटरनेट के भी काम करते हैं।',
    skipToMain: 'मुख्य कार्यक्षेत्र पर जाएँ',
    langLabel: 'भाषा',
    refDateLabel: 'संदर्भ तिथि',
    tabs: {
      route: '1. मार्ग और प्रक्रिया',
      entitlement: '2. राशन मात्रा जाँच',
      checklist: '3. साक्ष्य और ड्राफ्ट',
      followup: '4. स्थानीय फॉलो-अप',
      escalation: '5. अपील चरण',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. कमी की सूचना',
      glossary: '8. शब्दावली',
    },
    homeStateLabel: 'मूल राज्य / केंद्र शासित प्रदेश (जहाँ राशन कार्ड बना है)',
    destStateLabel: 'वर्तमान राज्य / केंद्र शासित प्रदेश (जहाँ राशन चाहिए)',
    issueTypeLabel: 'आपको किस समस्या का सामना करना पड़ रहा है?',
    cardCategoryLabel: 'पुष्ट राशन कार्ड श्रेणी',
    offlineAlternativesTitle: 'ऑफ़लाइन और कम-कनेक्टिविटी विकल्प',
    authorityRouteTitle: 'राज्य-आधारित प्राधिकरण और पोर्टल मार्ग',
    stateFeeLabel: 'शुल्क स्थिति',
    stateCaveatLabel: 'राज्य-विशिष्ट अधिकार सुरक्षा चेतावनी',
    portabilityNoticeTitle: 'अंतर-राज्य पोर्टेबिलिटी (ONORC) सक्रिय',
    portabilityNoticeBody:
      'अपना मूल राज्य का राशन कार्ड रद्द न करें — अन्य भागीदार राज्य में केंद्रीय NFSA कोटा लेने के लिए कार्ड समर्पण आवश्यक नहीं है।',
    simulateLoading: 'लोडिंग अवस्था देखें',
    simulateError: 'त्रुटि अवस्था देखें',
    resetDemo: 'स्थानीय डेटा साफ़ करें',
    noSavedTitle: 'अभी कोई स्थानीय फॉलो-अप रिकॉर्ड नहीं है',
    noSavedBody:
      'इस डिवाइस पर अपनी ऑफ़लाइन समयरेखा रखने के लिए नीचे एक निजी जानकारी-रहित प्रविष्टि जोड़ें।',
    untranslatedNote:
      'वैधानिक संदर्भ, पोर्टल नाम और कानूनी परिभाषाएँ सटीकता के लिए अंग्रेज़ी में रखी गई हैं।',
  },
};

export function getCopy(lang) {
  return COPY[lang] || COPY.en;
}
