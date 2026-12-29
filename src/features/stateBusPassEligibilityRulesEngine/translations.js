/**
 * @file translations.js
 * @description Plain-language bilingual UI strings (`en`, `hi`) and civic transit
 * glossary for the State Bus Pass Eligibility and Renewal Rules Engine (#7286).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Public Transport Rights & Eligibility',
    badge: 'Informational Tool Only',
    title: 'State Bus Pass Eligibility and Renewal Rules Engine',
    subtitle:
      'Compare versioned eligibility rules, document variants, operator exceptions, renewal timelines, and rejection/correction steps across Indian state and municipal bus operators.',
    safeguardTitle: 'Independent Civic Assistance — Not a Government Portal',
    safeguardBody:
      'Civic Help Setu is NOT affiliated with any State Road Transport Corporation (SRTC), municipal undertaking, or government ministry. This tool does NOT submit applications, does NOT guarantee approvals or fee waivers, and does NOT collect sensitive personal data (never enter Aadhaar, PAN, OTP, bank details, or full pass/UDID numbers).',
    skipLink: 'Skip to main workspace',
    languageLabel: 'Language',
    refDateLabel: 'Reference date',
    stateControlsLabel: 'Preview states',
    simulateReady: 'Ready view',
    simulateLoading: 'Preview loading',
    simulateEmpty: 'Preview empty',
    simulateError: 'Preview error',
    offlineBanner:
      'You appear to be offline. Cached local rules still work in your browser, but official portal links require an internet connection to verify.',
    formHeading: 'Step 1: Select Operator, Pass Category & Situation',
    operatorLabel: 'State / Bus Operator',
    categoryLabel: 'Pass Category',
    workflowLabel: 'Workflow',
    serviceClassLabel: 'Bus Service Class',
    cardStatusLabel: 'Current Pass Status',
    domicileLabel: 'State Residency Status',
    studentModeLabel: 'Institution Type',
    attestationLabel: 'Current academic-year Principal/Registrar seal or portal mapping ready',
    ageLabel: 'Applicant Age (optional)',
    disabilityPctLabel: 'Disability % (optional, 0–100)',
    disabilityCertLabel: 'Disability Certificate Status',
    escortLabel: 'Need escort / companion pass endorsement',
    expiryLabel: 'Printed Pass Expiry Date (YYYY-MM-DD, optional)',
    persistLabel: 'Save non-sensitive selections locally in this browser',
    clearLocalBtn: 'Clear local data',
    evaluateBtn: 'Check eligibility rules',
    tabs: Object.freeze({
      eligibility: '1. Rules & Verdict',
      documents: '2. Document Variants',
      renewal: '3. Renewal Planner',
      correction: '4. Rejection & Correction',
      sources: '5. Rule Versions & Sources',
      gap: '6. Report Data Gap',
      glossary: '7. Glossary',
    }),
  }),
  hi: Object.freeze({
    eyebrow: 'सार्वजनिक परिवहन अधिकार एवं पात्रता',
    badge: 'केवल जानकारी हेतु',
    title: 'राज्य बस पास पात्रता एवं नवीनीकरण नियम इंजन',
    subtitle:
      'विभिन्न भारतीय राज्य और नगर बस संचालकों के लिए संस्करणित पात्रता नियम, दस्तावेज़ विकल्प, संचालक अपवाद, नवीनीकरण समयसीमा और अस्वीकृति/सुधार प्रक्रिया समझें।',
    safeguardTitle: 'स्वतंत्र नागरिक सहायता — सरकारी पोर्टल नहीं',
    safeguardBody:
      'Civic Help Setu किसी भी राज्य सड़क परिवहन निगम (SRTC), नगर बस उपक्रम या सरकारी मंत्रालय से संबद्ध नहीं है। यह टूल कोई आवेदन जमा नहीं करता, पात्रता की गारंटी नहीं देता और संवेदनशील व्यक्तिगत डेटा (आधार, पैन, OTP, बैंक विवरण या पूरा पास/UDID नंबर) एकत्र नहीं करता।',
    skipLink: 'मुख्य कार्यक्षेत्र पर जाएं',
    languageLabel: 'भाषा',
    refDateLabel: 'संदर्भ तिथि',
    stateControlsLabel: 'स्थिति पूर्वावलोकन',
    simulateReady: 'सामान्य दृश्य',
    simulateLoading: 'लोडिंग देखें',
    simulateEmpty: 'खाली दृश्य देखें',
    simulateError: 'त्रुटि दृश्य देखें',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय नियम आपके ब्राउज़र में काम करेंगे, परंतु आधिकारिक पोर्टल सत्यापन के लिए इंटरनेट आवश्यक है।',
    formHeading: 'चरण 1: संचालक, पास श्रेणी और स्थिति चुनें',
    operatorLabel: 'राज्य / बस संचालक',
    categoryLabel: 'पास श्रेणी',
    workflowLabel: 'प्रक्रिया',
    serviceClassLabel: 'बस सेवा वर्ग',
    cardStatusLabel: 'वर्तमान पास स्थिति',
    domicileLabel: 'राज्य निवास स्थिति',
    studentModeLabel: 'संस्थान का प्रकार',
    attestationLabel: 'चालू शैक्षणिक वर्ष की प्रधानाचार्य/रजिस्ट्रार मुहर या पोर्टल सत्यापन तैयार है',
    ageLabel: 'आयु (वैकल्पिक)',
    disabilityPctLabel: 'दिव्यांगता % (वैकल्पिक, 0–100)',
    disabilityCertLabel: 'दिव्यांगता प्रमाणपत्र स्थिति',
    escortLabel: 'साथी / एस्कॉर्ट पास की आवश्यकता',
    expiryLabel: 'पास समाप्ति तिथि (YYYY-MM-DD, वैकल्पिक)',
    persistLabel: 'गैर-संवेदनशील विकल्प इस ब्राउज़र में सहेजें',
    clearLocalBtn: 'स्थानीय डेटा हटाएं',
    evaluateBtn: 'पात्रता नियम जांचें',
    tabs: Object.freeze({
      eligibility: '1. नियम व निष्कर्ष',
      documents: '2. दस्तावेज़ विकल्प',
      renewal: '3. नवीनीकरण योजना',
      correction: '4. अस्वीकृति व सुधार',
      sources: '5. नियम संस्करण व स्रोत',
      gap: '6. डेटा कमी बताएं',
      glossary: '7. शब्दावली',
    }),
  }),
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}

export const GLOSSARY_ITEMS = Object.freeze([
  {
    id: 'srtc',
    term: 'SRTC (State Road Transport Corporation)',
    meaning:
      'A state-owned bus authority (such as MSRTC, DTC, BMTC, KSRTC, MTC/TNSTC, GSRTC, TGSRTC, UPSRTC) that sets its own pass rules, age slabs, and fare exclusions.',
  },
  {
    id: 'rule_version',
    term: 'Versioned & Superseded Rules',
    meaning:
      'Rules carry a version number, effective date, and optional end date. Superseded rules remain visible for transparency so old circulars are not mistaken for active rules.',
  },
  {
    id: 'udid_sadarem',
    term: 'UDID / SADAREM Certificate',
    meaning:
      'Unique Disability ID (Swavlamban Card, >=40% benchmark disability under RPwD Act 2016) or state medical board certificate (SADAREM in AP/Telangana). Temporary certificates expire and must be renewed.',
  },
  {
    id: 'etim',
    term: 'ETIM (Electronic Ticket Issuing Machine)',
    meaning:
      'The handheld machine conductors use to issue tickets and scan smart passes or UDID QR codes.',
  },
  {
    id: 'ncmc',
    term: 'NCMC (National Common Mobility Card)',
    meaning:
      'A contactless transit/bank smart card. Unless an eligible concession pass product is explicitly loaded onto it, tapping NCMC charges the normal single-journey fare.',
  },
  {
    id: 'service_class',
    term: 'Service-Class Exclusion',
    meaning:
      'Many student, women, and concession passes apply only to Ordinary / Non-AC buses. AC, Volvo, Deluxe, Airport, and Inter-State services are often excluded unless officially notified.',
  },
  {
    id: 'non_conflation',
    term: 'Bus Pass vs Indian Railways / Metro',
    meaning:
      'State bus passes work only on their issuing bus operator. Indian Railways MST/QST tickets, Railway Divyangjan IDs, and Metro cards are completely separate systems.',
  },
  {
    id: 'cpgrams_nch',
    term: 'CPGRAMS, NCH 1915 & e-Daakhil',
    meaning:
      'National public grievance portal (CPGRAMS), consumer helpline (1915), and consumer commission filing portal (e-Daakhil) for unresolved pass disputes or unrefunded fees.',
  },
]);
