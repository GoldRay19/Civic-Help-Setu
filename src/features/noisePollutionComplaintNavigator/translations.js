export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi']);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · Independent Resource',
    title: 'Noise Pollution Permission & Time-Window Complaint Navigator',
    subtitle:
      'Location- and event-aware guide for loudspeaker, construction, and recurring noise rules, written permissions, evidence checklists, and escalation across central, state, and local authorities.',
    independenceBanner:
      'Independent informational guide — NOT a government portal, complaint filing system, live status checker, or legal advice. Outcomes cannot be guaranteed.',
    offlineBanner:
      '[OFFLINE] You are currently offline. All local rules, time-window checks, and checklists still work in your browser; external .gov.in / .nic.in links require an internet connection.',
    languageLabel: 'Language',
    compactPrintLabel: 'Compact print view',
    printButton: 'Print guide',
    tabs: {
      route: '1. Route & Rules',
      time: '2. Time Window',
      checklist: '3. Checklist',
      followup: '4. Follow-Up',
      escalation: '5. Escalation',
      sources: '6. Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      stateLabel: 'State / Union Territory',
      tierLabel: 'Authority tier',
      pathwayLabel: 'Noise / event type',
      zoneLabel: 'Area / zone category',
      silenceNotifiedLabel: 'Has the State formally notified this area as a silence zone?',
      silenceOptions: {
        unknown: 'Not sure / unverified',
        yes: 'Yes — confirmed State notification',
        no: 'No — not formally notified',
      },
    },
    timePanel: {
      heading: 'Time-Window & Permission Check (Local Time)',
      description:
        'Check whether a local clock window falls in daytime (06:00–22:00) or night-time (22:00–06:00) under the central Rules. This cannot verify an individual written permission or local festival order.',
      eventDateLabel: 'Event / observation date (optional)',
      startTimeLabel: 'Start time (HH:MM, 24-hour local)',
      endTimeLabel: 'End time (optional, HH:MM or 24:00)',
      checkButton: 'Evaluate window',
      clearButton: 'Clear inputs',
    },
    storage: {
      consentLabel: 'Allow saving my redacted draft choices in this browser (localStorage). Zero data is stored until you opt in.',
      saveButton: 'Save local draft',
      withdrawButton: 'Withdraw consent & clear saved data',
      exportTxtButton: 'Download redacted summary (.txt)',
      exportJsonButton: 'Download redacted draft (.json)',
    },
    states: {
      loadingTitle: 'Loading noise-rule catalog',
      loadingMessage: 'Preparing local jurisdiction profiles and official source metadata...',
      errorTitle: 'Could not load navigator view',
      errorMessage: 'A simulated or unexpected load error interrupted rendering. You can retry safely without losing anything.',
      emptyTitle: 'No matching sources found',
      emptyMessage: 'Try clearing your search or status filter to view all indexed official and illustrative records.',
    },
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · स्वतंत्र संसाधन',
    title: 'ध्वनि प्रदूषण अनुमति और समय-सीमा शिकायत नेविगेटर',
    subtitle:
      'लाउडस्पीकर, निर्माण कार्य और बार-बार होने वाले शोर से जुड़े केंद्रीय, राज्य व स्थानीय नियमों, अनुमति की शर्तों, प्रमाण चेकलिस्ट और शिकायत एस्केलेशन के लिए मार्गदर्शक।',
    independenceBanner:
      'स्वतंत्र सूचनात्मक मार्गदर्शक — यह सरकारी पोर्टल, शिकायत दर्ज करने की प्रणाली, लाइव स्थिति चेकर या कानूनी सलाह नहीं है। किसी परिणाम की गारंटी नहीं दी जाती।',
    offlineBanner:
      '[OFFLINE] आप इस समय ऑफलाइन हैं। सभी स्थानीय नियम, समय-सीमा जांच और चेकलिस्ट आपके ब्राउज़र में काम करते हैं; बाहरी .gov.in / .nic.in लिंक के लिए इंटरनेट आवश्यक है।',
    languageLabel: 'भाषा',
    compactPrintLabel: 'सक्षिप्त प्रिंट दृश्य',
    printButton: 'प्रिंट करें',
    tabs: {
      route: '1. नियम और रूटिंग',
      time: '2. समय-सीमा',
      checklist: '3. चेकलिस्ट',
      followup: '4. फॉलो-अप',
      escalation: '5. एस्केलेशन',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      stateLabel: 'राज्य / केंद्र शासित प्रदेश',
      tierLabel: 'प्राधिकरण स्तर',
      pathwayLabel: 'शोर / कार्यक्रम प्रकार',
      zoneLabel: 'क्षेत्र श्रेणी',
      silenceNotifiedLabel: 'क्या राज्य सरकार ने इस क्षेत्र को औपचारिक रूप से साइलेंस ज़ोन अधिसूचित किया है?',
      silenceOptions: {
        unknown: 'पता नहीं / असत्यापित',
        yes: 'हाँ — राज्य अधिसूचना सत्यापित है',
        no: 'नहीं — औपचारिक अधिसूचना नहीं है',
      },
    },
    timePanel: {
      heading: 'समय-सीमा और अनुमति जांच (स्थानीय समय)',
      description:
        'जांचें कि स्थानीय समय केंद्रीय नियमों के तहत दिन (06:00–22:00) या रात (22:00–06:00) की श्रेणी में आता है। यह किसी व्यक्तिगत लिखित अनुमति या राज्य त्योहार आदेश को सत्यापित नहीं करता।',
      eventDateLabel: 'दिनांक (वैकल्पिक)',
      startTimeLabel: 'प्रारंभ समय (HH:MM, 24-घंटे)',
      endTimeLabel: 'समाप्ति समय (वैकल्पिक, HH:MM या 24:00)',
      checkButton: 'समय जांचें',
      clearButton: 'साफ़ करें',
    },
    storage: {
      consentLabel: 'मेरे सुरक्षित (संपादित) विकल्प इस ब्राउज़र में सहेजने की अनुमति दें। आपकी सहमति के बिना कोई डेटा सहेजा नहीं जाता।',
      saveButton: 'स्थानीय ड्राफ्ट सहेजें',
      withdrawButton: 'सहमति हटाएँ और डेटा मिटाएँ',
      exportTxtButton: 'संपादित सारांश डाउनलोड करें (.txt)',
      exportJsonButton: 'संपादित ड्राफ्ट डाउनलोड करें (.json)',
    },
    states: {
      loadingTitle: 'ध्वनि नियम सूची लोड हो रही है',
      loadingMessage: 'स्थानीय अधिकार क्षेत्र और आधिकारिक स्रोत विवरण तैयार किए जा रहे हैं...',
      errorTitle: 'नेविगेटर दृश्य लोड नहीं हो सका',
      errorMessage: 'एक त्रुटि के कारण दृश्य लोड नहीं हो पाया। आप पुनः प्रयास कर सकते हैं।',
      emptyTitle: 'कोई मिलान करने वाला स्रोत नहीं मिला',
      emptyMessage: 'सभी आधिकारिक और उदाहरणात्मक रिकॉर्ड देखने के लिए खोज या स्थिति फ़िल्टर साफ़ करें।',
    },
  },
});
