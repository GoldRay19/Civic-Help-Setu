/**
 * @file translations.js
 * @description English and Hindi UI copy for Migrant Worker Inter-State Benefit
 * Portability and Document Recovery (#6943).
 */

const EN = {
  skipLink: 'Skip to workflow content',
  eyebrow: 'Civic Navigation Guide · Issue #6943',
  badge: 'Info Aid Only',
  title: 'Migrant Worker Inter-State Benefit Portability & Document Recovery',
  subtitle:
    'Identify the right central, state, district, or local authority; see which benefits transfer vs. need re-registration; prepare documents; verify official sources; and find safe escalation options.',
  disclaimerTitle: 'Independent Information & Navigation Aid Only',
  disclaimerBody:
    'Civic Help Setu does not deliver, transfer, recover, verify, or approve government benefits, identity documents, or registrations. This is not a government service, legal determination, emergency dispatch system, or guarantee of outcome.',
  offlineBanner:
    'You appear to be offline. All built-in rules, checklists, and cached official links remain readable, and nothing is sent over the network.',
  privacyBanner:
    'Privacy first: zero file uploads, zero server submission, zero full Aadhaar/OTP/bank requests. Saved drafts stay in your browser only when you explicitly consent.',
  consentLabel: 'Allow saving redacted workflow progress locally in this browser',
  clearSaved: 'Clear saved data',
  exportTxt: 'Export summary (.txt)',
  exportJson: 'Export summary (.json)',
  printBtn: 'Print guide',
  langLabel: 'Language',
  tabs: {
    triage: '1. Decision Triage',
    authority: '2. Authorities & Portability',
    documents: '3. Document Recovery',
    process: '4. Process & Status',
    escalation: '5. Safe Escalation',
    sources: '6. Official Sources',
    correction: '7. Report Correction',
  },
};

const HI = {
  skipLink: 'मुख्य कार्यप्रवाह पर जाएँ',
  eyebrow: 'नागरिक मार्गदर्शन · मुद्दा #6943',
  badge: 'केवल सूचना सहायता',
  title: 'प्रवासी श्रमिक अंतर-राज्यीय लाभ पोर्टेबिलिटी एवं दस्तावेज़ पुनर्प्राप्ति',
  subtitle:
    'सही केंद्रीय, राज्य, जिला या स्थानीय प्राधिकरण की पहचान करें; जानें कौन से लाभ सीधे स्थानांतरित होते हैं और किनके लिए पुनः पंजीकरण आवश्यक है; दस्तावेज़ तैयार करें; आधिकारिक स्रोत जाँचें और सुरक्षित शिकायत विकल्प देखें।',
  disclaimerTitle: 'केवल स्वतंत्र सूचना एवं मार्गदर्शन सहायता',
  disclaimerBody:
    'Civic Help Setu किसी भी सरकारी लाभ, पहचान दस्तावेज़ या पंजीकरण को जारी, स्थानांतरित, सत्यापित या स्वीकृत नहीं करता है। यह न तो सरकारी सेवा है, न कानूनी निर्णय, न आपातकालीन डिस्पैच और न ही परिणाम की गारंटी।',
  offlineBanner:
    'आप ऑफ़लाइन दिखाई देते हैं। सभी अंतर्निहित नियम, चेकलिस्ट और आधिकारिक लिंक पढ़ने योग्य रहते हैं, और कुछ भी नेटवर्क पर भेजा नहीं जाता।',
  privacyBanner:
    'गोपनीयता प्राथमिकता: कोई फ़ाइल अपलोड नहीं, कोई सर्वर ट्रांसमिशन नहीं, और कोई पूर्ण आधार/OTP/बैंक विवरण नहीं माँगा जाता।',
  consentLabel: 'संपादित प्रगति को केवल इस ब्राउज़र में सहेजने की अनुमति दें',
  clearSaved: 'सहेजा डेटा हटाएँ',
  exportTxt: 'सारांश डाउनलोड (.txt)',
  exportJson: 'सारांश डाउनलोड (.json)',
  printBtn: 'प्रिंट करें',
  langLabel: 'भाषा',
  tabs: {
    triage: '1. निर्णय चयन',
    authority: '2. प्राधिकरण एवं पोर्टेबिलिटी',
    documents: '3. दस्तावेज़ पुनर्प्राप्ति',
    process: '4. प्रक्रिया एवं स्थिति',
    escalation: '5. सुरक्षित शिकायत',
    sources: '6. आधिकारिक स्रोत',
    correction: '7. सुधार रिपोर्ट',
  },
};

export function getCopy(lang = 'en') {
  return lang === 'hi' ? HI : EN;
}
