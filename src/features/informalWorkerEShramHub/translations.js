/**
 * @file translations.js
 * @description Bilingual UI strings (English & Hindi) and non-color-only
 * status badge descriptors (symbol + text) for Issue #7298.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const STATUS_BADGES = Object.freeze({
  verified: { symbol: '✓', label: 'Verified', hiLabel: 'सत्यापित', className: 'iwe-badge--verified' },
  aging: { symbol: '◷', label: 'Aging (>90d)', hiLabel: 'पुराना (>90 दिन)', className: 'iwe-badge--aging' },
  stale: { symbol: '!', label: 'Stale (>180d)', hiLabel: 'अप्रचलित (>180 दिन)', className: 'iwe-badge--stale' },
  conflicting: { symbol: '⇄', label: 'Conflicting', hiLabel: 'विरोधाभासी', className: 'iwe-badge--conflicting' },
  missing: { symbol: '?', label: 'Missing', hiLabel: 'उपलब्ध नहीं', className: 'iwe-badge--missing' },
  expired: { symbol: '×', label: 'Expired', hiLabel: 'समाप्त', className: 'iwe-badge--expired' },
  unavailable: { symbol: '—', label: 'Unavailable', hiLabel: 'लागू/उपलब्ध नहीं', className: 'iwe-badge--unavailable' },
});

const COPY = {
  en: {
    skipLink: 'Skip to main workspace content',
    eyebrow: 'Independent Civic Service Guide · Issue #7298',
    pageTitle: 'Informal Worker e-Shram Profile Correction & Benefit Discovery',
    pageSubtitle:
      'Prepare profile corrections, mobile/OTP recovery, bank/NPCI DBT checks, and separate scheme discovery with official .gov.in links, jurisdiction-aware routing, transparent data gaps, and strict privacy protection.',
    badgeText: 'Information Only · No Live Portal',
    offlineBanner: 'You are offline. Saved local progress works, but external official .gov.in portals require internet access.',
    noGuaranteeTitle: 'Important: Registration Alone Does Not Guarantee Benefits',
    privacyTitle: 'Privacy & Identity Protection',
    consentLabel: 'Save my non-sensitive workspace progress in this browser only (opt-in, redacted before saving).',
    wipeButton: 'Clear all saved data',
    wipeDone: 'All local workspace data cleared from this browser.',
    tabs: {
      route: '1. Route & Guidance',
      matrix: '2. e-Shram vs Upstream',
      schemes: '3. Benefit Discovery',
      checklist: '4. Checklist & Brief',
      diary: '5. Follow-Up Diary',
      sources: '6. Official Sources',
      gap: '7. Report Gap',
      glossary: '8. Glossary',
      admin: '9. Admin Console',
    },
    previewStates: {
      label: 'UI state preview:',
      ready: 'Ready',
      loading: 'Loading',
      empty: 'Empty',
      error: 'Error',
    },
  },
  hi: {
    skipLink: 'मुख्य कार्यक्षेत्र पर जाएँ',
    eyebrow: 'स्वतंत्र नागरिक सेवा मार्गदर्शिका · Issue #7298',
    pageTitle: 'असंगठित श्रमिक ई-श्रम प्रोफ़ाइल सुधार एवं योजना खोज',
    pageSubtitle:
      'आधिकारिक .gov.in लिंक, राज्य-आधारित रूटिंग, पारदर्शी डेटा स्थिति और कड़ी गोपनीयता सुरक्षा के साथ प्रोफ़ाइल सुधार, मोबाइल/OTP पुनर्प्राप्ति, बैंक/NPCI DBT जाँच और अलग योजनाओं की जानकारी तैयार करें।',
    badgeText: 'केवल जानकारी · लाइव पोर्टल नहीं',
    offlineBanner: 'आप ऑफ़लाइन हैं। स्थानीय रूप से सहेजा गया कार्य उपलब्ध है, पर आधिकारिक .gov.in लिंक के लिए इंटरनेट आवश्यक है।',
    noGuaranteeTitle: 'महत्वपूर्ण: केवल ई-श्रम पंजीकरण से किसी लाभ की गारंटी नहीं मिलती',
    privacyTitle: 'गोपनीयता एवं पहचान सुरक्षा',
    consentLabel: 'केवल इस ब्राउज़र में मेरी गैर-संवेदनशील प्रगति सहेजें (वैकल्पिक, सहेजने से पहले स्वचालित गोपनीयता शोधन)।',
    wipeButton: 'सहेजा गया सारा डेटा हटाएँ',
    wipeDone: 'इस ब्राउज़र से सारा स्थानीय डेटा हटा दिया गया है।',
    tabs: {
      route: '1. रूटिंग व मार्गदर्शन',
      matrix: '2. ई-श्रम बनाम आधार/बैंक',
      schemes: '3. योजना खोज',
      checklist: '4. चेकलिस्ट व सारांश',
      diary: '5. फॉलो-अप डायरी',
      sources: '6. आधिकारिक स्रोत',
      gap: '7. कमी रिपोर्ट करें',
      glossary: '8. शब्दावली',
      admin: '9. एडमिन कंसोल',
    },
    previewStates: {
      label: 'UI स्थिति पूर्वावलोकन:',
      ready: 'तैयार',
      loading: 'लोड हो रहा है',
      empty: 'रिक्त',
      error: 'त्रुटि',
    },
  },
};

export function getCopy(language = 'en') {
  return COPY[language] || COPY.en;
}
