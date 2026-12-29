/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) UI copy for Issue #7491.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Agriculture & Public Service Guide',
    badge: 'Independent Citizen Aid',
    title: 'Crop Insurance Claim Event & Assessment Navigator',
    subtitle:
      'Trace claim event types, 72-hour intimation vs area triggers, assessment tracks, state variations, official source freshness, and escalation authorities — without sharing personal IDs or confusing rumours with official facts.',
    offlineNotice:
      'You are offline. The built-in workflow guide, source provenance table, and local device log continue to work, but external official portal links require connectivity.',
    printToggleOn: 'Print-compact view',
    printToggleOff: 'Standard view',
    tabs: {
      workflow: 'Workflow Navigator',
      authorities: 'Authorities & States',
      sources: 'Official Sources',
      community: 'Community Reports (Unverified)',
      tracker: 'Checklist & Local Log',
    },
    guardrailBanner:
      'Informational guidance only: Civic Help Setu is not a government portal or insurer. It does not file loss intimations, verify live policy/CCE data, or guarantee claim payouts.',
    storageNoteLocal: 'Saved locally on this device only (never transmitted).',
    storageNoteMemory: 'Session memory mode (localStorage unavailable).',
    clearAllLabel: 'Clear local data',
    clearAllDone: 'All local timeline entries, community notes, and checklist marks cleared.',
  },
  hi: {
    eyebrow: 'कृषि एवं जन-सेवा मार्गदर्शिका',
    badge: 'स्वतंत्र नागरिक सहायता',
    title: 'फसल बीमा दावा घटना एवं मूल्यांकन नेविगेटर',
    subtitle:
      'फसल नुकसान घटना के प्रकार, 72 घंटे की सूचना बनाम क्षेत्र-स्तरीय ट्रिगर, मूल्यांकन प्रक्रिया, राज्य-वार अंतर, आधिकारिक स्रोत की ताज़गी और शिकायत निवारण अधिकारियों को समझें — बिना निजी पहचान संख्या साझा किए।',
    offlineNotice:
      'आप ऑफ़लाइन हैं। मार्गदर्शिका, स्रोत तालिका और स्थानीय रिकॉर्ड काम करते रहेंगे, लेकिन सरकारी पोर्टल लिंक खोलने के लिए इंटरनेट चाहिए।',
    printToggleOn: 'प्रिंट-संक्षिप्त दृश्य',
    printToggleOff: 'सामान्य दृश्य',
    tabs: {
      workflow: 'प्रक्रिया नेविगेटर',
      authorities: 'अधिकारी और राज्य अंतर',
      sources: 'आधिकारिक स्रोत',
      community: 'सामुदायिक रिपोर्ट (असत्यापित)',
      tracker: 'चेकलिस्ट व स्थानीय लॉग',
    },
    guardrailBanner:
      'केवल सूचनात्मक मार्गदर्शन: सिविक हेल्प सेतु कोई सरकारी पोर्टल या बीमा कंपनी नहीं है। यह दावा दर्ज नहीं करता, न ही लाइव पॉलिसी/CCE स्थिति सत्यापित करता है।',
    storageNoteLocal: 'केवल इसी डिवाइस पर स्थानीय रूप से सहेजा गया (कहीं भेजा नहीं जाता)।',
    storageNoteMemory: 'सत्र मेमोरी मोड (localStorage उपलब्ध नहीं है)।',
    clearAllLabel: 'स्थानीय डेटा हटाएँ',
    clearAllDone: 'सभी स्थानीय प्रविष्टियाँ, सामुदायिक टिप्पणियाँ और चेकलिस्ट चिह्न हटा दिए गए हैं।',
  },
});

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Insurance Unit (IU)',
    meaning: 'The notified village, Gram Panchayat, circle, or block over which area-based yield (CCE) losses are measured.',
  },
  {
    term: 'Localized Calamity',
    meaning: 'Damage affecting an individual insured farm (such as hailstorm, landslide, or inundation) requiring intimation within 72 hours.',
  },
  {
    term: 'Cut-and-Spread (Post-Harvest)',
    meaning: 'Harvested crop left in the field to dry — covered against specified weather perils generally up to 14 days post-harvest.',
  },
  {
    term: 'CCE / YES-TECH',
    meaning: 'Crop Cutting Experiments and technology-enabled yield estimates used to calculate end-of-season actual yield against threshold yield.',
  },
  {
    term: 'DGRC / SGRC',
    meaning: 'District and State Grievance Redressal Committees that review unresolved crop-insurance claim disputes.',
  },
]);
