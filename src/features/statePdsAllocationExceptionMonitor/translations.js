/**
 * @file translations.js
 * @description Multilingual (English & Hindi) plain-language UI copy and
 * glossary definitions for State PDS Stock Allocation & FPS Exception Monitor (#5801).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Public Distribution System · Transparency & Preparation',
    badge: 'Local Guide · Not Live Stock',
    title: 'State PDS Ration Stock Allocation & Fair Price Shop Exception Monitor',
    subtitle:
      'Find source-linked state ration allocation notices, compare notice versions, separate authorities strictly, and prepare a private local exception record with clear next steps.',
    skipLink: 'Skip to main workspace',
    disclaimerTitle: 'Civic Help Setu is not a government portal or live stock feed',
    disclaimerBody:
      'This tool explains publicly documented processes, shows source freshness dates, and helps you prepare notes locally. It does NOT approve applications, verify government records, display live Fair Price Shop inventory, or file official complaints.',
    plainToggleOn: 'Plain Language: ON',
    plainToggleOff: 'Plain Language',
    printPreviewOn: 'Exit Print View',
    printPreviewOff: 'Print View',
    printNow: 'Print / Save PDF',
    offlineBanner:
      'You appear to be offline or on a poor connection. The cached reference catalog and your local drafts remain available, but external government links need internet access.',
    loadingTitle: 'Loading PDS monitor catalog',
    loadingMsg: 'Preparing source-linked jurisdiction records and document provenance...',
    errorTitle: 'Could not load PDS monitor data',
    errorMsg: 'A temporary error occurred while preparing the local catalog. Retry or review your saved local drafts.',
    tabs: {
      overview: '1. Overview & Authority',
      directory: '2. Search & Summaries',
      workflow: '3. Exception Workflow',
      documents: '4. Notices & Versions',
      review: '5. Public Info Review',
    },
    glossaryTitle: 'Plain-Language Civic Dictionary',
    privacyNotice:
      'Privacy by design: Drafts stay on this device unless you export them. Do not enter Aadhaar, PAN, phone numbers, email addresses, OTPs, or full ration card numbers.',
    purgeBtn: 'Delete Saved Local Data',
    resumeTitle: 'Unfinished draft found on this device',
    resumeBtn: 'Resume Saved Draft',
    discardBtn: 'Discard Draft',
    sessionOnlyLabel: 'Session-only mode (do not save to browser storage)',
    unavailableLabel: 'Unavailable — not published by official source',
    incompleteBanner:
      'Some records have missing or unpublished fields. Missing details are shown honestly as unavailable rather than estimated.',
    conflictBanner:
      'Conflicting or unverified official notices exist in this jurisdiction. Confirm with the responsible office before relying on any contested rule.',
    staleBanner:
      'Some sources in this view have not been verified in more than 180 days. Rules, dealers, or timings may have changed.',
    localStatusNote:
      'Status events below record your local preparation only. Civic Help Setu does not receive or fabricate live government status.',
  },
  hi: {
    eyebrow: 'सार्वजनिक वितरण प्रणाली · पारदर्शिता और तैयारी',
    badge: 'स्थानीय मार्गदर्शिका · लाइव स्टॉक नहीं',
    title: 'राज्य पीडीएस राशन स्टॉक आवंटन एवं उचित मूल्य दुकान अपवाद मॉनिटर',
    subtitle:
      'स्रोत-लिंक की गई राज्य राशन आवंटन सूचनाएँ खोजें, सूचना संस्करणों की तुलना करें, विभागों को अलग रखें और स्पष्ट अगले कदमों के साथ निजी स्थानीय अपवाद विवरण तैयार करें।',
    skipLink: 'मुख्य कार्यक्षेत्र पर जाएँ',
    disclaimerTitle: 'Civic Help Setu कोई सरकारी पोर्टल या लाइव स्टॉक फ़ीड नहीं है',
    disclaimerBody:
      'यह उपकरण सार्वजनिक प्रक्रियाओं को सरल भाषा में समझाता है, स्रोत जाँच तिथियाँ दिखाता है और स्थानीय नोट्स तैयार करने में मदद करता है। यह आवेदन स्वीकृत नहीं करता, सरकारी रिकॉर्ड सत्यापित नहीं करता, लाइव दुकान स्टॉक नहीं दिखाता और न ही आधिकारिक शिकायत दर्ज करता है।',
    plainToggleOn: 'सरल भाषा: चालू',
    plainToggleOff: 'सरल भाषा',
    printPreviewOn: 'प्रिंट दृश्य बंद करें',
    printPreviewOff: 'प्रिंट दृश्य',
    printNow: 'प्रिंट / PDF सहेजें',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं या नेटवर्क धीमा है। सहेजी गई संदर्भ सूची और आपके स्थानीय मसौदे उपलब्ध हैं, लेकिन बाहरी सरकारी लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'पीडीएस मॉनिटर सूची लोड हो रही है',
    loadingMsg: 'स्रोत-लिंक किए गए क्षेत्राधिकार रिकॉर्ड तैयार हो रहे हैं...',
    errorTitle: 'पीडीएस मॉनिटर डेटा लोड नहीं हो सका',
    errorMsg: 'स्थानीय सूची तैयार करते समय समस्या आई। पुनः प्रयास करें या स्थानीय मसौदे देखें।',
    tabs: {
      overview: '1. परिचय और विभाग',
      directory: '2. खोज और सारांश',
      workflow: '3. अपवाद कार्यप्रवाह',
      documents: '4. सूचनाएँ और संस्करण',
      review: '5. जन-सूचना समीक्षा',
    },
    glossaryTitle: 'सरल भाषा नागरिक शब्दावली',
    privacyNotice:
      'गोपनीयता सुरक्षा: आपके मसौदे केवल इसी डिवाइस पर रहते हैं। कृपया आधार, पैन, मोबाइल नंबर, ईमेल, OTP या पूरा राशन कार्ड नंबर दर्ज न करें।',
    purgeBtn: 'सहेजा गया स्थानीय डेटा हटाएँ',
    resumeTitle: 'इस डिवाइस पर एक अधूरा मसौदा मिला',
    resumeBtn: 'मसौदा जारी रखें',
    discardBtn: 'मसौदा हटाएँ',
    sessionOnlyLabel: 'केवल इस सत्र के लिए (ब्राउज़र में सहेजें नहीं)',
    unavailableLabel: 'उपलब्ध नहीं — आधिकारिक स्रोत द्वारा प्रकाशित नहीं',
    incompleteBanner:
      'कुछ रिकॉर्ड में जानकारी अधूरी या अप्रकाशित है। हम अनुमान नहीं लगाते; अधूरी जानकारी स्पष्ट रूप से अनुपलब्ध दिखाई जाती है।',
    conflictBanner:
      'इस क्षेत्राधिकार में परस्पर विरोधी या असत्यापित आधिकारिक सूचनाएँ हैं। निर्णय लेने से पहले संबंधित कार्यालय से पुष्टि करें।',
    staleBanner:
      'इस दृश्य के कुछ स्रोत 180 दिनों से अधिक समय से दोबारा सत्यापित नहीं हुए हैं। नियम या दुकान विवरण बदल सकते हैं।',
    localStatusNote:
      'नीचे की स्थिति केवल आपकी स्थानीय तैयारी को दर्शाती है। Civic Help Setu लाइव सरकारी स्थिति प्राप्त या तैयार नहीं करता।',
  },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Fair Price Shop (FPS)',
    plainEn: 'The authorised local ration shop (often called a Kotedar or PDS shop) where eligible families collect subsidised or free foodgrain.',
    plainHi: 'अधिकृत स्थानीय राशन दुकान (कोटेदार) जहाँ पात्र परिवार राशन प्राप्त करते हैं।',
  },
  {
    term: 'Allocation Cycle',
    plainEn: 'The official monthly period for which a state department releases foodgrain quotas to districts and ration shops.',
    plainHi: 'वह मासिक अवधि जिसके लिए राज्य विभाग जिलों और दुकानों को राशन कोटा जारी करता है।',
  },
  {
    term: 'e-PoS Slip',
    plainEn: 'The printed receipt from the electronic machine confirming how much grain was issued after authentication.',
    plainHi: 'इलेक्ट्रॉनिक मशीन से निकलने वाली रसीद जो दिए गए राशन की मात्रा दर्शाती है।',
  },
  {
    term: 'AAY / PHH',
    plainEn: 'Antyodaya Anna Yojana (AAY) generally receives a fixed household quota (35 kg/month under NFSA), while Priority Household (PHH) generally receives 5 kg per listed member/month.',
    plainHi: 'AAY परिवार को सामान्यतः प्रति परिवार 35 किग्रा और PHH परिवार को प्रति सदस्य 5 किग्रा अनाज मिलता है।',
  },
  {
    term: 'ONORC',
    plainEn: 'One Nation One Ration Card lets eligible migrant cardholders collect grain from another authorised FPS using e-PoS portability.',
    plainHi: 'एक राष्ट्र एक राशन कार्ड सुविधा जिससे प्रवासी पात्र परिवार किसी अन्य अधिकृत दुकान से राशन ले सकते हैं।',
  },
  {
    term: 'Superseded / Withdrawn Notice',
    plainEn: 'A superseded notice has been replaced by a newer circular. A withdrawn notice was cancelled and should no longer be used.',
    plainHi: 'निरस्त (withdrawn) या प्रतिस्थापित (superseded) सूचना अब लागू नहीं मानी जानी चाहिए।',
  },
  {
    term: 'Unavailable Field',
    plainEn: 'Information not published by the official portal. Civic Help Setu never guesses or fills missing official figures with zero.',
    plainHi: 'ऐसी जानकारी जो आधिकारिक पोर्टल पर प्रकाशित नहीं है। हम अनुमान लगाकर शून्य नहीं लिखते।',
  },
]);
