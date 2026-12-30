/**
 * @file translations.js
 * @description Bilingual UI copy (English and Hindi) and plain-language PDS
 * glossary for the Public Distribution System Portability and Ration
 * Entitlement Dispute Assistant (#6894). Official source wording remains in
 * English so procedural/statutory meaning is not altered by unreviewed
 * translation.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow content',
    eyebrow: 'Independent Civic Information Aid · NFSA & ONORC',
    title: 'PDS Portability & Ration Entitlement Dispute Assistant',
    plainTitle: 'Find the right ration office and next step when portability or quota fails',
    subtitle:
      'Step-by-step jurisdiction guide covering central, state, district, and local-body roles, document preparation, process stages, source freshness, and safe escalation — without collecting personal IDs or implying government approval.',
    scopeBannerTitle: 'Information and navigation aid only',
    scopeBannerBody:
      'Civic Help Setu is independent and is not a government portal, legal authority, emergency dispatch service, or eligibility checker. It cannot view live ration records, approve portability, submit complaints, or guarantee outcomes.',
    privacyBadge: 'Zero server upload · Sensitive data redacted locally',
    offlineBannerTitle: 'You appear to be offline',
    offlineBannerBody:
      'All decision logic, document checklists, status guides, and bundled official source metadata still work offline. External government links require an internet connection to open.',
    controls: {
      languageLabel: 'Display language',
      plainMode: 'Plain language',
      lowBandwidth: 'Low-bandwidth view',
      consentSave: 'Save draft on this device only (opt-in)',
      clearDeviceData: 'Clear saved data',
      simulateLoading: 'Reload view',
    },
    tabs: {
      route: '1. Jurisdiction & Decision Guide',
      checklist: '2. Document Prep',
      process: '3. Stages & Status Log',
      escalate: '4. Safe Escalation & Draft',
      sources: '5. Official Sources & Freshness',
      correction: '6. Report Gap / Correction',
      glossary: '7. Glossary',
    },
    sourceFallbackNote: '',
  },
  hi: {
    skipLink: 'मुख्य वर्कफ़्लो सामग्री पर जाएं',
    eyebrow: 'स्वतंत्र नागरिक सूचना सहायता · NFSA व ONORC',
    title: 'PDS पोर्टेबिलिटी एवं राशन पात्रता विवाद सहायक',
    plainTitle: 'पोर्टेबिलिटी या राशन कोटा रुकने पर सही कार्यालय और अगला कदम जानें',
    subtitle:
      'केंद्र, राज्य, जिला और स्थानीय निकाय की भूमिकाएं, दस्तावेज़ तैयारी, प्रक्रिया चरण, स्रोत ताज़गी और सुरक्षित शिकायत सीढ़ी — बिना व्यक्तिगत पहचान संख्या मांगे।',
    scopeBannerTitle: 'केवल सूचना और मार्गदर्शन सहायता',
    scopeBannerBody:
      'Civic Help Setu एक स्वतंत्र मंच है। यह सरकारी पोर्टल, कानूनी निर्णय प्राधिकरण, आपातकालीन सेवा या पात्रता गारंटी प्रणाली नहीं है। यह लाइव राशन रिकॉर्ड नहीं देखता और कोई शिकायत स्वयं जमा नहीं करता।',
    privacyBadge: 'सर्वर पर अपलोड नहीं · संवेदनशील डेटा स्थानीय रूप से छुपाया जाता है',
    offlineBannerTitle: 'आप ऑफ़लाइन प्रतीत होते हैं',
    offlineBannerBody:
      'निर्णय गाइड, दस्तावेज़ सूची, स्थिति व्याख्या और सहेजे गए स्रोत विवरण ऑफ़लाइन काम करते रहते हैं। बाहरी सरकारी लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    controls: {
      languageLabel: 'भाषा चुनें',
      plainMode: 'सरल भाषा',
      lowBandwidth: 'कम-डेटा मोड',
      consentSave: 'ड्राफ़्ट केवल इसी डिवाइस पर सहेजें (वैकल्पिक)',
      clearDeviceData: 'सहेजा गया डेटा मिटाएं',
      simulateLoading: 'व्यू रीलोड करें',
    },
    tabs: {
      route: '1. अधिकार-क्षेत्र व निर्णय गाइड',
      checklist: '2. दस्तावेज़ तैयारी',
      process: '3. चरण व स्थिति लॉग',
      escalate: '4. सुरक्षित शिकायत व ड्राफ़्ट',
      sources: '5. आधिकारिक स्रोत व ताज़गी',
      correction: '6. कमी / सुधार रिपोर्ट',
      glossary: '7. शब्दावली',
    },
    sourceFallbackNote:
      'नेविगेशन और मुख्य लेबल हिन्दी में दिखाए गए हैं। आधिकारिक स्रोत विवरण अंग्रेज़ी में रखे गए हैं ताकि सरकारी व वैधानिक शब्दावली बिना समीक्षा के न बदले।',
  },
});

export function getCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}

export const PDS_GLOSSARY = Object.freeze([
  {
    term: 'NFSA (National Food Security Act, 2013)',
    hi: 'राष्ट्रीय खाद्य सुरक्षा अधिनियम, 2013',
    definition:
      'Central framework law that sets broad entitlement principles and requires states to appoint District Grievance Redressal Officers (DGROs) and State Food Commissions (SFSCs).',
  },
  {
    term: 'ONORC (One Nation One Ration Card)',
    hi: 'एक राष्ट्र एक राशन कार्ड',
    definition:
      'Portability arrangement allowing eligible NFSA households to draw entitled foodgrains from participating ePoS-enabled Fair Price Shops within or across states/UTs.',
  },
  {
    term: 'IM-PDS (Integrated Management of PDS)',
    hi: 'पीडीएस का एकीकृत प्रबंधन',
    definition:
      'Central technical platform operated by DFPD/NIC supporting inter-state ration portability coordination across participating states and UTs.',
  },
  {
    term: 'Annavitran',
    hi: 'अन्नवितरण पोर्टल',
    definition:
      'Official portal publishing aggregated intra-state/inter-state PDS distribution information; coverage and update cadence vary by state.',
  },
  {
    term: 'FPS (Fair Price Shop)',
    hi: 'उचित मूल्य दुकान (राशन दुकान)',
    definition:
      'Local licensed outlet delivering subsidised foodgrains to cardholders. Dealers must follow state food-department display, weighing, and receipt rules.',
  },
  {
    term: 'ePoS (Electronic Point of Sale)',
    hi: 'इलेक्ट्रॉनिक पॉइंट ऑफ सेल मशीन',
    definition:
      'Shop-level device used for beneficiary authentication and transaction receipts. Failure of biometric or network authentication must be escalated using official state exception procedures.',
  },
  {
    term: 'AAY / PHH',
    hi: 'अंत्योदय अन्न योजना / प्राथमिकता परिवार',
    definition:
      'Common NFSA ration card categories. Exact monthly grain quantities, additional state schemes, and prices vary by state notification — always verify locally.',
  },
  {
    term: 'DGRO (District Grievance Redressal Officer)',
    hi: 'जिला शिकायत निवारण अधिकारी',
    definition:
      'Statutorily mandated district-level officer under NFSA to handle ration entitlement and distribution grievances. Verify the currently notified officer on your state food portal.',
  },
  {
    term: 'SFSC (State Food Commission)',
    hi: 'राज्य खाद्य आयोग',
    definition:
      'State-level statutory body that monitors NFSA implementation and hears appeals against DGRO orders or unresolved grievances.',
  },
  {
    term: 'e-KYC',
    hi: 'इलेक्ट्रॉनिक ग्राहक पहचान सत्यापन',
    definition:
      'Periodic member-verification process run by state food departments. Rules, deadlines, and exception handling differ across states — never share OTPs with intermediaries.',
  },
  {
    term: 'Gram Panchayat / ULB Role',
    hi: 'ग्राम पंचायत / शहरी स्थानीय निकाय',
    definition:
      'Local bodies often host display notices, beneficiary verification drives, or vigilance committees, while final card issuance and portability controls sit with Food & Civil Supplies authorities.',
  },
  {
    term: 'CPGRAMS',
    hi: 'सीपीजीआरएएमएस शिकायत पोर्टल',
    definition:
      'Centralized Public Grievance Redress and Monitoring System (pgportal.gov.in) useful for policy/portal escalations or tracking grievances forwarded to central/state departments.',
  },
]);
