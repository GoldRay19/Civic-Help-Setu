/**
 * @file translations.js
 * @description Multilingual-ready UI strings (English, Hindi, Marathi) for the
 * Public Playground Safety Inspection and Equipment Repair Accountability Tracker (#6089).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
]);

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Civic Information · Accountability Workspace',
    title: 'Public Playground Safety Inspection & Repair Accountability Tracker',
    subtitle:
      'Organise privacy-safe playground defect logs, link inspection records and repair work orders, verify source freshness, and prepare closure evidence without mixing different authorities’ rules.',
    nonAuthorityBannerTitle: 'Independent civic-information tool (not a government portal)',
    nonAuthorityBannerBody:
      'Civic Help Setu does not inspect playgrounds, issue repair orders, submit official complaints, or guarantee outcomes. Resident-entered notes are never shown as live official case status.',
    companionLabel: 'Related existing pages (no duplication):',
    companionReportLink: 'Playground Safety Report Planner',
    companionBoardLink: 'Park Equipment Repair Board',
    languageLabel: 'Language',
    plainLanguageLabel: 'Plain language',
    lowBandwidthLabel: 'Low-bandwidth mode',
    roleLabel: 'Local view mode',
    roleResident: 'Resident',
    roleReviewer: 'Reviewer (local simulation)',
    offlineBanner: 'You appear to be offline. Cached records and drafts stay readable on this device.',
    retryLabel: 'Retry connection check',
    storageMemoryNotice: 'Browser storage is unavailable; drafts are kept in session memory only.',
    storageCorruptNotice:
      'A saved local record could not be read safely and was reset to verified baseline examples.',
    draftRecoveredNotice: 'Recovered your unsaved draft from this browser.',
    jurisdictionLabel: 'Select responsible authority boundary',
    jurisdictionWarning:
      'Rules are shown strictly for this authority only. Never apply one authority’s checklist or schedule to another park owner.',
    tabs: {
      overview: 'Overview & Guide',
      records: 'Inspections & Work Orders',
      report: 'Report / Draft',
      sources: 'Sources & Changes',
      review: 'Review Queue',
      summary: 'Summary & Print',
    },
    originBadges: {
      user_entered: 'User-entered note (not official status)',
      official_source_reference: 'Official source reference',
      synthetic_example: 'Synthetic example (demo only)',
      reviewer_note: 'Local reviewer note',
    },
    printButton: 'Print accountability summary',
    exportButton: 'Download redacted JSON',
    exportTextButton: 'Download text summary',
    clearButton: 'Clear local changes',
    noRecordsEmpty: 'No records match this authority and filter. Select another authority or add a local draft.',
    checklistProgress: 'Jurisdiction checklist progress',
    requiredTag: 'Required',
    optionalTag: 'Optional',
    duplicateWarningTitle: 'Possible duplicate record detected',
    duplicateOverrideLabel: 'I checked existing records and still need to log this separate defect',
    submitDraftButton: 'Add local defect log',
    saveDraftButton: 'Save draft locally',
    clearDraftButton: 'Clear draft',
    reviewerOnlyHint:
      'Switch Local view mode to "Reviewer (local simulation)" to test stage transitions, reviewer notes, and source review flags.',
    glossaryHeading: 'Official terms explained simply',
    loadingText: 'Loading playground accountability records…',
  },
  hi: {
    eyebrow: 'नागरिक जानकारी · जवाबदेही कार्यक्षेत्र',
    title: 'सार्वजनिक खेल मैदान सुरक्षा निरीक्षण एवं मरम्मत जवाबदेही ट्रैकर',
    subtitle:
      'गोपनीयता-सुरक्षित खेल मैदान खराबी नोट्स दर्ज करें, निरीक्षण रिकॉर्ड व मरम्मत कार्य-आदेश जोड़ें, आधिकारिक स्रोतों की ताजगी जांचें, और विभिन्न प्राधिकरणों के नियमों को बिना मिलाए समापन प्रमाण तैयार करें।',
    nonAuthorityBannerTitle: 'स्वतंत्र नागरिक-सूचना उपकरण (सरकारी पोर्टल नहीं)',
    nonAuthorityBannerBody:
      'Civic Help Setu निरीक्षण नहीं करता, मरम्मत आदेश जारी नहीं करता, और सरकारी शिकायत जमा नहीं करता। उपयोगकर्ता द्वारा दर्ज नोट्स कभी भी आधिकारिक स्थिति नहीं माने जाते।',
    companionLabel: 'संबंधित मौजूदा पेज:',
    companionReportLink: 'खेल मैदान सुरक्षा रिपोर्ट प्लानर',
    companionBoardLink: 'पार्क उपकरण मरम्मत बोर्ड',
    languageLabel: 'भाषा',
    plainLanguageLabel: 'सरल भाषा',
    lowBandwidthLabel: 'लो-बैंडविड्थ मोड',
    roleLabel: 'स्थानीय दृश्य मोड',
    roleResident: 'नागरिक',
    roleReviewer: 'समीक्षक (स्थानीय सिमुलेशन)',
    offlineBanner: 'आप ऑफ़लाइन प्रतीत होते हैं। सहेजे गए रिकॉर्ड और ड्राफ्ट इस डिवाइस पर पढ़े जा सकते हैं।',
    retryLabel: 'कनेक्शन फिर जांचें',
    storageMemoryNotice: 'ब्राउज़र स्टोरेज उपलब्ध नहीं है; ड्राफ्ट केवल इस सत्र की मेमोरी में रहेंगे।',
    storageCorruptNotice:
      'सहेजा गया स्थानीय रिकॉर्ड सुरक्षित रूप से पढ़ा नहीं जा सका और उदाहरण डेटा पर रीसेट किया गया।',
    draftRecoveredNotice: 'इस ब्राउज़र से आपका अधूरा ड्राफ्ट वापस लाया गया है।',
    jurisdictionLabel: 'जिम्मेदार प्राधिकरण सीमा चुनें',
    jurisdictionWarning:
      'नियम केवल इस चुने हुए प्राधिकरण के लिए हैं। एक प्राधिकरण के नियम दूसरे पार्क मालिक पर लागू न करें।',
    tabs: {
      overview: 'सारांश और मार्गदर्शिका',
      records: 'निरीक्षण और कार्य-आदेश',
      report: 'रिपोर्ट / ड्राफ्ट',
      sources: 'स्रोत और बदलाव',
      review: 'समीक्षा कतार',
      summary: 'प्रिंट और सारांश',
    },
    originBadges: {
      user_entered: 'उपयोगकर्ता नोट (आधिकारिक स्थिति नहीं)',
      official_source_reference: 'आधिकारिक स्रोत संदर्भ',
      synthetic_example: 'कृत्रिम उदाहरण (केवल डेमो)',
      reviewer_note: 'स्थानीय समीक्षक नोट',
    },
    printButton: 'जवाबदेही सारांश प्रिंट करें',
    exportButton: 'संपादित JSON डाउनलोड करें',
    exportTextButton: 'टेक्स्ट सारांश डाउनलोड करें',
    clearButton: 'स्थानीय बदलाव हटाएं',
    noRecordsEmpty: 'इस प्राधिकरण और फ़िल्टर के लिए कोई रिकॉर्ड नहीं मिला।',
    checklistProgress: 'चेकलिस्ट प्रगति',
    requiredTag: 'आवश्यक',
    optionalTag: 'वैकल्पिक',
    duplicateWarningTitle: 'संभावित डुप्लिकेट रिकॉर्ड मिला',
    duplicateOverrideLabel: 'मैंने मौजूदा रिकॉर्ड जांच लिए हैं और यह अलग खराबी है',
    submitDraftButton: 'स्थानीय खराबी लॉग जोड़ें',
    saveDraftButton: 'ड्राफ्ट स्थानीय रूप से सहेजें',
    clearDraftButton: 'ड्राफ्ट साफ करें',
    reviewerOnlyHint:
      'चरण बदलाव, समीक्षक नोट्स और स्रोत ध्वज जांचने के लिए "समीक्षक (स्थानीय सिमुलेशन)" चुनें।',
    glossaryHeading: 'सरकारी शब्दों का सरल अर्थ',
    loadingText: 'खेल मैदान रिकॉर्ड लोड हो रहे हैं…',
  },
  mr: {
    eyebrow: 'नागरी माहिती · उत्तरदायित्व कार्यक्षेत्र',
    title: 'सार्वजनिक खेळाचे मैदान सुरक्षा तपासणी आणि दुरुस्ती उत्तरदायित्व ट्रॅकर',
    subtitle:
      'गोपनीयता-सुरक्षित खेळाच्या मैदानातील बिघाडांच्या नोंदी ठेवा, तपासणी नोंदी व दुरुस्ती कार्य-आदेश जोडा, स्रोतांची अद्ययावतता तपासा आणि वेगवेगळ्या प्राधिकरणांचे नियम एकत्र न करता बंद करण्याचे पुरावे तयार करा.',
    nonAuthorityBannerTitle: 'स्वतंत्र नागरी-माहिती साधन (सरकारी पोर्टल नाही)',
    nonAuthorityBannerBody:
      'Civic Help Setu तपासणी करत नाही, दुरुस्ती आदेश देत नाही किंवा तक्रार सादर करत नाही. वापरकर्त्याने लिहिलेल्या नोंदी अधिकृत स्थिती म्हणून दाखवल्या जात नाहीत.',
    companionLabel: 'संबंधित विद्यमान पाने:',
    companionReportLink: 'खेळाचे मैदान सुरक्षा अहवाल नियोजक',
    companionBoardLink: 'उद्यान उपकरणे दुरुस्ती फलक',
    languageLabel: 'भाषा',
    plainLanguageLabel: 'सोपी भाषा',
    lowBandwidthLabel: 'कमी-बँडविड्थ मोड',
    roleLabel: 'स्थानिक दृश्य मोड',
    roleResident: 'नागरिक',
    roleReviewer: 'समीक्षक (स्थानिक सिम्युलेशन)',
    offlineBanner: 'तुम्ही ऑफलाइन दिसत आहात. जतन केलेल्या नोंदी आणि मसुदे या डिव्हाइसवर वाचता येतील.',
    retryLabel: 'कनेक्शन पुन्हा तपासा',
    storageMemoryNotice: 'ब्राउझर स्टोरेज उपलब्ध नाही; मसुदे फक्त या सत्रात जतन राहतील.',
    storageCorruptNotice:
      'जतन केलेली स्थानिक नोंद वाचता आली नाही आणि ती नमुना डेटामध्ये रीसेट केली गेली.',
    draftRecoveredNotice: 'या ब्राउझरमधून तुमचा अपूर्ण मसुदा परत मिळवला गेला.',
    jurisdictionLabel: 'जबाबदार प्राधिकरण सीमा निवडा',
    jurisdictionWarning:
      'नियम फक्त निवडलेल्या प्राधिकरणासाठी आहेत. एका प्राधिकरणाचे नियम दुसऱ्या उद्यानास लागू करू नका.',
    tabs: {
      overview: 'आढावा आणि मार्गदर्शिका',
      records: 'तपासणी व कार्य-आदेश',
      report: 'नोंद / मसुदा',
      sources: 'स्रोत व बदल',
      review: 'पुनरावलोकन रांग',
      summary: 'सारांश आणि प्रिंट',
    },
    originBadges: {
      user_entered: 'वापरकर्ता नोंद (अधिकृत स्थिती नाही)',
      official_source_reference: 'अधिकृत स्रोत संदर्भ',
      synthetic_example: 'नमुना उदाहरण (केवळ डेमो)',
      reviewer_note: 'स्थानिक समीक्षक नोंद',
    },
    printButton: 'सारांश प्रिंट करा',
    exportButton: 'संपादित JSON डाउनलोड करा',
    exportTextButton: 'मजकूर सारांश डाउनलोड करा',
    clearButton: 'स्थानिक बदल साफ करा',
    noRecordsEmpty: 'या प्राधिकरणासाठी आणि फिल्टरसाठी कोणतीही नोंद सापडली नाही.',
    checklistProgress: 'चेकलिस्ट प्रगती',
    requiredTag: 'आवश्यक',
    optionalTag: 'ऐच्छिक',
    duplicateWarningTitle: 'संभाव्य डुप्लिकेट नोंद आढळली',
    duplicateOverrideLabel: 'मी विद्यमान नोंदी तपासल्या आहेत आणि ही वेगळी अडचण आहे',
    submitDraftButton: 'स्थानिक बिघाड नोंद जोडा',
    saveDraftButton: 'मसुदा स्थानिक जतन करा',
    clearDraftButton: 'मसुदा साफ करा',
    reviewerOnlyHint:
      'टप्पे बदलण्यासाठी आणि समीक्षक नोंदी जोडण्यासाठी "समीक्षक (स्थानिक सिम्युलेशन)" निवडा.',
    glossaryHeading: 'अधिकृत शब्दांचा सोपा अर्थ',
    loadingText: 'खेळाचे मैदान नोंदी लोड होत आहेत…',
  },
});

export function getTranslation(lang) {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
