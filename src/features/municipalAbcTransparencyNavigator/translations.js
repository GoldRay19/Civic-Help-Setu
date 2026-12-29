/**
 * @file translations.js
 * @description Plain-language bilingual UI strings (English `en` and Hindi `hi`)
 * for the Municipal Animal Birth Control Programme Transparency Navigator (#7328).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    eyebrow: 'Civic Service Transparency Navigator',
    title: 'Municipal Animal Birth Control Programme Transparency Navigator',
    subtitle:
      'Independent citizen guide to verifying authorised ABC programmes, understanding sterilisation and anti-rabies vaccination oversight, preparing redacted service-gap evidence, and finding official follow-up channels under ABC Rules, 2023.',
    badge: 'Independent Guide • No Live Data',
    offlineBanner:
      '[OFFLINE] Your browser appears offline. All static rules, checklists, and safety guidance remain usable locally; external .gov.in / .nic.in links require internet access.',
    safetyHeading: 'Safety First — No Untrained Handling',
    languageLabel: 'Language',
    demoStateLabel: 'View State',
    tabs: {
      route: '1. Route & Rules',
      checklist: '2. Evidence Checklist',
      oversight: '3. Oversight Stages',
      followup: '4. Follow-Up & Status',
      escalation: '5. Safe Escalation',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    routingHeading: 'Jurisdiction-Aware Routing',
    routingIntro:
      'Select your State/UT, authority tier, pathway, and concern category to view the applicable official authority, source provenance, and safety cautions. Nothing is sent over the network.',
    jurisdictionLabel: 'State / Union Territory',
    tierLabel: 'Authority Tier',
    pathwayLabel: 'Citizen Pathway',
    concernLabel: 'Specific Concern Category',
    provenanceTitle: 'Point-of-Use Provenance',
    feeHeading: 'Official Fee Note',
    deadlineHeading: 'Official Timeline / SLA Note',
    noLiveNote:
      'No live municipal API integration: verify active ABC centres, tender orders, and camp schedules directly on the linked official portal.',
    saveDraftHeading: 'Optional Local Draft Storage (Consent-Gated)',
    consentLabel:
      'I consent to saving this redacted draft locally in my browser only (zero server upload).',
    notesLabel: 'Optional non-personal preparation notes',
    notesPlaceholder:
      'Example: Verified notice date for Ward 12. Do NOT enter names, phone numbers, Aadhaar, or feeder GPS coordinates.',
    authorityNoteLabel: 'Optional local body name (no street addresses)',
    authorityNotePlaceholder: 'Example: Municipal Corporation Veterinary Cell',
    saveBtn: 'Save Redacted Draft Locally',
    clearBtn: 'Withdraw Consent & Purge Draft',
    exportTxtBtn: 'Export Summary (.txt)',
    exportJsonBtn: 'Export Summary (.json)',
    printBtn: 'Print Guide',
    loadingTitle: 'Loading ABC transparency navigator',
    loadingMessage: 'Preparing local official-source catalog and routing rules...',
    emptyTitle: 'No matching source records',
    emptyMessage: 'Try clearing filters or selecting All Jurisdictions to review catalogued official sources.',
    errorTitle: 'Unable to display local guide view',
    errorMessage: 'An unexpected local display state occurred. Reset to the verified local catalog to continue.',
    retryLabel: 'Return to Guide',
    successSaved: 'Redacted draft saved locally in your browser.',
    successCleared: 'Consent withdrawn and local draft purged.',
    consentRequiredError: 'Please check the local-storage consent box before saving a draft.',
    sensitiveWarningPrefix: 'Privacy protection alert: potential sensitive data detected',
    filingDateLabel: 'Optional local grievance filing date (YYYY-MM-DD)',
    filingDateHint:
      'Used strictly to compute non-binding local follow-up prompts (+7, +15, +30 days). Actual SLAs come only from your municipality’s official charter.',
    exportHeading: 'Export Redacted Local Summary',
  },
  hi: {
    eyebrow: 'नागरिक सेवा पारदर्शिता नेविगेटर',
    title: 'नगरपालिका पशु जन्म नियंत्रण (ABC) कार्यक्रम पारदर्शिता नेविगेटर',
    subtitle:
      'ABC नियम, 2023 के अंतर्गत अधिकृत ABC कार्यक्रमों की जानकारी सत्यापित करने, नसबंदी व रेबीज़-रोधी टीकाकरण निगरानी को समझने, सेवा-अंतर की गोपनीय साक्ष्य सूची बनाने और आधिकारिक फॉलो-अप चैनल खोजने हेतु स्वतंत्र नागरिक मार्गदर्शिका।',
    badge: 'स्वतंत्र मार्गदर्शिका • लाइव डेटा नहीं',
    offlineBanner:
      '[OFFLINE] आपका ब्राउज़र ऑफ़लाइन है। सभी स्थानीय नियम, चेकलिस्ट और सुरक्षा मार्गदर्शन उपलब्ध हैं; बाहरी .gov.in / .nic.in लिंक के लिए इंटरनेट आवश्यक है।',
    safetyHeading: 'सुरक्षा सर्वप्रथम — अप्रशिक्षित हैंडलिंग न करें',
    languageLabel: 'भाषा',
    demoStateLabel: 'दृश्य स्थिति',
    tabs: {
      route: '1. रूट और नियम',
      checklist: '2. साक्ष्य चेकलिस्ट',
      oversight: '3. निगरानी चरण',
      followup: '4. फॉलो-अप और स्थिति',
      escalation: '5. सुरक्षित शिकायत सीढ़ी',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट करें',
      glossary: '8. शब्दावली',
    },
    routingHeading: 'क्षेत्राधिकार-आधारित मार्गदर्शन',
    routingIntro:
      'अपना राज्य/केंद्रशासित प्रदेश, प्राधिकरण स्तर, मार्ग और विषय चुनें। यह टूल नेटवर्क पर कोई डेटा नहीं भेजता।',
    jurisdictionLabel: 'राज्य / केंद्रशासित प्रदेश',
    tierLabel: 'प्राधिकरण स्तर',
    pathwayLabel: 'नागरिक मार्ग',
    concernLabel: 'संबंधित विषय श्रेणी',
    provenanceTitle: 'स्रोत एवं सत्यापन विवरण',
    feeHeading: 'आधिकारिक शुल्क टिप्पणी',
    deadlineHeading: 'आधिकारिक समय-सीमा टिप्पणी',
    noLiveNote:
      'कोई लाइव नगर निगम API एकीकरण नहीं है: सक्रिय केंद्रों और शेड्यूल की पुष्टि सीधे आधिकारिक पोर्टल पर करें।',
    saveDraftHeading: 'वैकल्पिक स्थानीय ड्राफ्ट संग्रहण (सहमति-आधारित)',
    consentLabel:
      'मैं केवल अपने ब्राउज़र में इस सुरक्षित/संशोधित ड्राफ्ट को सहेजने की सहमति देता/देती हूँ (कोई सर्वर अपलोड नहीं)।',
    notesLabel: 'वैकल्पिक गैर-व्यक्तिगत नोट्स',
    notesPlaceholder:
      'उदाहरण: वार्ड 12 नोटिस तिथि की जाँच की। नाम, फ़ोन नंबर, आधार या फीडर का सटीक स्थान न लिखें।',
    authorityNoteLabel: 'वैकल्पिक स्थानीय निकाय का नाम (पता नहीं)',
    authorityNotePlaceholder: 'उदाहरण: नगर निगम पशु चिकित्सा प्रकोष्ठ',
    saveBtn: 'ड्राफ्ट स्थानीय रूप से सहेजें',
    clearBtn: 'सहमति वापस लें और ड्राफ्ट मिटाएँ',
    exportTxtBtn: 'सारांश डाउनलोड (.txt)',
    exportJsonBtn: 'सारांश डाउनलोड (.json)',
    printBtn: 'प्रिंट करें',
    loadingTitle: 'ABC पारदर्शिता नेविगेटर लोड हो रहा है',
    loadingMessage: 'आधिकारिक स्रोत कैटलॉग और नियम तैयार हो रहे हैं...',
    emptyTitle: 'कोई मेल खाने वाला स्रोत नहीं मिला',
    emptyMessage: 'फ़िल्टर हटाएँ या सभी क्षेत्राधिकार चुनकर आधिकारिक स्रोत देखें।',
    errorTitle: 'स्थानीय मार्गदर्शिका दिखाने में असमर्थ',
    errorMessage: 'एक अस्थायी स्थानीय दृश्य त्रुटि आई। आगे बढ़ने के लिए मार्गदर्शिका रीसेट करें।',
    retryLabel: 'मार्गदर्शिका पर लौटें',
    successSaved: 'संशोधित ड्राफ्ट आपके ब्राउज़र में सहेजा गया।',
    successCleared: 'सहमति वापस ली गई और स्थानीय ड्राफ्ट मिटाया गया।',
    consentRequiredError: 'सहेजने से पहले कृपया स्थानीय-संग्रहण सहमति बॉक्स चुनें।',
    sensitiveWarningPrefix: 'गोपनीयता चेतावनी: संभावित संवेदनशील जानकारी मिली',
    filingDateLabel: 'वैकल्पिक शिकायत दर्ज तिथि (YYYY-MM-DD)',
    filingDateHint:
      'यह केवल गैर-बाध्यकारी फॉलो-अप अनुस्मारक (+7, +15, +30 दिन) की गणना करता है। वास्तविक समय-सीमा नगरपालिका चार्टर से तय होती है।',
    exportHeading: 'सुरक्षित स्थानीय सारांश निर्यात करें',
  },
};

export function getCopy(lang = 'en') {
  return lang === 'hi' ? COPY.hi : COPY.en;
}
