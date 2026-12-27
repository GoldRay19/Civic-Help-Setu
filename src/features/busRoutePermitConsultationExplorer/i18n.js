export const SUPPORTED_LOCALES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const COPY = Object.freeze({
  en: Object.freeze({
    eyebrow: 'Public Transport · Route Permit Notices & Consultations',
    title: 'Public Bus Route Permit Change & Passenger Consultation Notice Explorer',
    subtitle:
      'Compare published route permit proposals, consultation windows, amendments, and authority responses across national, state, district, municipal, and agency levels. Civic Help Setu is an independent civic-information platform.',
    disclaimerTitle: 'Independent Platform — Not a Government Authority',
    disclaimerBody:
      'This tool does not issue permits, accept official objections, determine eligibility, guarantee outcomes, or display live bus status. Always confirm active deadlines and instructions on the issuing authority portal.',
    privacyTitle: 'Minimal Personal Data & Redaction Notice',
    privacyBody:
      'Never enter passwords, OTPs, full Aadhaar/PAN/passport numbers, bank credentials, mobile numbers, or unnecessary documents. Detected sensitive values are automatically redacted before saving locally or exporting.',
    offlineBanner:
      'Offline mode detected. Saved records and your local draft remain available in this browser, but external official links cannot be fetched until you reconnect.',
    tabs: Object.freeze({
      explorer: 'Notice Explorer',
      journey: 'Guided Journey & Evidence',
      rules: 'Jurisdiction Rules & Glossary',
      review: 'Submit / Review & Audit',
    }),
    states: Object.freeze({
      loading: 'Loading published route permit notices…',
      empty: 'No route permit notices match the selected filters.',
      error: 'Unable to load notice records. Retry to restore the validated local catalog.',
      retry: 'Retry Loading',
    }),
    labels: Object.freeze({
      language: 'Language',
      plainLanguage: 'Plain-language notes',
      officialSection: 'Verified Official Source Metadata',
      guidanceSection: 'General Civic Guidance (Not Authority-Issued)',
      userNotesSection: 'User-Entered Notes (Not Official Case Status)',
      authorityResponse: 'Authority Response',
      amendmentHistory: 'Version & Amendment History',
      printSummary: 'Print Preparation Summary',
      downloadSummary: 'Download Redacted Summary (.txt)',
      draftRecovered: 'A previously saved local draft was recovered in this browser.',
      restoreDraft: 'Keep Draft',
      discardDraft: 'Discard Draft',
      resetFilters: 'Reset Filters',
      clearAllData: 'Reset Local Workspace',
      noLiveStatus: 'No live status or fee is fabricated here. Blank dates mean not published.',
    }),
  }),
  hi: Object.freeze({
    eyebrow: 'सार्वजनिक परिवहन · बस रूट परमिट सूचनाएं एवं परामर्श',
    title: 'सार्वजनिक बस रूट परमिट परिवर्तन एवं यात्री परामर्श सूचना एक्सप्लोरर',
    subtitle:
      'राष्ट्रीय, राज्य, जिला, नगर निगम और एजेंसी स्तर पर प्रकाशित रूट परमिट प्रस्ताव, परामर्श अवधि, संशोधन और प्राधिकरण उत्तर देखें। सिविक हेल्प सेतु एक स्वतंत्र नागरिक-सूचना मंच है।',
    disclaimerTitle: 'स्वतंत्र मंच — कोई सरकारी प्राधिकरण नहीं',
    disclaimerBody:
      'यह टूल परमिट जारी नहीं करता, आधिकारिक आपत्तियाँ जमा नहीं करता, पात्रता तय नहीं करता, परिणाम की गारंटी नहीं देता और लाइव बस स्थिति नहीं दिखाता। नवीनतम अंतिम तिथि की पुष्टि संबंधित आधिकारिक पोर्टल पर करें।',
    privacyTitle: 'न्यूनतम व्यक्तिगत डेटा एवं गोपनीयता सूचना',
    privacyBody:
      'पासवर्ड, OTP, पूर्ण आधार/पैन/पासपोर्ट नंबर, बैंक विवरण, मोबाइल नंबर या अनावश्यक दस्तावेज़ कभी दर्ज न करें। पहचाना गया संवेदनशील डेटा स्थानीय रूप से सहेजने या एक्सपोर्ट से पहले अपने आप छिपाया जाता है।',
    offlineBanner:
      'ऑफ़लाइन मोड। सहेजे गए रिकॉर्ड और आपका ड्राफ्ट इस ब्राउज़र में उपलब्ध हैं, लेकिन बाहरी आधिकारिक लिंक इंटरनेट कनेक्शन के बिना नहीं खुलेंगे।',
    tabs: Object.freeze({
      explorer: 'सूचना एक्सप्लोरर',
      journey: 'मार्गदर्शित यात्रा एवं साक्ष्य',
      rules: 'अधिकार-क्षेत्र नियम एवं शब्दावली',
      review: 'प्रविष्टि / समीक्षा एवं ऑडिट',
    }),
    states: Object.freeze({
      loading: 'रूट परमिट सूचनाएं लोड हो रही हैं…',
      empty: 'चुने गए फ़िल्टर से कोई रूट परमिट सूचना मेल नहीं खाती।',
      error: 'सूचना रिकॉर्ड लोड नहीं हो सके। पुनः प्रयास करें।',
      retry: 'पुनः लोड करें',
    }),
    labels: Object.freeze({
      language: 'भाषा',
      plainLanguage: 'सरल भाषा व्याख्या',
      officialSection: 'सत्यापित आधिकारिक स्रोत विवरण',
      guidanceSection: 'सामान्य नागरिक मार्गदर्शन (प्राधिकरण द्वारा जारी नहीं)',
      userNotesSection: 'उपयोगकर्ता टिप्पणियाँ (आधिकारिक केस स्थिति नहीं)',
      authorityResponse: 'प्राधिकरण का उत्तर',
      amendmentHistory: 'संस्करण एवं संशोधन इतिहास',
      printSummary: 'तैयारी सारांश प्रिंट करें',
      downloadSummary: 'गोपनीयता-सुरक्षित सारांश डाउनलोड (.txt)',
      draftRecovered: 'इस ब्राउज़र में पहले से सहेजा गया ड्राफ्ट मिला है।',
      restoreDraft: 'ड्राफ्ट रखें',
      discardDraft: 'ड्राफ्ट हटाएँ',
      resetFilters: 'फ़िल्टर साफ करें',
      clearAllData: 'स्थानीय कार्यक्षेत्र रीसेट करें',
      noLiveStatus: 'यहाँ कोई लाइव स्थिति या शुल्क अनुमानित नहीं किया गया है। खाली तिथि का अर्थ अप्रकाशित है।',
    }),
  }),
});

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  Object.freeze({
    term: 'Stage Carriage Permit',
    plain:
      'A permit allowing a bus to carry passengers who pay separate fares for boarding and alighting at stops along an approved route (Motor Vehicles Act, 1988, Sec. 70–72).',
    hiPlain: 'वह परमिट जिससे बस निर्धारित मार्ग के विभिन्न स्टॉप से अलग-अलग किराये पर यात्री ले सकती है।',
  }),
  Object.freeze({
    term: 'Contract Carriage Permit',
    plain:
      'A permit for hiring the whole bus under a single contract from one point to another without picking up separate fare-paying passengers en route.',
    hiPlain: 'एक ही अनुबंध के तहत पूरी बस किराये पर लेने का परमिट; रास्ते से अलग यात्री बैठाने की अनुमति नहीं होती।',
  }),
  Object.freeze({
    term: 'Reciprocal Inter-State Agreement',
    plain:
      'A formal agreement between two or more states defining approved bus corridors, trip quotas, and counter-signature requirements across state borders.',
    hiPlain: 'दो या अधिक राज्यों के बीच अंतर-राज्य बस मार्गों और फेरों की संख्या तय करने वाला औपचारिक समझौता।',
  }),
  Object.freeze({
    term: 'RTA / STA',
    plain:
      'Regional Transport Authority (RTA) handles district/regional route permits. State Transport Authority (STA) oversees state-wide and inter-state permits.',
    hiPlain: 'RTA जिला/क्षेत्रीय रूट परमिट देखता है और STA राज्य-स्तरीय व अंतर-राज्य परमिट की निगरानी करता है।',
  }),
  Object.freeze({
    term: 'Passenger Consultation Window',
    plain:
      'The published period during which residents may submit written objections or suggestions before a route permit change is finalized.',
    hiPlain: 'वह प्रकाशित अवधि जिसके दौरान नागरिक प्रस्तावित मार्ग परिवर्तन पर लिखित सुझाव या आपत्ति दे सकते हैं।',
  }),
  Object.freeze({
    term: 'Corrigendum',
    plain:
      'An official correction notice modifying an earlier published notice (for example, changing a date, stop list, or hearing venue). Always read alongside the original notice.',
    hiPlain: 'पहले प्रकाशित सूचना में तिथि, स्टॉप या विवरण सुधारने वाला आधिकारिक संशोधन पत्र।',
  }),
  Object.freeze({
    term: 'Superseded Notice',
    plain:
      'An older version that has been replaced by a newer notice or corrigendum. Kept in history for transparency, but no longer the active reference.',
    hiPlain: 'पुराना संस्करण जिसे नई सूचना या शुद्धिपत्रक द्वारा बदल दिया गया है।',
  }),
  Object.freeze({
    term: 'Authority Response',
    plain:
      'A published reply or summary from the transport authority or operator explaining how consultation feedback was reviewed (accepted, modified, or deferred).',
    hiPlain: 'प्राधिकरण या ऑपरेटर द्वारा प्रकाशित उत्तर कि नागरिकों के सुझावों पर क्या कार्रवाई हुई।',
  }),
  Object.freeze({
    term: 'Gazette / Public Notification',
    plain:
      'Formal publication in the official government gazette or portal making a rule or route scheme publicly verifiable.',
    hiPlain: 'सरकारी राजपत्र या आधिकारिक पोर्टल पर औपचारिक प्रकाशन जिससे नियम या मार्ग योजना सार्वजनिक रूप से सत्यापित होती है।',
  }),
]);

