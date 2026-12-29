/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy and coastal
 * fisheries civic glossary for the Coastal Fisher Registration and Welfare Scheme
 * Navigator (#7321).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to navigator workspace',
    eyebrow: 'Coastal Fisheries Civic Guide',
    badgeText: 'Information & Navigation Aid Only',
    title: 'Coastal Fisher Registration & Welfare Scheme Navigator',
    subtitle:
      'State-aware guide for fisher identity registration, vessel and crew documentation, welfare support schemes, seasonal fishing bans, and official grievance channels. Independent informational tool — no live status integration or government affiliation.',
    offlineNoticeTitle: 'Offline / Cached Guide Mode',
    offlineNoticeBody:
      'You appear to be offline. Cached routing guidance and your local checklist work normally, but verify live fees, deadlines, notices, and circulars on official .gov.in portals once reconnected.',
    tabs: {
      route: '1. Route & Rules',
      documents: '2. Document Checklist',
      welfare: '3. Welfare & Ban Window',
      sources: '4. Sources & Data Status',
      tracker: '5. Private Notes',
      correction: '6. Report Correction',
    },
    controls: {
      stateLabel: 'Coastal State / UT',
      districtLabel: 'District / Landing Centre (optional)',
      districtPlaceholder: 'e.g. Ratnagiri, Ramanathapuram (no exact GPS)',
      trackLabel: 'What do you need help with?',
      vesselLabel: 'Fisher / Vessel Category',
      languageLabel: 'Display language',
    },
    glossaryTitle: 'Plain-Language Fisheries Terms',
    printBtn: 'Copy Printable Summary',
    exportCsvBtn: 'Export Checklist (CSV)',
    copiedMsg: 'Printable redacted summary copied to clipboard.',
    copyFailedMsg: 'Clipboard unavailable. Use the printable preview box below to copy manually.',
    csvReadyMsg: 'Checklist CSV generated with spreadsheet formula neutralization.',
    clearAllBtn: 'Clear All Local Data',
    clearedMsg: 'All locally saved checklist items, notes, and drafts were cleared.',
  },
  hi: {
    skipLink: 'नेविगेटर कार्यक्षेत्र पर जाएँ',
    eyebrow: 'तटीय मत्स्य नागरिक मार्गदर्शिका',
    badgeText: 'केवल सूचना एवं मार्गदर्शन सहायता',
    title: 'तटीय मछुआरा पंजीकरण एवं कल्याण योजना नेविगेटर',
    subtitle:
      'मछुआरा पहचान पंजीकरण, नौका व चालक दल दस्तावेज़, कल्याण सहायता योजनाएँ, मौसमी मछली पकड़ने पर प्रतिबंध और आधिकारिक शिकायत चैनलों की राज्य-वार मार्गदर्शिका। यह स्वतंत्र सूचना माध्यम है — किसी सरकारी पोर्टल से लाइव जुड़ाव या संबद्धता नहीं है।',
    offlineNoticeTitle: 'ऑफ़लाइन / स्थानीय मार्गदर्शिका मोड',
    offlineNoticeBody:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय चेकलिस्ट और रूटिंग मार्गदर्शन उपलब्ध हैं, परंतु नेटवर्क आने पर शुल्क, अंतिम तिथि व परिपत्र आधिकारिक .gov.in पोर्टल पर अवश्य जाँचें।',
    tabs: {
      route: '1. रूटिंग व नियम',
      documents: '2. दस्तावेज़ सूची',
      welfare: '3. कल्याण व प्रतिबंध अवधि',
      sources: '4. स्रोत व डेटा स्थिति',
      tracker: '5. निजी नोट्स',
      correction: '6. सुधार रिपोर्ट',
    },
    controls: {
      stateLabel: 'तटीय राज्य / केंद्र शासित प्रदेश',
      districtLabel: 'जिला / लैंडिंग केंद्र (वैकल्पिक)',
      districtPlaceholder: 'उदा. रत्नागिरी, रामनाथपुरम (सटीक GPS न डालें)',
      trackLabel: 'आपको किस विषय में मार्गदर्शन चाहिए?',
      vesselLabel: 'मछुआरा / नौका श्रेणी',
      languageLabel: 'भाषा चुनें',
    },
    glossaryTitle: 'सरल भाषा शब्दावली',
    printBtn: 'प्रिंट-योग्य सारांश कॉपी करें',
    exportCsvBtn: 'चेकलिस्ट CSV निर्यात करें',
    copiedMsg: 'गोपनीयता-सुरक्षित सारांश क्लिपबोर्ड पर कॉपी हुआ।',
    copyFailedMsg: 'क्लिपबोर्ड उपलब्ध नहीं है। नीचे दिए प्रीव्यू बॉक्स से मैन्युअल रूप से कॉपी करें।',
    csvReadyMsg: 'फ़ॉर्मूला-सुरक्षित चेकलिस्ट CSV तैयार हो गई।',
    clearAllBtn: 'सभी स्थानीय डेटा मिटाएँ',
    clearedMsg: 'सभी स्थानीय चेकलिस्ट, नोट्स और ड्राफ़्ट हटा दिए गए।',
  },
});

export const CIVIC_GLOSSARY = Object.freeze([
  {
    term: 'NFDP',
    meaning:
      'National Fisheries Digital Platform — central digital registration gateway under PM-MKSSY for fishers, fish workers, and fisheries micro-enterprises.',
  },
  {
    term: 'ReALCRaft',
    meaning:
      'Registration and Licensing of Fishing Craft — national portal used by coastal states and UTs for fishing vessel registration and licensing.',
  },
  {
    term: 'PMMSY',
    meaning:
      'Pradhan Mantri Matsya Sampada Yojana — central umbrella scheme supporting fisheries livelihoods, ban-period saving-cum-relief, and group accident insurance.',
  },
  {
    term: 'Uniform Fishing Ban (61 days)',
    meaning:
      'Annual conservation closure in the Indian Exclusive Economic Zone beyond territorial waters: 15 April–14 June on the East Coast and 1 June–31 July on the West Coast. Traditional non-motorized units are exempt from the EEZ ban.',
  },
  {
    term: 'Territorial Waters (12 NM)',
    meaning:
      'Coastal waters up to 12 nautical miles regulated by each coastal State/UT under its Marine Fishing Regulation Act (MFRA); local bans and gear rules may differ slightly from EEZ orders.',
  },
  {
    term: 'CPGRAMS',
    meaning:
      'Centralised Public Grievance Redress and Monitoring System (pgportal.gov.in) — official central portal for lodging and tracking grievances related to central departments and schemes.',
  },
]);
