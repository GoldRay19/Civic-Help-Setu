/**
 * @file translations.js
 * @description Plain-language UI copy (English & Hindi) and septage/FSSM glossary
 * for the Municipal Septage Treatment Facility Directory (#6476).
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const EN = {
  eyebrow: 'Public Sanitation & Accountability',
  badge: 'Informational Guide • No Live Submission',
  title: 'Municipal Septage Treatment Facility Directory & Disposal Receipt Verification',
  subtitle:
    'Find the right sanitation authority, review authorized treatment facility types and service areas, verify disposal receipts, and prepare privacy-safe escalations for unverified operators or suspected unsafe dumping.',
  languageLabel: 'Language',
  disclosureTitle: 'Independent informational guide — does not submit complaints or certify facilities',
  disclosureBody:
    'This workspace does not connect to live municipal databases, verify active operator licences, book desludging vehicles, or file grievances on your behalf. Always confirm the latest rules, tariffs, and plant acceptance directly with your official local body.',
  safetyTitle: 'Critical safety notice — manual entry is prohibited',
  safetyBody:
    'Never enter a septic tank or sewer chamber, and never hire or allow manual tank entry. Use mechanical pumping by trained staff with protective equipment. In case of suspected unsafe dumping, keep a safe distance and do not confront vehicles.',
  tabs: {
    directory: 'Facilities & Service Areas',
    authority: 'Authority & Procedures',
    receipt: 'Receipt Verification',
    report: 'Operator Report & Escalation',
    sources: 'Official Sources',
    glossary: 'Plain-Language Glossary',
  },
  filters: {
    heading: 'Filter sample facility & service-area records',
    search: 'Search facility, ULB, or service area',
    state: 'State / UT',
    district: 'District / Zone',
    facilityType: 'Facility type',
    wasteCategory: 'Waste category',
    status: 'Verification status',
    reset: 'Clear filters',
    simulateError: 'Preview source error state',
    simulateLoading: 'Preview loading state',
    restoreView: 'Restore directory',
  },
  stats: {
    total: 'Total sample entries',
    verified: 'Source checked',
    needsReview: 'Stale / conflict / superseded',
    unavailable: 'Status unavailable',
  },
  sampleBanner:
    'Privacy-safe illustrative sample data: Facility cards below are labeled [Sample] to demonstrate service-area matching, accepted waste categories, receipt formats, and stale/unavailable/conflicting states. No personal contacts, street addresses, or fake licence IDs are included.',
};

const HI = {
  eyebrow: 'सार्वजनिक स्वच्छता एवं जवाबदेही',
  badge: 'सूचनात्मक मार्गदर्शिका • लाइव सबमिशन नहीं',
  title: 'नगरपालिका सेप्टेज उपचार संयंत्र निर्देशिका एवं निपटान रसीद सत्यापन',
  subtitle:
    'सही स्वच्छता प्राधिकरण पहचानें, अधिकृत उपचार संयंत्र (FSTP/STP) और सेवा क्षेत्रों की जानकारी देखें, निपटान रसीद जांचें, और असत्यापित ऑपरेटर या असुरक्षित डंपिंग के लिए गोपनीयता-सुरक्षित शिकायत ड्राफ्ट तैयार करें।',
  languageLabel: 'भाषा',
  disclosureTitle: 'स्वतंत्र सूचनात्मक मार्गदर्शिका — शिकायत सबमिट नहीं करती और लाइसेंस प्रमाणित नहीं करती',
  disclosureBody:
    'यह पेज किसी लाइव सरकारी डेटाबेस से जुड़ा नहीं है, सक्रिय लाइसेंस की पुष्टि नहीं करता, वाहन बुक नहीं करता, और न ही आपकी ओर से शिकायत दर्ज करता है। नवीनतम नियम, शुल्क और प्लांट स्वीकृति सीधे आधिकारिक स्थानीय निकाय से जांचें।',
  safetyTitle: 'महत्वपूर्ण सुरक्षा सूचना — मैनुअल प्रवेश निषिद्ध है',
  safetyBody:
    'सेप्टिक टैंक या सीवर चैंबर में कभी प्रवेश न करें और न ही किसी को मैनुअल सफाई के लिए कहें। केवल प्रशिक्षित कर्मियों द्वारा सुरक्षा उपकरणों सहित यांत्रिक पंपिंग कराएं। असुरक्षित डंपिंग दिखने पर सुरक्षित दूरी बनाए रखें।',
  tabs: {
    directory: 'संयंत्र एवं सेवा क्षेत्र',
    authority: 'प्राधिकरण एवं प्रक्रिया',
    receipt: 'रसीद सत्यापन',
    report: 'ऑपरेटर रिपोर्ट एवं एस्केलेशन',
    sources: 'आधिकारिक स्रोत',
    glossary: 'सरल शब्दावली',
  },
  filters: {
    heading: 'नमूना संयंत्र एवं सेवा-क्षेत्र रिकॉर्ड फ़िल्टर करें',
    search: 'संयंत्र, ULB या सेवा क्षेत्र खोजें',
    state: 'राज्य / केंद्र शासित प्रदेश',
    district: 'ज़िला / ज़ोन',
    facilityType: 'संयंत्र प्रकार',
    wasteCategory: 'अपशिष्ट श्रेणी',
    status: 'सत्यापन स्थिति',
    reset: 'फ़िल्टर रीसेट करें',
    simulateError: 'स्रोत त्रुटि स्थिति देखें',
    simulateLoading: 'लोडिंग स्थिति देखें',
    restoreView: 'निर्देशिका वापस दिखाएं',
  },
  stats: {
    total: 'कुल नमूना प्रविष्टियां',
    verified: 'स्रोत जांचा गया',
    needsReview: 'पुराना / विवादित / प्रतिस्थापित',
    unavailable: 'स्थिति अनुपलब्ध',
  },
  sampleBanner:
    'गोपनीयता-सुरक्षित नमूना डेटा: नीचे दिए गए [Sample] कार्ड केवल सेवा क्षेत्र, अपशिष्ट श्रेणी, रसीद प्रारूप और पुराने/अनुपलब्ध/विवादित रिकॉर्ड के उदाहरण हैं। इनमें कोई निजी संपर्क, पता या फ़र्ज़ी लाइसेंस नंबर नहीं है।',
};

export function getCopy(locale = 'en') {
  return locale === 'hi' ? HI : EN;
}

export const SEPTAGE_GLOSSARY = Object.freeze([
  {
    term: 'Septage / Faecal Sludge',
    meaning: 'Liquid and semi-solid waste collected from on-site sanitation systems such as septic tanks, pit latrines, and sealed holding tanks.',
  },
  {
    term: 'FSTP (Faecal Sludge Treatment Plant)',
    meaning: 'A dedicated treatment facility designed specifically to receive, dewater, treat, and stabilize faecal sludge before safe disposal or reuse.',
  },
  {
    term: 'Co-Treatment STP (STP-cum-FSTP)',
    meaning: 'An existing Sewage Treatment Plant equipped with a controlled decanting station so septage from non-sewered areas can be treated alongside piped sewage.',
  },
  {
    term: 'Service Area / Sending & Receiving ULB',
    meaning: 'The wards, town councils, or cluster radius formally mapped to a treatment plant. Smaller “sending” towns may transport septage to a larger “receiving” city STP.',
  },
  {
    term: 'ULB (Urban Local Body)',
    meaning: 'The municipal corporation, municipal council, or nagar panchayat responsible for local sanitation, operator empanelment, and grievance handling.',
  },
  {
    term: 'Scheduled Desludging',
    meaning: 'Planned periodic emptying of septic tanks (commonly every 2–3 years) managed by the municipality to prevent overflows and illegal dumping.',
  },
  {
    term: 'Disposal Receipt / Trip Manifest',
    meaning: 'Written or digital proof issued by the receiving treatment plant confirming date, approximate volume, waste type, and unloading acceptance—separate from the tanker payment bill.',
  },
  {
    term: 'SPCB / PCC',
    meaning: 'State Pollution Control Board or Pollution Control Committee that enforces environmental discharge norms and investigates illegal dumping or hazardous waste mixing.',
  },
  {
    term: 'Manual Scavengers Act, 2013',
    meaning: 'National law prohibiting hazardous manual entry into sewers and septic tanks without statutory safety equipment, training, and mechanized cleaning.',
  },
]);
