/**
 * @file translations.js
 * @description Plain-language UI labels in English and Hindi for the Social
 * Security Pension Duplicate Beneficiary and Data Correction Workflow (#7295).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    skipLink: 'Skip to main workflow content',
    eyebrow: 'Informational Guide • Issue #7295',
    title: 'Social Security Pension Duplicate Beneficiary & Data Correction Workflow',
    subtitle:
      'Step-by-step, jurisdiction-aware guidance for reporting suspected duplicate pension records, correcting identity or bank/NPCI DBT details, and resolving pension holds — without exposing personal data.',
    languageLabel: 'Language',
    modeCitizen: 'Citizen Workflow',
    modeAdmin: 'Admin Data Maintenance',
    disclaimerTitle: 'Independent Informational Platform:',
    disclaimerBody:
      'Civic Help Setu is NOT affiliated with any government ministry, NSAP, EPFO, UIDAI, NPCI, PFMS, or bank. It does not access live pension status, guarantee outcomes, or transmit personal data to any server.',
    otpWarningTitle: 'Never share OTPs, PINs, or passwords:',
    otpWarningBody:
      'No government officer, bank, CSC operator, or helpline will ever ask for your OTP, UPI PIN, ATM PIN, CVV, or netbanking password by phone, SMS, or WhatsApp. If you suspect fraud or shared an OTP, call 1930 immediately and report at cybercrime.gov.in.',
    offlineNotice:
      'You appear to be offline. All reference rules and checklists remain available locally, and draft saving stays inside your browser only if you give consent.',
    tabs: {
      route: 'Routing & Diagnosis',
      checklist: 'Document Checklist',
      followup: 'Follow-Up & Appeals',
      duplicate: 'Duplicate Report Prep',
      safety: 'OTP & Data Safety',
      sources: 'Official Sources',
      glossary: 'Glossary',
    },
    adminNote:
      'Local Browser Simulation: Changes made in this Administrator Console update only your local browser copy for QA/maintenance review. They do not alter repository files or live government portals.',
    loadingTitle: 'Loading pension workflow',
    loadingMessage: 'Preparing verified rules, checklists, and official portal links...',
    emptyTitle: 'No matching pension pathway',
    emptyMessage: 'Adjust your jurisdiction, scheme, or issue track to view verified guidance.',
    errorTitle: 'Unable to display pension workflow',
    errorMessage: 'A configuration issue prevented rendering this pathway. Reset inputs or retry.',
    saveConsentLabel:
      'I consent to saving this redacted draft locally in my browser only (no upload, no server transfer).',
    saveDraftBtn: 'Save Redacted Draft',
    clearDraftBtn: 'Clear Local Data',
    exportTextBtn: 'Export Summary (.txt)',
    exportJsonBtn: 'Export Summary (.json)',
    flagGapHeading: 'Flag an outdated, broken, or conflicting rule (for local Admin review)',
    flagGapBtn: 'Queue Data-Gap Report',
  },
  hi: {
    skipLink: 'मुख्य वर्कफ़्लो सामग्री पर जाएँ',
    eyebrow: 'सूचनात्मक मार्गदर्शिका • Issue #7295',
    title: 'सामाजिक सुरक्षा पेंशन डुप्लिकेट लाभार्थी एवं डेटा सुधार वर्कफ़्लो',
    subtitle:
      'संदिग्ध डुप्लिकेट पेंशन रिकॉर्ड की रिपोर्टिंग, पहचान या बैंक/NPCI DBT विवरण सुधारने और रुकी हुई पेंशन (hold) सुलझाने हेतु राज्य-वार मार्गदर्शन — बिना निजी डेटा साझा किए।',
    languageLabel: 'भाषा',
    modeCitizen: 'नागरिक वर्कफ़्लो',
    modeAdmin: 'एडमिन डेटा रखरखाव',
    disclaimerTitle: 'स्वतंत्र सूचनात्मक मंच:',
    disclaimerBody:
      'Civic Help Setu किसी भी सरकारी मंत्रालय, NSAP, EPFO, UIDAI, NPCI, PFMS या बैंक से संबद्ध नहीं है। यह लाइव पेंशन स्थिति नहीं दिखाता, परिणाम की गारंटी नहीं देता और कोई निजी डेटा सर्वर पर नहीं भेजता।',
    otpWarningTitle: 'OTP, PIN या पासवर्ड कभी साझा न करें:',
    otpWarningBody:
      'कोई भी सरकारी अधिकारी, बैंक, CSC ऑपरेटर या हेल्पलाइन फोन, SMS या WhatsApp पर आपसे OTP, UPI PIN, ATM PIN, CVV या पासवर्ड नहीं मांगता। धोखाधड़ी की आशंका हो या OTP साझा हो गया हो तो तुरंत 1930 पर कॉल करें और cybercrime.gov.in पर रिपोर्ट करें।',
    offlineNotice:
      'आप ऑफ़लाइन प्रतीत होते हैं। सभी नियम व चेकलिस्ट स्थानीय रूप से उपलब्ध हैं और ड्राफ्ट केवल आपकी सहमति से आपके ब्राउज़र में सहेजा जाएगा।',
    tabs: {
      route: 'मार्ग और निदान',
      checklist: 'दस्तावेज़ चेकलिस्ट',
      followup: 'फ़ॉलो-अप और अपील',
      duplicate: 'डुप्लिकेट रिपोर्ट तैयारी',
      safety: 'OTP और डेटा सुरक्षा',
      sources: 'आधिकारिक स्रोत',
      glossary: 'शब्दावली',
    },
    adminNote:
      'स्थानीय ब्राउज़र सिमुलेशन: इस एडमिन कंसोल में किए गए बदलाव केवल आपके ब्राउज़र की स्थानीय कॉपी में लागू होते हैं। यह लाइव सरकारी पोर्टल या रिपॉजिटरी फ़ाइलों को नहीं बदलता।',
    loadingTitle: 'पेंशन वर्कफ़्लो लोड हो रहा है',
    loadingMessage: 'सत्यापित नियम, चेकलिस्ट और आधिकारिक पोर्टल लिंक तैयार किए जा रहे हैं...',
    emptyTitle: 'कोई मेल खाने वाला मार्ग नहीं मिला',
    emptyMessage: 'कृपया अपना राज्य, योजना या समस्या प्रकार बदलकर पुनः प्रयास करें।',
    errorTitle: 'पेंशन वर्कफ़्लो दिखाया नहीं जा सका',
    errorMessage: 'कॉन्फ़िगरेशन समस्या के कारण यह मार्ग नहीं दिख सका। इनपुट रीसेट करें या पुनः प्रयास करें।',
    saveConsentLabel:
      'मैं इस रेडैक्टेड (गोपनीयता-सुरक्षित) ड्राफ्ट को केवल अपने ब्राउज़र में सहेजने की सहमति देता/देती हूँ।',
    saveDraftBtn: 'ड्राफ्ट सहेजें',
    clearDraftBtn: 'स्थानीय डेटा मिटाएँ',
    exportTextBtn: 'सारांश डाउनलोड (.txt)',
    exportJsonBtn: 'सारांश डाउनलोड (.json)',
    flagGapHeading: 'पुराने, टूटे या परस्पर विरोधी नियम की सूचना दें (स्थानीय एडमिन समीक्षा हेतु)',
    flagGapBtn: 'डेटा-गैप रिपोर्ट जोड़ें',
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
