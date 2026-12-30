/**
 * @file translations.js
 * @description Accessible, plain-language multilingual copy in English (en),
 * Hindi (hi), and Tamil (ta) for Issue #8093.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', htmlLang: 'en' },
  { code: 'hi', label: 'हिन्दी', htmlLang: 'hi' },
  { code: 'ta', label: 'தமிழ்', htmlLang: 'ta' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Disaster Preparedness & Animal Welfare · Issue #8093',
    title: 'Public Shelter Pet Accommodation & Animal Reunification Directory',
    subtitle:
      'Check published shelter pet policies, capacity/update status, verification dates, clearly labeled unconfirmed community reports, temporary boarding support, official animal welfare links, and safe reunification guidance.',
    skipToContent: 'Skip to main directory content',
    scopeNoticeTitle: 'Information & Navigation Aid Only',
    scopeNoticeBody:
      'This directory is NOT a government portal, live bed-booking service, veterinary diagnosis tool, or emergency dispatch system. Sample shelter policies are tagged [DEMO]; unverified tips are tagged [UNCONFIRMED]. Always confirm open status with the authority before travelling.',
    privacyGuardTitle: 'Strict Privacy & Vulnerable-Animal Safeguard',
    privacyGuardBody:
      'Never publish owners’ private details (names, phones, emails, ID numbers, home addresses) or exact GPS coordinates / hiding spots of vulnerable animals without explicit authorization. All local drafts and exports automatically redact sensitive patterns and never accept file uploads.',
    offlineBanner:
      'You are currently offline. Bundled guidance, checklists, policy filters, and privacy redaction remain available; official portal links require internet access.',
    consentTitle: 'Optional Local Saving (Off by Default)',
    consentBody:
      'Nothing entered here leaves your browser or is saved to localStorage until you opt in. When enabled, checklists and notes are redacted before saving locally on this device only.',
    consentEnable: 'Enable local browser saving',
    consentDisable: 'Disable & wipe saved data',
    storageMemoryNote: 'Session memory only (nothing persisted to localStorage)',
    storageLocalNote: 'Opt-in localStorage active on this device only (redacted)',
    printCompact: 'Print-friendly layout',
    printStandard: 'Standard layout',
    emergencyHeading: 'Emergency & Official Helplines',
    tabs: {
      directory: '1. Provider Directory',
      reunification: '2. Reunification & Boarding',
      checklist: '3. Evacuation Checklist',
      authorities: '4. Official Authorities',
      report: '5. Community Report Draft',
      glossary: '6. Privacy & Glossary',
    },
    loadingTitle: 'Loading pet accommodation directory',
    loadingMessage: 'Preparing bundled policy records, official sources, and privacy filters...',
    errorTitle: 'Could not load directory',
    errorMessage: 'The local directory snapshot could not be loaded. Retry to display static guidance safely.',
    emptyTitle: 'No matching providers found',
    emptyMessage: 'Adjust your state, verification tier, species, or search filters to view available records.',
    clearFilters: 'Clear all filters',
    filterLabels: {
      state: 'State / UT',
      tier: 'Verification status',
      providerType: 'Provider category',
      species: 'Accepted species',
      freshness: 'Freshness state',
      search: 'Search provider or policy',
      searchPlaceholder: 'Try crate, boarding, 1962, AWBI...',
      allStates: 'All listed states / UTs',
      allTiers: 'All tiers (incl. unconfirmed)',
      allTypes: 'All provider categories',
      allSpecies: 'All species',
      allFreshness: 'All freshness states',
    },
    tierDisclaimerUnconfirmed:
      'Unconfirmed community reports are shown separately with clear [UNCONFIRMED] tags and coarse zone names only.',
    reunificationHeading: 'Safe Animal Reunification & Temporary Boarding Guide',
    reunificationIntro:
      'If separated during an evacuation, follow official desks first and keep personal ownership proofs private until verified in person.',
    boardingQuestionsHeading: 'Questions to Ask Before Temporary Boarding Handover',
    safeLostFoundHeading: 'Build a Privacy-Safe Lost / Found Summary Draft (Unsent)',
    safeLostFoundNote:
      'Prepares a local redacted text summary using coarse ward/area only. Nothing is submitted or uploaded.',
    communityReportHeading: 'Draft an Unconfirmed Community Report or Policy Update (Unsent)',
    communityReportNote:
      'All drafts are automatically tagged [UNCONFIRMED], scrubbed of owner private details and exact locations, and kept strictly local for manual review or issue submission.',
    authoritiesHeading: 'Official Animal Welfare, Veterinary & Municipal Services',
    authoritiesIntro:
      'Every external link below uses a verified HTTPS .gov.in or .nic.in domain without query strings or tracking parameters.',
  },
  hi: {
    eyebrow: 'आपदा तैयारी और पशु कल्याण · मुद्दा #8093',
    title: 'सार्वजनिक आश्रय पालतू आवास एवं पशु पुनर्मिलन निर्देशिका',
    subtitle:
      'प्रकाशित आश्रय पालतू नीतियाँ, क्षमता/अपडेट स्थिति, सत्यापन तिथियाँ, स्पष्ट रूप से चिह्नित असत्यापित सामुदायिक रिपोर्ट, अस्थायी बोर्डिंग सहायता, आधिकारिक पशु कल्याण लिंक और सुरक्षित पुनर्मिलन मार्गदर्शन देखें।',
    skipToContent: 'मुख्य निर्देशिका सामग्री पर जाएँ',
    scopeNoticeTitle: 'केवल सूचना एवं मार्गदर्शन सहायता',
    scopeNoticeBody:
      'यह निर्देशिका कोई सरकारी पोर्टल, लाइव बेड-बुकिंग सेवा, पशु चिकित्सा निदान या आपातकालीन डिस्पैच प्रणाली नहीं है। नमूना नीतियाँ [DEMO] और असत्यापित सूचनाएँ [UNCONFIRMED] चिह्नित हैं। यात्रा से पहले कृपया संबंधित प्राधिकरण से स्थिति की पुष्टि करें।',
    privacyGuardTitle: 'सख्त गोपनीयता एवं संवेदनशील पशु सुरक्षा',
    privacyGuardBody:
      'अनुमति के बिना मालिक का निजी विवरण (नाम, फ़ोन, ईमेल, पहचान संख्या, घर का पता) या असुरक्षित पशुओं की सटीक GPS लोकेशन कभी प्रकाशित न करें। सभी स्थानीय ड्राफ्ट संवेदनशील जानकारी स्वतः हटाते (redact) हैं और फ़ाइल अपलोड स्वीकार नहीं करते।',
    offlineBanner:
      'आप अभी ऑफ़लाइन हैं। सभी स्थानीय मार्गदर्शिका, चेकलिस्ट, फ़िल्टर और गोपनीयता जाँच उपलब्ध हैं; आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    consentTitle: 'वैकल्पिक स्थानीय संग्रहण (डिफ़ॉल्ट रूप से बंद)',
    consentBody:
      'जब तक आप सहमति नहीं देते, यहाँ दर्ज कोई भी जानकारी किसी सर्वर या localStorage में सहेजी नहीं जाती। सहमति देने पर चेकलिस्ट व नोट्स स्वतः संपादित (redacted) होकर केवल इसी डिवाइस पर रहेंगे।',
    consentEnable: 'स्थानीय ब्राउज़र सेविंग चालू करें',
    consentDisable: 'बंद करें और सहेजा डेटा हटाएँ',
    storageMemoryNote: 'केवल वर्तमान सत्र (localStorage में कुछ भी सहेजा नहीं गया)',
    storageLocalNote: 'केवल इस डिवाइस पर ऑप्ट-इन localStorage सक्रिय (redacted)',
    printCompact: 'प्रिंट-अनुकूल लेआउट',
    printStandard: 'सामान्य लेआउट',
    emergencyHeading: 'आपातकालीन एवं आधिकारिक हेल्पलाइन',
    tabs: {
      directory: '1. प्रदाता निर्देशिका',
      reunification: '2. पुनर्मिलन व बोर्डिंग',
      checklist: '3. निकासी चेकलिस्ट',
      authorities: '4. आधिकारिक प्राधिकरण',
      report: '5. सामुदायिक रिपोर्ट ड्राफ्ट',
      glossary: '6. गोपनीयता व शब्दावली',
    },
    loadingTitle: 'निर्देशिका लोड हो रही है',
    loadingMessage: 'स्थानीय नीति रिकॉर्ड, आधिकारिक स्रोत और गोपनीयता फ़िल्टर तैयार किए जा रहे हैं...',
    errorTitle: 'निर्देशिका लोड नहीं हो सकी',
    errorMessage: 'स्थानीय डेटा लोड नहीं हो सका। पुनः प्रयास करें।',
    emptyTitle: 'कोई मेल खाने वाला प्रदाता नहीं मिला',
    emptyMessage: 'उपलब्ध रिकॉर्ड देखने के लिए राज्य, सत्यापन स्तर, प्रजाति या खोज फ़िल्टर बदलें।',
    clearFilters: 'सभी फ़िल्टर हटाएँ',
    filterLabels: {
      state: 'राज्य / केंद्र शासित प्रदेश',
      tier: 'सत्यापन स्थिति',
      providerType: 'प्रदाता श्रेणी',
      species: 'स्वीकृत प्रजातियाँ',
      freshness: 'अद्यतनता स्थिति',
      search: 'प्रदाता या नीति खोजें',
      searchPlaceholder: 'खोजें: बोर्डिंग, 1962, AWBI...',
      allStates: 'सभी राज्य / केंद्र शासित प्रदेश',
      allTiers: 'सभी स्तर (असत्यापित सहित)',
      allTypes: 'सभी प्रदाता श्रेणियाँ',
      allSpecies: 'सभी प्रजातियाँ',
      allFreshness: 'सभी अद्यतनता स्थितियाँ',
    },
    tierDisclaimerUnconfirmed:
      'असत्यापित सामुदायिक रिपोर्ट स्पष्ट [UNCONFIRMED] टैग और केवल सामान्य क्षेत्र नाम के साथ दिखाई जाती हैं।',
    reunificationHeading: 'सुरक्षित पशु पुनर्मिलन एवं अस्थायी बोर्डिंग मार्गदर्शिका',
    reunificationIntro:
      'निकासी के दौरान पशु से बिछड़ने पर पहले आधिकारिक डेस्क से संपर्क करें और निजी प्रमाण सार्वजनिक रूप से साझा न करें।',
    boardingQuestionsHeading: 'अस्थायी बोर्डिंग सौंपने से पहले पूछने योग्य प्रश्न',
    safeLostFoundHeading: 'गोपनीयता-सुरक्षित गुम/मिले पशु सारांश ड्राफ्ट (अप्रस्तुत)',
    safeLostFoundNote:
      'केवल सामान्य वार्ड/क्षेत्र का उपयोग करके स्थानीय redacted सारांश तैयार करता है। कोई डेटा भेजा नहीं जाता।',
    communityReportHeading: 'असत्यापित सामुदायिक रिपोर्ट या नीति सुधार ड्राफ्ट (अप्रस्तुत)',
    communityReportNote:
      'सभी ड्राफ्ट स्वतः [UNCONFIRMED] चिह्नित होते हैं और मालिक का निजी विवरण व सटीक पता स्वतः छिपाया जाता है।',
    authoritiesHeading: 'आधिकारिक पशु कल्याण, पशु चिकित्सा एवं नगर निकाय सेवाएँ',
    authoritiesIntro:
      'नीचे दिए गए सभी बाहरी लिंक सत्यापित HTTPS .gov.in या .nic.in डोमेन पर हैं (बिना ट्रैकिंग पैरामीटर)।',
  },
  ta: {
    eyebrow: 'பேரிடர் தயாரிப்பு மற்றும் விலங்கு நலன் · பிரச்சினை #8093',
    title: 'பொது தங்குமிட செல்லப்பிராணி இடவசதி & விலங்கு மீள்சேர்க்கை வழிகாட்டி',
    subtitle:
      'வெளியிடப்பட்ட தங்குமிட செல்லப்பிராணி கொள்கைகள், கொள்ளளவு/புதுப்பிப்பு நிலை, சரிபார்ப்புத் தேதிகள், தெளிவாகக் குறிக்கப்பட்ட உறுதிப்படுத்தப்படாத சமூகத் தகவல்கள், தற்காலிகப் பராமரிப்பு உதவி, அதிகாரப்பூர்வ விலங்கு நல இணைப்புகள் மற்றும் பாதுகாப்பான மீள்சேர்க்கை வழிகாட்டுதல்.',
    skipToContent: 'முக்கிய வழிகாட்டி உள்ளடக்கத்திற்குச் செல்லவும்',
    scopeNoticeTitle: 'தகவல் மற்றும் வழிகாட்டல் உதவி மட்டுமே',
    scopeNoticeBody:
      'இது அரசு இணையதளம், நேரடி இட முன்பதிவு சேவை, கால்நடை மருத்துவக் கண்டறிதல் அல்லது அவசர அனுப்புநர் அமைப்பு அல்ல. மாதிரி கொள்கைகள் [DEMO] எனவும் உறுதிப்படுத்தப்படாத தகவல்கள் [UNCONFIRMED] எனவும் குறிக்கப்பட்டுள்ளன. பயணிக்கும் முன் அதிகாரப்பூர்வ நிலையத்துடன் உறுதிசெய்யவும்.',
    privacyGuardTitle: 'கடுமையான தனியுரிமை & விலங்குப் பாதுகாப்பு',
    privacyGuardBody:
      'உரிமையாளர்களின் தனிப்பட்ட விவரங்கள் (பெயர், தொலைபேசி, மின்னஞ்சல், அடையாள எண்கள், வீட்டு முகவரி) அல்லது பாதுகாப்பற்ற விலங்குகளின் துல்லியமான GPS இடங்களை அனுமதியின்றி எப்போதும் வெளியிட வேண்டாம். அனைத்து உள்ளூர் வரைவுகளும் உணர்திறன் தகவல்களைத் தானாக மறைக்கின்றன.',
    offlineBanner:
      'நீங்கள் தற்போது ஆஃப்லைனில் உள்ளீர்கள். வழிகாட்டுதல்கள், சரிபார்ப்புப் பட்டியல் மற்றும் வடிகட்டிகள் தொடர்ந்து செயல்படும்; அதிகாரப்பூர்வ இணைய இணைப்புகளுக்கு இணையம் தேவை.',
    consentTitle: 'விருப்ப உள்ளூர் சேமிப்பு (இயல்புநிலையில் முடக்கப்பட்டுள்ளது)',
    consentBody:
      'நீங்கள் ஒப்புதல் அளிக்கும் வரை எந்தத் தகவலும் உங்கள் உலாவியை விட்டு வெளியேறாது அல்லது localStorage-இல் சேமிக்கப்படாது. ஒப்புதல் அளித்தால், தகவல்கள் மறைக்கப்பட்டு (redacted) இந்தச் சாதனத்தில் மட்டுமே சேமிக்கப்படும்.',
    consentEnable: 'உள்ளூர் சேமிப்பை இயக்கு',
    consentDisable: 'முடக்கி சேமித்த தரவை அழி',
    storageMemoryNote: 'தற்போதைய அமர்வு மட்டும் (localStorage-இல் சேமிக்கப்படவில்லை)',
    storageLocalNote: 'இந்தச் சாதனத்தில் மட்டும் ஒப்புதல் பெற்ற சேமிப்பு இயக்கத்தில் உள்ளது',
    printCompact: 'அச்சிட ஏற்ற வடிவம்',
    printStandard: 'சாதாரண வடிவம்',
    emergencyHeading: 'அவசர மற்றும் அதிகாரப்பூர்வ உதவி எண்கள்',
    tabs: {
      directory: '1. வழங்குநர் பட்டியல்',
      reunification: '2. மீள்சேர்க்கை & பராமரிப்பு',
      checklist: '3. வெளியேற்றப் பட்டியல்',
      authorities: '4. அதிகாரப்பூர்வ சேவைகள்',
      report: '5. சமூக அறிக்கை வரைவு',
      glossary: '6. தனியுரிமை & சொற்களஞ்சியம்',
    },
    loadingTitle: 'வழிகாட்டி ஏற்றப்படுகிறது',
    loadingMessage: 'கொள்கை பதிவுகள், அதிகாரப்பூர்வ இணைப்புகள் மற்றும் தனியுரிமை வடிகட்டிகள் தயாராகின்றன...',
    errorTitle: 'வழிகாட்டியை ஏற்ற முடியவில்லை',
    errorMessage: 'உள்ளூர் தரவைத் தொடங்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    emptyTitle: 'பொருந்தும் வழங்குநர்கள் இல்லை',
    emptyMessage: 'கிடைக்கும் பதிவுகளைக் காண மாநிலம், சரிபார்ப்பு நிலை, உயிரினம் அல்லது தேடல் வடிகட்டிகளை மாற்றவும்.',
    clearFilters: 'வடிகட்டிகளை அழி',
    filterLabels: {
      state: 'மாநிலம் / யூனியன் பிரதேசம்',
      tier: 'சரிபார்ப்பு நிலை',
      providerType: 'வழங்குநர் வகை',
      species: 'அனுமதிக்கப்படும் விலங்குகள்',
      freshness: 'புதுப்பிப்பு நிலை',
      search: 'வழங்குநர் அல்லது கொள்கை தேடு',
      searchPlaceholder: 'தேடு: boarding, 1962, AWBI...',
      allStates: 'அனைத்து மாநிலங்களும்',
      allTiers: 'அனைத்து நிலைகளும் (உறுதிப்படுத்தப்படாதவை உட்பட)',
      allTypes: 'அனைத்து வகைகளும்',
      allSpecies: 'அனைத்து விலங்குகளும்',
      allFreshness: 'அனைத்து புதுப்பிப்பு நிலைகளும்',
    },
    tierDisclaimerUnconfirmed:
      'உறுதிப்படுத்தப்படாத சமூகத் தகவல்கள் தெளிவான [UNCONFIRMED] குறியீடு மற்றும் பொதுப் பகுதிப் பெயருடன் மட்டுமே காட்டப்படுகின்றன.',
    reunificationHeading: 'பாதுகாப்பான விலங்கு மீள்சேர்க்கை மற்றும் தற்காலிகப் பராமரிப்பு வழிகாட்டி',
    reunificationIntro:
      'வெளியேற்றத்தின் போது பிரிந்துவிட்டால், முதலில் அதிகாரப்பூர்வ மையங்களைத் தொடர்புகொண்டு தனிப்பட்ட ஆதாரங்களைப் பாதுகாப்பாக வைத்திருக்கவும்.',
    boardingQuestionsHeading: 'தற்காலிகப் பராமரிப்பில் ஒப்படைக்கும் முன் கேட்க வேண்டிய கேள்விகள்',
    safeLostFoundHeading: 'தனியுரிமை-பாதுகாப்பான காணாமல் போன/கிடைத்த சுருக்க வரைவு (அனுப்பப்படாது)',
    safeLostFoundNote:
      'பொது வார்டு/பகுதியை மட்டும் கொண்டு உள்ளூர் redacted சுருக்கத்தை உருவாக்குகிறது. எதுவும் அனுப்பப்படாது.',
    communityReportHeading: 'உறுதிப்படுத்தப்படாத சமூக அறிக்கை / கொள்கை புதுப்பிப்பு வரைவு (அனுப்பப்படாது)',
    communityReportNote:
      'அனைத்து வரைவுகளும் [UNCONFIRMED] எனக் குறிக்கப்பட்டு தனிப்பட்ட விவரங்கள் மற்றும் துல்லிய இடங்கள் தானாக நீக்கப்படுகின்றன.',
    authoritiesHeading: 'அதிகாரப்பூர்வ விலங்கு நலன், கால்நடை & நகராட்சி சேவைகள்',
    authoritiesIntro:
      'கீழே உள்ள அனைத்து வெளிப்புற இணைப்புகளும் சரிபார்க்கப்பட்ட HTTPS .gov.in அல்லது .nic.in தளங்களாகும்.',
  },
});

export function t(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}
