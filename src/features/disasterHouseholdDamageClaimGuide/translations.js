/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for the
 * Disaster Relief Household Damage Assessment and Claim Guide (#7322).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  Object.freeze({ code: 'en', label: 'English' }),
  Object.freeze({ code: 'hi', label: 'हिन्दी' }),
]);

const COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Independent Civic Information Guide',
    badgeText: 'Not a government portal',
    title: 'Disaster Relief Household Damage Assessment & Claim Guide',
    subtitle:
      'Multi-hazard guide for separating immediate emergency help from formal damage claims, preparing for inspection visits, checking evidence checklists, and navigating appeals — with official source links and zero data sent anywhere.',
    emergencyHeading: 'Immediate Emergency Help vs. Formal Relief Claim',
    emergencyTitle: '1. Immediate Life-Safety & Emergency Aid',
    emergencyBody:
      'Call 112 for rescue, medical emergency, or fire. Evacuation shelters, drinking water, and urgent medical care do NOT require damage paperwork or an approved claim first.',
    claimTitle: '2. Post-Event Damage Assessment & Relief Claim',
    claimBody:
      'Formal relief claims happen after danger passes, based on notified government orders and field verification. This guide cannot file a claim, show live status, or guarantee approval or payout.',
    offlineBanner:
      '[OFFLINE] You are offline. Bundled guidance, checklists, and local drafts still work; external official portals require internet access.',
    tabs: Object.freeze({
      route: '1. Route & Emergency Split',
      checklist: '2. Evidence & Checklists',
      stages: '3. Assessment Visit',
      escalation: '4. Rejection & Appeal',
      sources: '5. Official Sources',
      correction: '6. Report Correction',
      glossary: '7. Glossary',
    }),
    controlsHeading: 'Configure your scenario (stays in your browser)',
    stateLabel: 'State / Union Territory',
    tierLabel: 'Authority Tier to Inspect',
    hazardLabel: 'Hazard Type',
    pathwayLabel: 'Workflow Focus',
    damageTypeLabel: 'Affected Property / Loss Type',
    outcomeLabel: 'Current Claim / Assessment Stage',
    noLiveStatusNote:
      '[UNAVAILABLE] No live claim, inspection, or DBT payout status integration exists here. Verify real-time status strictly on official .gov.in / .nic.in portals or at the local office.',
    consentLabel:
      'Save my selections, checklist ticks, and redacted notes only in this browser (localStorage). Unchecking deletes saved data immediately.',
    noteLabel: 'Optional personal reminder note (no names, phone, Aadhaar, bank, GPS, or case IDs)',
    notePlaceholder: 'Example: Check whether local ward notice covers temporary tin-sheet roof damage.',
    exportTxt: 'Export Summary (.txt)',
    exportJson: 'Export Summary (.json)',
    printGuide: 'Print Checklist',
    clearSaved: 'Clear Saved Draft',
    statePreviewLabel: 'Preview UI state',
    stateReady: 'Ready',
    stateLoading: 'Loading',
    stateEmpty: 'Empty',
    stateError: 'Error',
  }),
  hi: Object.freeze({
    eyebrow: 'स्वतंत्र नागरिक जानकारी मार्गदर्शिका',
    badgeText: 'सरकारी पोर्टल नहीं',
    title: 'आपदा राहत घरेलू क्षति आकलन और दावा मार्गदर्शिका',
    subtitle:
      'तत्काल आपात सहायता और औपचारिक क्षति दावे में अंतर समझने, निरीक्षण (पंचनामा) की तैयारी, दस्तावेज़ सूची और अस्वीकृति पर अपील के लिए बहु-आपदा मार्गदर्शिका — आधिकारिक स्रोतों के साथ।',
    emergencyHeading: 'तत्काल आपात सहायता बनाम औपचारिक राहत दावा',
    emergencyTitle: '1. तत्काल जीवन-रक्षा और आपात सहायता',
    emergencyBody:
      'बचाव, चिकित्सा या आग की आपात स्थिति में 112 पर कॉल करें। आश्रय शिविर, पानी और तत्काल इलाज के लिए पहले से किसी क्षति दावे या कागज़ात की ज़रूरत नहीं होती।',
    claimTitle: '2. घटना के बाद क्षति आकलन और राहत दावा',
    claimBody:
      'औपचारिक दावा खतरा टलने के बाद अधिसूचित सरकारी आदेशों और स्थलीय जांच पर आधारित होता है। यह मार्गदर्शिका दावा जमा नहीं करती, लाइव स्थिति नहीं दिखाती और राहत की गारंटी नहीं देती।',
    offlineBanner:
      '[OFFLINE] आप ऑफ़लाइन हैं। मार्गदर्शिका, चेकलिस्ट और स्थानीय ड्राफ़्ट अभी भी काम करेंगे; बाहरी सरकारी पोर्टलों के लिए इंटरनेट चाहिए।',
    tabs: Object.freeze({
      route: '1. मार्ग और आपात अंतर',
      checklist: '2. साक्ष्य और चेकलिस्ट',
      stages: '3. आकलन निरीक्षण',
      escalation: '4. अस्वीकृति और अपील',
      sources: '5. आधिकारिक स्रोत',
      correction: '6. सुधार रिपोर्ट',
      glossary: '7. शब्दावली',
    }),
    controlsHeading: 'अपनी स्थिति चुनें (सब कुछ आपके ब्राउज़र में रहेगा)',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश',
    tierLabel: 'देखने के लिए प्राधिकरण स्तर',
    hazardLabel: 'आपदा का प्रकार',
    pathwayLabel: 'कार्यप्रवाह फ़ोकस',
    damageTypeLabel: 'प्रभावित संपत्ति / नुकसान का प्रकार',
    outcomeLabel: 'वर्तमान दावा / आकलन स्थिति',
    noLiveStatusNote:
      '[UNAVAILABLE] यहाँ किसी लाइव दावा, निरीक्षण या DBT भुगतान स्थिति का जुड़ाव नहीं है। वास्तविक स्थिति केवल आधिकारिक .gov.in / .nic.in पोर्टल या स्थानीय कार्यालय से जाँचें।',
    consentLabel:
      'मेरे चयन, चेकलिस्ट और संशोधित नोट्स को केवल इस ब्राउज़र (localStorage) में सहेजें। हटाने पर सहेजा डेटा तुरंत मिट जाएगा।',
    noteLabel: 'वैकल्पिक रिमाइंडर नोट (नाम, फ़ोन, आधार, बैंक, GPS या केस नंबर न लिखें)',
    notePlaceholder: 'उदाहरण: स्थानीय वार्ड सूचना में अस्थायी टिन-शेड क्षति शामिल है या नहीं जाँचें।',
    exportTxt: 'सारांश डाउनलोड (.txt)',
    exportJson: 'सारांश डाउनलोड (.json)',
    printGuide: 'चेकलिस्ट प्रिंट करें',
    clearSaved: 'सहेजा ड्राफ़्ट हटाएँ',
    statePreviewLabel: 'UI स्थिति देखें',
    stateReady: 'तैयार',
    stateLoading: 'लोड हो रहा है',
    stateEmpty: 'खाली',
    stateError: 'त्रुटि',
  }),
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
