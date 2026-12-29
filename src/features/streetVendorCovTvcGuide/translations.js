/**
 * @file translations.js
 * @description Plain-language bilingual UI strings (English & Hindi) and
 * regulatory glossary for Street Vendor CoV & TVC Guide (#7297).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Independent Civic Information Guide · Issue #7297',
    title: 'Street Vendor Certificate of Vending & Town Vending Committee Guide',
    subtitle:
      'Jurisdiction-aware guidance for vendor survey checks, Certificate of Vending (CoV) applications, renewals, vending-zone rules, fee transparency, official TVC contacts, grievance steps, and local source maintenance.',
    safeguardBannerTitle: 'Independent Informational Platform — Not a Government Portal',
    safeguardBannerBody:
      'Civic Help Setu is not affiliated with any Ministry, State Government, Urban Local Body (ULB), or Town Vending Committee (TVC). This guide does NOT check live survey status, submit applications, issue certificates, guarantee vending spots, or collect Aadhaar/bank details. All notes stay on this device only.',
    offlineBanner:
      'You are offline. Reference guidance and local notes remain available on this device, but external government portals cannot be opened until you reconnect.',
    modeCitizen: 'Citizen Guide',
    modeAdmin: 'Admin Maintenance (Local Preview)',
    printBtn: 'Print Summary',
    tabs: {
      workflow: 'Workflow Router',
      zones: 'Zones & PM SVANidhi',
      contacts: 'TVC & ULB Contacts',
      checklist: 'Evidence & Tracker',
      grievance: 'Grievance Draft',
      sources: 'Sources & Glossary',
    },
    adminBannerTitle: 'Administrator Data Maintenance Workspace (Local Staging Only)',
    adminBannerBody:
      'Edits saved here are stored ONLY in this browser as a staging preview for maintainers. They do NOT publish to live government systems or overwrite other users’ views. Export a sanitized JSON/CSV bundle to submit changes through repository review.',
    loadingTitle: 'Loading guide data',
    loadingMessage: 'Preparing jurisdiction-aware rules and source metadata...',
    errorTitle: 'Could not initialize the guide',
    emptySearchTitle: 'No matching local-body contacts found',
    emptySearchMessage:
      'This directory only shows verified or explicitly unindexed entries. Try another city/ULB name or use the National Government Services Portal to locate your municipality.',
    emptyTrackerTitle: 'No follow-up steps logged yet',
    emptyTrackerMessage:
      'Use the form below to keep a private, masked checklist of survey checks, submissions, receipts, or grievance follow-ups on this device.',
    noLiveStatusNote: 'Static reference only — no live government portal integration.',
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक जानकारी मार्गदर्शिका · Issue #7297',
    title: 'स्ट्रीट वेंडर वेंडिंग प्रमाण-पत्र (CoV) और टाउन वेंडिंग कमेटी (TVC) मार्गदर्शिका',
    subtitle:
      'सर्वे स्थिति की जाँच, वेंडिंग प्रमाण-पत्र आवेदन, नवीनीकरण, वेंडिंग ज़ोन नियम, शुल्क पारदर्शिता, आधिकारिक TVC संपर्क, शिकायत निवारण और स्रोत रखरखाव के लिए अधिकार-क्षेत्र आधारित मार्गदर्शिका।',
    safeguardBannerTitle: 'स्वतंत्र जानकारी मंच — सरकारी पोर्टल नहीं',
    safeguardBannerBody:
      'Civic Help Setu किसी भी मंत्रालय, राज्य सरकार, नगर निकाय (ULB) या टाउन वेंडिंग कमेटी (TVC) से संबद्ध नहीं है। यह टूल लाइव सर्वे स्थिति नहीं दिखाता, आवेदन जमा नहीं करता, प्रमाण-पत्र या स्थान की गारंटी नहीं देता, और आधार या बैंक विवरण नहीं माँगता। सभी नोट्स केवल इसी डिवाइस पर सुरक्षित रहते हैं।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। मार्गदर्शिका और स्थानीय नोट्स उपलब्ध हैं, लेकिन आधिकारिक सरकारी लिंक इंटरनेट जुड़ने पर ही खुलेंगे।',
    modeCitizen: 'नागरिक मार्गदर्शिका',
    modeAdmin: 'एडमिन रखरखाव (स्थानीय पूर्वावलोकन)',
    printBtn: 'सारांश प्रिंट करें',
    tabs: {
      workflow: 'वर्कफ़्लो राउटर',
      zones: 'ज़ोन व PM SVANidhi',
      contacts: 'TVC व ULB संपर्क',
      checklist: 'दस्तावेज़ व ट्रैकर',
      grievance: 'शिकायत ड्राफ्ट',
      sources: 'स्रोत व शब्दावली',
    },
    adminBannerTitle: 'एडमिनिस्ट्रेटर डेटा रखरखाव कार्यक्षेत्र (केवल स्थानीय पूर्वावलोकन)',
    adminBannerBody:
      'यहाँ किए गए बदलाव केवल इस ब्राउज़र में सहेजे जाते हैं। वे किसी सरकारी सिस्टम या अन्य उपयोगकर्ताओं के लिए प्रकाशित नहीं होते। PR समीक्षा हेतु साफ (sanitized) JSON/CSV बंडल एक्सपोर्ट करें।',
    loadingTitle: 'मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'अधिकार-क्षेत्र नियम और स्रोत विवरण तैयार हो रहे हैं...',
    errorTitle: 'मार्गदर्शिका लोड नहीं हो सकी',
    emptySearchTitle: 'कोई मेल खाने वाला नगर निकाय संपर्क नहीं मिला',
    emptySearchMessage:
      'यह निर्देशिका केवल सत्यापित या स्पष्ट रूप से असत्यापित प्रविष्टियाँ दिखाती है। कोई दूसरा शहर खोजें या National Government Services Portal देखें।',
    emptyTrackerTitle: 'अभी कोई फ़ॉलो-अप चरण दर्ज नहीं है',
    emptyTrackerMessage:
      'अपने डिवाइस पर सर्वे जाँच, आवेदन रसीद या शिकायत फ़ॉलो-अप का निजी, सुरक्षित रिकॉर्ड रखने के लिए नीचे फ़ॉर्म भरें।',
    noLiveStatusNote: 'केवल स्थिर संदर्भ जानकारी — कोई लाइव सरकारी पोर्टल एकीकरण नहीं।',
  },
});

export const STATUS_LABELS = Object.freeze({
  verified: { label: 'Verified (within window)', symbol: '✓', tone: 'verified' },
  unverified: { label: 'Not verified — check official notice', symbol: '?', tone: 'unverified' },
  stale: { label: 'Stale — re-verification overdue', symbol: '⚠', tone: 'stale' },
  conflicting: { label: 'Conflicting guidance', symbol: '⚡', tone: 'conflicting' },
  expired: { label: 'Expired notice/window', symbol: '✕', tone: 'expired' },
  unavailable: { label: 'Unavailable / not indexed', symbol: '∅', tone: 'unavailable' },
  missing_date: { label: 'Missing verification date', symbol: '?', tone: 'unverified' },
  future_date: { label: 'Invalid future verification date', symbol: '⚠', tone: 'conflicting' },
  invalid_url: { label: 'Invalid or non-official URL', symbol: '✕', tone: 'expired' },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'CoV (Certificate of Vending)',
    definition: 'Statutory certificate issued under Section 4 of the Street Vendors Act, 2014 recognizing a vendor under local terms and conditions.',
  },
  {
    term: 'TVC (Town Vending Committee)',
    definition: 'Statutory local committee (Section 22) responsible for surveys, issuing/managing CoVs, and vending-plan recommendations. Includes street-vendor representation.',
  },
  {
    term: 'GRC (Grievance Redressal Committee)',
    definition: 'Committee under Section 20 headed by a retired Civil Judge or Judicial Magistrate to resolve street-vendor disputes.',
  },
  {
    term: 'ULB (Urban Local Body)',
    definition: 'Municipal Corporation, Municipal Council, or Nagar Panchayat implementing street-vending rules in a city or town.',
  },
  {
    term: 'Survey (Section 3)',
    definition: 'Periodic identification of existing street vendors by the TVC (at least once every 5 years under the central Act).',
  },
  {
    term: 'Panchnama / Seizure Memo',
    definition: 'Written, itemized list of seized goods prepared on the spot with witness/officer acknowledgement under Section 19.',
  },
  {
    term: 'PM SVANidhi & LoR',
    definition: 'A central working-capital loan scheme (Letter of Recommendation for credit). Separate from CoV; it does NOT grant vending-zone rights.',
  },
  {
    term: 'DAY-NULM',
    definition: 'Deendayal Antyodaya Yojana – National Urban Livelihoods Mission, supporting urban street-vendor programmes through State/ULB agencies.',
  },
]);
