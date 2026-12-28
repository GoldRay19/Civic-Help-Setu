/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for the
 * Lok Adalat Settlement Readiness and Post-Award Record Guide (#6947).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · Issue #6947',
    title: 'Lok Adalat Settlement Readiness & Post-Award Record Guide',
    subtitle:
      'Jurisdiction-aware workflow to identify the right Legal Services Authority, prepare settlement documents, track post-award records (certified copy, court-fee refund, compliance), inspect source freshness, and understand safe escalation limits.',
    scopeBadge: 'Info & Navigation Aid Only',
    languageLabel: 'Language',
    offlineBannerTitle: 'You appear to be offline.',
    offlineBannerBody:
      'All statutory guides, checklists, and local draft tools continue working offline. External official links require an internet connection to open.',
    privacyWarningTitle: 'Data Minimization & Privacy Notice',
    tabs: {
      route: '1. Authority & Decision',
      docs: '2. Documents',
      postAward: '3. Post-Award Records',
      stages: '4. Stages & Status',
      escalation: '5. Safe Escalation',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdiction: 'State / Union Territory',
      tier: 'Authority / Court Tier',
      pathway: 'Stage / Pathway',
      matterCategory: 'Matter Category',
      awardDate: 'Optional Award / Signing Date (non-binding milestones)',
      viewState: 'UI State Preview',
      simulateLoading: 'Loading state',
      simulateEmpty: 'Empty state',
      simulateError: 'Error state',
      restoreReady: 'Back to guide',
    },
    draft: {
      heading: 'Optional Local Notes & Consent-Gated Saving',
      consentLabel:
        'I consent to saving my redacted notes and checklist ticks ONLY in this browser (localStorage). Nothing is uploaded anywhere.',
      notesLabel: 'Personal preparation notes (no PII, IDs, case/award/cheque numbers, or names)',
      notesPlaceholder: 'Example: Confirm certified copy counter timings and whether installment receipts are ready.',
      authorityNoteLabel: 'Local office / bench note (public office info only)',
      authorityNotePlaceholder: 'Example: District Court Annex Building, Copy Branch Counter 3',
      saveButton: 'Save Local Draft',
      clearButton: 'Clear & Withdraw Consent',
      exportTxt: 'Download Redacted Summary (.txt)',
      exportJson: 'Download Redacted Summary (.json)',
    },
    states: {
      loadingTitle: 'Loading Lok Adalat guide…',
      loadingMessage: 'Preparing jurisdiction rules, statutory checklists, and official source records.',
      emptyTitle: 'No matching source records',
      emptyMessage: 'No records matched your current filter. Clear filters to view all official and illustrative entries.',
      emptyAction: 'Clear filters',
      errorTitle: 'Unable to display local guide view',
      errorMessage: 'A preview error occurred while rendering this section. No personal data was sent or lost.',
      retryLabel: 'Restore guide',
    },
    common: {
      provenanceHeading: 'Point-of-Use Provenance & Source Freshness',
      authority: 'Authority',
      geography: 'Geography',
      ruleVersion: 'Rule Version',
      lastVerified: 'Last Verified',
      officialLink: 'Open Official Source',
      notOfficialService: 'External .gov.in / .nic.in site (opens in new tab)',
      noUploads: 'File uploads are intentionally disabled to protect sensitive case documents.',
    },
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · मुद्दा #6947',
    title: 'लोक अदालत समझौता तैयारी एवं निर्णय-पश्चात अभिलेख मार्गदर्शिका',
    subtitle:
      'सही विधिक सेवा प्राधिकरण की पहचान, समझौता दस्तावेज़ों की तैयारी, निर्णय-पश्चात अभिलेख (प्रमाणित प्रति, न्यायालय शुल्क वापसी, अनुपालन), स्रोत अद्यतन स्थिति और सुरक्षित अपील/उपाय सीमाओं के लिए क्षेत्राधिकार-आधारित मार्गदर्शिका।',
    scopeBadge: 'केवल सूचना एवं मार्गदर्शन सहायता',
    languageLabel: 'भाषा',
    offlineBannerTitle: 'आप वर्तमान में ऑफ़लाइन प्रतीत होते हैं।',
    offlineBannerBody:
      'सभी वैधानिक मार्गदर्शिकाएँ, चेकलिस्ट और स्थानीय ड्राफ्ट उपकरण ऑफ़लाइन भी कार्य करते हैं। बाहरी सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    privacyWarningTitle: 'डेटा न्यूनीकरण एवं गोपनीयता सूचना',
    tabs: {
      route: '1. प्राधिकरण एवं निर्णय',
      docs: '2. दस्तावेज़ तैयारी',
      postAward: '3. निर्णय-पश्चात अभिलेख',
      stages: '4. चरण एवं स्थिति',
      escalation: '5. सुरक्षित उपाय',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdiction: 'राज्य / केंद्र शासित प्रदेश',
      tier: 'प्राधिकरण / न्यायालय स्तर',
      pathway: 'चरण / मार्ग',
      matterCategory: 'मामले की श्रेणी',
      awardDate: 'वैकल्पिक अवार्ड / हस्ताक्षर तिथि (गैर-बाध्यकारी समय-सीमा)',
      viewState: 'UI स्थिति पूर्वावलोकन',
      simulateLoading: 'लोडिंग स्थिति',
      simulateEmpty: 'रिक्त स्थिति',
      simulateError: 'त्रुटि स्थिति',
      restoreReady: 'मार्गदर्शिका पर लौटें',
    },
    draft: {
      heading: 'वैकल्पिक स्थानीय नोट्स एवं सहमति-आधारित सहेजाव',
      consentLabel:
        'मैं अपने संशोधित (redacted) नोट्स और चेकलिस्ट को केवल इसी ब्राउज़र (localStorage) में सहेजने की सहमति देता/देती हूँ। कुछ भी कहीं अपलोड नहीं किया जाता।',
      notesLabel: 'व्यक्तिगत तैयारी नोट्स (कोई पहचान संख्या, केस/चेक नंबर या नाम न लिखें)',
      notesPlaceholder: 'उदाहरण: प्रमाणित प्रति काउंटर का समय और किस्त रसीदों की तैयारी जाँचें।',
      authorityNoteLabel: 'स्थानीय कार्यालय / बेंच नोट (केवल सार्वजनिक कार्यालय जानकारी)',
      authorityNotePlaceholder: 'उदाहरण: जिला न्यायालय एनेक्स भवन, नकल विभाग काउंटर 3',
      saveButton: 'स्थानीय ड्राफ्ट सहेजें',
      clearButton: 'साफ़ करें और सहमति वापस लें',
      exportTxt: 'संशोधित सारांश डाउनलोड करें (.txt)',
      exportJson: 'संशोधित सारांश डाउनलोड करें (.json)',
    },
    states: {
      loadingTitle: 'लोक अदालत मार्गदर्शिका लोड हो रही है…',
      loadingMessage: 'क्षेत्राधिकार नियम, दस्तावेज़ चेकलिस्ट और आधिकारिक स्रोत तैयार किए जा रहे हैं।',
      emptyTitle: 'कोई मिलता-जुलता स्रोत नहीं मिला',
      emptyMessage: 'वर्तमान फ़िल्टर से कोई रिकॉर्ड नहीं मिला। सभी आधिकारिक स्रोत देखने के लिए फ़िल्टर साफ़ करें।',
      emptyAction: 'फ़िल्टर साफ़ करें',
      errorTitle: 'स्थानीय मार्गदर्शिका दृश्य दिखाने में असमर्थ',
      errorMessage: 'इस अनुभाग को प्रदर्शित करते समय त्रुटि आई। कोई भी व्यक्तिगत डेटा भेजा या नष्ट नहीं हुआ।',
      retryLabel: 'मार्गदर्शिका पुनर्स्थापित करें',
    },
    common: {
      provenanceHeading: 'स्रोत प्रमाणिकता एवं अद्यतन स्थिति',
      authority: 'प्राधिकरण',
      geography: 'क्षेत्राधिकार',
      ruleVersion: 'नियम संस्करण',
      lastVerified: 'अंतिम सत्यापन',
      officialLink: 'आधिकारिक स्रोत खोलें',
      notOfficialService: 'बाहरी .gov.in / .nic.in साइट (नए टैब में खुलती है)',
      noUploads: 'संवेदनशील दस्तावेज़ों की सुरक्षा के लिए फ़ाइल अपलोड अक्षम है।',
    },
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
