/**
 * @file translations.js
 * @description Multilingual UI copy (English, Hindi, Marathi) for first-time
 * applicants using the Apprenticeship Establishment Compliance and Training Record
 * Verification Navigator (Issue #6217).
 *
 * NOTE: UI navigation, labels, and plain-language reminders are translated here.
 * Authoritative statutory source summaries remain in English so legal meaning is
 * never altered by unreviewed translation.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
]);

export const TRANSLATIONS = Object.freeze({
  en: {
    title: 'Apprenticeship Establishment Compliance & Training Record Verification Navigator',
    subtitle:
      'Structured public guide for apprentices and establishments covering published obligations, training records, scheme circular changes, and official escalation routes.',
    nonGovBanner:
      'Independent public guidance tool — does not connect live to government portals, certify compliance, or submit filings. Official English source records remain authoritative.',
    privacyBanner:
      'Privacy safeguard: Do NOT enter bank account numbers, IFSC codes, Aadhaar, PAN, OTPs, passwords, or identity document scans. Use masked references only (e.g. ACK-****-42).',
    jurisdictionLabel: 'Jurisdiction',
    pathwayLabel: 'Pathway',
    allPathways: 'All Pathways',
    languageLabel: 'Language',
    plainLanguageLabel: 'Plain-language tips',
    tabs: {
      overview: 'Overview & Pathways',
      rules: 'Rules & Circulars',
      milestones: 'Apprentice Milestones',
      employer: 'Employer Compliance',
      log: 'My Record Log',
    },
    verifiedRuleBadge: 'Verified Rule Reference',
    editorialExampleBadge: 'Editorial Example (Not a Rule)',
    staleBadge: 'Stale — Re-verify',
    supersededBadge: 'Superseded',
    conflictingBadge: 'Conflicting Sources',
    currentBadge: 'Current Reference',
    retryButton: 'Retry loading',
    resetFiltersButton: 'Reset filters',
    searchPlaceholder: 'Search rules, circulars, or obligations…',
    officialPortalLink: 'Open official portal',
    grievanceLink: 'Open official grievance route',
    saveEntryButton: 'Save local entry',
    clearLogButton: 'Clear all local data',
    exportJsonButton: 'Export sanitized JSON',
    noEntriesYet: 'No local acknowledgement entries recorded yet.',
    sourceLanguageNote: 'Official rule summaries are displayed in English to preserve legal accuracy.',
    storageModeLocal: 'Saved locally in your browser only (never uploaded).',
    storageModeMemory: 'Session-memory mode (browser storage unavailable).',
    simulateStatesLabel: 'Source status preview',
  },
  hi: {
    title: 'शिक्षुता (Apprenticeship) प्रतिष्ठान अनुपालन और प्रशिक्षण रिकॉर्ड सत्यापन मार्गदर्शिका',
    subtitle:
      'शिक्षुओं (apprentices) और प्रतिष्ठानों (establishments) के लिए प्रकाशित नियम, प्रशिक्षण रिकॉर्ड, परिपत्र बदलाव और आधिकारिक शिकायत मार्गों की संरचित मार्गदर्शिका।',
    nonGovBanner:
      'स्वतंत्र सार्वजनिक मार्गदर्शिका — यह किसी सरकारी पोर्टल से लाइव नहीं जुड़ती, अनुपालन प्रमाणित नहीं करती और आवेदन जमा नहीं करती। आधिकारिक अंग्रेज़ी स्रोत रिकॉर्ड मान्य हैं।',
    privacyBanner:
      'गोपनीयता सुरक्षा: बैंक खाता संख्या, IFSC कोड, आधार, PAN, OTP, पासवर्ड या पहचान दस्तावेज़ स्कैन दर्ज न करें। केवल मास्क्ड संदर्भ लिखें (जैसे ACK-****-42)।',
    jurisdictionLabel: 'राज्य / अधिकार क्षेत्र',
    pathwayLabel: 'प्रशिक्षण मार्ग',
    allPathways: 'सभी मार्ग',
    languageLabel: 'भाषा',
    plainLanguageLabel: 'सरल भाषा सुझाव',
    tabs: {
      overview: 'परिचय और मार्ग',
      rules: 'नियम और परिपत्र',
      milestones: 'शिक्षु चेकलिस्ट',
      employer: 'प्रतिष्ठान अनुपालन',
      log: 'मेरा रिकॉर्ड लॉग',
    },
    verifiedRuleBadge: 'सत्यापित नियम संदर्भ',
    editorialExampleBadge: 'संपादकीय उदाहरण (नियम नहीं)',
    staleBadge: 'पुराना — पुनः जांचें',
    supersededBadge: 'प्रतिस्थापित (Superseded)',
    conflictingBadge: 'विरोधाभासी स्रोत',
    currentBadge: 'वर्तमान संदर्भ',
    retryButton: 'फिर से प्रयास करें',
    resetFiltersButton: 'फ़िल्टर रीसेट करें',
    searchPlaceholder: 'नियम, परिपत्र या दायित्व खोजें…',
    officialPortalLink: 'आधिकारिक पोर्टल खोलें',
    grievanceLink: 'आधिकारिक शिकायत मार्ग खोलें',
    saveEntryButton: 'स्थानीय रिकॉर्ड सहेजें',
    clearLogButton: 'सभी स्थानीय डेटा मिटाएँ',
    exportJsonButton: 'सुरक्षित JSON निर्यात करें',
    noEntriesYet: 'अभी तक कोई स्थानीय पावती प्रविष्टि दर्ज नहीं है।',
    sourceLanguageNote: 'कानूनी सटीकता के लिए आधिकारिक नियम सारांश अंग्रेज़ी में दिखाए गए हैं।',
    storageModeLocal: 'केवल आपके ब्राउज़र में स्थानीय रूप से सहेजा गया (कहीं अपलोड नहीं होता)।',
    storageModeMemory: 'सत्र मेमोरी मोड (ब्राउज़र स्टोरेज उपलब्ध नहीं)।',
    simulateStatesLabel: 'स्रोत स्थिति पूर्वावलोकन',
  },
  mr: {
    title: 'शिकाऊ उमेदवारी (Apprenticeship) आस्थापना अनुपालन व प्रशिक्षण नोंद पडताळणी मार्गदर्शक',
    subtitle:
      'शिकाऊ उमेदवार व आस्थापनांसाठी प्रकाशित नियम, प्रशिक्षण नोंदी, परिपत्रक बदल आणि अधिकृत तक्रार मार्गांची सुस्पष्ट मार्गदर्शिका.',
    nonGovBanner:
      'स्वतंत्र सार्वजनिक मार्गदर्शक — हे साधन सरकारी पोर्टलशी थेट जोडलेले नाही, अनुपालनाचे प्रमाणपत्र देत नाही किंवा अर्ज सादर करत नाही. अधिकृत इंग्रजी स्रोत नोंदी प्रमाण मानल्या जातात.',
    privacyBanner:
      'गोपनीयता सुरक्षा: बँक खाते क्रमांक, IFSC कोड, आधार, PAN, OTP, पासवर्ड किंवा ओळखपत्रांचे स्कॅन प्रविष्ट करू नका. फक्त मास्क केलेला संदर्भ वापरा (उदा. ACK-****-42).',
    jurisdictionLabel: 'राज्य / कार्यक्षेत्र',
    pathwayLabel: 'प्रशिक्षण मार्ग',
    allPathways: 'सर्व मार्ग',
    languageLabel: 'भाषा',
    plainLanguageLabel: 'सोप्या भाषेतील सूचना',
    tabs: {
      overview: 'आढावा व मार्ग',
      rules: 'नियम व परिपत्रके',
      milestones: 'उमेदवार चेकलिस्ट',
      employer: 'आस्थापना अनुपालन',
      log: 'माझी नोंद वही',
    },
    verifiedRuleBadge: 'पडताळलेले नियम संदर्भ',
    editorialExampleBadge: 'संपादकीय उदाहरण (नियम नाही)',
    staleBadge: 'जुने — पुन्हा तपासा',
    supersededBadge: 'रद्दबातल / बदललेले',
    conflictingBadge: 'विसंगत स्रोत',
    currentBadge: 'सद्य संदर्भ',
    retryButton: 'पुन्हा प्रयत्न करा',
    resetFiltersButton: 'फिल्टर रीसेट करा',
    searchPlaceholder: 'नियम, परिपत्रक किंवा जबाबदारी शोधा…',
    officialPortalLink: 'अधिकृत पोर्टल उघडा',
    grievanceLink: 'अधिकृत तक्रार मार्ग उघडा',
    saveEntryButton: 'स्थानिक नोंद जतन करा',
    clearLogButton: 'सर्व स्थानिक माहिती पुसा',
    exportJsonButton: 'सुरक्षित JSON निर्यात करा',
    noEntriesYet: 'अद्याप कोणतीही स्थानिक पोचपावती नोंद जतन केलेली नाही.',
    sourceLanguageNote: 'कायदेशीर अचूकतेसाठी अधिकृत नियम सारांश इंग्रजी भाषेत दाखवले आहेत.',
    storageModeLocal: 'फक्त तुमच्या ब्राउझरमध्ये स्थानिकरीत्या जतन (कुठेही अपलोड होत नाही).',
    storageModeMemory: 'सत्र मेमरी मोड (ब्राउझर स्टोरेज उपलब्ध नाही).',
    simulateStatesLabel: 'स्रोत स्थिती पूर्वावलोकन',
  },
});

export function getTranslations(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
