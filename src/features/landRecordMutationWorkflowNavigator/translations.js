/**
 * @file translations.js
 * @description Lightweight English & Hindi interface strings for key headings,
 * tabs, disclaimers, and accessibility labels (#6873).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    eyebrow: 'Civic Help Setu · Independent Navigation Aid (#6873)',
    title: 'Land Record Mutation, Inheritance & Appeal Workflow Navigator',
    subtitle:
      'Find the right central, state, district, or local-body authority, check official source freshness and conflicts, prepare documents privately, and understand safe statutory escalation paths.',
    languageLabel: 'Display language',
    offlineBanner:
      'You are offline. Guided routing, checklists, and any saved local notes keep working, but external .gov.in / .nic.in links require an internet connection.',
    loadingTitle: 'Loading jurisdiction rules and official source register…',
    errorTitle: 'Unable to initialize the workflow navigator',
    retryButton: 'Retry loading',
    tabs: {
      workflow: '1. Guided Workflow',
      sources: '2. Sources & Freshness',
      documents: '3. Documents & Status',
      escalation: '4. Appeal & Escalation',
      privacy: '5. Privacy & Storage',
    },
  },
  hi: {
    skipLink: 'मुख्य वर्कफ़्लो सामग्री पर जाएँ',
    eyebrow: 'सिविक हेल्प सेतु · स्वतंत्र मार्गदर्शन उपकरण (#6873)',
    title: 'भूमि अभिलेख नामांतरण, उत्तराधिकार और अपील वर्कफ़्लो नेविगेटर',
    subtitle:
      'सही केंद्र, राज्य, जिला या स्थानीय निकाय प्राधिकरण को पहचानें, आधिकारिक स्रोतों की अद्यतन स्थिति और विरोधाभास जाँचें, दस्तावेज़ तैयार करें और सुरक्षित अपील मार्ग समझें।',
    languageLabel: 'प्रदर्शन भाषा',
    offlineBanner:
      'आप ऑफ़लाइन हैं। मार्गदर्शिका, चेकलिस्ट और सहेजे गए स्थानीय नोट्स काम करते रहेंगे, लेकिन बाहरी .gov.in / .nic.in लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'क्षेत्राधिकार नियम और आधिकारिक स्रोत सूची लोड हो रही है…',
    errorTitle: 'वर्कफ़्लो नेविगेटर प्रारंभ करने में त्रुटि',
    retryButton: 'पुनः प्रयास करें',
    tabs: {
      workflow: '1. मार्गदर्शित वर्कफ़्लो',
      sources: '2. स्रोत और अद्यतन स्थिति',
      documents: '3. दस्तावेज़ और स्थिति',
      escalation: '4. अपील और एस्केलेशन',
      privacy: '5. गोपनीयता और स्टोरेज',
    },
  },
});
