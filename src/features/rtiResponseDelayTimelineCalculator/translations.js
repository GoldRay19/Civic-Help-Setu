/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the RTI
 * Response Delay and First-Appeal Timeline Calculator (#7507).
 */

export const TRANSLATIONS = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Civic Help Setu · RTI Act, 2005',
    title: 'RTI Response Delay and First-Appeal Timeline Calculator',
    subtitle:
      'Estimate RTI response windows, delay/deemed-refusal days, Section 7(3)(a) fee pauses, Section 6(3) transfers, and First Appeal deadlines with official provenance, uncertainty states, and review governance. Informational guidance only — not a government decision or filing portal.',
    boundaryHeading: 'Informational Guidance Only — Not an Official Decision or Submission',
    boundaryBody:
      'This tool performs local calculations in your browser to help you understand RTI Act, 2005 timelines. It never submits RTI applications or appeals, never asks for passwords/OTPs/Aadhaar/PAN, and does not issue binding limitation rulings.',
    offlineNotice:
      '[OFFLINE] No network connection detected. All local timeline calculations, review workflows, and static official references remain usable offline.',
    langSwitch: 'हिन्दी में देखें',
    printCompact: 'Print-Compact View',
    exitPrintCompact: 'Standard View',
    activeRoleLabel: 'Active reviewer role',
    consentLabel: 'Save redacted inputs locally in this browser (opt-in)',
    saveNow: 'Save draft locally',
    purgeNow: 'Withdraw consent & purge saved data',
    tabs: Object.freeze({
      calculator: '1. Timeline Calculator',
      governance: '2. Governance & Review',
      versions: '3. Version History',
      sources: '4. Config & Sources',
      correction: '5. Report Correction',
      glossary: '6. Glossary & Links',
    }),
    states: Object.freeze({
      loadingTitle: 'Preparing RTI timeline workspace',
      loadingMsg: 'Loading statutory rules, jurisdiction profiles, and official source registry locally.',
      emptyTitle: 'No matching official sources',
      emptyMsg: 'Clear filters to view all recorded RTI sources and uncertainty states.',
      errorTitle: 'Unable to display workspace',
      errorMsg: 'A local UI state error occurred. Resetting restores static local guidance without sending data.',
    }),
  }),
  hi: Object.freeze({
    eyebrow: 'सिविक हेल्प सेतु · सूचना का अधिकार अधिनियम, 2005',
    title: 'RTI उत्तर विलंब और प्रथम अपील समय-सीमा कैलकुलेटर',
    subtitle:
      'RTI उत्तर अवधि, विलंब/मानित अस्वीकृति के दिन, धारा 7(3)(a) शुल्क विराम, धारा 6(3) स्थानांतरण और प्रथम अपील की समय-सीमा का स्थानीय अनुमान लगाएं। यह केवल सूचनात्मक मार्गदर्शन है — कोई सरकारी निर्णय या आवेदन जमा करने का पोर्टल नहीं।',
    boundaryHeading: 'केवल सूचनात्मक मार्गदर्शन — आधिकारिक निर्णय या आवेदन प्रस्तुति नहीं',
    boundaryBody:
      'यह टूल केवल आपके ब्राउज़र में स्थानीय गणना करता है। यह कोई RTI आवेदन या अपील जमा नहीं करता, पासवर्ड/OTP/आधार/पैन नहीं मांगता, और कानूनी समय-सीमा पर बाध्यकारी निर्णय नहीं देता।',
    offlineNotice:
      '[OFFLINE] नेटवर्क कनेक्शन उपलब्ध नहीं है। सभी स्थानीय समय-सीमा गणनाएं और आधिकारिक संदर्भ ऑफ़लाइन काम करते रहते हैं।',
    langSwitch: 'View in English',
    printCompact: 'प्रिंट दृश्य',
    exitPrintCompact: 'सामान्य दृश्य',
    activeRoleLabel: 'सक्रिय समीक्षक भूमिका',
    consentLabel: 'संपादित इनपुट इस ब्राउज़र में स्थानीय रूप से सहेजें (वैकल्पिक सहमति)',
    saveNow: 'ड्राफ्ट स्थानीय रूप से सहेजें',
    purgeNow: 'सहमति वापस लें और डेटा हटाएं',
    tabs: Object.freeze({
      calculator: '1. समय-सीमा कैलकुलेटर',
      governance: '2. शासन और समीक्षा',
      versions: '3. संस्करण इतिहास',
      sources: '4. कॉन्फ़िगरेशन और स्रोत',
      correction: '5. सुधार रिपोर्ट करें',
      glossary: '6. शब्दावली और लिंक',
    }),
    states: Object.freeze({
      loadingTitle: 'RTI समय-सीमा कार्यक्षेत्र तैयार हो रहा है',
      loadingMsg: 'वैधानिक नियम और आधिकारिक स्रोत रजिस्टर स्थानीय रूप से लोड हो रहे हैं।',
      emptyTitle: 'कोई मेल खाने वाला आधिकारिक स्रोत नहीं मिला',
      emptyMsg: 'सभी RTI स्रोत देखने के लिए फ़िल्टर साफ़ करें।',
      errorTitle: 'कार्यक्षेत्र प्रदर्शित नहीं हो सका',
      errorMsg: 'स्थानीय UI त्रुटि हुई। रीसेट करने से बिना कोई डेटा भेजे मार्गदर्शन पुनः लोड होगा।',
    }),
  }),
});
