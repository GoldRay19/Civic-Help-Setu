/**
 * @file translations.js
 * @description Multilingual UI copy with explicit expert-review status metadata (#6208).
 * Non-expert-reviewed languages always display a visible warning asking users to
 * verify substantive claims against the authoritative gazette / English text.
 */

export const TRANSLATION_LANGUAGES = Object.freeze([
  {
    code: 'en',
    label: 'English',
    reviewStatus: 'expert-reviewed',
    reviewStatusLabel: 'Expert reviewed',
    reviewerRole: 'Repository civic-content maintainer',
    lastReviewedDate: '2026-12-27',
    coverageNote: 'Primary source language for UI labels and editorial guide.',
  },
  {
    code: 'hi',
    label: 'हिन्दी (Hindi)',
    reviewStatus: 'pending-review',
    reviewStatusLabel: 'Pending expert review',
    reviewerRole: 'Awaiting bilingual wetland-domain reviewer',
    lastReviewedDate: null,
    coverageNote:
      'Core interface labels translated. Official notices, submission channels, and legal schedules remain in their original published language.',
  },
  {
    code: 'mr',
    label: 'मराठी (Marathi)',
    reviewStatus: 'community-draft',
    reviewStatusLabel: 'Community draft (unverified)',
    reviewerRole: 'Not yet expert reviewed',
    lastReviewedDate: null,
    coverageNote:
      'Draft interface labels only. Always verify dates, deadlines, and survey references against the authoritative gazette document.',
  },
]);

