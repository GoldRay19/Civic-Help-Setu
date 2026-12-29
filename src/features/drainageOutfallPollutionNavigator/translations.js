/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy and glossary for
 * Issue #6446 (Public Drainage Outfall Pollution Complaint and Inter-Agency Escalation Navigator).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main navigator content',
    eyebrow: 'Civic Help Setu · Environment & Sanitation',
    badge: 'Local-Only Guide · Not a Government Portal',
    title: 'Public Drainage Outfall Pollution Complaint & Escalation Navigator',
    subtitle:
      'Document polluted outfalls, blocked discharge points, and recurring contamination safely. Map municipal and pollution-control responsibilities, check escalation dependencies, and verify dated official status links — without sending personal data anywhere.',
    disclaimerHeading: 'Important boundary — what this tool does and does not do',
    disclaimerBody:
      'Civic Help Setu does NOT submit complaints, connect to live government status APIs, test water samples, determine legal violations, or verify eligibility. All notes stay in your browser unless you export them.',
    offlineNotice:
      'You appear to be offline. Official portal links require internet access, but saved local notes, checklists, and escalation steps still work.',
    corruptRecoveryNotice:
      'Previously saved browser data could not be read and was safely reset to an empty state.',
    compactPrintOn: 'Compact print view: On',
    compactPrintOff: 'Compact print view: Off',
    printButton: 'Print checklist',
    tabs: {
      routing: '1. Route & Authorities',
      escalation: '2. Escalation Map',
      evidence: '3. Safe Evidence',
      cases: '4. Case Log & Draft',
      sources: '5. Sources & Status',
    },
    glossaryHeading: 'Plain-language glossary',
  },
  hi: {
    skipLink: 'मुख्य नेविगेटर सामग्री पर जाएं',
    eyebrow: 'सिविक हेल्प सेतु · पर्यावरण एवं स्वच्छता',
    badge: 'केवल स्थानीय मार्गदर्शिका · सरकारी पोर्टल नहीं',
    title: 'सार्वजनिक नाला आउटफॉल प्रदूषण शिकायत एवं एस्केलेशन नेविगेटर',
    subtitle:
      'प्रदूषित आउटफॉल, अवरुद्ध निकासी बिंदुओं और बार-बार होने वाले प्रदूषण को सुरक्षित रूप से दर्ज करें। नगरपालिका व प्रदूषण नियंत्रण बोर्ड की ज़िम्मेदारियाँ, एस्केलेशन क्रम और आधिकारिक स्थिति लिंक (सत्यापन तिथि सहित) जानें — बिना किसी व्यक्तिगत डेटा को कहीं भेजे।',
    disclaimerHeading: 'महत्वपूर्ण सीमा — यह टूल क्या करता है और क्या नहीं',
    disclaimerBody:
      'सिविक हेल्प सेतु कोई शिकायत ऑनलाइन दाखिल नहीं करता, किसी सरकारी लाइव स्टेटस API से जुड़ा नहीं है, जल नमूनों की जांच नहीं करता और न ही किसी कानूनी उल्लंघन की पुष्टि करता है। आपके सभी नोट्स केवल आपके ब्राउज़र में रहते हैं।',
    offlineNotice:
      'आप ऑफ़लाइन प्रतीत होते हैं। आधिकारिक सरकारी लिंक के लिए इंटरनेट आवश्यक है, लेकिन सहेजे गए स्थानीय नोट्स, चेकलिस्ट और एस्केलेशन चरण काम करते रहेंगे।',
    corruptRecoveryNotice:
      'ब्राउज़र में पहले से सहेजा गया डेटा पढ़ा नहीं जा सका और उसे सुरक्षित रूप से रीसेट कर दिया गया है।',
    compactPrintOn: 'सघन प्रिंट दृश्य: चालू',
    compactPrintOff: 'सघन प्रिंट दृश्य: बंद',
    printButton: 'चेकलिस्ट प्रिंट करें',
    tabs: {
      routing: '1. प्राधिकरण मार्ग',
      escalation: '2. एस्केलेशन क्रम',
      evidence: '3. सुरक्षित साक्ष्य',
      cases: '4. केस लॉग व ड्राफ्ट',
      sources: '5. स्रोत व स्थिति',
    },
    glossaryHeading: 'सरल शब्दावली',
  },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Outfall (Discharge Point)',
    en: 'The end point where a stormwater drain, sewer, or treated wastewater channel flows into a river, lake, wetland, canal, or coast.',
    hi: 'वह अंतिम स्थान जहाँ वर्षा-जल नाला, सीवर या उपचारित अपशिष्ट जल नदी, झील, तालाब या नहर में गिरता है।',
  },
  {
    term: 'ULB / SWD',
    en: 'Urban Local Body (Municipal Corporation, Municipality, or Nagar Panchayat) and its Stormwater Drains / Sewerage wing responsible for routine clearing and blockage removal.',
    hi: 'शहरी स्थानीय निकाय (नगर निगम, नगर पालिका या नगर पंचायत) और उसका स्टॉर्मवाटर ड्रेन/सीवरेज विभाग, जो नियमित सफाई और रुकावट दूर करता है।',
  },
  {
    term: 'SPCB / PCC',
    en: 'State Pollution Control Board (in states) or Pollution Control Committee (in Union Territories) established under the Water Act, 1974 to monitor discharge quality and enforce consents.',
    hi: 'जल अधिनियम, 1974 के तहत गठित राज्य प्रदूषण नियंत्रण बोर्ड या केंद्र शासित प्रदेश प्रदूषण नियंत्रण समिति, जो जल गुणवत्ता और सहमति शर्तों की निगरानी करती है।',
  },
  {
    term: 'STP / ETP / CETP',
    en: 'Sewage Treatment Plant (domestic wastewater), Effluent Treatment Plant (single industrial unit), and Common Effluent Treatment Plant (shared industrial cluster).',
    hi: 'घरेलू सीवेज शोधन संयंत्र (STP), एकल उद्योग अपशिष्ट शोधन संयंत्र (ETP), और औद्योगिक क्षेत्र का साझा संयंत्र (CETP)।',
  },
  {
    term: 'CTE / CTO (Section 25)',
    en: 'Consent to Establish and Consent to Operate granted by an SPCB/PCC before opening a new outlet or discharging sewage or trade effluent.',
    hi: 'नया आउटलेट खोलने या अपशिष्ट जल छोड़ने से पहले SPCB/PCC से ली जाने वाली स्थापना व संचालन सहमति।',
  },
  {
    term: 'BOD, COD, TSS & pH',
    en: 'Core lab indicators in Schedule VI of the Environment (Protection) Rules, 1986: BOD (organic oxygen demand), COD (chemical oxygen demand), TSS (suspended particles), and pH (acidity/alkalinity). Visual colour or odour alone cannot prove a legal breach.',
    hi: 'पर्यावरण (संरक्षण) नियम, 1986 की अनुसूची VI के मुख्य प्रयोगशाला मानक। केवल रंग या गंध से कानूनी उल्लंघन सिद्ध नहीं होता।',
  },
  {
    term: 'NWMP',
    en: 'National Water Quality Monitoring Programme run by CPCB with SPCBs/PCCs across rivers, lakes, drains, and selected STPs.',
    hi: 'CPCB और राज्य बोर्डों द्वारा संचालित राष्ट्रीय जल गुणवत्ता निगरानी कार्यक्रम।',
  },
  {
    term: 'CPGRAMS & RTI',
    en: 'CPGRAMS (pgportal.gov.in) is the central grievance portal; RTI Act, 2005 lets citizens request public inspection reports, sampling records, and consent status copies.',
    hi: 'CPGRAMS (pgportal.gov.in) केंद्रीय शिकायत पोर्टल है; RTI अधिनियम, 2005 से निरीक्षण रिपोर्ट, सैंपलिंग रिकॉर्ड और सहमति की जानकारी मांगी जा सकती है।',
  },
  {
    term: 'NGT',
    en: 'National Green Tribunal — specialized environmental tribunal established under the NGT Act, 2010 for substantial questions relating to the environment and enforcement of legal rights.',
    hi: 'राष्ट्रीय हरित अधिकरण — पर्यावरण संबंधी गंभीर विवादों और कानूनी अधिकारों के प्रवर्तन हेतु विशेष अधिकरण।',
  },
]);
