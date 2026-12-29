/**
 * Bilingual plain-language UI copy (English & Hindi) and accessible glossary (#7271).
 */

export const GLOSSARY_TERMS = [
  {
    term: 'RPwD Act, 2016',
    definition:
      'The Rights of Persons with Disabilities Act, 2016 — India’s central law covering 21 specified disabilities, certification rules, pan-India validity (Section 58(3)), and appeals (Section 59).',
  },
  {
    term: 'UDID (Unique Disability ID)',
    definition:
      'A national electronic identity card and certificate issued via the official Swavlamban portal (swavlambancard.gov.in) so citizens do not have to rely only on paper certificates.',
  },
  {
    term: 'Benchmark Disability (40%+)',
    definition:
      'A disability certified at 40% or above by a notified medical authority. Many statutory reservations and pensions apply at 40%+, while White-band cards record disabilities below 40%.',
  },
  {
    term: 'Medical Board / Notified Medical Authority',
    definition:
      'A government hospital panel or specialist authority designated by a State/UT health department to assess disability percentage under central guidelines.',
  },
  {
    term: 'Form-IV / Form-V / Form-VI',
    definition:
      'Revised 2024 central formats: Form-IV is the application, Form-V is the certificate for a single specified disability, and Form-VI is for multiple disabilities.',
  },
  {
    term: 'Form-VII (Color-Coded UDID Band)',
    definition:
      'Card band indicating assessed percentage: White (<40%), Yellow (40–79%), and Blue (80% and above).',
  },
  {
    term: 'Form-VIII (Rejection Intimation)',
    definition:
      'Written notice required within 1 month under Rule 18(5) stating why a disability certificate was refused. The 90-day appeal window under Section 59(1) runs from rejection notification.',
  },
  {
    term: 'Cross-State Portability vs. Local Scheme Rules',
    definition:
      'A valid UDID card carries pan-India legal recognition, but state-funded pensions, bus passes, or housing benefits may separately check state residency and local department records.',
  },
  {
    term: 'State Commissioner vs. CCPD',
    definition:
      'State Commissioners handle complaints involving state departments and hospitals; the Chief Commissioner (CCPD) handles Central Government ministries, PSUs, and national institutions.',
  },
];

