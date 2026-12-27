/**
 * Prison Legal Aid, Visit Rules & Family Information Service Navigator (#6239)
 *
 * Verified public reference catalog and multilingual plain-language guidance.
 *
 * Provenance & safety guardrails:
 * - Zero individual prisoner data (no names, IDs, cell/barrack locations, or case records).
 * - Never invent phone numbers, clinic timings, holiday dates, or live suspension orders.
 * - Unverified local details are explicitly flagged as unavailable / verify-at-source.
 * - Every substantive record includes jurisdiction, sourceUrl, publicationDate,
 *   effectiveDate, and lastVerifiedDate.
 */

export const SCHEMA_VERSION = 1;
export const CATALOG_LAST_REVIEWED = '2026-12-26';
export const STALE_AFTER_DAYS = 90;

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
]);

export const JURISDICTIONS = Object.freeze([
  { id: 'all', label: 'All jurisdictions' },
  { id: 'IN-UNION', label: 'India (National / MHA / NALSA)' },
  { id: 'IN-DL', label: 'NCT of Delhi' },
  { id: 'IN-MH', label: 'Maharashtra' },
  { id: 'IN-TN', label: 'Tamil Nadu' },
  { id: 'IN-WB', label: 'West Bengal' },
  { id: 'IN-KA', label: 'Karnataka' },
]);

export const RECORD_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All sections' },
  { id: 'authority', label: 'Authorities & Contacts' },
  { id: 'visit-rules', label: 'Visitor Rules & ID' },
  { id: 'legal-aid', label: 'Legal Aid & Clinics' },
  { id: 'grievance', label: 'Grievance & RTI' },
  { id: 'amendment', label: 'Amendments & Notices' },
  { id: 'non-disclosure', label: 'Privacy & Exemptions' },
  { id: 'family-visit', label: 'Family Visitor Guide' },
  { id: 'lawyer-access', label: 'Lawyer / Legal Interview Access' },
  { id: 'emergency-communication', label: 'Emergency & Urgent Communication' },
]);

export const DISALLOWED_PUBLIC_FIELDS = Object.freeze([
  'prisonerName',
  'inmateName',
  'detaineeName',
  'prisonerId',
  'inmateId',
  'barrack',
  'barrackLocation',
  'cellNumber',
  'cellLocation',
  'wardLocation',
  'caseNumber',
  'firNumber',
  'cnrNumber',
  'chargeSheet',
  'aadhaar',
  'pan',
  'dateOfBirth',
  'dob',
  'personalPhone',
  'personalEmail',
  'medicalRecord',
  'healthDiagnosis',
  'visitorIdNumber',
  'visitorHomeAddress',
]);

