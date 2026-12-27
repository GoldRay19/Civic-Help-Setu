/**
 * @file translations.js
 * @description Multilingual-ready UI copy and plain-language glossary for
 * Public Bicycle Sharing Dock Availability and Safety Defect Reporting Map (#6108).
 * Add new locale objects (e.g. bn, ta, mr) following the exact same keys as `en`.
 */

export const SUPPORTED_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

export const TRANSLATIONS = {
  en: {
    eyebrow: 'Civic Mobility Directory',
    badge: 'Independent Guide · No Live Feed',
    title: 'Public Bicycle Sharing Dock Availability & Safety Defect Map',
    subtitle:
      'Check published bicycle-sharing rules by jurisdiction, review illustrative dock locations and freshness warnings, prepare a privacy-safe safety defect summary, and find the right official escalation step.',
    independenceTitle: 'Important independent-platform notice',
    independenceBody:
      'Civic Help Setu is an independent civic-information platform, not a government authority or bicycle operator. This workspace never shows live bike counts, never accepts deposits or identity documents, does not submit official complaints, and cannot guarantee repair timelines or approvals.',
    demoBadge: 'Illustrative demo data — not live status',
    officialBadge: 'Official portal reference',
    userEnteredBadge: 'User-entered (unverified local note)',
    offlineBanner:
      'You appear to be offline. Saved local drafts and loaded directory rules remain readable; external official links require connectivity.',
    retryLabel: 'Retry loading directory',
    simulateOffline: 'Preview offline mode',
    exitOfflinePreview: 'Exit offline preview',
    simulateError: 'Preview error state',
    languageLabel: 'Language',
    roleLabel: 'View mode',
    roleResident: 'Resident (draft & read)',
    roleReviewer: 'Reviewer (audit & verify)',
    tabs: {
      map: 'Dock Map & Directory',
      rules: 'Rules by Jurisdiction',
      journey: 'Guided Defect Journey',
      defects: 'Defect Log & Duplicates',
      audit: 'Audit History & Review',
      glossary: 'Plain-Language Glossary',
    },
    stats: {
      totalDocks: 'Directory docks (demo)',
      flaggedRecords: 'Records needing review',
      officialSources: 'Official portal references',
      localDrafts: 'Local unverified notes',
    },
    filters: {
      searchLabel: 'Search docks, rules, or corridors',
      searchPlaceholder: 'Search by dock code, ward, authority, or issue...',
      jurisdictionLabel: 'Jurisdiction tier',
      allJurisdictions: 'All tiers',
      statusLabel: 'Verification status',
      allStatuses: 'All statuses',
      corridorLabel: 'Corridor',
      allCorridors: 'All corridors',
      onlyFlagged: 'Show flagged records only',
      reset: 'Reset filters',
    },
    jurisdictionLabels: {
      national: 'National',
      state: 'State',
      district: 'District',
      municipal: 'Municipal / ULB',
      agency: 'Agency / Operator',
    },
    statusLabels: {
      verified: 'Verified source',
      stale: 'Stale (>180 days)',
      unverified: 'Unverified',
      unavailable: 'Source unavailable',
      conflicting: 'Conflicting records',
      superseded: 'Superseded version',
      incomplete: 'Incomplete record',
    },
    privacyWarningTitle: 'Do not enter personal or sensitive details',
    privacyWarningBody:
      'Never enter passwords, OTPs, bank account/UPI details, Aadhaar/PAN numbers, phone numbers, emails, or personal documents. Sensitive patterns are automatically redacted in local drafts and printable summaries.',
    printSummary: 'Print / Save Summary',
    clearDraft: 'Clear Local Draft',
    emptyTitle: 'No matching dock or rule records',
    emptyMessage: 'Try clearing a filter or broadening your search query.',
  },
  hi: {
    eyebrow: 'नागरिक गतिशीलता निर्देशिका',
    badge: 'स्वतंत्र मार्गदर्शिका · कोई लाइव फ़ीड नहीं',
    title: 'सार्वजनिक साइकिल शेयरिंग डॉक उपलब्धता और सुरक्षा दोष मानचित्र',
    subtitle:
      'अधिकार-क्षेत्र के अनुसार प्रकाशित साइकिल-शेयरिंग नियम देखें, नमूना डॉक स्थान और सत्यापन चेतावनी जाँचें, गोपनीयता-सुरक्षित सुरक्षा दोष सारांश तैयार करें, और सही आधिकारिक शिकायत चरण जानें।',
    independenceTitle: 'स्वतंत्र मंच सूचना',
    independenceBody:
      'Civic Help Setu एक स्वतंत्र नागरिक-सूचना मंच है, सरकारी प्राधिकरण या साइकिल ऑपरेटर नहीं। यह कार्यस्थान लाइव साइकिल संख्या नहीं दिखाता, कोई पहचान दस्तावेज़ या जमा नहीं लेता, और शिकायत सबमिट नहीं करता।',
    demoBadge: 'उदाहरण डेटा — लाइव स्थिति नहीं',
    officialBadge: 'आधिकारिक पोर्टल संदर्भ',
    userEnteredBadge: 'उपयोगकर्ता द्वारा दर्ज (असत्यापित स्थानीय टिप्पणी)',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। सहेजे गए स्थानीय ड्राफ़्ट और लोड किए गए नियम पढ़ने योग्य हैं; बाहरी आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    retryLabel: 'निर्देशिका पुनः लोड करें',
    simulateOffline: 'ऑफ़लाइन मोड देखें',
    exitOfflinePreview: 'ऑफ़लाइन पूर्वावलोकन बंद करें',
    simulateError: 'त्रुटि स्थिति देखें',
    languageLabel: 'भाषा',
    roleLabel: 'दृश्य मोड',
    roleResident: 'नागरिक (ड्राफ़्ट और पढ़ें)',
    roleReviewer: 'समीक्षक (ऑडिट और सत्यापन)',
    tabs: {
      map: 'डॉक मानचित्र और निर्देशिका',
      rules: 'अधिकार-क्षेत्र नियम',
      journey: 'मार्गदर्शित दोष प्रक्रिया',
      defects: 'दोष लॉग और डुप्लिकेट',
      audit: 'ऑडिट इतिहास और समीक्षा',
      glossary: 'सरल शब्दकोश',
    },
    stats: {
      totalDocks: 'निर्देशिका डॉक (डेमो)',
      flaggedRecords: 'समीक्षा योग्य रिकॉर्ड',
      officialSources: 'आधिकारिक पोर्टल संदर्भ',
      localDrafts: 'स्थानीय असत्यापित टिप्पणियाँ',
    },
    filters: {
      searchLabel: 'डॉक, नियम या कॉरिडोर खोजें',
      searchPlaceholder: 'डॉक कोड, वार्ड, प्राधिकरण या समस्या से खोजें...',
      jurisdictionLabel: 'अधिकार-क्षेत्र स्तर',
      allJurisdictions: 'सभी स्तर',
      statusLabel: 'सत्यापन स्थिति',
      allStatuses: 'सभी स्थितियाँ',
      corridorLabel: 'कॉरिडोर',
      allCorridors: 'सभी कॉरिडोर',
      onlyFlagged: 'केवल चिह्नित रिकॉर्ड दिखाएँ',
      reset: 'फ़िल्टर रीसेट करें',
    },
    jurisdictionLabels: {
      national: 'राष्ट्रीय',
      state: 'राज्य',
      district: 'ज़िला',
      municipal: 'नगर पालिका / ULB',
      agency: 'एजेंसी / ऑपरेटर',
    },
    statusLabels: {
      verified: 'सत्यापित स्रोत',
      stale: 'पुराना (>180 दिन)',
      unverified: 'असत्यापित',
      unavailable: 'स्रोत अनुपलब्ध',
      conflicting: 'परस्पर विरोधी रिकॉर्ड',
      superseded: 'प्रतिस्थापित संस्करण',
      incomplete: 'अधूरा रिकॉर्ड',
    },
    privacyWarningTitle: 'व्यक्तिगत या संवेदनशील जानकारी दर्ज न करें',
    privacyWarningBody:
      'पासवर्ड, OTP, बैंक/UPI विवरण, आधार/पैन नंबर, फ़ोन नंबर, ईमेल या व्यक्तिगत दस्तावेज़ कभी दर्ज न करें। संवेदनशील पैटर्न स्वचालित रूप से छिपाए जाते हैं।',
    printSummary: 'सारांश प्रिंट / सहेजें',
    clearDraft: 'स्थानीय ड्राफ़्ट हटाएँ',
    emptyTitle: 'कोई मेल खाने वाला डॉक या नियम नहीं मिला',
    emptyMessage: 'कृपया फ़िल्टर हटाएँ या अपनी खोज बदलकर पुनः प्रयास करें।',
  },
};

