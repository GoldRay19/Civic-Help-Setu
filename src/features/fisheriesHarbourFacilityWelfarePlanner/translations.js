/**
 * @file translations.js
 * @description English and Hindi UI copy for the Fisheries Harbour Facility Access
 * and Welfare Service Planner (#7493).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Coastal Fisheries & Harbour Governance',
    title: 'Fisheries Harbour Facility Access & Welfare Service Planner',
    subtitle:
      'Traceable, jurisdiction-aware planning workflow for harbour facility access, welfare linkage, authority ownership, official source freshness, and strictly separated citizen observations.',
    badge: 'Planning Aid Only — Not Live Data',
    clearData: 'Clear Local Data',
    clearedNotice: 'All local planner checklists, drafts, and citizen notes were removed.',
    offlineNotice:
      'You appear offline. Reference guidance still works locally, but official portal links cannot be checked until you reconnect.',
    segregationPill: 'Community notes kept separate from official counts',
    printBtn: 'Print Compact Plan',
    tabs: {
      planner: 'Service Planner',
      catalog: 'Facilities & Welfare',
      checklist: 'Checklist & Print',
      sources: 'Sources & Freshness',
      community: 'Community Reports (Unverified)',
      escalation: 'Escalation & Glossary',
    },
    langLabel: 'Language',
    resetFilters: 'Reset filters',
    saveBtn: 'Save locally',
  },
  hi: {
    eyebrow: 'तटीय मत्स्य एवं बंदरगाह सेवाएँ',
    title: 'मत्स्य बंदरगाह सुविधा पहुँच और कल्याण सेवा योजनाकार',
    subtitle:
      'बंदरगाह सुविधा पहुँच, कल्याण योजनाओं, अधिकार क्षेत्र विभाजन, आधिकारिक स्रोत ताजगी और अलग रखे गए नागरिक अवलोकनों के लिए स्पष्ट योजना मार्गदर्शिका।',
    badge: 'केवल योजना सहायता — लाइव डेटा नहीं',
    clearData: 'स्थानीय डेटा हटाएँ',
    clearedNotice: 'सभी स्थानीय चेकलिस्ट, ड्राफ्ट और नागरिक टिप्पणियाँ हटा दी गई हैं।',
    offlineNotice:
      'आप ऑफ़लाइन दिखाई दे रहे हैं। मार्गदर्शिका स्थानीय रूप से उपलब्ध है, पर आधिकारिक पोर्टल लिंक कनेक्ट होने पर ही खुलेंगे।',
    segregationPill: 'नागरिक टिप्पणियाँ आधिकारिक गिनती से अलग रखी जाती हैं',
    printBtn: 'संक्षिप्त योजना प्रिंट करें',
    tabs: {
      planner: 'सेवा योजनाकार',
      catalog: 'सुविधाएँ व कल्याण',
      checklist: 'चेकलिस्ट व प्रिंट',
      sources: 'स्रोत व ताजगी',
      community: 'नागरिक रिपोर्ट (असत्यापित)',
      escalation: 'शिकायत व शब्दावली',
    },
    langLabel: 'भाषा',
    resetFilters: 'फ़िल्टर रीसेट करें',
    saveBtn: 'स्थानीय रूप से सहेजें',
  },
});
