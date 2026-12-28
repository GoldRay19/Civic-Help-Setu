/**
 * @file translations.js
 * @description Localized UI copy (English & Hindi) for the Public Legal Aid
 * Eligibility, Lawyer Assignment and Follow-Up Tracker (#6946).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    skipLink: 'Skip to legal aid tracker workspace',
    eyebrow: 'Civic Navigation Guide',
    title: 'Public Legal Aid Eligibility, Lawyer Assignment & Follow-Up Tracker',
    subtitle:
      'Jurisdiction-aware guide for central (NALSA/SCLSC), state (SLSA/HCLSC), district (DLSA/LADCS), and local (TLSC) legal aid workflows, document preparation, and local follow-up.',
    badgeText: 'Information & Navigation Aid Only',
    languageLabel: 'Language',
    disclaimerTitle: 'Important Scope & Non-Determination Notice',
    offlineBanner:
      '[OFFLINE] You appear to be offline. All local guidance, checklists, and privacy checks continue working offline; external official portal links require connectivity.',
    tabs: {
      route: '1. Eligibility & Route',
      docs: '2. Document Prep',
      tracker: '3. Assignment Tracker',
      stages: '4. Process Stages',
      escalation: '5. Safe Escalation',
      sources: '6. Sources & Freshness',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdiction: 'State / UT / Jurisdiction',
      tier: 'Administrative Tier',
      eligibility: 'Section 12 Eligibility Basis (Informational)',
      matter: 'Matter / Forum Type',
      urgentHearing: 'Urgent court date or custody matter?',
      alreadyAssigned: 'Already assigned a panel lawyer / LADCS counsel?',
      yes: 'Yes',
      no: 'No',
    },
    consentLabel:
      'I consent to save my non-sensitive checklist selections and notes ONLY in this browser (no server upload, automatic redaction enabled).',
    saveBtn: 'Save Local Draft',
    clearBtn: 'Clear Saved Data',
    exportTxtBtn: 'Export Redacted Summary (.txt)',
    exportJsonBtn: 'Export Redacted Draft (.json)',
    loadingTitle: 'Loading legal aid tracker',
    loadingMessage: 'Preparing local jurisdiction-aware guidance...',
    emptyTitle: 'No matching source records',
    emptyMessage: 'Try resetting the tier or freshness filters to view all official legal aid references.',
    errorTitle: 'Unable to display local tracker view',
    errorMessage: 'A local rendering state prevented this view from displaying. Try reloading the local view.',
    retryLabel: 'Return to Tracker',
  },
  hi: {
    skipLink: 'विधिक सहायता ट्रैकर कार्यक्षेत्र पर जाएं',
    eyebrow: 'नागरिक मार्गदर्शन',
    title: 'सार्वजनिक विधिक सहायता पात्रता, वकील आवंटन एवं फॉलो-अप ट्रैकर',
    subtitle:
      'केंद्र (NALSA/SCLSC), राज्य (SLSA/HCLSC), जिला (DLSA/LADCS) और स्थानीय (TLSC) विधिक सहायता प्रक्रिया, दस्तावेज़ तैयारी और स्थानीय फॉलो-अप के लिए क्षेत्राधिकार-आधारित मार्गदर्शिका।',
    badgeText: 'केवल सूचना एवं मार्गदर्शन',
    languageLabel: 'भाषा',
    disclaimerTitle: 'महत्वपूर्ण दायरा एवं सूचना',
    offlineBanner:
      '[ऑफ़लाइन] आप ऑफ़लाइन प्रतीत होते हैं। सभी स्थानीय मार्गदर्शन, चेकलिस्ट और गोपनीयता जाँच ऑफ़लाइन काम करते रहते हैं; आधिकारिक पोर्टल लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    tabs: {
      route: '1. पात्रता और मार्ग',
      docs: '2. दस्तावेज़ तैयारी',
      tracker: '3. आवंटन ट्रैकर',
      stages: '4. प्रक्रिया चरण',
      escalation: '5. सुरक्षित शिकायत',
      sources: '6. स्रोत एवं अद्यतन स्थिति',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdiction: 'राज्य / केंद्र शासित प्रदेश / क्षेत्राधिकार',
      tier: 'प्रशासनिक स्तर',
      eligibility: 'धारा 12 पात्रता आधार (केवल सूचनात्मक)',
      matter: 'मामले / मंच का प्रकार',
      urgentHearing: 'क्या तत्काल सुनवाई या हिरासत का मामला है?',
      alreadyAssigned: 'क्या पैनल वकील / LADCS नियुक्त किया जा चुका है?',
      yes: 'हाँ',
      no: 'नहीं',
    },
    consentLabel:
      'मैं केवल इस ब्राउज़र में अपनी गैर-संवेदनशील चेकलिस्ट और नोट्स सहेजने की सहमति देता/देती हूँ (कोई सर्वर अपलोड नहीं, स्वचालित गोपनीयता संरक्षण)।',
    saveBtn: 'स्थानीय ड्राफ्ट सहेजें',
    clearBtn: 'सहेजा गया डेटा हटाएँ',
    exportTxtBtn: 'रेडैक्टेड सारांश डाउनलोड (.txt)',
    exportJsonBtn: 'रेडैक्टेड ड्राफ्ट डाउनलोड (.json)',
    loadingTitle: 'विधिक सहायता ट्रैकर लोड हो रहा है',
    loadingMessage: 'स्थानीय क्षेत्राधिकार-आधारित मार्गदर्शन तैयार किया जा रहा है...',
    emptyTitle: 'कोई मेल खाने वाला स्रोत रिकॉर्ड नहीं मिला',
    emptyMessage: 'सभी आधिकारिक स्रोत देखने के लिए फ़िल्टर रीसेट करें।',
    errorTitle: 'स्थानीय ट्रैकर दृश्य दिखाने में असमर्थ',
    errorMessage: 'एक स्थानीय स्थिति के कारण यह दृश्य उपलब्ध नहीं है। पुनः प्रयास करें।',
    retryLabel: 'ट्रैकर पर वापस लौटें',
  },
};

export function getCopy(language = 'en') {
  return COPY[language] || COPY.en;
}
