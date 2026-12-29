/**
 * @file translations.js
 * @description English and Hindi UI copy for Construction Worker Welfare Board
 * Registration and Benefit Claim Tracker (#6944).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    skipLink: 'Skip to tracker workspace',
    eyebrow: 'BOCW Civic Navigation Aid',
    badge: 'Information Only — Not a Government Portal',
    title: 'Construction Worker Welfare Board Registration & Benefit Claim Tracker',
    subtitle:
      'Identify the right central, state, district, or local-body authority, prepare documents without uploading sensitive files, track claim stages locally, check source freshness, and find safe escalation paths.',
    disclaimerHeading: 'Scope & Non-Determination Notice',
    disclaimerBody:
      'Civic Help Setu is an independent information and navigation aid. It does not register workers, submit or approve claims, access Welfare Board databases, provide legal determinations, dispatch emergency responders, or guarantee any benefit outcome.',
    onlineStatus: 'Online — official links reachable in browser',
    offlineStatus: 'Offline — working from bundled reference catalog; official links require connectivity',
    privacyBanner:
      'Privacy First: Do NOT enter Aadhaar, PAN, bank account numbers, IFSC, UPI IDs, OTPs, phone numbers, emails, or real names. Zero files are uploaded and nothing leaves this browser.',
    languageLabel: 'Language',
    stateToolbarLabel: 'Preview UI state',
    stateReady: 'Ready',
    stateLoading: 'Loading',
    stateEmpty: 'Empty',
    stateError: 'Error',
    consentLabel:
      'I consent to save this redacted draft locally in my browser only (nothing is uploaded or sent to any server).',
    saveDraftBtn: 'Save local draft',
    clearDraftBtn: 'Clear local draft',
    exportTxtBtn: 'Export .txt summary',
    exportJsonBtn: 'Export .json summary',
    tabs: [
      { id: 'triage', label: '1. Scope & Triage' },
      { id: 'authority', label: '2. Authority Map' },
      { id: 'documents', label: '3. Document Prep' },
      { id: 'tracker', label: '4. Process & Status' },
      { id: 'escalation', label: '5. Safe Escalation' },
      { id: 'sources', label: '6. Sources & Rules' },
      { id: 'correction', label: '7. Report Correction' },
    ],
    emergencyAlertTitle: 'Immediate Worksite Safety or Medical Emergency',
    emergencyAlertBody:
      'This tracker is NOT an emergency dispatch system. For active injuries, collapses, electrocution, or life-threatening incidents, call 112 (National Emergency) or 108 (Ambulance) immediately and seek emergency hospital care.',
    bribeAlertTitle: 'Unlawful Fee or Bribe Demand Reported',
    bribeAlertBody:
      'Do not pay unofficial cash or share OTPs. Keep only non-sensitive dates/receipts, ask for a written fee receipt, and use State Vigilance / Lokayukta or Cybercrime Helpline 1930 (cybercrime.gov.in) for payment fraud.',
    freshnessLabels: {
      verified: '[VERIFIED]',
      conflicting: '[CONFLICT]',
      incomplete: '[INCOMPLETE]',
      unavailable: '[UNAVAILABLE]',
      outdated: '[OUTDATED]',
    },
    loadingTitle: 'Loading BOCW reference catalog',
    loadingMessage: 'Preparing jurisdiction rules, checklists, and verified source metadata locally.',
    emptyTitle: 'No matching source records found',
    emptyMessage: 'Try clearing the search query or choosing a different tier or freshness filter.',
    emptyAction: 'Reset source filters',
    errorTitle: 'Could not render local tracker view',
    errorMessage: 'A temporary display issue interrupted the bundled guide. Retry to reload safely offline.',
    retryLabel: 'Retry guide',
  },
  hi: {
    skipLink: 'ट्रैकर कार्यक्षेत्र पर जाएं',
    eyebrow: 'बीओसीडब्ल्यू नागरिक मार्गदर्शन उपकरण',
    badge: 'केवल जानकारी — सरकारी पोर्टल नहीं',
    title: 'निर्माण श्रमिक कल्याण बोर्ड पंजीकरण और लाभ दावा ट्रैकर',
    subtitle:
      'सही केंद्र, राज्य, जिला या स्थानीय निकाय प्राधिकरण पहचानें, संवेदनशील फ़ाइल अपलोड किए बिना दस्तावेज़ तैयार करें, दावा चरणों को स्थानीय रूप से ट्रैक करें, स्रोत की ताज़गी देखें और सुरक्षित शिकायत मार्ग जानें।',
    disclaimerHeading: 'दायरा और गैर-निर्धारण सूचना',
    disclaimerBody:
      'सिविक हेल्प सेतु केवल एक स्वतंत्र जानकारी और मार्गदर्शन सहायता है। यह पंजीकरण नहीं करता, दावा जमा या स्वीकृत नहीं करता, बोर्ड डेटाबेस से नहीं जुड़ता, कानूनी निर्णय नहीं देता, आपातकालीन सेवा नहीं भेजता और किसी लाभ की गारंटी नहीं देता।',
    onlineStatus: 'ऑनलाइन — आधिकारिक लिंक ब्राउज़र में खुल सकते हैं',
    offlineStatus: 'ऑफ़लाइन — बंडल किए गए संदर्भ डेटा से काम हो रहा है; आधिकारिक लिंक के लिए इंटरनेट आवश्यक है',
    privacyBanner:
      'गोपनीयता प्राथमिकता: आधार, पैन, बैंक खाता संख्या, IFSC, UPI, OTP, फ़ोन, ईमेल या असली नाम दर्ज न करें। कोई फ़ाइल अपलोड नहीं होती और कोई डेटा इस ब्राउज़र से बाहर नहीं जाता।',
    languageLabel: 'भाषा',
    stateToolbarLabel: 'यूआई स्थिति पूर्वावलोकन',
    stateReady: 'तैयार',
    stateLoading: 'लोडिंग',
    stateEmpty: 'खाली',
    stateError: 'त्रुटि',
    consentLabel:
      'मैं इस संपादित (redacted) ड्राफ़्ट को केवल अपने ब्राउज़र में स्थानीय रूप से सहेजने की सहमति देता/देती हूँ।',
    saveDraftBtn: 'स्थानीय ड्राफ़्ट सहेजें',
    clearDraftBtn: 'स्थानीय ड्राफ़्ट हटाएं',
    exportTxtBtn: '.txt सारांश निर्यात करें',
    exportJsonBtn: '.json सारांश निर्यात करें',
    tabs: [
      { id: 'triage', label: '1. दायरा और जाँच' },
      { id: 'authority', label: '2. प्राधिकरण मानचित्र' },
      { id: 'documents', label: '3. दस्तावेज़ तैयारी' },
      { id: 'tracker', label: '4. प्रक्रिया और स्थिति' },
      { id: 'escalation', label: '5. सुरक्षित शिकायत' },
      { id: 'sources', label: '6. स्रोत और नियम' },
      { id: 'correction', label: '7. सुधार रिपोर्ट' },
    ],
    emergencyAlertTitle: 'तत्काल कार्यस्थल दुर्घटना या चिकित्सा आपातकाल',
    emergencyAlertBody:
      'यह ट्रैकर आपातकालीन डिस्पैच प्रणाली नहीं है। गंभीर चोट या जीवन-संकट की स्थिति में तुरंत 112 (राष्ट्रीय आपातकाल) या 108 (एम्बुलेंस) पर कॉल करें।',
    bribeAlertTitle: 'अवैध शुल्क या रिश्वत की मांग की सूचना',
    bribeAlertBody:
      'अनौपचारिक नकद भुगतान न करें और OTP साझा न करें। लिखित रसीद मांगें और धोखाधड़ी के लिए राज्य सतर्कता/लोकायुक्त या साइबर क्राइम हेल्पलाइन 1930 (cybercrime.gov.in) का उपयोग करें।',
    freshnessLabels: {
      verified: '[सत्यापित]',
      conflicting: '[विरोधाभास]',
      incomplete: '[अपूर्ण]',
      unavailable: '[अनुपलब्ध]',
      outdated: '[पुराना]',
    },
    loadingTitle: 'बीओसीडब्ल्यू संदर्भ सूची लोड हो रही है',
    loadingMessage: 'अधिकार क्षेत्र के नियम, चेकलिस्ट और सत्यापित स्रोत स्थानीय रूप से तैयार किए जा रहे हैं।',
    emptyTitle: 'कोई मेल खाने वाला स्रोत नहीं मिला',
    emptyMessage: 'खोज शब्द साफ़ करें या दूसरा स्तर अथवा ताज़गी फ़िल्टर चुनें।',
    emptyAction: 'स्रोत फ़िल्टर रीसेट करें',
    errorTitle: 'स्थानीय ट्रैकर दृश्य लोड नहीं हो सका',
    errorMessage: 'एक अस्थायी समस्या आई है। सुरक्षित रूप से पुनः प्रयास करें।',
    retryLabel: 'पुनः प्रयास करें',
  },
});

export function getCopy(lang) {
  return lang === 'hi' ? TRANSLATIONS.hi : TRANSLATIONS.en;
}
