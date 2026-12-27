/**
 * @file translations.js
 * @description Multilingual-ready UI strings (English + Hindi) with plain-language
 * phrasing for issue #6099. Additional locales can be added as flat keys.
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const MESSAGES = Object.freeze({
  en: Object.freeze({
    kicker: 'Public Skill Training · Accessibility & Notice Disclosure',
    title: 'Public Skill Training Centre Accessibility & Batch Cancellation Disclosure',
    subtitle:
      'Check published training schedules, accessibility features, batch cancellation notices, and official learner grievance routes across separate jurisdiction levels.',
    independentBannerTitle: 'Independent civic-information platform',
    independentBannerBody:
      'Civic Help Setu is not a government authority, training provider, or awarding body. This directory helps you read published processes and organize your own notes. It makes no eligibility, refund, transfer, or admission decisions and never guarantees outcomes.',
    privacyBannerTitle: 'Minimal data & privacy warning',
    privacyBannerBody:
      'Never enter passwords, OTPs, Aadhaar/PAN numbers, bank credentials, phone numbers, emails, or learner roll numbers. Any detected sensitive values are automatically redacted from local drafts and exports.',
    illustrativeNotice:
      'Illustrative sample records: Records shown below demonstrate the verified disclosure schema. Always confirm live schedules, accessibility, deadlines, fees, and contacts on the linked official authority portal.',
    tabs: Object.freeze({
      directory: 'Directory & Accessibility',
      cancellations: 'Cancellations & Grievances',
      journey: 'Citizen Journey & Evidence',
      review: 'Review & Audit',
      glossary: 'Glossary & Sources',
    }),
    offlineNotice:
      'You appear to be offline. Previously loaded records and your local draft remain readable; live external portal links need an internet connection.',
    emptyTitle: 'No disclosures match your filters',
    emptyBody: 'Clear one or more filters or switch jurisdiction level to see published records.',
    officialLabel: 'Published Source Information',
    userNoteLabel: 'Your Private Notes (Not Official Status)',
    printButton: 'Print / Save Summary',
    retryButton: 'Retry loading directory',
    resetFilters: 'Reset filters',
    languageLabel: 'Display language',
  }),
  hi: Object.freeze({
    kicker: 'सार्वजनिक कौशल प्रशिक्षण · सुगमता एवं बैच निरस्तीकरण सूचना',
    title: 'सार्वजनिक कौशल प्रशिक्षण केंद्र सुगमता एवं बैच निरस्तीकरण प्रकटीकरण',
    subtitle:
      'अलग-अलग अधिकार क्षेत्रों (राष्ट्रीय, राज्य, जिला, नगर निकाय और एजेंसी) के प्रकाशित प्रशिक्षण समय-सारणी, सुगमता सुविधाओं, बैच निरस्तीकरण नोटिस और शिकायत चैनलों की जांच करें।',
    independentBannerTitle: 'स्वतंत्र नागरिक-सूचना मंच',
    independentBannerBody:
      'सिविक हेल्प सेतु कोई सरकारी प्राधिकरण, प्रशिक्षण प्रदाता या प्रमाणन निकाय नहीं है। यह पृष्ठ केवल प्रकाशित प्रक्रियाओं को समझने और आपके निजी नोट्स व्यवस्थित करने में मदद करता है। यह कोई पात्रता, शुल्क-वापसी या प्रवेश निर्णय नहीं लेता और किसी परिणाम की गारंटी नहीं देता।',
    privacyBannerTitle: 'न्यूनतम डेटा और गोपनीयता चेतावनी',
    privacyBannerBody:
      'पासवर्ड, OTP, आधार/पैन नंबर, बैंक विवरण, फ़ोन नंबर, ईमेल या रोल नंबर कभी दर्ज न करें। संवेदनशील विवरण स्थानीय ड्राफ़्ट और एक्सपोर्ट से स्वतः हटा दिए जाएंगे।',
    illustrativeNotice:
      'उदाहरण अभिलेख: नीचे दिखाए गए अभिलेख सत्यापन प्रारूप को दर्शाते हैं। लाइव बैच समय, सुगमता, अंतिम तिथि, शुल्क और संपर्क की पुष्टि हमेशा संबंधित आधिकारिक पोर्टल पर करें।',
    tabs: Object.freeze({
      directory: 'निर्देशिका एवं सुगमता',
      cancellations: 'निरस्तीकरण एवं शिकायतें',
      journey: 'नागरिक यात्रा एवं साक्ष्य',
      review: 'समीक्षा एवं ऑडिट',
      glossary: 'शब्दावली एवं स्रोत',
    }),
    offlineNotice:
      'आप ऑफ़लाइन प्रतीत होते हैं। पहले लोड किए गए अभिलेख और आपका स्थानीय ड्राफ़्ट उपलब्ध हैं; बाहरी आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    emptyTitle: 'आपके फ़िल्टर से कोई अभिलेख मेल नहीं खाता',
    emptyBody: 'फ़िल्टर हटाएं या सभी अधिकार क्षेत्र देखें।',
    officialLabel: 'प्रकाशित आधिकारिक स्रोत जानकारी',
    userNoteLabel: 'आपके निजी नोट्स (आधिकारिक स्थिति नहीं)',
    printButton: 'सारांश प्रिंट / सहेजें',
    retryButton: 'पुनः प्रयास करें',
    resetFilters: 'फ़िल्टर रीसेट करें',
    languageLabel: 'प्रदर्शन भाषा',
  }),
});

export function getMessages(locale = 'en') {
  return MESSAGES[locale] || MESSAGES.en;
}
