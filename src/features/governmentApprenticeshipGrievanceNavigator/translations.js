/**
 * @file translations.js
 * @description Bilingual UI copy (English & Hindi) and non-color-only status
 * descriptors (symbol + text) for Issue #7300.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const STATUS_BADGE_META = Object.freeze({
  verified: { symbol: '✓', labelEn: 'Verified', labelHi: 'सत्यापित', className: 'gag-badge--verified' },
  aging: { symbol: '◐', labelEn: 'Aging (>90d)', labelHi: 'पुराना हो रहा (>90 दिन)', className: 'gag-badge--aging' },
  stale: { symbol: '⚠', labelEn: 'Stale (>180d)', labelHi: 'अप्रचलित (>180 दिन)', className: 'gag-badge--stale' },
  conflicting: { symbol: '≠', labelEn: 'Conflicting', labelHi: 'विरोधाभासी', className: 'gag-badge--conflicting' },
  missing: { symbol: '○', labelEn: 'Missing Data', labelHi: 'जानकारी अनुपलब्ध', className: 'gag-badge--missing' },
  expired: { symbol: '⌛', labelEn: 'Expired', labelHi: 'समाप्त', className: 'gag-badge--expired' },
  unavailable: { symbol: '⊘', labelEn: 'Unavailable', labelHi: 'उपलब्ध नहीं', className: 'gag-badge--unavailable' },
});

export function getStatusBadge(statusId, lang = 'en') {
  const meta = STATUS_BADGE_META[statusId] || STATUS_BADGE_META.unavailable;
  return {
    symbol: meta.symbol,
    label: lang === 'hi' ? meta.labelHi : meta.labelEn,
    className: meta.className,
  };
}

const COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main navigator content',
    eyebrow: 'Civic Help Setu • Independent Guide',
    title: 'Government Apprenticeship Contract & Stipend Grievance Navigator',
    subtitle:
      'Navigate registration, contract verification, stipend discrepancies, training-provider complaints, and completion certification. Clearly separates portal processes from employer obligations with official sources and evidence-based escalation.',
    safeguardBanner:
      'Independent Informational Platform: Civic Help Setu is NOT affiliated with MSDE, DGT, MoE, BOAT/BOPT, any State Directorate, or any establishment. It does NOT check live portal/DBT status, register contracts, adjudicate statutory status, submit grievances, or guarantee outcomes. Do not enter Aadhaar, PAN, mobile, bank/IFSC/UPI, contract IDs, OTPs, or passwords.',
    noLiveStatusNotice:
      'No Live Integration: Contract approval, attendance locks, DBT transfers, exam schedules, and certificate status cannot be checked here — verify directly on official HTTPS portals.',
    offlineBanner:
      'You are offline. Saved guidance and local drafts remain accessible in this browser; official portal links require an internet connection.',
    languageLabel: 'Language',
    consentLabel: 'Save workspace locally in this browser (optional, redacted before saving)',
    clearLocalBtn: 'Clear local data',
    modeCitizen: 'Citizen Guide',
    modeAdmin: 'Admin Maintenance (Local)',
    tabs: {
      router: '1. Route & Rules',
      compare: '2. Portal vs Employer',
      stipend: '3. Stipend Check',
      checklist: '4. Evidence & Brief',
      escalation: '5. Escalation & Log',
      sources: '6. Official Sources',
      report: '7. Report Gap',
      glossary: '8. Glossary',
      admin: '9. Admin Console',
    },
    labels: {
      track: 'Lifecycle Stage / Issue',
      status: 'Statutory Engagement Status',
      state: 'State / UT Jurisdiction',
      provider: 'Training Provider / Establishment Type',
      area: 'Local Area Type',
      urban: 'Urban (Municipal / District HQ)',
      rural: 'Rural (Block / Taluk / Panchayat)',
      flagsHeading: 'Urgent Safety, Scam & Grievance Flags',
      portalProcessHeading: 'Portal Process (Official Platform Steps)',
      employerObligationHeading: 'Employer / Training Provider Obligations',
      eligibilityHeading: 'Eligibility Rules (With Official Source & Date)',
      feesHeading: 'Fees & Cost Disclosures',
      deadlinesHeading: 'Key Deadlines & SLA Transparency',
      authorityHeading: 'Jurisdiction-Aware Authority Routing',
    },
    statePreviewLabel: 'Preview UI State',
    previewReady: 'Normal View',
    previewLoading: 'Loading',
    previewEmpty: 'Empty',
    previewError: 'Error',
  },
  hi: {
    skipLink: 'मुख्य नेविगेटर सामग्री पर जाएँ',
    eyebrow: 'सिविक हेल्प सेतु • स्वतंत्र मार्गदर्शिका',
    title: 'सरकारी अप्रेंटिसशिप अनुबंध एवं स्टाइपेंड शिकायत नेविगेटर',
    subtitle:
      'पंजीकरण, अनुबंध सत्यापन, स्टाइपेंड अंतर, प्रशिक्षण-प्रदाता शिकायतों और पूर्णता प्रमाण-पत्र की मार्गदर्शिका। आधिकारिक स्रोतों और साक्ष्य-आधारित शिकायत एस्केलेशन के साथ पोर्टल प्रक्रियाओं और नियोक्ता के दायित्वों को अलग-अलग दिखाती है।',
    safeguardBanner:
      'स्वतंत्र सूचना मंच: सिविक हेल्प सेतु MSDE, DGT, MoE, BOAT/BOPT, किसी राज्य निदेशालय या किसी प्रतिष्ठान से संबद्ध नहीं है। यह लाइव पोर्टल/DBT स्थिति नहीं जाँचता, अनुबंध पंजीकृत नहीं करता, वैधानिक स्थिति का निर्णय नहीं करता, शिकायत दर्ज नहीं करता, और परिणाम की गारंटी नहीं देता। आधार, पैन, मोबाइल, बैंक/IFSC/UPI, अनुबंध संख्या, OTP या पासवर्ड न डालें।',
    noLiveStatusNotice:
      'कोई लाइव एकीकरण नहीं: अनुबंध स्वीकृति, उपस्थिति लॉक, DBT भुगतान, परीक्षा तिथि या प्रमाण-पत्र स्थिति यहाँ नहीं देखी जा सकती — आधिकारिक HTTPS पोर्टल पर सीधे जाँचें।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। सहेजे गए नोट्स और ड्राफ़्ट इस ब्राउज़र में उपलब्ध रहेंगे; आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    languageLabel: 'भाषा',
    consentLabel: 'इस ब्राउज़र में कार्यक्षेत्र सहेजें (वैकल्पिक, सहेजने से पहले निजी डेटा हटाया जाता है)',
    clearLocalBtn: 'स्थानीय डेटा साफ़ करें',
    modeCitizen: 'नागरिक मार्गदर्शिका',
    modeAdmin: 'एडमिन रखरखाव (स्थानीय)',
    tabs: {
      router: '1. रूट और नियम',
      compare: '2. पोर्टल बनाम नियोक्ता',
      stipend: '3. स्टाइपेंड जाँच',
      checklist: '4. साक्ष्य और ड्राफ़्ट',
      escalation: '5. एस्केलेशन और लॉग',
      sources: '6. आधिकारिक स्रोत',
      report: '7. डेटा सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
      admin: '9. एडमिन कंसोल',
    },
    labels: {
      track: 'जीवन-चक्र चरण / विषय',
      status: 'वैधानिक जुड़ाव स्थिति',
      state: 'राज्य / केंद्र शासित प्रदेश',
      provider: 'प्रशिक्षण प्रदाता / प्रतिष्ठान प्रकार',
      area: 'स्थानीय क्षेत्र प्रकार',
      urban: 'शहरी (नगरपालिका / जिला मुख्यालय)',
      rural: 'ग्रामीण (ब्लॉक / तालुक / पंचायत)',
      flagsHeading: 'आपातकालीन सुरक्षा, धोखाधड़ी और शिकायत संकेत',
      portalProcessHeading: 'पोर्टल प्रक्रिया (आधिकारिक मंच के चरण)',
      employerObligationHeading: 'नियोक्ता / प्रशिक्षण प्रदाता के दायित्व',
      eligibilityHeading: 'पात्रता नियम (आधिकारिक स्रोत और तिथि सहित)',
      feesHeading: 'शुल्क और लागत विवरण',
      deadlinesHeading: 'प्रमुख समय-सीमाएँ और SLA पारदर्शिता',
      authorityHeading: 'क्षेत्राधिकार-आधारित प्राधिकरण रूटिंग',
    },
    statePreviewLabel: 'UI स्थिति पूर्वावलोकन',
    previewReady: 'सामान्य दृश्य',
    previewLoading: 'लोड हो रहा है',
    previewEmpty: 'खाली',
    previewError: 'त्रुटि',
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
