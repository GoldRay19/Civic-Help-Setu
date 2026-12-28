/**
 * @file translations.js
 * @description Plain-language UI labels (English & Hindi toggle) for the
 * Government Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = Object.freeze({
  en: {
    eyebrow: 'Cross-Scheme Civic Guide',
    title: 'Beneficiary Data Correction & Identity Mismatch Hub',
    subtitle:
      'Step-by-step, jurisdiction-aware routing for name, date-of-birth, address, and bank/DBT mismatch resolution — with official portal links, document checklists, credential-safety warnings, and transparent verification dates.',
    skipToMain: 'Skip to main correction workflow',
    languageLabel: 'Language',
    viewStateLabel: 'Demo view state',
    offlineBanner:
      'You are offline. Cached guidance works locally; verify fees, portals, and statuses online on official government sites.',
    tabs: {
      route: '1. Routing & Agency',
      checklist: '2. Evidence Checklist',
      followup: '3. Follow-Up Steps',
      safety: '4. Credential Safety',
      escalation: '5. Escalation',
      sources: '6. Sources & Freshness',
      glossary: '7. Glossary',
    },
    saveDraft: 'Save local draft',
    clearDraft: 'Clear saved draft',
    exportTxt: 'Export redacted TXT',
    exportJson: 'Export redacted JSON',
    consentLabel:
      'I consent to save this non-sensitive checklist locally in my browser only (nothing is sent to any server; IDs/OTPs are automatically redacted).',
    notesLabel: 'Optional personal notes (DO NOT enter Aadhaar, PAN, bank account, DOB, or OTPs)',
    notesPlaceholder: 'Example: "Called bank branch on Monday, asked for NPCI consent form."',
    noLiveBadge: 'No Live Integration · Official Links Only',
  },
  hi: {
    eyebrow: 'योजना-वार नागरिक मार्गदर्शन',
    title: 'लाभार्थी डेटा सुधार एवं पहचान विसंगति केंद्र',
    subtitle:
      'नाम, जन्म तिथि, पता और बैंक/डीबीटी (DBT) विसंगतियों को सही करने के लिए आधिकारिक एजेंसी रूटिंग, दस्तावेज़ चेकलिस्ट, सुरक्षा चेतावनियाँ और सत्यापित पोर्टल लिंक।',
    skipToMain: 'मुख्य सुधार प्रक्रिया पर जाएँ',
    languageLabel: 'भाषा',
    viewStateLabel: 'व्यू स्थिति',
    offlineBanner:
      'आप ऑफ़लाइन हैं। यह गाइड स्थानीय रूप से उपलब्ध है; शुल्क और लाइव स्थिति हमेशा आधिकारिक सरकारी पोर्टल पर ऑनलाइन जाँचें।',
    tabs: {
      route: '1. एजेंसी रूटिंग',
      checklist: '2. दस्तावेज़ चेकलिस्ट',
      followup: '3. आगे के कदम',
      safety: '4. सुरक्षा चेतावनी',
      escalation: '5. शिकायत / अपील',
      sources: '6. आधिकारिक स्रोत',
      glossary: '7. शब्दावली',
    },
    saveDraft: 'स्थानीय ड्राफ्ट सहेजें',
    clearDraft: 'सहेजा ड्राफ्ट हटाएँ',
    exportTxt: 'TXT एक्सपोर्ट (सुरक्षित)',
    exportJson: 'JSON एक्सपोर्ट (सुरक्षित)',
    consentLabel:
      'मैं केवल अपने ब्राउज़र में यह गैर-संवेदनशील चेकलिस्ट सहेजने की सहमति देता/देती हूँ (कोई डेटा सर्वर पर नहीं भेजा जाता)।',
    notesLabel: 'वैकल्पिक निजी नोट्स (आधार, पैन, बैंक खाता, जन्म तिथि या OTP न लिखें)',
    notesPlaceholder: 'उदाहरण: "सोमवार को बैंक शाखा से NPCI सहमति फ़ॉर्म लिया।"',
    noLiveBadge: 'कोई लाइव एकीकरण नहीं · केवल आधिकारिक लिंक',
  },
});

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
