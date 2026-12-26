/**
 * Accessible UI copy and language metadata for the Religious Endowment Explorer.
 * Includes English, Hindi, Marathi, and Tamil UI strings with explicit review status.
 */

export const EXPLORER_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English', nativeLabel: 'English', uiReviewStatus: 'human_reviewed' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', uiReviewStatus: 'human_reviewed' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', uiReviewStatus: 'machine_draft_pending_review' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', uiReviewStatus: 'machine_draft_pending_review' },
]);

const STRINGS = {
  en: {
    title: 'Religious Endowment Asset Lease Notice & Beneficiary Service Explorer',
    kicker: 'Public Disclosure & Source-Linked Explorer',
    lead: 'Inspect publicly disclosed endowment asset lease notices, rule citations, tender amendments, and separately documented public beneficiary services — without exposing private beneficiary data or sensitive site-security information.',
    backLink: 'Back to Learn Hub',
    tabs: {
      notices: 'Asset Lease Notices',
      services: 'Beneficiary Services',
      compare: 'Compare Versions',
      objections: 'Query & Objection',
      editorial: 'Provenance & Review',
      glossary: 'Plain-Language Glossary',
    },
    separationBannerTitle: 'Strict Separation: Asset Leases vs. Beneficiary Services',
    separationBannerBody:
      'Commercial lease tenders and rent rules are kept strictly separate from charitable public service facilities. Undocumented services are never assumed or invented.',
    lowBandwidthOn: 'Low-Bandwidth Text Mode: On',
    lowBandwidthOff: 'Low-Bandwidth Text Mode',
  },
  hi: {
    title: 'धार्मिक न्यास संपत्ति पट्टा सूचना एवं लाभार्थी सेवा एक्सप्लोरर',
    kicker: 'सार्वजनिक प्रकटीकरण एवं स्रोत-लिंक्ड एक्सप्लोरर',
    lead: 'सार्वजनिक रूप से प्रकट धार्मिक न्यास संपत्ति पट्टा सूचनाओं, नियम संदर्भों, संशोधनों और अलग से प्रलेखित सार्वजनिक लाभार्थी सेवाओं की जाँच करें।',
    backLink: 'लर्न हब पर वापस जाएँ',
    tabs: {
      notices: 'संपत्ति पट्टा सूचनाएँ',
      services: 'लाभार्थी सेवाएँ',
      compare: 'संस्करण तुलना',
      objections: 'प्रश्न एवं आपत्ति',
      editorial: 'स्रोत लॉग एवं समीक्षा',
      glossary: 'सरल शब्दावली',
    },
    separationBannerTitle: 'स्पष्ट पृथक्करण: संपत्ति पट्टा बनाम लाभार्थी सेवाएँ',
    separationBannerBody:
      'व्यावसायिक पट्टा निविदाएँ और किराया नियम सार्वजनिक लाभार्थी सुविधाओं से पूरी तरह अलग रखे गए हैं।',
    lowBandwidthOn: 'लो-बैंडविड्थ टेक्स्ट मोड: चालू',
    lowBandwidthOff: 'लो-बैंडविड्थ टेक्स्ट मोड',
  },
  mr: {
    title: 'धार्मिक न्यास मालमत्ता भाडेपट्टा सूचना व लाभार्थी सेवा एक्सप्लोरर',
    kicker: 'सार्वजनिक प्रकटीकरण आणि स्रोत-जोडलेला एक्सप्लोरर',
    lead: 'सार्वजनिकरित्या जाहीर भाडेपट्टा सूचना, नियम संदर्भ, दुरुस्तीपत्रे आणि स्वतंत्रपणे नोंदवलेल्या सार्वजनिक लाभार्थी सेवा तपासा.',
    backLink: 'लर्न हबकडे परत जा',
    tabs: {
      notices: 'भाडेपट्टा सूचना',
      services: 'लाभार्थी सेवा',
      compare: 'आवृत्ती तुलना',
      objections: 'चौकशी व आक्षेप',
      editorial: 'स्रोत नोंद व समीक्षा',
      glossary: 'सोपी शब्दसूची',
    },
    separationBannerTitle: 'स्वतंत्र विभागणी: भाडेपट्टा विरुद्ध लाभार्थी सेवा',
    separationBannerBody:
      'व्यावसायिक भाडेपट्टा निविदा आणि सार्वजनिक सेवा सुविधा स्पष्टपणे वेगळ्या ठेवल्या आहेत.',
    lowBandwidthOn: 'लो-बँडविड्थ टेक्स्ट मोड: सुरू',
    lowBandwidthOff: 'लो-बँडविड्थ टेक्स्ट मोड',
  },
  ta: {
    title: 'சமய அறக்கட்டளை சொத்து குத்தகை அறிவிப்பு & பயனாளி சேவை உலாவி',
    kicker: 'பொது வெளிப்படுத்தல் & ஆதாரத்துடன் இணைக்கப்பட்ட உலாவி',
    lead: 'பொதுவாக வெளியிடப்பட்ட குத்தகை அறிவிப்புகள், விதிச் சான்றுகள், திருத்தங்கள் மற்றும் தனியாக ஆவணப்படுத்தப்பட்ட பயனாளி சேவைகளைப் பார்க்கவும்.',
    backLink: 'கற்றல் மையத்திற்குத் திரும்பு',
    tabs: {
      notices: 'சொத்து குத்தகை அறிவிப்புகள்',
      services: 'பயனாளி சேவைகள்',
      compare: 'பதிப்பு ஒப்பீடு',
      objections: 'கேள்வி & ஆட்சேபனை',
      editorial: 'ஆதாரப் பதிவு & மதிப்பாய்வு',
      glossary: 'எளிய சொற்களஞ்சியம்',
    },
    separationBannerTitle: 'தனித்தனிப் பிரிவு: சொத்து குத்தகை மற்றும் பயனாளி சேவைகள்',
    separationBannerBody:
      'வணிக குத்தகை விவரங்களும் பொது பயனாளி சேவைகளும் தனித்தனியாகப் பிரித்து வைக்கப்பட்டுள்ளன.',
    lowBandwidthOn: 'குறைந்த அலைவரிசை உரை முறை: இயக்கம்',
    lowBandwidthOff: 'குறைந்த அலைவரிசை உரை முறை',
  },
};

export function getExplorerStrings(lang) {
  return STRINGS[lang] || STRINGS.en;
}