export const TRANSLATIONS = {
  en: {
    eyebrow: 'Rights & Accessibility Guide',
    title: 'Disability Certificate & UDID Cross-State Service Navigator',
    subtitle:
      'Plain-language guide to assessment, UDID enrolment, renewals, corrections, cross-state portability, and Section 59 appeals — distinguishing central rules from state medical-board procedures.',
    skipLink: 'Skip to navigator content',
    languageLabel: 'Language',
    safeguardTitle: 'Independent informational tool — not a government website',
    safeguardBody:
      'Civic Help Setu is not affiliated with DEPwD, Swavlamban, or any State Medical Board. This tool does not submit applications, guarantee approvals or disability percentages, or collect Aadhaar, UDID numbers, medical reports, OTPs, or bank details.',
    tabs: {
      route: '1. Route & Checklist',
      documents: '2. Document Variants',
      portability: '3. Central vs. State',
      appeals: '4. Appeals & Escalation',
      sources: '5. Sources & Freshness',
      report: '6. Report Gap',
      glossary: '7. Glossary',
    },
    formLegend: 'Select your situation (no personal IDs required)',
    journeyLabel: 'What do you need help with?',
    originStateLabel: 'Current / Origin State or UT',
    destinationStateLabel: 'Destination State or UT (moving to)',
    cardStatusLabel: 'Current certificate / UDID status',
    scopeLabel: 'Disability scope (for Form-V vs. Form-VI)',
    bandLabel: 'Assessed percentage band (for Form-VII card color)',
    rejectionDateLabel: 'Form-VIII rejection notice date (optional, YYYY-MM-DD)',
    minorLabel: 'Applicant is a minor (under 18) or uses a guardian',
    legacyLabel: 'Applicant holds a legacy state paper certificate',
    applyBtn: 'Update Route & Checklist',
    resetBtn: 'Reset Selections',
    saveBtn: 'Save Progress Locally',
    clearSavedBtn: 'Clear Local Data',
    printBtn: 'Print Summary',
    exportJsonBtn: 'Export JSON',
    exportCsvBtn: 'Export CSV',
    copySummaryBtn: 'Copy Text Summary',
    demoStatesLabel: 'Preview UI states',
    previewNormal: 'Live view',
    previewLoading: 'Loading state',
    previewEmpty: 'Empty state',
    previewError: 'Error & retry state',
  },
  hi: {
    eyebrow: 'अधिकार और सुगम्यता मार्गदर्शिका',
    title: 'दिव्यांगता प्रमाण-पत्र और UDID अंतर-राज्यीय सेवा नेविगेटर',
    subtitle:
      'मूल्यांकन, UDID पंजीकरण, नवीनीकरण, सुधार, अंतर-राज्यीय पोर्टेबिलिटी और धारा 59 अपील के लिए सरल मार्गदर्शिका — केंद्रीय नियमों और राज्य मेडिकल बोर्ड प्रक्रियाओं में स्पष्ट अंतर के साथ।',
    skipLink: 'मुख्य सामग्री पर जाएँ',
    languageLabel: 'भाषा',
    safeguardTitle: 'स्वतंत्र सूचना मार्गदर्शिका — सरकारी वेबसाइट नहीं',
    safeguardBody:
      'Civic Help Setu का DEPwD, स्वावलंबन या किसी राज्य मेडिकल बोर्ड से कोई संबंध नहीं है। यह टूल आवेदन जमा नहीं करता, परिणाम की गारंटी नहीं देता, और आधार, UDID नंबर, मेडिकल रिपोर्ट, OTP या बैंक विवरण एकत्र नहीं करता।',
    tabs: {
      route: '1. मार्ग और चेकलिस्ट',
      documents: '2. दस्तावेज़ प्रकार',
      portability: '3. केंद्र बनाम राज्य',
      appeals: '4. अपील और शिकायत',
      sources: '5. स्रोत और अद्यतन स्थिति',
      report: '6. त्रुटि / अंतर रिपोर्ट करें',
      glossary: '7. शब्दावली',
    },
    formLegend: 'अपनी स्थिति चुनें (व्यक्तिगत पहचान संख्या आवश्यक नहीं)',
    journeyLabel: 'आपको किस सेवा में सहायता चाहिए?',
    originStateLabel: 'वर्तमान / मूल राज्य या केंद्र शासित प्रदेश',
    destinationStateLabel: 'गंतव्य राज्य या केंद्र शासित प्रदेश',
    cardStatusLabel: 'वर्तमान प्रमाण-पत्र / UDID स्थिति',
    scopeLabel: 'दिव्यांगता प्रकार (Form-V बनाम Form-VI के लिए)',
    bandLabel: 'प्रतिशत बैंड (Form-VII कार्ड रंग के लिए)',
    rejectionDateLabel: 'Form-VIII अस्वीकृति तिथि (वैकल्पिक, YYYY-MM-DD)',
    minorLabel: 'आवेदक नाबालिग (18 वर्ष से कम) है या अभिभावक के साथ है',
    legacyLabel: 'पुराना राज्य कागज़ी प्रमाण-पत्र उपलब्ध है',
    applyBtn: 'मार्ग और चेकलिस्ट अपडेट करें',
    resetBtn: 'चयन रीसेट करें',
    saveBtn: 'स्थानीय रूप से सहेजें',
    clearSavedBtn: 'स्थानीय डेटा हटाएँ',
    printBtn: 'प्रिंट करें',
    exportJsonBtn: 'JSON डाउनलोड करें',
    exportCsvBtn: 'CSV डाउनलोड करें',
    copySummaryBtn: 'सारांश कॉपी करें',
    demoStatesLabel: 'UI स्थिति पूर्वावलोकन',
    previewNormal: 'सामान्य दृश्य',
    previewLoading: 'लोडिंग स्थिति',
    previewEmpty: 'रिक्त स्थिति',
    previewError: 'त्रुटि व पुनः प्रयास स्थिति',
  },
};
