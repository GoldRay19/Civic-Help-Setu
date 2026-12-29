/**
 * @file translations.js
 * @description Lightweight bilingual UI copy (English & Hindi) for Issue #6874.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: 'en', label: 'English' }),
  Object.freeze({ code: 'hi', label: 'हिन्दी (Hindi)' }),
]);

export const UI_COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Public Distribution System · Information & Navigation Aid',
    badge: 'Not a government service',
    title: 'PDS Portability & Ration Entitlement Dispute Assistant',
    subtitle:
      'Independent, jurisdiction-aware guidance to identify the right central, state, district, and local authority, prepare privacy-minimized notes, check official source freshness, and escalate safely. Civic Help Setu does not deliver rations, adjudicate eligibility, file complaints, or guarantee outcomes.',
    scopeBannerTitle: 'Scope & Safety Notice',
    scopeBannerBody:
      'Information and navigation aid only — not a government portal, legal determination, emergency dispatch system, or guarantee of eligibility or outcome. Never enter OTPs, passwords, full Aadhaar numbers, or full ration card numbers here.',
    offlineBanner:
      'You are offline. Curated guidance and any locally saved drafts remain available on this device, but external official government portals cannot be opened until connectivity returns.',
    printCompact: 'Print-friendly view',
    printStandard: 'Standard view',
    tabs: Object.freeze({
      workflow: '1. Guided Workflow',
      sources: '2. Sources & Freshness',
      draft: '3. Private Draft & Data',
    }),
    storageBannerTitle: 'Data Flow & Local Storage Explanation',
    storageBannerBody:
      'Nothing entered here is sent to Civic Help Setu servers or shown in any public view. By default, notes stay strictly in temporary page memory and vanish on reload. Persistence to browser localStorage happens ONLY if you opt in below, and sensitive identifiers are automatically redacted.',
    loadingTitle: 'Loading PDS guidance catalog',
    loadingMessage: 'Preparing jurisdiction-aware authorities and official source freshness indicators.',
    errorTitle: 'Could not load PDS guidance workspace',
    errorMessage: 'A simulated or unexpected local load issue occurred. You can retry without losing local safety protections.',
    emptyTitle: 'No matching official sources',
    emptyMessage: 'No sources match your current filters. Clear search or status filters to inspect all curated entries.',
    emptyAction: 'Reset filters',
    clearAllLabel: 'Delete all local data',
    corruptRecovered:
      'Previous local storage data had an invalid or older schema and was safely reset to keep this workspace reliable.',
    memoryFallbackNote: 'In-memory mode active (browser localStorage unavailable or consent is off).',
  }),
  hi: Object.freeze({
    eyebrow: 'सार्वजनिक वितरण प्रणाली · सूचना एवं मार्गदर्शन सहायक',
    badge: 'सरकारी सेवा नहीं है',
    title: 'पीडीएस पोर्टेबिलिटी एवं राशन अधिकार विवाद सहायक',
    subtitle:
      'केंद्र, राज्य, जिला और स्थानीय निकाय के सही अधिकारी की पहचान करने, गोपनीयता-सुरक्षित नोट्स तैयार करने, आधिकारिक स्रोत की अद्यतन स्थिति देखने और सुरक्षित शिकायत बढ़ाने हेतु स्वतंत्र मार्गदर्शक। सिविक हेल्प सेतु राशन वितरित, पात्रता तय या शिकायत दर्ज नहीं करता।',
    scopeBannerTitle: 'कार्यक्षेत्र एवं सुरक्षा सूचना',
    scopeBannerBody:
      'यह केवल सूचना और मार्गदर्शन सहायक है — सरकारी पोर्टल, कानूनी निर्णय, आपातकालीन डिस्पैच प्रणाली या पात्रता/परिणाम की गारंटी नहीं है। कृपया OTP, पासवर्ड, पूरा आधार नंबर या पूरा राशन कार्ड नंबर यहाँ दर्ज न करें।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। संकलित मार्गदर्शन और इस डिवाइस पर सहेजे गए ड्राफ्ट उपलब्ध हैं, पर बाहरी सरकारी पोर्टल इंटरनेट आने पर ही खुलेंगे।',
    printCompact: 'प्रिंट-अनुकूल दृश्य',
    printStandard: 'सामान्य दृश्य',
    tabs: Object.freeze({
      workflow: '1. निर्देशित कार्यप्रवाह',
      sources: '2. स्रोत एवं अद्यतन स्थिति',
      draft: '3. निजी ड्राफ्ट और डेटा',
    }),
    storageBannerTitle: 'डेटा प्रवाह और लोकल स्टोरेज जानकारी',
    storageBannerBody:
      'यहाँ दर्ज जानकारी किसी सर्वर पर नहीं भेजी जाती और न ही किसी सार्वजनिक दृश्य में दिखाई जाती है। डिफ़ॉल्ट रूप से नोट्स केवल अस्थायी पेज मेमोरी में रहते हैं। ब्राउज़र localStorage में सहेजना केवल आपकी सहमति (opt-in) के बाद होता है और संवेदनशील डेटा स्वतः छुपाया (redact) जाता है।',
    loadingTitle: 'पीडीएस मार्गदर्शन लोड हो रहा है',
    loadingMessage: 'क्षेत्राधिकार के अनुसार अधिकारी और आधिकारिक स्रोत की ताज़गी तैयार की जा रही है।',
    errorTitle: 'पीडीएस मार्गदर्शन लोड नहीं हो सका',
    errorMessage: 'एक अस्थायी समस्या आई। आप दोबारा प्रयास कर सकते हैं।',
    emptyTitle: 'कोई मिलान करने वाला आधिकारिक स्रोत नहीं',
    emptyMessage: 'वर्तमान फ़िल्टर से कोई स्रोत मेल नहीं खाता। सभी स्रोत देखने के लिए फ़िल्टर रीसेट करें।',
    emptyAction: 'फ़िल्टर रीसेट करें',
    clearAllLabel: 'सारा लोकल डेटा हटाएँ',
    corruptRecovered:
      'पुराना या अमान्य लोकल डेटा सुरक्षा कारणों से रीसेट कर दिया गया है।',
    memoryFallbackNote: 'इन-मेमोरी मोड सक्रिय है (localStorage अनुपलब्ध या सहमति बंद है)।',
  }),
});
