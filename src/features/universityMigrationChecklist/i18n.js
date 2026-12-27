/**
 * Lightweight multilingual-ready string dictionary for the University Migration
 * Certificate Inter-State Recognition Checklist (#6097).
 *
 * Reuses the repository's supported language codes (`en`, `hi`, `bn`, `ta`) from
 * `src/utils/languagePreference.js` with safe fallback to English.
 */

import { SOURCE_LANGUAGE, normalizeLanguage } from '../../utils/languagePreference.js';

export const CHECKLIST_I18N = Object.freeze({
  en: {
    sectionTitle: 'Inter-State Recognition & Institution Checklist',
    sectionSubtitle:
      'Compare national, state, district, municipal, and university-specific rules separately with source dates and freshness indicators.',
    disclaimerTitle: 'Independent civic-information tool — not a government authority',
    disclaimerBody:
      'This checklist helps you organize published requirements and prepare questions. It does not issue certificates, submit applications, verify live case status, guarantee eligibility, or replace written instructions from the issuing or receiving authority.',
    plainLanguageLabel: 'Plain-language mode',
    lowBandwidthLabel: 'Low-bandwidth mode',
    languageLabel: 'Display language',
    userEnteredBadge: 'User-entered note — NOT official status',
    officialRefBadge: 'Published reference — verify latest circular',
    generalGuidanceBadge: 'General guidance',
    noDataWarning:
      'Fees, deadlines, turnaround times, and office contacts are intentionally not fabricated here. Confirm them on the linked official portal.',
    emptyResults:
      'No matching records for these filters. Try clearing one filter or switching jurisdiction tier.',
    offlineBanner:
      'You appear to be offline. Showing saved local reference data and your on-device draft. Live link checks are paused.',
    printSummaryBtn: 'Print checklist summary',
    downloadSummaryBtn: 'Download checklist summary',
    clearDraftBtn: 'Clear saved draft',
  },
  hi: {
    sectionTitle: 'अंतर-राज्यीय मान्यता एवं संस्थान चेकलिस्ट',
    sectionSubtitle:
      'राष्ट्रीय, राज्य, जिला, नगर निकाय और विश्वविद्यालय-विशिष्ट नियमों को स्रोत तिथि और ताज़गी संकेतक के साथ अलग-अलग देखें।',
    disclaimerTitle: 'स्वतंत्र नागरिक-सूचना उपकरण — कोई सरकारी प्राधिकरण नहीं',
    disclaimerBody:
      'यह चेकलिस्ट प्रकाशित प्रक्रियाओं को समझने और प्रश्न तैयार करने में मदद करती है। यह प्रमाण-पत्र जारी नहीं करती, आवेदन जमा नहीं करती, लाइव स्थिति नहीं दिखाती और पात्रता की गारंटी नहीं देती।',
    plainLanguageLabel: 'सरल भाषा मोड',
    lowBandwidthLabel: 'लो-बैंडविड्थ मोड',
    languageLabel: 'प्रदर्शन भाषा',
    userEnteredBadge: 'उपयोगकर्ता की टिप्पणी — आधिकारिक स्थिति नहीं',
    officialRefBadge: 'प्रकाशित संदर्भ — नवीनतम परिपत्र देखें',
    generalGuidanceBadge: 'सामान्य मार्गदर्शन',
    noDataWarning:
      'शुल्क, अंतिम तिथि और संपर्क यहाँ मनगढ़ंत नहीं दिए गए हैं। कृपया लिंक किए गए आधिकारिक पोर्टल पर पुष्टि करें।',
    emptyResults:
      'इन फ़िल्टर के लिए कोई रिकॉर्ड नहीं मिला। कृपया एक फ़िल्टर हटाएँ या अधिकार-क्षेत्र बदलें।',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय संदर्भ डेटा और आपका सहेजा गया ड्राफ्ट दिखाया जा रहा है।',
    printSummaryBtn: 'चेकलिस्ट सारांश प्रिंट करें',
    downloadSummaryBtn: 'चेकलिस्ट सारांश डाउनलोड करें',
    clearDraftBtn: 'सहेजा गया ड्राफ्ट हटाएँ',
  },
  bn: {
    sectionTitle: 'আন্তঃরাজ্য স্বীকৃতি ও প্রতিষ্ঠান চেকলিস্ট',
    sectionSubtitle:
      'জাতীয়, রাজ্য, জেলা, পৌর ও বিশ্ববিদ্যালয়-ভিত্তিক নিয়মগুলি উৎসের তারিখ ও হালনাগাদ অবস্থাসহ আলাদাভাবে দেখুন।',
    disclaimerTitle: 'স্বাধীন নাগরিক-তথ্য মাধ্যম — কোনো সরকারি কর্তৃপক্ষ নয়',
    disclaimerBody:
      'এই চেকলিস্ট প্রকাশিত নিয়ম বুঝতে ও প্রশ্ন সাজাতে সাহায্য করে। এটি সনদ দেয় না, আবেদন জমা দেয় না বা যোগ্যতার নিশ্চয়তা দেয় না।',
    plainLanguageLabel: 'সহজ ভাষা মোড',
    lowBandwidthLabel: 'লো-ব্যান্ডউইথ মোড',
    languageLabel: 'ভাষা নির্বাচন',
    userEnteredBadge: 'ব্যবহারকারীর নোট — সরকারি অবস্থা নয়',
    officialRefBadge: 'প্রকাশিত সূত্র — সর্বশেষ বিজ্ঞপ্তি যাচাই করুন',
    generalGuidanceBadge: 'সাধারণ নির্দেশিকা',
    noDataWarning:
      'ফি, শেষ তারিখ বা যোগাযোগের তথ্য এখানে কল্পনা করে দেওয়া হয়নি। অনুগ্রহ করে সরকারি পোর্টালে যাচাই করুন।',
    emptyResults: 'এই ফিল্টারে কোনো তথ্য পাওয়া যায়নি। অনুগ্রহ করে ফিল্টার পরিবর্তন করুন।',
    offlineBanner: 'আপনি অফলাইনে আছেন। স্থানীয় রেফারেন্স তথ্য ও সংরক্ষিত ড্রাফট দেখানো হচ্ছে।',
    printSummaryBtn: 'চেকলিস্ট সারাংশ প্রিন্ট করুন',
    downloadSummaryBtn: 'চেকলিস্ট সারাংশ ডাউনলোড করুন',
    clearDraftBtn: 'সংরক্ষিত ড্রাফট মুছুন',
  },
  ta: {
    sectionTitle: 'மாநிலங்களுக்கு இடையேயான அங்கீகாரம் & நிறுவன சரிபார்ப்புப் பட்டியல்',
    sectionSubtitle:
      'தேசிய, மாநில, மாவட்ட, நகராட்சி மற்றும் பல்கலைக்கழக விதிகளை மூலத் தேதி மற்றும் புதுப்பிப்பு நிலைகளுடன் தனித்தனியாகப் பார்க்கவும்.',
    disclaimerTitle: 'சுயாதீன குடிமக்கள் தகவல் கருவி — அரசு ஆணையம் அல்ல',
    disclaimerBody:
      'வெளியிடப்பட்ட வழிமுறைகளைப் புரிந்துகொள்ளவும் கேள்விகளைத் தயாரிக்கவும் மட்டுமே இந்தப் பட்டியல் உதவும். இது சான்றிதழ் வழங்காது அல்லது தகுதிக்கு உத்தரவாதம் அளிக்காது.',
    plainLanguageLabel: 'எளிய மொழி முறை',
    lowBandwidthLabel: 'குறைந்த அலைவரிசை முறை',
    languageLabel: 'காட்சி மொழி',
    userEnteredBadge: 'பயனர் குறிப்பு — அதிகாரப்பூர்வ நிலை அல்ல',
    officialRefBadge: 'வெளியிடப்பட்ட குறிப்பு — சமீபத்திய அறிவிப்பைச் சரிபார்க்கவும்',
    generalGuidanceBadge: 'பொது வழிகாட்டல்',
    noDataWarning:
      'கட்டணம், கடைசித் தேதி மற்றும் தொடர்பு விவரங்கள் இங்கே உருவாக்கப்படவில்லை. அதிகாரப்பூர்வ இணையதளத்தில் உறுதிப்படுத்தவும்.',
    emptyResults: 'இந்த வடிகட்டிகளுக்குப் பொருத்தமான பதிவுகள் இல்லை.',
    offlineBanner:
      'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். சேமிக்கப்பட்ட உள்ளூர் குறிப்புகளும் வரைவும் காட்டப்படுகின்றன.',
    printSummaryBtn: 'சரிபார்ப்புப் பட்டியலை அச்சிடு',
    downloadSummaryBtn: 'சரிபார்ப்புப் பட்டியலைப் பதிவிறக்கு',
    clearDraftBtn: 'சேமித்த வரைவை அழி',
  },
});

export function getChecklistCopy(languageCode = SOURCE_LANGUAGE) {
  const code = normalizeLanguage(languageCode);
  return {
    ...CHECKLIST_I18N.en,
    ...(CHECKLIST_I18N[code] || {}),
    languageCode: code,
  };
}
