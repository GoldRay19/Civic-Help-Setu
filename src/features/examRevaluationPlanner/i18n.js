// Multilingual-ready UI strings reusing repository language codes (en, hi, bn, ta)
// from src/utils/languagePreference.js with automatic English fallback.
import { normalizeLanguage, SUPPORTED_LANGUAGES } from '../../utils/languagePreference.js';

export { SUPPORTED_LANGUAGES };

const MESSAGES = {
  en: {
    badge: 'Independent civic-information planner · #6096',
    heading: 'Board-Specific Revaluation, Scrutiny & Answer Script Planner',
    subtitle:
      'Compare revaluation, scrutiny, photocopy, inspection, and appeal pathways strictly inside one examining authority boundary. Track evidence and fee receipts locally without submitting any official application.',
    disclaimerTitle: 'Not a government authority — verify official notices',
    disclaimerBody:
      'Civic Help Setu never files applications, predicts marks, sets eligibility, or guarantees outcomes. Revaluation marks may increase, remain unchanged, or decrease under authority rules.',
    statusLegendTitle: 'Status integrity legend',
    statusOfficial: 'Official source link (starting point only — check live notice)',
    statusGuidance: 'General civic guidance (not board-specific rules)',
    statusUser: 'User-entered note (saved on this device; NOT official status)',
    tabOverview: 'Process distinctions',
    tabRecords: 'Authority records',
    tabChecklist: 'Checklist & fee receipts',
    tabReview: 'Amendments & review',
    tabGlossary: 'Glossary & safeguards',
    jurisdictionPrompt: 'Select one examining authority boundary',
    jurisdictionHelp:
      'Never combine rules from different boards or universities into one unqualified checklist. Choose the exact authority printed on your admit card or result notice.',
    printSummary: 'Print summary',
    exportJson: 'Export JSON draft',
    exportCsv: 'Export checklist CSV',
    resetDraft: 'Reset local draft',
    languageLabel: 'Display language',
    fallbackNotice: 'Some detailed reference records are shown in English while translations are being prepared.',
    offlineNotice: 'You appear to be offline. Cached reference records and your on-device draft remain available; live official portals cannot be reached right now.',
    retryLabel: 'Retry sync check',
    loadingLabel: 'Checking reference record status and freshness…',
    errorLabel: 'Unable to refresh remote notice metadata. Using local reference snapshot only.',
    emptyFilterLabel: 'No authority records match your current filters.',
    clearFilters: 'Clear filters',
    privacyNotice:
      'Privacy safeguard: enter minimum non-sensitive notes only. Do not enter passwords, OTPs, Aadhaar/PAN, roll numbers, bank/UPI credentials, or personal documents.',
  },
  hi: {
    badge: 'स्वतंत्र नागरिक-सूचना योजनाकार · #6096',
    heading: 'बोर्ड-विशिष्ट पुनर्मूल्यांकन, संवीक्षा एवं उत्तर पुस्तिका योजनाकार',
    subtitle:
      'एक ही परीक्षा प्राधिकरण की सीमा के भीतर पुनर्मूल्यांकन, संवीक्षा (स्क्रूटनी), फोटोकॉपी, निरीक्षण और अपील के अंतर को समझें। शुल्क रसीद और दस्तावेज़ स्थानीय रूप से सहेजें।',
    disclaimerTitle: 'यह सरकारी प्राधिकरण नहीं है — आधिकारिक सूचना जाँचें',
    disclaimerBody:
      'सिविक हेल्प सेतु आवेदन जमा नहीं करता, अंक की भविष्यवाणी नहीं करता और परिणाम की गारंटी नहीं देता। नियमों के अनुसार अंक बढ़, अपरिवर्तित या घट सकते हैं।',
    statusLegendTitle: 'स्थिति सत्यता संकेत',
    statusOfficial: 'आधिकारिक स्रोत लिंक (केवल प्रारंभिक बिंदु — नवीनतम सूचना देखें)',
    statusGuidance: 'सामान्य मार्गदर्शन (बोर्ड-विशिष्ट नियम नहीं)',
    statusUser: 'उपयोगकर्ता द्वारा दर्ज नोट (केवल इस डिवाइस पर; आधिकारिक स्थिति नहीं)',
    tabOverview: 'प्रक्रिया में अंतर',
    tabRecords: 'प्राधिकरण रिकॉर्ड',
    tabChecklist: 'चेकलिस्ट व शुल्क रसीद',
    tabReview: 'संशोधन व समीक्षा',
    tabGlossary: 'शब्दावली व सुरक्षा',
    jurisdictionPrompt: 'एक परीक्षा प्राधिकरण सीमा चुनें',
    jurisdictionHelp:
      'अलग-अलग बोर्ड या विश्वविद्यालयों के नियमों को कभी न मिलाएँ। अपने प्रवेश पत्र या परिणाम पर दर्ज सही प्राधिकरण चुनें।',
    printSummary: 'सारांश प्रिंट करें',
    exportJson: 'JSON ड्राफ्ट निर्यात करें',
    exportCsv: 'चेकलिस्ट CSV निर्यात करें',
    resetDraft: 'स्थानीय ड्राफ्ट रीसेट करें',
    languageLabel: 'भाषा चुनें',
    fallbackNotice: 'विस्तृत संदर्भ रिकॉर्ड अनुवाद उपलब्ध होने तक अंग्रेज़ी में दिखाए गए हैं।',
    offlineNotice: 'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय संदर्भ रिकॉर्ड और आपका ड्राफ्ट उपलब्ध हैं।',
    retryLabel: 'पुनः प्रयास करें',
    loadingLabel: 'संदर्भ रिकॉर्ड की स्थिति जाँची जा रही है…',
    errorLabel: 'दूरस्थ सूचना विवरण अपडेट नहीं हो सका। स्थानीय स्नैपशॉट दिखाया जा रहा है।',
    emptyFilterLabel: 'आपके फ़िल्टर से कोई प्राधिकरण रिकॉर्ड मेल नहीं खाता।',
    clearFilters: 'फ़िल्टर हटाएँ',
    privacyNotice:
      'गोपनीयता सुरक्षा: पासवर्ड, OTP, आधार/PAN, रोल नंबर, बैंक/UPI विवरण या निजी दस्तावेज़ यहाँ दर्ज न करें।',
  },
  bn: {
    badge: 'স্বাধীন নাগরিক-তথ্য পরিকল্পনাকারী · #6096',
    heading: 'বোর্ড-নির্দিষ্ট পুনর্মূল্যায়ন, স্ক্রুটিনি ও উত্তরপত্র পরিকল্পনাকারী',
    subtitle:
      'একটি নির্দিষ্ট পরীক্ষা কর্তৃপক্ষের অধীনে পুনর্মূল্যায়ন, স্ক্রুটিনি, ফটোকপি, পরিদর্শন ও আপিলের পার্থক্য বুঝুন। ফি রসিদ ও প্রমাণপত্র স্থানীয়ভাবে গুছিয়ে রাখুন।',
    disclaimerTitle: 'এটি সরকারি কর্তৃপক্ষ নয় — সরকারি বিজ্ঞপ্তি যাচাই করুন',
    disclaimerBody:
      'সিভিক হেল্প সেতু আবেদন জমা দেয় না বা ফলাফলের নিশ্চয়তা দেয় না। নিয়ম অনুযায়ী নম্বর বাড়তে, অপরিবর্তিত থাকতে বা কমতে পারে।',
    statusLegendTitle: 'অবস্থার নির্ভরযোগ্যতা নির্দেশিকা',
    statusOfficial: 'সরকারি উৎসের লিঙ্ক (শুধুমাত্র শুরুর বিন্দু — সাম্প্রতিক বিজ্ঞপ্তি দেখুন)',
    statusGuidance: 'সাধারণ নির্দেশিকা (বোর্ড-নির্দিষ্ট নিয়ম নয়)',
    statusUser: 'ব্যবহারকারীর নোট (শুধুমাত্র এই ডিভাইসে; সরকারি অবস্থা নয়)',
    tabOverview: 'প্রক্রিয়ার পার্থক্য',
    tabRecords: 'কর্তৃপক্ষের রেকর্ড',
    tabChecklist: 'চেকলিস্ট ও ফি রসিদ',
    tabReview: 'সংশোধন ও পর্যালোচনা',
    tabGlossary: 'পরিভাষা ও সুরক্ষা',
    jurisdictionPrompt: 'একটি পরীক্ষা কর্তৃপক্ষ নির্বাচন করুন',
    jurisdictionHelp:
      'ভিন্ন বোর্ড বা বিশ্ববিদ্যালয়ের নিয়ম একসাথে মেলাবেন না। আপনার অ্যাডমিট কার্ড বা ফলাফলের বিজ্ঞপ্তির সঠিক কর্তৃপক্ষ বেছে নিন।',
    printSummary: 'সারাংশ প্রিন্ট করুন',
    exportJson: 'JSON ড্রাফট এক্সপোর্ট করুন',
    exportCsv: 'চেকলিস্ট CSV এক্সপোর্ট করুন',
    resetDraft: 'স্থানীয় ড্রাফট মুছুন',
    languageLabel: 'ভাষা',
    fallbackNotice: 'বিস্তারিত রেকর্ড অনুবাদ সম্পন্ন না হওয়া পর্যন্ত ইংরেজিতে দেখানো হচ্ছে।',
    offlineNotice: 'আপনি অফলাইনে আছেন। স্থানীয় রেকর্ড এবং আপনার ড্রাফট ব্যবহার করা যাবে।',
    retryLabel: 'আবার চেষ্টা করুন',
    loadingLabel: 'রেকর্ডের অবস্থা ও হালনাগাদ যাচাই হচ্ছে…',
    errorLabel: 'রিমোট তথ্য আনা যায়নি। স্থানীয় স্ন্যাপশট ব্যবহার করা হচ্ছে।',
    emptyFilterLabel: 'আপনার ফিল্টারের সাথে কোনো রেকর্ড মেলেনি।',
    clearFilters: 'ফিল্টার সাফ করুন',
    privacyNotice:
      'গোপনীয়তা সুরক্ষা: পাসওয়ার্ড, OTP, আধার/PAN, রোল নম্বর বা ব্যাংক/UPI তথ্য এখানে লিখবেন না।',
  },
  ta: {
    badge: 'சுயாதீன குடிமக்கள் தகவல் திட்டமிடுபவர் · #6096',
    heading: 'வாரிய வாரியான மறுமதிப்பீடு, சரிபார்ப்பு மற்றும் விடைத்தாள் திட்டமிடுபவர்',
    subtitle:
      'ஒரே தேர்வு ஆணையத்தின் வரம்பிற்குள் மறுமதிப்பீடு, கூட்டல் சரிபார்ப்பு, நகல், நேரடிப் பார்வை மற்றும் மேல்முறையீட்டு வேறுபாடுகளைப் புரிந்துகொள்ளுங்கள்.',
    disclaimerTitle: 'இது அரசு ஆணையம் அல்ல — அதிகாரப்பூர்வ அறிவிப்பைச் சரிபார்க்கவும்',
    disclaimerBody:
      'சிவிக் ஹெல்ப் சேது விண்ணப்பங்களைச் சமர்ப்பிக்காது அல்லது மதிப்பெண் உத்தரவாதம் அளிக்காது. விதிகளின்படி மதிப்பெண்கள் உயரலாம், மாறாமல் இருக்கலாம் அல்லது குறையலாம்.',
    statusLegendTitle: 'நிலை நம்பகத்தன்மை வழிகாட்டி',
    statusOfficial: 'அதிகாரப்பூர்வ மூல இணைப்பு (தொடக்கப் புள்ளி மட்டுமே — நடப்பு அறிவிப்பைப் பார்க்கவும்)',
    statusGuidance: 'பொது வழிகாட்டல் (வாரிய வாரியான விதி அல்ல)',
    statusUser: 'பயனர் குறிப்பு (இந்தச் சாதனத்தில் மட்டும்; அதிகாரப்பூர்வ நிலை அல்ல)',
    tabOverview: 'செயல்முறை வேறுபாடுகள்',
    tabRecords: 'ஆணையப் பதிவுகள்',
    tabChecklist: 'சரிபார்ப்பு & கட்டண ரசீது',
    tabReview: 'திருத்தங்கள் & மதிப்பாய்வு',
    tabGlossary: 'சொற்களஞ்சியம் & பாதுகாப்பு',
    jurisdictionPrompt: 'ஒரு தேர்வு ஆணைய வரம்பைத் தேர்ந்தெடுக்கவும்',
    jurisdictionHelp:
      'வெவ்வேறு வாரியங்களின் விதிகளை ஒன்றாகக் கலக்காதீர்கள். உங்கள் நுழைவுச்சீட்டு அல்லது முடிவு அறிவிப்பில் உள்ள சரியான ஆணையத்தைத் தேர்வுசெய்க.',
    printSummary: 'சுருக்கத்தை அச்சிடு',
    exportJson: 'JSON வரைவை ஏற்றுமதி செய்',
    exportCsv: 'பட்டியல் CSV ஏற்றுமதி செய்',
    resetDraft: 'உள்ளூர் வரைவை அழி',
    languageLabel: 'மொழி',
    fallbackNotice: 'விரிவான ஆவணப் பதிவுகள் மொழிபெயர்ப்பு முடியும் வரை ஆங்கிலத்தில் காட்டப்படுகின்றன.',
    offlineNotice: 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். உள்ளூர் பதிவுகள் மற்றும் உங்கள் வரைவு தொடர்ந்து கிடைக்கும்.',
    retryLabel: 'மீண்டும் முயற்சி செய்',
    loadingLabel: 'பதிவு நிலை சரிபார்க்கப்படுகிறது…',
    errorLabel: 'தகவலைப் புதுப்பிக்க முடியவில்லை. உள்ளூர் நகல் பயன்படுத்தப்படுகிறது.',
    emptyFilterLabel: 'தேர்ந்தெடுத்த வடிகட்டிகளுக்குப் பொருந்தும் பதிவுகள் இல்லை.',
    clearFilters: 'வடிகட்டிகளை நீக்கு',
    privacyNotice:
      'தனியுரிமைப் பாதுகாப்பு: கடவுச்சொல், OTP, ஆதார்/PAN, பதிவு எண் அல்லது வங்கி/UPI விவரங்களை உள்ளிட வேண்டாம்.',
  },
};

export function getMessages(languageCode) {
  const code = normalizeLanguage(languageCode);
  return {
    code,
    isFallbackLocale: code !== 'en',
    t: {
      ...MESSAGES.en,
      ...(MESSAGES[code] || {}),
    },
  };
}