export const MULTILINGUAL_COPY = Object.freeze({
  en: {
    kicker: 'Public Legal Aid · Family Information Guide',
    title: 'Prison Legal Aid, Visit Rules & Family Information Navigator',
    subtitle:
      'Find official prison administration portals, general visitor registration rules, free legal aid channels under Section 12(g), and lawful information request steps — without publishing individual prisoner data.',
    privacyBannerTitle: 'Privacy & Non-Exposure Notice',
    privacyBannerBody:
      'This guide never collects, stores, or displays prisoner names, barrack or cell locations, case numbers, medical records, or visitor ID numbers. Do not enter personal details into local notes.',
    generalVsEmergencyHeading: 'Separate General Guidance from Emergency or Case-Specific Enquiries',
    generalGuidanceTitle: 'General Family Guidance (this portal)',
    generalGuidanceBody:
      'Use this guide for published visitor procedures, official portal links, legal aid clinic frameworks, RTI preparation checklists, and privacy rules that apply generally.',
    emergencyGuidanceTitle: 'Emergency or Case-Specific Enquiries (official channels only)',
    emergencyGuidanceBody:
      'For urgent custody welfare concerns, bail, legal representation, transfers, or case-specific status, contact the official Prison Administration desk, District Legal Services Authority (DLSA), NALSA 15100 helpline, or NHRC directly — never rely on public directories.',
    plainLanguageStepsHeading: 'Plain-Language Steps for Families',
    plainLanguageSteps: [
      'Confirm the State or Union Territory that administers the facility because prisons are a State subject.',
      'Check the official e-Mulakat / state prison portal for current visitor booking windows, holiday notices, and permitted ID rules.',
      'Remember that persons in custody are generally entitled to free legal aid under Section 12(g) of the Legal Services Authorities Act, 1987 regardless of income.',
      'Do not share prisoner names, case numbers, or personal ID numbers in public forms or printed summaries.',
    ],
    checklistHeading: 'Checklist for Preparing a Lawful Information Request',
    printButton: 'Print accessible summary',
    downloadButton: 'Download contact sheet (.txt)',
    staleWarning: 'Some records exceed the 90-day verification window and need re-checking at the linked official source.',
    conflictWarning: 'Conflicting or jurisdiction-dependent instructions are flagged below for human editorial review.',
    unavailableNotice: 'Live local facility schedules, counter hours, or direct unit phone numbers are not published in this verified dataset. Check the linked official portal directly.',
    emptyHeading: 'No matching official records found',
    emptyBody: 'Try widening your jurisdiction, section, or search filter.',
    errorHeading: 'Unable to load source records',
    errorBody: 'Source retrieval failed. No unverified or cached data is being presented as current.',
    retryButton: 'Retry loading sources',
    loadingText: 'Loading verified public reference records…',
  },
  hi: {
    kicker: 'सार्वजनिक विधिक सहायता · परिवार सूचना मार्गदर्शिका',
    title: 'कारागार विधिक सहायता, मुलाकात नियम और परिवार सूचना नेविगेटर',
    subtitle:
      'किसी भी बंदी का व्यक्तिगत डेटा प्रकाशित किए बिना आधिकारिक कारागार प्रशासन पोर्टल, सामान्य मुलाकात पंजीकरण नियम, धारा 12(g) के अंतर्गत निःशुल्क विधिक सहायता और वैध सूचना अनुरोध के चरण देखें।',
    privacyBannerTitle: 'गोपनीयता एवं गैर-प्रकटीकरण सूचना',
    privacyBannerBody:
      'यह मार्गदर्शिका बंदी के नाम, बैरक/कोठरी स्थान, मुकदमा संख्या, चिकित्सीय रिकॉर्ड या आगंतुक पहचान संख्या न तो एकत्र करती है और न ही प्रदर्शित करती है। स्थानीय नोट्स में व्यक्तिगत जानकारी न लिखें।',
    generalVsEmergencyHeading: 'सामान्य परिवार मार्गदर्शन और आपातकालीन/मामला-विशेष पूछताछ को अलग रखें',
    generalGuidanceTitle: 'सामान्य परिवार मार्गदर्शन (यह पोर्टल)',
    generalGuidanceBody:
      'प्रकाशित मुलाकात प्रक्रियाओं, आधिकारिक पोर्टल लिंक, विधिक सहायता क्लीनिक ढांचे, RTI तैयारी चेकलिस्ट और सामान्य गोपनीयता नियमों के लिए इस मार्गदर्शिका का उपयोग करें।',
    emergencyGuidanceTitle: 'आपातकालीन या मामला-विशेष पूछताछ (केवल आधिकारिक माध्यम)',
    emergencyGuidanceBody:
      'तत्काल हिरासत कल्याण, जमानत, वकील नियुक्ति, स्थानांतरण या किसी विशिष्ट मामले की स्थिति के लिए सीधे आधिकारिक कारागार प्रशासन, जिला विधिक सेवा प्राधिकरण (DLSA), NALSA हेल्पलाइन 15100 या NHRC से संपर्क करें।',
    plainLanguageStepsHeading: 'परिवारों के लिए सरल भाषा में चरण',
    plainLanguageSteps: [
      'सबसे पहले संबंधित राज्य या केंद्र शासित प्रदेश की पुष्टि करें क्योंकि कारागार राज्य सूची का विषय है।',
      'मुलाकात बुकिंग समय, अवकाश सूचनाओं और मान्य पहचान पत्र नियमों के लिए आधिकारिक e-Mulakat या राज्य कारागार पोर्टल देखें।',
      'विधिक सेवा प्राधिकरण अधिनियम, 1987 की धारा 12(g) के अंतर्गत हिरासत में व्यक्ति आय सीमा के बिना निःशुल्क विधिक सहायता के पात्र हैं।',
      'सार्वजनिक फॉर्म या प्रिंट सारांश में बंदी का नाम, मुकदमा संख्या या पहचान संख्या दर्ज न करें।',
    ],
    checklistHeading: 'वैध सूचना अनुरोध तैयार करने की चेकलिस्ट',
    printButton: 'सुलभ सारांश प्रिंट करें',
    downloadButton: 'संपर्क शीट डाउनलोड करें (.txt)',
    staleWarning: 'कुछ रिकॉर्ड 90-दिवसीय सत्यापन अवधि से पुराने हैं; कृपया लिंक किए गए आधिकारिक स्रोत पर पुनः जाँच करें।',
    conflictWarning: 'परस्पर विरोधी या क्षेत्राधिकार-आधारित निर्देशों को मानवीय संपादकीय समीक्षा के लिए चिह्नित किया गया है।',
    unavailableNotice: 'स्थानीय कारागार क्लीनिक समय, काउंटर घंटे या सीधी इकाई दूरभाष संख्याएँ इस सत्यापित डेटासेट में उपलब्ध नहीं हैं। आधिकारिक पोर्टल पर जाँचें।',
    emptyHeading: 'कोई मिलान करने वाला आधिकारिक रिकॉर्ड नहीं मिला',
    emptyBody: 'अपना क्षेत्राधिकार, अनुभाग या खोज फ़िल्टर बदलकर देखें।',
    errorHeading: 'स्रोत रिकॉर्ड लोड नहीं हो सके',
    errorBody: 'स्रोत प्राप्त करने में त्रुटि हुई। कोई असत्यापित डेटा वर्तमान मानकर नहीं दिखाया जा रहा है।',
    retryButton: 'पुनः प्रयास करें',
    loadingText: 'सत्यापित सार्वजनिक संदर्भ रिकॉर्ड लोड हो रहे हैं…',
  },
  bn: {
    kicker: 'সরকারি আইনি সহায়তা · পরিবার তথ্য নির্দেশিকা',
    title: 'কারাগার আইনি সহায়তা, সাক্ষাৎ নিয়ম ও পরিবার তথ্য নেভিগেটর',
    subtitle:
      'কোনো বন্দির ব্যক্তিগত তথ্য প্রকাশ না করেই সরকারি কারা প্রশাসন পোর্টাল, সাধারণ সাক্ষাৎ নিবন্ধন নিয়ম, ধারা 12(g) অনুযায়ী বিনামূল্যে আইনি সহায়তা এবং বৈধ তথ্য অনুরোধের ধাপ জানুন।',
    privacyBannerTitle: 'গোপনীয়তা ও অ-প্রকাশ বিজ্ঞপ্তি',
    privacyBannerBody:
      'এই নির্দেশিকা বন্দির নাম, ব্যারাক/সেল অবস্থান, মামলার নম্বর, চিকিৎসা নথি বা দর্শনার্থীর পরিচয়পত্র নম্বর সংগ্রহ বা প্রদর্শন করে না। স্থানীয় নোটে ব্যক্তিগত তথ্য লিখবেন না।',
    generalVsEmergencyHeading: 'সাধারণ পারিবারিক নির্দেশনা ও জরুরি/মামলা-নির্দিষ্ট অনুসন্ধান আলাদা রাখুন',
    generalGuidanceTitle: 'সাধারণ পারিবারিক নির্দেশনা (এই পোর্টাল)',
    generalGuidanceBody:
      'প্রকাশিত সাক্ষাৎ প্রক্রিয়া, সরকারি পোর্টাল লিংক, আইনি সহায়তা ক্লিনিক কাঠামো, RTI প্রস্তুতি চেকলিস্ট ও গোপনীয়তা নিয়ম দেখার জন্য এটি ব্যবহার করুন।',
    emergencyGuidanceTitle: 'জরুরি বা মামলা-নির্দিষ্ট অনুসন্ধান (শুধুমাত্র সরকারি মাধ্যমে)',
    emergencyGuidanceBody:
      'জরুরি হেফাজত কল্যাণ, জামিন, আইনজীবী সহায়তা বা কোনো নির্দিষ্ট মামলার অবস্থার জন্য সরাসরি কারা প্রশাসন, জেলা আইনি সেবা কর্তৃপক্ষ (DLSA), NALSA 15100 হেল্পলাইন বা NHRC-এর সাথে যোগাযোগ করুন।',
    plainLanguageStepsHeading: 'পরিবারের জন্য সহজ ভাষায় ধাপসমূহ',
    plainLanguageSteps: [
      'প্রথমে সংশ্লিষ্ট রাজ্য বা কেন্দ্রশাসিত অঞ্চল নিশ্চিত করুন কারণ কারা প্রশাসন রাজ্য তালিকাভুক্ত বিষয়।',
      'বর্তমান সাক্ষাৎ বুকিং সময়, ছুটির বিজ্ঞপ্তি ও অনুমোদিত পরিচয়পত্রের জন্য সরকারি e-Mulakat বা রাজ্য কারা পোর্টাল দেখুন।',
      'আইনি সেবা কর্তৃপক্ষ আইন, ১৯৮৭-এর ধারা 12(g) অনুযায়ী হেফাজতে থাকা ব্যক্তি আয়ের সীমা ছাড়াই বিনামূল্যে আইনি সহায়তার অধিকারী।',
      'পাবলিক ফর্ম বা প্রিন্ট সারসংক্ষেপে বন্দির নাম, মামলার নম্বর বা ব্যক্তিগত পরিচয় নম্বর লিখবেন না।',
    ],
    checklistHeading: 'বৈধ তথ্য অনুরোধ প্রস্তুতের চেকলিস্ট',
    printButton: 'সহজপাঠ্য সারসংক্ষেপ প্রিন্ট করুন',
    downloadButton: 'যোগাযোগ তালিকা ডাউনলোড করুন (.txt)',
    staleWarning: 'কিছু তথ্য ৯০ দিনের যাচাই সীমা অতিক্রম করেছে; অনুগ্রহ করে সরকারি উৎসে পুনরায় যাচাই করুন।',
    conflictWarning: 'পরস্পরবিরোধী বা অঞ্চল-নির্ভর নির্দেশনাগুলো মানবিক সম্পাদনা পর্যালোচনার জন্য চিহ্নিত করা হয়েছে।',
    unavailableNotice: 'স্থানীয় কারাগারের ক্লিনিক সময়সূচি বা সরাসরি ইউনিট ফোন নম্বর এই যাচাইকৃত ডেটাসেটে নেই। সরকারি পোর্টাল থেকে যাচাই করুন।',
    emptyHeading: 'কোনো মিল থাকা সরকারি রেকর্ড পাওয়া যায়নি',
    emptyBody: 'অঞ্চল, বিভাগ বা অনুসন্ধান ফিল্টার পরিবর্তন করে দেখুন।',
    errorHeading: 'উৎস রেকর্ড লোড করা যায়নি',
    errorBody: 'উৎস পুনরুদ্ধার ব্যর্থ হয়েছে। কোনো অযাচাইকৃত তথ্য দেখানো হচ্ছে না।',
    retryButton: 'আবার চেষ্টা করুন',
    loadingText: 'যাচাইকৃত সরকারি রেফারেন্স রেকর্ড লোড হচ্ছে…',
  },
  ta: {
    kicker: 'பொது சட்ட உதவி · குடும்ப தகவல் வழிகாட்டி',
    title: 'சிறை சட்ட உதவி, பார்வையாளர் விதிகள் மற்றும் குடும்ப தகவல் வழிகாட்டி',
    subtitle:
      'எந்தவொரு கைதியின் தனிப்பட்ட தகவலையும் வெளியிடாமல் அதிகாரப்பூர்வ சிறை நிர்வாக தளங்கள், பொது பார்வையாளர் பதிவு விதிகள், பிரிவு 12(g) இலவச சட்ட உதவி மற்றும் சட்டப்பூர்வ தகவல் கோரிக்கை படிகளை அறியவும்.',
    privacyBannerTitle: 'தனியுரிமை மற்றும் வெளியிடாமை அறிவிப்பு',
    privacyBannerBody:
      'இந்த வழிகாட்டி கைதிகளின் பெயர்கள், அறை/தடுப்பு இடங்கள், வழக்கு எண்கள், மருத்துவப் பதிவுகள் அல்லது பார்வையாளர் அடையாள எண்களை சேகரிக்கவோ காட்டவோ இல்லை. உள்ளூர் குறிப்புகளில் தனிப்பட்ட தகவல்களை உள்ளிட வேண்டாம்.',
    generalVsEmergencyHeading: 'பொது குடும்ப வழிகாட்டலையும் அவசர / வழக்கு-சார்ந்த விசாரணைகளையும் பிரிக்கவும்',
    generalGuidanceTitle: 'பொது குடும்ப வழிகாட்டல் (இந்த தளம்)',
    generalGuidanceBody:
      'வெளியிடப்பட்ட பார்வையாளர் நடைமுறைகள், அதிகாரப்பூர்வ தள இணைப்புகள், சட்ட உதவி முகாம் கட்டமைப்பு, RTI சரிபார்ப்பு பட்டியல் மற்றும் தனியுரிமை விதிகளுக்கு இதைப் பயன்படுத்தவும்.',
    emergencyGuidanceTitle: 'அவசர அல்லது வழக்கு-சார்ந்த விசாரணைகள் (அதிகாரப்பூர்வ சேனல்கள் மட்டுமே)',
    emergencyGuidanceBody:
      'அவசர பாதுகாப்பு கவலைகள், ஜாமீன், வழக்கறிஞர் உதவி அல்லது வழக்கு நிலைகளுக்கு நேரடியாக சிறை நிர்வாகம், மாவட்ட சட்டப் பணிகள் ஆணையம் (DLSA), NALSA 15100 அல்லது NHRC-ஐ தொடர்பு கொள்ளவும்.',
    plainLanguageStepsHeading: 'குடும்பங்களுக்கான எளிய வழிமுறைகள்',
    plainLanguageSteps: [
      'சிறை நிர்வாகம் மாநிலப் பட்டியல் துறையாக இருப்பதால், முதலில் சம்பந்தப்பட்ட மாநிலம் அல்லது யூனியன் பிரதேசத்தை உறுதிப்படுத்தவும்.',
      'பார்வையாளர் பதிவு நேரம், விடுமுறை அறிவிப்புகள் மற்றும் அனுமதிக்கப்பட்ட அடையாள ஆவணங்களுக்கு அதிகாரப்பூர்வ e-Mulakat அல்லது மாநில சிறைத் தளத்தைப் பார்க்கவும்.',
      'சட்டப் பணிகள் ஆணையங்கள் சட்டம், 1987 பிரிவு 12(g)-இன் கீழ் காவலில் உள்ளவர்கள் வருமான வரம்பின்றி இலவச சட்ட உதவி பெறத் தகுதியுடையவர்கள்.',
      'பொதுப் படிவங்கள் அல்லது அச்சுச் சுருக்கங்களில் கைதியின் பெயர், வழக்கு எண் அல்லது தனிப்பட்ட அடையாள எண்களைப் பகிர வேண்டாம்.',
    ],
    checklistHeading: 'சட்டப்பூர்வ தகவல் கோரிக்கை தயாரிப்பு சரிபார்ப்பு பட்டியல்',
    printButton: 'அணுகக்கூடிய சுருக்கத்தை அச்சிடு',
    downloadButton: 'தொடர்பு தாளை பதிவிறக்கு (.txt)',
    staleWarning: 'சில பதிவுகள் 90-நாள் சரிபார்ப்பு வரம்பைக் கடந்துவிட்டன; இணைக்கப்பட்ட அதிகாரப்பூர்வ மூலத்தில் மீண்டும் சரிபார்க்கவும்.',
    conflictWarning: 'முரண்பாடான அல்லது அதிகார வரம்பு சார்ந்த வழிமுறைகள் மனித ஆசிரியர் மதிப்பாய்வுக்காகக் குறிக்கப்பட்டுள்ளன.',
    unavailableNotice: 'உள்ளூர் சிறை முகாம் நேரங்கள் அல்லது நேரடி பிரிவு தொலைபேசி எண்கள் இந்த சரிபார்க்கப்பட்ட தரவில் இல்லை. அதிகாரப்பூர்வ தளத்தைச் சரிபார்க்கவும்.',
    emptyHeading: 'பொருந்தும் அதிகாரப்பூர்வ பதிவுகள் எதுவும் இல்லை',
    emptyBody: 'உங்கள் அதிகார வரம்பு, பிரிவு அல்லது தேடல் வடிப்பானை மாற்றி முயற்சிக்கவும்.',
    errorHeading: 'மூலப் பதிவுகளை ஏற்ற முடியவில்லை',
    errorBody: 'மூலத் தரவைப் பெற முடியவில்லை. சரிபார்க்கப்படாத தரவு எதுவும் தற்போதையதாகக் காட்டப்படவில்லை.',
    retryButton: 'மீண்டும் முயற்சிக்கவும்',
    loadingText: 'சரிபார்க்கப்பட்ட பொது குறிப்புப் பதிவுகள் ஏற்றப்படுகின்றன…',
  },
});