export const PBS_GLOSSARY = [
  {
    id: 'pbs',
    term: { en: 'PBS (Public Bicycle Sharing)', hi: 'PBS (सार्वजनिक साइकिल शेयरिंग)' },
    plainDefinition: {
      en: 'A shared fleet of bicycles placed at public docking stations or designated parking zones for short trips.',
      hi: 'छोटी यात्राओं के लिए सार्वजनिक डॉकिंग स्टेशनों पर उपलब्ध साझा साइकिल सेवा।',
    },
    officialContext: {
      en: 'Usually run by an operator under a municipal corporation, Smart City SPV, or transit agency contract.',
      hi: 'आमतौर पर नगर निगम, स्मार्ट सिटी SPV या ट्रांज़िट एजेंसी के अनुबंध के तहत ऑपरेटर द्वारा संचालित।',
    },
    kind: 'general_guidance',
  },
  {
    id: 'ulb',
    term: { en: 'ULB (Urban Local Body)', hi: 'ULB (शहरी स्थानीय निकाय)' },
    plainDefinition: {
      en: 'Your city government—such as a Municipal Corporation, Municipal Council, or Nagar Panchayat.',
      hi: 'आपका स्थानीय शहर प्रशासन—जैसे नगर निगम, नगर पालिका परिषद या नगर पंचायत।',
    },
    officialContext: {
      en: 'Local docking location permissions, footpath clearance, and municipal bye-laws belong to the ULB.',
      hi: 'डॉक स्थान अनुमति, फुटपाथ निकासी और स्थानीय उप-नियम ULB के अधीन होते हैं।',
    },
    kind: 'verified_term',
  },
  {
    id: 'spv',
    term: { en: 'SPV (Special Purpose Vehicle)', hi: 'SPV (स्पेशल पर्पज़ व्हीकल)' },
    plainDefinition: {
      en: 'A dedicated public company created to manage specific city projects such as Smart City bicycle docks.',
      hi: 'स्मार्ट सिटी साइकिल डॉक जैसी विशिष्ट परियोजनाओं के प्रबंधन हेतु गठित सार्वजनिक कंपनी।',
    },
    officialContext: {
      en: 'Check whether your city publishes PBS operator rules under the SPV portal rather than the general municipal site.',
      hi: 'जाँचें कि आपके शहर के PBS नियम SPV पोर्टल पर प्रकाशित हैं या सामान्य नगर निगम वेबसाइट पर।',
    },
    kind: 'verified_term',
  },
  {
    id: 'irc',
    term: { en: 'IRC (Indian Roads Congress)', hi: 'IRC (भारतीय सड़क कांग्रेस)' },
    plainDefinition: {
      en: 'India’s technical body that publishes road design, cycle-track, and signage guidance.',
      hi: 'भारत की तकनीकी संस्था जो सड़क डिज़ाइन, साइकिल ट्रैक और संकेतक मार्गदर्शन जारी करती है।',
    },
    officialContext: {
      en: 'IRC design guidance informs safer cycling infrastructure, though local enforceable rules come from state/city orders.',
      hi: 'IRC मार्गदर्शन सुरक्षित ढाँचे में सहायक है; लागू नियम राज्य/शहर के आदेशों से तय होते हैं।',
    },
    kind: 'verified_term',
  },
  {
    id: 'superseded',
    term: { en: 'Superseded Record', hi: 'प्रतिस्थापित रिकॉर्ड' },
    plainDefinition: {
      en: 'An older rule or notice version replaced by a newer published edition.',
      hi: 'पुराना नियम या सूचना संस्करण जिसे नए प्रकाशित संस्करण द्वारा बदल दिया गया है।',
    },
    officialContext: {
      en: 'Kept for transparency and amendment history—always follow the latest active record.',
      hi: 'पारदर्शिता और संशोधन इतिहास के लिए रखा जाता है—हमेशा नवीनतम सक्रिय रिकॉर्ड का पालन करें।',
    },
    kind: 'general_guidance',
  },
  {
    id: 'unverified_note',
    term: { en: 'User-Entered Note vs Official Status', hi: 'उपयोगकर्ता टिप्पणी बनाम आधिकारिक स्थिति' },
    plainDefinition: {
      en: 'A local observation you record is only your draft note. It is not a verified government defect status or ticket.',
      hi: 'आपकी दर्ज टिप्पणी केवल आपका ड्राफ़्ट नोट है। यह आधिकारिक दोष स्थिति या टिकट नहीं है।',
    },
    officialContext: {
      en: 'Only the responsible operator or public authority can confirm repair schedules, refunds, or safety clearance.',
      hi: 'मरम्मत समय, रिफ़ंड या सुरक्षा पुष्टि केवल अधिकृत ऑपरेटर या प्राधिकरण कर सकता है।',
    },
    kind: 'general_guidance',
  },
];

export function getCopy(locale = 'en') {
  return TRANSLATIONS[locale] || TRANSLATIONS.en;
}
