/**
 * @file translations.js
 * @description Plain-language UI strings (English and Hindi) for the RTI
 * Information Commission Second Appeal and Hearing Preparation workflow (#6948).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Civic Navigation Guide · RTI Act, 2005',
    badge: 'Information Aid Only',
    title: 'RTI Information Commission Second Appeal and Hearing Preparation',
    subtitle:
      'Identify the correct Information Commission (CIC or SIC), check central/state/district/local-body routing differences, organize appeal bundles, prepare calmly for hearings, and verify source freshness.',
    scopeBannerTitle: 'Scope boundary — not a government service or legal advice',
    scopeBannerBody:
      'Civic Help Setu does not file, register, schedule, decide, or approve RTI appeals or complaints. Always verify current rules, filing formats, fee exemptions, condonation policies, and cause lists directly on official .gov.in / .nic.in Information Commission portals.',
    offlineTitle: '[OFFLINE] Working from local reference guide',
    offlineBody:
      'You appear to be offline. Decision guidance, checklists, hearing prep, and glossary remain available locally. External .gov.in / .nic.in links and cause-list checks require an internet connection.',
    tabs: {
      route: '1. Route & Decision',
      docs: '2. Document Bundle',
      hearing: '3. Hearing Prep',
      stages: '4. Stages & Status',
      escalation: '5. Escalation',
      sources: '6. Sources & Health',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdiction: 'Jurisdiction / Information Commission',
      tier: 'Public Authority Tier',
      pathway: 'Current Situation / Filing Pathway',
      hearingMode: 'Expected Hearing Mode',
      anchorDate: 'FAA Order Receipt Date / 45-Day Deemed Refusal Date (Optional)',
      anchorDateHint:
        'Used only in your browser for a non-binding 90-day calendar reference under Section 19(3). Never transmitted.',
      languageLabel: 'Language',
      viewStateLabel: 'Preview UI State',
    },
    privacy: {
      heading: 'Privacy & Data Minimization',
      warning:
        'Do NOT enter Aadhaar, PAN, EPIC/Voter ID, Passport, phone numbers, emails, OTPs, passwords, bank/IFSC/UPI/card details, live CIC/SIC/RTI file or diary numbers, or personal names. File uploads are disabled.',
      consentLabel:
        'I opt in to saving my redacted draft locally in this browser (no data is sent anywhere).',
      saveBtn: 'Save Local Draft',
      clearBtn: 'Withdraw Consent & Clear Draft',
      exportTxtBtn: 'Export Redacted .txt',
      exportJsonBtn: 'Export Redacted .json',
    },
    states: {
      ready: 'Ready',
      loading: 'Loading State',
      empty: 'Empty State',
      error: 'Error State',
    },
  },
  hi: {
    eyebrow: 'नागरिक मार्गदर्शन · सूचना का अधिकार अधिनियम, 2005',
    badge: 'केवल सूचना सहायता',
    title: 'आरटीआई सूचना आयोग द्वितीय अपील और सुनवाई तैयारी',
    subtitle:
      'सही सूचना आयोग (CIC या SIC) की पहचान करें, केंद्र/राज्य/जिला/स्थानीय निकाय के अंतर समझें, अपील दस्तावेज़ व्यवस्थित करें, सुनवाई की तैयारी करें और आधिकारिक स्रोतों की ताज़गी जांचें।',
    scopeBannerTitle: 'सीमा सूचना — यह सरकारी सेवा या कानूनी सलाह नहीं है',
    scopeBannerBody:
      'Civic Help Setu किसी भी आरटीआई अपील या शिकायत को दाखिल, पंजीकृत, निर्धारित या स्वीकृत नहीं करता। कृपया वर्तमान नियम, प्रारूप, शुल्क छूट, विलंब माफी और कॉज़ लिस्ट हमेशा आधिकारिक .gov.in / .nic.in पोर्टल पर सत्यापित करें।',
    offlineTitle: '[OFFLINE] स्थानीय संदर्भ मार्गदर्शिका सक्रिय है',
    offlineBody:
      'आप ऑफ़लाइन प्रतीत होते हैं। निर्णय मार्गदर्शन, दस्तावेज़ सूची, सुनवाई तैयारी और शब्दावली स्थानीय रूप से उपलब्ध हैं। बाहरी आधिकारिक लिंक के लिए इंटरनेट आवश्यक है।',
    tabs: {
      route: '1. मार्ग व निर्णय',
      docs: '2. दस्तावेज़ बंडल',
      hearing: '3. सुनवाई तैयारी',
      stages: '4. चरण व स्थिति',
      escalation: '5. अगला उपाय',
      sources: '6. स्रोत व स्थिति',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdiction: 'क्षेत्राधिकार / सूचना आयोग',
      tier: 'लोक प्राधिकरण स्तर',
      pathway: 'वर्तमान स्थिति / आवेदन मार्ग',
      hearingMode: 'अपेक्षित सुनवाई माध्यम',
      anchorDate: 'प्रथम अपीलीय आदेश प्राप्ति / 45-दिवस अवधि तिथि (वैकल्पिक)',
      anchorDateHint:
        'धारा 19(3) के अंतर्गत गैर-बाध्यकारी 90-दिवस कैलेंडर संदर्भ के लिए केवल आपके ब्राउज़र में गणना। कहीं भेजा नहीं जाता।',
      languageLabel: 'भाषा',
      viewStateLabel: 'UI स्थिति पूर्वावलोकन',
    },
    privacy: {
      heading: 'गोपनीयता और न्यूनतम डेटा',
      warning:
        'आधार, पैन, वोटर आईडी, पासपोर्ट, फोन, ईमेल, ओटीपी, पासवर्ड, बैंक/IFSC/UPI/कार्ड, वास्तविक CIC/SIC/RTI फ़ाइल या डायरी नंबर या व्यक्तिगत नाम दर्ज न करें। फ़ाइल अपलोड बंद है।',
      consentLabel:
        'मैं अपने संशोधित (redacted) ड्राफ्ट को केवल इस ब्राउज़र में सहेजने की सहमति देता/देती हूँ।',
      saveBtn: 'स्थानीय ड्राफ्ट सहेजें',
      clearBtn: 'सहमति वापस लें और डेटा हटाएँ',
      exportTxtBtn: 'सुरक्षित .txt डाउनलोड',
      exportJsonBtn: 'सुरक्षित .json डाउनलोड',
    },
    states: {
      ready: 'सामान्य',
      loading: 'लोडिंग स्थिति',
      empty: 'रिक्त स्थिति',
      error: 'त्रुटि स्थिति',
    },
  },
});
