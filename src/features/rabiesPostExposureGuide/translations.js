/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the
 * Rabies Post-Exposure Public Health Referral and Vaccine Availability Guide
 * (#7329).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    eyebrow: 'Public Health Referral Guide',
    badgeText: 'No Live Stock API',
    title: 'Rabies Post-Exposure Public Health Referral and Vaccine Availability Guide',
    subtitle:
      'Safety-first referral workflow for urgent official care pathways after possible exposure, public facility discovery checks, document preparation, follow-up prompts, and safe escalation when ARV or RIG is unavailable.',
    languageLabel: 'Display language',
    offlineBanner:
      '[OFFLINE] You are currently offline. All local guide steps, checklists, and escalation notes stay usable, but external .gov.in links require an internet connection.',
    liveStockBanner:
      '[UNAVAILABLE] Live ARV/RIG vaccine stock is NOT connected. Always confirm availability directly with the public hospital or clinic.',
    emergencyHeading: 'Urgent Medical Assessment Comes First',
    disclaimerLabel: 'Independent platform notice:',
    tabs: {
      route: '1. Urgent Care & Routing',
      facilities: '2. Facility Discovery',
      docs: '3. Document Checklist',
      followUp: '4. Follow-Up Prompts',
      escalation: '5. Escalation Ladder',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    routing: {
      jurisdictionLabel: 'State / Union Territory',
      tierLabel: 'Authority / Facility Level',
      pathwayLabel: 'Care Pathway',
      exposureLabel: 'Exposure Context (Educational Reference Only)',
      clinicalBoundary:
        'Clinical boundary: Only a qualified clinician can determine exposure category, wound treatment, tetanus need, ARV schedule, and RIG indication.',
      feeNoteLabel: 'Fee Policy Note',
      deadlineNoteLabel: 'Timing / Deadline Note',
      stockNoteLabel: 'Live Availability Status',
      boundaryNoteLabel: 'Jurisdiction Boundary Note',
      provenanceHeading: 'Point-of-Use Provenance',
      authorityLabel: 'Authority',
      sourceLabel: 'Official Source',
      verifiedLabel: 'Last Verified',
      geographyLabel: 'Jurisdiction',
      versionLabel: 'Rule Version',
      firstStepsHeading: 'Immediate First-Response Steps',
    },
    storage: {
      heading: 'Local Draft Notes (Consent-Gated & Redacted)',
      notesLabel: 'Non-sensitive personal notes (do not enter IDs, phones, or names)',
      notesPlaceholder: 'Example: Confirm District Hospital OPD hours before Day 3 follow-up visit.',
      consentLabel: 'I consent to saving my redacted checklist and notes only in this browser.',
      saveBtn: 'Save Local Draft',
      clearBtn: 'Withdraw Consent & Purge Draft',
      exportTxtBtn: 'Download Redacted .txt',
      exportJsonBtn: 'Download Redacted .json',
      savedSuccess: 'Redacted draft saved locally in your browser.',
      consentRequired: 'Check the consent box first before saving locally.',
      clearedSuccess: 'Consent withdrawn and local draft purged.',
      redactionWarningPrefix: 'Sensitive patterns were redacted automatically:',
    },
    viewControls: {
      heading: 'Display State Preview',
      ready: 'Normal View',
      loading: 'Loading State',
      empty: 'Empty State',
      error: 'Error State',
    },
    states: {
      loadingTitle: 'Loading rabies referral guide',
      loadingMsg: 'Preparing jurisdiction profiles, checklists, and official source records locally...',
      emptyTitle: 'No matching source records',
      emptyMsg: 'No official records matched the active filter. Reset filters to view all verified, outdated, conflicting, incomplete, and unavailable entries.',
      resetAction: 'Reset Filters',
      errorTitle: 'Unable to display local guide view',
      errorMsg: 'The view encountered a simulated display failure. Local guidance remains safely available — retry to restore.',
      retryLabel: 'Restore Guide View',
    },
    sources: {
      heading: 'Official Sources & Freshness Audit',
      searchLabel: 'Filter sources by keyword',
      statusLabel: 'Filter by verification status',
      dataKindLabel: 'Filter by record kind',
      allOption: 'All',
      openExternal: 'Open official portal',
      demoBadge: '[ILLUSTRATIVE DEMO]',
    },
    correction: {
      heading: 'Report a Link or Information Correction (Local Draft Only)',
      intro:
        'Generate a privacy-safe JSON draft describing an outdated link, conflicting policy, or accessibility issue. Nothing is transmitted over the internet.',
      issueTypeLabel: 'Issue type',
      geographyLabel: 'Affected State, UT, District, or Facility level',
      sourceUrlLabel: 'Optional official HTTPS .gov.in / .nic.in URL',
      summaryLabel: 'Short description (min 15 chars, no personal data)',
      submitBtn: 'Generate Local Correction Draft',
      successTitle: 'Local correction draft created (not sent)',
      downloadBtn: 'Download Draft JSON',
    },
    glossary: {
      heading: 'Plain-Language Public Health Glossary',
    },
  },
  hi: {
    eyebrow: 'जन-स्वास्थ्य रेफरल मार्गदर्शिका',
    badgeText: 'लाइव स्टॉक API नहीं है',
    title: 'रेबीज़ पोस्ट-एक्सपोज़र जन-स्वास्थ्य रेफरल और वैक्सीन उपलब्धता मार्गदर्शिका',
    subtitle:
      'संभावित जोखिम के बाद तुरंत आधिकारिक चिकित्सा मार्ग, सरकारी अस्पताल खोज जाँच, दस्तावेज़ तैयारी, फॉलो-अप अनुस्मारक और ARV/RIG उपलब्ध न होने पर सुरक्षित एस्केलेशन मार्गदर्शिका।',
    languageLabel: 'भाषा चुनें',
    offlineBanner:
      '[OFFLINE] आप अभी ऑफ़लाइन हैं। स्थानीय चरण, चेकलिस्ट और एस्केलेशन नोट्स काम करेंगे, लेकिन बाहरी .gov.in लिंक के लिए इंटरनेट आवश्यक है।',
    liveStockBanner:
      '[UNAVAILABLE] लाइव ARV/RIG वैक्सीन स्टॉक इस पोर्टल से जुड़ा नहीं है। हमेशा सीधे सरकारी अस्पताल या क्लिनिक से पुष्टि करें।',
    emergencyHeading: 'तुरंत योग्य चिकित्सक से जाँच सबसे पहली प्राथमिकता है',
    disclaimerLabel: 'स्वतंत्र मंच सूचना:',
    tabs: {
      route: '1. आपात देखभाल व मार्ग',
      facilities: '2. सरकारी केंद्र खोज',
      docs: '3. दस्तावेज़ चेकलिस्ट',
      followUp: '4. फॉलो-अप अनुस्मारक',
      escalation: '5. एस्केलेशन सीढ़ी',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    routing: {
      jurisdictionLabel: 'राज्य / केंद्र शासित प्रदेश',
      tierLabel: 'प्राधिकरण / केंद्र स्तर',
      pathwayLabel: 'देखभाल मार्ग',
      exposureLabel: 'संपर्क संदर्भ (केवल शैक्षणिक जानकारी)',
      clinicalBoundary:
        'चिकित्सीय सीमा: श्रेणी, घाव उपचार, टेटनस आवश्यकता, ARV कार्यक्रम और RIG का निर्णय केवल योग्य चिकित्सक करता है।',
      feeNoteLabel: 'शुल्क नीति सूचना',
      deadlineNoteLabel: 'समय / समय-सीमा सूचना',
      stockNoteLabel: 'लाइव उपलब्धता स्थिति',
      boundaryNoteLabel: 'अधिकार क्षेत्र सीमा सूचना',
      provenanceHeading: 'स्रोत एवं सत्यापन विवरण',
      authorityLabel: 'प्राधिकरण',
      sourceLabel: 'आधिकारिक स्रोत',
      verifiedLabel: 'अंतिम सत्यापन',
      geographyLabel: 'अधिकार क्षेत्र',
      versionLabel: 'नियम संस्करण',
      firstStepsHeading: 'तत्काल प्राथमिक चरण',
    },
    storage: {
      heading: 'स्थानीय ड्राफ़्ट नोट्स (सहमति-आधारित व रेडैक्टेड)',
      notesLabel: 'गैर-संवेदनशील नोट्स (पहचान पत्र, फ़ोन या नाम न लिखें)',
      notesPlaceholder: 'उदाहरण: Day 3 से पहले जिला अस्पताल OPD का समय सत्यापित करें।',
      consentLabel: 'मैं अपनी रेडैक्टेड चेकलिस्ट व नोट्स केवल इसी ब्राउज़र में सहेजने की सहमति देता/देती हूँ।',
      saveBtn: 'स्थानीय ड्राफ़्ट सहेजें',
      clearBtn: 'सहमति हटाएँ व ड्राफ़्ट मिटाएँ',
      exportTxtBtn: 'रेडैक्टेड .txt डाउनलोड करें',
      exportJsonBtn: 'रेडैक्टेड .json डाउनलोड करें',
      savedSuccess: 'रेडैक्टेड ड्राफ़्ट आपके ब्राउज़र में सहेजा गया।',
      consentRequired: 'सहेजने से पहले सहमति बॉक्स चुनें।',
      clearedSuccess: 'सहमति हटा दी गई और स्थानीय ड्राफ़्ट मिटा दिया गया।',
      redactionWarningPrefix: 'संवेदनशील जानकारी स्वतः हटाई गई:',
    },
    viewControls: {
      heading: 'स्थिति पूर्वावलोकन',
      ready: 'सामान्य दृश्य',
      loading: 'लोडिंग स्थिति',
      empty: 'खाली स्थिति',
      error: 'त्रुटि स्थिति',
    },
    states: {
      loadingTitle: 'रेबीज़ रेफरल मार्गदर्शिका लोड हो रही है',
      loadingMsg: 'अधिकार क्षेत्र प्रोफ़ाइल, चेकलिस्ट और आधिकारिक स्रोत स्थानीय रूप से तैयार किए जा रहे हैं...',
      emptyTitle: 'कोई मिलान स्रोत नहीं मिला',
      emptyMsg: 'चयनित फ़िल्टर से कोई रिकॉर्ड नहीं मिला। सभी रिकॉर्ड देखने के लिए फ़िल्टर रीसेट करें।',
      resetAction: 'फ़िल्टर रीसेट करें',
      errorTitle: 'स्थानीय दृश्य दिखाने में त्रुटि',
      errorMsg: 'यह एक सिम्युलेटेड त्रुटि दृश्य है। पुनर्स्थापित करने के लिए पुनः प्रयास करें।',
      retryLabel: 'दृश्य पुनर्स्थापित करें',
    },
    sources: {
      heading: 'आधिकारिक स्रोत व अद्यतन स्थिति',
      searchLabel: 'कीवर्ड से स्रोत खोजें',
      statusLabel: 'सत्यापन स्थिति फ़िल्टर',
      dataKindLabel: 'रिकॉर्ड प्रकार फ़िल्टर',
      allOption: 'सभी',
      openExternal: 'आधिकारिक पोर्टल खोलें',
      demoBadge: '[उदाहरण / DEMO]',
    },
    correction: {
      heading: 'लिंक या जानकारी सुधार रिपोर्ट (केवल स्थानीय ड्राफ़्ट)',
      intro:
        'पुराने लिंक, परस्पर विरोधी नीति या पहुँच समस्या का गोपनीयता-सुरक्षित JSON ड्राफ़्ट बनाएँ। कुछ भी इंटरनेट पर नहीं भेजा जाता।',
      issueTypeLabel: 'समस्या का प्रकार',
      geographyLabel: 'प्रभावित राज्य, जिला या केंद्र स्तर',
      sourceUrlLabel: 'वैकल्पिक आधिकारिक HTTPS .gov.in / .nic.in URL',
      summaryLabel: 'संक्षिप्त विवरण (न्यूनतम 15 अक्षर, निजी डेटा नहीं)',
      submitBtn: 'स्थानीय सुधार ड्राफ़्ट बनाएँ',
      successTitle: 'स्थानीय सुधार ड्राफ़्ट तैयार (भेजा नहीं गया)',
      downloadBtn: 'ड्राफ़्ट JSON डाउनलोड करें',
    },
    glossary: {
      heading: 'सरल जन-स्वास्थ्य शब्दावली',
    },
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