export const CITIZEN_JOURNEY_STEPS = Object.freeze([
  Object.freeze({
    id: 'identify_tier',
    title: 'Identify the responsible authority & level',
    plainDetail:
      'Check whether the notice is national, state, district (RTA), municipal, or agency-specific (SRTU/city bus). Do not send a city-bus route objection to a national portal by mistake.',
    hiTitle: 'सही प्राधिकरण और स्तर पहचानें',
    hiDetail:
      'जांचें कि सूचना राष्ट्रीय, राज्य, जिला (RTA), नगर निगम या एजेंसी स्तर की है ताकि सही कार्यालय में प्रतिक्रिया भेजी जा सके।',
  }),
  Object.freeze({
    id: 'verify_version',
    title: 'Check the latest version & corrigenda',
    plainDetail:
      'Open the official source link and confirm no newer corrigendum, extension, or withdrawal superseded the notice you are reading.',
    hiTitle: 'नवीनतम संस्करण और शुद्धिपत्रक जांचें',
    hiDetail:
      'आधिकारिक लिंक खोलकर देखें कि इस सूचना को किसी नए शुद्धिपत्रक या विस्तार आदेश ने बदल तो नहीं दिया है।',
  }),
  Object.freeze({
    id: 'check_window',
    title: 'Confirm consultation window & submission channel',
    plainDetail:
      'Verify open/close dates directly on the official notice. Blank or expired dates mean you must confirm directly with the office — never assume an extension.',
    hiTitle: 'परामर्श अवधि और जमा करने का माध्यम पुष्टि करें',
    hiDetail:
      'प्रारंभ और अंतिम तिथि सीधे आधिकारिक सूचना से जांचें। खाली या समाप्त तिथि होने पर कार्यालय से पुष्टि करें।',
  }),
  Object.freeze({
    id: 'collect_evidence',
    title: 'Prepare concise, factual route evidence',
    plainDetail:
      'Gather required details (route number, affected stop names, notice reference) and optional impact notes (school/hospital access, step-free boarding needs) without personal IDs.',
    hiTitle: 'तथ्यात्मक मार्ग साक्ष्य तैयार करें',
    hiDetail:
      'रूट नंबर, प्रभावित स्टॉप और सूचना संदर्भ जैसी आवश्यक जानकारी एकत्र करें। आधार या मोबाइल नंबर जैसे निजी डेटा से बचें।',
  }),
  Object.freeze({
    id: 'submit_official',
    title: 'Submit via the authority’s official channel & keep receipt',
    plainDetail:
      'Civic Help Setu does not submit objections. Send your comment only through the official portal/office published in the notice and record the acknowledgement reference.',
    hiTitle: 'आधिकारिक माध्यम से जमा करें और पावती संभालकर रखें',
    hiDetail:
      'सिविक हेल्प सेतु आपत्ति जमा नहीं करता। केवल सूचना में दिए गए आधिकारिक माध्यम से प्रतिक्रिया दें और पावती संख्या सहेजें।',
  }),
  Object.freeze({
    id: 'track_response',
    title: 'Watch for the authority response & final permit order',
    plainDetail:
      'Check the same official source after the consultation closes for a hearing summary, revised route order, or final notification date.',
    hiTitle: 'प्राधिकरण के उत्तर और अंतिम आदेश पर नज़र रखें',
    hiDetail:
      'परामर्श बंद होने के बाद सुनवाई सारांश, संशोधित मार्ग आदेश या अंतिम अधिसूचना के लिए वही आधिकारिक पोर्टल पुनः देखें।',
  }),
]);