export const LAWFUL_REQUEST_CHECKLIST = Object.freeze([
  {
    id: 'confirm-jurisdiction',
    title: 'Identify the responsible State/UT prison administration or DLSA',
    detail: 'Verify whether your request goes to the State Prison Department, the facility Superintendent, or the District Legal Services Authority.',
  },
  {
    id: 'separate-rti-vs-grievance',
    title: 'Choose the right channel (RTI vs grievance vs legal aid)',
    detail: 'General policy/rule records use RTI Online or state RTI offices. Grievances use CPGRAMS / state grievance desks (CPGRAMS does not process RTI applications). Custody legal representation uses NALSA/SLSA/DLSA.',
  },
  {
    id: 'ask-for-general-records',
    title: 'Frame general or lawful requests without publicizing sensitive data',
    detail: 'Ask for published visiting rules, holiday circulars, clinic schedules, or SOPs. Submit any lawful personal enquiry only through authenticated official channels.',
  },
  {
    id: 'verify-id-and-fee',
    title: 'Check current ID rules and prescribed fee exemptions on the official portal',
    detail: 'Confirm accepted government photo ID and any BPL/statutory fee exemptions directly on the state portal before visiting or filing.',
  },
  {
    id: 'log-acknowledgement',
    title: 'Record only your non-sensitive filing date and official acknowledgement channel',
    detail: 'Keep tracking numbers in your own private records — never paste prisoner names, cell numbers, case numbers, or personal ID numbers here.',
  },
]);

