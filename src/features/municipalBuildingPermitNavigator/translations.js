/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) copy for core UI controls and disclaimers (#7278).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Informational Civic Guide · Issue #7278',
    title: 'Municipal Building Permit & Completion Certificate Navigator',
    subtitle:
      'Plain-language guide to building-plan approval, scrutiny remarks, revised drawings, inspection scheduling, and completion or occupancy certificates across Indian local bodies.',
    badge: 'Not a Government Portal',
    skipLink: 'Skip to navigator workspace',
    disclaimerTitle: 'Important informational safeguard',
    disclaimerBody:
      'Civic Help Setu is independent and has no government affiliation. This guide does not submit applications, fetch live official status, issue approvals, calculate guaranteed fees, or confirm building compliance. Always verify rules, fees, and written orders directly with your competent authority.',
    languageLabel: 'Language',
    tabs: {
      workflow: '1. Pathway & Stages',
      scrutiny: '2. Scrutiny & Revisions',
      inspections: '3. Inspections & Certs',
      fees: '4. Fees & Escalation',
      sources: '5. Sources & Freshness',
      tracker: '6. Local Notes & Export',
      glossary: '7. Glossary',
    },
    labels: {
      jurisdiction: 'Local body / jurisdiction',
      buildingCategory: 'Building category',
      applicationPath: 'Application stage / goal',
      overlays: 'Special zone or statutory overlays (check all that apply)',
      hasDeficiencies: 'Scrutiny has raised written objections (include Revised Drawings stage)',
      referenceDate: 'Freshness check date',
      loadDemo: 'Load illustrative demo scenario',
      resetFilters: 'Reset filters',
    },
    states: {
      loadingTitle: 'Preparing workflow data',
      loadingMessage: 'Evaluating jurisdiction rules, stage dependencies, and source freshness locally in your browser...',
      errorTitle: 'Could not refresh navigator view',
      emptyTitle: 'No matching official sources',
      emptyMessage: 'Try clearing the search term or changing the freshness status filter.',
    },
    privacyNote: 'Privacy: Do not enter Aadhaar, PAN, phone numbers, exact plot IDs, or private names. Local notes are redacted and stored only if you opt in.',
  },
  hi: {
    eyebrow: 'सूचनात्मक नागरिक मार्गदर्शिका · Issue #7278',
    title: 'नगरपालिका भवन निर्माण अनुमति एवं पूर्णता प्रमाणपत्र नेविगेटर',
    subtitle:
      'भारत के विभिन्न स्थानीय निकायों में भवन नक्शा स्वीकृति, जाँच (स्क्रूटनी) आपत्तियाँ, संशोधित नक्शे, निरीक्षण समय-निर्धारण और पूर्णता / अधिभोग प्रमाणपत्र की सरल मार्गदर्शिका।',
    badge: 'सरकारी पोर्टल नहीं',
    skipLink: 'नेविगेटर कार्यक्षेत्र पर जाएँ',
    disclaimerTitle: 'महत्वपूर्ण सूचना एवं सुरक्षा सूचना',
    disclaimerBody:
      'Civic Help Setu एक स्वतंत्र मंच है और किसी सरकारी संस्था से संबद्ध नहीं है। यह मार्गदर्शिका आवेदन जमा नहीं करती, लाइव सरकारी स्थिति नहीं लाती, स्वीकृति जारी नहीं करती और न ही किसी शुल्क या अनुपालन की गारंटी देती है। नियम, शुल्क और लिखित आदेश हमेशा अपने सक्षम प्राधिकरण से सत्यापित करें।',
    languageLabel: 'भाषा',
    tabs: {
      workflow: '1. प्रक्रिया और चरण',
      scrutiny: '2. स्क्रूटनी और संशोधन',
      inspections: '3. निरीक्षण और प्रमाणपत्र',
      fees: '4. शुल्क और शिकायत',
      sources: '5. स्रोत और ताज़गी',
      tracker: '6. स्थानीय नोट्स और निर्यात',
      glossary: '7. शब्दावली',
    },
    labels: {
      jurisdiction: 'स्थानीय निकाय / क्षेत्राधिकार',
      buildingCategory: 'भवन श्रेणी',
      applicationPath: 'आवेदन का चरण / उद्देश्य',
      overlays: 'विशेष क्षेत्र या वैधानिक नियम (जो लागू हो चुनें)',
      hasDeficiencies: 'स्क्रूटनी में लिखित आपत्तियाँ आई हैं (संशोधित नक्शा चरण जोड़ें)',
      referenceDate: 'ताज़गी जाँच तिथि',
      loadDemo: 'उदाहरण परिदृश्य लोड करें',
      resetFilters: 'फ़िल्टर रीसेट करें',
    },
    states: {
      loadingTitle: 'वर्कफ़्लो डेटा तैयार किया जा रहा है',
      loadingMessage: 'आपके ब्राउज़र में स्थानीय स्तर पर क्षेत्राधिकार नियम, चरण निर्भरता और स्रोत ताज़गी जाँची जा रही है...',
      errorTitle: 'नेविगेटर दृश्य रिफ्रेश नहीं हो सका',
      emptyTitle: 'कोई मेल खाता आधिकारिक स्रोत नहीं मिला',
      emptyMessage: 'खोज शब्द साफ़ करें या ताज़गी स्थिति फ़िल्टर बदलें।',
    },
    privacyNote: 'गोपनीयता: आधार, पैन, फ़ोन नंबर, सटीक प्लॉट आईडी या निजी नाम दर्ज न करें। स्थानीय नोट्स केवल आपकी सहमति पर और रेडैक्ट करके सहेजे जाते हैं।',
  },
});

export function getCopy(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
