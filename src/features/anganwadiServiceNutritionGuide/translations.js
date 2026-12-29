/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the
 * Anganwadi Service Access and Nutrition Entitlement Grievance Guide (#7331).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

const COPY = {
  en: {
    eyebrow: 'ICDS • Saksham Anganwadi & Poshan 2.0 • NFSA 2013',
    badgeText: 'Free Informational Guide',
    title: 'Anganwadi Service Access & Nutrition Entitlement Grievance Guide',
    subtitle:
      'Navigate centre access, statutory supplementary nutrition norms, missed services, Poshan Tracker record corrections, and tiered ICDS / NFSA escalation — while protecting family and child privacy.',
    disclaimerHeading: 'Independent informational guide — NOT a government portal',
    disclaimerBody:
      'Civic Help Setu is an independent information and navigation aid only. It is NOT affiliated with MoWCD, ICDS, or Poshan Tracker, does NOT verify live centre stock or open status, does NOT guarantee outcomes, and collects zero child or family personal data.',
    offlineNotice:
      '[OFFLINE] You appear to be offline. All local guidance, checklists, and statutory norms remain available. Official government links require an internet connection.',
    languageLabel: 'Display language',
    viewStateLabel: 'Guide view preview',
    tabs: {
      route: '1. Route & Entitlement',
      docs: '2. Evidence Checklist',
      followUp: '3. Follow-Up Tracker',
      stages: '4. Process & Statuses',
      escalation: '5. ICDS Escalation',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdiction: 'State / UT jurisdiction',
      tier: 'Authority level',
      pathway: 'What do you need help with?',
      beneficiary: 'Beneficiary category (do NOT enter names)',
      aspirationalDistrict: 'Is this block in an Aspirational District or North-Eastern Region (NER)?',
      aspirationalUnknown: 'Not sure — check with CDPO',
      aspirationalYes: 'Yes (Aspirational District / NER)',
      aspirationalNo: 'No / Outside notified area',
      serviceDate: 'Date of missed service or written request (optional)',
    },
    sections: {
      provenance: 'Point-of-Use Provenance',
      entitlementVsAvailability: 'Entitlement vs. Live Availability',
      entitlementHeading: 'Statutory Entitlement (Law / Guidelines)',
      availabilityHeading: 'Current Local Centre Availability',
      availabilityStatus: 'Not verified live — no official API integration',
      sixServices: '6 Core ICDS Services',
      checklistHeading: 'Privacy-Safe Evidence & Document Checklist',
      followUpHeading: 'Non-Binding Follow-Up Prompts',
      stagesHeading: 'Step-by-Step Resolution Path',
      statusDecoderHeading: 'How to Read Status Labels',
      escalationHeading: 'Tiered ICDS & NFSA Escalation Ladder',
      sourcesHeading: 'Verified Official Sources & Freshness',
      correctionHeading: 'Draft a Local Correction Report (Unsent)',
      glossaryHeading: 'Plain-Language Glossary',
      consentHeading: 'Optional Browser-Local Draft Storage',
      notesLabel: 'Optional non-personal preparation note',
      authorityNoteLabel: 'Optional local block/office name (no personal names or phone numbers)',
    },
    actions: {
      exportTxt: 'Export Redacted .txt',
      exportJson: 'Export Redacted .json',
      print: 'Print / Save PDF',
      saveConsent: 'Enable local draft saving',
      clearDraft: 'Withdraw consent & delete saved draft',
      generateCorrection: 'Generate local correction draft',
      resetView: 'Return to live guide',
    },
    states: {
      loadingTitle: 'Loading Anganwadi guide',
      loadingMessage: 'Preparing local ICDS & NFSA guidance without contacting external servers...',
      emptyTitle: 'No matching source records',
      emptyMessage: 'Try clearing the source search query or switching the freshness filter.',
      errorTitle: 'Unable to display local guide view',
      errorMessage: 'A preview error occurred inside the local workspace. No data left your browser.',
    },
  },
  hi: {
    eyebrow: 'ICDS • सक्षम आंगनवाड़ी एवं पोषण 2.0 • NFSA 2013',
    badgeText: 'निःशुल्क सूचना मार्गदर्शिका',
    title: 'आंगनवाड़ी सेवा पहुँच एवं पोषण अधिकार शिकायत मार्गदर्शिका',
    subtitle:
      'केंद्र पहुँच, वैधानिक पूरक पोषण मानक, छूटी सेवाएँ, पोषण ट्रैकर रिकॉर्ड सुधार और ICDS / NFSA शिकायत निवारण स्तर देखें — परिवार और बच्चों की गोपनीयता सुरक्षित रखते हुए।',
    disclaimerHeading: 'स्वतंत्र सूचना मार्गदर्शिका — सरकारी पोर्टल नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु केवल एक स्वतंत्र सूचना और मार्गदर्शन उपकरण है। यह MoWCD, ICDS या पोषण ट्रैकर से संबद्ध नहीं है, लाइव स्टॉक या केंद्र खुलने की स्थिति की पुष्टि नहीं करता, परिणाम की गारंटी नहीं देता और बच्चों/परिवार का कोई व्यक्तिगत डेटा एकत्र नहीं करता।',
    offlineNotice:
      '[OFFLINE] आप ऑफ़लाइन प्रतीत होते हैं। सभी स्थानीय मार्गदर्शन, चेकलिस्ट और वैधानिक मानक उपलब्ध रहेंगे। सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    languageLabel: 'भाषा चुनें',
    viewStateLabel: 'दृश्य पूर्वावलोकन',
    tabs: {
      route: '1. मार्गदर्शन व पात्रता',
      docs: '2. साक्ष्य चेकलिस्ट',
      followUp: '3. फॉलो-अप ट्रैकर',
      stages: '4. प्रक्रिया व स्थिति',
      escalation: '5. ICDS शिकायत स्तर',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdiction: 'राज्य / केंद्र शासित प्रदेश',
      tier: 'अधिकारी स्तर',
      pathway: 'आपको किस विषय में सहायता चाहिए?',
      beneficiary: 'लाभार्थी श्रेणी (नाम न लिखें)',
      aspirationalDistrict: 'क्या यह ब्लॉक आकांक्षी जिला (Aspirational District) या पूर्वोत्तर क्षेत्र (NER) में है?',
      aspirationalUnknown: 'निश्चित नहीं — CDPO से पुष्टि करें',
      aspirationalYes: 'हाँ (आकांक्षी जिला / NER)',
      aspirationalNo: 'नहीं / अधिसूचित क्षेत्र से बाहर',
      serviceDate: 'छूटी सेवा या लिखित शिकायत की तिथि (वैकल्पिक)',
    },
    sections: {
      provenance: 'स्रोत एवं सत्यापन विवरण',
      entitlementVsAvailability: 'वैधानिक अधिकार बनाम वास्तविक उपलब्धता',
      entitlementHeading: 'वैधानिक पात्रता (कानून / दिशानिर्देश)',
      availabilityHeading: 'वर्तमान स्थानीय केंद्र उपलब्धता',
      availabilityStatus: 'लाइव सत्यापित नहीं — कोई आधिकारिक API एकीकरण नहीं',
      sixServices: '6 प्रमुख ICDS सेवाएँ',
      checklistHeading: 'गोपनीयता-सुरक्षित साक्ष्य एवं दस्तावेज़ चेकलिस्ट',
      followUpHeading: 'गैर-बाध्यकारी फॉलो-अप संकेत',
      stagesHeading: 'चरणबद्ध समाधान प्रक्रिया',
      statusDecoderHeading: 'स्थिति लेबल का अर्थ',
      escalationHeading: 'स्तरीय ICDS एवं NFSA शिकायत पदानुक्रम',
      sourcesHeading: 'सत्यापित आधिकारिक स्रोत एवं अद्यतन स्थिति',
      correctionHeading: 'स्थानीय सुधार रिपोर्ट ड्राफ्ट बनाएँ (भेजा नहीं जाता)',
      glossaryHeading: 'सरल शब्दावली',
      consentHeading: 'वैकल्पिक ब्राउज़र-स्थानीय ड्राफ्ट संग्रहण',
      notesLabel: 'वैकल्पिक गैर-व्यक्तिगत तैयारी टिप्पणी',
      authorityNoteLabel: 'वैकल्पिक ब्लॉक/कार्यालय का नाम (व्यक्तिगत नाम या फोन न लिखें)',
    },
    actions: {
      exportTxt: 'संशोधित .txt निर्यात करें',
      exportJson: 'संशोधित .json निर्यात करें',
      print: 'प्रिंट / PDF सहेजें',
      saveConsent: 'स्थानीय ड्राफ्ट सहेजना चालू करें',
      clearDraft: 'सहमति वापस लें व ड्राफ्ट हटाएँ',
      generateCorrection: 'स्थानीय सुधार ड्राफ्ट बनाएँ',
      resetView: 'मार्गदर्शिका पर लौटें',
    },
    states: {
      loadingTitle: 'आंगनवाड़ी मार्गदर्शिका लोड हो रही है',
      loadingMessage: 'बाहरी सर्वर से जुड़े बिना स्थानीय ICDS एवं NFSA मार्गदर्शन तैयार किया जा रहा है...',
      emptyTitle: 'कोई मेल खाने वाला स्रोत नहीं मिला',
      emptyMessage: 'खोज शब्द हटाएँ या स्थिति फ़िल्टर बदलकर पुनः प्रयास करें।',
      errorTitle: 'स्थानीय दृश्य दिखाने में असमर्थ',
      errorMessage: 'ब्राउज़र के स्थानीय कार्यक्षेत्र में त्रुटि हुई। कोई भी डेटा बाहर नहीं भेजा गया।',
    },
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
