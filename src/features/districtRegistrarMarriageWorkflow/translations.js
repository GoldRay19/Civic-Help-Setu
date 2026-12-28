/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy and
 * statutory glossary for Issue #6474.
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

const COPY = {
  en: {
    eyebrow: 'Civic Help Setu · Marriage Registration Guide (#6474)',
    title: 'District Registrar Marriage Certificate Correction & Delayed Registration',
    subtitle:
      'Find the right registrar office, check document and witness variations, verify official source dates, and prepare clerical corrections, delayed registrations, or rejection appeals — without storing sensitive personal IDs.',
    lowBandwidthOn: 'Standard View',
    lowBandwidthOff: 'Print / Low-Bandwidth View',
    tabs: {
      planner: 'Workflow Planner',
      sources: 'Official Sources',
      documents: 'Documents & Checklist',
      tracker: 'Local Prep Tracker',
      glossary: 'Plain-Language Glossary',
    },
    sourceHealthTitle: 'Official Source Health',
    disclaimerTitle: 'Important: Not a Government Filing Portal',
    retryLabel: 'Retry loading workflow',
    noSourcesTitle: 'No matching official sources',
    noSourcesMessage: 'Clear your search text or change the state/status filter to see verified and flagged sources.',
    resetFilters: 'Reset filters',
    openSource: 'Open official portal',
    lastVerifiedLabel: 'Last verified',
    notRecorded: 'Pending manual check',
    jurisdictionLabel: 'Jurisdiction',
    departmentLabel: 'Department',
    noRecordsTitle: 'No local preparation entries yet',
    noRecordsMessage: 'Add a masked reference note below or load privacy-safe illustrative sample entries to explore the workflow.',
    loadSamples: 'Load illustrative sample cases',
    clearAll: 'Clear local data',
    addEntryHeading: 'Add a privacy-safe preparation entry',
    privacyBanner:
      'Privacy notice: Do not enter full Aadhaar, PAN, passport numbers, phone numbers, OTPs, bank details, or full spouse/witness names. Use masked references (e.g., DL-****-412). Sensitive patterns are automatically redacted before saving locally.',
    crossLinksTitle: 'Related Civic Help Setu Guides',
  },
  hi: {
    eyebrow: 'सिविक हेल्प सेतु · विवाह पंजीकरण मार्गदर्शिका (#6474)',
    title: 'जिला रजिस्ट्रार विवाह प्रमाण पत्र सुधार एवं विलंबित पंजीकरण कार्यप्रवाह',
    subtitle:
      'सही रजिस्ट्रार कार्यालय पहचानें, दस्तावेज़ व गवाह नियम देखें, आधिकारिक स्रोत तिथियाँ जाँचें और लिपिकीय सुधार, विलंबित पंजीकरण या अस्वीकृति अपील की तैयारी करें — बिना संवेदनशील व्यक्तिगत पहचान दर्ज किए।',
    lowBandwidthOn: 'सामान्य दृश्य',
    lowBandwidthOff: 'प्रिंट / लो-बैंडविड्थ दृश्य',
    tabs: {
      planner: 'कार्यप्रवाह योजनाकार',
      sources: 'आधिकारिक स्रोत',
      documents: 'दस्तावेज़ व सूची',
      tracker: 'स्थानीय तैयारी ट्रैकर',
      glossary: 'सरल शब्दावली',
    },
    sourceHealthTitle: 'आधिकारिक स्रोत स्थिति',
    disclaimerTitle: 'महत्वपूर्ण: यह सरकारी आवेदन पोर्टल नहीं है',
    retryLabel: 'दोबारा लोड करें',
    noSourcesTitle: 'कोई मेल खाने वाला आधिकारिक स्रोत नहीं मिला',
    noSourcesMessage: 'सत्यापित और चिह्नित स्रोत देखने के लिए खोज या राज्य/स्थिति फ़िल्टर साफ़ करें।',
    resetFilters: 'फ़िल्टर रीसेट करें',
    openSource: 'आधिकारिक पोर्टल खोलें',
    lastVerifiedLabel: 'अंतिम सत्यापन',
    notRecorded: 'मैनुअल जाँच लंबित',
    jurisdictionLabel: 'क्षेत्राधिकार',
    departmentLabel: 'विभाग',
    noRecordsTitle: 'अभी कोई स्थानीय तैयारी प्रविष्टि नहीं है',
    noRecordsMessage: 'नीचे मास्क किया गया संदर्भ जोड़ें या कार्यप्रवाह समझने के लिए गोपनीयता-सुरक्षित नमूना प्रविष्टियाँ लोड करें।',
    loadSamples: 'उदाहरण नमूना प्रविष्टियाँ लोड करें',
    clearAll: 'स्थानीय डेटा हटाएँ',
    addEntryHeading: 'गोपनीयता-सुरक्षित तैयारी प्रविष्टि जोड़ें',
    privacyBanner:
      'गोपनीयता सूचना: पूरा आधार, पैन, पासपोर्ट नंबर, फ़ोन नंबर, OTP, बैंक विवरण या पति/पत्नी/गवाह के पूरे नाम दर्ज न करें। मास्क किए गए संदर्भ (जैसे DL-****-412) उपयोग करें।',
    crossLinksTitle: 'संबंधित सिविक हेल्प सेतु मार्गदर्शिकाएँ',
  },
};

export function getCopy(locale = 'en') {
  return COPY[locale] || COPY.en;
}

export const MARRIAGE_GLOSSARY = Object.freeze([
  {
    term: 'Solemnisation vs. Registration',
    plain:
      'Solemnisation is the wedding ceremony or civil declaration. Registration is recording that marriage in the official government register. In many states registration is compulsory; under Section 8 of the Hindu Marriage Act, missing registration alone does not invalidate a lawful customary marriage.',
  },
  {
    term: 'Clerical Error Correction',
    plain:
      'Fixing minor spelling mistakes, transposed letters, or clear transcription errors in an issued certificate using original proof documents (such as a school certificate or passport) and an affidavit.',
  },
  {
    term: 'Substantive Change',
    plain:
      'A major alteration such as changing a legal identity, marriage date, or core register fact. Registrars generally cannot approve these as clerical corrections; legal/court guidance is usually needed.',
  },
  {
    term: 'Delayed Registration & Condonation',
    plain:
      'Registering a marriage after the state’s normal initial window (e.g., 60–90 days or years later). Where permitted, authorities typically ask for a sworn affidavit explaining the delay, ceremony evidence, witnesses, and a late fee.',
  },
  {
    term: 'Certified Extract / Duplicate Copy',
    plain:
      'An official copy of the original entry stored in the Marriage Register. Older manual ledger records usually require the volume/year details and an in-person request at the issuing office.',
  },
  {
    term: 'District Court Appeal (SMA Sections 8(2) & 17)',
    plain:
      'Under the Special Marriage Act, 1954, if a Marriage Officer refuses to solemnise an intended marriage after an objection (Section 8(2)) or refuses to register an already celebrated marriage under Chapter III (Section 17), an appeal may be filed in the jurisdictional District Court within 30 days of the refusal order.',
  },
  {
    term: 'Written Deficiency / Refusal Order',
    plain:
      'Always request a dated written memo listing exact missing documents or legal reasons for rejection. Verbal refusals cannot easily be appealed or escalated.',
  },
]);
