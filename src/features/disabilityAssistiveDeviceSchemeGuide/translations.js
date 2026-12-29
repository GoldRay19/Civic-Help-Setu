/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy and glossary
 * for the Disability Assistive Device Scheme Assessment and Distribution Guide (#7294).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];

export const UI_COPY = {
  en: {
    eyebrow: 'DISABILITY ACCESS • ASSISTIVE DEVICES',
    title: 'Disability Assistive Device Scheme Assessment and Distribution Guide',
    subtitle:
      'Discover central and state assistive-device schemes, separate administrative eligibility from clinical assessment, find authorised distribution and repair channels, verify official sources, and maintain data freshness transparently.',
    independentBannerTitle: 'Independent Informational Platform — Not a Government Service',
    independentBannerBody:
      'Civic Help Setu is not affiliated with DEPwD, ALIMCO, MoSJE, or any state government. Nothing entered here is submitted online, and no outcome, subsidy, or live camp status is guaranteed.',
    nonMedicalBannerTitle: 'Non-Medical Guidance Only',
    nonMedicalBannerBody:
      'This tool explains administrative scheme rules and official processes only. It does not diagnose, prescribe, or recommend specific medical devices. Clinical and functional assessment must happen in person at an authorised centre.',
    offlineNotice:
      'You appear to be offline. Official portals cannot be opened right now, but your local checklist, pre-check, and follow-up tracker continue working offline.',
    liveStatusNotice:
      'Live camp calendars, device stock, and application status are NOT connected. Always confirm directly on official portals.',
    tabs: {
      discover: '1. Discover & Route',
      assessment: '2. Scheme vs Clinical Check',
      channels: '3. Channels & Checklist',
      repair: '4. Repair & Follow-Up',
      sources: '5. Official Sources',
      maintenance: '6. Admin / Maintenance',
    },
    privacyWarning:
      'Never enter Aadhaar, UDID numbers, phone numbers, home addresses, bank details, or medical diagnoses. Detected identifiers are automatically redacted locally.',
    languageLabel: 'Language',
    resetLocalBtn: 'Reset Local Data',
    retryLabel: 'Retry Loading',
  },
  hi: {
    eyebrow: 'दिव्यांगजन सहायता • सहायक उपकरण',
    title: 'दिव्यांगजन सहायक उपकरण योजना मूल्यांकन एवं वितरण मार्गदर्शिका',
    subtitle:
      'केंद्र व राज्य सहायक उपकरण योजनाओं को खोजें, प्रशासनिक पात्रता को चिकित्सकीय मूल्यांकन से अलग समझें, अधिकृत वितरण व मरम्मत चैनल देखें और आधिकारिक स्रोतों की ताज़गी जाँचें।',
    independentBannerTitle: 'स्वतंत्र जानकारी मंच — सरकारी सेवा नहीं',
    independentBannerBody:
      'Civic Help Setu, DEPwD, ALIMCO या किसी राज्य सरकार से संबद्ध नहीं है। यहाँ दर्ज जानकारी कहीं भेजी नहीं जाती और किसी लाभ या लाइव कैंप स्थिति की गारंटी नहीं है।',
    nonMedicalBannerTitle: 'केवल गैर-चिकित्सकीय जानकारी',
    nonMedicalBannerBody:
      'यह टूल केवल प्रशासनिक योजना नियमों को समझाता है। यह किसी विशिष्ट चिकित्सकीय उपकरण की सिफारिश या निदान नहीं करता। वास्तविक मूल्यांकन अधिकृत केंद्र पर विशेषज्ञ द्वारा किया जाता है।',
    offlineNotice:
      'आप ऑफ़लाइन दिखाई दे रहे हैं। आधिकारिक पोर्टल अभी नहीं खुलेंगे, लेकिन आपकी लोकल चेकलिस्ट और फॉलो-अप लॉग काम करते रहेंगे।',
    liveStatusNotice:
      'लाइव कैंप कैलेंडर, स्टॉक या आवेदन स्थिति जुड़ी नहीं है। कृपया हमेशा आधिकारिक पोर्टल पर पुष्टि करें।',
    tabs: {
      discover: '1. खोज और रूटिंग',
      assessment: '2. योजना बनाम मूल्यांकन जाँच',
      channels: '3. अधिकृत चैनल व चेकलिस्ट',
      repair: '4. मरम्मत व फॉलो-अप',
      sources: '5. आधिकारिक स्रोत',
      maintenance: '6. व्यवस्थापक / रखरखाव',
    },
    privacyWarning:
      'यहाँ आधार, UDID नंबर, फ़ोन नंबर, घर का पता, बैंक विवरण या चिकित्सा निदान कभी दर्ज न करें। पहचानी गई निजी जानकारी लोकल स्तर पर अपने आप छिपा दी जाती है।',
    languageLabel: 'भाषा',
    resetLocalBtn: 'लोकल डेटा साफ़ करें',
    retryLabel: 'पुनः प्रयास करें',
  },
};

export const GLOSSARY_ITEMS = [
  {
    term: 'ADIP Scheme',
    plain:
      'Assistance to Disabled Persons for Purchase/Fitting of Aids/Appliances — DEPwD’s central scheme supporting standard assistive aids via authorised agencies (not private retail reimbursements).',
  },
  {
    term: 'ARJUN Portal',
    plain:
      'Official joint digital portal (adip.depwd.gov.in) for ADIP and Rashtriya Vayoshri Yojana (RVY) nominations and scheme guidelines.',
  },
  {
    term: 'Benchmark Disability (≥40%)',
    plain:
      'Certified disability percentage recorded under the RPwD Act, 2016 and linked to a Disability Certificate / UDID. Required for standard ADIP eligibility.',
  },
  {
    term: 'UDID / Swavlamban Card',
    plain:
      'Unique Disability ID issued through swavlambancard.gov.in. ADIP applications generally accept either the UDID card or enrolment number.',
  },
  {
    term: 'Administrative Rule vs Clinical Assessment',
    plain:
      'Administrative rules cover documents, income slabs, age, and repeat intervals. Clinical assessment is an in-person evaluation by a qualified specialist to determine safe functional fit.',
  },
  {
    term: 'ALIMCO / PMD-VK',
    plain:
      'Artificial Limbs Manufacturing Corporation of India and Pradhan Mantri Divyasha-Vayoshri Kendras — public-sector hubs for camps, distribution, and repairs.',
  },
  {
    term: 'DDRC / CRC / National Institute',
    plain:
      'District Disability Rehabilitation Centres (DDRCs), Composite Regional Centres (CRCs), and DEPwD National Institutes providing assessment, referrals, and rehabilitation services.',
  },
  {
    term: 'RVY (Rashtriya Vayoshri Yojana)',
    plain:
      'Central programme for senior citizens (60+) with age-related functional needs; separate from benchmark-disability ADIP rules.',
  },
];

export function getCopy(lang) {
  return UI_COPY[lang] || UI_COPY.en;
}
