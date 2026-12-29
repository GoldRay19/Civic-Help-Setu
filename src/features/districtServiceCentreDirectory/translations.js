/**
 * @file translations.js
 * @description Plain-language bilingual (English / Hindi) UI copy for Issue #7335.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Service Centre Directory & Accountability',
    badge: 'Independent Guide',
    title: 'District Service Centre Performance and Citizen Feedback Directory',
    subtitle:
      'Find authorised citizen service channels with supported services, published fee rules, accessibility disclosures, grievance pathways, source provenance, and verification dates.',
    disclaimerTitle: 'Independent Informational Platform — Not Live Government Data',
    disclaimerBody:
      'Civic Help Setu is not affiliated with any government department or CSC SPV. No live queue status, counter tokens, bookings, or official star ratings are provided. Always confirm fees, timings, and authorised status on the linked official .gov.in / .nic.in portal.',
    offlineNotice:
      'You appear to be offline. Official portal links need connectivity, but this reference directory and your local checklist continue working on-device.',
    skipLink: 'Skip to main directory workspace',
    tabs: {
      directory: 'Directory',
      workflow: 'Service Routing & Checklist',
      sources: 'Provenance & Freshness',
      feedback: 'Citizen Feedback Log',
      correction: 'Corrections & Grievance',
    },
    printCompact: 'Compact Print View',
    printStandard: 'Standard View',
    retryLabel: 'Retry loading directory',
    loadingTitle: 'Loading service centre directory',
    loadingMessage: 'Preparing verified official source references and routing guides.',
    errorTitle: 'Unable to display service centre directory',
    errorMessage: 'A temporary display error interrupted loading. You can retry safely — your local notes remain untouched.',
    emptyDirectoryTitle: 'No matching service centres found',
    emptyDirectoryMessage:
      'Adjust your state/UT, centre type, service, accessibility, or verification-status filters to see available official channels.',
    clearFilters: 'Clear all filters',
    noLiveBadge: 'No live status feed',
    localOnlyBadge: 'Stored locally only',
  },
  hi: {
    eyebrow: 'सेवा केंद्र निर्देशिका एवं जवाबदेही',
    badge: 'स्वतंत्र मार्गदर्शिका',
    title: 'जिला सेवा केंद्र प्रदर्शन और नागरिक प्रतिक्रिया निर्देशिका',
    subtitle:
      'अधिकृत नागरिक सेवा केंद्रों के समर्थित कार्य, प्रकाशित शुल्क नियम, सुगम्यता विवरण, शिकायत चैनल, आधिकारिक स्रोत और सत्यापन तिथियां देखें।',
    disclaimerTitle: 'स्वतंत्र सूचना मंच — लाइव सरकारी डेटा नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु किसी सरकारी विभाग या CSC SPV से संबद्ध नहीं है। यहाँ लाइव कतार स्थिति, टोकन, बुकिंग या आधिकारिक रेटिंग उपलब्ध नहीं है। यात्रा से पहले आधिकारिक .gov.in / .nic.in पोर्टल पर शुल्क और समय की पुष्टि करें।',
    offlineNotice:
      'आप ऑफ़लाइन प्रतीत होते हैं। आधिकारिक लिंक के लिए इंटरनेट चाहिए, परंतु यह निर्देशिका और आपकी स्थानीय चेकलिस्ट डिवाइस पर कार्य करती रहेगी।',
    skipLink: 'मुख्य निर्देशिका पर जाएँ',
    tabs: {
      directory: 'निर्देशिका',
      workflow: 'सेवा मार्ग व चेकलिस्ट',
      sources: 'स्रोत एवं ताज़गी',
      feedback: 'नागरिक प्रतिक्रिया लॉग',
      correction: 'सुधार व शिकायत',
    },
    printCompact: 'संक्षिप्त प्रिंट दृश्य',
    printStandard: 'सामान्य दृश्य',
    retryLabel: 'निर्देशिका पुनः लोड करें',
    loadingTitle: 'सेवा केंद्र निर्देशिका लोड हो रही है',
    loadingMessage: 'आधिकारिक स्रोत संदर्भ और मार्गदर्शिका तैयार की जा रही है।',
    errorTitle: 'निर्देशिका दिखाने में त्रुटि',
    errorMessage: 'एक अस्थायी त्रुटि हुई। आप पुनः प्रयास कर सकते हैं — आपके स्थानीय नोट्स सुरक्षित हैं।',
    emptyDirectoryTitle: 'कोई मेल खाने वाला सेवा केंद्र नहीं मिला',
    emptyDirectoryMessage:
      'उपलब्ध आधिकारिक चैनल देखने के लिए राज्य, केंद्र प्रकार, सेवा, सुगम्यता या सत्यापन फ़िल्टर बदलें।',
    clearFilters: 'सभी फ़िल्टर हटाएँ',
    noLiveBadge: 'लाइव स्थिति उपलब्ध नहीं',
    localOnlyBadge: 'केवल स्थानीय रूप से सहेजा गया',
  },
});
