/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy and glossary
 * for the Agricultural Input Subsidy Application and Grievance Dependency Planner (#7490).
 */

export const COPY = Object.freeze({
  en: {
    eyebrow: 'Independent Citizen Aid · #7490',
    title: 'Agricultural Input Subsidy & Grievance Dependency Planner',
    subtitle:
      'Trace upstream prerequisites, identify blockers across registries and DBT/PoS steps, inspect official source freshness, and keep unverified community reports strictly separate. Not a government portal; no live application filing or approval verification.',
    badgeText: 'Local-Only · Privacy-First',
    disclaimer:
      'Civic Help Setu is independent and not affiliated with any ministry, state agriculture department, portal, or dealer. Uncertain rules and unavailable live quotas are never represented as confirmed facts.',
    localStorageNotice:
      'All notes and checkboxes stay strictly on your device (localStorage). Do not enter Aadhaar, PAN, bank account numbers, IFSC, OTPs, phone numbers, or exact GPS coordinates.',
    printCompact: 'Print-compact view',
    exitPrintCompact: 'Standard view',
    tabs: {
      planner: 'Dependency Planner',
      authorities: 'Authorities & Escalation',
      sources: 'Official Sources',
      community: 'Community Reports (Unverified)',
      checklist: 'Checklist & Local Log',
    },
    glossaryTitle: 'Plain-language glossary',
    glossary: [
      {
        term: 'DAG / Dependency',
        meaning: 'An ordered chain where one step (like Land Record linkage or NPCI mapping) blocks later steps if missing or stalled.',
      },
      {
        term: 'PoS (Point of Sale)',
        meaning: 'Authorised dealer terminal that authenticates subsidised fertiliser sales and prints a receipt.',
      },
      {
        term: 'NPCI Mapper',
        meaning: 'Central bank-to-bank routing table used by DBT/PFMS — separate from simply having an Aadhaar-linked bank login.',
      },
      {
        term: 'Freshness & Review State',
        meaning: 'Shows when an official source was last verified and whether it is reviewed, aging, stale, expired, conflicting, missing, or unavailable.',
      },
    ],
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक सहायता · #7490',
    title: 'कृषि इनपुट सब्सिडी एवं शिकायत निर्भरता प्लानर',
    subtitle:
      'सब्सिडी आवेदन की सभी पूर्व-शर्तों (डिपेंडेंसी) की जाँच करें, रुकावट का कारण समझें, आधिकारिक स्रोतों की ताज़गी देखें और असत्यापित सामुदायिक रिपोर्टों को अलग रखें। यह सरकारी पोर्टल नहीं है; यहाँ लाइव आवेदन या स्वीकृति की पुष्टि नहीं होती।',
    badgeText: 'केवल लोकल · गोपनीयता-प्रथम',
    disclaimer:
      'सिविक हेल्प सेतु एक स्वतंत्र मंच है और किसी मंत्रालय, राज्य कृषि विभाग, पोर्टल या डीलर से संबद्ध नहीं है। अनिश्चित नियमों या अनुपलब्ध रिकॉर्ड को पक्के तथ्य के रूप में नहीं दिखाया जाता।',
    localStorageNotice:
      'सभी नोट्स और चेकबॉक्स केवल आपके डिवाइस में (localStorage) सुरक्षित रहते हैं। आधार, पैन, बैंक खाता संख्या, IFSC, OTP, फ़ोन नंबर या सटीक GPS न लिखें।',
    printCompact: 'प्रिंट-कॉम्पैक्ट दृश्य',
    exitPrintCompact: 'सामान्य दृश्य',
    tabs: {
      planner: 'निर्भरता प्लानर',
      authorities: 'अधिकारी व शिकायत क्रम',
      sources: 'आधिकारिक स्रोत',
      community: 'सामुदायिक रिपोर्ट (असत्यापित)',
      checklist: 'चेकलिस्ट व लोकल लॉग',
    },
    glossaryTitle: 'सरल शब्दावली',
    glossary: [
      {
        term: 'निर्भरता (Dependency)',
        meaning: 'एक चरण (जैसे खतौनी/7-12 लिंकेज या NPCI मैपिंग) अटकने पर आगे के सभी चरण रुक जाते हैं।',
      },
      {
        term: 'PoS (प्वाइंट ऑफ सेल)',
        meaning: 'अधिकृत खाद विक्रेता की मशीन जो बिक्री दर्ज करती है और प्रिंटेड रसीद देती है।',
      },
      {
        term: 'NPCI मैपर',
        meaning: 'DBT/PFMS भुगतान के लिए बैंक मैपिंग प्रणाली — केवल बैंक खाते में KYC से यह अलग है।',
      },
      {
        term: 'ताज़गी व समीक्षा स्थिति',
        meaning: 'दर्शाता है कि आधिकारिक स्रोत की आख़िरी जाँच कब हुई थी और वह अद्यतन, पुराना, विरोधाभासी या अनुपलब्ध है।',
      },
    ],
  },
});