export const EVIDENCE_CHECKLIST_ITEMS = Object.freeze([
  Object.freeze({
    id: 'ev_route_code',
    label: 'Exact route number, direction, and corridor name',
    required: true,
    note: 'Matches the published permit notice rather than informal local nicknames.',
  }),
  Object.freeze({
    id: 'ev_notice_ref',
    label: 'Official notice reference code & publication date',
    required: true,
    note: 'Needed so the RTA/agency links your comment to the correct version.',
  }),
  Object.freeze({
    id: 'ev_affected_stops',
    label: 'Names of affected bus stops or transfer junctions',
    required: true,
    note: 'List both boarding and alighting stops impacted by curtailment or extension.',
  }),
  Object.freeze({
    id: 'ev_official_url',
    label: 'Saved official source URL or printed notice copy date',
    required: true,
    note: 'Helps prove which version you reviewed if a corrigendum appears later.',
  }),
  Object.freeze({
    id: 'ev_accessibility',
    label: 'Step-free / low-floor access or pedestrian crossing impact note',
    required: false,
    note: 'Optional factual observation for seniors, students, or commuters with disabilities.',
  }),
  Object.freeze({
    id: 'ev_essential_hubs',
    label: 'Loss or gain of direct access to hospitals, schools, or stations',
    required: false,
    note: 'Optional commuter-impact evidence (do not include personal medical records).',
  }),
  Object.freeze({
    id: 'ev_ack_ref',
    label: 'Official submission acknowledgement number & date',
    required: false,
    note: 'Record only the reference label after filing through the authority channel.',
  }),
]);

export function getLocaleCopy(locale) {
  return COPY[locale] || COPY.en;
}
