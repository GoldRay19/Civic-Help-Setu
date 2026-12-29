export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'hi']);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · Independent Resource',
    title: 'Consumer Commission E-Filing & Case Progress Guide',
    subtitle:
      'Jurisdiction-aware guide for identifying the right Consumer Commission, calculating statutory filing fees, preparing evidence, e-filing on e-Jagriti, understanding notices and deadlines, and tracking follow-up steps.',
    independenceBanner:
      'Independent informational guide — NOT a government portal, NOT e-Jagriti / NCDRC, NOT a live case-status service, and NOT legal advice. Outcomes and filing acceptance cannot be guaranteed.',
    offlineBanner:
      '[OFFLINE] You are offline. Jurisdiction routing, fee calculations, deadline estimates, checklists, and stage decoders continue to work locally; external .gov.in / .nic.in links require an internet connection.',
    languageLabel: 'Language',
    compactPrintLabel: 'Compact print view',
    printButton: 'Print guide',
    tabs: {
      route: '1. Jurisdiction & Fees',
      checklist: '2. Evidence Checklist',
      efiling: '3. E-Filing Steps',
      timelines: '4. Notices & Deadlines',
      progress: '5. Case Progress',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      stateLabel: 'State / Union Territory',
      disputeLabel: 'Dispute category',
      territoryLabel: 'Territorial basis (Section 34(2))',
      considerationLabel: 'Amount paid as consideration (INR)',
      compensationLabel: 'Compensation / damages claimed (optional, INR)',
      testingLabel: 'Does the dispute require lab analysis or commodity testing?',
      calculateButton: 'Check jurisdiction & fee',
      clearButton: 'Clear amounts',
    },
    storage: {
      consentLabel:
        'Allow saving my redacted draft choices in this browser (localStorage). Zero data is stored until you opt in.',
      saveButton: 'Save local draft',
      withdrawButton: 'Withdraw consent & clear saved data',
      exportTxtButton: 'Download redacted summary (.txt)',
      exportJsonButton: 'Download redacted draft (.json)',
    },
    states: {
      loadingTitle: 'Loading consumer-commission guide',
      loadingMessage: 'Preparing statutory jurisdiction rules, fee slabs, and verified official sources...',
      errorTitle: 'Could not load guide view',
      errorMessage: 'A simulated or unexpected error interrupted rendering. Retry safely without losing your inputs.',
      emptyTitle: 'No matching sources found',
      emptyMessage: 'Clear the search or status filter to view all indexed official and illustrative records.',
    },
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · स्वतंत्र संसाधन',
    title: 'उपभोक्ता आयोग ई-फाइलिंग एवं केस प्रगति मार्गदर्शिका',
    subtitle:
      'सही उपभोक्ता आयोग की पहचान, वैधानिक फाइलिंग शुल्क की गणना, प्रमाण तैयारी, e-Jagriti ई-फाइलिंग, नोटिस व समय-सीमा तथा फॉलो-अप चरणों के लिए मार्गदर्शिका।',
    independenceBanner:
      'स्वतंत्र सूचनात्मक मार्गदर्शिका — यह सरकारी पोर्टल, e-Jagriti / NCDRC, लाइव केस-स्थिति सेवा या कानूनी सलाह नहीं है। किसी भी परिणाम या फाइलिंग स्वीकृति की गारंटी नहीं है।',
    offlineBanner:
      '[OFFLINE] आप ऑफलाइन हैं। अधिकार क्षेत्र, शुल्क गणना, समय-सीमा अनुमान और चेकलिस्ट ब्राउज़र में काम करते हैं; बाहरी .gov.in / .nic.in लिंक के लिए इंटरनेट आवश्यक है।',
    languageLabel: 'भाषा',
    compactPrintLabel: 'संक्षिप्त प्रिंट दृश्य',
    printButton: 'प्रिंट करें',
    tabs: {
      route: '1. अधिकार क्षेत्र और शुल्क',
      checklist: '2. प्रमाण चेकलिस्ट',
      efiling: '3. ई-फाइलिंग चरण',
      timelines: '4. नोटिस व समय-सीमा',
      progress: '5. केस प्रगति',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      stateLabel: 'राज्य / केंद्र शासित प्रदेश',
      disputeLabel: 'विवाद श्रेणी',
      territoryLabel: 'क्षेत्रीय आधार (धारा 34(2))',
      considerationLabel: 'वस्तु/सेवा के लिए भुगतान की गई राशि (INR)',
      compensationLabel: 'मांगा गया मुआवज़ा (वैकल्पिक, INR)',
      testingLabel: 'क्या विवाद में प्रयोगशाला परीक्षण की आवश्यकता है?',
      calculateButton: 'अधिकार क्षेत्र और शुल्क जांचें',
      clearButton: 'राशि साफ़ करें',
    },
    storage: {
      consentLabel:
        'मेरे संपादित विकल्प इस ब्राउज़र (localStorage) में सहेजने की अनुमति दें। सहमति से पहले कोई डेटा सहेजा नहीं जाता।',
      saveButton: 'स्थानीय ड्राफ्ट सहेजें',
      withdrawButton: 'सहमति हटाएँ और डेटा मिटाएँ',
      exportTxtButton: 'संपादित सारांश डाउनलोड करें (.txt)',
      exportJsonButton: 'संपादित ड्राफ्ट डाउनलोड करें (.json)',
    },
    states: {
      loadingTitle: 'उपभोक्ता आयोग मार्गदर्शिका लोड हो रही है',
      loadingMessage: 'वैधानिक नियम, शुल्क स्लैब और सत्यापित आधिकारिक स्रोत तैयार किए जा रहे हैं...',
      errorTitle: 'मार्गदर्शिका लोड नहीं हो सकी',
      errorMessage: 'एक त्रुटि के कारण दृश्य लोड नहीं हो पाया। आप पुनः प्रयास कर सकते हैं।',
      emptyTitle: 'कोई मिलान करने वाला स्रोत नहीं मिला',
      emptyMessage: 'सभी आधिकारिक और उदाहरणात्मक रिकॉर्ड देखने के लिए खोज या स्थिति फ़िल्टर साफ़ करें।',
    },
  },
});
