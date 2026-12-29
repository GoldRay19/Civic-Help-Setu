/**
 * @file translations.js
 * @description Plain-language UI strings (English & Hindi) for the Municipal
 * Trade Waste and Bulk Waste Generator Compliance Navigator (#7314).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Service Workflow · Solid Waste Rules',
    badge: 'Independent Guide',
    title: 'Municipal Trade Waste & Bulk Waste Generator Compliance Navigator',
    subtitle:
      'City-aware guidance for Bulk Waste Generator (BWG) duties, four-stream segregation records, authorised collection, fees/penalties, and municipal inspections — distinguishing national rules from local by-laws.',
    scopeHeading: 'Independent informational platform — not a government service',
    scopeBody:
      'Civic Help Setu is not affiliated with MoEFCC, CPCB, any State Pollution Control Board, or any municipal corporation. This workflow does not issue registrations, file annual returns, verify live payment or compliance status, or provide legal advice. Confirm current fees, penalties, and obligations on the official portal or at your local ward office.',
    privacyHeading: 'Privacy & data-minimization safeguard',
    privacyBody:
      'Do not enter Aadhaar, PAN, GSTIN, phone numbers, email addresses, bank/UPI details, trade-licence numbers, notice numbers, or owner/inspector names. File uploads are disabled. Entries are stored only locally in your browser (or memory fallback) and never submitted to any government portal.',
    offlineBanner:
      'You appear to be offline. Official portal links cannot be fetched live; cached local guidance and your browser-local segregation register remain usable.',
    compactPrint: 'Print-friendly view',
    exitCompactPrint: 'Exit print view',
    loadingTitle: 'Loading compliance navigator',
    loadingMessage: 'Preparing national SWM Rules, municipal by-law comparisons, and source metadata...',
    errorTitle: 'Unable to display compliance navigator',
    errorMessage:
      'A local catalog view error occurred. You can retry loading the guide or verify obligations directly with your municipal corporation Solid Waste Management department.',
    tabs: {
      routing: '1. City Routing & Applicability',
      rules: '2. National vs Local Rules',
      segregation: '3. Segregation & Evidence',
      register: '4. Local Log & Inspections',
      sources: '5. Sources & Escalation',
    },
  },
  hi: {
    eyebrow: 'नागरिक सेवा कार्यप्रवाह · ठोस अपशिष्ट नियम',
    badge: 'स्वतंत्र मार्गदर्शिका',
    title: 'नगरपालिका ट्रेड वेस्ट और बल्क वेस्ट जनरेटर अनुपालन नेविगेटर',
    subtitle:
      'बल्क वेस्ट जनरेटर (BWG) कर्तव्यों, चार-स्ट्रीम पृथक्करण रिकॉर्ड, अधिकृत संग्रहण, शुल्क/जुर्माना जानकारी और नगरपालिका निरीक्षण के लिए शहर-आधारित मार्गदर्शिका — राष्ट्रीय नियमों और स्थानीय उप-नियमों में स्पष्ट अंतर के साथ।',
    scopeHeading: 'स्वतंत्र सूचनात्मक मंच — सरकारी सेवा नहीं',
    scopeBody:
      'Civic Help Setu किसी भी मंत्रालय, CPCB, राज्य प्रदूषण नियंत्रण बोर्ड या नगर निगम से संबद्ध नहीं है। यह टूल पंजीकरण जारी नहीं करता, वार्षिक रिटर्न दाखिल नहीं करता, लाइव अनुपालन स्थिति नहीं दिखाता और न ही कानूनी सलाह देता है। वर्तमान शुल्क और नियमों की पुष्टि आधिकारिक पोर्टल या वार्ड कार्यालय से करें।',
    privacyHeading: 'गोपनीयता एवं डेटा न्यूनीकरण सुरक्षा',
    privacyBody:
      'आधार, पैन, GSTIN, फोन नंबर, ईमेल, बैंक/UPI विवरण, ट्रेड लाइसेंस या नोटिस नंबर और किसी व्यक्ति का नाम दर्ज न करें। फ़ाइल अपलोड अक्षम है। आपका रिकॉर्ड केवल आपके ब्राउज़र में स्थानीय रूप से सहेजा जाता है।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। आधिकारिक पोर्टल लिंक लाइव नहीं खुल पाएंगे; स्थानीय मार्गदर्शिका और आपका ब्राउज़र-स्थानीय रजिस्टर उपलब्ध रहेगा।',
    compactPrint: 'प्रिंट-अनुकूल दृश्य',
    exitCompactPrint: 'प्रिंट दृश्य बंद करें',
    loadingTitle: 'अनुपालन नेविगेटर लोड हो रहा है',
    loadingMessage: 'राष्ट्रीय SWM नियम, स्थानीय उप-नियम तुलना और स्रोत विवरण तैयार किए जा रहे हैं...',
    errorTitle: 'अनुपालन नेविगेटर प्रदर्शित नहीं हो सका',
    errorMessage:
      'स्थानीय दृश्य में त्रुटि आई है। पुनः प्रयास करें या सीधे नगर निगम के ठोस अपशिष्ट प्रबंधन विभाग से जानकारी लें।',
    tabs: {
      routing: '1. शहर रूटिंग और पात्रता',
      rules: '2. राष्ट्रीय बनाम स्थानीय नियम',
      segregation: '3. पृथक्करण और साक्ष्य',
      register: '4. स्थानीय लॉग और निरीक्षण',
      sources: '5. स्रोत और शिकायत निवारण',
    },
  },
});
