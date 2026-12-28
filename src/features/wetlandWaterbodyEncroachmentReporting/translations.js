/**
 * @file translations.js
 * @description Plain-language English and Hindi copy plus wetland/waterbody
 * glossary for Issue #7318.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Plain Summary)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to main workflow',
    eyebrow: 'Independent Civic Information Guide',
    title: 'Wetland and Waterbody Encroachment Reporting Workflow',
    subtitle:
      'Identify the right wetland or waterbody authority, cross-check authoritative maps while preserving uncertainty, prepare privacy-safe evidence, and follow official complaint procedures.',
    badgeText: 'No live filing · Local-only notes',
    nonAffiliation:
      'Civic Help Setu is an independent informational platform — not a government agency. Nothing entered here is submitted to authorities, no live status is fetched, and no outcome is guaranteed.',
    offlineBanner:
      'You appear to be offline. Local guidance and saved notes remain available; official portals require internet access.',
    printToggleOn: 'Compact print view',
    printToggleOff: 'Standard layout',
    tabs: {
      routing: 'Authority Router',
      maps: 'Authoritative Maps & Sources',
      evidence: 'Evidence Checklist',
      log: 'Local Follow-Up Log',
      guide: 'Procedure & Glossary',
    },
    loadingTitle: 'Loading workflow reference',
    loadingMessage: 'Preparing local jurisdiction profiles and official source checks...',
    errorTitle: 'Could not load workflow reference',
    errorMessage: 'The reference view hit a temporary issue. Retry or continue using the official fallback offices.',
  },
  hi: {
    skipLink: 'मुख्य कार्यप्रवाह पर जाएँ',
    eyebrow: 'स्वतंत्र नागरिक सूचना मार्गदर्शिका',
    title: 'आर्द्रभूमि और जल निकाय अतिक्रमण रिपोर्टिंग कार्यप्रवाह',
    subtitle:
      'सही आर्द्रभूमि या जल निकाय प्राधिकरण की पहचान करें, अनिश्चितता बनाए रखते हुए आधिकारिक मानचित्र जांचें, गोपनीयता-सुरक्षित साक्ष्य तैयार करें और आधिकारिक शिकायत प्रक्रिया का पालन करें।',
    badgeText: 'लाइव फाइलिंग नहीं · केवल स्थानीय नोट्स',
    nonAffiliation:
      'Civic Help Setu एक स्वतंत्र सूचना मंच है — यह सरकारी पोर्टल नहीं है। यहाँ दर्ज कोई भी जानकारी किसी प्राधिकरण को नहीं भेजी जाती, न ही लाइव स्थिति दिखाई जाती है या किसी परिणाम की गारंटी दी जाती है।',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय मार्गदर्शिका और सहेजे गए नोट्स उपलब्ध हैं; आधिकारिक पोर्टल के लिए इंटरनेट आवश्यक है।',
    printToggleOn: 'संक्षिप्त प्रिंट दृश्य',
    printToggleOff: 'सामान्य लेआउट',
    tabs: {
      routing: 'प्राधिकरण मार्गदर्शक',
      maps: 'आधिकारिक मानचित्र व स्रोत',
      evidence: 'साक्ष्य चेकलिस्ट',
      log: 'स्थानीय फ़ॉलो-अप लॉग',
      guide: 'प्रक्रिया व शब्दावली',
    },
    loadingTitle: 'कार्यप्रवाह संदर्भ लोड हो रहा है',
    loadingMessage: 'स्थानीय क्षेत्राधिकार विवरण और आधिकारिक स्रोत जांच तैयार की जा रही है...',
    errorTitle: 'कार्यप्रवाह संदर्भ लोड नहीं हो सका',
    errorMessage: 'एक अस्थायी समस्या आई। पुनः प्रयास करें या जिला कार्यालय से संपर्क करें।',
  },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Notified Wetland',
    plainMeaning:
      'A wetland formally published in an official Central or State/UT Gazette notification under the Wetlands (Conservation and Management) Rules, 2017. Only the Gazette schedule legally defines its notified boundary.',
  },
  {
    term: 'Brief Document',
    plainMeaning:
      'The official technical dossier describing a wetland’s location, ecological features, map, and zone of influence before final notification. A draft Brief Document is not yet a final legal notification.',
  },
  {
    term: 'Ramsar Site',
    plainMeaning:
      'A wetland of international importance designated under the Ramsar Convention. Still verify the accompanying Indian Gazette or State Wetland Authority boundary schedule for local rules.',
  },
  {
    term: 'FTL / FRL (Full Tank Level / Full Reservoir Level)',
    plainMeaning:
      'The maximum water-spread contour when a lake or tank is full, used by irrigation and municipal agencies to check buffer areas. Exact FTL maps must come from certified state records.',
  },
  {
    term: 'Buffer Zone / Zone of Influence',
    plainMeaning:
      'Surrounding land around a wetland or tank where certain activities may be regulated to protect inflow and ecology. Widths vary by notification and state law.',
  },
  {
    term: 'Rajakaluve / Feeder Channel / Nala',
    plainMeaning:
      'Natural or engineered stormwater drains that feed water into lakes or carry monsoon overflow. Narrowing or blocking them can cause upstream waterlogging.',
  },
  {
    term: 'Khasra / Survey / Poramboke Record',
    plainMeaning:
      'Revenue-department land records showing parcel numbers and public/common classification (e.g., gair-mumkin talab or waterbody poramboke). Confirm the latest extract at the Tehsil/Taluk office.',
  },
  {
    term: 'CRZ (Coastal Regulation Zone)',
    plainMeaning:
      'Coastal rules governing mangroves, creeks, lagoons, and High-Tide Line (HTL) areas. Overlaps with Wetland and Forest laws and requires official CZMP maps.',
  },
  {
    term: 'CPGRAMS',
    plainMeaning:
      'Centralized Public Grievance Redress and Monitoring System (pgportal.gov.in) for filing online grievances with Central ministries and linked State portals.',
  },
  {
    term: 'RTI (Right to Information)',
    plainMeaning:
      'A legal request under the RTI Act, 2005 to obtain official records such as notification copies, survey maps, permissions, inspection notes, and Action-Taken Reports.',
  },
  {
    term: 'NGT (National Green Tribunal)',
    plainMeaning:
      'A specialized tribunal handling substantial environmental questions under the NGT Act, 2010. Check official filing rules, fees, and limitation periods or consult DLSA before filing.',
  },
]);
