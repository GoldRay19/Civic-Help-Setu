/**
 * @file translations.js
 * @description Plain-language English and Hindi UI labels for the Public Office
 * Appointment, Token and Queue Accessibility Navigator (#7336).
 */

export const STRINGS = Object.freeze({
  en: {
    skipLink: 'Skip to main navigator content',
    title: 'Public Office Appointment, Token & Queue Accessibility Navigator',
    subtitle:
      'Plain-language guide to official appointment and token routes, walk-in/offline alternatives, priority assistance, document readiness, and safe complaint escalation across public offices.',
    disclaimer:
      'Civic Help Setu is an independent informational platform — not a government website, token booking service, or legal advisor. Nothing here reserves a slot, confirms live queue wait times, or guarantees service delivery.',
    liveBannerTitle: 'Live queue status is UNCONFIRMED (no live integration)',
    liveBannerBody:
      'This tool does NOT display real-time queue lengths, token numbers, or counter wait times. Verify current hours, lunch breaks, and token caps directly with the official portal or office notice board.',
    languageLabel: 'Language',
    jurisdictionLabel: 'State / UT / Jurisdiction',
    officeLabel: 'Public Office / Service Type',
    needLabel: 'Access / Assistance Need (no diagnosis required)',
    digitalAccessLabel: 'I can access online booking / official portals',
    tabOverview: 'Overview & Provenance',
    tabRoutes: 'Routes & Fallbacks',
    tabQueue: 'Live Queue Gatekeeper',
    tabChecklist: 'Document Checklist',
    tabFollowUp: 'Follow-Up & Corrections',
    tabSources: 'Official Sources',
    saveConsentLabel:
      'Allow saving my non-sensitive checklist selections locally in this browser (no server upload; personal IDs automatically redacted).',
    saveBtn: 'Save local draft',
    restoreBtn: 'Restore saved draft',
    clearBtn: 'Clear local data',
    resetBtn: 'Reset selections',
    printBtn: 'Print checklist',
    loadingText: 'Loading public office navigator…',
    emptyText: 'No matching source records for the current filter.',
    errorText: 'Unable to display navigator view safely. Please reset selections or reload.',
    retryBtn: 'Reset and retry',
    copySummaryBtn: 'Copy plain-text summary',
  },
  hi: {
    skipLink: 'मुख्य नेविगेटर सामग्री पर जाएं',
    title: 'सरकारी कार्यालय अपॉइंटमेंट, टोकन और कतार सुगमता नेविगेटर',
    subtitle:
      'सरकारी कार्यालयों में आधिकारिक अपॉइंटमेंट/टोकन प्रक्रिया, वॉक-इन/ऑफ़लाइन विकल्प, प्राथमिकता सहायता, दस्तावेज़ तैयारी और सुरक्षित शिकायत मार्गों की सरल मार्गदर्शिका।',
    disclaimer:
      'Civic Help Setu एक स्वतंत्र सूचना मंच है — यह सरकारी वेबसाइट, टोकन बुकिंग सेवा या कानूनी सलाह नहीं है। यह टूल स्लॉट बुक नहीं करता, लाइव कतार समय की पुष्टि नहीं करता और सेवा की गारंटी नहीं देता।',
    liveBannerTitle: 'लाइव कतार स्थिति असत्यापित है (कोई लाइव एकीकरण नहीं)',
    liveBannerBody:
      'यह टूल वास्तविक समय की कतार संख्या, टोकन नंबर या प्रतीक्षा समय नहीं दिखाता। वर्तमान समय, लंच ब्रेक और टोकन सीमा की पुष्टि सीधे आधिकारिक पोर्टल या कार्यालय सूचना पट्ट से करें।',
    languageLabel: 'भाषा',
    jurisdictionLabel: 'राज्य / केंद्र शासित प्रदेश / अधिकार क्षेत्र',
    officeLabel: 'सरकारी कार्यालय / सेवा प्रकार',
    needLabel: 'पहुंच / सहायता आवश्यकता (कोई चिकित्सकीय विवरण आवश्यक नहीं)',
    digitalAccessLabel: 'मैं ऑनलाइन बुकिंग / आधिकारिक पोर्टल का उपयोग कर सकता/सकती हूं',
    tabOverview: 'सारांश और स्रोत',
    tabRoutes: 'मार्ग और विकल्प',
    tabQueue: 'लाइव कतार सत्यापन',
    tabChecklist: 'दस्तावेज़ सूची',
    tabFollowUp: 'फॉलो-अप और सुधार',
    tabSources: 'आधिकारिक स्रोत',
    saveConsentLabel:
      'इस ब्राउज़र में केवल गैर-संवेदनशील चेकलिस्ट विकल्प स्थानीय रूप से सहेजने की अनुमति दें (सर्वर पर कुछ नहीं भेजा जाता; व्यक्तिगत पहचान स्वतः छिपाई जाती है)।',
    saveBtn: 'स्थानीय ड्राफ्ट सहेजें',
    restoreBtn: 'सहेजा गया ड्राफ्ट वापस लाएं',
    clearBtn: 'स्थानीय डेटा हटाएं',
    resetBtn: 'चयन रीसेट करें',
    printBtn: 'चेकलिस्ट प्रिंट करें',
    loadingText: 'कार्यालय नेविगेटर लोड हो रहा है…',
    emptyText: 'वर्तमान फ़िल्टर के लिए कोई मिलान करने वाला स्रोत रिकॉर्ड नहीं मिला।',
    errorText: 'नेविगेटर दृश्य सुरक्षित रूप से नहीं दिखाया जा सका। कृपया चयन रीसेट करें।',
    retryBtn: 'रीसेट कर पुनः प्रयास करें',
    copySummaryBtn: 'सादा-पाठ सारांश कॉपी करें',
  },
});

export function getStrings(lang = 'en') {
  return STRINGS[lang] || STRINGS.en;
}
