/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy for Issue #6926:
 * Public Road Work Quality Inspection and Defect Liability Follow-Up.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    eyebrow: 'Civic Infrastructure & Transparency Guide',
    badge: 'Information Aid Only',
    pageTitle: 'Public Road Work Quality Inspection & Defect Liability Follow-Up',
    pageSubtitle:
      'Identify the right central, state, district, or local-body authority, prepare minimal evidence, understand Defect Liability Period (DLP) stages, check source freshness, and plan safe escalation.',
    scopeBannerTitle: 'Not a government service or approval portal',
    scopeBannerBody:
      'Civic Help Setu is an information and navigation aid only. It does NOT inspect roads, submit complaints, enforce warranties, make legal/engineering determinations, dispatch emergency responders, or guarantee outcomes. Call 112 (or 1033 on National Highways) directly for active life-safety hazards.',
    offlineBannerTitle: 'Offline mode active',
    offlineBannerBody:
      'Your device appears offline. Local routing rules, checklists, glossary, and device-only tracker notes remain usable, but official external links cannot be verified until connectivity returns.',
    printToggleOn: 'Standard View',
    printToggleOff: 'Compact / Print View',
    clearDataBtn: 'Clear Local Data',
    clearDataDone: 'All local checklist ticks, tracker notes, and correction drafts were cleared from this device.',
    storageLabelLocal: 'Storage: Browser localStorage (device-only, never uploaded)',
    storageLabelMemory: 'Storage: Session memory fallback (clears on reload)',
    tabs: {
      pathway: '1. Authority Router',
      documents: '2. Docs & Stages',
      sources: '3. Official Sources',
      escalation: '4. Escalation & Terms',
      tracker: '5. Tracker & Feedback',
    },
    loadingTitle: 'Preparing road-quality workflow',
    loadingMessage: 'Loading jurisdiction profiles and official source metadata snapshot...',
    errorTitle: 'Unable to initialize road-quality workflow',
    errorMessage: 'A temporary error occurred while preparing the local workflow view. You can retry safely; no data was sent anywhere.',
    retryLabel: 'Retry Workflow',
    relatedHeading: 'Related Internal Guides',
  },
  hi: {
    skipLink: 'मुख्य कार्यप्रवाह पर जाएँ',
    eyebrow: 'नागरिक अवसंरचना एवं पारदर्शिता मार्गदर्शिका',
    badge: 'केवल सूचना सहायता',
    pageTitle: 'सार्वजनिक सड़क कार्य गुणवत्ता निरीक्षण एवं दोष दायित्व (DLP) अनुवर्ती मार्गदर्शिका',
    pageSubtitle:
      'सही केंद्र, राज्य, जिला या स्थानीय निकाय प्राधिकरण की पहचान करें, न्यूनतम आवश्यक दस्तावेज़ तैयार करें, दोष दायित्व अवधि (DLP) के चरण समझें, आधिकारिक स्रोतों की ताज़गी जाँचें और सुरक्षित शिकायत उन्नयन (escalation) की योजना बनाएँ।',
    scopeBannerTitle: 'यह सरकारी सेवा या अनुमोदन पोर्टल नहीं है',
    scopeBannerBody:
      'Civic Help Setu केवल सूचना एवं मार्गदर्शन का माध्यम है। यह सड़क निरीक्षण नहीं करता, शिकायत दर्ज नहीं करता, वारंटी लागू नहीं करता, कानूनी या इंजीनियरिंग निर्णय नहीं देता, आपातकालीन सेवा नहीं भेजता और किसी परिणाम की गारंटी नहीं देता। तात्कालिक जीवन-सुरक्षा खतरे के लिए सीधे 112 (या राष्ट्रीय राजमार्ग पर 1033) पर कॉल करें।',
    offlineBannerTitle: 'ऑफ़लाइन मोड सक्रिय है',
    offlineBannerBody:
      'आपका उपकरण ऑफ़लाइन प्रतीत होता है। स्थानीय नियम, चेकलिस्ट, शब्दावली और डिवाइस-आधारित नोट्स काम करते रहेंगे, लेकिन बाहरी आधिकारिक लिंक की जाँच इंटरनेट लौटने पर ही हो सकेगी।',
    printToggleOn: 'सामान्य दृश्य',
    printToggleOff: 'संक्षिप्त / प्रिंट दृश्य',
    clearDataBtn: 'स्थानीय डेटा हटाएँ',
    clearDataDone: 'सभी स्थानीय चेकलिस्ट, ट्रैकर नोट्स और सुधार ड्राफ़्ट इस डिवाइस से हटा दिए गए हैं।',
    storageLabelLocal: 'संग्रहण: ब्राउज़र localStorage (केवल इस डिवाइस पर)',
    storageLabelMemory: 'संग्रहण: सत्र मेमोरी (रीलोड पर हट जाएगा)',
    tabs: {
      pathway: '1. प्राधिकरण चयन',
      documents: '2. दस्तावेज़ व चरण',
      sources: '3. आधिकारिक स्रोत',
      escalation: '4. अपील व शब्दावली',
      tracker: '5. ट्रैकर व सुधार',
    },
    loadingTitle: 'मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'अधिकार-क्षेत्र विवरण और आधिकारिक स्रोत मेटाडेटा तैयार किया जा रहा है...',
    errorTitle: 'कार्यप्रवाह प्रारंभ नहीं हो सका',
    errorMessage: 'स्थानीय दृश्य तैयार करते समय एक अस्थायी त्रुटि हुई। आप सुरक्षित रूप से पुनः प्रयास कर सकते हैं; कोई डेटा बाहर नहीं भेजा गया।',
    retryLabel: 'पुनः प्रयास करें',
    relatedHeading: 'संबंधित आंतरिक मार्गदर्शिकाएँ',
  },
});
