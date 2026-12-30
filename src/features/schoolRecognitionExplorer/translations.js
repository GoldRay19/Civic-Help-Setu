/**
 * @file translations.js
 * @description English and Hindi plain-language UI copy for the Public Government
 * School Recognition Renewal and Inspection Record Version Explorer (#5620).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main explorer content',
    eyebrow: 'Public Education Record Transparency',
    badge: 'Informational Only — Not a Legal or Certification Authority',
    title: 'Public Government School Recognition Renewal & Inspection Record Version Explorer',
    subtitle:
      'Trace versioned school recognition orders, renewal conditions, inspection summaries, and official status changes across authorities — with explicit dates, source links, stale/conflict alerts, and strict separation of community observations.',
    languageLabel: 'Language',
    plainToggleLabel: 'Plain-language mode',
    detailedToggleLabel: 'Show schema & audit detail',
    sessionOnlyLabel: 'Session-only mode (do not save to browser)',
    printButton: 'Print View',
    exitPrintButton: 'Exit Print View',
    deleteLocalBtn: 'Delete Saved Local Data',
    nonGovTitle: 'Important Scope Boundary — Civic Help Setu Does Not Decide Legal Rights or Certify Compliance',
    nonGovPlain:
      'This explorer links published notices so families and reviewers can see which order is current, older, missing, or conflicting. It does not certify compliance, decide legal rights, or submit renewal applications.',
    nonGovDetailed:
      'Bundled facility records carry dataOrigin="illustrative_sample" with masked facility codes anchored to real Indian public education statutory portals (.gov.in/.nic.in). Zero personal student, parent, or staff records are collected. Local ingestion previews and user observations stay in browser storage and never modify official records.',
    offlineTitle: 'Offline mode detected',
    offlineBody:
      'Bundled reference records and saved local drafts remain viewable. Official .gov.in/.nic.in source links require an active internet connection.',
    tabs: {
      overview: '1. Overview & Boundaries',
      explorer: '2. Timeline & Records',
      compare: '3. Compare Versions & Export',
      ingest: '4. Source Ingestion',
      review: '5. Observations & Editorial Review',
    },
    crossAuthorityWarning:
      'Multiple authorities or jurisdictions are shown together. Compare orders strictly within the same authority and jurisdiction before drawing conclusions.',
    observationsBanner:
      'User-Submitted Observations (Unverified — Kept Strictly Separate from Authority-Published Records)',
    adminRoleNotice:
      'Admin role active: editorial review controls enabled for local session preview. Shared publication requires backend rules and PR review.',
    citizenRoleNotice:
      'Citizen / Guest view: editorial review queue is read-only. You can still submit privacy-safe observations in the separate observation layer.',
  },
  hi: {
    skipLink: 'मुख्य एक्सप्लोरर सामग्री पर जाएं',
    eyebrow: 'सार्वजनिक शिक्षा अभिलेख पारदर्शिता',
    badge: 'केवल सूचना हेतु — कानूनी या प्रमाणन प्राधिकरण नहीं',
    title: 'सरकारी स्कूल मान्यता नवीनीकरण एवं निरीक्षण अभिलेख संस्करण एक्सप्लोरर',
    subtitle:
      'मान्यता आदेशों, नवीनीकरण शर्तों, निरीक्षण सारांशों और आधिकारिक स्थिति परिवर्तनों के संस्करणों को स्पष्ट तिथियों, स्रोत लिंक, पुराने/विरोधाभासी अलर्ट और अलग जन-अवलोकन परत के साथ देखें।',
    languageLabel: 'भाषा',
    plainToggleLabel: 'सरल भाषा मोड',
    detailedToggleLabel: 'स्कीमा एवं ऑडिट विवरण दिखाएं',
    sessionOnlyLabel: 'केवल सत्र मोड (ब्राउज़र में सहेजें नहीं)',
    printButton: 'प्रिंट दृश्य',
    exitPrintButton: 'प्रिंट दृश्य बंद करें',
    deleteLocalBtn: 'सहेजा गया स्थानीय डेटा हटाएं',
    nonGovTitle: 'महत्वपूर्ण सीमा — Civic Help Setu कानूनी अधिकार तय नहीं करता या अनुपालन प्रमाणित नहीं करता',
    nonGovPlain:
      'यह टूल प्रकाशित सूचनाओं को जोड़कर दिखाता है कि कौन-सा आदेश वर्तमान, पुराना, अनुपलब्ध या विरोधाभासी है। यह अनुपालन प्रमाणित नहीं करता और न ही आवेदन जमा करता है।',
    nonGovDetailed:
      'शामिल विद्यालय अभिलेख dataOrigin="illustrative_sample" और मास्क किए गए कोड के साथ हैं, जो वास्तविक भारतीय आधिकारिक शिक्षा पोर्टल (.gov.in/.nic.in) से जुड़े हैं। किसी भी छात्र, अभिभावक या कर्मचारी की व्यक्तिगत जानकारी एकत्र नहीं की जाती।',
    offlineTitle: 'ऑफ़लाइन मोड',
    offlineBody:
      'सहेजे गए स्थानीय ड्राफ़्ट और बंडल संदर्भ अभिलेख देखे जा सकते हैं। आधिकारिक स्रोत लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    tabs: {
      overview: '1. परिचय एवं सीमाएं',
      explorer: '2. समयरेखा एवं अभिलेख',
      compare: '3. संस्करण तुलना एवं निर्यात',
      ingest: '4. स्रोत इनजेशन',
      review: '5. अवलोकन एवं संपादकीय समीक्षा',
    },
    crossAuthorityWarning:
      'यहाँ एक से अधिक प्राधिकरण या क्षेत्राधिकार दिख रहे हैं। निष्कर्ष निकालने से पहले हमेशा समान प्राधिकरण और क्षेत्राधिकार में ही तुलना करें।',
    observationsBanner:
      'उपयोगकर्ता द्वारा प्रस्तुत अवलोकन (असत्यापित — आधिकारिक अभिलेखों से पूर्णतः अलग)',
    adminRoleNotice:
      'एडमिन भूमिका सक्रिय: स्थानीय सत्र पूर्वावलोकन के लिए संपादकीय समीक्षा नियंत्रण सक्षम हैं। साझा प्रकाशन के लिए बैकएंड नियम और PR समीक्षा आवश्यक है।',
    citizenRoleNotice:
      'नागरिक / अतिथि दृश्य: संपादकीय समीक्षा केवल पढ़ने योग्य है। आप अलग अवलोकन परत में गोपनीयता-सुरक्षित अवलोकन जमा कर सकते हैं।',
  },
});
