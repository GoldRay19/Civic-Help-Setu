/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for the
 * Legal Aid Application Readiness and Case Document Organiser (#7505).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    header: {
      eyebrow: 'Civic Governance • Legal Aid Readiness',
      title: 'Legal Aid Application Readiness & Case Document Organiser',
      subtitle:
        'Organise metadata-only case document checklists, verify Section 12 eligibility rules against official sources, manage reviewer ambiguity notes, and prepare a redacted readiness packet — without submitting credentials or personal IDs.',
      badge: 'Informational Only — Not an Official Decision',
      languageLabel: 'Language',
      roleLabel: 'Active Role View',
    },
    tabs: {
      workflow: '1. Workflow & Eligibility',
      organiser: '2. Document Organiser',
      ambiguity: '3. Ambiguity & Review',
      roles: '4. Roles & Authority',
      history: '5. Version History',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    common: {
      skipLink: 'Skip to organiser workspace',
      offlineBanner:
        '[OFFLINE] You are currently offline. All local readiness tools, checklists, and saved drafts continue to work. Official links require internet access.',
      disclaimerBanner:
        'Important boundary: This tool provides informational guidance only. It does NOT accept legal aid applications, request passwords/OTPs, verify identity documents, or issue official legal aid decisions.',
      provenanceHeading: 'Point-of-Use Provenance',
      authority: 'Authority',
      geography: 'Geography',
      ruleVersion: 'Rule Version',
      lastVerified: 'Last Verified',
      officialLink: 'Official Source',
      notOfficialService: 'opens external .gov.in/.nic.in site',
      privacyHeading: 'Privacy & Consent-Gated Local Storage',
      privacyHint:
        'Zero data is written to browser storage unless you opt in below. Never enter Aadhaar, PAN, phone, email, OTPs, passwords, bank accounts, or real case numbers.',
      consentLabel: 'I consent to saving this redacted readiness draft locally on this device',
      saveBtn: 'Save Redacted Draft Locally',
      clearBtn: 'Clear & Purge Local Data',
      exportTxtBtn: 'Export Redacted .TXT',
      exportJsonBtn: 'Export Redacted .JSON',
      printBtn: 'Print Packet',
      loadingTitle: 'Loading legal aid organiser',
      loadingMsg: 'Preparing local jurisdiction configuration and official source metadata...',
      emptyTitle: 'No matching records',
      emptyMsg: 'No records matched your current filter criteria. Reset filters to view all items.',
      errorTitle: 'Unable to display organiser view',
      errorMsg: 'A local view state error occurred. Reset the view to continue safely.',
      retryBtn: 'Reset view',
    },
  },
  hi: {
    header: {
      eyebrow: 'नागरिक सेवा • विधिक सहायता तैयारी',
      title: 'विधिक सहायता आवेदन तैयारी और केस दस्तावेज़ आयोजक',
      subtitle:
        'केवल मेटाडेटा आधारित दस्तावेज़ सूची तैयार करें, धारा 12 पात्रता नियमों और आधिकारिक स्रोतों की जांच करें, अस्पष्टता समीक्षा नोट्स दर्ज करें, और सुरक्षित पैकेट तैयार करें — बिना पासवर्ड या व्यक्तिगत पहचान दर्ज किए।',
      badge: 'केवल जानकारी — आधिकारिक निर्णय नहीं',
      languageLabel: 'भाषा',
      roleLabel: 'सक्रिय भूमिका दृश्य',
    },
    tabs: {
      workflow: '1. कार्यप्रवाह और पात्रता',
      organiser: '2. दस्तावेज़ आयोजक',
      ambiguity: '3. अस्पष्टता और समीक्षा',
      roles: '4. भूमिकाएं और अधिकार',
      history: '5. संस्करण इतिहास',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    common: {
      skipLink: 'मुख्य कार्यक्षेत्र पर जाएं',
      offlineBanner:
        '[OFFLINE] आप अभी ऑफ़लाइन हैं। सभी स्थानीय तैयारी उपकरण काम करते रहेंगे। आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
      disclaimerBanner:
        'महत्वपूर्ण सूचना: यह केवल जानकारी और तैयारी उपकरण है। यह विधिक सहायता आवेदन स्वीकार नहीं करता, पासवर्ड/OTP नहीं मांगता, और आधिकारिक निर्णय जारी नहीं करता।',
      provenanceHeading: 'स्रोत प्रमाणिकता (Provenance)',
      authority: 'प्राधिकरण',
      geography: 'क्षेत्र',
      ruleVersion: 'नियम संस्करण',
      lastVerified: 'अंतिम सत्यापन',
      officialLink: 'आधिकारिक स्रोत',
      notOfficialService: 'बाहरी .gov.in/.nic.in साइट खुलती है',
      privacyHeading: 'गोपनीयता और सहमति-आधारित स्थानीय संग्रहण',
      privacyHint:
        'जब तक आप नीचे सहमति नहीं देते, ब्राउज़र में कुछ भी सहेजा नहीं जाता। आधार, पैन, फ़ोन, ईमेल, OTP, पासवर्ड, बैंक खाता या वास्तविक केस नंबर दर्ज न करें।',
      consentLabel: 'मैं इस डिवाइस पर इस संपादित (redacted) तैयारी ड्राफ़्ट को सहेजने की सहमति देता/देती हूँ',
      saveBtn: 'ड्राफ़्ट स्थानीय रूप से सहेजें',
      clearBtn: 'स्थानीय डेटा हटाएं',
      exportTxtBtn: 'रेडैक्टेड .TXT निर्यात करें',
      exportJsonBtn: 'रेडैक्टेड .JSON निर्यात करें',
      printBtn: 'पैकेट प्रिंट करें',
      loadingTitle: 'विधिक सहायता आयोजक लोड हो रहा है',
      loadingMsg: 'स्थानीय क्षेत्र नियम और आधिकारिक स्रोत मेटाडेटा तैयार किया जा रहा है...',
      emptyTitle: 'कोई मेल खाता रिकॉर्ड नहीं मिला',
      emptyMsg: 'वर्तमान फ़िल्टर के अनुसार कोई रिकॉर्ड नहीं मिला।',
      errorTitle: 'दृश्य दिखाने में असमर्थ',
      errorMsg: 'एक स्थानीय स्थिति त्रुटि हुई है। कृपया दृश्य रीसेट करें।',
      retryBtn: 'दृश्य रीसेट करें',
    },
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
