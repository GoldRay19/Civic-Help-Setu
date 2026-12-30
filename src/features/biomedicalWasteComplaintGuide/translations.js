/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) copy for Issue #7822.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Environment & Public Health · BMWM Rules, 2016',
    title: 'Biomedical Waste Facility Complaint and Compliance Information Guide',
    subtitle:
      'Identify the competent pollution-control authority, understand Schedule I colour-coded rules, protect patient identities, prepare safe factual evidence, and track local follow-up reminders without transmitting personal data.',
    skipToContent: 'Skip to main guide content',
    offlineBanner:
      'You are currently offline. All local guidance, checklists, redaction checks, and saved notes remain available; official portal links need internet access.',
    tabs: {
      route: '1. Route & Safety',
      segregation: '2. Rules & Categories',
      evidence: '3. Evidence & Privacy',
      log: '4. Local Incident Log',
      escalation: '5. Follow-Up & Escalation',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
    },
    consentBannerTitle: 'Optional Local Storage (Off by Default)',
    consentBannerBody:
      'Nothing entered here is sent to any server or stored in localStorage until you opt in. When enabled, notes are automatically redacted and stored only on this browser.',
    consentEnable: 'Enable local browser saving',
    consentDisable: 'Disable & wipe saved data',
    compactPrint: 'Print-friendly layout',
    standardPrint: 'Standard layout',
    storageMemoryNote: 'Session memory only (nothing persisted to localStorage)',
    storageLocalNote: 'Opt-in localStorage active on this device only',
    loadingTitle: 'Loading biomedical waste guide',
    loadingMessage: 'Preparing local BMWM Rules, 2016 catalog and jurisdiction routing...',
    errorTitle: 'Could not load biomedical waste guide',
    errorMessage: 'The local catalog could not be initialized. Retry to reload static guidance safely.',
    emptyTitle: 'No local incident notes saved yet',
    emptyMessage:
      'Add a redacted factual note above or load the clearly labeled illustrative example to see how local follow-up tracking works.',
  },
  hi: {
    eyebrow: 'पर्यावरण और जन स्वास्थ्य · बायो-मेडिकल कचरा नियम, 2016',
    title: 'बायो-मेडिकल कचरा सुविधा शिकायत और अनुपालन सूचना मार्गदर्शिका',
    subtitle:
      'सक्षम प्रदूषण नियंत्रण बोर्ड (SPCB/PCC) की पहचान करें, रंग-कोडित अनुसूची I नियम समझें, रोगी की पहचान सुरक्षित रखें, सुरक्षित तथ्य-आधारित साक्ष्य तैयार करें, और बिना व्यक्तिगत डेटा भेजे स्थानीय फ़ॉलो-अप नोट्स सहेजें।',
    skipToContent: 'मुख्य मार्गदर्शिका सामग्री पर जाएँ',
    offlineBanner:
      'आप अभी ऑफ़लाइन हैं। सभी स्थानीय मार्गदर्शिका, चेकलिस्ट और गोपनीयता जाँच उपलब्ध हैं; आधिकारिक पोर्टल लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    tabs: {
      route: '1. प्राधिकरण व सुरक्षा',
      segregation: '2. नियम व श्रेणियाँ',
      evidence: '3. साक्ष्य व गोपनीयता',
      log: '4. स्थानीय नोट्स',
      escalation: '5. फ़ॉलो-अप व अपील',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
    },
    consentBannerTitle: 'वैकल्पिक स्थानीय संग्रहण (डिफ़ॉल्ट रूप से बंद)',
    consentBannerBody:
      'जब तक आप सहमति नहीं देते, यहाँ दर्ज कोई भी जानकारी किसी सर्वर या ब्राउज़र localStorage में सहेजी नहीं जाती। सहमति देने पर नोट्स स्वतः संपादित (redacted) होकर केवल इसी डिवाइस पर रहेंगे।',
    consentEnable: 'स्थानीय ब्राउज़र सेविंग चालू करें',
    consentDisable: 'बंद करें और सहेजा डेटा हटाएँ',
    compactPrint: 'प्रिंट-अनुकूल लेआउट',
    standardPrint: 'सामान्य लेआउट',
    storageMemoryNote: 'केवल वर्तमान सत्र (localStorage में कुछ भी सहेजा नहीं गया)',
    storageLocalNote: 'केवल इस डिवाइस पर ऑप्ट-इन localStorage सक्रिय',
    loadingTitle: 'बायो-मेडिकल कचरा मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'स्थानीय BMWM नियम 2016 डेटा और राज्य रूटिंग तैयार की जा रही है...',
    errorTitle: 'मार्गदर्शिका लोड नहीं हो सकी',
    errorMessage: 'स्थानीय कैटलॉग प्रारंभ नहीं हो सका। पुनः प्रयास करें।',
    emptyTitle: 'अभी कोई स्थानीय घटना नोट सहेजा नहीं गया है',
    emptyMessage:
      'ऊपर एक संपादित (redacted) नोट जोड़ें या केवल प्रदर्शन हेतु उपलब्ध नमूना प्रविष्टि लोड करें।',
  },
});
