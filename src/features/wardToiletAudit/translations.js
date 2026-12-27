/**
 * @file translations.js
 * @description Multilingual-ready UI strings (en, hi, bn, ta) for the Ward-Level
 * Public Toilet Water Availability and Maintenance Audit workspace (Issue #6090).
 *
 * Official authority source records remain in their published English text and are
 * transparently labelled when viewing the interface in another language.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: 'en', label: 'English' }),
  Object.freeze({ code: 'hi', label: 'हिन्दी (Hindi)' }),
  Object.freeze({ code: 'bn', label: 'বাংলা (Bengali)' }),
  Object.freeze({ code: 'ta', label: 'தமிழ் (Tamil)' }),
]);

const DICTIONARY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Ward Sanitation Audit · Water & Maintenance',
    title: 'Ward-Level Public Toilet Water Availability and Maintenance Audit',
    subtitle:
      'Explore ward-scoped public toilet records with accessibility attributes, maintenance notices, water availability status, source freshness, and guided citizen audit checklists.',
    disclaimer:
      'Civic Help Setu is an independent civic-information platform — not a government authority. User-entered notes are never official case statuses, and this tool does not submit complaints or guarantee outcomes.',
    untranslatedNotice: '',
    tabs: Object.freeze({
      directory: 'Ward Directory',
      checklist: 'Audit Checklist',
      report: 'Log Observation',
      review: 'Review & History',
      summary: 'Summary & Glossary',
    }),
    offlineBanner:
      'You are offline. Bundled reference records remain readable and drafts save locally in this browser.',
    retryBtn: 'Retry loading directory',
    emptyTitle: 'No matching ward records found',
    emptyBody: 'Adjust your search, jurisdiction boundary, or freshness filter to see records.',
    resetBtn: 'Reset filters',
    userNoteBadge: 'User-entered note — NOT official status',
    verifiedFreshOnly: 'Current verified & fresh sources only',
    searchPlaceholder: 'Search facility, ward, authority, or notice…',
    printBtn: 'Print summary',
    exportTxtBtn: 'Download TXT summary',
    exportCsvBtn: 'Download CSV log',
    confirmExportLabel:
      'I reviewed this summary and confirmed it contains no passwords, OTPs, bank details, ID numbers, or personal data.',
    privacyWarningTitle: 'Sensitive data blocked',
  }),
  hi: Object.freeze({
    eyebrow: 'वार्ड स्वच्छता ऑडिट · जल और रखरखाव',
    title: 'वार्ड-स्तरीय सार्वजनिक शौचालय जल उपलब्धता और रखरखाव ऑडिट',
    subtitle:
      'सुलभता विशेषताओं, रखरखाव नोटिस, पानी की उपलब्धता, स्रोत की ताज़गी और मार्गदर्शित ऑडिट चेकलिस्ट के साथ वार्ड रिकॉर्ड देखें।',
    disclaimer:
      'Civic Help Setu एक स्वतंत्र नागरिक-सूचना मंच है — सरकारी प्राधिकरण नहीं। उपयोगकर्ता द्वारा दर्ज टिप्पणियाँ आधिकारिक स्थिति नहीं हैं।',
    untranslatedNotice:
      'आधिकारिक सरकारी स्रोत रिकॉर्ड मूल अंग्रेज़ी में दिखाए गए हैं ताकि सटीकता बनी रहे।',
    tabs: Object.freeze({
      directory: 'वार्ड निर्देशिका',
      checklist: 'ऑडिट चेकलिस्ट',
      report: 'अवलोकन दर्ज करें',
      review: 'समीक्षा और इतिहास',
      summary: 'सारांश और शब्दावली',
    }),
    offlineBanner:
      'आप ऑफ़लाइन हैं। सहेजे गए संदर्भ रिकॉर्ड पढ़े जा सकते हैं और ड्राफ्ट स्थानीय रूप से सहेजे जाते हैं।',
    retryBtn: 'पुनः प्रयास करें',
    emptyTitle: 'कोई मेल खाने वाला वार्ड रिकॉर्ड नहीं मिला',
    emptyBody: 'रिकॉर्ड देखने के लिए खोज या फ़िल्टर बदलें।',
    resetBtn: 'फ़िल्टर रीसेट करें',
    userNoteBadge: 'उपयोगकर्ता टिप्पणी — आधिकारिक स्थिति नहीं',
    verifiedFreshOnly: 'केवल वर्तमान सत्यापित और ताज़ा स्रोत',
    searchPlaceholder: 'सुविधा, वार्ड, प्राधिकरण या नोटिस खोजें…',
    printBtn: 'सारांश प्रिंट करें',
    exportTxtBtn: 'TXT सारांश डाउनलोड करें',
    exportCsvBtn: 'CSV लॉग डाउनलोड करें',
    confirmExportLabel:
      'मैंने इस सारांश की समीक्षा की है और इसमें कोई पासवर्ड, OTP, बैंक या व्यक्तिगत डेटा नहीं है।',
    privacyWarningTitle: 'संवेदनशील डेटा अवरुद्ध',
  }),
  bn: Object.freeze({
    eyebrow: 'ওয়ার্ড স্যানিটেশন অডিট · জল ও রক্ষণাবেক্ষণ',
    title: 'ওয়ার্ড-স্তরের গণশৌচাগার জলের প্রাপ্যতা ও রক্ষণাবেক্ষণ অডিট',
    subtitle:
      'প্রবেশগম্যতা বৈশিষ্ট্য, রক্ষণাবেক্ষণ নোটিশ, জলের অবস্থা, উৎসের হালনাগাদ তারিখ এবং নির্দেশিত অডিট চেকলিস্ট সহ ওয়ার্ড রেকর্ড দেখুন।',
    disclaimer:
      'Civic Help Setu একটি স্বাধীন নাগরিক তথ্য প্ল্যাটফর্ম — সরকারি কর্তৃপক্ষ নয়। ব্যবহারকারীর নোট কখনোই সরকারি স্ট্যাটাস নয়।',
    untranslatedNotice:
      'সরকারি উৎসের মূল রেকর্ড নির্ভুলতা বজায় রাখতে ইংরেজিতে প্রদর্শিত হচ্ছে।',
    tabs: Object.freeze({
      directory: 'ওয়ার্ড ডিরেক্টরি',
      checklist: 'অডিট চেকলিস্ট',
      report: 'পর্যবেক্ষণ লিখুন',
      review: 'পর্যালোচনা ও ইতিহাস',
      summary: 'সারসংক্ষেপ ও শব্দকোষ',
    }),
    offlineBanner:
      'আপনি অফলাইনে আছেন। বান্ডিল করা রেফারেন্স রেকর্ড পড়া যাবে এবং খসড়া ব্রাউজারে সংরক্ষিত থাকবে।',
    retryBtn: 'আবার চেষ্টা করুন',
    emptyTitle: 'কোনো মিল থাকা ওয়ার্ড রেকর্ড পাওয়া যায়নি',
    emptyBody: 'অনুসন্ধান বা ফিল্টার পরিবর্তন করে আবার দেখুন।',
    resetBtn: 'ফিল্টার রিসেট করুন',
    userNoteBadge: 'ব্যবহারকারীর নোট — সরকারি স্ট্যাটাস নয়',
    verifiedFreshOnly: 'শুধুমাত্র বর্তমান যাচাইকৃত ও হালনাগাদ উৎস',
    searchPlaceholder: 'সুবিধা, ওয়ার্ড, কর্তৃপক্ষ বা নোটিশ খুঁজুন…',
    printBtn: 'সারসংক্ষেপ প্রিন্ট করুন',
    exportTxtBtn: 'TXT সারসংক্ষেপ ডাউনলোড করুন',
    exportCsvBtn: 'CSV লগ ডাউনলোড করুন',
    confirmExportLabel:
      'আমি নিশ্চিত করছি এই সারসংক্ষেপে কোনো পাসওয়ার্ড, OTP, ব্যাংক বা ব্যক্তিগত তথ্য নেই।',
    privacyWarningTitle: 'সংবেদনশীল তথ্য অবরুদ্ধ',
  }),
  ta: Object.freeze({
    eyebrow: 'வார்டு சுகாதார தணிக்கை · நீர் மற்றும் பராமரிப்பு',
    title: 'வார்டு அளவிலான பொது கழிப்பறை நீர் இருப்பு மற்றும் பராமரிப்பு தணிக்கை',
    subtitle:
      'அணுகல்தன்மை அம்சங்கள், பராமரிப்பு அறிவிப்புகள், நீர் இருப்பு நிலை, ஆதார புதுப்பிப்பு மற்றும் வழிகாட்டப்பட்ட தணிக்கை பட்டியலைப் பார்க்கவும்.',
    disclaimer:
      'Civic Help Setu ஒரு சுயாதீன குடிமக்கள் தகவல் தளம் — அரசு அதிகார அமைப்பு அல்ல. பயனர் குறிப்புகள் அதிகாரப்பூர்வ நிலை அல்ல.',
    untranslatedNotice:
      'அதிகாரப்பூர்வ அரசு ஆதாரப் பதிவுகள் துல்லியத்திற்காக ஆங்கிலத்தில் காட்டப்படுகின்றன.',
    tabs: Object.freeze({
      directory: 'வார்டு பட்டியல்',
      checklist: 'தணிக்கை பட்டியல்',
      report: 'அவதானிப்பு பதிவு',
      review: 'மதிப்பாய்வு மற்றும் வரலாறு',
      summary: 'சுருக்கம் மற்றும் அகராதி',
    }),
    offlineBanner:
      'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். குறிப்புப் பதிவுகளைப் படிக்கலாம்; வரைவுகள் இந்த உலாவியில் சேமிக்கப்படும்.',
    retryBtn: 'மீண்டும் முயற்சிக்கவும்',
    emptyTitle: 'பொருத்தமான வார்டு பதிவுகள் இல்லை',
    emptyBody: 'தேடல் அல்லது வடிகட்டிகளை மாற்றி மீண்டும் பார்க்கவும்.',
    resetBtn: 'வடிகட்டிகளை மீட்டமை',
    userNoteBadge: 'பயனர் குறிப்பு — அதிகாரப்பூர்வ நிலை அல்ல',
    verifiedFreshOnly: 'நடப்பு சரிபார்க்கப்பட்ட புதிய ஆதாரங்கள் மட்டும்',
    searchPlaceholder: 'வசதி, வார்டு, அதிகாரி அல்லது அறிவிப்பைத் தேடுக…',
    printBtn: 'சுருக்கத்தை அச்சிடு',
    exportTxtBtn: 'TXT சுருக்கத்தைப் பதிவிறக்கு',
    exportCsvBtn: 'CSV பதிவைப் பதிவிறக்கு',
    confirmExportLabel:
      'இந்தச் சுருக்கத்தில் கடவுச்சொல், OTP, வங்கி அல்லது தனிப்பட்ட விவரங்கள் இல்லை என்பதை உறுதிப்படுத்துகிறேன்.',
    privacyWarningTitle: 'உணர்திறன் தரவு தடுக்கப்பட்டது',
  }),
});

export function getTranslator(lang = 'en') {
  const active = DICTIONARY[lang] || DICTIONARY.en;
  return active;
}
