/**
 * @file translations.js
 * @description Bilingual UI labels (English / Hindi) for the University Examination Result
 * Revaluation and Grievance Workflow (#7301).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Higher Education Civic Guide',
    badge: 'Independent · Local-Only',
    title: 'University Examination Result Revaluation & Grievance Workflow',
    subtitle:
      'Configurable, jurisdiction-aware guide for revaluation, scrutiny, answer-script access, result correction, and university grievance escalation with official source provenance.',
    skipToMain: 'Skip to workflow content',
    safeguardBanner:
      'Independent informational platform — not affiliated with UGC, any university, college, or government body. No application is submitted, no live result status is fetched, and no outcome is guaranteed.',
    privacyWarning:
      'Privacy notice: Do not enter passwords, OTPs, roll/seat/PRN numbers, hall ticket numbers, Aadhaar/PAN, bank details, or payment UTR numbers. Local notes are automatically redacted.',
    tabs: {
      guide: 'Guided Workflow',
      draft: 'Draft & Follow-up Log',
      escalation: 'Escalation Ladder',
      sources: 'Calendars & Fee Sources',
      report: 'Report Gap / Outdated Rule',
      glossary: 'Plain-Language Glossary',
      admin: 'Local Admin Maintenance',
    },
    formHeading: 'Configure your university scenario',
    trackLabel: 'Workflow track',
    jurisdictionLabel: 'University / jurisdiction',
    programLevelLabel: 'Programme level',
    paperTypeLabel: 'Paper / component type',
    studentModeLabel: 'Candidate mode',
    prereqLabel: 'Answer-script photocopy / prerequisite',
    windowLabel: 'Application window status',
    disputeLabel: 'Specific issue (if any)',
    declaredDateLabel: 'Result declared date (optional, YYYY-MM-DD)',
    previewStatesLabel: 'UI state preview',
    stateNormal: 'Live guide',
    stateLoading: 'Loading preview',
    stateEmpty: 'Empty preview',
    stateError: 'Error preview',
    langToggle: 'हिन्दी',
  },
  hi: {
    eyebrow: 'उच्च शिक्षा नागरिक मार्गदर्शिका',
    badge: 'स्वतंत्र · केवल स्थानीय',
    title: 'विश्वविद्यालय परीक्षा परिणाम पुनर्मूल्यांकन एवं शिकायत कार्यप्रवाह',
    subtitle:
      'पुनर्मूल्यांकन, स्क्रूटनी, उत्तर-पुस्तिका प्रति/निरीक्षण, परिणाम सुधार और विश्वविद्यालय शिकायत निवारण के लिए आधिकारिक स्रोतों से जुड़ी मार्गदर्शिका।',
    skipToMain: 'मुख्य कार्यप्रवाह पर जाएँ',
    safeguardBanner:
      'यह एक स्वतंत्र सूचनात्मक मंच है — यूजीसी, किसी विश्वविद्यालय, कॉलेज या सरकारी विभाग से संबद्ध नहीं। यहाँ से कोई आवेदन जमा नहीं होता और न ही अंक बढ़ने की गारंटी है।',
    privacyWarning:
      'गोपनीयता सूचना: पासवर्ड, ओटीपी, रोल/सीट/पीआरएन नंबर, हॉल टिकट, आधार/पैन, बैंक विवरण या भुगतान यूटीआर यहाँ दर्ज न करें। स्थानीय नोट्स स्वतः रेडैक्ट किए जाते हैं।',
    tabs: {
      guide: 'मार्गदर्शित कार्यप्रवाह',
      draft: 'ड्राफ़्ट और फॉलो-अप लॉग',
      escalation: 'शिकायत चरण',
      sources: 'कैलेंडर और शुल्क स्रोत',
      report: 'त्रुटि / पुराना नियम रिपोर्ट करें',
      glossary: 'सरल शब्दावली',
      admin: 'स्थानीय व्यवस्थापक रखरखाव',
    },
    formHeading: 'अपना विश्वविद्यालय परिदृश्य चुनें',
    trackLabel: 'कार्यप्रवाह चुनें',
    jurisdictionLabel: 'विश्वविद्यालय / क्षेत्राधिकार',
    programLevelLabel: 'पाठ्यक्रम स्तर',
    paperTypeLabel: 'प्रश्नपत्र / घटक प्रकार',
    studentModeLabel: 'छात्र श्रेणी',
    prereqLabel: 'उत्तर-पुस्तिका प्रति / पूर्व-शर्त',
    windowLabel: 'आवेदन समय-सीमा स्थिति',
    disputeLabel: 'मुख्य समस्या (यदि हो)',
    declaredDateLabel: 'परिणाम घोषणा तिथि (वैकल्पिक, YYYY-MM-DD)',
    previewStatesLabel: 'यूआई स्थिति पूर्वावलोकन',
    stateNormal: 'सक्रिय मार्गदर्शिका',
    stateLoading: 'लोडिंग पूर्वावलोकन',
    stateEmpty: 'खाली पूर्वावलोकन',
    stateError: 'त्रुटि पूर्वावलोकन',
    langToggle: 'English',
  },
});

export const STATUS_DISPLAY = Object.freeze({
  verified: { symbol: '✓', label: 'Verified Portal' },
  stale: { symbol: '!', label: 'Stale (>180 days)' },
  missing: { symbol: '?', label: 'Missing Source' },
  conflicting: { symbol: '≠', label: 'Conflicting Notice' },
  expired: { symbol: '×', label: 'Expired Cycle' },
  unavailable: { symbol: '—', label: 'Unavailable (No Live API)' },
});
