/**
 * @file translations.js
 * @description Multilingual UI copy and plain-language summaries (en, hi, bn, ta)
 * for the Public CRZ Notice Comment and Hearing Participation Tracker (#5476).
 */

export const CRZ_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
]);

export const CRZ_TRANSLATIONS = Object.freeze({
  en: {
    kicker: 'NSOC26 · Source-Grounded Coastal Notice Workspace',
    title: 'Public CRZ Notice Comment & Hearing Participation Tracker',
    subtitle:
      'Track Coastal Regulation Zone (CRZ) notices, corrigenda, deadline extensions, hearing venues, evidence references, and private versioned comment drafts without inferring legal outcomes.',
    fixtureNoticeTitle: 'Synthetic sample data — not a real CRZ notice',
    fixtureNoticeBody:
      'The listed dockets, authorities, dates, hearings, documents, and .example links are fictional test fixtures. Do not rely on them or treat them as official. Verify real notice details with the issuing authority before using this workspace.',
    backToLearn: 'Back to Learning Tools',
    languageLabel: 'Language',
    noticeSelectorLabel: 'Select CRZ Public Notice Docket',
    duplicateWarningTitle: 'Duplicate Project Name Alert — Kept Strictly Separate',
    duplicateWarningBody:
      'Multiple dockets share a similar project name. Records, deadlines, evidence, and drafts are isolated by Docket ID and Authority.',
    nonInferenceTitle: 'Non-Inference & Source-Verification Notice',
    nonInferenceBody:
      'Never infer environmental approval, CRZ clearance, violation, or legal status from a single notice. Always verify draft notifications, project documents, final decisions, and public comments separately.',
    privacyBanner:
      'Contributor identities are protected by default. Drafts stay private in local browser memory/storage unless you explicitly export a redacted public comment packet.',
    storageNotice:
      'Private drafts use browser storage when available; if storage is blocked, they remain in this browser session’s memory.',
    tabs: {
      overview: 'Notice & Record Distinction',
      updates: 'Corrigenda & Hearings',
      concerns: 'Concerns & Evidence Index',
      draft: 'Versioned Comment Draft',
    },
    metaLabels: {
      authority: 'Notice Authority',
      jurisdiction: 'Jurisdiction',
      locality: 'Affected Coastal Locality',
      publicationDate: 'Publication Date',
      effectiveDeadline: 'Effective Comment Deadline',
      deadlineSource: 'Deadline Source',
      lastVerification: 'Last Verification',
      officialLinks: 'Official Document Portal',
    },
    plainSummaryHeading: 'Plain-Language Summary',
    recordsHeading: 'Distinguished Notice & Docket Records',
    recordsFilterLabel: 'Filter by record category',
    allCategories: 'All record categories',
    replacedByLabel: 'Replaced by',
    replacesLabel: 'Replaces',
    hearingsHeading: 'Public Hearing Locations & Reschedules',
    eventsHeading: 'Corrigenda, Extensions, Replacements & Reschedules',
    concernsHeading: 'Organize Concerns by Domain (Source-Grounded)',
    addConcernBtn: 'Add Concern Entry',
    evidenceHeading: 'Evidence Index for User Review',
    addEvidenceBtn: 'Add Evidence Reference',
    draftHeading: 'Versioned Comment Draft (Private by Default)',
    saveVersionBtn: 'Save New Draft Version',
    exportTxtBtn: 'Export Redacted Comment Packet (TXT)',
    exportJsonBtn: 'Export Redacted Comment Packet (JSON)',
    exportPrivateBackupBtn: 'Save Private Local Draft Backup (JSON)',
    importPrivateBackupLabel: 'Restore Private Local Draft Backup (JSON)',
    staleDraftAlert:
      'Official notice or project documents changed since this draft version was saved. Re-verify linked document references before submitting.',
  },
  hi: {
    kicker: 'NSOC26 · स्रोत-आधारित तटीय नोटिस कार्यक्षेत्र',
    title: 'सार्वजनिक CRZ नोटिस टिप्पणी एवं जनसुनवाई सहभागिता ट्रैकर',
    subtitle:
      'तटीय विनियमन क्षेत्र (CRZ) के नोटिस, शुद्धिपत्र, समय-सीमा विस्तार, सुनवाई स्थल, साक्ष्य सूची और निजी संस्करणित टिप्पणी ड्राफ्ट को बिना कानूनी अनुमान लगाए व्यवस्थित करें।',
    fixtureNoticeTitle: 'काल्पनिक नमूना डेटा — वास्तविक CRZ नोटिस नहीं',
    fixtureNoticeBody:
      'यहाँ दिए गए डॉकेट, प्राधिकरण, तारीखें, सुनवाई, दस्तावेज़ और .example लिंक काल्पनिक परीक्षण उदाहरण हैं। इन्हें आधिकारिक न मानें या इनके आधार पर कार्रवाई न करें। इस कार्यक्षेत्र का उपयोग करने से पहले जारीकर्ता प्राधिकरण से वास्तविक नोटिस की पुष्टि करें।',
    backToLearn: 'लर्निंग टूल्स पर लौटें',
    languageLabel: 'भाषा',
    noticeSelectorLabel: 'CRZ सार्वजनिक नोटिस डॉकेट चुनें',
    duplicateWarningTitle: 'समान परियोजना नाम चेतावनी — अलग-अलग रखा गया',
    duplicateWarningBody:
      'एक से अधिक डॉकेट का परियोजना नाम समान है। रिकॉर्ड, समय-सीमा, साक्ष्य और ड्राफ्ट को डॉकेट आईडी और प्राधिकरण के अनुसार अलग रखा गया है।',
    nonInferenceTitle: 'गैर-अनुमान एवं स्रोत-सत्यापन सूचना',
    nonInferenceBody:
      'किसी एक नोटिस से पर्यावरणीय स्वीकृति, CRZ अनुमति या कानूनी स्थिति का अनुमान न लगाएं। ड्राफ्ट अधिसूचना, परियोजना दस्तावेज़, अंतिम निर्णय और जन टिप्पणी को अलग-अलग जांचें।',
    privacyBanner:
      'योगदानकर्ता की पहचान डिफ़ॉल्ट रूप से सुरक्षित रहती है। जब तक आप रेडैक्ट किया गया पब्लिक पैकेट एक्सपोर्ट न करें, ड्राफ्ट निजी रहते हैं।',
    storageNotice:
      'निजी ड्राफ्ट उपलब्ध होने पर ब्राउज़र स्टोरेज में रखे जाते हैं; स्टोरेज बंद होने पर वे इसी ब्राउज़र सत्र की मेमोरी में रहते हैं।',
    tabs: {
      overview: 'नोटिस व दस्तावेज़ भेद',
      updates: 'शुद्धिपत्र व सुनवाई',
      concerns: 'चिंताएं व साक्ष्य सूची',
      draft: 'संस्करणित टिप्पणी ड्राफ्ट',
    },
    metaLabels: {
      authority: 'नोटिस प्राधिकरण',
      jurisdiction: 'क्षेत्राधिकार',
      locality: 'प्रभावित तटीय क्षेत्र',
      publicationDate: 'प्रकाशन तिथि',
      effectiveDeadline: 'प्रभावी टिप्पणी अंतिम तिथि',
      deadlineSource: 'अंतिम तिथि का स्रोत',
      lastVerification: 'अंतिम सत्यापन',
      officialLinks: 'आधिकारिक दस्तावेज़ पोर्टल',
    },
    plainSummaryHeading: 'सरल भाषा में सारांश',
    recordsHeading: 'अलग-अलग वर्गीकृत नोटिस एवं रिकॉर्ड',
    recordsFilterLabel: 'रिकॉर्ड श्रेणी से फ़िल्टर करें',
    allCategories: 'सभी रिकॉर्ड श्रेणियाँ',
    replacedByLabel: 'द्वारा प्रतिस्थापित',
    replacesLabel: 'प्रतिस्थापित करता है',
    hearingsHeading: 'जनसुनवाई स्थल एवं पुनर्निर्धारण',
    eventsHeading: 'शुद्धिपत्र, विस्तार, दस्तावेज़ प्रतिस्थापन व पुनर्निर्धारण',
    concernsHeading: 'क्षेत्रवार चिंताएं व्यवस्थित करें (स्रोत-आधारित)',
    addConcernBtn: 'चिंता प्रविष्टि जोड़ें',
    evidenceHeading: 'समीक्षा के लिए साक्ष्य सूची',
    addEvidenceBtn: 'साक्ष्य संदर्भ जोड़ें',
    draftHeading: 'संस्करणित टिप्पणी ड्राफ्ट (डिफ़ॉल्ट रूप से निजी)',
    saveVersionBtn: 'नया ड्राफ्ट संस्करण सहेजें',
    exportTxtBtn: 'रेडैक्ट किया गया टिप्पणी पैकेट (TXT)',
    exportJsonBtn: 'रेडैक्ट किया गया टिप्पणी पैकेट (JSON)',
    exportPrivateBackupBtn: 'निजी स्थानीय ड्राफ्ट बैकअप (JSON)',
    importPrivateBackupLabel: 'निजी स्थानीय ड्राफ्ट पुनर्स्थापित करें (JSON)',
    staleDraftAlert:
      'इस ड्राफ्ट संस्करण के बाद आधिकारिक नोटिस या दस्तावेज़ में बदलाव हुआ है। जमा करने से पहले संदर्भ पुनः जांचें।',
  },
  bn: {
    kicker: 'NSOC26 · উৎস-ভিত্তিক উপকূলীয় নোটিশ কর্মক্ষেত্র',
    title: 'পাবলিক CRZ নোটিশ মন্তব্য ও গণশুনানি অংশগ্রহণ ট্র্যাকার',
    subtitle:
      'কোস্টাল রেগুলেশন জোন (CRZ) নোটিশ, সংশোধনী, সময়সীমা বৃদ্ধি, শুনানির স্থান, প্রমাণ সূচি এবং ব্যক্তিগত খসড়া কোনো আইনি অনুমান ছাড়াই পরিচালনা করুন।',
    fixtureNoticeTitle: 'কাল্পনিক নমুনা তথ্য — বাস্তব CRZ বিজ্ঞপ্তি নয়',
    fixtureNoticeBody:
      'এখানে থাকা ডকেট, কর্তৃপক্ষ, তারিখ, শুনানি, নথি এবং .example লিঙ্কগুলি কাল্পনিক পরীক্ষামূলক নমুনা। এগুলিকে সরকারি বলে ধরবেন না বা এর ভিত্তিতে পদক্ষেপ নেবেন না। এই কর্মক্ষেত্র ব্যবহারের আগে সংশ্লিষ্ট কর্তৃপক্ষের কাছ থেকে আসল বিজ্ঞপ্তির তথ্য যাচাই করুন।',
    backToLearn: 'লার্নিং টুলসে ফিরুন',
    languageLabel: 'ভাষা',
    noticeSelectorLabel: 'CRZ পাবলিক নোটিশ ডকেট নির্বাচন করুন',
    duplicateWarningTitle: 'একই প্রকল্পের নাম সতর্কতা — সম্পূর্ণ পৃথক রাখা হয়েছে',
    duplicateWarningBody:
      'একাধিক ডকেটে একই বা কাছাকাছি প্রকল্পের নাম রয়েছে। রেকর্ড, সময়সীমা, প্রমাণ ও খসড়া ডকেট আইডি ও কর্তৃপক্ষ অনুযায়ী আলাদা রাখা হয়েছে।',
    nonInferenceTitle: 'অ-অনুমান ও উৎস-যাচাই বিজ্ঞপ্তি',
    nonInferenceBody:
      'একটি মাত্র নোটিশ থেকে কখনোই পরিবেশগত অনুমোদন বা আইনি অবস্থান অনুমান করবেন না। খসড়া বিজ্ঞপ্তি, প্রকল্প নথি, চূড়ান্ত সিদ্ধান্ত ও জনমতামত পৃথকভাবে দেখুন।',
    privacyBanner:
      'অবদানকারীর পরিচয় ডিফল্টভাবে সুরক্ষিত থাকে। আপনি রেড্যাক্টেড পাবলিক প্যাকেট এক্সপোর্ট না করা পর্যন্ত খসড়া ব্যক্তিগত থাকে।',
    storageNotice:
      'ব্যক্তিগত খসড়া ব্রাউজার স্টোরেজ উপলভ্য থাকলে সেখানে রাখা হয়; স্টোরেজ বন্ধ থাকলে সেগুলি এই ব্রাউজার সেশনের মেমরিতে থাকে।',
    tabs: {
      overview: 'নোটিশ ও নথির পার্থক্য',
      updates: 'সংশোধনী ও গণশুনানি',
      concerns: 'উদ্বেগ ও প্রমাণ সূচি',
      draft: 'সংস্করণভিত্তিক মন্তব্য খসড়া',
    },
    metaLabels: {
      authority: 'নোটিশ কর্তৃপক্ষ',
      jurisdiction: 'এখতিয়ার',
      locality: 'ক্ষতিগ্রস্ত উপকূলীয় এলাকা',
      publicationDate: 'প্রকাশের তারিখ',
      effectiveDeadline: 'কার্যকর মন্তব্যের শেষ তারিখ',
      deadlineSource: 'সময়সীমার উৎস',
      lastVerification: 'সর্বশেষ যাচাই',
      officialLinks: 'অফিশিয়াল নথি পোর্টাল',
    },
    plainSummaryHeading: 'সহজ ভাষায় সারসংক্ষেপ',
    recordsHeading: 'পৃথক শ্রেণিবদ্ধ নোটিশ ও রেকর্ড',
    recordsFilterLabel: 'রেকর্ড বিভাগ অনুযায়ী ফিল্টার',
    allCategories: 'সব রেকর্ড বিভাগ',
    replacedByLabel: 'দ্বারা প্রতিস্থাপিত',
    replacesLabel: 'প্রতিস্থাপন করে',
    hearingsHeading: 'গণশুনানির স্থান ও পুনর্নির্ধারণ',
    eventsHeading: 'সংশোধনী, সময় বৃদ্ধি, নথি প্রতিস্থাপন ও পুনর্নির্ধারণ',
    concernsHeading: 'বিষয়ভিত্তিক উদ্বেগ সাজান (উৎস-ভিত্তিক)',
    addConcernBtn: 'উদ্বেগ যোগ করুন',
    evidenceHeading: 'পর্যালোচনার জন্য প্রমাণ সূচি',
    addEvidenceBtn: 'প্রমাণ সূত্র যোগ করুন',
    draftHeading: 'সংস্করণভিত্তিক মন্তব্য খসড়া (ডিফল্ট ব্যক্তিগত)',
    saveVersionBtn: 'নতুন খসড়া সংস্করণ সংরক্ষণ',
    exportTxtBtn: 'রেড্যাক্টেড মন্তব্য প্যাকেট (TXT)',
    exportJsonBtn: 'রেড্যাক্টেড মন্তব্য প্যাকেট (JSON)',
    exportPrivateBackupBtn: 'ব্যক্তিগত স্থানীয় ব্যাকআপ (JSON)',
    importPrivateBackupLabel: 'ব্যক্তিগত স্থানীয় ব্যাকআপ পুনরুদ্ধার (JSON)',
    staleDraftAlert:
      'এই খসড়া সংস্করণের পর অফিশিয়াল নোটিশ বা নথি পরিবর্তিত হয়েছে। জমা দেওয়ার আগে তথ্যসূত্র পুনরায় যাচাই করুন।',
  },
  ta: {
    kicker: 'NSOC26 · ஆதார அடிப்படையிலான கடற்கரை அறிவிப்புப் பணியிடம்',
    title: 'பொது CRZ அறிவிப்பு கருத்து மற்றும் விசாரணை பங்கேற்பு கண்காணிப்பி',
    subtitle:
      'கடற்கரை ஒழுங்குமுறை மண்டல (CRZ) அறிவிப்புகள், திருத்தங்கள், காலக்கெடு நீட்டிப்புகள், விசாரணை இடங்கள், ஆதாரப் பட்டியல் மற்றும் தனிப்பட்ட வரைவுகளை சட்ட அனுமானம் இன்றி நிர்வகிக்கவும்.',
    fixtureNoticeTitle: 'கற்பனை மாதிரி தரவு — உண்மையான CRZ அறிவிப்பு அல்ல',
    fixtureNoticeBody:
      'இங்கு உள்ள docket, அதிகாரங்கள், தேதிகள், விசாரணைகள், ஆவணங்கள் மற்றும் .example இணைப்புகள் கற்பனைச் சோதனை மாதிரிகள். அவற்றை அதிகாரப்பூர்வமாகக் கருதவோ அவற்றின் அடிப்படையில் செயல்படவோ வேண்டாம். இந்தப் பணியிடத்தைப் பயன்படுத்துவதற்கு முன் வெளியிட்ட அதிகாரத்திடம் உண்மையான அறிவிப்பு விவரங்களைச் சரிபார்க்கவும்.',
    backToLearn: 'கற்றல் கருவிகளுக்குத் திரும்பு',
    languageLabel: 'மொழி',
    noticeSelectorLabel: 'CRZ பொது அறிவிப்பு டாக்கெட்டைத் தேர்ந்தெடுக்கவும்',
    duplicateWarningTitle: 'ஒரே மாதிரியான திட்டப் பெயர் எச்சரிக்கை — தனித்தனியாகப் பிரிக்கப்பட்டது',
    duplicateWarningBody:
      'பல டாக்கெட்டுகள் ஒரே திட்டப் பெயரைப் பகிர்ந்துகொள்கின்றன. பதிவுகள், காலக்கெடுகள், ஆதாரங்கள் மற்றும் வரைவுகள் டாக்கெட் எண் மூலம் தனிமைப்படுத்தப்பட்டுள்ளன.',
    nonInferenceTitle: 'சட்ட அனுமானம் தவிர்ப்பு & ஆதார சரிபார்ப்பு அறிவிப்பு',
    nonInferenceBody:
      'ஒரே ஒரு அறிவிப்பிலிருந்து சுற்றுச்சூழல் அனுமதி அல்லது சட்ட நிலையை ஒருபோதும் அனுமானிக்காதீர்கள். வரைவு அறிவிப்புகள், திட்ட ஆவணங்கள், இறுதி முடிவுகள் மற்றும் பொது கருத்துகளை தனித்தனியாகச் சரிபார்க்கவும்.',
    privacyBanner:
      'பங்களிப்பாளர் அடையாளங்கள் இயல்பாகவே பாதுகாக்கப்படுகின்றன. மறைக்கப்பட்ட பொதுத் தொகுப்பை நீங்கள் ஏற்றுமதி செய்யாதவரை வரைவுகள் தனிப்பட்டதாகவே இருக்கும்.',
    storageNotice:
      'தனிப்பட்ட வரைவுகள் கிடைத்தால் உலாவி சேமிப்பகத்தில் வைக்கப்படும்; சேமிப்பகம் தடுக்கப்பட்டால் இந்த உலாவி அமர்வின் நினைவகத்தில் இருக்கும்.',
    tabs: {
      overview: 'அறிவிப்பு & ஆவண வேறுபாடு',
      updates: 'திருத்தங்கள் & விசாரணைகள்',
      concerns: 'கவலைகள் & ஆதாரப் பட்டியல்',
      draft: 'பதிப்பு கட்டுப்பாட்டு கருத்து வரைவு',
    },
    metaLabels: {
      authority: 'அறிவிப்பு அதிகாரம்',
      jurisdiction: 'அதிகார வரம்பு',
      locality: 'பாதிக்கப்பட்ட கடற்கரைப் பகுதி',
      publicationDate: 'வெளியீட்டுத் தேதி',
      effectiveDeadline: 'நடைமுறை கருத்து காலக்கெடு',
      deadlineSource: 'காலக்கெடு ஆதாரம்',
      lastVerification: 'கடைசி சரிபார்ப்பு',
      officialLinks: 'அதிகாரப்பூர்வ ஆவண தளம்',
    },
    plainSummaryHeading: 'எளிய மொழிச் சுருக்கம்',
    recordsHeading: 'வகைப்படுத்தப்பட்ட அறிவிப்பு & ஆவணப் பதிவுகள்',
    recordsFilterLabel: 'பதிவு வகையின்படி வடிகட்டவும்',
    allCategories: 'அனைத்து பதிவு வகைகளும்',
    replacedByLabel: 'மாற்றப்பட்டது',
    replacesLabel: 'மாற்றுகிறது',
    hearingsHeading: 'பொது விசாரணை இடங்கள் & மறுதிட்டமிடல்கள்',
    eventsHeading: 'திருத்தங்கள், நீட்டிப்புகள், ஆவண மாற்றங்கள் & மறுதிட்டமிடல்கள்',
    concernsHeading: 'துறை வாரியாகக் கவலைகளை ஒழுங்குபடுத்துங்கள்',
    addConcernBtn: 'கவலைப் பதிவைச் சேர்',
    evidenceHeading: 'பயனர் மதிப்பாய்வுக்கான ஆதாரப் பட்டியல்',
    addEvidenceBtn: 'ஆதாரக் குறிப்பைச் சேர்',
    draftHeading: 'பதிப்புக் கருத்து வரைவு (இயல்பாகத் தனிப்பட்டது)',
    saveVersionBtn: 'புதிய வரைவு பதிப்பைச் சேமி',
    exportTxtBtn: 'மறைக்கப்பட்ட கருத்துத் தொகுப்பு (TXT)',
    exportJsonBtn: 'மறைக்கப்பட்ட கருத்துத் தொகுப்பு (JSON)',
    exportPrivateBackupBtn: 'தனிப்பட்ட உள்ளூர் வரைவு காப்பு (JSON)',
    importPrivateBackupLabel: 'தனிப்பட்ட உள்ளூர் வரைவை மீட்டெடுக்கவும் (JSON)',
    staleDraftAlert:
      'இந்த வரைவுப் பதிப்பிற்குப் பிறகு அதிகாரப்பூர்வ அறிவிப்பு அல்லது ஆவணம் மாற்றப்பட்டுள்ளது. சமர்ப்பிக்கும் முன் ஆவணக் குறிப்புகளை மீண்டும் சரிபார்க்கவும்.',
  },
});

export function getCrzCopy(language = 'en') {
  return CRZ_TRANSLATIONS[language] || CRZ_TRANSLATIONS.en;
}
