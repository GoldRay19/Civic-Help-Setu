/**
 * @file translations.js
 * @description Bilingual UI copy (English & Hindi) and plain-language RERA
 * glossary for the Real Estate Project Registration and Quarterly Disclosure
 * Monitor (#7311).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    eyebrow: 'Independent Civic Literacy Guide • Not a Government Portal',
    title: 'Real Estate Project Registration & Quarterly Disclosure Monitor',
    subtitle:
      'State-aware RERA navigator for verifying project registrations, checking quarterly disclosures, distinguishing missing data from legal non-compliance, tracking completion updates, and preparing privacy-safe complaints.',
    disclaimer:
      'Civic Help Setu is an independent informational platform. It has no government affiliation, is NOT connected to any live State RERA registry, never submits complaints, and does not guarantee legal outcomes. Avoid entering PAN, Aadhaar, bank/escrow numbers, exact flat numbers, or personal contact details.',
    tabs: {
      route: '1. Registration & Routing',
      disclosure: '2. Missing vs Non-Compliance',
      checklist: '3. Checklist & Draft',
      followup: '4. Follow-Up Log',
      escalation: '5. Escalation Ladder',
      sources: '6. Official Sources',
      correction: '7. Report Gap',
      glossary: '8. Glossary',
    },
    controls: {
      languageLabel: 'Language',
      refDateLabel: 'Reference date (for freshness check)',
      simulateLoading: 'Preview loading state',
      simulateError: 'Preview error state',
      restoreView: 'Return to guide',
      clearLocalData: 'Clear local saved notes',
      offlineNotice: 'Offline mode detected: saved local notes remain on your device, and official portal links require an internet connection to open.',
    },
    sections: {
      jurisdictionHeading: 'State / UT RERA Registry & Exemption Finder',
      jurisdictionIntro:
        'Select the project state/UT and known project scale to route to the correct official RERA registry and check whether a Section 3(2)(a) registration exemption may apply.',
      disclosureHeading: 'Missing Data vs. Verified Non-Compliance',
      disclosureIntro:
        'Blank fields, slow portals, and grace-window lags are NOT automatically legal violations. Classify what you actually saw before escalating.',
      checklistHeading: 'Evidence Checklist & Privacy-Safe Complaint Prep Draft',
      checklistIntro:
        'Build an offline-only checklist and redacted preparation draft. Sensitive numbers are stripped automatically — nothing is uploaded anywhere.',
      followupHeading: 'Local Follow-Up Log (Device-Only)',
      followupIntro:
        'Track portal checks, dates, and next review reminders locally in your browser without storing personal identifiers or case credentials.',
      escalationHeading: 'Statutory Escalation Ladder (RERA Act, 2016)',
      escalationIntro:
        'Each escalation tier cites its statutory basis under the Real Estate (Regulation and Development) Act, 2016. Always confirm state-specific fees and filing forms on the official portal.',
      sourcesHeading: 'Official Sources & Freshness Audit',
      sourcesIntro:
        'Every rule and authority link shows its jurisdiction, last-verified date, freshness status (>180 days flagged stale), caveats, and fallback channel.',
      correctionHeading: 'Report Missing, Stale, or Conflicting Information',
      correctionIntro:
        'Generate a sanitized correction draft for repository maintainers without including personal data or private dispute documents.',
      glossaryHeading: 'Plain-Language RERA Glossary',
      glossaryIntro: 'Short explanations of common statutory and portal terms used in India’s RERA workflow.',
    },
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक जानकारी मार्गदर्शिका • सरकारी पोर्टल नहीं',
    title: 'रियल एस्टेट परियोजना पंजीकरण एवं तिमाही प्रकटीकरण मॉनिटर',
    subtitle:
      'परियोजना पंजीकरण जांच, तिमाही प्रकटीकरण (QPR), अधूरे डेटा और कानूनी उल्लंघन के बीच अंतर, पूर्णता अपडेट, और गोपनीयता-सुरक्षित शिकायत तैयारी के लिए राज्य-आधारित RERA मार्गदर्शिका।',
    disclaimer:
      'Civic Help Setu एक स्वतंत्र सूचना मंच है। यह किसी भी सरकारी प्राधिकरण से संबद्ध नहीं है, लाइव राज्य RERA पोर्टल से जुड़ा नहीं है, कोई शिकायत जमा नहीं करता, और किसी परिणाम की गारंटी नहीं देता। PAN, आधार, बैंक/एस्क्रो खाता, फ्लैट संख्या या व्यक्तिगत संपर्क जानकारी यहाँ दर्ज न करें।',
    tabs: {
      route: '1. पंजीकरण और मार्ग',
      disclosure: '2. अधूरा डेटा बनाम उल्लंघन',
      checklist: '3. चेकलिस्ट और ड्राफ्ट',
      followup: '4. फॉलो-अप लॉग',
      escalation: '5. अपील और एस्केलेशन',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. कमी की रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      languageLabel: 'भाषा',
      refDateLabel: 'संदर्भ तिथि (ताज़गी जांच हेतु)',
      simulateLoading: 'लोडिंग स्थिति देखें',
      simulateError: 'त्रुटि स्थिति देखें',
      restoreView: 'मार्गदर्शिका पर लौटें',
      clearLocalData: 'सहेजे गए स्थानीय नोट्स मिटाएं',
      offlineNotice: 'ऑफ़लाइन मोड: आपके सहेजे गए नोट्स इस डिवाइस पर उपलब्ध हैं; आधिकारिक पोर्टल खोलने के लिए इंटरनेट आवश्यक है।',
    },
    sections: {
      jurisdictionHeading: 'राज्य / केंद्र शासित प्रदेश RERA रजिस्ट्री खोजें',
      jurisdictionIntro:
        'सही आधिकारिक RERA पोर्टल खोजने और धारा 3(2)(a) की छूट सीमा जांचने के लिए राज्य/केंद्र शासित प्रदेश चुनें।',
      disclosureHeading: 'अधूरा डेटा बनाम सत्यापित गैर-अनुपालन',
      disclosureIntro:
        'खाली फ़ील्ड, बंद पोर्टल, या तिमाही अवधि के तुरंत बाद अपडेट न दिखना अपने आप कानूनी उल्लंघन नहीं होता। पहले स्पष्ट रूप से वर्गीकरण करें।',
      checklistHeading: 'साक्ष्य चेकलिस्ट और गोपनीयता-सुरक्षित शिकायत ड्राफ्ट',
      checklistIntro:
        'ऑफ़लाइन तैयारी ड्राफ्ट बनाएं। संवेदनशील जानकारी स्वचालित रूप से हटा दी जाती है और कुछ भी कहीं भेजा नहीं जाता।',
      followupHeading: 'स्थानीय फॉलो-अप लॉग (केवल आपके डिवाइस पर)',
      followupIntro:
        'बिना व्यक्तिगत पहचान या केस पासवर्ड दर्ज किए, अपने पोर्टल जांच और अगली समीक्षा तिथि का रिकॉर्ड रखें।',
      escalationHeading: 'कानूनी एस्केलेशन सीढ़ी (RERA अधिनियम, 2016)',
      escalationIntro:
        'प्रत्येक चरण का कानूनी आधार दिया गया है। शुल्क और फॉर्म की पुष्टि हमेशा आधिकारिक राज्य पोर्टल पर करें।',
      sourcesHeading: 'आधिकारिक स्रोत एवं ताज़गी ऑडिट',
      sourcesIntro:
        'हर नियम और लिंक के साथ अधिकार क्षेत्र, अंतिम सत्यापन तिथि, और 180 दिन से अधिक पुराना होने पर चेतावनी दिखाई जाती है।',
      correctionHeading: 'गलत या पुरानी जानकारी की सूचना दें',
      correctionIntro:
        'बिना किसी व्यक्तिगत डेटा के सुधार ड्राफ्ट तैयार करें।',
      glossaryHeading: 'सरल भाषा RERA शब्दावली',
      glossaryIntro: 'RERA पोर्टल और कानून में उपयोग होने वाले प्रमुख शब्दों का सरल अर्थ।',
    },
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}

export const RERA_GLOSSARY = Object.freeze([
  {
    term: 'RERA (Real Estate Regulation and Development Act, 2016)',
    plain: 'Central law protecting homebuyers and regulating real estate projects and agents through State/UT Authorities.',
  },
  {
    term: 'QPR (Quarterly Progress Report)',
    plain: 'Periodic project update under Section 11(1) covering units booked, approvals, physical construction progress, and milestones.',
  },
  {
    term: 'Missing Data vs. Non-Compliance',
    plain: 'Missing or blank portal data can be caused by website outages, pending filing windows, or exemptions. Only an official order or verified violation after checking rules confirms legal non-compliance.',
  },
  {
    term: 'Section 3(2)(a) Exemption',
    plain: 'Central baseline exempting projects where land area does not exceed 500 sq. metres OR apartments do not exceed 8 (inclusive of all phases), unless lowered by the State Government.',
  },
  {
    term: '70% Separate (Escrow) Account',
    plain: 'Under Section 4(2)(l)(D), promoters must deposit 70% of amounts realized from allottees into a separate bank account for land and construction costs, withdrawn with professional certifications.',
  },
  {
    term: 'Form 1 / 2 / 3 Certificates (or State Equivalents)',
    plain: 'Architect (percentage of work), Engineer (cost incurred), and Chartered Accountant (withdrawal ratio) certificates used to substantiate quarterly updates and withdrawals.',
  },
  {
    term: 'CC / OC (Completion & Occupancy Certificate)',
    plain: 'Certificates issued by the local municipal/planning authority — not RERA — confirming completion against sanctioned plans and fitness for occupation.',
  },
  {
    term: 'Adjudicating Officer (Sec. 71)',
    plain: 'Officer appointed to adjudge compensation claims under Sections 12, 14, 18, and 19, distinct from the regulatory Authority’s directions.',
  },
  {
    term: 'REAT (Real Estate Appellate Tribunal)',
    plain: 'First appellate body under Sections 43–44 for challenging RERA Authority or Adjudicating Officer orders, generally within 60 days.',
  },
  {
    term: 'Pre-Deposit (Sec. 43(5))',
    plain: 'Requirement that a promoter appealing a monetary order before REAT must deposit at least 30% of penalty (or the full/specified amount ordered to be paid to the allottee).',
  },
  {
    term: 'Project Extension (Sec. 6)',
    plain: 'Formal extension granted by the RERA Authority on application (typically force majeure or other valid grounds). Verify published extension orders rather than relying on verbal promises.',
  },
  {
    term: 'Substantial Question of Law (Sec. 58)',
    plain: 'The strict legal threshold required to appeal a REAT order to the High Court within 60 days; routine factual disagreements are not sufficient.',
  },
]);
