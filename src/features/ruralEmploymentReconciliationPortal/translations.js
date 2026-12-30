/**
 * @file translations.js
 * @description Plain-language multilingual UI strings: English (reviewed),
 * Hindi (unreviewed summary draft), and Marathi (unreviewed summary draft)
 * for issue #5796.
 */

export const LANGUAGE_META = Object.freeze({
  en: { code: 'en', label: 'English', status: 'reviewed', notice: null },
  hi: {
    code: 'hi',
    label: 'हिन्दी (Draft)',
    status: 'draft',
    notice: 'Unreviewed Hindi summary draft. Official Gazette and government portal wording govern.',
  },
  mr: {
    code: 'mr',
    label: 'मराठी (Draft)',
    status: 'draft',
    notice: 'Unreviewed Marathi summary draft. Official Gazette and government portal wording govern.',
  },
});

export const PORTAL_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main portal content',
    title: 'State Rural Employment Work Demand, Muster Roll & Wage Delay Reconciliation Portal',
    subtitle:
      'Independent transparency guide to explore jurisdiction-isolated rural employment disclosures, compare official notice versions, and prepare a local-only work-demand, muster-roll, and wage-delay checklist.',
    languageLabel: 'Language',
    roleLabel: 'Preview role',
    networkModeLabel: 'Network state',
    clearLocal: 'Clear local data',
    printView: 'Print-friendly view',
    retryLabel: 'Retry loading',
    offlineBanner:
      'You appear to be offline or on a poor connection. Saved drafts, synthetic disclosures, and checklists stay available locally; external official portal links need internet access.',
    loadingTitle: 'Loading public transparency catalog…',
    loadingBody: 'Preparing jurisdiction-isolated records and source freshness checks.',
    errorTitle: 'Could not load transparency records',
    errorBody:
      'A temporary display error interrupted loading. Your local workflow draft was not erased. Try again below.',
    emptySearchTitle: 'No matching disclosures in this jurisdiction',
    emptySearchBody:
      'Try clearing your search text, switching filters to "All", or widening the Block / District filter.',
    tabs: {
      directory: 'Directory & Audit Trail',
      documents: 'Notices & Version Diff',
      workflow: 'Reconciliation Draft',
      summary: 'Visual Summary',
      admin: 'Admin Review Queue',
    },
    chips: {
      independent: 'Independent Guide · Not a Govt. Authority',
      noLive: 'No Live Government Status',
      localOnly: 'Local-Only Draft Storage',
    },
  },
  hi: {
    skipLink: 'मुख्य पोर्टल सामग्री पर जाएं',
    title: 'राज्य ग्रामीण रोजगार काम की मांग, मस्टर रोल और मजदूरी विलंब समन्वय पोर्टल',
    subtitle:
      'क्षेत्राधिकार-वार ग्रामीण रोजगार सूचनाएं देखने, आधिकारिक नोटिस संस्करणों की तुलना करने और स्थानीय-केवल तैयारी चेकलिस्ट बनाने हेतु स्वतंत्र पारदर्शिता पोर्टल।',
    languageLabel: 'भाषा',
    roleLabel: 'भूमिका पूर्वावलोकन',
    networkModeLabel: 'नेटवर्क स्थिति',
    clearLocal: 'स्थानीय डेटा साफ करें',
    printView: 'प्रिंट-अनुकूल दृश्य',
    retryLabel: 'पुनः प्रयास करें',
    offlineBanner:
      'आप ऑफ़लाइन या कमजोर नेटवर्क पर हैं। सहेजे गए ड्राफ्ट और चेकलिस्ट स्थानीय रूप से उपलब्ध हैं; आधिकारिक सरकारी लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'पारदर्शिता सूची लोड हो रही है…',
    loadingBody: 'क्षेत्राधिकार-वार रिकॉर्ड और स्रोत नवीनता जांच तैयार की जा रही है।',
    errorTitle: 'पारदर्शिता रिकॉर्ड लोड नहीं हो सके',
    errorBody:
      'एक अस्थायी त्रुटि हुई है। आपका स्थानीय ड्राफ्ट सुरक्षित है। नीचे पुनः प्रयास करें।',
    emptySearchTitle: 'इस क्षेत्राधिकार में कोई मेल खाता रिकॉर्ड नहीं मिला',
    emptySearchBody:
      'खोज शब्द साफ करें, फ़िल्टर "सभी" पर सेट करें, या ब्लॉक/ज़िला चयन विस्तृत करें।',
    tabs: {
      directory: 'निर्देशिका व ऑडिट इतिहास',
      documents: 'नोटिस व संस्करण तुलना',
      workflow: 'समन्वय ड्राफ्ट प्रक्रिया',
      summary: 'दृश्य सारांश',
      admin: 'एडमिन समीक्षा कतार',
    },
    chips: {
      independent: 'स्वतंत्र मार्गदर्शिका · सरकारी प्राधिकरण नहीं',
      noLive: 'लाइव सरकारी स्थिति नहीं',
      localOnly: 'केवल स्थानीय ड्राफ्ट संग्रहण',
    },
  },
  mr: {
    skipLink: 'मुख्य पोर्टल मजकुराकडे जा',
    title: 'राज्य ग्रामीण रोजगार कामाची मागणी, मस्टर रोल व मजुरी विलंब समन्वय पोर्टल',
    subtitle:
      'कार्यक्षेत्रानुसार ग्रामीण रोजगार नोंदी पाहण्यासाठी, अधिकृत नोटीस आवृत्त्यांची तुलना करण्यासाठी आणि स्थानिक तयारी चेकलिस्टसाठी स्वतंत्र पारदर्शकता पोर्टल.',
    languageLabel: 'भाषा',
    roleLabel: 'भूमिका पूर्वावलोकन',
    networkModeLabel: 'नेटवर्क स्थिती',
    clearLocal: 'स्थानिक डेटा पुसा',
    printView: 'प्रिंट-अनुकूल दृश्य',
    retryLabel: 'पुन्हा प्रयत्न करा',
    offlineBanner:
      'आपण ऑफलाइन किंवा कमकुवत नेटवर्कवर आहात. जतन केलेले मसुदे आणि चेकलिस्ट स्थानिकरीत्या उपलब्ध आहेत; अधिकृत पोर्टल लिंकसाठी इंटरनेट आवश्यक आहे.',
    loadingTitle: 'पारदर्शकता सूची लोड होत आहे…',
    loadingBody: 'कार्यक्षेत्रानुसार नोंदी आणि स्रोत अद्ययावतपणा तपासणी तयार होत आहे.',
    errorTitle: 'पारदर्शकता नोंदी लोड करता आल्या नाहीत',
    errorBody:
      'तात्पुरती अडचण आली आहे. तुमचा स्थानिक मसुदा सुरक्षित आहे. खाली पुन्हा प्रयत्न करा.',
    emptySearchTitle: 'या कार्यक्षेत्रात जुळणाऱ्या नोंदी आढळल्या नाहीत',
    emptySearchBody:
      'शोध मजकूर काढा, फिल्टर "सर्व" वर करा किंवा तालुका/जिल्हा निवड वाढवा.',
    tabs: {
      directory: 'निर्देशिका व ऑडिट नोंद',
      documents: 'नोटीस व आवृत्ती तुलना',
      workflow: 'समन्वय मसुदा प्रक्रिया',
      summary: 'दृश्य सारांश',
      admin: 'प्रशासक समीक्षा रांग',
    },
    chips: {
      independent: 'स्वतंत्र मार्गदर्शिका · शासकीय प्राधिकरण नाही',
      noLive: 'थेट शासकीय स्थिती नाही',
      localOnly: 'फक्त स्थानिक मसुदा साठवणूक',
    },
  },
});

export function getPortalCopy(language = 'en') {
  return PORTAL_COPY[language] || PORTAL_COPY.en;
}
