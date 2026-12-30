/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for the
 * Emergency Compensation Appeal and Delayed Relief Grievance Organiser (#8060).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    eyebrow: 'Disaster Relief Case Preparation',
    title: 'Emergency Compensation Appeal & Delayed Relief Grievance Organiser',
    subtitle:
      'Prepare a clear, privacy-safe case packet when disaster relief or compensation applications are delayed, rejected, or recorded incorrectly. Explains the relevant authority, published appeal route, evidence checklist, and reference tracking — without making legal decisions or promising payment.',
    disclaimerTitle: 'Independent preparation tool — not a legal decision or payment promise',
    disclaimerBody:
      'Civic Help Setu is not a government office, insurer, or tribunal. This tool cannot check live claim status, submit appeals, verify eligibility, make legal determinations, or promise any payment. Always verify current circulars, contacts, and deadlines on the cited official portal.',
    privacyBannerTitle: 'Privacy by default — sensitive identifiers stay off storage',
    privacyBannerBody:
      'Do not enter Aadhaar, PAN, bank account numbers, IFSC, UPI IDs, mobile numbers, emails, OTPs, or full claim/policy numbers. Browser saving is OFF by default and only turns on if you explicitly opt in below (with automatic redaction).',
    optInLabel: 'Save redacted preparation draft in this browser (opt-in only; off by default)',
    clearDataBtn: 'Clear all local draft data',
    lowBandwidthEnable: 'Low-bandwidth mode',
    lowBandwidthOn: 'Low-bandwidth mode: ON',
    reloadGuidance: 'Reload guidance',
    staleBannerTitle: 'Stale source guidance detected',
    unavailableBannerTitle: 'Unavailable or unconfirmed source reference',
    conflictBannerTitle: 'Conflicting official guidance — both shown side-by-side',
    fallbackBannerTitle: 'Showing All-India fallback guidance',
    channelSeparatorTitle: 'Separate channels: Government relief vs. Insurance',
    channelSeparatorBody:
      'SDRF/NDRF and State relief orders follow Revenue/Collectorate routes. PMFBY crop insurance disputes follow insurer → DGRC → SLGRC (and RBI CMS for bank lapses). Do not mix forms or deadlines between channels.',
    tabs: {
      appeal: 'Authority & Appeals',
      checklist: 'Evidence Checklist',
      references: 'Reference Tracker',
      summary: 'Download Summary',
      sources: 'Official Sources',
      glossary: 'Plain-Language Terms',
    },
    controlsHeading: '1. Select your situation',
    schemeLabel: 'Relief or compensation scheme',
    stateLabel: 'State / Union Territory',
    issueLabel: 'What happened with the application?',
    missingRefToggle: 'I do not have an application/grievance reference number yet',
    noSavedNotice: 'No draft data is saved in browser storage while opt-in saving is turned off.',
    savedNotice: 'Redacted draft saved locally in this browser (sensitive identifiers are stripped automatically).',
    clearedNotice: 'All local draft data and in-memory entries were cleared.',
  },
  hi: {
    eyebrow: 'आपदा राहत केस तैयारी',
    title: 'आपातकालीन मुआवज़ा अपील एवं विलंबित राहत शिकायत आयोजक',
    subtitle:
      'जब आपदा राहत या मुआवज़े का आवेदन विलंबित, अस्वीकृत या गलत दर्ज हो, तब गोपनीयता-सुरक्षित केस विवरण तैयार करें। यह टूल संबंधित प्राधिकरण, प्रकाशित अपील प्रक्रिया, दस्तावेज़ सूची और संदर्भ ट्रैकिंग समझाता है — कोई कानूनी निर्णय या भुगतान का वादा नहीं करता।',
    disclaimerTitle: 'स्वतंत्र तैयारी टूल — कोई कानूनी निर्णय या भुगतान का आश्वासन नहीं',
    disclaimerBody:
      'Civic Help Setu कोई सरकारी विभाग, बीमा कंपनी या अधिकरण नहीं है। यह टूल लाइव आवेदन स्थिति नहीं दिखाता, अपील जमा नहीं करता, पात्रता तय नहीं करता और किसी भुगतान का वादा नहीं करता। वर्तमान आदेश, संपर्क और समय-सीमा हमेशा आधिकारिक पोर्टल पर सत्यापित करें।',
    privacyBannerTitle: 'डिफ़ॉल्ट रूप से गोपनीय — संवेदनशील पहचान संख्या सहेजी नहीं जाती',
    privacyBannerBody:
      'आधार, पैन, बैंक खाता संख्या, IFSC, UPI, मोबाइल नंबर, ईमेल, OTP या पूर्ण दावा/पॉलिसी नंबर दर्ज न करें। ब्राउज़र में सहेजना डिफ़ॉल्ट रूप से बंद है और केवल आपकी स्पष्ट अनुमति पर (स्वतः संपादन सहित) चालू होगा।',
    optInLabel: 'इस ब्राउज़र में संपादित (redacted) ड्राफ्ट सहेजें (वैकल्पिक; डिफ़ॉल्ट बंद)',
    clearDataBtn: 'सभी स्थानीय ड्राफ्ट डेटा हटाएँ',
    lowBandwidthEnable: 'कम-बैंडविड्थ मोड',
    lowBandwidthOn: 'कम-बैंडविड्थ मोड: चालू',
    reloadGuidance: 'मार्गदर्शन पुनः लोड करें',
    staleBannerTitle: 'पुराने (Stale) स्रोत की चेतावनी',
    unavailableBannerTitle: 'अनुपलब्ध या असत्यापित स्रोत संदर्भ',
    conflictBannerTitle: 'परस्पर विरोधी आधिकारिक मार्गदर्शन — दोनों साथ दिखाए गए हैं',
    fallbackBannerTitle: 'अखिल भारतीय (All-India) फ़ॉलबैक मार्गदर्शन',
    channelSeparatorTitle: 'अलग चैनल: सरकारी राहत बनाम बीमा दावा',
    channelSeparatorBody:
      'SDRF/NDRF और राज्य राहत आदेश राजस्व/कलेक्ट्रेट मार्ग से चलते हैं। PMFBY फसल बीमा विवाद बीमा कंपनी → DGRC → SLGRC (और बैंक त्रुटि हेतु RBI CMS) से चलते हैं। दोनों के फ़ॉर्म या समय-सीमा न मिलाएँ।',
    tabs: {
      appeal: 'प्राधिकरण और अपील',
      checklist: 'दस्तावेज़ सूची',
      references: 'संदर्भ ट्रैकर',
      summary: 'सारांश डाउनलोड करें',
      sources: 'आधिकारिक स्रोत',
      glossary: 'सरल शब्दकोश',
    },
    controlsHeading: '1. अपनी स्थिति चुनें',
    schemeLabel: 'राहत या मुआवज़ा योजना',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    issueLabel: 'आवेदन के साथ क्या समस्या है?',
    missingRefToggle: 'मेरे पास अभी आवेदन / शिकायत संदर्भ संख्या नहीं है',
    noSavedNotice: 'वैकल्पिक सेव बंद रहने तक ब्राउज़र स्टोरेज में कोई डेटा नहीं लिखा जाता।',
    savedNotice: 'संपादित ड्राफ्ट इस ब्राउज़र में सहेजा गया (संवेदनशील पहचान स्वतः हटा दी जाती हैं)।',
    clearedNotice: 'सभी स्थानीय ड्राफ्ट डेटा और प्रविष्टियाँ हटा दी गईं।',
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
