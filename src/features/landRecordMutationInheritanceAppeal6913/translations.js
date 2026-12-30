/**
 * @file translations.js
 * @description English and Hindi UI chrome copy for Issue #6913.
 */

const COPY = Object.freeze({
  en: Object.freeze({
    skipLink: 'Skip to workflow navigator',
    title: 'Land Record Mutation, Inheritance and Appeal Workflow Navigator',
    issueBadge: 'Issue #6913 · Information & navigation aid only',
    disclaimerTitle: 'Not a government service or legal determination',
    disclaimerBody:
      'Civic Help Setu does not file, process, stay, or approve land record mutations, inheritance entries, or revenue appeals. Revenue mutation (Ferfar / Dakhil-Kharij / Namantaran / Patta / Intkal / Khatian) updates fiscal records only and does not by itself establish legal title. Confirm all fees, forms, portals, and limitation deadlines directly with the official authority below.',
    loadingText: 'Refreshing jurisdiction rules and source freshness…',
    offlineBanner:
      'You are offline. Guidance, checklists, redaction, and local exports continue to work offline, while external .gov.in / .nic.in links need connectivity.',
    onlineRestored: 'Connectivity restored. You can now open official .gov.in / .nic.in links.',
    langLabel: 'Language',
    refreshBtn: 'Refresh guidance',
    tabs: Object.freeze({
      navigator: 'Guided Navigator',
      documents: 'Document Checklist',
      authorities: 'Authorities & Tiers',
      sources: 'Sources & Freshness',
      correction: 'Report Correction',
      privacy: 'Privacy & Local Notes',
    }),
    errorBoundaryTitle: 'Something went wrong while rendering the navigator',
    errorBoundaryBody:
      'No personal data was transmitted. Reset the view to continue using the workflow safely.',
    errorBoundaryReset: 'Reset navigator view',
    notVerifiedBadge: 'Client-side only · Not submitted to government',
    footerNotice:
      'Informational navigation aid only (#6913). Never enter Aadhaar, OTP, passwords, PAN, bank account numbers, or private property title scans here.',
  }),
  hi: Object.freeze({
    skipLink: 'वर्कफ़्लो नेविगेटर पर जाएँ',
    title: 'भूमि अभिलेख नामांतरण, उत्तराधिकार और अपील वर्कफ़्लो नेविगेटर',
    issueBadge: 'इश्यू #6913 · केवल सूचना और मार्गदर्शन सहायता',
    disclaimerTitle: 'यह सरकारी सेवा या कानूनी निर्णय नहीं है',
    disclaimerBody:
      'Civic Help Setu भूमि नामांतरण, उत्तराधिकार प्रविष्टि या राजस्व अपील दाखिल, संसाधित या स्वीकृत नहीं करता। राजस्व नामांतरण (फेरफार / दाखिल-खारिज / नामांतरण / पट्टा / इंतकाल / खतियान) केवल राजकोषीय अभिलेख अद्यतन करता है और अपने आप अंतिम स्वामित्व (title) स्थापित नहीं करता। सभी शुल्क, प्रपत्र, पोर्टल और समय-सीमा सीधे नीचे दिए आधिकारिक प्राधिकारी से सत्यापित करें।',
    loadingText: 'क्षेत्राधिकार नियम और स्रोत अद्यतन स्थिति ताज़ा की जा रही है…',
    offlineBanner:
      'आप ऑफ़लाइन हैं। मार्गदर्शन, चेकलिस्ट, संवेदनशील जानकारी की छपाई-सुरक्षा और स्थानीय निर्यात ऑफ़लाइन चलते रहेंगे; आधिकारिक .gov.in / .nic.in लिंक के लिए इंटरनेट आवश्यक है।',
    onlineRestored: 'इंटरनेट कनेक्शन बहाल हो गया। अब आप आधिकारिक .gov.in / .nic.in लिंक खोल सकते हैं।',
    langLabel: 'भाषा',
    refreshBtn: 'मार्गदर्शन ताज़ा करें',
    tabs: Object.freeze({
      navigator: 'गाइडेड नेविगेटर',
      documents: 'दस्तावेज़ चेकलिस्ट',
      authorities: 'प्राधिकारी और स्तर',
      sources: 'स्रोत और ताज़गी',
      correction: 'सुधार रिपोर्ट करें',
      privacy: 'गोपनीयता और स्थानीय नोट्स',
    }),
    errorBoundaryTitle: 'नेविगेटर दिखाते समय कोई त्रुटि आई',
    errorBoundaryBody:
      'कोई व्यक्तिगत डेटा भेजा नहीं गया है। सुरक्षित रूप से जारी रखने के लिए दृश्य रीसेट करें।',
    errorBoundaryReset: 'नेविगेटर दृश्य रीसेट करें',
    notVerifiedBadge: 'केवल ब्राउज़र में · सरकार को भेजा नहीं गया',
    footerNotice:
      'केवल सूचना और मार्गदर्शन सहायता (#6913)। यहाँ आधार, OTP, पासवर्ड, PAN, बैंक खाता संख्या या निजी दस्तावेज़ स्कैन दर्ज न करें।',
  }),
});

export function getUiCopy(language = 'en') {
  return COPY[language] || COPY.en;
}
