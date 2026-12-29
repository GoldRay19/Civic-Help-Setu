/**
 * @file translations.js
 * @description English (reviewed), Hindi (unreviewed summary draft), and
 * Marathi (unreviewed summary draft) UI labels for #7299.
 */

export const LANGUAGE_METADATA = Object.freeze({
  en: { code: 'en', label: 'English', reviewStatus: 'reviewed', notice: null },
  hi: {
    code: 'hi',
    label: 'हिन्दी (Draft)',
    reviewStatus: 'draft',
    notice: 'Unreviewed Hindi summary draft. Official Gazette and ministry circulars govern.',
  },
  mr: {
    code: 'mr',
    label: 'मराठी (Draft)',
    reviewStatus: 'draft',
    notice: 'Unreviewed Marathi summary draft. Official Gazette and ministry circulars govern.',
  },
});

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main content',
    title: 'Public Employment Guarantee Job Card & Wage Delay Guide',
    subtitle:
      'Independent civic guide for job-card correction, work demand, muster-roll verification, wage delay compensation, social audit channels, and source maintenance.',
    offlineBanner:
      'Offline mode: Core rules and checklists remain available locally. Official portal links require internet access.',
    clearLocal: 'Clear local data',
    printSummary: 'Print summary',
    localCleared: 'All local notes, checklists, and staged review flags were cleared.',
    languageLabel: 'Language',
    demoLabel: 'Load fictional example',
    viewModeLabel: 'Preview state',
    tabs: {
      pathway: 'Pathway & Timelines',
      checklist: 'Records & Evidence',
      sources: 'Sources & Audits',
      escalation: 'Escalation & Glossary',
      maintenance: 'Data Maintenance (Admin)',
    },
    formHeading: '1. Your jurisdiction & issue',
    stateLabel: 'State / UT',
    localBodyLabel: 'Nearest local body / office',
    trackLabel: 'Workflow track',
    householdLabel: 'Household category',
    reasonLabel: 'Specific issue',
    citizenDisclaimerBadge: 'Independent Guide · Not a Govt. Portal',
    noLiveStatusBadge: 'No Live Status Integration',
    localOnlyBadge: 'Local-Only Storage',
  },
  hi: {
    skipLink: 'मुख्य सामग्री पर जाएं',
    title: 'सार्वजनिक रोजगार गारंटी जॉब कार्ड और मजदूरी विलंब मार्गदर्शिका',
    subtitle:
      'जॉब कार्ड सुधार, काम की मांग, मस्टर रोल जांच, मजदूरी विलंब मुआवजा, सामाजिक अंकेक्षण और स्रोत रखरखाव हेतु स्वतंत्र नागरिक मार्गदर्शिका।',
    offlineBanner:
      'ऑफ़लाइन मोड: मुख्य नियम और चेकलिस्ट स्थानीय रूप से उपलब्ध हैं। आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    clearLocal: 'स्थानीय डेटा साफ करें',
    printSummary: 'सारांश प्रिंट करें',
    localCleared: 'सभी स्थानीय नोट्स और चेकलिस्ट साफ कर दिए गए हैं।',
    languageLabel: 'भाषा',
    demoLabel: 'काल्पनिक उदाहरण लोड करें',
    viewModeLabel: 'पूर्वावलोकन स्थिति',
    tabs: {
      pathway: 'प्रक्रिया व समय-सीमा',
      checklist: 'दस्तावेज़ व साक्ष्य',
      sources: 'स्रोत व ऑडिट',
      escalation: 'शिकायत व शब्दावली',
      maintenance: 'डेटा रखरखाव (एडमिन)',
    },
    formHeading: '1. आपका क्षेत्राधिकार और समस्या',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    localBodyLabel: 'निकटतम स्थानीय कार्यालय',
    trackLabel: 'कार्यप्रवाह विषय',
    householdLabel: 'परिवार की श्रेणी',
    reasonLabel: 'मुख्य समस्या',
    citizenDisclaimerBadge: 'स्वतंत्र मार्गदर्शिका · सरकारी पोर्टल नहीं',
    noLiveStatusBadge: 'लाइव स्थिति उपलब्ध नहीं',
    localOnlyBadge: 'केवल स्थानीय संग्रहण',
  },
  mr: {
    skipLink: 'मुख्य मजकुराकडे जा',
    title: 'सार्वजनिक रोजगार हमी जॉब कार्ड व मजुरी विलंब मार्गदर्शिका',
    subtitle:
      'जॉब कार्ड दुरुस्ती, कामाची मागणी, मस्टर रोल पडताळणी, मजुरी विलंब भरपाई, सामाजिक लेखापरीक्षण आणि स्रोत देखभालीसाठी स्वतंत्र नागरी मार्गदर्शिका.',
    offlineBanner:
      'ऑफलाइन मोड: मुख्य नियम आणि चेकलिस्ट स्थानिकरीत्या उपलब्ध आहेत. अधिकृत पोर्टल लिंकसाठी इंटरनेट आवश्यक आहे.',
    clearLocal: 'स्थानिक डेटा पुसा',
    printSummary: 'सारांश प्रिंट करा',
    localCleared: 'सर्व स्थानिक नोंदी आणि चेकलिस्ट साफ केल्या गेल्या आहेत.',
    languageLabel: 'भाषा',
    demoLabel: 'काल्पनिक उदाहरण लोड करा',
    viewModeLabel: 'पूर्वावलोकन स्थिती',
    tabs: {
      pathway: 'मार्ग आणि मुदती',
      checklist: 'कागदपत्रे व पुरावे',
      sources: 'स्रोत व ऑडिट',
      escalation: 'तक्रार निवारण व शब्दकोश',
      maintenance: 'डेटा देखभाल (प्रशासक)',
    },
    formHeading: '1. तुमचे कार्यक्षेत्र व समस्या',
    stateLabel: 'राज्य / केंद्रशासित प्रदेश',
    localBodyLabel: 'जवळचे स्थानिक कार्यालय',
    trackLabel: 'कार्यप्रवाह प्रकार',
    householdLabel: 'कुटुंबाचा प्रवर्ग',
    reasonLabel: 'मुख्य समस्या',
    citizenDisclaimerBadge: 'स्वतंत्र मार्गदर्शिका · शासकीय पोर्टल नाही',
    noLiveStatusBadge: 'थेट स्थिती उपलब्ध नाही',
    localOnlyBadge: 'फक्त स्थानिक साठवणूक',
  },
});

export function getCopy(language = 'en') {
  return UI_COPY[language] || UI_COPY.en;
}