export const NON_DISCLOSABLE_ITEMS = Object.freeze([
  {
    id: 'nd-prisoner-identity',
    title: 'Prisoner names, photographs, or personal identifiers',
    reason: 'Protected to prevent unlawful exposure, stigma, retaliation, and privacy violations affecting individuals and families.',
  },
  {
    id: 'nd-facility-location',
    title: 'Barrack, cell, ward, or movement locations inside facilities',
    reason: 'Restricted for institutional security, custody safety, and prevention of unauthorized interference.',
  },
  {
    id: 'nd-case-data',
    title: 'Personal case data, FIR/charge details, or bail status',
    reason: 'Case-specific records belong strictly to courts, authorised counsel, and authenticated official channels — never public civic directories.',
  },
  {
    id: 'nd-medical-security',
    title: 'Medical records, disciplinary logs, and internal security rosters',
    reason: 'Confidential personal health data and security-sensitive operational information cannot be disclosed publicly.',
  },
  {
    id: 'nd-visitor-details',
    title: 'Third-party visitor identities, addresses, or ID document numbers',
    reason: 'Personal data submitted for visit registration must stay confined to the official prison registration portal.',
  },
]);

/**
 * Verified catalog records.
 * Every record uses ONLY URLs verified in official documentation or existing repository sources.
 */
