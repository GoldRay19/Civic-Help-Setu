export const GLOSSARY = Object.freeze([
  {
    id: 'tor',
    term: 'Terms of Reference (ToR)',
    termHi: 'संदर्भ की शर्तें (ToR)',
    meaning:
      'Project-specific study instructions issued by the Expert Appraisal Committee (EAC) or State EAC (SEAC) stating what baseline data and impacts the EIA report must examine.',
  },
  {
    id: 'eia',
    term: 'Draft EIA Report & Executive Summary',
    termHi: 'मसौदा EIA रिपोर्ट और कार्यकारी सारांश',
    meaning:
      'The applicant-commissioned Environmental Impact Assessment prepared before the public hearing. Under Appendix IV of EIA Notification 2006, a summary is expected in English and the local language.',
  },
  {
    id: 'emp',
    term: 'Environmental Management Plan (EMP)',
    termHi: 'पर्यावरण प्रबंधन योजना (EMP)',
    meaning:
      'The mitigation, monitoring, and institutional commitments proposed to reduce or manage likely impacts during construction and operation.',
  },
  {
    id: 'category',
    term: 'Category A, B1, and B2',
    termHi: 'श्रेणी A, B1 और B2',
    meaning:
      'Thresholds under the EIA Notification 2006 schedule that determine whether central MoEFCC (Category A) or state SEIAA (Category B) appraises a proposal, and whether public consultation generally applies (B1 vs B2/exemptions). Confirm project-specific rules on the official record.',
  },
  {
    id: 'corrigendum',
    term: 'Corrigendum / Addendum',
    termHi: 'शुद्धिपत्र / परिशिष्ट',
    meaning:
      'An official correction or update issued after the initial notice—for example, changing a hearing date, venue, or draft report document. Always compare dates across versions.',
  },
  {
    id: 'minutes',
    term: 'Public Hearing Minutes / Proceedings',
    termHi: 'जन सुनवाई कार्यवृत्त',
    meaning:
      'The signed summary and verbatim/video record of issues raised during the hearing and the proponent’s responses, forwarded by the SPCB/PCC to the appraisal authority.',
  },
  {
    id: 'pesa',
    term: 'Gram Sabha & Fifth Schedule / PESA',
    termHi: 'ग्राम सभा और पाँचवीं अनुसूची / PESA',
    meaning:
      'In rural and especially Fifth Schedule areas, local Gram Sabha consultation rules and resolutions may operate alongside the EIA public hearing. Confirm applicable state rules and official notices.',
  },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · EIA Notification 2006',
    badge: 'Information Aid Only',
    title: 'Environmental Clearance Public Hearing Notice and Comment Preparation',
    subtitle:
      'Identify the correct Central, State/UT, District, and Local-Body authorities, check hearing notice completeness, prepare privacy-safe public comments locally, inspect source freshness, and find safe escalation routes.',
    disclaimerTitle: 'Not a Government Service or Legal Determination',
    disclaimerBody:
      'Civic Help Setu is an independent information and navigation aid. It does not publish official hearing notices, accept or forward public comments, verify project compliance, make legal determinations, dispatch emergency help, or guarantee any regulatory outcome. Always verify dates, exemptions, venues, and submission instructions directly on the linked official authority record.',
    skipLink: 'Skip to workflow tabs',
    offlineBanner:
      'You are offline. Built-in reference guidance and locally saved drafts remain available, but linked official portals cannot be reached until you reconnect.',
    onlineStatus: 'Online · Verify live notices on official links',
    printButton: 'Print Summary',
    languageLabel: 'Language',
    simulateControls: 'View states',
    tabs: {
      authority: 'Authority & Flow',
      documents: 'Notice & Checklist',
      stages: 'Stages & Escalation',
      comments: 'Comment Prep',
      sources: 'Sources & Quality',
      corrections: 'Correction Reports',
    },
    privacyBadge: 'Local-Only Storage · Auto-Redaction Enabled',
    emptyDrafts: 'No locally saved comment drafts yet.',
    emptyCorrections: 'No locally saved correction drafts yet.',
    clearLocalData: 'Clear all local drafts',
    clearConfirm: 'Clear all locally saved checklists, comment drafts, and correction reports from this device?',
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · EIA अधिसूचना 2006',
    badge: 'केवल जानकारी सहायता',
    title: 'पर्यावरण स्वीकृति जन सुनवाई सूचना और टिप्पणी तैयारी',
    subtitle:
      'केंद्र, राज्य/केंद्रशासित प्रदेश, जिला और स्थानीय निकाय के सही प्राधिकरणों की पहचान करें, सूचना की पूर्णता जाँचें, गोपनीयता-सुरक्षित टिप्पणियाँ स्थानीय रूप से तैयार करें, स्रोतों की अद्यतन स्थिति देखें और सुरक्षित शिकायत मार्ग जानें।',
    disclaimerTitle: 'सरकारी सेवा या कानूनी निर्धारण नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु केवल एक स्वतंत्र सूचना और मार्गदर्शन उपकरण है। यह आधिकारिक जन सुनवाई सूचना प्रकाशित नहीं करता, टिप्पणियाँ स्वीकार या अग्रसारित नहीं करता, कानूनी निर्णय नहीं देता, आपातकालीन सहायता नहीं भेजता और किसी परिणाम की गारंटी नहीं देता। तिथियाँ, छूट, स्थान और जमा करने की प्रक्रिया हमेशा जुड़े हुए आधिकारिक पोर्टल पर सत्यापित करें।',
    skipLink: 'मुख्य वर्कफ़्लो टैब पर जाएँ',
    offlineBanner:
      'आप ऑफ़लाइन हैं। अंतर्निहित मार्गदर्शन और स्थानीय रूप से सहेजे गए ड्राफ्ट उपलब्ध हैं, लेकिन आधिकारिक पोर्टल लिंक ऑनलाइन होने पर ही खुलेंगे।',
    onlineStatus: 'ऑनलाइन · आधिकारिक लिंक पर नवीनतम सूचना सत्यापित करें',
    printButton: 'सारांश प्रिंट करें',
    languageLabel: 'भाषा',
    simulateControls: 'दृश्य स्थिति',
    tabs: {
      authority: 'प्राधिकरण और प्रक्रिया',
      documents: 'सूचना और चेकलिस्ट',
      stages: 'चरण और अपील मार्ग',
      comments: 'टिप्पणी तैयारी',
      sources: 'स्रोत और गुणवत्ता',
      corrections: 'संशोधन रिपोर्ट',
    },
    privacyBadge: 'केवल स्थानीय संग्रह · स्वतः गोपनीयता सुरक्षा',
    emptyDrafts: 'अभी कोई स्थानीय टिप्पणी ड्राफ्ट सहेजा नहीं गया है।',
    emptyCorrections: 'अभी कोई स्थानीय संशोधन रिपोर्ट सहेजी नहीं गई है।',
    clearLocalData: 'सभी स्थानीय डेटा मिटाएँ',
    clearConfirm: 'क्या आप इस डिवाइस से सहेजी गई सभी चेकलिस्ट, टिप्पणियाँ और संशोधन रिपोर्ट हटाना चाहते हैं?',
  },
});

export function getUiCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}
