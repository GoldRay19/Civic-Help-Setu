/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy for the Irrigation Canal
 * Schedule and Water-Release Notice Verification Hub (#7492).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Citizen Verification Hub · Illustrative Reference Data',
    badge: 'No Login · Local Only',
    title: 'Irrigation Canal Schedule & Water-Release Notice Verification Hub',
    subtitle:
      'Cross-check canal rotation schedules, reservoir release orders, closure advisories, and superseding notices with clear source provenance, freshness tracking, authority mapping, and strictly separated community observations.',
    unofficialNotice:
      'Unofficial verification aid — not a live SCADA feed, reservoir telemetry service, or government order portal. Always confirm uncertain, stale, or conflicting schedules directly with the jurisdictional Irrigation Division office.',
    languageLabel: 'Language',
    clearDataLabel: 'Clear Local Data',
    officialCountLabel: 'Official Reference Notices',
    communityCountLabel: 'Unverified Community Reports (Separate)',
    tabs: {
      verify: '1. Verify Workflow',
      notices: '2. Notices & Conflicts',
      checklist: '3. Checklist & Export',
      sources: '4. Sources & Freshness',
      community: '5. Community Reports (Unverified)',
      authority: '6. Authorities & Glossary',
    },
    unofficialTranslationNote: '',
  },
  hi: {
    eyebrow: 'नागरिक सत्यापन केंद्र · दृष्टांत संदर्भ डेटा',
    badge: 'बिना लॉगिन · केवल स्थानीय',
    title: 'सिंचाई नहर समय-सारणी एवं जल-निकासी सूचना सत्यापन केंद्र',
    subtitle:
      'स्रोत प्रमाणिकता, नवीनता ट्रैकिंग, प्राधिकरण मानचित्रण और अलग रखे गए असत्यापित सामुदायिक अवलोकनों के साथ नहर चक्र (वाराबंदी), जलाशय जल-निकासी आदेश और बंदी सूचनाओं की जाँच करें।',
    unofficialNotice:
      'अनौपचारिक सत्यापन सहायक — यह कोई लाइव SCADA फ़ीड, जलाशय टेलीमेट्री सेवा या सरकारी आदेश पोर्टल नहीं है। अनिश्चित, पुरानी या परस्पर विरोधी सूचनाओं की पुष्टि हमेशा संबंधित सिंचाई प्रभाग कार्यालय से करें।',
    languageLabel: 'भाषा',
    clearDataLabel: 'स्थानीय डेटा हटाएँ',
    officialCountLabel: 'आधिकारिक संदर्भ सूचनाएँ',
    communityCountLabel: 'असत्यापित सामुदायिक रिपोर्ट (अलग)',
    tabs: {
      verify: '1. सत्यापन कार्यप्रवाह',
      notices: '2. सूचनाएँ और विरोधाभास',
      checklist: '3. जाँच-सूची और निर्यात',
      sources: '4. स्रोत और नवीनता',
      community: '5. सामुदायिक रिपोर्ट (असत्यापित)',
      authority: '6. प्राधिकरण और शब्दावली',
    },
    unofficialTranslationNote:
      'सूचना: हिंदी इंटरफ़ेस अनुवाद अनौपचारिक सहायता के लिए है। किसी भी संदेह की स्थिति में मूल आधिकारिक विभागीय सूचना ही मान्य है।',
  },
});

export function getCopy(lang = 'en') {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
