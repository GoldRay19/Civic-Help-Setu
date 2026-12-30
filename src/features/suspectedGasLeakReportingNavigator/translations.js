/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) interface copy for Issue #8034.
 * Official external portals and formal source titles remain in their original language
 * so nothing is misstated through unreviewed translation.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Public Safety & Utilities · Independent Navigator',
    title: 'Suspected Gas Leak Reporting & Emergency Authority Navigator',
    subtitle:
      'Find official emergency and utility channels by jurisdiction, separate active gas leaks from routine billing complaints, print an offline emergency card, and track post-incident follow-up steps.',
    backToLearn: 'All civic learning tools',
    translationNotice: '',
    independentNotice:
      'Independent informational tool — not a government agency, gas utility, or emergency dispatch service. Civic Help Setu cannot dispatch responders, verify live line status, or guarantee timelines.',
    emergencyBannerTitle: 'Suspected gas leak right now? Act for safety first.',
    emergencyCall112: 'Call 112 (Emergency Dispatch)',
    emergencyCall1906: 'Call 1906 (LPG Cylinder Leak)',
    offlineBanner:
      'You are offline. Emergency numbers, safety steps, and this lookup tool remain usable locally. Official portal links require internet access.',
    plainModeOn: 'Plain-language mode: On',
    plainModeOff: 'Plain-language mode: Off',
    tabs: {
      lookup: '1. Emergency & Utility Lookup',
      followup: '2. Post-Incident Follow-Up',
      separation: '3. Billing vs. Emergency',
      offline: '4. Printable Offline Card',
      sources: '5. Sources & Data Health',
    },
    lookup: {
      heading: 'Find the right official channel',
      gasTypeLabel: 'Gas or supply type',
      situationLabel: 'What is happening?',
      jurisdictionLabel: 'City / utility area (Geographical Area)',
      searchLabel: 'Filter contacts or agencies (optional, do not enter personal address)',
      searchPlaceholder: 'e.g. Pune, LPG, PNGRB, 1915',
      includeOutdatedLabel: 'Show outdated / misattributed contact warnings',
      resetFilters: 'Reset lookup filters',
      loadingTitle: 'Loading official gas safety catalog',
      loadingBody: 'Checking freshness dates and jurisdiction matches locally...',
      emptyTitle: 'No matching utility records found',
      emptyBody:
        'Your filter did not match any stored utility entry. In an immediate suspected leak, call 112 (or 1906 for LPG cylinders) and check the PNGRB directory.',
      billingRedirectTitle: 'Routine billing or complaint selected — do NOT use emergency leak lines',
      billingRedirectBody:
        'Use customer care, National Consumer Helpline (1915), or CPGRAMS for billing, refill, meter, or subsidy disputes. Keep 112 and 1906 free for safety emergencies.',
      ambiguityTitle: 'Provider ambiguity detected — do not guess a utility',
      ambiguityBody:
        'Your area or gas source may involve more than one operator. In active danger, call 112 first. Call 1906 only if you know it is an LPG cylinder. Confirm your PNG/CGD entity from a bill or meter sticker only when safe.',
      primaryChannelsHeading: 'Matched official channels',
      warningsHeading: 'Outdated, stale, and unavailable source notices',
    },
    followup: {
      heading: 'Post-incident follow-up checklist',
      lead: 'Use these non-technical steps only after the area is cleared by emergency responders or your authorized utility.',
      refLabel: 'Optional local reference note (auto-masked to last 4 characters, never saved)',
      refPlaceholder: 'e.g. CMP-2026-98421 (not persisted)',
      maskedLabel: 'Masked reference for your notes:',
      progressLabel: 'Completed steps',
      resetChecklist: 'Reset checklist',
    },
    separation: {
      heading: 'Separate emergencies from routine billing complaints',
      lead: 'Calling the wrong channel delays real emergencies or routes a safety risk to a slow ticket queue.',
    },
    offline: {
      heading: 'Printable offline emergency card',
      lead: 'Print or save this compact, low-bandwidth reference card. It contains zero personal data.',
      printButton: 'Print emergency card',
      downloadButton: 'Download plain-text card (.txt)',
      downloadCsvButton: 'Download public source catalog (.csv)',
    },
    sources: {
      heading: 'Official sources, data health & corrections',
      lead: 'Every active contact shows its official source URL, jurisdiction, last-verified date, and uncertainty notes.',
      ownershipHeading: 'Source ownership, update cadence & limitations',
      correctionHeading: 'Prepare a redacted correction draft (client-side only)',
      correctionLead:
        'Nothing is sent to any server. Sensitive identifiers, personal phone numbers, consumer IDs, and addresses are automatically redacted.',
      generateDraft: 'Generate redacted draft',
      copyDraft: 'Copy draft',
      copied: 'Draft copied to clipboard.',
      copyFailed: 'Copy unavailable in this browser. Select and copy the text manually.',
    },
    consent: {
      title: 'Optional local browser saving (off by default)',
      body: 'Selections stay in memory only until you opt in. When enabled, only gas type, situation, area selection, language, and checklist ticks are saved locally — never notes, addresses, or reference IDs.',
      enable: 'Save selections locally',
      disable: 'Disable & clear saved data',
      clearAll: 'Clear all local data',
      memoryStatus: 'Memory-only mode (nothing saved to browser storage)',
      localStatus: 'Opt-in local saving active (non-sensitive selections only)',
    },
    states: {
      errorTitle: 'Unable to display Gas Leak Navigator',
      errorBody:
        'A client-side error interrupted this screen. Emergency contacts remain available below. Reset to reload safely.',
      errorRetry: 'Reset navigator & try again',
      staleBannerTitle: 'Stale-data warning',
      unavailableLabel: 'Official source unavailable',
    },
  },
  hi: {
    eyebrow: 'जन सुरक्षा और उपयोगिताएँ · स्वतंत्र मार्गदर्शिका',
    title: 'संदिग्ध गैस रिसाव सूचना एवं आपातकालीन प्राधिकरण मार्गदर्शिका',
    subtitle:
      'क्षेत्र के अनुसार आधिकारिक आपातकालीन और गैस उपयोगिता नंबर खोजें, आपात स्थिति को सामान्य बिल शिकायत से अलग रखें, प्रिंट-योग्य ऑफ़लाइन कार्ड निकालें और घटना के बाद के चरण समझें।',
    backToLearn: 'सभी नागरिक शिक्षण उपकरण',
    translationNotice:
      'केवल इंटरफ़ेस लेबल हिन्दी में हैं। बाहरी आधिकारिक पोर्टल और औपचारिक स्रोत शीर्षक सटीकता के लिए मूल अंग्रेज़ी भाषा में रखे गए हैं।',
    independentNotice:
      'स्वतंत्र सूचना उपकरण — यह सरकारी एजेंसी, गैस कंपनी या आपातकालीन डिस्पैच सेवा नहीं है। यह टूल प्रतिक्रिया दल नहीं भेज सकता और किसी समय-सीमा की गारंटी नहीं देता।',
    emergencyBannerTitle: 'अभी गैस रिसाव का संदेह है? पहले सुरक्षा अपनाएँ।',
    emergencyCall112: '112 पर कॉल करें (आपातकालीन सेवा)',
    emergencyCall1906: '1906 पर कॉल करें (LPG सिलेंडर रिसाव)',
    offlineBanner:
      'आप ऑफ़लाइन हैं। आपातकालीन नंबर, सुरक्षा चरण और यह खोज उपकरण स्थानीय रूप से उपलब्ध हैं। आधिकारिक पोर्टल लिंक खोलने के लिए इंटरनेट चाहिए।',
    plainModeOn: 'सरल भाषा मोड: चालू',
    plainModeOff: 'सरल भाषा मोड: बंद',
    tabs: {
      lookup: '1. आपातकालीन व कंपनी खोज',
      followup: '2. घटना के बाद की कार्रवाई',
      separation: '3. बिल बनाम आपात स्थिति',
      offline: '4. प्रिंट-योग्य ऑफ़लाइन कार्ड',
      sources: '5. स्रोत व डेटा स्थिति',
    },
    lookup: {
      heading: 'सही आधिकारिक संपर्क खोजें',
      gasTypeLabel: 'गैस या आपूर्ति का प्रकार',
      situationLabel: 'क्या स्थिति है?',
      jurisdictionLabel: 'शहर / गैस वितरण क्षेत्र',
      searchLabel: 'संपर्क या एजेंसी फ़िल्टर करें (व्यक्तिगत पता न लिखें)',
      searchPlaceholder: 'उदा. Pune, LPG, PNGRB, 1915',
      includeOutdatedLabel: 'पुराने / ग़लत रूप से सूचीबद्ध नंबरों की चेतावनी दिखाएँ',
      resetFilters: 'फ़िल्टर रीसेट करें',
      loadingTitle: 'आधिकारिक गैस सुरक्षा सूची लोड हो रही है',
      loadingBody: 'सत्यापन तिथियाँ और क्षेत्र मिलान स्थानीय रूप से जाँचे जा रहे हैं...',
      emptyTitle: 'कोई मिलान रिकॉर्ड नहीं मिला',
      emptyBody:
        'इस फ़िल्टर से कोई रिकॉर्ड नहीं मिला। तत्काल संदिग्ध रिसाव में 112 (या LPG सिलेंडर के लिए 1906) पर कॉल करें और PNGRB निर्देशिका देखें।',
      billingRedirectTitle: 'सामान्य बिल या शिकायत चयनित — आपातकालीन रिसाव नंबर का उपयोग न करें',
      billingRedirectBody:
        'बिल, रीफ़िल, मीटर या सब्सिडी शिकायतों के लिए ग्राहक सेवा, राष्ट्रीय उपभोक्ता हेल्पलाइन (1915) या CPGRAMS का उपयोग करें। 112 और 1906 केवल सुरक्षा आपात स्थिति के लिए रखें।',
      ambiguityTitle: 'गैस प्रदाता अस्पष्ट है — अनुमान न लगाएँ',
      ambiguityBody:
        'आपके क्षेत्र या गैस स्रोत में एक से अधिक कंपनी हो सकती है। ख़तरे में पहले 112 पर कॉल करें। 1906 केवल LPG सिलेंडर होने पर ही मिलाएँ।',
      primaryChannelsHeading: 'मिलान किए गए आधिकारिक संपर्क',
      warningsHeading: 'पुराने, अपूर्ण और अनुपलब्ध स्रोतों की सूचना',
    },
    followup: {
      heading: 'घटना के बाद की फ़ॉलो-अप चेकलिस्ट',
      lead: 'इन गैर-तकनीकी चरणों का उपयोग केवल अधिकारियों या अधिकृत गैस कंपनी द्वारा स्थान सुरक्षित घोषित किए जाने के बाद करें।',
      refLabel: 'वैकल्पिक संदर्भ नोट (अंतिम 4 अक्षरों तक मास्क, कभी सेव नहीं होता)',
      refPlaceholder: 'उदा. CMP-2026-98421 (स्थानीय स्मृति मात्र)',
      maskedLabel: 'मास्क किया गया संदर्भ:',
      progressLabel: 'पूर्ण चरण',
      resetChecklist: 'चेकलिस्ट रीसेट करें',
    },
    separation: {
      heading: 'आपात स्थिति और सामान्य बिल शिकायत को अलग रखें',
      lead: 'ग़लत नंबर पर कॉल करने से वास्तविक आपातकालीन सहायता में देरी हो सकती है।',
    },
    offline: {
      heading: 'प्रिंट-योग्य ऑफ़लाइन आपातकालीन कार्ड',
      lead: 'इस संक्षिप्त कार्ड को प्रिंट करें या सहेजें। इसमें कोई व्यक्तिगत डेटा नहीं है।',
      printButton: 'आपातकालीन कार्ड प्रिंट करें',
      downloadButton: 'टेक्स्ट कार्ड डाउनलोड करें (.txt)',
      downloadCsvButton: 'स्रोत कैटलॉग डाउनलोड करें (.csv)',
    },
    sources: {
      heading: 'आधिकारिक स्रोत, डेटा स्वास्थ्य व सुधार',
      lead: 'हर सक्रिय संपर्क के साथ उसका आधिकारिक URL, क्षेत्राधिकार, अंतिम सत्यापन तिथि और सीमाएँ दिखाई जाती हैं।',
      ownershipHeading: 'स्रोत स्वामित्व, अद्यतन प्रक्रिया व सीमाएँ',
      correctionHeading: 'संपादित (redacted) सुधार ड्राफ़्ट बनाएँ (केवल ब्राउज़र में)',
      correctionLead:
        'यहाँ से कोई डेटा सर्वर पर नहीं भेजा जाता। व्यक्तिगत नंबर, उपभोक्ता ID और पते स्वतः हटाए जाते हैं।',
      generateDraft: 'ड्राफ़्ट बनाएँ',
      copyDraft: 'ड्राफ़्ट कॉपी करें',
      copied: 'ड्राफ़्ट कॉपी हो गया।',
      copyFailed: 'इस ब्राउज़र में कॉपी उपलब्ध नहीं है। टेक्स्ट को मैन्युअल रूप से चुनकर कॉपी करें।',
    },
    consent: {
      title: 'वैकल्पिक स्थानीय ब्राउज़र सेविंग (डिफ़ॉल्ट बंद)',
      body: 'सहमति देने तक सभी चयन केवल मेमोरी में रहते हैं। सहमति पर केवल गैस प्रकार, स्थिति, क्षेत्र, भाषा और चेकलिस्ट टिक सेव होते हैं — नोट्स या पते नहीं।',
      enable: 'चयन स्थानीय रूप से सहेजें',
      disable: 'बंद करें और सहेजा डेटा हटाएँ',
      clearAll: 'सारा स्थानीय डेटा हटाएँ',
      memoryStatus: 'केवल मेमोरी मोड (ब्राउज़र में कुछ सेव नहीं)',
      localStatus: 'स्थानीय सेविंग सक्रिय (केवल गैर-संवेदनशील चयन)',
    },
    states: {
      errorTitle: 'गैस रिसाव मार्गदर्शिका लोड नहीं हो सकी',
      errorBody:
        'एक स्थानीय त्रुटि के कारण यह स्क्रीन रुक गई। आपातकालीन नंबर नीचे उपलब्ध हैं। सुरक्षित रूप से रीसेट करें।',
      errorRetry: 'रीसेट करें और पुनः प्रयास करें',
      staleBannerTitle: 'पुराने डेटा की चेतावनी',
      unavailableLabel: 'आधिकारिक स्रोत अनुपलब्ध',
    },
  },
});
