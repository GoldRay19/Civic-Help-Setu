/**
 * @file translations.js
 * @description Bilingual UI labels (English / Hindi) and plain-language glossary
 * for the Public Utility RoW Damage Compensation Guide (#7313).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

export const COPY = {
  en: {
    eyebrow: 'Civic Service Guide · Independent Informational Tool',
    badge: 'Not a Government Portal',
    title: 'Public Utility Right-of-Way Damage Compensation Guide',
    subtitle:
      'Plain-language, jurisdiction-aware guide for property, crop, or livelihood damage from telecom, electricity, pipeline, gas, water, or highway works. Preserve evidence, identify the principal agency and contractor, and route claims using official sources.',
    safeguardTitle: 'Independent Informational Platform — Important Safeguards',
    safeguardBody:
      'Civic Help Setu is not affiliated with any ministry, utility, regulator, or district office. This guide does not submit claims, calculate binding awards, guarantee outcomes, or show live ticket status. Do not enter Aadhaar, PAN, bank details, phone numbers, exact house/survey numbers, or sensitive personal IDs.',
    offlineNotice:
      'You appear to be offline. Saved local notes and static statutory references stay available; external official portal links need internet access.',
    refDateLabel: 'Freshness Check Date',
    tabs: {
      route: '1. Claim Routing',
      identify: '2. Agency & Contractor ID',
      checklist: '3. Evidence & Draft',
      followup: '4. Local Follow-Up Log',
      escalation: '5. Escalation Ladder',
      sources: '6. Official Sources',
      correction: '7. Report Gap',
      glossary: '8. Glossary',
    },
    controls: {
      state: 'State / Union Territory',
      utility: 'Utility Work Category',
      damage: 'Type of Damage',
      tenure: 'Property / Land Setting',
      hazard: 'Immediate safety hazard (live wire, gas smell, deep open trench, collapse risk)',
      contractorId: 'I already have the principal agency & contractor name from a site board/order',
      reset: 'Reset Guide Data',
      loadingDemo: 'Preview Loading State',
      errorDemo: 'Preview Error Recovery',
      emptyDemo: 'Preview Empty State',
      backToReady: 'Return to Guide',
    },
    routeLabels: {
      primaryForum: 'Primary Forum / Responsible Authority',
      primaryLaw: 'Governing Law / Policy Framework',
      responsibleChain: 'Agency & Contractor Responsibility Chain',
      compensationBasis: 'Compensation / Restoration Basis',
      appeal: 'Appeal / Escalation Channel',
      fees: 'Fee Disclosure',
      deadlines: 'Deadline Disclosure',
      nextSteps: 'Clear Follow-Up Steps',
      linkedSources: 'Linked Official Sources & Freshness',
      authorityNote: 'State / Jurisdiction Note',
    },
  },
  hi: {
    eyebrow: 'नागरिक सेवा मार्गदर्शिका · स्वतंत्र सूचनात्मक उपकरण',
    badge: 'सरकारी पोर्टल नहीं',
    title: 'सार्वजनिक उपयोगिता राइट-ऑफ-वे (RoW) क्षति मुआवज़ा मार्गदर्शिका',
    subtitle:
      'टेलीकॉम, बिजली, पाइपलाइन, गैस, पानी या हाईवे कार्यों से संपत्ति, फसल या आजीविका को हुई क्षति के लिए सरल और क्षेत्राधिकार-आधारित मार्गदर्शिका। साक्ष्य सुरक्षित रखें, मूल एजेंसी व ठेकेदार की पहचान करें और आधिकारिक स्रोतों से सही प्रक्रिया जानें।',
    safeguardTitle: 'स्वतंत्र सूचनात्मक मंच — महत्वपूर्ण सुरक्षा सूचना',
    safeguardBody:
      'Civic Help Setu किसी भी मंत्रालय, यूटिलिटी, नियामक या जिला कार्यालय से संबद्ध नहीं है। यह टूल दावा दर्ज नहीं करता, अंतिम मुआवज़ा तय नहीं करता, परिणाम की गारंटी नहीं देता और लाइव स्थिति नहीं दिखाता। आधार, पैन, बैंक विवरण, फोन नंबर या सटीक घर/सर्वे नंबर दर्ज न करें।',
    offlineNotice:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय नोट्स और स्थिर कानूनी संदर्भ उपलब्ध रहेंगे; बाहरी आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    refDateLabel: 'स्रोत ताज़गी जाँच तिथि',
    tabs: {
      route: '1. दावा मार्ग (Routing)',
      identify: '2. एजेंसी व ठेकेदार पहचान',
      checklist: '3. साक्ष्य व ड्राफ्ट',
      followup: '4. स्थानीय फॉलो-अप लॉग',
      escalation: '5. एस्केलेशन सीढ़ी',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. कमी / सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      state: 'राज्य / केंद्र शासित प्रदेश',
      utility: 'उपयोगिता कार्य का प्रकार',
      damage: 'क्षति का प्रकार',
      tenure: 'संपत्ति / भूमि की स्थिति',
      hazard: 'तत्काल सुरक्षा खतरा (खुला तार, गैस गंध, गहरा गड्ढा, ढहने का जोखिम)',
      contractorId: 'मेरे पास बोर्ड/आदेश से मूल एजेंसी और ठेकेदार का नाम पहले से है',
      reset: 'गाइड डेटा रीसेट करें',
      loadingDemo: 'लोडिंग अवस्था देखें',
      errorDemo: 'त्रुटि पुनर्प्राप्ति देखें',
      emptyDemo: 'खाली अवस्था देखें',
      backToReady: 'गाइड पर लौटें',
    },
    routeLabels: {
      primaryForum: 'प्राथमिक मंच / उत्तरदायी प्राधिकरण',
      primaryLaw: 'लागू कानून / नीतिगत ढाँचा',
      responsibleChain: 'एजेंसी व ठेकेदार जिम्मेदारी श्रृंखला',
      compensationBasis: 'मुआवज़ा / पुनर्स्थापना आधार',
      appeal: 'अपील / उच्च स्तर पर शिकायत',
      fees: 'शुल्क जानकारी',
      deadlines: 'समय-सीमा जानकारी',
      nextSteps: 'आगे के स्पष्ट कदम',
      linkedSources: 'संबद्ध आधिकारिक स्रोत और ताज़गी',
      authorityNote: 'राज्य / क्षेत्राधिकार टिप्पणी',
    },
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}

export const GLOSSARY_ITEMS = [
  {
    term: 'Right of Way (RoW) / Right of User (RoU)',
    definition:
      'Legal permission allowing a public utility (telecom, electricity, gas/oil pipeline, water, or highway agency) to lay, maintain, or operate lines over, along, or under public or private land — usually without taking full ownership of private land.',
  },
  {
    term: 'Principal Agency vs. Executing Contractor',
    definition:
      'The principal agency (e.g., DISCOM, TRANSCO, telecom licensee, ULB, CGD entity, NHAI) owns the utility asset and holds the statutory duty or work order. The contractor is hired to dig or build. Always address formal notices to the principal agency too, not just the site crew.',
  },
  {
    term: 'Restoration vs. Private Compensation',
    definition:
      'Road-cut bank guarantees and PWD/CPWD restoration rates normally repair the public street itself and are payable to the municipal body or highway agency. Damage to private walls, crops, trees, or shop access requires a separate claim.',
  },
  {
    term: 'District Magistrate (DM) / District Collector / Deputy Commissioner',
    definition:
      'Chief district administrative officer empowered under the Works of Licensees Rules, 2006 (Electricity Act, 2003) to resolve private-property objections and fix compensation or annual rent, and designated under MoP 2024 transmission RoW guidelines for land valuation.',
  },
  {
    term: 'Competent Authority & District Judge (PMP Act, 1962)',
    definition:
      'For cross-country petroleum/mineral pipelines, a notified Competent Authority makes the first compensation assessment (s. 10). If either party disagrees, or if apportionment is disputed (s. 11(5)), the matter goes to the District Judge.',
  },
  {
    term: 'Circle Rate / Guideline Value vs. Market Rate',
    definition:
      'Circle/Stamp Act rate is the government-notified minimum land valuation. Under the June 2024 MoP >=66 kV transmission guidelines, compensation uses the circle rate, or a DM-evaluated prevailing market rate if higher (subject to state adoption).',
  },
  {
    term: 'Diminution of Land Value',
    definition:
      'Reduced usability or market value of a land strip because permanent construction or tall trees are restricted under an overhead transmission line or over a buried pipeline.',
  },
  {
    term: 'Transfer of Development Rights (TDR)',
    definition:
      'In certain urban areas, local authorities may permit building-rights certificates instead of or alongside cash compensation where notified under state/municipal urban planning rules.',
  },
  {
    term: 'Joint Site Inspection (Panchnama / Site Memo)',
    definition:
      'A dated written record prepared on site with agency representatives and affected owners/occupiers describing visible damage and measurements before repair or backfilling hides the evidence.',
  },
  {
    term: 'Call Before u Dig (CBuD)',
    definition:
      'Department of Telecommunications coordination app/portal (cbud.gov.in) meant to help excavating agencies check underground utility locations before digging. It is preventive — not a post-damage compensation portal.',
  },
  {
    term: 'RTI (Right to Information Act, 2005)',
    definition:
      'Statutory tool to obtain copies of road-cutting permits, RoW permissions, contractor names, bank guarantees, and defect-liability clauses from public authorities when a site lacks a notice board.',
  },
  {
    term: 'CPGRAMS',
    definition:
      'Centralised Public Grievance Redress and Monitoring System (pgportal.gov.in) for filing official grievances against central government ministries, departments, and PSUs.',
  },
  {
    term: 'NALSA / DLSA / Lok Adalat',
    definition:
      'National/District Legal Services Authorities provide free legal aid to eligible citizens (s. 12, Legal Services Authorities Act, 1987) and host Lok Adalats for amicable pre-litigation dispute settlement.',
  },
];
