/**
 * Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary for the
 * Cremation Ground Environmental Compliance & Emission Monitoring Disclosure (#6475).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Environmental Disclosure Explorer',
    badge: 'Reference & Evidence Guide',
    title: 'Public Cremation Ground Environmental Compliance & Emission Monitoring Disclosure',
    subtitle:
      'Explore dated environmental permissions, operating conditions, published monitoring records, corrective notices, and official complaint routes — without unsupported compliance conclusions.',
    nonVerdictBannerTitle: 'Important: Not an official filing or compliance verdict',
    nonVerdictBannerBody:
      'This tool indexes dated public disclosure metadata and verified official government portals. It does NOT submit complaints or applications, confirm eligibility, verify live site compliance, or store data on any server. Missing or stale records do not prove a violation.',
    sampleBanner:
      'Facility cards below are privacy-safe ILLUSTRATIVE SAMPLES using example.gov.in links. Central & state authority portals are verified official .gov.in / .nic.in references.',
    tabs: {
      explorer: 'Disclosure Explorer',
      timeline: 'Source Timeline',
      routing: 'Authorities & Sources',
      log: 'Reference Log',
      glossary: 'Plain-Language Guide',
    },
    categories: {
      environmental_permission: 'Environmental permission',
      operating_condition: 'Operating condition',
      monitoring_record: 'Monitoring record',
      corrective_notice: 'Corrective notice',
    },
    filtersTitle: 'Filter disclosures',
    searchLabel: 'Search facilities, records, or references',
    searchPlaceholder: 'e.g., scrubber, Ward 14, corrective notice...',
    resetFilters: 'Reset filters',
    lowBandwidthToggle: 'Low-bandwidth / print view',
    emptyTitle: 'No disclosures match your filters',
    emptyMessage: 'Try clearing search terms or switching state, district, or source-health filters.',
    loadingTitle: 'Loading disclosure metadata',
    loadingMessage: 'Preparing dated environmental source records and verification states...',
    errorTitle: 'Unable to load disclosures',
    errorFallback: 'Disclosure data is temporarily unavailable. Check your connection and retry.',
    glossaryHeading: 'Plain-language guide to monitoring & disclosure terms',
    glossaryIntro:
      'Environmental notices use technical terminology. Below are neutral definitions to help citizens read published records without jumping to unsupported legal conclusions.',
  },
  hi: {
    eyebrow: 'पर्यावरणीय प्रकटीकरण एक्सप्लोरर',
    badge: 'संदर्भ और साक्ष्य मार्गदर्शिका',
    title: 'सार्वजनिक श्मशान घाट पर्यावरणीय अनुपालन एवं उत्सर्जन निगरानी प्रकटीकरण',
    subtitle:
      'तिथि-अंकित पर्यावरणीय अनुमतियाँ, संचालन शर्तें, प्रकाशित निगरानी रिकॉर्ड, सुधारात्मक नोटिस और आधिकारिक शिकायत मार्ग देखें — बिना किसी अपुष्ट अनुपालन निष्कर्ष के।',
    nonVerdictBannerTitle: 'महत्वपूर्ण: यह आधिकारिक आवेदन या अनुपालन निर्णय नहीं है',
    nonVerdictBannerBody:
      'यह टूल केवल प्रकाशित सार्वजनिक प्रकटीकरण जानकारी और सत्यापित सरकारी पोर्टल दिखाता है। यह शिकायत या आवेदन जमा नहीं करता, पात्रता की पुष्टि नहीं करता और किसी भी सर्वर पर डेटा नहीं भेजता। किसी रिकॉर्ड के अनुपलब्ध या पुराने होने का अर्थ नियम उल्लंघन नहीं है।',
    sampleBanner:
      'नीचे दिए गए सुविधा कार्ड example.gov.in लिंक वाले गोपनीयता-सुरक्षित उदाहरण (Illustrative Samples) हैं। केंद्रीय और राज्य प्राधिकरण लिंक सत्यापित आधिकारिक .gov.in / .nic.in स्रोत हैं।',
    tabs: {
      explorer: 'प्रकटीकरण एक्सप्लोरर',
      timeline: 'स्रोत समयरेखा',
      routing: 'प्राधिकरण और स्रोत',
      log: 'संदर्भ लॉग',
      glossary: 'सरल भाषा मार्गदर्शिका',
    },
    categories: {
      environmental_permission: 'पर्यावरणीय अनुमति',
      operating_condition: 'संचालन शर्त',
      monitoring_record: 'निगरानी रिकॉर्ड',
      corrective_notice: 'सुधारात्मक नोटिस',
    },
    filtersTitle: 'प्रकटीकरण फ़िल्टर करें',
    searchLabel: 'सुविधा, रिकॉर्ड या संदर्भ खोजें',
    searchPlaceholder: 'जैसे: स्क्रबर, वार्ड 14, सुधारात्मक नोटिस...',
    resetFilters: 'फ़िल्टर रीसेट करें',
    lowBandwidthToggle: 'कम-बैंडविड्थ / प्रिंट दृश्य',
    emptyTitle: 'आपके फ़िल्टर से कोई रिकॉर्ड मेल नहीं खाया',
    emptyMessage: 'खोज शब्द हटाएँ या राज्य, जिला अथवा स्रोत स्थिति फ़िल्टर बदलकर पुनः प्रयास करें।',
    loadingTitle: 'प्रकटीकरण जानकारी लोड हो रही है',
    loadingMessage: 'तिथि-अंकित पर्यावरणीय स्रोत और सत्यापन स्थिति तैयार की जा रही है...',
    errorTitle: 'प्रकटीकरण जानकारी लोड नहीं हो सकी',
    errorFallback: 'डेटा अस्थायी रूप से उपलब्ध नहीं है। कृपया पुनः प्रयास करें।',
    glossaryHeading: 'निगरानी और प्रकटीकरण शब्दों की सरल व्याख्या',
    glossaryIntro:
      'सरकारी नोटिस में तकनीकी शब्द होते हैं। नीचे दी गई तटस्थ परिभाषाएँ नागरिकों को प्रकाशित दस्तावेज़ सही ढंग से समझने में मदद करती हैं।',
  },
});

export const GLOSSARY_ITEMS = Object.freeze([
  {
    term: 'Environmental Permission / Consent to Operate',
    en: 'A formal written authorization issued by a State Pollution Control Board (SPCB) or Pollution Control Committee (PCC) where applicable under law. Applicability depends on facility type, scale, and state rules.',
    hi: 'जहाँ कानून लागू होता है, वहाँ राज्य प्रदूषण नियंत्रण बोर्ड (SPCB) या PCC द्वारा जारी लिखित अनुमति। लागू होना सुविधा के प्रकार, आकार और राज्य नियमों पर निर्भर करता है।',
  },
  {
    term: 'Operating Condition',
    en: 'Published operational instructions attached to a facility — such as scrubber upkeep, maintenance schedules, fuel type, or disclosure posting requirements.',
    hi: 'सुविधा से जुड़े प्रकाशित संचालन निर्देश — जैसे स्क्रबर रखरखाव, ईंधन प्रकार या नोटिस बोर्ड पर जानकारी प्रदर्शित करने की शर्तें।',
  },
  {
    term: 'Stack Emission Monitoring Record',
    en: 'A dated sampling summary (often for particulate matter or flue gas) published by an authorized body or accredited lab. Always check both the sampling date and publication date separately.',
    hi: 'अधिकृत एजेंसी या प्रयोगशाला द्वारा प्रकाशित तिथि-अंकित नमूना सारांश (जैसे पार्टिकुलेट मैटर)। हमेशा नमूना लेने की तिथि और प्रकाशन तिथि दोनों अलग से देखें।',
  },
  {
    term: 'Corrective / Show-Cause / Improvement Notice',
    en: 'An official communication asking an operator to explain, rectify signage/maintenance issues, or submit records. A notice alone is not a final adjudication or permanent closure order.',
    hi: 'संचालक को स्पष्टीकरण देने, रखरखाव/सूचना सुधारने या रिकॉर्ड जमा करने का आधिकारिक पत्र। केवल नोटिस को अंतिम निर्णय या बंद करने का आदेश न मानें।',
  },
  {
    term: 'Historical Technical Proposal',
    en: 'Older guidance or annual report proposals (such as CPCB’s 2015–16 Green Crematorium technical proposal). Useful for background learning, NOT a current enforceable limit.',
    hi: 'पुरानी तकनीकी रिपोर्ट या प्रस्ताव (जैसे CPCB की 2015–16 की वार्षिक रिपोर्ट)। यह केवल संदर्भ के लिए है, वर्तमान बाध्यकारी नियम नहीं।',
  },
  {
    term: 'Missing or Stale Source vs. Non-Compliance',
    en: 'An unlinked PDF, broken URL, or verification date older than 180 days indicates a disclosure or link-check gap — NOT proof that a facility broke environmental laws.',
    hi: 'लिंक न होना, टूटा हुआ URL या 180 दिन से पुरानी सत्यापन तिथि केवल जानकारी के अंतर को दर्शाती है — यह नियम उल्लंघन का प्रमाण नहीं है।',
  },
  {
    term: 'RTI (Right to Information) Request',
    en: 'A formal written request to a Public Information Officer (PIO) to obtain copies of existing unpublished records such as inspection notes, permissions, or monitoring sheets.',
    hi: 'लोक सूचना अधिकारी (PIO) से मौजूद लेकिन अप्रकाशित सार्वजनिक रिकॉर्ड (जैसे निरीक्षण नोट, अनुमति या निगरानी पत्रक) की प्रति माँगने का कानूनी तरीका।',
  },
]);

export function getUiCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}
