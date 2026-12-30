/**
 * @file translations.js
 * @description Multilingual (English & Hindi) plain-language copy for the
 * Government Hostel Resident Safeguarding, Inspection Findings and Corrective
 * Action Tracker (#5795).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main tracker content',
    eyebrow: 'Citizen Transparency & Safeguarding Guide',
    badge: 'Informational Only — Not a Government Portal',
    title: 'Government Hostel Resident Safeguarding, Inspection Findings & Corrective Action Tracker',
    subtitle:
      'Understand official hostel oversight, check published inspection disclosures by jurisdiction, compare official circulars, and prepare privacy-safe follow-up notes — without sharing personal IDs or implying government approval.',
    plainToggleLabel: 'Plain-language explanations',
    detailedToggleLabel: 'Show administrative detail',
    printButton: 'Print / Save PDF View',
    exitPrintButton: 'Exit Print Preview',
    languageLabel: 'Language',
    offlineTitle: 'You appear to be offline or on a poor connection.',
    offlineBody:
      'Saved local drafts and bundled reference records remain readable. Official government portal links and live verification require an internet connection.',
    nonGovNoticeTitle: 'Important Boundary — Civic Help Setu Is Not a Government Authority',
    nonGovNoticePlain:
      'This tool helps residents read public rules and prepare notes. It does not file official complaints, approve hostel actions, verify live government status, or guarantee outcomes.',
    nonGovNoticeDetailed:
      'Civic Help Setu operates strictly as an independent transparency and preparation guide. No data leaves your device, no live portal scraping occurs, and missing fields are always displayed as unavailable rather than estimated.',
    tabs: {
      overview: '1. Overview & Boundaries',
      directory: '2. Search Index & Summaries',
      workflow: '3. Safeguarding Workflow',
      documents: '4. Notices & Versions',
      review: '5. Public Info Review',
    },
    helplinesTitle: 'Urgent Safeguarding & Safety Helplines (24x7 Toll-Free)',
    helplinesPlain: 'If someone faces immediate danger, fire, abuse, ragging, or food poisoning, call an official helpline right away instead of using a tracker.',
    journeysTitle: 'What would you like to do?',
    boundariesDoTitle: 'What this tracker helps you do',
    boundariesDontTitle: 'What this tracker never does',
    departmentsTitle: 'Participating Departments & Oversight Tiers',
    crossLinksTitle: 'Related Hostel Guides on Civic Help Setu',
    filtersTitle: 'Search & Strict Jurisdiction Filters',
    filtersNote: 'Filters cascade from State → District → Municipality → Authority so records from different authorities are never silently mixed.',
    searchLabel: 'Search hostels, findings, offices, or notices',
    searchPlaceholder: 'e.g., fire exit, mess hygiene, Pune, EMRS...',
    stateLabel: 'State / UT',
    districtLabel: 'District',
    municipalityLabel: 'Municipality / Block',
    authorityLabel: 'Responsible Authority',
    hostelCategoryLabel: 'Hostel Category',
    findingCategoryLabel: 'Finding Category',
    dataStatusLabel: 'Data Freshness / Quality',
    actionStageLabel: 'Corrective Action Stage',
    dataOriginLabel: 'Record Source Type',
    sortLabel: 'Sort by',
    resetFilters: 'Reset All Filters',
    allOption: 'All',
    exportCsv: 'Download Filtered CSV',
    exportJson: 'Download Filtered JSON',
    mixedAuthorityWarningTitle: 'Multiple authorities shown — compare separately',
    mixedAuthorityWarningBody:
      'Current results span more than one responsible authority. Select a single State and Authority above to avoid mixing rules, inspection schedules, or escalation offices.',
    emptyTitle: 'No matching safeguarding records',
    emptyMessage: 'Try widening your filters or resetting the search text. Unmapped States/UTs fall back to the Central/National directory links in Overview.',
    loadingTitle: 'Loading hostel safeguarding records',
    loadingMessage: 'Validating reference schemas and freshness thresholds...',
    errorTitle: 'Could not load tracker records',
    retryLabel: 'Retry Loading',
    prevPage: 'Previous',
    nextPage: 'Next',
    summariesTitle: 'Accessible Visual Summaries',
    summariesNote: 'Records with unpublished (null) finding or corrective-action counts are excluded from numeric totals and counted separately below.',
    documentsTitle: 'Official Notice & Circular Provenance',
    versionCompareTitle: 'Compare Notice Versions Side-by-Side',
    workflowTitle: 'Multi-Step Safeguarding & Corrective Action Prep Workflow',
    workflowIntro:
      'Prepare a factual, privacy-safe follow-up note for an official hostel oversight office. Drafts stay on your device only unless you delete them.',
    sessionOnlyLabel: 'Session-only mode (do not save to browser storage)',
    resumeDraftTitle: 'Resume your saved local draft',
    resumeDraftBody: 'A previous draft was found on this device. Nothing has been submitted to any government portal.',
    resumeDraftAction: 'Continue Draft',
    discardDraftAction: 'Start Fresh',
    deleteLocalData: 'Delete Saved Local Data',
    confirmDeleteTitle: 'Delete all locally stored tracker data?',
    confirmDeleteBody:
      'This permanently removes your draft, saved local follow-up notes, queued public-info proposals, and local audit trail from this browser. Official government records are not affected.',
    confirmDeleteYes: 'Yes, Delete Everything',
    confirmDeleteCancel: 'Cancel',
    reviewTitle: 'Role-Aware Public Information Review',
    reviewIntro:
      'Propose an updated official circular or flag a stale/conflicting record. Proposals are checked for PII and duplicates and stay queued locally until an authorized admin reviews them.',
    statusLabels: {
      verified_current: 'Verified Current (≤30d)',
      aging: 'Aging — Re-check Advised (31–180d)',
      stale: 'Stale (>180d)',
      incomplete: 'Incomplete Record',
      conflicting: 'Conflicting Sources',
      unavailable: 'Unavailable — Not Published',
      superseded: 'Superseded Notice',
      withdrawn: 'Withdrawn Notice',
    },
    actionStageLabels: {
      open: 'Open (per notice)',
      in_progress: 'In Progress (per notice)',
      verification_pending: 'Verification Pending',
      closed_per_notice: 'Closed (per notice)',
      unavailable: 'Unavailable',
    },
    originLabels: {
      official_reference: 'Official Public Reference',
      illustrative_sample: 'Illustrative Sample (Non-Live)',
      guidance_awaiting_verification: 'Guidance Awaiting Verification',
    },
    footerOwnership:
      'Data ownership & cadence: Civic Help Setu Hostel Safeguarding Maintainers. Central statutes reviewed quarterly; state portals and circulars checked every 30 days. Never commit real resident personal data.',
  },
  hi: {
    skipLink: 'मुख्य ट्रैकर सामग्री पर जाएँ',
    eyebrow: 'नागरिक पारदर्शिता एवं सुरक्षा मार्गदर्शिका',
    badge: 'केवल जानकारी हेतु — सरकारी पोर्टल नहीं',
    title: 'सरकारी छात्रावास निवासी सुरक्षा, निरीक्षण निष्कर्ष एवं सुधारात्मक कार्रवाई ट्रैकर',
    subtitle:
      'आधिकारिक छात्रावास निगरानी प्रक्रिया को समझें, क्षेत्राधिकार के अनुसार प्रकाशित निरीक्षण विवरण देखें, सरकारी परिपत्रों की तुलना करें, और व्यक्तिगत पहचान संख्या दिए बिना सुरक्षित फॉलो-अप नोट्स तैयार करें।',
    plainToggleLabel: 'सरल भाषा में विवरण',
    detailedToggleLabel: 'प्रशासनिक विवरण दिखाएँ',
    printButton: 'प्रिंट / PDF दृश्य',
    exitPrintButton: 'प्रिंट पूर्वावलोकन बंद करें',
    languageLabel: 'भाषा',
    offlineTitle: 'आप ऑफ़लाइन हैं या नेटवर्क धीमा है।',
    offlineBody:
      'इस डिवाइस पर सहेजे गए ड्राफ्ट और संदर्भ रिकॉर्ड अभी भी पढ़े जा सकते हैं। आधिकारिक सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    nonGovNoticeTitle: 'महत्वपूर्ण सीमा — Civic Help Setu कोई सरकारी प्राधिकरण नहीं है',
    nonGovNoticePlain:
      'यह उपकरण केवल सार्वजनिक नियमों को समझने और नोट्स तैयार करने में मदद करता है। यह न तो शिकायत दर्ज करता है, न ही लाइव सरकारी स्थिति सत्यापित करता है, और न ही किसी परिणाम की गारंटी देता है।',
    nonGovNoticeDetailed:
      'कोई भी डेटा आपके डिवाइस से बाहर नहीं जाता। अनुपलब्ध या अप्रकाशित विवरण का अनुमान नहीं लगाया जाता — उन्हें स्पष्ट रूप से "अनुपलब्ध" दिखाया जाता है।',
    tabs: {
      overview: '1. परिचय एवं सीमाएँ',
      directory: '2. खोज एवं सारांश',
      workflow: '3. सुरक्षा कार्यप्रवाह',
      documents: '4. सूचनाएँ एवं संस्करण',
      review: '5. सार्वजनिक जानकारी समीक्षा',
    },
    helplinesTitle: 'आपातकालीन सुरक्षा हेल्पलाइन (24x7 निःशुल्क)',
    helplinesPlain: 'तत्काल खतरे, आग, उत्पीड़न, रैगिंग या फूड पॉइज़निंग की स्थिति में सीधे आधिकारिक हेल्पलाइन पर कॉल करें।',
    journeysTitle: 'आप क्या करना चाहते हैं?',
    boundariesDoTitle: 'यह ट्रैकर आपकी क्या मदद करता है',
    boundariesDontTitle: 'यह ट्रैकर क्या कभी नहीं करता',
    departmentsTitle: 'भागीदार विभाग एवं निगरानी स्तर',
    crossLinksTitle: 'Civic Help Setu पर संबंधित छात्रावास मार्गदर्शिकाएँ',
    filtersTitle: 'खोज और सख्त क्षेत्राधिकार फ़िल्टर',
    filtersNote: 'फ़िल्टर राज्य → जिला → नगर निकाय → प्राधिकरण के क्रम में बदलते हैं ताकि अलग-अलग प्राधिकरणों के रिकॉर्ड आपस में न मिलें।',
    searchLabel: 'छात्रावास, निष्कर्ष, कार्यालय या सूचना खोजें',
    searchPlaceholder: 'जैसे: अग्नि निकास, मेस स्वच्छता, पुणे, EMRS...',
    stateLabel: 'राज्य / केंद्रशासित प्रदेश',
    districtLabel: 'जिला',
    municipalityLabel: 'नगर निकाय / ब्लॉक',
    authorityLabel: 'जिम्मेदार प्राधिकरण',
    hostelCategoryLabel: 'छात्रावास श्रेणी',
    findingCategoryLabel: 'निष्कर्ष श्रेणी',
    dataStatusLabel: 'डेटा ताज़गी / गुणवत्ता',
    actionStageLabel: 'सुधारात्मक कार्रवाई स्थिति',
    dataOriginLabel: 'रिकॉर्ड स्रोत प्रकार',
    sortLabel: 'क्रमबद्ध करें',
    resetFilters: 'सभी फ़िल्टर रीसेट करें',
    allOption: 'सभी',
    exportCsv: 'फ़िल्टर किया CSV डाउनलोड करें',
    exportJson: 'फ़िल्टर किया JSON डाउनलोड करें',
    mixedAuthorityWarningTitle: 'एकाधिक प्राधिकरण दिख रहे हैं — अलग-अलग तुलना करें',
    mixedAuthorityWarningBody:
      'वर्तमान परिणामों में एक से अधिक प्राधिकरण शामिल हैं। नियमों और निगरानी कार्यालयों के मिश्रण से बचने के लिए एक राज्य और एक प्राधिकरण चुनें।',
    emptyTitle: 'कोई मेल खाने वाला सुरक्षा रिकॉर्ड नहीं मिला',
    emptyMessage: 'फ़िल्टर बदलें या खोज शब्द हटाएँ। अन्य राज्यों/केंद्रशासित प्रदेशों के लिए परिचय टैब में केंद्रीय निर्देशिका लिंक देखें।',
    loadingTitle: 'छात्रावास सुरक्षा रिकॉर्ड लोड हो रहे हैं',
    loadingMessage: 'डेटा सत्यापन और ताज़गी जाँच जारी है...',
    errorTitle: 'ट्रैकर रिकॉर्ड लोड नहीं हो सके',
    retryLabel: 'पुनः प्रयास करें',
    prevPage: 'पिछला',
    nextPage: 'अगला',
    summariesTitle: 'सुलभ दृश्य सारांश',
    summariesNote: 'जिन रिकॉर्ड्स में आधिकारिक संख्या प्रकाशित नहीं है (null), उन्हें कुल संख्या से बाहर रखा गया है और नीचे अलग से गिना गया है।',
    documentsTitle: 'आधिकारिक सूचना एवं परिपत्र स्रोत',
    versionCompareTitle: 'दो परिपत्र संस्करणों की तुलना करें',
    workflowTitle: 'चरण-दर-चरण सुरक्षा एवं सुधारात्मक कार्रवाई तैयारी',
    workflowIntro:
      'आधिकारिक निगरानी कार्यालय के लिए तथ्यात्मक और गोपनीयता-सुरक्षित नोट तैयार करें। आपका ड्राफ्ट केवल आपके डिवाइस पर रहता है।',
    sessionOnlyLabel: 'केवल सत्र मोड (ब्राउज़र में सहेजें नहीं)',
    resumeDraftTitle: 'अपना सहेजा गया ड्राफ्ट जारी रखें',
    resumeDraftBody: 'इस डिवाइस पर पहले का एक ड्राफ्ट मिला। यह किसी सरकारी पोर्टल पर भेजा नहीं गया है।',
    resumeDraftAction: 'ड्राफ्ट जारी रखें',
    discardDraftAction: 'नया शुरू करें',
    deleteLocalData: 'सहेजा गया स्थानीय डेटा हटाएँ',
    confirmDeleteTitle: 'क्या इस ब्राउज़र से सारा सहेजा गया डेटा हटाएँ?',
    confirmDeleteBody:
      'इससे आपका ड्राफ्ट, स्थानीय फॉलो-अप नोट्स, कतार में लगे प्रस्ताव और स्थानीय ऑडिट इतिहास हट जाएगा। सरकारी रिकॉर्ड पर कोई असर नहीं होगा।',
    confirmDeleteYes: 'हाँ, सब हटाएँ',
    confirmDeleteCancel: 'रद्द करें',
    reviewTitle: 'भूमिका-आधारित सार्वजनिक जानकारी समीक्षा',
    reviewIntro:
      'नए आधिकारिक परिपत्र या पुराने/विरोधाभासी रिकॉर्ड का प्रस्ताव दर्ज करें। प्रस्ताव स्थानीय रूप से सहेजे जाते हैं और केवल अधिकृत एडमिन ही उनकी समीक्षा कर सकते हैं।',
    statusLabels: {
      verified_current: 'सत्यापित और नवीन (≤30 दिन)',
      aging: 'पुराना हो रहा है — पुनः जाँचें (31–180 दिन)',
      stale: 'पुराना डेटा (>180 दिन)',
      incomplete: 'अधूरा रिकॉर्ड',
      conflicting: 'विरोधाभासी स्रोत',
      unavailable: 'अनुपलब्ध — प्रकाशित नहीं',
      superseded: 'निरस्त / बदला गया परिपत्र',
      withdrawn: 'वापस ली गई सूचना',
    },
    actionStageLabels: {
      open: 'खुला (सूचना के अनुसार)',
      in_progress: 'प्रगति पर (सूचना के अनुसार)',
      verification_pending: 'सत्यापन लंबित',
      closed_per_notice: 'बंद (सूचना के अनुसार)',
      unavailable: 'अनुपलब्ध',
    },
    originLabels: {
      official_reference: 'आधिकारिक सार्वजनिक संदर्भ',
      illustrative_sample: 'उदाहरण नमूना (लाइव नहीं)',
      guidance_awaiting_verification: 'सत्यापन हेतु प्रतीक्षित मार्गदर्शन',
    },
    footerOwnership:
      'डेटा स्वामित्व और अद्यतन चक्र: Civic Help Setu छात्रावास सुरक्षा रखरखाव दल। केंद्रीय कानूनों की समीक्षा तिमाही; राज्य पोर्टलों की जाँच हर 30 दिन में की जाती है।',
  },
});

export function formatHostelCategoryLabel(category, lang = 'en') {
  const map = {
    en: {
      sc_st_welfare_hostel: 'SC / ST Welfare Hostel',
      bc_obc_minority_hostel: 'BC / OBC / Minority Welfare Hostel',
      residential_school_emrs: 'Residential School / EMRS (Minors)',
      womens_working_hostel: 'Working Women / Sakhi Niwas Hostel',
      university_public_hostel: 'Public University / College Hostel',
    },
    hi: {
      sc_st_welfare_hostel: 'अनुसूचित जाति / जनजाति कल्याण छात्रावास',
      bc_obc_minority_hostel: 'पिछड़ा / अल्पसंख्यक कल्याण छात्रावास',
      residential_school_emrs: 'आवासीय विद्यालय / EMRS (नाबालिग)',
      womens_working_hostel: 'कामकाजी महिला / सखी निवास छात्रावास',
      university_public_hostel: 'सार्वजनिक विश्वविद्यालय / कॉलेज छात्रावास',
    },
  };
  return (map[lang] || map.en)[category] || category;
}

export function formatFindingCategoryLabel(category, lang = 'en') {
  const map = {
    en: {
      safeguarding_supervision: 'Safeguarding & Supervision',
      fire_electrical_safety: 'Fire & Electrical Safety',
      water_sanitation_hygiene: 'Water, Sanitation & Hygiene',
      mess_food_safety: 'Mess & Food Safety',
      structural_accessibility: 'Structural & Accessibility',
      grievance_redressal_desk: 'Grievance Desk & Notices',
      cctv_entry_security: 'Entry Security & CCTV Norms',
    },
    hi: {
      safeguarding_supervision: 'सुरक्षा एवं निगरानी',
      fire_electrical_safety: 'अग्नि एवं विद्युत सुरक्षा',
      water_sanitation_hygiene: 'पेयजल एवं स्वच्छता',
      mess_food_safety: 'मेस एवं खाद्य सुरक्षा',
      structural_accessibility: 'भवन एवं सुगम्यता',
      grievance_redressal_desk: 'शिकायत पटल एवं सूचना पट्ट',
      cctv_entry_security: 'प्रवेश सुरक्षा एवं सीसीटीवी मानक',
    },
  };
  return (map[lang] || map.en)[category] || category;
}