const COPY = {
  en: {
    backToLearn: 'Back to Learn Hub',
    kicker: 'Public Environmental Reference Hub',
    title: 'Public Wetland Boundary Notification & Community Comment Hub',
    lead: 'Inspect source-linked wetland notifications, separate draft/final/amended versions, check map metadata and quality flags, read official submission channels as published, and prepare factual representations locally.',
    languageLabel: 'Interface language',
    nonOfficialNoticeTitle: 'Source records vs. editorial guidance',
    nonOfficialNoticeBody:
      'This hub indexes public references and clearly labeled illustrative demo entries. It is not a government filing portal, does not determine encroachment or legal rights, and never fabricates contacts, rules, or deadlines.',
    filterHeading: 'Filter Wetland Index',
    searchLabel: 'Search by name, code, notice number, or survey reference',
    searchPlaceholder: 'e.g. Ashtamudi, S.No. 105/1, DEMO-CORR',
    stateLabel: 'State',
    districtLabel: 'District',
    authorityLabel: 'Authority',
    stageLabel: 'Notification stage',
    allOption: 'All',
    resetFilters: 'Reset filters',
    resultsCount: 'Showing',
    ofTotal: 'of',
    wetlandRecords: 'wetland records',
    emptyTitle: 'No wetland records match your filters',
    emptyBody: 'Try clearing one or more filters or searching by a shorter wetland name or code.',
    loadingText: 'Loading wetland notification records…',
    errorTitle: 'Could not load wetland notification records',
    errorBody:
      'The source feed could not be retrieved. Check your connection and retry. Missing retrieval never means a wetland lacks legal protection.',
    retryButton: 'Retry loading records',
    tabsLabel: 'Wetland record sections',
    tabOverview: 'Overview & Sources',
    tabCompare: 'Compare Versions',
    tabHistory: 'Consultations & History',
    tabChecklist: 'Prepare Objection',
    tabGuide: 'How to Read Schedules',
    tabPrint: 'Print Summary',
    printButton: 'Print meeting summary',
    downloadButton: 'Download text summary',
    clearDraftButton: 'Clear local checklist & notes',
  },
  hi: {
    backToLearn: 'लर्न हब पर वापस जाएँ',
    kicker: 'सार्वजनिक पर्यावरण संदर्भ हब',
    title: 'सार्वजनिक आर्द्रभूमि सीमा अधिसूचना एवं सामुदायिक टिप्पणी संदर्भ हब',
    lead: 'स्रोत-आधारित आर्द्रभूमि अधिसूचनाएँ देखें, मसौदा/अंतिम/संशोधित संस्करण अलग करें, नक्शा विवरण जाँचें, प्रकाशित जमा चैनल पढ़ें और स्थानीय रूप से तथ्यपरक आपत्ति की तैयारी करें।',
    languageLabel: 'इंटरफ़ेस भाषा',
    nonOfficialNoticeTitle: 'स्रोत रिकॉर्ड बनाम संपादकीय मार्गदर्शन',
    nonOfficialNoticeBody:
      'यह हब केवल सार्वजनिक संदर्भ और स्पष्ट रूप से चिह्नित नमूना रिकॉर्ड दिखाता है। यह सरकारी शिकायत पोर्टल नहीं है और कानूनी अधिकार या अतिक्रमण तय नहीं करता।',
    filterHeading: 'आर्द्रभूमि सूची फ़िल्टर करें',
    searchLabel: 'नाम, कोड, सूचना संख्या या सर्वे संख्या से खोजें',
    searchPlaceholder: 'जैसे Ashtamudi, S.No. 105/1',
    stateLabel: 'राज्य',
    districtLabel: 'ज़िला',
    authorityLabel: 'प्राधिकरण',
    stageLabel: 'अधिसूचना चरण',
    allOption: 'सभी',
    resetFilters: 'फ़िल्टर रीसेट करें',
    resultsCount: 'दिखा रहे हैं',
    ofTotal: 'में से',
    wetlandRecords: 'आर्द्रभूमि रिकॉर्ड',
    emptyTitle: 'फ़िल्टर से कोई आर्द्रभूमि रिकॉर्ड नहीं मिला',
    emptyBody: 'एक या अधिक फ़िल्टर हटाएँ या छोटे नाम से दोबारा खोजें।',
    loadingText: 'आर्द्रभूमि अधिसूचना रिकॉर्ड लोड हो रहे हैं…',
    errorTitle: 'आर्द्रभूमि रिकॉर्ड लोड नहीं हो सके',
    errorBody:
      'स्रोत उपलब्ध नहीं है। कृपया पुनः प्रयास करें। स्रोत न मिलने का अर्थ यह नहीं है कि आर्द्रभूमि संरक्षित नहीं है।',
    retryButton: 'पुनः प्रयास करें',
    tabsLabel: 'आर्द्रभूमि रिकॉर्ड अनुभाग',
    tabOverview: 'सारांश और स्रोत',
    tabCompare: 'संस्करण तुलना',
    tabHistory: 'परामर्श और इतिहास',
    tabChecklist: 'आपत्ति तैयारी',
    tabGuide: 'अनुसूची कैसे पढ़ें',
    tabPrint: 'प्रिंट सारांश',
    printButton: 'बैठक सारांश प्रिंट करें',
    downloadButton: 'टेक्स्ट सारांश डाउनलोड करें',
    clearDraftButton: 'स्थानीय चेकलिस्ट और नोट्स हटाएँ',
  },
  mr: {
    backToLearn: 'लर्न हबवर परत जा',
    kicker: 'सार्वजनिक पर्यावरण संदर्भ केंद्र',
    title: 'सार्वजनिक पाणथळ सीमा अधिसूचना आणि सामुदायिक सूचना संदर्भ केंद्र',
    lead: 'स्रोत-आधारित पाणथळ अधिसूचना पहा, मसुदा/अंतिम/दुरुस्त आवृत्त्या वेगळ्या ठेवा, नकाशा तपशील तपासा आणि स्थानिक पातळीवर तथ्याधारित हरकतीची तयारी करा.',
    languageLabel: 'इंटरफेस भाषा',
    nonOfficialNoticeTitle: 'स्रोत नोंदी आणि संपादकीय मार्गदर्शन',
    nonOfficialNoticeBody:
      'हे केंद्र सार्वजनिक संदर्भ आणि स्पष्टपणे चिन्हांकित नमुना नोंदी दाखवते. हे अधिकृत सरकारी पोर्टल नाही आणि कायदेशीर हक्क ठरवत नाही.',
    filterHeading: 'पाणथळ यादी फिल्टर करा',
    searchLabel: 'नाव, कोड, सूचना क्रमांक किंवा सर्वे नंबर शोधा',
    searchPlaceholder: 'उदा. Ashtamudi, S.No. 105/1',
    stateLabel: 'राज्य',
    districtLabel: 'जिल्हा',
    authorityLabel: 'प्राधिकरण',
    stageLabel: 'अधिसूचना टप्पा',
    allOption: 'सर्व',
    resetFilters: 'फिल्टर रीसेट करा',
    resultsCount: 'दाखवत आहे',
    ofTotal: 'पैकी',
    wetlandRecords: 'पाणथळ नोंदी',
    emptyTitle: 'फिल्टरनुसार कोणतीही नोंद सापडली नाही',
    emptyBody: 'काही फिल्टर काढा किंवा लहान नावाने पुन्हा शोधा.',
    loadingText: 'पाणथळ नोंदी लोड होत आहेत…',
    errorTitle: 'पाणथळ नोंदी लोड होऊ शकल्या नाहीत',
    errorBody:
      'स्रोत उपलब्ध नाही. कृपया पुन्हा प्रयत्न करा. नोंद न सापडल्याने पाणथळ संरक्षण संपत नाही.',
    retryButton: 'पुन्हा प्रयत्न करा',
    tabsLabel: 'पाणथळ नोंद विभाग',
    tabOverview: 'सारांश आणि स्रोत',
    tabCompare: 'आवृत्ती तुलना',
    tabHistory: 'सल्लामसलत आणि इतिहास',
    tabChecklist: 'हरकत तयारी',
    tabGuide: 'वेळापत्रक कसे वाचावे',
    tabPrint: 'प्रिंट सारांश',
    printButton: 'बैठक सारांश प्रिंट करा',
    downloadButton: 'मजकूर सारांश डाउनलोड करा',
    clearDraftButton: 'स्थानिक यादी आणि नोंदी पुसा',
  },
};

export function getTranslationMeta(languageCode) {
  return (
    TRANSLATION_LANGUAGES.find((entry) => entry.code === languageCode) ||
    TRANSLATION_LANGUAGES[0]
  );
}

export function getHubCopy(languageCode) {
  return COPY[languageCode] || COPY.en;
}
