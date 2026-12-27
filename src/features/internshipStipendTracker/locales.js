/**
 * Multilingual-ready UI strings and plain-language glossary for the
 * Student Internship Stipend Delay and Employer Grievance Evidence Tracker (#6095).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
]);

export const GLOSSARY = Object.freeze({
  en: [
    {
      term: 'Stipend',
      explanation:
        'An agreed allowance paid during an internship or apprenticeship. It is separate from a regular employee salary unless written terms or applicable law say otherwise.',
    },
    {
      term: 'Jurisdiction',
      explanation:
        'The national, state, institutional, or statutory authority boundary whose published rules apply to your placement. Rules from two different authorities should never be mixed together.',
    },
    {
      term: 'Acknowledgement',
      explanation:
        'Written proof that your enquiry, timesheet, or grievance was received — such as a dated email reply, portal receipt, or docket reference kept privately.',
    },
    {
      term: 'Verified official record',
      explanation:
        'Information checked directly against a published government, statutory, or university source URL with a recorded check date.',
    },
    {
      term: 'Stale / Superseded record',
      explanation:
        'A source past its review window (stale) or replaced by a newer notice (superseded). Kept visible for history and review instead of silently deleted.',
    },
    {
      term: 'User-entered update',
      explanation:
        'Notes, dates, or payment figures you record in this browser. These are personal preparation notes and are never official case status.',
    },
  ],
  hi: [
    {
      term: 'वजीफा (Stipend)',
      explanation:
        'इंटर्नशिप या अप्रेंटिसशिप के दौरान सहमति से दिया जाने वाला भत्ता। जब तक लिखित शर्तें या लागू कानून कुछ और न कहें, यह नियमित वेतन से अलग होता है।',
    },
    {
      term: 'अधिकार क्षेत्र (Jurisdiction)',
      explanation:
        'वह राष्ट्रीय, राज्य, संस्थान या वैधानिक प्राधिकरण सीमा जिसके प्रकाशित नियम आपके प्लेसमेंट पर लागू होते हैं। अलग-अलग प्राधिकरणों के नियमों को आपस में न मिलाएँ।',
    },
    {
      term: 'पावती (Acknowledgement)',
      explanation:
        'यह लिखित प्रमाण कि आपकी पूछताछ, उपस्थिति विवरण या शिकायत प्राप्त हो गई है — जैसे दिनांकित ईमेल उत्तर या पोर्टल रसीद।',
    },
    {
      term: 'सत्यापित आधिकारिक रिकॉर्ड',
      explanation:
        'ऐसी जानकारी जिसकी सीधे प्रकाशित सरकारी, वैधानिक या विश्वविद्यालय स्रोत URL से जाँच की गई हो और जाँच की तारीख दर्ज हो।',
    },
    {
      term: 'पुराना / प्रतिस्थापित रिकॉर्ड',
      explanation:
        'ऐसा स्रोत जिसकी समीक्षा अवधि बीत चुकी है (पुराना) या जिसे नए नोटिस ने बदल दिया है (प्रतिस्थापित)। इसे चुपचाप हटाने के बजाय इतिहास के लिए दिखाया जाता है।',
    },
    {
      term: 'उपयोगकर्ता द्वारा दर्ज अद्यतन',
      explanation:
        'इस ब्राउज़र में आपके द्वारा दर्ज किए गए नोट्स, तिथियाँ या भुगतान आँकड़े। ये केवल व्यक्तिगत तैयारी नोट्स हैं और आधिकारिक केस स्थिति नहीं हैं।',
    },
  ],
});

const STRINGS = {
  en: {
    eyebrow: 'Student internship support · Issue #6095',
    title: 'Student Internship Stipend Delay & Grievance Evidence Tracker',
    subtitle:
      'Record internship terms, stipend milestones, acknowledgement evidence, and verified grievance routes without sharing sensitive credentials.',
    disclaimerTitle: 'Independent civic-information tool — not a government authority',
    disclaimerBody:
      'This tracker helps students organize published processes and personal evidence. It does not impersonate an authority, file complaints, verify live employer status, make legal or eligibility decisions, or guarantee resolution.',
    privacyReminder:
      'Privacy minimum: never enter passwords, OTPs, full Aadhaar/PAN/identity numbers, bank credentials, full account numbers, IFSC codes, or unnecessary personal documents.',
    languageLabel: 'Language',
    modeLabel: 'Workspace view',
    modeCitizen: 'Student / Citizen',
    modeReviewer: 'Source Reviewer (local demo)',
    modeNotice:
      'Reviewer mode simulates local source verification and audit logging only. Student/Citizen view cannot mark public records as officially verified.',
    progressLabel: 'Guided journey progress',
    printButton: 'Print summary',
    exportTxtButton: 'Download redacted summary (.txt)',
    exportCsvButton: 'Export evidence CSV',
    resetButton: 'Clear local draft',
    offlineBanner:
      'You appear to be offline. Official links may not load, but your local draft stays available in this browser.',
    draftRecoveredBanner: 'Recovered your previously saved local draft from this browser.',
    stepTitles: [
      '1. Scope & Jurisdiction',
      '2. Internship Terms',
      '3. Stipend Milestones',
      '4. Evidence & Chronology',
      '5. Grievance Routes & Summary',
    ],
    officialBadge: 'Official source record',
    userEnteredBadge: 'User-entered note — not official status',
    guidanceLabel: 'General preparation guidance',
    officialInfoLabel: 'Published official information',
    requiredTag: 'Required',
    optionalTag: 'Optional',
    glossaryTitle: 'Plain-language terms',
    relatedToolsText: 'Also see related guides:',
    emptyMilestones: 'No stipend milestones recorded yet. Add each agreed payment period to compare expected and recorded amounts.',
    emptyEvidence: 'No acknowledgement evidence logged yet. Record dates and non-sensitive summaries of messages, receipts, or tickets.',
    emptySources: 'No source records match the current jurisdiction, engagement track, and filter.',
    emptyAudit: 'No review or amendment changes have been recorded in this session yet.',
    staleWarningTitle: 'Review required: source freshness or status flag',
    duplicateWarningTitle: 'Possible duplicate detected',
    retryLabel: 'Retry check',
    loadingLabel: 'Refreshing source verification checks…',
    errorLabel: 'Could not refresh remote checks. Showing bundled source snapshot with original check dates.',
    disclaimerCalc:
      'Calculated strictly from user-entered figures for personal record-keeping. Not an official entitlement calculation or legal determination.',
  },
  hi: {
    eyebrow: 'छात्र इंटर्नशिप सहायता · मुद्दा #6095',
    title: 'छात्र इंटर्नशिप वजीफा विलंब एवं शिकायत साक्ष्य ट्रैकर',
    subtitle:
      'संवेदनशील जानकारी साझा किए बिना इंटर्नशिप शर्तें, वजीफा मील के पत्थर, पावती साक्ष्य और सत्यापित शिकायत मार्ग दर्ज करें।',
    disclaimerTitle: 'स्वतंत्र नागरिक-सूचना उपकरण — सरकारी प्राधिकरण नहीं',
    disclaimerBody:
      'यह ट्रैकर छात्रों को प्रकाशित प्रक्रियाओं और व्यक्तिगत साक्ष्यों को व्यवस्थित करने में मदद करता है। यह किसी प्राधिकरण का प्रतिनिधित्व नहीं करता, शिकायत दर्ज नहीं करता, कानूनी निर्णय नहीं देता और समाधान की गारंटी नहीं देता।',
    privacyReminder:
      'गोपनीयता सुरक्षा: पासवर्ड, OTP, पूरा आधार/पैन/पहचान नंबर, बैंक क्रेडेंशियल, पूरा खाता नंबर, IFSC कोड या अनावश्यक दस्तावेज़ कभी न दर्ज करें।',
    languageLabel: 'भाषा',
    modeLabel: 'कार्यक्षेत्र दृश्य',
    modeCitizen: 'छात्र / नागरिक',
    modeReviewer: 'स्रोत समीक्षक (स्थानीय डेमो)',
    modeNotice:
      'समीक्षक मोड केवल स्थानीय स्रोत सत्यापन और ऑडिट लॉगिंग का अनुकरण करता है। छात्र/नागरिक दृश्य सार्वजनिक रिकॉर्ड को आधिकारिक रूप से सत्यापित नहीं कर सकता।',
    progressLabel: 'मार्गदर्शित चरण प्रगति',
    printButton: 'सारांश प्रिंट करें',
    exportTxtButton: 'गोपनीयता-सुरक्षित सारांश (.txt)',
    exportCsvButton: 'साक्ष्य CSV निर्यात करें',
    resetButton: 'स्थानीय ड्राफ्ट साफ़ करें',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। आधिकारिक लिंक नहीं खुल सकते हैं, लेकिन आपका स्थानीय ड्राफ्ट इस ब्राउज़र में उपलब्ध रहेगा।',
    draftRecoveredBanner: 'इस ब्राउज़र से आपका पिछला सहेजा गया स्थानीय ड्राफ्ट पुनर्स्थापित किया गया है।',
    stepTitles: [
      '1. दायरा एवं अधिकार क्षेत्र',
      '2. इंटर्नशिप शर्तें',
      '3. वजीफा मील के पत्थर',
      '4. साक्ष्य एवं कालक्रम',
      '5. शिकायत मार्ग एवं सारांश',
    ],
    officialBadge: 'आधिकारिक स्रोत रिकॉर्ड',
    userEnteredBadge: 'उपयोगकर्ता प्रविष्टि — आधिकारिक स्थिति नहीं',
    guidanceLabel: 'सामान्य तैयारी मार्गदर्शन',
    officialInfoLabel: 'प्रकाशित आधिकारिक जानकारी',
    requiredTag: 'आवश्यक',
    optionalTag: 'वैकल्पिक',
    glossaryTitle: 'सरल भाषा शब्दावली',
    relatedToolsText: 'संबंधित मार्गदर्शिकाएँ भी देखें:',
    emptyMilestones: 'अभी कोई वजीफा मील का पत्थर दर्ज नहीं है। अपेक्षित और प्राप्त राशि की तुलना करने के लिए प्रत्येक अवधि जोड़ें।',
    emptyEvidence: 'अभी कोई पावती साक्ष्य दर्ज नहीं है। संदेशों, रसीदों या टिकटों की तारीख और गैर-संवेदनशील सारांश दर्ज करें।',
    emptySources: 'चयनित अधिकार क्षेत्र, श्रेणी और फ़िल्टर से कोई स्रोत रिकॉर्ड मेल नहीं खाता।',
    emptyAudit: 'इस सत्र में अभी कोई समीक्षा या संशोधन परिवर्तन दर्ज नहीं किया गया है।',
    staleWarningTitle: 'समीक्षा आवश्यक: स्रोत ताज़गी या स्थिति चेतावनी',
    duplicateWarningTitle: 'संभावित डुप्लिकेट पाया गया',
    retryLabel: 'पुनः प्रयास करें',
    loadingLabel: 'स्रोत सत्यापन जाँच ताज़ा हो रही है…',
    errorLabel: 'दूरस्थ जाँच ताज़ा नहीं हो सकी। मूल जाँच तिथियों के साथ सहेजा गया स्रोत स्नैपशॉट दिखाया जा रहा है।',
    disclaimerCalc:
      'केवल उपयोगकर्ता द्वारा दर्ज आँकड़ों से व्यक्तिगत रिकॉर्ड के लिए गणना की गई। यह आधिकारिक पात्रता या कानूनी निर्णय नहीं है।',
  },
};

export function getCopy(language = 'en') {
  return STRINGS[language] || STRINGS.en;
}

export function getGlossary(language = 'en') {
  return GLOSSARY[language] || GLOSSARY.en;
}
