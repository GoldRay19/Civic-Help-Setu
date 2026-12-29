/**
 * @file translations.js
 * @description Plain-language UI labels for English (en), Hindi (hi), and Marathi (mr)
 * with explicit reviewer metadata so non-English drafts are never presented as certified legal text.
 */

export const LANGUAGE_METADATA = Object.freeze({
  en: { code: 'en', label: 'English', verifiedByLegalReviewer: true, statusNote: 'Primary reference text' },
  hi: {
    code: 'hi',
    label: 'हिन्दी (Draft)',
    verifiedByLegalReviewer: false,
    statusNote: 'Summary draft — verify statutory wording in official Hindi Gazette / MoTA rules',
  },
  mr: {
    code: 'mr',
    label: 'मराठी (Draft)',
    verifiedByLegalReviewer: false,
    statusNote: 'Summary draft — verify statutory wording in official Maharashtra GR / MoTA rules',
  },
});

const COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main guide content',
    title: 'Forest Rights Claim Status and Gram Sabha Documentation Guide',
    subtitle:
      'Step-by-step civic guide to IFR, CFR, CFRR, and Habitat rights claim stages, Gram Sabha records, Rule 13 evidence, state variations, and rejection review/appeal pathways under the Forest Rights Act, 2006.',
    offlineBadge: 'Offline Reference Only — No Live Claim Status',
    networkOffline: 'You appear to be offline. Official links need internet access, but all saved checklists and guides remain available locally.',
    clearLocal: 'Clear local notes',
    printGuide: 'Print guide',
    localCleared: 'All locally saved selections, checklist ticks, and notes were cleared.',
    statePreviewLabel: 'Preview UI state',
    retryAction: 'Retry loading guide',
    tabs: {
      overview: 'Overview & Route',
      records: 'Gram Sabha & Evidence',
      appeals: 'Rejection & Appeals',
      states: 'State Differences',
      sources: 'Official Sources',
      drafts: 'Drafts & Corrections',
    },
    form: {
      stateLabel: 'State / Jurisdiction',
      claimTypeLabel: 'Claim Type / Form',
      claimantLabel: 'Claimant Category',
      stageLabel: 'Current Claim Stage',
      rejectionLabel: 'Rejection / Remand Reason',
      notesLabel: 'Private checklist notes (stored locally only — auto-redacted)',
      refLabel: 'Optional local reminder code (masked — never enter official Aadhaar/full ID)',
    },
  },
  hi: {
    skipLink: 'मुख्य मार्गदर्शिका सामग्री पर जाएँ',
    title: 'वन अधिकार दावा स्थिति और ग्राम सभा अभिलेख मार्गदर्शिका',
    subtitle:
      'वन अधिकार अधिनियम, 2006 के अंतर्गत व्यक्तिगत (IFR), सामुदायिक (CFR), सामुदायिक वन संसाधन (CFRR) और पर्यावास अधिकारों के चरण, ग्राम सभा अभिलेख, नियम 13 साक्ष्य और अपील प्रक्रिया।',
    offlineBadge: 'केवल ऑफ़लाइन संदर्भ — लाइव दावा स्थिति उपलब्ध नहीं',
    networkOffline: 'आप ऑफ़लाइन हैं। आधिकारिक लिंक के लिए इंटरनेट आवश्यक है, पर आपकी स्थानीय चेकलिस्ट उपलब्ध रहेगी।',
    clearLocal: 'स्थानीय नोट्स हटाएँ',
    printGuide: 'प्रिंट करें',
    localCleared: 'सभी स्थानीय चयन, चेकलिस्ट और नोट्स हटा दिए गए हैं।',
    statePreviewLabel: 'UI स्थिति पूर्वावलोकन',
    retryAction: 'पुनः प्रयास करें',
    tabs: {
      overview: 'सारांश और मार्ग',
      records: 'ग्राम सभा और साक्ष्य',
      appeals: 'अस्वीकृति और अपील',
      states: 'राज्यवार अंतर',
      sources: 'आधिकारिक स्रोत',
      drafts: 'ड्राफ़्ट और सुधार रिपोर्ट',
    },
    form: {
      stateLabel: 'राज्य / अधिकार क्षेत्र',
      claimTypeLabel: 'दावे का प्रकार / प्रपत्र',
      claimantLabel: 'दावेदार श्रेणी',
      stageLabel: 'वर्तमान दावा चरण',
      rejectionLabel: 'अस्वीकृति / पुनर्विचार का कारण',
      notesLabel: 'निजी चेकलिस्ट नोट्स (केवल इस ब्राउज़र में सहेजे जाते हैं — स्वतः रेडैक्ट किए जाते हैं)',
      refLabel: 'वैकल्पिक स्थानीय संदर्भ कोड (मास्क किया हुआ)',
    },
  },
  mr: {
    skipLink: 'मुख्य मार्गदर्शका मजकुरावर जा',
    title: 'वनहक्क दावा स्थिती आणि ग्रामसभा दस्तऐवज मार्गदर्शिका',
    subtitle:
      'वनहक्क अधिनियम, 2006 अंतर्गत वैयक्तिक (IFR), सामूहिक (CFR), सामूहिक वनसंपत्ती (CFRR) व अधिवास हक्कांचे टप्पे, ग्रामसभा नोंदी, नियम 13 पुरावे व अपील प्रक्रिया.',
    offlineBadge: 'फक्त ऑफलाइन संदर्भ — थेट दावा स्थिती उपलब्ध नाही',
    networkOffline: 'तुम्ही ऑफलाइन आहात. अधिकृत दुव्यांसाठी इंटरनेट आवश्यक आहे, पण स्थानिक यादी उपलब्ध राहील.',
    clearLocal: 'स्थानिक नोंदी हटवा',
    printGuide: 'प्रिंट करा',
    localCleared: 'सर्व स्थानिक निवडी, यादीतील खुणा आणि नोंदी हटवल्या आहेत.',
    statePreviewLabel: 'UI स्थिती पूर्वावलोकन',
    retryAction: 'पुन्हा प्रयत्न करा',
    tabs: {
      overview: 'सारांश आणि मार्ग',
      records: 'ग्रामसभा व पुरावे',
      appeals: 'नाकारणी व अपील',
      states: 'राज्यनिहाय फरक',
      sources: 'अधिकृत स्रोत',
      drafts: 'मसुदे व दुरुस्ती अहवाल',
    },
    form: {
      stateLabel: 'राज्य / अधिकारक्षेत्र',
      claimTypeLabel: 'दाव्याचा प्रकार / नमुना',
      claimantLabel: 'दावेदार प्रवर्ग',
      stageLabel: 'सध्याचा दावा टप्पा',
      rejectionLabel: 'नाकारणी / फेरतपासणी कारण',
      notesLabel: 'खाजगी नोंदी (फक्त या ब्राउझरमध्ये जतन — आपोआप सुरक्षित)',
      refLabel: 'ऐच्छिक स्थानिक संदर्भ क्रमांक (मास्क केलेला)',
    },
  },
});

/**
 * Returns translated UI strings for the requested language code, defaulting to English.
 */
export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
