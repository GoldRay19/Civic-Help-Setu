/**
 * @file translations.js
 * @description English and Hindi UI copy for the Legal Aid Eligibility &
 * DLSA/SLSA Navigator (#7309).
 */

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Independent Civic Rights Guide',
    title: 'Legal Aid Eligibility & DLSA/SLSA Navigator',
    subtitle:
      'Identify Section 12 legal aid categories, find the right DLSA/SLSA/TLSC/HCLSC/SCLSC pathway, verify official sources and freshness, prepare documents, track local progress, and maintain verified directory drafts.',
    skipToMain: 'Skip to main navigator content',
    languageLabel: 'Language',
    offlineBanner:
      'You are offline. Cached guide rules and local progress remain available; external .gov.in/.nic.in links require an internet connection.',
    tabs: [
      { id: 'route', label: '1. Eligibility & Route' },
      { id: 'directory', label: '2. DLSA / SLSA Directory' },
      { id: 'documents', label: '3. Documents & Fees' },
      { id: 'progress', label: '4. Application Progress' },
      { id: 'followup', label: '5. Follow-Up & Glossary' },
      { id: 'admin', label: '6. Admin: Maintenance' },
      { id: 'report', label: '7. Report Issue' },
    ],
  },
  hi: {
    eyebrow: 'स्वतंत्र नागरिक अधिकार मार्गदर्शिका',
    title: 'कानूनी सहायता पात्रता एवं DLSA/SLSA नेविगेटर',
    subtitle:
      'धारा 12 कानूनी सहायता श्रेणियाँ पहचानें, सही DLSA/SLSA/TLSC/HCLSC/SCLSC मार्ग खोजें, आधिकारिक स्रोतों और अद्यतन तिथि की जाँच करें, दस्तावेज़ तैयार करें और स्थानीय प्रगति दर्ज करें।',
    skipToMain: 'मुख्य सामग्री पर जाएँ',
    languageLabel: 'भाषा',
    offlineBanner:
      'आप ऑफ़लाइन हैं। मार्गदर्शिका और स्थानीय नोट्स उपलब्ध हैं; बाहरी .gov.in/.nic.in लिंक खोलने के लिए इंटरनेट आवश्यक है।',
    tabs: [
      { id: 'route', label: '1. पात्रता व मार्ग' },
      { id: 'directory', label: '2. DLSA / SLSA निर्देशिका' },
      { id: 'documents', label: '3. दस्तावेज़ व शुल्क' },
      { id: 'progress', label: '4. आवेदन प्रगति' },
      { id: 'followup', label: '5. फॉलो-अप व शब्दावली' },
      { id: 'admin', label: '6. एडमिन: रखरखाव' },
      { id: 'report', label: '7. सुधार रिपोर्ट' },
    ],
  },
});

export function getUiCopy(language = 'en') {
  return language === 'hi' ? UI_COPY.hi : UI_COPY.en;
}