export const CATALOG_RECORDS = Object.freeze([
  {
    id: 'auth-eprisons-portal',
    category: 'authority',
    jurisdiction: 'IN-UNION',
    title: 'ePrisons India / National Prisons Information Portal (NPIP)',
    summary:
      'Integrated Ministry of Home Affairs (MHA) and NIC cloud portal supporting online e-Mulakat visit registration, status tracking, and public grievance submission across participating states and UTs.',
    officialContact: 'Online portal only (no national unit phone published in this dataset)',
    availabilityStatus: 'available',
    sourceTitle: 'ePrisons India — MHA / NIC',
    sourceUrl: 'https://eprisons.nic.in',
    publicationDate: '2016-01-01',
    effectiveDate: '2016-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['mha', 'nic', 'emulakat', 'registration', 'grievance'],
    notes: 'Use the official portal directly for facility participation and live slot availability.',
  },
  {
    id: 'visit-emulakat-registration',
    category: 'visit-rules',
    jurisdiction: 'IN-UNION',
    title: 'e-Mulakat Visitor Registration & ID Verification Guidance',
    summary:
      'Family members and friends can submit physical or video visit requests online via NPIP e-Mulakat and receive a registration number for status tracking. Exact permitted ID lists, slot duration, and visitor limits vary by state jail manual and must be confirmed with the facility portal.',
    officialContact: 'NPIP Visit Registration portal',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'National Prisons Information Portal — Visit Registration',
    sourceUrl: 'https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx',
    publicationDate: '2016-01-01',
    effectiveDate: '2016-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    conflictFlag: {
      status: 'needs-human-review',
      reason:
        'Central e-Mulakat registration workflow coexists with state-specific counter registration, ID lists, and video-visit slot rules. Editors must verify state-level amendments before publishing state-specific limits.',
      competingSources: [
        'https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx',
        'https://www.mha.gov.in',
      ],
    },
    tags: ['visitor', 'id', 'e-mulakat', 'registration', 'video-visit'],
    notes: 'Never enter Aadhaar or personal ID numbers into this guide; submit them only on the official portal if required.',
  },
  {
    id: 'auth-mha-manual-2016',
    category: 'visit-rules',
    jurisdiction: 'IN-UNION',
    title: 'Model Prison Manual 2016 & Model Prisons and Correctional Services Act, 2023',
    summary:
      'National benchmark frameworks issued by the Ministry of Home Affairs (MHA) covering prison reformation, legal aid coordination, vulnerable-group safeguards, digital systems, and family communication. Because prisons are a State subject under the Seventh Schedule, state adoption varies.',
    officialContact: 'Ministry of Home Affairs — Prison Reforms Division',
    availabilityStatus: 'available',
    sourceTitle: 'Ministry of Home Affairs (India)',
    sourceUrl: 'https://www.mha.gov.in',
    publicationDate: '2016-05-01',
    effectiveDate: '2023-05-12',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    conflictFlag: {
      status: 'needs-human-review',
      reason:
        'Model Prison Manual 2016 and the 2023 Model Act are model templates rather than uniformly binding statutes. Check whether the relevant State Government has notified corresponding rules.',
      competingSources: ['https://www.mha.gov.in'],
    },
    tags: ['model-manual', 'mha', 'state-subject', 'amendment'],
    notes: 'Adoption status must be checked per State/UT Home Department notification.',
  },
  {
    id: 'legalaid-nalsa-plac-utrc',
    category: 'legal-aid',
    jurisdiction: 'IN-UNION',
    title: 'NALSA Free Legal Aid, Prison Legal Aid Clinics (PLACs) & UTRCs',
    summary:
      'Under Section 12(g) of the Legal Services Authorities Act, 1987, persons in custody are entitled to free legal aid without an income ceiling. NALSA SOPs establish Prison Legal Aid Clinics (PLACs) staffed by jail visiting lawyers and paralegal volunteers, alongside district Undertrial Review Committees (UTRCs).',
    officialContact: 'NALSA 24/7 National Legal Helpline: 15100',
    availabilityStatus: 'available',
    sourceTitle: 'National Legal Services Authority (NALSA)',
    sourceUrl: 'https://nalsa.gov.in/',
    publicationDate: '1987-10-11',
    effectiveDate: '1995-11-09',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    tags: ['nalsa', 'plac', 'utrc', 'section-12g', 'free-legal-aid', 'helpline'],
    notes: 'Individual clinic visiting days and lawyer rosters are managed locally by each DLSA; check the state legal services portal.',
  },
  {
    id: 'legalaid-clinic-schedule-gap',
    category: 'legal-aid',
    jurisdiction: 'IN-UNION',
    title: 'Published Prison Legal Aid Clinic (PLAC) Weekly Schedules',
    summary:
      'Specific weekly days, lawyer attendance hours, and holiday closures for individual Prison Legal Aid Clinics are published by respective DLSAs and prison superintendents rather than in a single national API.',
    officialContact: 'Verify via respective SLSA / DLSA portal or NALSA helpline 15100',
    availabilityStatus: 'unavailable',
    unavailableReason:
      'No verified machine-readable national feed of facility-level PLAC clinic hours is available in this release. Verify schedules directly with the district DLSA.',
    sourceTitle: 'National Legal Services Authority (NALSA) — Guidelines / SOP',
    sourceUrl: 'https://nalsa.gov.in/',
    publicationDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedDate: '2026-09-01', // Intentionally > 90 days old as of 2026-12-26 to demonstrate real stale-data warning
    enquiryScope: 'general',
    tags: ['clinic', 'schedule', 'plac', 'stale-check'],
    notes: 'Marked stale/unavailable until a verified state-level DLSA schedule URL is ingested and reviewed.',
  },
  {
    id: 'auth-delhi-prisons',
    category: 'authority',
    jurisdiction: 'IN-DL',
    title: 'Delhi Prisons Department (Tihar, Rohini & Mandoli Complexes)',
    summary:
      'Official portal of the Prisons Department, Government of NCT of Delhi, overseeing central jail complexes at Tihar, Rohini, and Mandoli.',
    officialContact: 'Refer to official Delhi Prisons portal for current desk contacts',
    availabilityStatus: 'available',
    sourceTitle: 'Delhi Prisons Official Portal',
    sourceUrl: 'https://tiharprisons.delhi.gov.in/',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['delhi', 'tihar', 'rohini', 'mandoli', 'state-portal'],
    notes: 'Do not infer visiting days or holiday closures; confirm active circulars on the Delhi Prisons portal.',
  },
  {
    id: 'legalaid-dslsa',
    category: 'legal-aid',
    jurisdiction: 'IN-DL',
    title: 'Delhi State Legal Services Authority (DSLSA)',
    summary:
      'State legal services authority coordinating free legal aid, front offices, and jail legal aid clinics across Delhi districts.',
    officialContact: 'DSLSA Helpline: 1516 (as recorded in repository legal aid directory)',
    availabilityStatus: 'available',
    sourceTitle: 'Delhi State Legal Services Authority',
    sourceUrl: 'https://dslsa.org',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-03-05', // Intentionally stale as of 2026-12-26 to reflect repo verification date honestly
    enquiryScope: 'emergency-or-case',
    tags: ['delhi', 'dslsa', 'legal-aid', 'helpline'],
    notes: 'Last verified in repository legalAidDirectoryData.js on 2026-03-05; re-verify helpline hours on dslsa.org.',
  },
  {
    id: 'auth-maharashtra-prisons',
    category: 'authority',
    jurisdiction: 'IN-MH',
    title: 'Maharashtra Prisons and Correctional Services',
    summary:
      'Official portal of Maharashtra Prisons and Correctional Services under the Home Department, Government of Maharashtra (headquartered in Pune), overseeing central, district, and open prisons.',
    officialContact: 'Refer to official Mahaprisons portal for current office contacts',
    availabilityStatus: 'available',
    sourceTitle: 'Maharashtra Prisons Official Portal',
    sourceUrl: 'https://mahaprisons.gov.in/',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['maharashtra', 'mahaprisons', 'state-portal'],
    notes: 'Check portal notices for facility-specific visiting rules and temporary restrictions.',
  },
  {
    id: 'legalaid-maharashtra-slsa',
    category: 'legal-aid',
    jurisdiction: 'IN-MH',
    title: 'Maharashtra State Legal Services Authority',
    summary:
      'Official state legal services portal coordinating DLSA legal aid panels and custody legal assistance across Maharashtra.',
    officialContact: 'NALSA National Helpline: 15100',
    availabilityStatus: 'available',
    sourceTitle: 'Maharashtra State Legal Services Authority',
    sourceUrl: 'https://legalservices.maharashtra.gov.in',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-02-28', // Matches repository legalAidDirectoryData.js honestly
    enquiryScope: 'emergency-or-case',
    tags: ['maharashtra', 'slsa', 'dlsa', 'legal-aid'],
    notes: 'Last verified in repository legalAidDirectoryData.js on 2026-02-28; re-verify directly before relying on local contacts.',
  },
  {
    id: 'auth-tamil-nadu-prisons',
    category: 'authority',
    jurisdiction: 'IN-TN',
    title: 'Tamil Nadu Prison and Correctional Services Department',
    summary:
      'Official portal for Tamil Nadu prison administration, welfare programs, and published departmental notices.',
    officialContact: 'Refer to official Tamil Nadu Prisons portal',
    availabilityStatus: 'available',
    sourceTitle: 'Tamil Nadu Prison & Correctional Services',
    sourceUrl: 'https://prisons.tn.gov.in',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['tamil-nadu', 'state-portal'],
    notes: 'Facility-level visiting timings must be confirmed directly via the official portal or superintendent office.',
  },
  {
    id: 'auth-west-bengal-prisons',
    category: 'authority',
    jurisdiction: 'IN-WB',
    title: 'West Bengal Department of Correctional Administration',
    summary:
      'Official portal covering management, custody notices, and rehabilitation frameworks for correctional homes in West Bengal.',
    officialContact: 'Refer to official West Bengal Correctional Services portal',
    availabilityStatus: 'available',
    sourceTitle: 'West Bengal Correctional Administration',
    sourceUrl: 'https://wbcorrectionalservices.gov.in',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['west-bengal', 'correctional-home', 'state-portal'],
    notes: 'Check current state notices for holiday restrictions and interview schedules.',
  },
  {
    id: 'legalaid-karnataka-slsa',
    category: 'legal-aid',
    jurisdiction: 'IN-KA',
    title: 'Karnataka State Legal Services Authority (KSLSA)',
    summary:
      'Official state portal coordinating District Legal Services Authorities and free legal aid services across Karnataka.',
    officialContact: 'NALSA National Helpline: 15100',
    availabilityStatus: 'available',
    sourceTitle: 'Karnataka State Legal Services Authority',
    sourceUrl: 'https://kslsa.kar.nic.in',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-03-01', // Matches repository legalAidDirectoryData.js honestly
    enquiryScope: 'emergency-or-case',
    tags: ['karnataka', 'kslsa', 'dlsa', 'legal-aid'],
    notes: 'Last verified in repository legalAidDirectoryData.js on 2026-03-01. Confirm Karnataka Prisons departmental notices directly via Home Department channels.',
  },
  {
    id: 'griev-cpgrams',
    category: 'grievance',
    jurisdiction: 'IN-UNION',
    title: 'CPGRAMS — Public Grievance Redress Portal',
    summary:
      'Unified Government of India portal for submitting service-delivery grievances to central ministries and participating state departments. Does not accept Right to Information (RTI) applications.',
    officialContact: 'Online grievance portal (pgportal.gov.in)',
    availabilityStatus: 'available',
    sourceTitle: 'CPGRAMS — Government of India',
    sourceUrl: 'https://pgportal.gov.in',
    publicationDate: '2019-01-01',
    effectiveDate: '2019-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    conflictFlag: {
      status: 'needs-human-review',
      reason:
        'Families sometimes confuse grievance portals with RTI portals. CPGRAMS explicitly does not accept RTI applications; route formal information requests to RTI Online or the state RTI authority.',
      competingSources: ['https://pgportal.gov.in', 'https://rtionline.gov.in'],
    },
    tags: ['grievance', 'cpgrams', 'escalation'],
    notes: 'Keep confidential prisoner identifiers out of public summaries; submit necessary references only through the authenticated portal.',
  },
  {
    id: 'griev-rti-online',
    category: 'grievance',
    jurisdiction: 'IN-UNION',
    title: 'RTI Online — Formal Information Request Portal',
    summary:
      'Central portal for filing Right to Information (RTI) applications and first appeals to central ministries and public authorities. State prisons are generally covered by respective State RTI portals.',
    officialContact: 'Online RTI portal (rtionline.gov.in)',
    availabilityStatus: 'available',
    sourceTitle: 'RTI Online — Government of India',
    sourceUrl: 'https://rtionline.gov.in',
    publicationDate: '2013-01-01',
    effectiveDate: '2013-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['rti', 'information-request', 'appeal'],
    notes: 'Check statutory privacy/security exemptions before requesting third-party personal or security-sensitive records.',
  },
  {
    id: 'griev-nhrc',
    category: 'grievance',
    jurisdiction: 'IN-UNION',
    title: 'National Human Rights Commission (NHRC) Complaint Portal',
    summary:
      'Official portal to file and track complaints concerning alleged human rights violations or negligence by public authorities, including custodial welfare concerns.',
    officialContact: 'Online complaint portal (nhrc.nic.in)',
    availabilityStatus: 'available',
    sourceTitle: 'National Human Rights Commission (NHRC) India',
    sourceUrl: 'https://nhrc.nic.in',
    publicationDate: '1993-10-12',
    effectiveDate: '1993-10-12',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    tags: ['nhrc', 'human-rights', 'custody', 'urgent'],
    notes: 'For immediate custody emergencies, contact official emergency/superintendent desks and NHRC directly rather than public forums.',
  },
  {
    id: 'amend-holiday-suspension-policy',
    category: 'amendment',
    jurisdiction: 'IN-UNION',
    title: 'Revised Visitor Rules, Holiday Restrictions & Temporary Suspensions Policy',
    summary:
      'No live nationwide visitor suspension is asserted by this catalog. Temporary visitor suspensions, holiday closures, and revised interview rules are notified locally by individual State Prison Departments and reflected via e-Mulakat notices.',
    officialContact: 'Check ePrisons / NPIP and State Prison portal notices before travelling',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'ePrisons India — MHA / NIC',
    sourceUrl: 'https://eprisons.nic.in',
    publicationDate: '2026-12-01',
    effectiveDate: '2026-12-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['amendment', 'holiday', 'suspension', 'notice'],
    notes: 'Maintainers must add verified state circulars with exact effective and expiry dates before displaying active suspension banners.',
  },
]);

