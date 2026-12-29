/**
 * Plain-language UI strings for English (`en`) and Hindi (`hi`).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Civic Service Engine · School Infrastructure',
    title: 'Public School Infrastructure Grievance & Authority Mapping Engine',
    subtitle:
      'Map unsafe buildings, water/toilet gaps, accessibility barriers, electrical hazards, and stalled repairs to the right official tiers — with jurisdiction variation, source freshness tracking, conflict warnings, and strict separation of unverified community reports.',
    badgeText: 'Independent · Privacy-First',
    disclaimerTitle: 'Independent Tool — Not a Government Portal',
    emergencyTitle: 'Immediate Physical Danger? Act First',
    emergencyBody:
      'Do NOT wait on an online grievance portal for falling roofs, live exposed wires, deep open drains, or flooding. Alert the school head to clear the zone and call 112 / 108 (or 1098 for child safety emergencies).',
    tabs: {
      workflow: 'Grievance & Authority Map',
      sources: 'Official Sources & Freshness',
      community: 'Unverified Community Reports',
      safety: 'Privacy, Glossary & Notes',
    },
    labels: {
      language: 'Language',
      jurisdiction: 'State / Union Territory',
      schoolType: 'School Management Type',
      issueCategory: 'Infrastructure Issue Category',
      severity: 'Risk / Severity Level',
      observedOn: 'Date Last Observed',
      zoneLabel: 'General Area / Wing (no student names)',
      referenceCode: 'Existing Docket / Work-Order Ref (optional, masked)',
      summary: 'Factual Observation Summary (auto-redacted)',
      consentSave: 'Remember my draft & unverified notes on this device only (opt-in)',
    },
    buttons: {
      exportTxt: 'Download Redacted .txt Packet',
      exportJson: 'Download Redacted .json Packet',
      copySummary: 'Copy Redacted Packet',
      resetDraft: 'Reset Draft',
      purgeLocal: 'Withdraw Consent & Wipe Local Data',
      addCommunity: 'Save Unverified Local Note',
      clearCommunity: 'Clear User-Added Reports',
      saveCorrection: 'Save Unsent Source-Audit Note',
      simulateError: 'Test Error State',
    },
    communityBannerTitle: 'Strictly Separated — Unverified Community Observations Only',
    communityBannerBody:
      'Notes in this tab are citizen-entered or illustrative samples. They are NOT verified by Civic Help Setu or any government body, NEVER modify official authority routing, and must not include child, parent, or teacher personal data.',
  },
  hi: {
    eyebrow: 'नागरिक सेवा इंजन · स्कूल बुनियादी ढाँचा',
    title: 'सरकारी स्कूल बुनियादी ढाँचा शिकायत एवं प्राधिकरण मैपिंग इंजन',
    subtitle:
      'जर्जर कक्षाएं, पेयजल/शौचालय की कमी, दिव्यांग रैंप बाधाएं, बिजली के खतरे और रुके हुए मरम्मत कार्यों के लिए सही सरकारी विभाग और शिकायत स्तर खोजें — स्रोत ताज़गी, विवाद चेतावनी और अपुष्ट सामुदायिक रिपोर्टों के स्पष्ट अलगाव के साथ।',
    badgeText: 'स्वतंत्र · गोपनीयता-प्रथम',
    disclaimerTitle: 'स्वतंत्र मार्गदर्शन उपकरण — सरकारी पोर्टल नहीं',
    emergencyTitle: 'तत्काल शारीरिक खतरा? पहले सुरक्षा कदम उठाएं',
    emergencyBody:
      'गिरती छत, खुले बिजली के तार, गहरे खुले नाले या जलभराव की आपात स्थिति में ऑनलाइन पोर्टल का इंतज़ार न करें। तुरंत स्कूल प्रमुख को क्षेत्र खाली करने को कहें और 112 / 108 (या बाल सुरक्षा के लिए 1098) पर कॉल करें।',
    tabs: {
      workflow: 'शिकायत और प्राधिकरण मानचित्र',
      sources: 'आधिकारिक स्रोत और ताज़गी',
      community: 'अपुष्ट सामुदायिक रिपोर्ट',
      safety: 'गोपनीयता, शब्दावली और नोट्स',
    },
    labels: {
      language: 'भाषा',
      jurisdiction: 'राज्य / केंद्र शासित प्रदेश',
      schoolType: 'स्कूल प्रबंधन प्रकार',
      issueCategory: 'बुनियादी ढाँचा समस्या श्रेणी',
      severity: 'जोखिम / गंभीरता स्तर',
      observedOn: 'अंतिम निरीक्षण तिथि',
      zoneLabel: 'सामान्य भाग / ब्लॉक (छात्र का नाम न लिखें)',
      referenceCode: 'मौजूदा शिकायत / कार्य-आदेश संदर्भ (वैकल्पिक, मास्क्ड)',
      summary: 'तथ्यात्मक विवरण (स्वतः रेडैक्टेड)',
      consentSave: 'मेरे ड्राफ्ट और अपुष्ट नोट्स केवल इसी डिवाइस पर सहेजें (वैकल्पिक सहमति)',
    },
    buttons: {
      exportTxt: 'रेडैक्टेड .txt पैकेट डाउनलोड करें',
      exportJson: 'रेडैक्टेड .json पैकेट डाउनलोड करें',
      copySummary: 'रेडैक्टेड पैकेट कॉपी करें',
      resetDraft: 'ड्राफ्ट रीसेट करें',
      purgeLocal: 'सहमति हटाएं और स्थानीय डेटा मिटाएं',
      addCommunity: 'अपुष्ट स्थानीय नोट सहेजें',
      clearCommunity: 'मेरे जोड़े गए नोट हटाएं',
      saveCorrection: 'स्रोत-समीक्षा नोट सहेजें (अप्रसारित)',
      simulateError: 'त्रुटि स्थिति जांचें',
    },
    communityBannerTitle: 'पूर्णतः पृथक — केवल अपुष्ट सामुदायिक अवलोकन',
    communityBannerBody:
      'इस टैब के नोट नागरिकों द्वारा दर्ज या केवल उदाहरण हैं। इनकी पुष्टि न तो Civic Help Setu करता है और न ही कोई सरकारी विभाग। ये आधिकारिक प्राधिकरण मैपिंग को कभी नहीं बदलते।',
  },
});

export function getTranslations(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
