/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for Issue #7495.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Transparency Guide · Rural Governance',
    title: 'Panchayat Resolution and Local Development Work Transparency Portal Guide',
    subtitle:
      'Trace Gram Sabha resolutions, GPDP work plans, official portal records, freshness status, and unverified community observations in one clear, privacy-safe citizen workflow.',
    badge: 'Informational Guide Only',
    disclaimerTitle: 'Not an Official Government Portal, Audit Verdict, or Filing Service',
    disclaimerBody:
      'Civic Help Setu does not host official Gram Sabha minutes, confirm work completion, investigate corruption, or transmit reports off your device. Always verify resolutions and vouchers against official Panchayat registers or .gov.in/.nic.in portals.',
    safetyTitle: 'Safety & Privacy Reminder',
    safetyBody:
      'Do not enter Aadhaar, PAN, phone numbers, bank/IFSC details, job card IDs, 5+ decimal GPS coordinates, or private individuals’ names. For threats or retaliation, contact 112, local police, and DLSA free legal aid (nalsa.gov.in).',
    offlineTitle: 'You are currently offline',
    offlineBody:
      'Local checklists, saved official references, and community observation drafts remain accessible on-device. External .gov.in/.nic.in portal links require internet connectivity.',
    loadingTitle: 'Loading Panchayat transparency guide',
    loadingMessage: 'Preparing jurisdiction profiles, workflow stages, and official source provenance...',
    errorTitle: 'Could not load Panchayat transparency catalog',
    errorMessage: 'A temporary local rendering issue prevented the catalog from loading. Retry to restore the offline guide.',
    compactLabel: 'Compact / Print View',
    tabs: {
      workflow: '1. Authority & Workflow',
      checklist: '2. Checklist & Conflicts',
      sources: '3. Official Sources',
      tracker: '4. Tracker & Reports',
      escalation: '5. Escalation & Glossary',
    },
    separationBannerTitle: 'Strict Separation: Official References vs. Unverified Community Reports',
    separationBannerBody:
      'Community observations entered here are stored in a separate lane, tagged "Unverified — Pending Official Check", and never merged into official record counts or marked confirmed.',
  },
  hi: {
    eyebrow: 'नागरिक पारदर्शिता मार्गदर्शिका · ग्रामीण शासन',
    title: 'पंचायत प्रस्ताव और स्थानीय विकास कार्य पारदर्शिता पोर्टल मार्गदर्शिका',
    subtitle:
      'ग्राम सभा प्रस्ताव, GPDP कार्य योजनाएँ, आधिकारिक पोर्टल रिकॉर्ड, स्रोत ताज़गी (freshness) और असत्यापित सामुदायिक टिप्पणियों को एक गोपनीयता-सुरक्षित वर्कफ़्लो में देखें।',
    badge: 'केवल सूचना मार्गदर्शिका',
    disclaimerTitle: 'यह आधिकारिक सरकारी पोर्टल, ऑडिट निर्णय या शिकायत दर्ज करने की सेवा नहीं है',
    disclaimerBody:
      'Civic Help Setu आधिकारिक ग्राम सभा कार्यवृत्त होस्ट नहीं करता और न ही कोई रिपोर्ट बाहर भेजता है। किसी भी कार्य या प्रस्ताव की पुष्टि हमेशा आधिकारिक पंचायत रजिस्टर या .gov.in/.nic.in पोर्टल से करें।',
    safetyTitle: 'सुरक्षा एवं गोपनीयता चेतावनी',
    safetyBody:
      'आधार, पैन, फ़ोन नंबर, बैंक/IFSC विवरण, जॉब कार्ड आईडी, सटीक GPS निर्देशांक या निजी नाम दर्ज न करें। किसी खतरे या धमकी की स्थिति में 112, स्थानीय पुलिस और DLSA (nalsa.gov.in) से संपर्क करें।',
    offlineTitle: 'आप अभी ऑफ़लाइन हैं',
    offlineBody:
      'आपकी जाँच-सूची और सहेजे गए संदर्भ डिवाइस पर उपलब्ध हैं। बाहरी सरकारी पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'पंचायत पारदर्शिता मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'राज्य नियम, कार्य चरण और आधिकारिक स्रोत विवरण तैयार किए जा रहे हैं...',
    errorTitle: 'कैटलॉग लोड नहीं हो सका',
    errorMessage: 'अस्थायी समस्या के कारण डेटा लोड नहीं हुआ। पुनः प्रयास करें।',
    compactLabel: 'संक्षिप्त / प्रिंट दृश्य',
    tabs: {
      workflow: '1. प्राधिकरण और चरण',
      checklist: '2. जाँच-सूची और तुलना',
      sources: '3. आधिकारिक स्रोत',
      tracker: '4. ट्रैकर और टिप्पणियाँ',
      escalation: '5. अपील और शब्दावली',
    },
    separationBannerTitle: 'स्पष्ट पृथक्करण: आधिकारिक संदर्भ बनाम असत्यापित सामुदायिक रिपोर्ट',
    separationBannerBody:
      'सामुदायिक टिप्पणियाँ अलग श्रेणी में सहेजी जाती हैं और कभी भी आधिकारिक रिकॉर्ड के रूप में चिह्नित या संयुक्त नहीं की जातीं।',
  },
});
