/**
 * @file translations.js
 * @description Plain-language multilingual UI summaries matching Civic Help Setu's
 * 4 supported languages in src/utils/languagePreference.js (en, hi, bn, ta).
 * Official authority names, phone numbers, and URLs remain verbatim.
 */

import { SUPPORTED_LANGUAGES } from '../../utils/languagePreference.js';

export { SUPPORTED_LANGUAGES };

export const COPY = Object.freeze({
  en: {
    eyebrow: 'Public Fire Emergency & Evacuation Guide',
    title: 'Urban Fire Incident Evacuation & Authority Directory',
    subtitle:
      'Verified emergency numbers, authority-issued evacuation guidance, official public hospital directories, and offline contact cards — clearly separated from general preparedness material.',
    skipLink: 'Skip to main fire evacuation content',
    emergencyBadge: 'EMERGENCY — Immediate Life Safety',
    emergencyBannerTitle: 'In an active fire emergency, leave immediately and call 112 or 101',
    emergencyBannerBody:
      'This site is an independent public information guide — NOT an emergency dispatch service or live incident feed. Never enter or re-enter an affected building. Never use lifts.',
    separationNote:
      'Emergency instructions and official advisories are kept separate from general preparedness and post-incident relief guides.',
    offlineBanner:
      'You are offline. National emergency numbers, evacuation instructions, and your offline contact card remain available without internet. Official portal links require connectivity.',
    tabs: {
      emergency: 'Emergency & Advisories',
      directory: 'Authority Directory',
      hospitals_relief: 'Hospitals & Relief',
      preparedness: 'General Preparedness',
      offline_card: 'Offline Contact Card',
      sources: 'Sources & Uncertainty',
    },
    loadingTitle: 'Loading fire evacuation guide',
    loadingMessage: 'Preparing verified national emergency contacts, evacuation instructions, and jurisdiction records...',
    errorTitle: 'Could not load fire evacuation directory',
    errorMessage:
      'A local error interrupted this view. National emergency numbers 112 (ERSS), 101 (Fire), and 108 (Ambulance) remain valid in India.',
    emptyAdvisoriesTitle: 'No live verified incident advisories loaded',
    emptyAdvisoriesMessage:
      'Civic Help Setu does not connect to a live dispatch or CAP feed. Check Sachet (sachet.ndma.gov.in) and your District Collectorate / DDMA for active official incident notices.',
    staleBannerTitle: 'Stale or expired information detected',
    staleBannerBody:
      'One or more alerts or source records are past their freshness window. Verify directly on the official portal or call 112 / 101 / 1077 before acting.',
    missingDistrictTitle: 'District-level direct contact is not verified here',
    missingDistrictBody:
      'We do not invent missing district fire-station phone numbers or hospital availability. Use 112 / 101 / 108 / 1077 or the official State/UT portal listed below.',
    unavailableSourceTitle: 'Official source URL unavailable',
    unavailableSourceBody:
      'This State/UT or district portal link is unconfirmed or unavailable over HTTPS. Use the National Portal of India fallback and verified national helplines.',
    summaryHeading: 'Plain-language evacuation summary',
    summaryBullets: [
      'Leave immediately using the nearest safe staircase. Do not stop for belongings.',
      'Never use lifts or elevators during a fire.',
      'Stay low under smoke and check closed doors for heat with the back of your hand.',
      'Call 112 (all emergencies) or 101 (fire) from a safe open assembly area.',
      'Call 108 for emergency ambulance transport. Never re-enter until officials declare it safe.',
    ],
    doNotTitle: 'Do NOT do during a fire',
    doNotBullets: [
      'Do NOT try to fight an active fire yourself instead of evacuating.',
      'Do NOT enter or re-enter an affected building.',
      'Do NOT use lifts or elevators.',
      'Do NOT rely on unverified social-media rumors or unverified phone numbers.',
    ],
    trappedTitle: 'If trapped by smoke or fire',
    printCard: 'Print offline contact card',
    downloadCard: 'Download text card (.txt)',
    saveOfflineOptIn: 'Save selected jurisdiction card on this device (off by default)',
    clearLocalData: 'Remove saved card & reset',
    languageLabel: 'Language / भाषा / ভাষা / மொழி',
    liveFeedNotice: 'Live feed status: Not connected (static public directory)',
  },
  hi: {
    eyebrow: 'सार्वजनिक अग्नि आपातकाल एवं निकासी मार्गदर्शिका',
    title: 'शहरी अग्नि दुर्घटना निकासी एवं प्राधिकरण निर्देशिका',
    subtitle:
      'सत्यापित आपातकालीन नंबर, आधिकारिक निकासी निर्देश, सरकारी अस्पताल निर्देशिका और ऑफ़लाइन संपर्क कार्ड — सामान्य तैयारी सामग्री से स्पष्ट रूप से अलग।',
    skipLink: 'मुख्य अग्नि निकासी सामग्री पर जाएँ',
    emergencyBadge: 'आपातकाल — तत्काल जीवन सुरक्षा',
    emergencyBannerTitle: 'सक्रिय आग की स्थिति में तुरंत बाहर निकलें और 112 या 101 पर कॉल करें',
    emergencyBannerBody:
      'यह एक स्वतंत्र सार्वजनिक सूचना मार्गदर्शिका है — यह आपातकालीन डिस्पैच सेवा या लाइव अलर्ट फ़ीड नहीं है। प्रभावित इमारत में कभी प्रवेश या पुनः प्रवेश न करें। लिफ्ट का उपयोग न करें।',
    separationNote:
      'आपातकालीन निर्देश और आधिकारिक चेतावनियाँ सामान्य तैयारी और राहत मार्गदर्शन से अलग रखी गई हैं।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। राष्ट्रीय आपातकालीन नंबर, निकासी निर्देश और आपका ऑफ़लाइन संपर्क कार्ड बिना इंटरनेट उपलब्ध हैं। पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    tabs: {
      emergency: 'आपातकाल व चेतावनियाँ',
      directory: 'प्राधिकरण निर्देशिका',
      hospitals_relief: 'अस्पताल व राहत',
      preparedness: 'सामान्य तैयारी',
      offline_card: 'ऑफ़लाइन संपर्क कार्ड',
      sources: 'स्रोत व अनिश्चितता',
    },
    loadingTitle: 'अग्नि निकासी मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'सत्यापित राष्ट्रीय आपातकालीन नंबर, निकासी निर्देश और राज्य/जिला रिकॉर्ड तैयार हो रहे हैं...',
    errorTitle: 'निर्देशिका लोड नहीं हो सकी',
    errorMessage: 'तकनीकी त्रुटि आई है। भारत में राष्ट्रीय नंबर 112, 101 (अग्निशमन) और 108 (एम्बुलेंस) सक्रिय हैं।',
    emptyAdvisoriesTitle: 'कोई लाइव सत्यापित घटना चेतावनी लोड नहीं है',
    emptyAdvisoriesMessage:
      'यह ऐप किसी लाइव डिस्पैच या CAP फ़ीड से जुड़ा नहीं है। सक्रिय आधिकारिक अलर्ट के लिए Sachet (sachet.ndma.gov.in) और जिला कलेक्टर/DDMA देखें।',
    staleBannerTitle: 'पुरानी या समय-सीमा पार सूचना मिली',
    staleBannerBody:
      'कुछ अलर्ट या स्रोत अद्यतन सीमा से पुराने हैं। कार्रवाई से पहले आधिकारिक पोर्टल या 112 / 101 / 1077 से पुष्टि करें।',
    missingDistrictTitle: 'जिला-स्तरीय सीधा संपर्क यहाँ सत्यापित नहीं है',
    missingDistrictBody:
      'हम मनगढ़ंत जिला फायर स्टेशन नंबर या अस्पताल उपलब्धता नहीं दिखाते। नीचे दिए गए 112 / 101 / 108 / 1077 या राज्य पोर्टल का उपयोग करें।',
    unavailableSourceTitle: 'आधिकारिक स्रोत लिंक अनुपलब्ध',
    unavailableSourceBody:
      'इस राज्य/जिला पोर्टल का सुरक्षित HTTPS लिंक उपलब्ध या सत्यापित नहीं है। india.gov.in और राष्ट्रीय हेल्पलाइन का उपयोग करें।',
    summaryHeading: 'सरल भाषा में निकासी सारांश',
    summaryBullets: [
      'तुरंत पास की सुरक्षित सीढ़ियों से बाहर निकलें। सामान लेने न रुकें।',
      'आग के दौरान कभी भी लिफ्ट या एलीवेटर का उपयोग न करें।',
      'धुएँ से बचने के लिए नीचे झुककर चलें और बंद दरवाज़ा खोलने से पहले हाथ के पिछले हिस्से से गर्मी जाँचें।',
      'सुरक्षित खुली जगह से 112 (सभी आपातकाल) या 101 (दमकल) पर कॉल करें।',
      'एम्बुलेंस के लिए 108 पर कॉल करें। अधिकारियों की अनुमति के बिना इमारत में वापस न जाएँ।',
    ],
    doNotTitle: 'आग के दौरान यह बिल्कुल न करें',
    doNotBullets: [
      'निकासी छोड़कर स्वयं आग बुझाने का प्रयास न करें।',
      'प्रभावित इमारत में प्रवेश या पुनः प्रवेश न करें।',
      'लिफ्ट का उपयोग न करें।',
      'असत्यापित सोशल मीडिया अफवाहों या नंबरों पर भरोसा न करें।',
    ],
    trappedTitle: 'यदि धुएँ या आग में फँस जाएँ',
    printCard: 'ऑफ़लाइन कार्ड प्रिंट करें',
    downloadCard: 'टेक्स्ट कार्ड डाउनलोड करें (.txt)',
    saveOfflineOptIn: 'चुने हुए क्षेत्र का कार्ड इस डिवाइस पर सहेजें (डिफ़ॉल्ट रूप से बंद)',
    clearLocalData: 'सहेजा कार्ड हटाएँ',
    languageLabel: 'Language / भाषा / ভাষা / மொழி',
    liveFeedNotice: 'लाइव फ़ीड स्थिति: कनेक्ट नहीं (स्थिर सार्वजनिक निर्देशिका)',
  },
  bn: {
    eyebrow: 'জনসাধারণের অগ্নি জরুরি ও সরিয়ে নেওয়ার নির্দেশিকা',
    title: 'শহুরে অগ্নিকাণ্ড সরিয়ে নেওয়া ও কর্তৃপক্ষের নির্দেশিকা',
    subtitle:
      'যাচাইকৃত জরুরি নম্বর, কর্তৃপক্ষ-প্রদত্ত সরিয়ে নেওয়ার নির্দেশ, সরকারি হাসপাতাল তালিকা ও অফলাইন যোগাযোগ কার্ড — সাধারণ প্রস্তুতি থেকে স্পষ্টভাবে আলাদা।',
    skipLink: 'মূল অগ্নি-নিরাপত্তা বিষয়বস্তুতে যান',
    emergencyBadge: 'জরুরি অবস্থা — তাৎক্ষণিক জীবন সুরক্ষা',
    emergencyBannerTitle: 'আগুন লাগলে অবিলম্বে বেরিয়ে যান এবং 112 বা 101-এ কল করুন',
    emergencyBannerBody:
      'এটি একটি স্বাধীন জনতথ্য নির্দেশিকা — কোনো জরুরি ডিসপ্যাচ বা লাইভ অ্যালার্ট ফিড নয়। ক্ষতিগ্রস্ত ভবনে কখনো প্রবেশ বা পুনঃপ্রবেশ করবেন না। লিফট ব্যবহার করবেন না।',
    separationNote:
      'জরুরি নির্দেশনা ও সরকারি সতর্কবার্তা সাধারণ প্রস্তুতি ও ত্রাণ নির্দেশিকা থেকে আলাদা রাখা হয়েছে।',
    offlineBanner:
      'আপনি অফলাইনে আছেন। জাতীয় জরুরি নম্বর, সরিয়ে নেওয়ার নির্দেশ এবং আপনার অফলাইন কার্ড ইন্টারনেট ছাড়াই ব্যবহার করা যাবে।',
    tabs: {
      emergency: 'জরুরি ও সতর্কবার্তা',
      directory: 'কর্তৃপক্ষের তালিকা',
      hospitals_relief: 'হাসপাতাল ও ত্রাণ',
      preparedness: 'সাধারণ প্রস্তুতি',
      offline_card: 'অফলাইন কার্ড',
      sources: 'উৎস ও অনিশ্চয়তা',
    },
    loadingTitle: 'অগ্নি নির্দেশিকা লোড হচ্ছে',
    loadingMessage: 'যাচাইকৃত জাতীয় নম্বর, সরিয়ে নেওয়ার নির্দেশ এবং রাজ্য তথ্য প্রস্তুত করা হচ্ছে...',
    errorTitle: 'নির্দেশিকা লোড করা যায়নি',
    errorMessage: 'স্থানীয় ত্রুটি হয়েছে। ভারতে 112, 101 (দমকল) এবং 108 (অ্যাম্বুলেন্স) সক্রিয় আছে।',
    emptyAdvisoriesTitle: 'কোনো লাইভ যাচাইকৃত ঘটনার সতর্কবার্তা নেই',
    emptyAdvisoriesMessage:
      'এই অ্যাপ কোনো লাইভ ডিসপ্যাচ বা CAP ফিডের সাথে যুক্ত নয়। সক্রিয় সরকারি সতর্কবার্তার জন্য Sachet (sachet.ndma.gov.in) দেখুন।',
    staleBannerTitle: 'পুরনো বা মেয়াদোত্তীর্ণ তথ্য পাওয়া গেছে',
    staleBannerBody:
      'এক বা একাধিক সতর্কবার্তা বা উৎসের মেয়াদ শেষ হয়েছে। সিদ্ধান্তের আগে সরকারি পোর্টাল বা 112 / 101 / 1077-এ যাচাই করুন।',
    missingDistrictTitle: 'জেলা-স্তরের সরাসরি নম্বর এখানে যাচাইকৃত নয়',
    missingDistrictBody:
      'আমরা অনুমাননির্ভর জেলা নম্বর বা হাসপাতালের শয্যাসংখ্যা দেখাই না। 112 / 101 / 108 / 1077 বা রাজ্য সরকারি পোর্টাল ব্যবহার করুন।',
    unavailableSourceTitle: 'সরকারি উৎস লিংক পাওয়া যায়নি',
    unavailableSourceBody:
      'এই রাজ্য/জেলার নিরাপদ HTTPS লিংক যাচাই করা যায়নি। india.gov.in এবং জাতীয় হেল্পলাইন ব্যবহার করুন।',
    summaryHeading: 'সহজ ভাষায় সরিয়ে নেওয়ার সারাংশ',
    summaryBullets: [
      'নিকটতম নিরাপদ সিঁড়ি দিয়ে অবিলম্বে বেরিয়ে যান। জিনিসপত্র নিতে থামবেন না।',
      'আগুনের সময় কখনো লিফট ব্যবহার করবেন না।',
      'ধোঁয়ার নিচে মাথা নিচু করে চলুন এবং বন্ধ দরজা খোলার আগে হাতের উল্টো পিঠ দিয়ে তাপ পরীক্ষা করুন।',
      'নিরাপদ খোলা জায়গা থেকে 112 বা 101 (দমকল)-এ কল করুন।',
      'অ্যাম্বুলেন্সের জন্য 108-এ কল করুন। কর্তৃপক্ষের অনুমতি ছাড়া ভবনে ফিরে যাবেন না।',
    ],
    doNotTitle: 'আগুনের সময় যা কখনোই করবেন না',
    doNotBullets: [
      'সরিয়ে না গিয়ে নিজে আগুন নেভানোর চেষ্টা করবেন না।',
      'ক্ষতিগ্রস্ত ভবনে প্রবেশ বা ফিরে যাবেন না।',
      'লিফট ব্যবহার করবেন না।',
      'অযাচাইকৃত গুজব বা অচেনা ফোন নম্বরের ওপর নির্ভর করবেন না।',
    ],
    trappedTitle: 'ধোঁয়া বা আগুনে আটকে পড়লে',
    printCard: 'অফলাইন কার্ড প্রিন্ট করুন',
    downloadCard: 'টেক্সট কার্ড ডাউনলোড করুন (.txt)',
    saveOfflineOptIn: 'নির্বাচিত এলাকার কার্ড এই ডিভাইসে সংরক্ষণ করুন (ডিফল্ট বন্ধ)',
    clearLocalData: 'সংরক্ষিত কার্ড মুছুন',
    languageLabel: 'Language / भाषा / ভাষা / மொழி',
    liveFeedNotice: 'লাইভ ফিড অবস্থা: সংযুক্ত নয় (স্থির জনতথ্য তালিকা)',
  },
  ta: {
    eyebrow: 'பொது தீ அவசர மற்றும் வெளியேற்ற வழிகாட்டி',
    title: 'நகர்ப்புற தீ விபத்து வெளியேற்றம் மற்றும் அதிகாரிகள் அடைவு',
    subtitle:
      'சரிபார்க்கப்பட்ட அவசர எண்கள், அதிகாரப்பூர்வ வெளியேற்ற வழிகாட்டுதல்கள், அரசு மருத்துவமனை அடைவுகள் மற்றும் ஆஃப்லைன் தொடர்பு அட்டை — பொது தயாரிப்பு தகவல்களிலிருந்து தெளிவாக பிரிக்கப்பட்டது.',
    skipLink: 'முக்கிய தீ வெளியேற்ற தகவலுக்கு செல்லவும்',
    emergencyBadge: 'அவசரம் — உடனடி உயிர் பாதுகாப்பு',
    emergencyBannerTitle: 'தீ விபத்தில் உடனடியாக வெளியேறி 112 அல்லது 101 ஐ அழைக்கவும்',
    emergencyBannerBody:
      'இது ஒரு சுயாதீன பொது தகவல் வழிகாட்டி மட்டுமே — அவசர சேவை அனுப்புதல் அல்லது நேரடி எச்சரிக்கை அமைப்பு அல்ல. பாதிக்கப்பட்ட கட்டிடத்தில் மீண்டும் நுழைய வேண்டாம். லிஃப்ட் பயன்படுத்த வேண்டாம்.',
    separationNote:
      'அவசர அறிவுறுத்தல்கள் மற்றும் அதிகாரப்பூர்வ அறிவிப்புகள் பொது தயாரிப்பு மற்றும் நிவாரண தகவல்களிலிருந்து பிரிக்கப்பட்டுள்ளன.',
    offlineBanner:
      'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். தேசிய அவசர எண்கள், வெளியேற்ற வழிகாட்டுதல் மற்றும் ஆஃப்லைன் தொடர்பு அட்டை இணையம் இன்றி கிடைக்கும்.',
    tabs: {
      emergency: 'அவசரம் & அறிவிப்புகள்',
      directory: 'அதிகாரிகள் அடைவு',
      hospitals_relief: 'மருத்துவமனை & நிவாரணம்',
      preparedness: 'பொது தயாரிப்பு',
      offline_card: 'ஆஃப்லைன் அட்டை',
      sources: 'ஆதாரங்கள் & நிச்சயமற்ற தன்மை',
    },
    loadingTitle: 'தீ வெளியேற்ற வழிகாட்டி ஏற்றப்படுகிறது',
    loadingMessage: 'சரிபார்க்கப்பட்ட தேசிய எண்கள், வெளியேற்ற வழிகாட்டுதல் மற்றும் மாவட்ட தகவல்கள் தயாராகின்றன...',
    errorTitle: 'வழிகாட்டியை ஏற்ற முடியவில்லை',
    errorMessage: 'தொழில்நுட்ப பிழை ஏற்பட்டது. இந்தியாவில் 112, 101 (தீயணைப்பு) மற்றும் 108 (ஆம்புலன்ஸ்) இயங்குகின்றன.',
    emptyAdvisoriesTitle: 'நேரடி சரிபார்க்கப்பட்ட சம்பவ அறிவிப்புகள் இல்லை',
    emptyAdvisoriesMessage:
      'இந்த செயலி நேரடி CAP அல்லது அவசர அறிவிப்பு ஓடையுடன் இணைக்கப்படவில்லை. Sachet (sachet.ndma.gov.in) மற்றும் மாவட்ட நிர்வாகத்தை சரிபார்க்கவும்.',
    staleBannerTitle: 'பழைய அல்லது காலாவதியான தகவல் கண்டறியப்பட்டது',
    staleBannerBody:
      'சில அறிவிப்புகள் அல்லது ஆதாரங்கள் புதுப்பிப்பு வரம்பை கடந்துள்ளன. 112 / 101 / 1077 அல்லது அதிகாரப்பூர்வ தளத்தில் உறுதிப்படுத்தவும்.',
    missingDistrictTitle: 'மாவட்ட நேரடி எண் இங்கே சரிபார்க்கப்படவில்லை',
    missingDistrictBody:
      'மாவட்ட தீயணைப்பு எண்கள் அல்லது மருத்துவமனை படுக்கை தகவல்களை நாங்கள் கற்பனையாக சேர்ப்பதில்லை. 112 / 101 / 108 / 1077 அல்லது மாநில அரசு தளத்தை பயன்படுத்தவும்.',
    unavailableSourceTitle: 'அதிகாரப்பூர்வ ஆதார இணைப்பு கிடைக்கவில்லை',
    unavailableSourceBody:
      'இந்த மாநில/மாவட்ட பாதுகாப்பான HTTPS இணைப்பு உறுதிப்படுத்தப்படவில்லை. india.gov.in மற்றும் தேசிய எண்களை பயன்படுத்தவும்.',
    summaryHeading: 'எளிய வெளியேற்ற சுருக்கம்',
    summaryBullets: [
      'உடனடியாக அருகிலுள்ள பாதுகாப்பான படிக்கட்டு வழியாக வெளியேறுங்கள். பொருட்களுக்காக நிற்க வேண்டாம்.',
      'தீ விபத்தின் போது லிஃப்ட் அல்லது எலிவேட்டரை ஒருபோதும் பயன்படுத்த வேண்டாம்.',
      'புகைக்குக் கீழே தாழ்ந்து செல்லுங்கள்; மூடிய கதவை திறப்பதற்கு முன் கை பின்புறத்தால் வெப்பத்தை சோதிக்கவும்.',
      'பாதுகாப்பான திறந்த வெளியிலிருந்து 112 அல்லது 101 (தீயணைப்பு) ஐ அழைக்கவும்.',
      'ஆம்புலன்ஸிற்கு 108 ஐ அழைக்கவும். அதிகாரிகள் பாதுகாப்பானது என்று கூறும் வரை மீண்டும் உள்ளே செல்ல வேண்டாம்.',
    ],
    doNotTitle: 'தீ விபத்தின் போது செய்யக்கூடாதவை',
    doNotBullets: [
      'வெளியேறாமல் நீங்களே தீயை அணைக்க முயற்சிக்க வேண்டாம்.',
      'பாதிக்கப்பட்ட கட்டிடத்தில் நுழையவோ மீண்டும் செல்லவோ வேண்டாம்.',
      'லிஃப்ட் பயன்படுத்த வேண்டாம்.',
      'உறுதிப்படுத்தப்படாத வதந்திகள் அல்லது தொலைபேசி எண்களை நம்ப வேண்டாம்.',
    ],
    trappedTitle: 'புகை அல்லது தீயில் சிக்கிக் கொண்டால்',
    printCard: 'ஆஃப்லைன் அட்டையை அச்சிடுக',
    downloadCard: 'உரை அட்டையை பதிவிறக்கவும் (.txt)',
    saveOfflineOptIn: 'தேர்ந்தெடுத்த பகுதி அட்டையை இந்த சாதனத்தில் சேமிக்கவும் (இயல்புநிலை: நிறுத்தம்)',
    clearLocalData: 'சேமித்த அட்டையை அகற்று',
    languageLabel: 'Language / भाषा / ভাষা / மொழி',
    liveFeedNotice: 'நேரடி தகவல் நிலை: இணைக்கப்படவில்லை (நிலையான பொது அடைவு)',
  },
});

/**
 * Normalizes language code to one of the 4 supported codes, defaulting to English.
 *
 * @param {string} code
 * @returns {'en'|'hi'|'bn'|'ta'}
 */
export function resolveCopyLanguage(code) {
  return Object.prototype.hasOwnProperty.call(COPY, code) ? code : 'en';
}

export function getCopy(code) {
  return COPY[resolveCopyLanguage(code)];
}
