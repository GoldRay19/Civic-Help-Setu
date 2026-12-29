/**
 * @file translations.js
 * @description Bilingual UI copy (English and Hindi) and plain-language glossary for the
 * Higher Education Scholarship Institute Verification and Renewal Hub (#7302).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Higher Education Scholarship Navigator',
    title: 'Scholarship Institute Verification & Renewal Hub',
    subtitle:
      'Independent, jurisdiction-aware navigator for institute verification, course mapping, renewals, attendance conditions, bank/DBT validation, and rejected or defective applications.',
    skipLink: 'Skip to main workflow content',
    languageLabel: 'Language',
    modeCitizen: 'Citizen Navigator',
    modeAdmin: 'Local Admin Maintenance',
    safeguardTitle: 'Independent informational platform — safeguards & limits',
    tabs: {
      workflow: 'Workflow & Checklist',
      draft: 'Draft & Follow-Up Log',
      contacts: 'Official Contacts',
      sources: 'Source Directory',
      report: 'Report a Data Gap',
      glossary: 'Plain Glossary',
    },
    form: {
      heading: 'Configure your scholarship pathway',
      track: 'Issue / workflow topic',
      scheme: 'Scholarship scheme',
      jurisdiction: 'Jurisdiction / portal',
      applicationType: 'Application type',
      courseMode: 'Course mode',
      instituteType: 'Institute type',
      attendanceBand: 'Attendance situation',
      pendingDays: 'Days pending (optional)',
      statusDate: 'Portal status date (optional, YYYY-MM-DD)',
      buildPlan: 'Update Guidance Plan',
      reset: 'Reset Form',
    },
    states: {
      previewLabel: 'Preview UI states',
      normal: 'Live Plan',
      loading: 'Loading State',
      error: 'Error State',
    },
  },
  hi: {
    eyebrow: 'उच्च शिक्षा छात्रवृत्ति मार्गदर्शक',
    title: 'छात्रवृत्ति संस्थान सत्यापन और नवीनीकरण हब',
    subtitle:
      'संस्थान सत्यापन, कोर्स मैपिंग, नवीनीकरण, उपस्थिति शर्तों, बैंक/DBT सत्यापन और अस्वीकृत या त्रुटिपूर्ण आवेदनों के लिए स्वतंत्र, अधिकार-क्षेत्र आधारित मार्गदर्शक।',
    skipLink: 'मुख्य कार्यप्रवाह सामग्री पर जाएं',
    languageLabel: 'भाषा',
    modeCitizen: 'नागरिक मार्गदर्शक',
    modeAdmin: 'स्थानीय व्यवस्थापक रखरखाव',
    safeguardTitle: 'स्वतंत्र सूचनात्मक मंच — सुरक्षा एवं सीमाएँ',
    tabs: {
      workflow: 'कार्यप्रवाह एवं जांच सूची',
      draft: 'ड्राफ्ट और फ़ॉलो-अप लॉग',
      contacts: 'आधिकारिक संपर्क',
      sources: 'स्रोत निर्देशिका',
      report: 'डेटा कमी रिपोर्ट करें',
      glossary: 'सरल शब्दावली',
    },
    form: {
      heading: 'अपना छात्रवृत्ति मार्ग चुनें',
      track: 'समस्या / कार्यप्रवाह विषय',
      scheme: 'छात्रवृत्ति योजना',
      jurisdiction: 'अधिकार-क्षेत्र / पोर्टल',
      applicationType: 'आवेदन प्रकार',
      courseMode: 'पाठ्यक्रम मोड',
      instituteType: 'संस्थान प्रकार',
      attendanceBand: 'उपस्थिति स्थिति',
      pendingDays: 'लंबित दिन (वैकल्पिक)',
      statusDate: 'पोर्टल स्थिति दिनांक (वैकल्पिक, YYYY-MM-DD)',
      buildPlan: 'मार्गदर्शन अपडेट करें',
      reset: 'फ़ॉर्म रीसेट करें',
    },
    states: {
      previewLabel: 'UI अवस्था पूर्वावलोकन',
      normal: 'सामान्य योजना',
      loading: 'लोडिंग अवस्था',
      error: 'त्रुटि अवस्था',
    },
  },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Institute Nodal Officer (INO / L1)',
    plain:
      'The designated staff member at your college or university authorized to verify student applications, bonafide enrolment, course details, and attendance on the scholarship portal.',
  },
  {
    term: 'District / State Nodal Officer (DNO / SNO)',
    plain:
      'Government officers who review applications after institute verification. Escalate to them only when the official portal shows your file at their level or when institute follow-up is documented.',
  },
  {
    term: 'Defective vs. Rejected',
    plain:
      '"Defective" usually means returned so you can fix a specific error and resubmit within the open window. "Rejected" means declined at that verification level and requires checking whether appeal or grievance review applies.',
  },
  {
    term: 'Course Mapping & AISHE / Institute KYC',
    plain:
      'The process by which a recognized institution links its exact approved courses, duration, and study mode inside the scholarship portal master list.',
  },
  {
    term: 'PFMS (Public Financial Management System)',
    plain:
      'The Government of India payment platform that validates beneficiary bank details and processes many central scholarship disbursements.',
  },
  {
    term: 'DBT & NPCI Aadhaar Mapper',
    plain:
      'Direct Benefit Transfer (DBT) routes eligible payments directly into the bank account mapped against your Aadhaar on the NPCI mapper. Being linked for KYC alone does not always mean active DBT mapping.',
  },
  {
    term: 'Attendance Condonation',
    plain:
      'A formal institutional or university review process where a documented shortage (such as medical leave) may be excused only if permitted by both university regulations and the scholarship scheme’s own guideline.',
  },
  {
    term: 'Data Freshness Status (Verified / Stale / Missing / Conflicting / Expired / Unavailable)',
    plain:
      'Verified means checked against an official HTTPS portal within 180 days. Stale means older than 180 days. Missing means no verified rule/URL is indexed. Conflicting means official or local notices disagree. Expired means a closed cycle. Unavailable means no live integration exists.',
  },
]);
