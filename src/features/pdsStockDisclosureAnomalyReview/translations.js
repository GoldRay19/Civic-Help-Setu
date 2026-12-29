/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) copy plus a PDS
 * transparency glossary for Issue #7489.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Public Distribution System (PDS) Transparency & Review',
    badge: 'Local Workflow Aid Only',
    title: 'Public Distribution Stock Disclosure and Entitlement Anomaly Review',
    subtitle:
      'Trace jurisdiction-specific ration entitlements, check Fair Price Shop stock disclosure arithmetic, inspect official source freshness, maintain a privacy-safe anomaly review register, and keep unverified community reports strictly separate.',
    scopeHeading: 'Not a Government Portal or Live Stock Feed',
    scopeBody:
      'Civic Help Setu does not fetch live e-PoS grain stock, verify individual ration cards, or submit official complaints. Uncertain, conflicting, or unavailable rules are flagged rather than treated as confirmed facts.',
    privacyHeading: 'Strict Data Minimization (No Ration Card or Aadhaar)',
    privacyBody:
      'Never enter Aadhaar numbers, full ration card numbers, OTPs, phone numbers, or personal beneficiary names. Local patterns are redacted automatically before saving on this device.',
    offlineBanner:
      'You are currently offline. Saved local review records, community drafts, checklists, and exports continue to work on this device. Official external links require internet access.',
    loadingTitle: 'Loading PDS review workspace',
    loadingMessage: 'Preparing jurisdiction rules, freshness checks, and local storage...',
    errorTitle: 'Could not load PDS review catalog',
    errorMessage: 'The local reference guide encountered an unexpected error. Try reloading.',
    tabs: {
      workflow: '1. Workflow & Authority',
      checker: '2. Stock & Anomaly Check',
      sources: '3. Sources & Freshness',
      register: '4. Review Register',
      community: '5. Community Reports & Help',
    },
    compactPrint: 'Print / Compact View',
    exitCompactPrint: 'Exit Compact View',
    resetFilters: 'Reset Jurisdiction',
  },
  hi: {
    eyebrow: 'सार्वजनिक वितरण प्रणाली (PDS) पारदर्शिता एवं समीक्षा',
    badge: 'केवल स्थानीय सहायता',
    title: 'सार्वजनिक वितरण स्टॉक प्रकटीकरण एवं पात्रता विसंगति समीक्षा',
    subtitle:
      'राज्य के अनुसार राशन पात्रता समझें, उचित मूल्य दुकान के स्टॉक प्रकटीकरण का मिलान करें, आधिकारिक स्रोतों की अद्यतन स्थिति जांचें, गोपनीयता-सुरक्षित समीक्षा रजिस्टर रखें और असत्यापित सामुदायिक रिपोर्ट को आधिकारिक डेटा से अलग रखें।',
    scopeHeading: 'यह सरकारी पोर्टल या लाइव स्टॉक फ़ीड नहीं है',
    scopeBody:
      'सिविक हेल्प सेतु लाइव e-PoS स्टॉक प्राप्त नहीं करता और न ही आधिकारिक शिकायत दर्ज करता है। अनिश्चित, विरोधाभासी या अनुपलब्ध नियमों को स्पष्ट रूप से चिह्नित किया जाता है।',
    privacyHeading: 'न्यूनतम व्यक्तिगत डेटा (राशन कार्ड या आधार न डालें)',
    privacyBody:
      'आधार नंबर, पूरा राशन कार्ड नंबर, OTP, मोबाइल नंबर या व्यक्तिगत नाम न लिखें। स्थानीय रूप से सहेजने से पहले संवेदनशील पैटर्न स्वतः छुपाए जाते हैं।',
    offlineBanner:
      'आप अभी ऑफ़लाइन हैं। सहेजी गई स्थानीय समीक्षा प्रविष्टियाँ, जाँच-सूची और एक्सपोर्ट इस डिवाइस पर काम करते रहेंगे। बाहरी सरकारी लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'PDS समीक्षा कार्यक्षेत्र लोड हो रहा है',
    loadingMessage: 'क्षेत्राधिकार नियम, स्रोत ताज़गी और स्थानीय स्टोरेज तैयार किया जा रहा है...',
    errorTitle: 'PDS समीक्षा डेटा लोड नहीं हो सका',
    errorMessage: 'स्थानीय संदर्भ मार्गदर्शिका लोड करने में त्रुटि हुई। कृपया पुनः प्रयास करें।',
    tabs: {
      workflow: '1. कार्यप्रणाली और प्राधिकरण',
      checker: '2. स्टॉक और विसंगति जांच',
      sources: '3. स्रोत और अद्यतन स्थिति',
      register: '4. समीक्षा रजिस्टर',
      community: '5. सामुदायिक रिपोर्ट और सहायता',
    },
    compactPrint: 'प्रिंट / संक्षिप्त दृश्य',
    exitCompactPrint: 'संक्षिप्त दृश्य बंद करें',
    resetFilters: 'क्षेत्राधिकार रीसेट करें',
  },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Fair Price Shop (FPS)',
    hi: 'उचित मूल्य दुकान (कोटा / राशन दुकान)',
    meaning: 'Authorised shop licensed by the state Food & Civil Supplies department to distribute subsidised or free foodgrains under NFSA.',
  },
  {
    term: 'e-PoS (Electronic Point of Sale)',
    hi: 'ई-पॉस मशीन',
    meaning: 'Device used at FPS outlets to authenticate beneficiaries, record issued quantities, update closing balances, and print transaction slips.',
  },
  {
    term: 'Opening / Closing Stock Balance',
    hi: 'प्रारंभिक / अंतिम स्टॉक शेष',
    meaning: 'Reconciliation check: Opening Stock + Monthly Allocation Received - Distributed Quantity should approximate the displayed Closing Balance.',
  },
  {
    term: 'AAY / PHH Categories',
    hi: 'अंत्योदय (AAY) / प्राथमिकता परिवार (PHH)',
    meaning: 'NFSA statutory categories: AAY families receive 35 kg/household/month; PHH households receive 5 kg/person/month. State add-ons vary by notification.',
  },
  {
    term: 'Community Freshness Decay (48h)',
    hi: 'सामुदायिक रिपोर्ट 48 घंटे अवधि',
    meaning: 'Unverified citizen observations older than the configured decay window (default 48 hours) automatically move to archived status to avoid stale claims.',
  },
  {
    term: 'Essential Commodities Act, 1955 (ss. 3/7)',
    hi: 'आवश्यक वस्तु अधिनियम, 1955',
    meaning: 'Central statute governing supply, price control, and enforcement against diversion or black-marketing of regulated PDS commodities.',
  },
]);
