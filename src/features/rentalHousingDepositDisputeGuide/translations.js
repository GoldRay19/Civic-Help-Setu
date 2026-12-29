/**
 * @file translations.js
 * @description Bilingual UI strings (English & Hindi) and plain-language tenancy
 * glossary for Issue #7312.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Security Deposit',
    plain:
      'Refundable money paid at move-in to cover unpaid rent or documented damage beyond ordinary wear and tear.',
  },
  {
    term: 'Model Tenancy Act (MTA), 2021',
    plain:
      'A central advisory template released by MoHUA. It does NOT automatically override state law; states must enact or adopt it themselves.',
  },
  {
    term: 'Rent Authority / Rent Controller',
    plain:
      'A statutory officer designated under a state Tenancy Act or legacy Rent Control Act to register agreements or hear covered disputes.',
  },
  {
    term: 'Leave & Licence Agreement',
    plain:
      'A permission-to-occupy agreement commonly used in Maharashtra (mandatory written registration under Section 55 of the 1999 Act).',
  },
  {
    term: 'Normal Wear & Tear',
    plain:
      'Gradual ageing from everyday living (minor fading, light scuffs, small marks) — generally distinct from careless or deliberate damage.',
  },
  {
    term: 'Pre-Litigation Mediation / Lok Adalat',
    plain:
      'Voluntary settlement forum organized through DLSA/SLSA where both sides attempt to resolve a deposit dispute before full court litigation.',
  },
  {
    term: 'DLSA / SLSA / NALSA',
    plain:
      'District, State, and National Legal Services Authorities providing free legal advice/representation to eligible citizens and Lok Adalat referrals.',
  },
  {
    term: 'Possession Handover Memo',
    plain:
      'A short signed/messaged note confirming the date keys were returned and recording final utility meter readings.',
  },
  {
    term: 'Demand Notice (Written)',
    plain:
      'A polite, factual, dated written request summarizing the deposit paid, contested deductions, and supporting records.',
  },
  {
    term: 'Essential Services Cut-Off',
    plain:
      'Withholding water, electricity, or access during a dispute. Seek immediate local advice/police assistance if unlawfully locked out.',
  },
  {
    term: 'Unverified / Stale Rule',
    plain:
      'A rule or portal link whose official source has not been re-checked within 180 days, or is missing/conflicting/expired. Confirm officially.',
  },
]);

const COPY = {
  en: {
    skipLink: 'Skip to deposit dispute workspace',
    eyebrow: 'Housing & Tenancy Rights Guide',
    title: 'Rental Housing Deposit Dispute and Tenant Grievance Guide',
    subtitle:
      'Document deposit deductions, review tenancy terms, compare state-law differences, identify Rent Authority or mediation routes, and prepare a privacy-safe grievance draft with dated official sources.',
    langLabel: 'Language',
    refDateLabel: 'Reference date',
    disclaimerTitle: 'Independent informational guide — not legal advice',
    disclaimerBody:
      'Civic Help Setu is not a government portal, Rent Authority, or law firm. Nothing entered here is submitted anywhere, no live case status is fetched, and no legal outcome is guaranteed. Never enter OTPs, Aadhaar, PAN, bank account numbers, UPI handles, or full street addresses.',
    offlineNotice:
      'You are offline. Static reference rules remain available locally; verify live portal links once reconnected.',
    urgentTitle: 'Urgent safeguard reminder',
    urgentBody:
      'If essential water/electricity is cut off or you face an unlawful lock-out, preserve timestamped evidence calmly and seek immediate local assistance via your jurisdictional police, emergency number 112, or DLSA legal-aid desk.',
    consentLabel: 'Optional local save (on this device only)',
    consentHint:
      'Unchecked by default. Enable only if you want your redacted notes, deductions, and checklist saved in this browser’s localStorage.',
    clearDataBtn: 'Clear all local data',
    tabs: {
      route: '1. Route & State Law',
      deductions: '2. Deduction Ledger',
      terms: '3. Tenancy Terms',
      evidence: '4. Evidence & Draft',
      followup: '5. Follow-Up Log',
      escalation: '6. Mediation & Escalation',
      sources: '7. Official Sources',
      correction: '8. Report Gap',
      glossary: '9. Glossary',
    },
    states: {
      loadingTitle: 'Loading tenancy guide…',
      loadingMessage: 'Preparing jurisdiction profiles and local verification rules.',
      errorTitle: 'Unable to load workspace state',
      errorMessage: 'Local browser state could not be initialized safely. Retry to continue with fresh defaults.',
    },
  },
  hi: {
    skipLink: 'जमानत विवाद कार्यक्षेत्र पर जाएँ',
    eyebrow: 'आवास और किरायेदारी अधिकार मार्गदर्शक',
    title: 'किराया आवास जमानत विवाद एवं किरायेदार शिकायत मार्गदर्शक',
    subtitle:
      'जमानत कटौतियों को दर्ज करें, किराया अनुबंध की शर्तों की समीक्षा करें, राज्य-कानून अंतर देखें, किराया प्राधिकरण या मध्यस्थता मार्ग पहचानें और गोपनीयता-सुरक्षित शिकायत ड्राफ्ट तैयार करें।',
    langLabel: 'भाषा',
    refDateLabel: 'संदर्भ तिथि',
    disclaimerTitle: 'स्वतंत्र जानकारी मार्गदर्शक — कानूनी सलाह नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु कोई सरकारी पोर्टल, किराया प्राधिकरण या विधि फर्म नहीं है। यहाँ दर्ज जानकारी कहीं भेजी नहीं जाती और किसी कानूनी परिणाम की गारंटी नहीं है। OTP, आधार, पैन, बैंक खाता या UPI विवरण दर्ज न करें।',
    offlineNotice:
      'आप ऑफ़लाइन हैं। स्थैतिक संदर्भ नियम उपलब्ध हैं; ऑनलाइन होने पर आधिकारिक पोर्टल लिंक सत्यापित करें।',
    urgentTitle: 'आपात सुरक्षा अनुस्मारक',
    urgentBody:
      'यदि पानी/बिजली काटी गई है या अवैध तालाबंदी हुई है, तो समयबद्ध साक्ष्य रखें और तुरंत स्थानीय पुलिस/112 या DLSA विधिक सहायता से संपर्क करें।',
    consentLabel: 'वैकल्पिक स्थानीय सहेजना (केवल इस डिवाइस पर)',
    consentHint:
      'डिफ़ॉल्ट रूप से बंद। केवल तभी सक्षम करें जब आप रेडैक्ट किए गए नोट्स और चेकलिस्ट इस ब्राउज़र में सहेजना चाहते हों।',
    clearDataBtn: 'सभी स्थानीय डेटा साफ़ करें',
    tabs: {
      route: '1. मार्ग व राज्य कानून',
      deductions: '2. कटौती खाता',
      terms: '3. अनुबंध शर्तें',
      evidence: '4. साक्ष्य व ड्राफ्ट',
      followup: '5. फ़ॉलो-अप लॉग',
      escalation: '6. मध्यस्थता व अपील',
      sources: '7. आधिकारिक स्रोत',
      correction: '8. त्रुटि रिपोर्ट',
      glossary: '9. शब्दावली',
    },
    states: {
      loadingTitle: 'किरायेदारी मार्गदर्शक लोड हो रहा है…',
      loadingMessage: 'राज्य प्रोफ़ाइल और स्थानीय सत्यापन नियम तैयार किए जा रहे हैं।',
      errorTitle: 'कार्यक्षेत्र लोड नहीं हो सका',
      errorMessage: 'स्थानीय ब्राउज़र स्थिति सुरक्षित रूप से लोड नहीं हुई। नए डिफ़ॉल्ट के साथ पुनः प्रयास करें।',
    },
  },
};

export function getCopy(lang) {
  return COPY[lang] || COPY.en;
}
