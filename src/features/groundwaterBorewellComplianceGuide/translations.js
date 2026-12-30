/**
 * @file translations.js
 * @description Accessible English and Hindi UI copy for Issue #6896:
 * Groundwater Extraction Permission and Borewell Compliance Guide.
 *
 * Statutory citations and official authority names stay accurately preserved alongside labels.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · Issue #6896',
    badge: 'Info Aid Only',
    title: 'Groundwater Extraction Permission & Borewell Compliance Guide',
    subtitle:
      'Find the relevant central, state, district, and local-body authorities, prepare official records privately, understand portal statuses, and verify active source freshness before acting.',
    skipLink: 'Skip to main compliance workflow',
    nonAffiliationTitle: 'Independent information & navigation aid — not a government service',
    nonAffiliationBody:
      'Civic Help Setu does not issue groundwater NOCs, register borewells, verify legality or domestic exemptions, dispatch emergencies, or guarantee any eligibility or outcome. Always verify active circulars on the linked official .gov.in / .nic.in portals.',
    offlineTitle: 'Offline mode active',
    offlineBody:
      'Saved rules, decision guidance, and checklists remain readable offline. External official portals, live block reclassifications, and newer gazette circulars cannot be fetched until you reconnect.',
    storageLabel: 'Save workspace locally on this device (optional, never uploaded)',
    storageMemoryNote: 'Session memory only (nothing persisted in browser storage).',
    storageLocalNote: 'Saved locally in your browser only — never uploaded or shown publicly.',
    clearDataBtn: 'Clear local data',
    clearConfirmMsg: 'Cleared local draft, checked items, and private correction drafts.',
    compactBtn: 'Compact / print view',
    normalBtn: 'Standard view',
    tabs: {
      workflow: 'Guided Workflow',
      checklist: 'Document Prep',
      statuses: 'Status Explainer',
      sources: 'Authorities & Sources',
      escalation: 'Escalation & Report',
    },
    loadingTitle: 'Loading groundwater compliance guide',
    loadingMessage: 'Preparing jurisdiction catalog and source verification metadata...',
    errorTitle: 'Unable to load compliance catalog',
    errorMessage:
      'A temporary problem prevented the workflow data from initializing. Retry safely; no personal data was transmitted.',
    retryBtn: 'Retry loading',
    emergencyBanner:
      'Open, uncapped, or collapsing borewell hazard? Call 112 immediately and alert your District Collectorate / municipal or Panchayat control room. Do not rely on this guide for emergencies.',
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · अंक #6896',
    badge: 'केवल सूचना सहायता',
    title: 'भूजल निकासी अनुमति और बोरवेल अनुपालन गाइड',
    subtitle:
      'सही केंद्रीय, राज्य, जिला और स्थानीय निकाय प्राधिकरणों की पहचान करें, निजी रूप से दस्तावेज़ तैयार करें, पोर्टल स्थितियों का अर्थ समझें और स्रोत की ताज़गी की जाँच करें।',
    skipLink: 'मुख्य अनुपालन वर्कफ़्लो पर जाएँ',
    nonAffiliationTitle: 'स्वतंत्र सूचना एवं मार्गदर्शन मंच — सरकारी सेवा नहीं',
    nonAffiliationBody:
      'Civic Help Setu न तो भूजल NOC जारी करता है, न बोरवेल पंजीकृत करता है, न वैधता या छूट का कानूनी निर्णय देता है, न ही आपातकालीन सेवा भेजता है। कृपया सदैव लिंक किए गए आधिकारिक .gov.in / .nic.in पोर्टल पर सक्रिय परिपत्र की पुष्टि करें।',
    offlineTitle: 'ऑफ़लाइन मोड सक्रिय',
    offlineBody:
      'सहेजी गई मार्गदर्शिका और चेकलिस्ट ऑफ़लाइन पढ़ी जा सकती हैं। बाहरी सरकारी पोर्टल, ताज़ा क्षेत्र वर्गीकरण और नए राजपत्र ऑफ़लाइन लोड नहीं किए जा सकते।',
    storageLabel: 'इस डिवाइस पर वैकल्पिक रूप से स्थानीय रूप में सहेजें (कहीं अपलोड नहीं होता)',
    storageMemoryNote: 'केवल सत्र मेमोरी में (ब्राउज़र स्टोरेज में कुछ भी सहेजा नहीं गया)।',
    storageLocalNote: 'केवल आपके ब्राउज़र में स्थानीय रूप से सहेजा गया — कभी सार्वजनिक नहीं होता।',
    clearDataBtn: 'स्थानीय डेटा साफ़ करें',
    clearConfirmMsg: 'स्थानीय ड्राफ़्ट, चेकलिस्ट और निजी सुधार रिपोर्ट हटा दिए गए।',
    compactBtn: 'संक्षिप्त / प्रिंट दृश्य',
    normalBtn: 'सामान्य दृश्य',
    tabs: {
      workflow: 'मार्गदर्शित वर्कफ़्लो',
      checklist: 'दस्तावेज़ तैयारी',
      statuses: 'स्थिति व्याख्या',
      sources: 'प्राधिकरण और स्रोत',
      escalation: 'सुरक्षित शिकायत व सुधार',
    },
    loadingTitle: 'भूजल अनुपालन गाइड लोड हो रही है',
    loadingMessage: 'क्षेत्राधिकार सूची और स्रोत सत्यापन विवरण तैयार हो रहे हैं...',
    errorTitle: 'अनुपालन डेटा लोड नहीं हो सका',
    errorMessage:
      'एक अस्थायी समस्या के कारण डेटा प्रारंभ नहीं हुआ। कृपया पुनः प्रयास करें; कोई व्यक्तिगत डेटा नहीं भेजा गया।',
    retryBtn: 'पुनः प्रयास करें',
    emergencyBanner:
      'खुला या असुरक्षित बोरवेल दिखाई दे तो तुरंत 112 पर कॉल करें और जिला नियंत्रण कक्ष / नगर निगम / ग्राम पंचायत को सूचित करें। यह गाइड आपातकालीन प्रणाली नहीं है।',
  },
});
