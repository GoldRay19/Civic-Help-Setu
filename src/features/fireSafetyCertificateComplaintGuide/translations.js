/**
 * Plain-language UI strings (English & Hindi) for Fire Safety Certificate
 * Verification and Building Inspection Complaint Guide (#6960).
 */

export const TRANSLATIONS = {
  en: {
    eyebrow: 'Fire Safety & Building Inspection Guide',
    title: 'Fire Safety Certificate Verification and Building Inspection Complaint Guide',
    subtitle:
      'Identify the right central, state, district, or local-body authority, prepare factual documents, understand certificate and inspection statuses, and find safe escalation routes — without implying Civic Help Setu issues or approves government services.',
    skipLink: 'Skip to guide workspace',
    scopeBadge: 'Information & Navigation Aid Only',
    scopeNotice:
      'Civic Help Setu is NOT a government service, legal determination tool, emergency dispatch system, or guarantee of inspection outcome. Never share personal identifiers, passwords, OTPs, payment details, or complaint uploads here.',
    emergencyTitle: 'Active Fire or Immediate Danger?',
    emergencyBody:
      'Do NOT use this guide or file an online complaint during an active fire, smoke event, gas leak, or trapped-occupant emergency. Immediately dial 101 (Fire) or 112 (Unified Emergency).',
    offlineBanner:
      'You are currently offline. Local guidance and cached reference data remain available, while external official .gov.in / .nic.in links require an active internet connection.',
    languageLabel: 'Language',
    previewStateLabel: 'Preview state',
    tabs: {
      route: 'Authority & Route',
      documents: 'Document Prep',
      stages: 'Process & Statuses',
      escalation: 'Escalation',
      sources: 'Sources & Freshness',
      correction: 'Report Correction',
      glossary: 'Glossary',
    },
    consentTitle: 'Optional Local Draft Saving (Consent-Gated)',
    consentBody:
      'Nothing is saved to your browser until you opt in. Any saved checklist progress and notes are automatically scrubbed of personal identifiers, secrets, and disallowed upload fields before writing locally.',
    consentCheckbox: 'Allow local browser storage for my redacted checklist and notes',
    clearDraftButton: 'Withdraw Consent & Purge Local Data',
    exportTxtButton: 'Download Redacted Summary (.txt)',
    exportJsonButton: 'Download Redacted Summary (.json)',
    noTransmissionNote: 'Zero personal data is transmitted from this page to any server.',
  },
  hi: {
    eyebrow: 'अग्नि सुरक्षा एवं भवन निरीक्षण मार्गदर्शिका',
    title: 'फायर सेफ्टी सर्टिफिकेट सत्यापन और भवन निरीक्षण शिकायत मार्गदर्शिका',
    subtitle:
      'सही केंद्रीय, राज्य, जिला या स्थानीय निकाय प्राधिकरण की पहचान करें, तथ्यपरक दस्तावेज़ तैयार करें, प्रमाणपत्र एवं निरीक्षण स्थिति समझें और सुरक्षित एस्केलेशन मार्ग जानें। यह सिविक हेल्प सेतु द्वारा जारी सरकारी सेवा या स्वीकृति नहीं है।',
    skipLink: 'मार्गदर्शिका कार्यक्षेत्र पर जाएं',
    scopeBadge: 'केवल सूचना एवं मार्गदर्शन सहायता',
    scopeNotice:
      'सिविक हेल्प सेतु कोई सरकारी सेवा, कानूनी निर्धारण, आपातकालीन डिस्पैच सिस्टम या परिणाम की गारंटी नहीं है। कृपया यहाँ व्यक्तिगत पहचान, पासवर्ड, OTP, भुगतान विवरण या दस्तावेज़ अपलोड न करें।',
    emergencyTitle: 'सक्रिय आग या तत्काल खतरा?',
    emergencyBody:
      'आग, धुएं, गैस रिसाव या आपात स्थिति के दौरान इस गाइड का उपयोग न करें। तुरंत 101 (दमकल) या 112 (एकीकृत आपातकालीन सेवा) पर कॉल करें।',
    offlineBanner:
      'आप वर्तमान में ऑफ़लाइन हैं। स्थानीय मार्गदर्शन उपलब्ध है; बाहरी .gov.in / .nic.in लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    languageLabel: 'भाषा',
    previewStateLabel: 'स्थिति पूर्वावलोकन',
    tabs: {
      route: 'प्राधिकरण एवं मार्ग',
      documents: 'दस्तावेज़ तैयारी',
      stages: 'प्रक्रिया एवं स्थिति',
      escalation: 'एस्केलेशन',
      sources: 'स्रोत एवं अद्यतनता',
      correction: 'सुधार रिपोर्ट',
      glossary: 'शब्दावली',
    },
    consentTitle: 'वैकल्पिक स्थानीय ड्राफ्ट सहेजना (सहमति-आधारित)',
    consentBody:
      'जब तक आप सहमति नहीं देते, ब्राउज़र में कुछ भी सहेजा नहीं जाता। सहेजे जाने से पहले व्यक्तिगत पहचान व संवेदनशील विवरण स्वतः हटा दिए जाते हैं।',
    consentCheckbox: 'मेरे संशोधित चेकलिस्ट और नोट्स को स्थानीय ब्राउज़र में सहेजने की अनुमति दें',
    clearDraftButton: 'सहमति वापस लें और स्थानीय डेटा हटाएं',
    exportTxtButton: 'संशोधित सारांश डाउनलोड करें (.txt)',
    exportJsonButton: 'संशोधित सारांश डाउनलोड करें (.json)',
    noTransmissionNote: 'इस पृष्ठ से कोई भी व्यक्तिगत डेटा किसी सर्वर पर नहीं भेजा जाता।',
  },
};

export function getTranslations(locale = 'en') {
  return TRANSLATIONS[locale] || TRANSLATIONS.en;
}
