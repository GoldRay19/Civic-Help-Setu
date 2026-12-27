/**
 * @file translations.js
 * @description Plain-language multilingual UI strings and explicit review status metadata
 * for English (en), Hindi (hi), and Marathi (mr) (#6211).
 */

export const SUPPORTED_LANGUAGES = [
  {
    code: 'en',
    label: 'English',
    reviewStatus: 'reviewed',
    lastReviewedDate: '2026-12-27',
    reviewerNote: 'Reviewed plain-language baseline (editorial).',
  },
  {
    code: 'hi',
    label: 'हिन्दी (Hindi)',
    reviewStatus: 'pending_review',
    lastReviewedDate: '2026-12-27',
    reviewerNote: 'Community translation draft — pending native legal-literacy review.',
  },
  {
    code: 'mr',
    label: 'मराठी (Marathi)',
    reviewStatus: 'needs_translation_review',
    lastReviewedDate: '2026-12-27',
    reviewerNote: 'Community translation draft — requires formal bilingual editorial verification.',
  },
];

export const UI_STRINGS = {
  en: {
    backToLearn: '← Back to Learn tools',
    kicker: 'Public Document Navigator · Illustrative Demo',
    title: 'Mine Rehabilitation & Resettlement Entitlement Document Navigator',
    lead: 'Explore public rehabilitation plans, trace summaries to exact source clauses and pages, compare approved plan versions, check grievance channels, and prepare printable evidence checklists — without collecting personal identity documents.',
    disclaimerTitle: 'Not legal advice or an individual entitlement determination',
    disclaimerBody:
      'Project-specific records in this navigator are illustrative demo examples linked to real public statutory portals (.gov.in / .nic.in). Always verify active orders, dates, and individual eligibility directly with the competent government authority.',
    privacyTitle: 'Privacy safeguard: No identity documents or case files',
    privacyBody:
      'Do not enter Aadhaar, PAN, Voter ID, passport, bank account numbers, phone numbers, email addresses, or personal case files. Sensitive patterns are automatically masked before local saving or printing.',
    languageLabel: 'Language',
    projectLabel: 'Mine project',
    phaseLabel: 'Project phase',
    allPhases: 'All phases',
    pathwayHeading: 'Choose an impact pathway',
    pathwayAll: 'All pathways',
    pathways: {
      land_acquisition: 'Land Acquisition',
      displacement: 'Displacement & Resettlement',
      livelihood: 'Livelihood Restoration',
    },
    tabs: {
      documents: 'Documents & Clauses',
      entitlements: 'Entitlements',
      revisions: 'Revisions & Compare',
      grievances: 'Grievance Channels',
      meetings: 'Community Meetings',
      checklist: 'Checklist & Print',
    },
    sourceLayerLabel: 'Official Source Record (Metadata)',
    editorialLayerLabel: 'Editorial Plain-Language Summary',
    verifiedFactsLabel: 'Verified Facts (Source-linked)',
    residentFeedbackLabel: 'Resident Feedback (Unverified community input)',
    printButton: 'Print Evidence & Question Checklist',
    flagUnavailableButton: 'Flag for editorial follow-up',
    flaggedLabel: 'Flagged for editorial follow-up',
    retryButton: 'Retry loading documents',
    resetFiltersButton: 'Reset filters',
    searchPlaceholder: 'Search title, order number, clause, authority…',
  },
  hi: {
    backToLearn: '← शिक्षण उपकरणों पर वापस जाएँ',
    kicker: 'सार्वजनिक दस्तावेज़ नेविगेटर · उदाहरण डेमो',
    title: 'खदान पुनर्वास एवं पुनर्व्यवस्थापन अधिकार दस्तावेज़ नेविगेटर',
    lead: 'सार्वजनिक पुनर्वास योजनाओं को खोजें, प्रत्येक सारांश को सटीक धारा और पृष्ठ संख्या से मिलाएँ, संस्करणों की तुलना करें, और प्रिंट करने योग्य जाँच सूची तैयार करें।',
    disclaimerTitle: 'कानूनी सलाह या व्यक्तिगत पात्रता निर्णय नहीं',
    disclaimerBody:
      'इस टूल के परियोजना-विशिष्ट रिकॉर्ड शैक्षिक उदाहरण हैं जो वास्तविक आधिकारिक पोर्टल (.gov.in / .nic.in) से जुड़े हैं। किसी भी कार्रवाई से पहले सक्षम प्राधिकरण से आदेश की पुष्टि करें।',
    privacyTitle: 'गोपनीयता सुरक्षा: पहचान दस्तावेज़ या केस फ़ाइल दर्ज न करें',
    privacyBody:
      'आधार, पैन, वोटर आईडी, पासपोर्ट, बैंक खाता, फोन नंबर या ईमेल दर्ज न करें। संवेदनशील विवरण स्वचालित रूप से मास्क किए जाते हैं।',
    languageLabel: 'भाषा',
    projectLabel: 'खदान परियोजना',
    phaseLabel: 'परियोजना चरण',
    allPhases: 'सभी चरण',
    pathwayHeading: 'प्रभाव मार्ग चुनें',
    pathwayAll: 'सभी मार्ग',
    pathways: {
      land_acquisition: 'भूमि अधिग्रहण',
      displacement: 'विस्थापन एवं पुनर्वास',
      livelihood: 'आजीविका पुनर्स्थापन',
    },
    tabs: {
      documents: 'दस्तावेज़ और धाराएँ',
      entitlements: 'अधिकार श्रेणियाँ',
      revisions: 'संशोधन और तुलना',
      grievances: 'शिकायत चैनल',
      meetings: 'समुदाय बैठकें',
      checklist: 'जाँच सूची और प्रिंट',
    },
    sourceLayerLabel: 'आधिकारिक स्रोत रिकॉर्ड (मेटाडेटा)',
    editorialLayerLabel: 'संपादकीय सरल सारांश',
    verifiedFactsLabel: 'सत्यापित तथ्य (स्रोत-आधारित)',
    residentFeedbackLabel: 'निवासी प्रतिक्रिया (असत्यापित सामुदायिक इनपुट)',
    printButton: 'साक्ष्य और प्रश्न जाँच सूची प्रिंट करें',
    flagUnavailableButton: 'संपादकीय जाँच के लिए चिह्नित करें',
    flaggedLabel: 'संपादकीय जाँच के लिए चिह्नित',
    retryButton: 'दस्तावेज़ पुनः लोड करें',
    resetFiltersButton: 'फ़िल्टर रीसेट करें',
    searchPlaceholder: 'शीर्षक, आदेश संख्या, धारा, प्राधिकरण खोजें…',
  },
  mr: {
    backToLearn: '← शिक्षण साधनांकडे परत जा',
    kicker: 'सार्वजनिक दस्तऐवज नेव्हिगेटर · उदाहरणात्मक डेमो',
    title: 'खाण पुनर्वसन व पुनःस्थापना हक्क दस्तऐवज नेव्हिगेटर',
    lead: 'सार्वजनिक पुनर्वसन योजना शोधा, प्रत्येक सारांश अचूक कलम व पृष्ठ क्रमांकाशी जोडा, आवृत्त्यांची तुलना करा आणि प्रिंट करता येणारी तपासणी यादी तयार करा.',
    disclaimerTitle: 'कायदेशीर सल्ला किंवा वैयक्तिक पात्रता निर्णय नाही',
    disclaimerBody:
      'या साधनातील प्रकल्प-विशिष्ट नोंदी शैक्षणिक उदाहरणे आहेत ज्या खऱ्या शासकीय संकेतस्थळांशी (.gov.in / .nic.in) जोडल्या आहेत. कृतीपूर्वी सक्षम प्राधिकरणाकडे आदेशाची खात्री करा.',
    privacyTitle: 'गोपनीयता सुरक्षा: ओळखपत्रे किंवा वैयक्तिक प्रकरण फायली टाळणे',
    privacyBody:
      'आधार, पॅन, मतदार ओळखपत्र, पासपोर्ट, बँक खाते क्रमांक, फोन नंबर किंवा ईमेल प्रविष्ट करू नका. संवेदनशील माहिती आपोआप लपवली जाते.',
    languageLabel: 'भाषा',
    projectLabel: 'खाण प्रकल्प',
    phaseLabel: 'प्रकल्प टप्पा',
    allPhases: 'सर्व टप्पे',
    pathwayHeading: 'परिणाम मार्ग निवडा',
    pathwayAll: 'सर्व मार्ग',
    pathways: {
      land_acquisition: 'भूसंपादन',
      displacement: 'विस्थापन व पुनर्वसन',
      livelihood: 'उपजीविका पुनर्स्थापना',
    },
    tabs: {
      documents: 'दस्तऐवज व कलमे',
      entitlements: 'हक्क श्रेणी',
      revisions: 'दुरुस्त्या व तुलना',
      grievances: 'तक्रार मार्ग',
      meetings: 'लोकबैठका',
      checklist: 'यादी व प्रिंट',
    },
    sourceLayerLabel: 'अधिकृत स्रोत नोंद (मेटाडेटा)',
    editorialLayerLabel: 'संपादकीय सोपा सारांश',
    verifiedFactsLabel: 'पडताळलेली तथ्ये (स्रोत-आधारित)',
    residentFeedbackLabel: 'रहिवाशांचा अभिप्राय (अपडताळलेला)',
    printButton: 'पुरावे व प्रश्न यादी प्रिंट करा',
    flagUnavailableButton: 'संपादकीय पाठपुराव्यासाठी चिन्हांकित करा',
    flaggedLabel: 'संपादकीय पाठपुराव्यासाठी चिन्हांकित',
    retryButton: 'दस्तऐवज पुन्हा लोड करा',
    resetFiltersButton: 'फिल्टर पूर्ववत करा',
    searchPlaceholder: 'शीर्षक, आदेश क्रमांक, कलम, प्राधिकरण शोधा…',
  },
};

export function getLanguageMeta(code) {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) || SUPPORTED_LANGUAGES[0];
}

export function getStrings(code) {
  return UI_STRINGS[code] || UI_STRINGS.en;
}
