/**
 * @file translations.js
 * @description Bilingual UI labels (English + Hindi) and plain-language road
 * safety glossary for Issue #7289.
 */

export const SUPPORTED_LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
];

export const COPY = {
  en: {
    eyebrow: 'Road Safety Civic Guide · Independent Tool',
    title: 'Road Safety Blackspot Reporting & Engineering Review Workflow',
    subtitle:
      'Capture recurring crash-risk locations on an offline coordinate grid, classify road-engineering defects, cluster duplicate reports, trace competent authorities, and track status history — with official source provenance and zero auto-submission.',
    nonAffiliationTitle: 'Important: Independent Informational Tool',
    nonAffiliationBody:
      'Civic Help Setu is not affiliated with MoRTH, NHAI, State PWDs, Traffic Police, or any municipal authority. Nothing entered here is submitted to a government portal, no outcomes are guaranteed, and citizen observations do not establish official blackspot status.',
    offlineBanner:
      'You are offline. All location capture, clustering, routing, and local drafts continue to work using the cached snapshot.',
    staleBanner:
      'Some authority records in the selected jurisdiction are stale, missing a URL, or flagged conflicting. Check official portals directly before acting.',
    tabs: {
      capture: 'Map & Report',
      routing: 'Authority Routing',
      clusters: 'Duplicate Clusters',
      history: 'Status History',
      sources: 'Official Sources',
      correction: 'Report Data Gap',
      glossary: 'Plain-Language Guide',
    },
    sampleToggleLabel: 'Show illustrative sample reports (to preview clustering & status history)',
    resetLocalBtn: 'Reset local drafts',
    simulateLoadingBtn: 'Preview loading state',
    simulateErrorBtn: 'Preview error state',
    referenceDateLabel: 'Freshness check date',
  },
  hi: {
    eyebrow: 'सड़क सुरक्षा नागरिक मार्गदर्शिका · स्वतंत्र उपकरण',
    title: 'सड़क सुरक्षा ब्लैकस्पॉट रिपोर्टिंग और इंजीनियरिंग समीक्षा कार्यप्रवाह',
    subtitle:
      'ऑफ़लाइन ग्रिड पर बार-बार दुर्घटना-जोखिम वाले स्थान दर्ज करें, इंजीनियरिंग दोष वर्गीकृत करें, डुप्लिकेट रिपोर्ट क्लस्टर करें, सक्षम प्राधिकरण पहचानें और स्थिति इतिहास देखें — आधिकारिक स्रोतों के साथ।',
    nonAffiliationTitle: 'महत्वपूर्ण: स्वतंत्र सूचनात्मक उपकरण',
    nonAffiliationBody:
      'Civic Help Setu का MoRTH, NHAI, राज्य PWD, ट्रैफ़िक पुलिस या किसी नगर निकाय से कोई संबंध नहीं है। यहाँ दर्ज जानकारी किसी सरकारी पोर्टल पर स्वतः जमा नहीं होती और नागरिक अवलोकन को आधिकारिक ब्लैकस्पॉट घोषित नहीं माना जाता।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। स्थान कैप्चर, क्लस्टरिंग, प्राधिकरण रूटिंग और स्थानीय ड्राफ़्ट बिना इंटरनेट के काम करते रहेंगे।',
    staleBanner:
      'चुने गए क्षेत्राधिकार के कुछ प्राधिकरण स्रोत पुराने हैं, लिंक उपलब्ध नहीं है या विरोधाभासी हैं। कृपया आधिकारिक पोर्टल पर सीधे सत्यापित करें।',
    tabs: {
      capture: 'मानचित्र व रिपोर्ट',
      routing: 'सक्षम प्राधिकरण',
      clusters: 'डुप्लिकेट क्लस्टर',
      history: 'स्थिति इतिहास',
      sources: 'आधिकारिक स्रोत',
      correction: 'डेटा कमी बताएँ',
      glossary: 'सरल शब्दावली',
    },
    sampleToggleLabel: 'उदाहरण रिपोर्ट दिखाएँ (क्लस्टरिंग व इतिहास देखने के लिए)',
    resetLocalBtn: 'स्थानीय ड्राफ़्ट रीसेट करें',
    simulateLoadingBtn: 'लोडिंग अवस्था देखें',
    simulateErrorBtn: 'त्रुटि अवस्था देखें',
    referenceDateLabel: 'सत्यापन तिथि जांच',
  },
};

export function getCopy(lang) {
  return COPY[lang] || COPY.en;
}

export const GLOSSARY_TERMS = [
  {
    term: 'Blackspot (Official vs. Citizen Observation)',
    plain:
      'An official blackspot is declared by road authorities using verified multi-year police/crash records (check current MoRTH circulars). A citizen report here is a recurring risk observation to support inspection — not an official declaration.',
  },
  {
    term: 'Road Safety Audit (RSA)',
    plain:
      'A formal, independent inspection of a road or junction by trained engineers to spot geometry, sightline, signage, lighting, and pedestrian hazards before or after construction.',
  },
  {
    term: 'Chainage / Milestone',
    plain:
      'Distance marker along a highway (e.g., KM 14+200) printed on roadside stones. Milestone colours often help indicate whether a road is NH (yellow), SH (green), or district/rural.',
  },
  {
    term: 'Competent Road Authority',
    plain:
      'The specific agency legally responsible for maintaining a road stretch — for example NHAI for entrusted National Highways, State PWD for State Highways, Municipal Corporations for city roads, or PMGSY/Rural Engineering for village roads.',
  },
  {
    term: 'Duplicate Cluster',
    plain:
      'Grouping nearby reports (within a chosen radius such as 150m) so agencies see recurring risk at the same spot without erasing distinct defects (for instance, both lighting and sightline issues).',
  },
  {
    term: 'District Road Safety Committee (DRSC)',
    plain:
      'A district-level coordination committee involving administration, police, transport, and road-owning agencies — useful when ownership of a junction or bypass is disputed.',
  },
  {
    term: 'Sightline Obstruction',
    plain:
      'Anything that blocks a driver or pedestrian from seeing approaching traffic in time — such as overgrown hedges, hoardings, sharp blind curves, or parked vehicles near a merge.',
  },
  {
    term: 'Countermeasure',
    plain:
      'A targeted engineering change to reduce crash risk, such as a raised zebra crossing, refuge island, chevron curve signs, lighting restoration, improved drainage, or junction channelization.',
  },
  {
    term: 'Coordinate Generalization',
    plain:
      'Rounding GPS coordinates (for example to 3 decimals ≈ ~110m corridor zone) so a road hazard zone can be mapped without exposing a citizen’s exact home address.',
  },
  {
    term: 'CPGRAMS',
    plain:
      'Centralized Public Grievance Redress and Monitoring System (pgportal.gov.in), used to escalate unresolved grievances concerning Central ministries such as MoRTH/NHAI.',
  },
];
