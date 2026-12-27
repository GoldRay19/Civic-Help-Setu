/**
 * @file translations.js
 * @description Multilingual-ready UI copy, status labels, jurisdiction labels,
 * and plain-language glossary for Issue #6098.
 *
 * Adding a new locale: copy the `en` structure with the new ISO 639-1 key
 * and add the key to SUPPORTED_LOCALES. Missing keys fall back to `en`.
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
]);

export const TRANSLATIONS = Object.freeze({
  en: {
    kicker: 'Independent Civic Information · Scholarships & Bank Validation',
    title: 'Government Scholarship Bank Rejection & Beneficiary Detail Correction Navigator',
    subtitle:
      'Separate bank validation failures from scholarship eligibility decisions, compare national, state, district, municipal, and agency rules with verified source dates, and prepare a privacy-safe correction follow-up.',
    independentNotice:
      'Civic Help Setu is an independent civic-information platform, not a government portal, bank, or scholarship authority. It does not make eligibility decisions, access live case status, submit corrections, or guarantee payment.',
    privacyBanner:
      'Data minimization: Never enter passwords, OTPs, UPI PINs, full Aadhaar or PAN numbers, full bank account numbers, card details, or identity document scans. Sensitive patterns are automatically redacted before saving locally.',
    lowBandwidthToggle: 'Low-bandwidth mode',
    offlineBanner:
      'You appear to be offline. Cached local rules, your saved draft, and printable summary remain available. Official portal links require connectivity.',
    loadingTitle: 'Loading scholarship guidance records...',
    errorTitle: 'Could not load guidance records',
    errorBody: 'Try again to reload the local reference catalog. Your saved browser draft is not deleted.',
    retryButton: 'Retry loading',
    emptyTitle: 'No matching rules found',
    emptyBody: 'Adjust your search or clear filters to view all jurisdiction-separated records.',
    resetFilters: 'Reset filters',
    tabs: {
      triage: 'Guided Journey',
      rules: 'Rules & Sources',
      evidence: 'Checklist & Chronology',
      glossary: 'Plain-Language Guide',
      governance: 'Review & Audit',
      summary: 'Printable Summary',
    },
    sourceTypeLabels: {
      verified_source: 'Verified official source summary',
      general_guidance: 'General preparation guidance',
    },
    categoryLabels: {
      bank_validation_failure: 'Bank validation failure (not an eligibility rejection)',
      eligibility_or_merit_decision: 'Eligibility, verification, or sanction decision',
      unclear_needs_triage: 'Status unclear — verify with official channel',
    },
    jurisdictionLabels: {
      national: 'National',
      state: 'State',
      district: 'District',
      municipal: 'Municipal / Local',
      agency: 'Bank / Agency / Institute',
    },
    healthLabels: {
      current: 'Verified & current',
      stale: 'Stale — re-verification needed',
      superseded: 'Superseded by newer version',
      conflicting: 'Conflicting notices — review flagged',
      incomplete: 'Incomplete metadata',
      unavailable: 'Source unavailable',
      unverified: 'Unverified — confirm directly',
    },
    evidenceKindLabels: {
      required: 'Required (ask/carry to official channel only)',
      optional: 'Optional / helpful if asked',
    },
    userEnteredBadge: 'User-entered note — not official case status',
    draftSaved: 'Draft saved locally in this browser',
    draftMemoryOnly: 'Session-only mode (browser storage unavailable)',
    draftRecovered: 'Recovered your previous local draft.',
    glossary: [
      {
        term: 'Bank validation failure',
        sourceType: 'verified_source',
        plainMeaning:
          'A payment-routing error where the bank or payment system could not verify or credit your account (for example, name mismatch, dormant account, changed IFSC, or inactive Aadhaar mapping).',
        whyItMatters:
          'It does NOT automatically mean your scholarship eligibility was cancelled. Confirm whether the sanction order still stands before reapplying.',
      },
      {
        term: 'Eligibility or verification decision',
        sourceType: 'verified_source',
        plainMeaning:
          'A decision made by your institute, district, or state/national department about whether the application meets scheme rules (income, category, attendance, recognition, or duplicate-claim checks).',
        whyItMatters:
          'Banks cannot overturn an eligibility decision. Follow the official appeal, defect, or re-verification route published by the scheme department.',
      },
      {
        term: 'DBT (Direct Benefit Transfer)',
        sourceType: 'verified_source',
        plainMeaning:
          'A government payment route that sends scholarship money directly into a beneficiary bank account without intermediaries.',
        whyItMatters:
          'Some schemes require Aadhaar-based DBT (APBS) mapping; others accept account-number/IFSC validation. Always check which method your specific scheme uses.',
      },
      {
        term: 'NPCI Aadhaar Mapper (Seeding)',
        sourceType: 'verified_source',
        plainMeaning:
          'The bank-updated mapping that links an Aadhaar reference to one active bank account so Aadhaar-based DBT credits reach that account.',
        whyItMatters:
          'Linking Aadhaar for KYC is NOT the same as DBT seeding/mapping. Ask your bank branch specifically about NPCI DBT mapping status without sharing full ID numbers here.',
      },
      {
        term: 'PFMS (Public Financial Management System)',
        sourceType: 'verified_source',
        plainMeaning:
          'The central government payment tracking and validation platform used by many national and participating state scholarship schemes.',
        whyItMatters:
          'A status such as "Sent to PFMS" or "Under processing with agency" means the payment file moved — it is not the same as money credited to your account.',
      },
      {
        term: 'IFSC (Indian Financial System Code)',
        sourceType: 'general_guidance',
        plainMeaning:
          'An 11-character bank branch routing code. Bank mergers sometimes retire old IFSC codes.',
        whyItMatters:
          'If your bank merged, ask your branch whether your account now requires an updated IFSC and how the scheme portal handles beneficiary updates.',
      },
      {
        term: 'Dormant / Inactive / Frozen account',
        sourceType: 'general_guidance',
        plainMeaning:
          'An account restricted by the bank due to no recent transactions, pending KYC refresh, minor-to-major transition, or credit-limit caps.',
        whyItMatters:
          'Reactivation or KYC updates must be completed directly at the bank branch or official bank app — never through third-party callers.',
      },
      {
        term: 'Institute / District Nodal Officer',
        sourceType: 'verified_source',
        plainMeaning:
          'The designated official at your school/college or district welfare office responsible for verifying applications and forwarding defect-correction requests.',
        whyItMatters:
          'Keep your masked application label and dated enquiry acknowledgement when following up with the nodal officer.',
      },
      {
        term: 'Superseded notice',
        sourceType: 'general_guidance',
        plainMeaning:
          'An older circular or instruction that has been replaced by a newer official amendment.',
        whyItMatters:
          'This navigator preserves superseded versions for audit transparency and flags them so you do not act on outdated rules.',
      },
    ],
  },
  hi: {
    kicker: 'स्वतंत्र नागरिक जानकारी · छात्रवृत्ति और बैंक सत्यापन',
    title: 'सरकारी छात्रवृत्ति बैंक अस्वीकृति और लाभार्थी विवरण सुधार नेविगेटर',
    subtitle:
      'बैंक सत्यापन विफलता और छात्रवृत्ति पात्रता निर्णय के बीच अंतर समझें, राष्ट्रीय, राज्य, जिला, नगर निकाय और एजेंसी नियमों की स्रोत तिथि के साथ तुलना करें और सुरक्षित सुधार फॉलो-अप तैयार करें।',
    independentNotice:
      'Civic Help Setu एक स्वतंत्र नागरिक-सूचना मंच है, सरकारी पोर्टल, बैंक या छात्रवृत्ति प्राधिकरण नहीं। यह पात्रता निर्णय नहीं करता, लाइव स्थिति नहीं देखता, सुधार जमा नहीं करता और भुगतान की गारंटी नहीं देता।',
    privacyBanner:
      'डेटा न्यूनतमकरण: पासवर्ड, OTP, UPI PIN, पूरा आधार या PAN नंबर, पूरा बैंक खाता नंबर, कार्ड विवरण या पहचान दस्तावेज़ स्कैन कभी दर्ज न करें। स्थानीय रूप से सहेजने से पहले संवेदनशील पैटर्न अपने-आप छिपा दिए जाते हैं।',
    lowBandwidthToggle: 'कम-बैंडविड्थ मोड',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय नियम, आपका सहेजा हुआ ड्राफ़्ट और प्रिंट करने योग्य सारांश उपलब्ध रहते हैं। आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'छात्रवृत्ति मार्गदर्शन रिकॉर्ड लोड हो रहे हैं...',
    errorTitle: 'मार्गदर्शन रिकॉर्ड लोड नहीं हो सके',
    errorBody: 'स्थानीय संदर्भ सूची को पुनः लोड करने के लिए फिर प्रयास करें। आपका सहेजा हुआ ड्राफ़्ट सुरक्षित है।',
    retryButton: 'पुनः प्रयास करें',
    emptyTitle: 'कोई मेल खाने वाला नियम नहीं मिला',
    emptyBody: 'सभी क्षेत्राधिकार-वार नियम देखने के लिए खोज या फ़िल्टर बदलें।',
    resetFilters: 'फ़िल्टर रीसेट करें',
    tabs: {
      triage: 'मार्गदर्शित यात्रा',
      rules: 'नियम और स्रोत',
      evidence: 'चेकलिस्ट और घटनाक्रम',
      glossary: 'सरल भाषा मार्गदर्शिका',
      governance: 'समीक्षा और ऑडिट',
      summary: 'प्रिंट सारांश',
    },
    sourceTypeLabels: {
      verified_source: 'सत्यापित आधिकारिक स्रोत सारांश',
      general_guidance: 'सामान्य तैयारी मार्गदर्शन',
    },
    categoryLabels: {
      bank_validation_failure: 'बैंक सत्यापन विफलता (पात्रता अस्वीकृति नहीं)',
      eligibility_or_merit_decision: 'पात्रता, सत्यापन या स्वीकृति निर्णय',
      unclear_needs_triage: 'स्थिति अस्पष्ट — आधिकारिक चैनल से पुष्टि करें',
    },
    jurisdictionLabels: {
      national: 'राष्ट्रीय',
      state: 'राज्य',
      district: 'जिला',
      municipal: 'नगर निकाय / स्थानीय',
      agency: 'बैंक / एजेंसी / संस्थान',
    },
    healthLabels: {
      current: 'सत्यापित और अद्यतित',
      stale: 'पुराना — पुनः सत्यापन आवश्यक',
      superseded: 'नए संस्करण से प्रतिस्थापित',
      conflicting: 'परस्पर विरोधी सूचनाएँ — समीक्षा चिह्नित',
      incomplete: 'अधूरा मेटाडेटा',
      unavailable: 'स्रोत अनुपलब्ध',
      unverified: 'असत्यापित — सीधे पुष्टि करें',
    },
    evidenceKindLabels: {
      required: 'आवश्यक (केवल आधिकारिक चैनल पर ले जाएँ)',
      optional: 'वैकल्पिक / माँगे जाने पर सहायक',
    },
    userEnteredBadge: 'उपयोगकर्ता द्वारा दर्ज नोट — आधिकारिक केस स्थिति नहीं',
    draftSaved: 'ड्राफ़्ट इस ब्राउज़र में स्थानीय रूप से सहेजा गया',
    draftMemoryOnly: 'केवल सत्र मोड (ब्राउज़र स्टोरेज अनुपलब्ध)',
    draftRecovered: 'आपका पिछला स्थानीय ड्राफ़्ट पुनर्प्राप्त हुआ।',
    glossary: [
      {
        term: 'बैंक सत्यापन विफलता (Bank validation failure)',
        sourceType: 'verified_source',
        plainMeaning:
          'भुगतान मार्ग की त्रुटि जहाँ बैंक या भुगतान प्रणाली खाता सत्यापित या जमा नहीं कर सकी (जैसे नाम में अंतर, निष्क्रिय खाता, बदला हुआ IFSC, या निष्क्रिय आधार मैपिंग)।',
        whyItMatters:
          'इसका अर्थ यह नहीं है कि आपकी छात्रवृत्ति पात्रता रद्द हो गई है। दोबारा आवेदन से पहले स्वीकृति स्थिति की पुष्टि करें।',
      },
      {
        term: 'पात्रता या सत्यापन निर्णय (Eligibility decision)',
        sourceType: 'verified_source',
        plainMeaning:
          'संस्थान, जिला या राज्य/राष्ट्रीय विभाग का यह निर्णय कि आवेदन योजना के नियमों (आय, श्रेणी, उपस्थिति, मान्यता आदि) को पूरा करता है या नहीं।',
        whyItMatters:
          'बैंक पात्रता निर्णय नहीं बदल सकते। विभाग की आधिकारिक अपील या सुधार प्रक्रिया अपनाएँ।',
      },
      {
        term: 'DBT (प्रत्यक्ष लाभ अंतरण)',
        sourceType: 'verified_source',
        plainMeaning:
          'बिना बिचौलियों के सीधे लाभार्थी के बैंक खाते में छात्रवृत्ति राशि भेजने की सरकारी भुगतान प्रणाली।',
        whyItMatters:
          'कुछ योजनाओं में आधार-आधारित DBT मैपिंग आवश्यक होती है और कुछ में खाता संख्या/IFSC सत्यापन। अपनी योजना के नियम जाँचें।',
      },
      {
        term: 'NPCI आधार मैपर (सीडिंग)',
        sourceType: 'verified_source',
        plainMeaning:
          'बैंक द्वारा अद्यतित मैपिंग जो आधार संदर्भ को एक सक्रिय बैंक खाते से जोड़ती है ताकि DBT भुगतान सही खाते में पहुँचे।',
        whyItMatters:
          'KYC के लिए आधार जोड़ना और DBT सीडिंग अलग-अलग प्रक्रियाएँ हैं। अपनी बैंक शाखा से NPCI DBT मैपिंग स्थिति पूछें।',
      },
    ],
  },
});

export function getCopy(locale = 'en') {
  const base = TRANSLATIONS.en;
  const selected = TRANSLATIONS[locale];
  if (!selected || locale === 'en') return base;
  return {
    ...base,
    ...selected,
    tabs: { ...base.tabs, ...(selected.tabs || {}) },
    sourceTypeLabels: { ...base.sourceTypeLabels, ...(selected.sourceTypeLabels || {}) },
    categoryLabels: { ...base.categoryLabels, ...(selected.categoryLabels || {}) },
    jurisdictionLabels: { ...base.jurisdictionLabels, ...(selected.jurisdictionLabels || {}) },
    healthLabels: { ...base.healthLabels, ...(selected.healthLabels || {}) },
    evidenceKindLabels: { ...base.evidenceKindLabels, ...(selected.evidenceKindLabels || {}) },
    glossary: selected.glossary || base.glossary,
  };
}