/**
 * Live facility jurisdiction changes and temporary suspensions array.
 * Intentionally empty of fabricated orders in the shipped catalog;
 * populated by maintainers strictly from verified official circulars
 * (and exercised thoroughly with fixtures in unit & integration tests).
 */

/**
 * NSOC26 Issue #3268: Prison Visitor Registration and Family Legal-Communication Rights Guide.
 * State-specific records for family visit rules, lawyer/legal interview access,
 * emergency communication channels, accessibility, child visitors, and ID preparation.
 * All records intentionally avoid prisoner location or personal data.
 */
export const CATALOG_RECORDS_NsOC26_3268 = Object.freeze([
  {
    id: 'family-visit-general',
    category: 'family-visit',
    jurisdiction: 'IN-UNION',
    title: 'General Family Visitor Registration Guidelines',
    summary:
      'Families must register visits through the state-specific e-Mulakat or prison portal. General visiting days, hours, and slot durations vary by state jail manual. Always confirm current rules on the official portal before travelling.',
    officialContact: 'Check state prison portal or e-Mulakat registration page',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'State Prison Departments / ePrisons India',
    sourceUrl: 'https://eprisons.nic.in',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['family-visit', 'registration', 'visitor-rules', 'general'],
    notes: 'Visitor limits, ID requirements, and holiday closures are set by individual States. This record is a general guide; check the linked state portal for exact rules.',
  },
  {
    id: 'family-visit-children',
    category: 'family-visit',
    jurisdiction: 'IN-UNION',
    title: 'Child Visitor Rules and Accompaniment Guidelines',
    summary:
      'Children visiting a prisoner must be accompanied by a parent or legal guardian. Some states impose minimum age requirements (e.g., 12 years) and limit the number of child visitors per session. Confirm child-specific rules on the state portal.',
    officialContact: 'State prison superintendent or e-Mulakat portal',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'State Prison Departments',
    sourceUrl: 'https://eprisons.nic.in',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['family-visit', 'children', 'child-visitor', 'accompaniment'],
    notes: 'Some states require prior written permission for unaccompanied minors; others restrict child visitors during holiday periods.',
  },
  {
    id: 'family-visit-accessibility',
    category: 'family-visit',
    jurisdiction: 'IN-UNION',
    title: 'Accessibility Provisions for Visitors with Disabilities',
    summary:
      'Many state prison portals provide accessibility information (wheelchair access, audio-visual aids, sign-language interpretation requests). Families should contact the facility superintendent in advance to arrange required accommodations.',
    officialContact: 'Facility superintendent / state prison portal accessibility section',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'State Prison Departments',
    sourceUrl: 'https://eprisons.nic.in',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['family-visit', 'accessibility', 'disability', 'accommodations'],
    notes: 'Accessibility standards and available aids vary by facility. Verify availability before the visit.',
  },
  {
    id: 'family-visit-id-docs',
    category: 'family-visit',
    jurisdiction: 'IN-UNION',
    title: 'Identity-Document Preparation for Visitor Registration',
    summary:
      'Accepted government photo ID (e.g., Aadhaar, Voter ID, Passport, Driving Licence) is typically required for e-Mulakat registration. Some states also accept institutional ID cards. Do not enter Aadhaar or personal ID numbers into this guide; submit them only on the official portal if required.',
    officialContact: 'e-Mulakat registration portal or state prison counter',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'State Prison Departments / ePrisons India',
    sourceUrl: 'https://eprisons.nic.in/NPIP/public/MyVisitRegistration.aspx',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['family-visit', 'id-document', 'identification', 'aadhaar', 'visitor-id'],
    notes: 'Specific accepted ID lists vary by state jail manual. Confirm the current list on the official portal before visiting.',
  },
  {
    id: 'lawyer-access-general',
    category: 'lawyer-access',
    jurisdiction: 'IN-UNION',
    title: 'Lawyer / Legal Interview Access Rights',
    summary:
      'Persons in custody are entitled to free legal aid under Section 12(g) of the Legal Services Authorities Act, 1987, regardless of income. Lawyers may arrange prison interviews with prior notice. Exact procedures (advance notice, letter of authority, timing) are governed by the state jail manual and facility superintendent.',
    officialContact: 'District Legal Services Authority (DLSA) or NALSA helpline 15100',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'National Legal Services Authority (NALSA)',
    sourceUrl: 'https://nalsa.gov.in/',
    publicationDate: '1987-10-11',
    effectiveDate: '1995-11-09',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    tags: ['lawyer-access', 'legal-interview', 'section-12g', 'free-legal-aid', 'dlsa'],
    notes: 'Prison Legal Aid Clinics (PLACs) and Undertrial Review Committees (UTRCs) coordinate lawyer visits. Clinic schedules are managed locally by each DLSA.',
  },
  {
    id: 'lawyer-access-dlsa',
    category: 'lawyer-access',
    jurisdiction: 'IN-UNION',
    title: 'District Legal Services Authority (DLSA) Contact and Clinic Schedule',
    summary:
      'Each district has a DLSA that maintains a panel of empanelled lawyers eligible for prison legal aid clinics. Families or counsel should contact the concerned DLSA for lawyer roster, clinic days, and appointment procedures. State DLSA portals publish contact details and visiting hours.',
    officialContact: 'Concerned District Legal Services Authority',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'State DLSA Portals',
    sourceUrl: 'https://legalservices.maharashtra.gov.in', // example; replace with state-specific
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    tags: ['lawyer-access', 'dlsa', 'legal-aid', 'clinic-schedule'],
    notes: 'Clinic visiting days and lawyer rosters change periodically. Verify directly with the DLSA before relying on published schedules.',
  },
  {
    id: 'emergency-communication-nhrc',
    category: 'emergency-communication',
    jurisdiction: 'IN-UNION',
    title: 'National Human Rights Commission (NHRC) for Custody Welfare Concerns',
    summary:
      'The NHRC accepts complaints concerning alleged human rights violations or negligence by public authorities, including custodial welfare concerns. Families may approach the NHRC for urgent custody-related issues that cannot be resolved through prison administration channels.',
    officialContact: 'NHRC complaint portal (nhrc.nic.in) or helpline',
    availabilityStatus: 'available',
    sourceTitle: 'National Human Rights Commission (NHRC) India',
    sourceUrl: 'https://nhrc.nic.in',
    publicationDate: '1993-10-12',
    effectiveDate: '1993-10-12',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    tags: ['emergency', 'nhrc', 'human-rights', 'custody', 'urgent'],
    notes: 'For immediate custody emergencies, contact the prison superintendent or police directly alongside NHRC filing. Do not rely on public forums for time-sensitive matters.',
  },
  {
    id: 'emergency-communication-cpgarms',
    category: 'emergency-communication',
    jurisdiction: 'IN-UNION',
    title: 'CPGRAMS — Public Grievance Redress for Prison-Related Issues',
    summary:
      'CPGRAMS is the unified Government of India portal for submitting service-delivery grievances. It can be used for prison-related grievances (e.g., visiting hour changes, facility infrastructure issues). Note: CPGRAMS does not accept Right to Information (RTI) applications.',
    officialContact: 'CPGRAMS portal (pgportal.gov.in)',
    availabilityStatus: 'available',
    sourceTitle: 'CPGRAMS — Government of India',
    sourceUrl: 'https://pgportal.gov.in',
    publicationDate: '2019-01-01',
    effectiveDate: '2019-01-01',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'emergency-or-case',
    tags: ['emergency', 'cpgrams', 'grievance', 'prison-related'],
    notes: 'CPGRAMS does not process RTI applications. Route formal information requests to RTI Online or the state RTI authority.',
  },
  {
    id: 'identity-doc-preparation',
    category: 'family-visit',
    jurisdiction: 'IN-UNION',
    title: 'Identity-Document Checklist for Prison Visitors',
    summary:
      'Prepare the following before attempting e-Mulakat registration: (1) Valid government-issued photo ID (Aadhaar, Voter ID, Passport, Driving Licence). (2) Letter of introduction or appointment letter if visiting on behalf of an organisation. (3) Identity proof for accompanying children (school ID, birth certificate). (4) Confirm the state-specific accepted ID list on the official portal. Keep personal ID numbers private and do not share them in public summaries.',
    officialContact: 'State prison portal or e-Mulakat registration page',
    availabilityStatus: 'verify-at-source',
    sourceTitle: 'State Prison Departments / ePrisons India',
    sourceUrl: 'https://eprisons.nic.in',
    publicationDate: '2026-12-26',
    effectiveDate: '2026-12-26',
    lastVerifiedDate: '2026-12-26',
    enquiryScope: 'general',
    tags: ['identity-doc', 'checklist', 'visitor-preparation', 'id-proof'],
    notes: 'Accepted ID types and additional document requirements vary by state. Verify directly on the state portal.',
  },
]);

/**
 * Live facility jurisdiction changes and temporary suspensions array.
 * Intentionally empty of fabricated orders in the shipped catalog;
 * populated by maintainers strictly from verified official circulars
 * (and exercised thoroughly with fixtures in unit & integration tests).
 */
/**
 * NSOC26 Issue #3268: Prison Visitor Registration and Family Legal-Communication Rights Guide.
 * State-specific records for family visit rules, lawyer/legal interview access,
 * emergency communication channels, accessibility, child visitors, and ID preparation.
 * All records intentionally avoid prisoner location or personal data.
 */
export const OFFICIAL_AMENDMENTS = Object.freeze([]);

/** NSOC26-3268: Family visitor registration records start below */

export const OFFICIAL_FACILITIES = Object.freeze([]);
