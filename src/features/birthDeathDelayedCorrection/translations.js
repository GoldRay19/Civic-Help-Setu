/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy and plain-language glossary
 * for Issue #6928: Birth and Death Registration Delayed Entry and Certificate Correction.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · RBD Act 1969 / 2023 / 2026',
    title: 'Birth & Death Registration: Delayed Entry and Certificate Correction',
    subtitle:
      'Identify the correct central, state, district, or local-body authority, check 2026 delayed-entry rules, prepare non-sensitive checklists, interpret status stages, and verify official source freshness.',
    badge: 'Information & Navigation Aid Only',
    disclaimerTitle: 'Non-Impersonation Notice:',
    disclaimerBody:
      'Civic Help Setu is not a government service, cannot submit registrations or corrections, cannot issue certificates or Magistrate/JMFC orders, does not make legal determinations, is not an emergency dispatch system, and cannot guarantee any outcome.',
    offlineBanner:
      'Offline mode active: Official links may not open right now, but statutory guidance, checklists, and your local tracker remain usable.',
    compactOn: 'Compact / Print View',
    compactOff: 'Standard View',
    clearData: 'Clear Local Data',
    clearDataDone: 'All locally saved checklist ticks and tracker notes were cleared.',
    storageLocal: 'Local browser storage only (nothing transmitted)',
    storageMemory: 'Session memory only (localStorage unavailable)',
    tabs: {
      planner: 'Guided Planner',
      documents: 'Documents & Stages',
      sources: 'Sources & Freshness',
      tracker: 'Local Tracker & Feedback',
      escalation: 'Escalation & Glossary',
    },
    plannerHeading: 'Decision Points & Jurisdiction Router',
    eventLabel: 'Event Type',
    pathwayLabel: 'Service Pathway',
    delayLabel: 'Time Since Event (Delay Window)',
    correctionLabel: 'Type of Correction / Issue',
    settingLabel: 'Place / Setting of Occurrence',
    stateLabel: 'State / UT Where Event Occurred',
    localBodyLabel: 'Local-Body Tier (Place of Occurrence)',
    urgentLabel: 'Highlight urgent / disputed / free legal-aid support pathways',
    authorityHeading: 'Four-Tier Authority Breakdown',
    cautionsHeading: 'Important Rules, Cautions & Transition Alerts',
    pointOfUseSources: 'Official Sources & Freshness at Point of Use',
    docsHeading: 'Tailored Document Preparation Checklist',
    stagesHeading: 'Process Stages & What They Mean',
    statusesHeading: 'Common Application Status Explanations',
    sourcesHeading: 'Official Source Provenance & Freshness Directory',
    trackerHeading: 'Privacy-Safe Local Tracker (No Server Submission)',
    correctionHeading: 'Draft a Source Correction Report (Local Only)',
    escalationHeading: 'Safe Escalation Ladder & Related Guides',
    glossaryHeading: 'Plain-Language Statutory Glossary',
    noDocsEmpty: 'No document items match the selected filter.',
    noSourcesEmpty: 'No official sources match the selected filters.',
    noTrackerEmpty: 'No local tracker entries yet. Add a masked note or load an illustrative sample.',
    sampleLoadBtn: 'Load Illustrative Sample Notes',
    exportTextBtn: 'Download Safe Text Summary',
    exportJsonBtn: 'Download Safe JSON Summary',
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · जन्म एवं मृत्यु पंजीकरण अधिनियम 1969 / 2023 / 2026',
    title: 'जन्म और मृत्यु पंजीकरण: विलंबित प्रविष्टि और प्रमाण-पत्र सुधार',
    subtitle:
      'केंद्रीय, राज्य, जिला और स्थानीय निकाय प्राधिकरण पहचानें, 2026 के विलंबित पंजीकरण नियम देखें, दस्तावेज़ सूची तैयार करें, आवेदन स्थिति समझें और आधिकारिक स्रोतों की अद्यतनता जाँचें।',
    badge: 'केवल सूचना एवं मार्गदर्शन सहायता',
    disclaimerTitle: 'महत्वपूर्ण सूचना:',
    disclaimerBody:
      'Civic Help Setu कोई सरकारी सेवा नहीं है, आवेदन जमा नहीं करता, प्रमाण-पत्र या मजिस्ट्रेट/JMFC आदेश जारी नहीं करता, कानूनी निर्णय नहीं देता, आपातकालीन सेवा नहीं है, और किसी परिणाम की गारंटी नहीं देता।',
    offlineBanner:
      'ऑफ़लाइन मोड सक्रिय है: आधिकारिक लिंक अभी शायद न खुलें, लेकिन नियम मार्गदर्शन, दस्तावेज़ सूची और स्थानीय ट्रैकर उपलब्ध हैं।',
    compactOn: 'सक्षिप्त / प्रिंट दृश्य',
    compactOff: 'सामान्य दृश्य',
    clearData: 'स्थानीय डेटा हटाएँ',
    clearDataDone: 'सभी स्थानीय चेकलिस्ट और ट्रैकर नोट्स हटा दिए गए।',
    storageLocal: 'केवल ब्राउज़र में सुरक्षित (कुछ भी भेजा नहीं जाता)',
    storageMemory: 'केवल सत्र मेमोरी (localStorage उपलब्ध नहीं)',
    tabs: {
      planner: 'मार्गदर्शित योजनाकार',
      documents: 'दस्तावेज़ व चरण',
      sources: 'स्रोत व अद्यतनता',
      tracker: 'स्थानीय ट्रैकर व सुझाव',
      escalation: 'शिकायत व शब्दावली',
    },
    plannerHeading: 'निर्णय बिंदु और अधिकार-क्षेत्र राउटर',
    eventLabel: 'घटना का प्रकार',
    pathwayLabel: 'सेवा मार्ग',
    delayLabel: 'घटना के बाद बीता समय (विलंब अवधि)',
    correctionLabel: 'सुधार / त्रुटि का प्रकार',
    settingLabel: 'घटना स्थल का प्रकार',
    stateLabel: 'राज्य / केंद्रशासित प्रदेश (जहाँ घटना हुई)',
    localBodyLabel: 'स्थानीय निकाय स्तर (घटना स्थल)',
    urgentLabel: 'विवादित / तत्काल / नि:शुल्क कानूनी सहायता विकल्प दिखाएँ',
    authorityHeading: 'चार-स्तरीय प्राधिकरण विवरण',
    cautionsHeading: 'महत्वपूर्ण नियम, सावधानियाँ और परिवर्तन सूचनाएँ',
    pointOfUseSources: 'उपयोग स्थल पर आधिकारिक स्रोत एवं अद्यतनता',
    docsHeading: 'दस्तावेज़ तैयारी चेकलिस्ट',
    stagesHeading: 'प्रक्रिया के चरण और उनका अर्थ',
    statusesHeading: 'सामान्य आवेदन स्थितियों की व्याख्या',
    sourcesHeading: 'आधिकारिक स्रोत प्रमाणिकता एवं अद्यतनता सूची',
    trackerHeading: 'गोपनीयता-सुरक्षित स्थानीय ट्रैकर (कोई सर्वर सबमिशन नहीं)',
    correctionHeading: 'स्रोत सुधार रिपोर्ट ड्राफ्ट (केवल स्थानीय)',
    escalationHeading: 'सुरक्षित शिकायत निवारण स्तर एवं संबंधित मार्गदर्शिकाएँ',
    glossaryHeading: 'सरल भाषा में कानूनी शब्दावली',
    noDocsEmpty: 'चयनित फ़िल्टर से कोई दस्तावेज़ मेल नहीं खाता।',
    noSourcesEmpty: 'चयनित फ़िल्टर से कोई आधिकारिक स्रोत मेल नहीं खाता।',
    noTrackerEmpty: 'अभी कोई स्थानीय ट्रैकर प्रविष्टि नहीं है। एक मास्क किया हुआ नोट जोड़ें या उदाहरण लोड करें।',
    sampleLoadBtn: 'उदाहरण प्रविष्टियाँ लोड करें',
    exportTextBtn: 'सुरक्षित टेक्स्ट सारांश डाउनलोड करें',
    exportJsonBtn: 'सुरक्षित JSON सारांश डाउनलोड करें',
  },
});

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Place of Occurrence Rule',
    meaning:
      'Births, deaths, and stillbirths must be registered (and corrected) with the Registrar who covers the exact location where the event happened — not where the family currently lives.',
  },
  {
    term: 'Non-Availability Certificate (NAC)',
    meaning:
      'An official statement issued by the local Registrar after searching the register confirming that no entry exists for a given date/place. Usually mandatory before applying for delayed entry.',
  },
  {
    term: 'Marginal Note Entry (Section 15)',
    meaning:
      'Corrections or cancellations under Section 15 are written in the margin of the original register, signed and dated by the Registrar. The original entry is never erased or overwritten.',
  },
  {
    term: 'Clerical / Formal Error (Rule 11)',
    meaning:
      'Minor typographical mistakes such as a misspelled letter or transposed digit that can usually be rectified by the local Registrar after inquiry and documentary proof.',
  },
  {
    term: 'Executive Magistrate (BNSS s.14(1))',
    meaning:
      'District Magistrate (DM), Sub-Divisional Magistrate (SDM), or authorised Executive Magistrate empowered under the 2026 Amendment Act (s.13(3)) to order delayed registration for events between 1 and 2 years old.',
  },
  {
    term: 'JMFC Order (2026 Amendment s.13(3A))',
    meaning:
      'Under the Registration of Births and Deaths (Amendment) Act, 2026 (effective 1 October 2026), events reported more than 2 years after occurrence require an order from a Judicial Magistrate of the First Class (JMFC) having jurisdiction.',
  },
  {
    term: 'MCCD (Form 4 / 4A)',
    meaning:
      'Medical Certificate of Cause of Death issued by the attending medical practitioner (Form 4 for institutional deaths, Form 4A for non-institutional deaths) for official death registration.',
  },
]);
