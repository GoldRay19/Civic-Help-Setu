/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for
 * Public Event Crowd Safety Permission and Complaint Guide (#7325).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const COPY = {
  en: {
    eyebrow: 'Civic Safety Guide',
    badge: 'Independent Guide · Non-Official',
    title: 'Public Event Crowd Safety Permission and Complaint Guide',
    subtitle:
      'Jurisdiction-aware workflow for event permissions, NDMA-aligned crowd and fire safety planning, emergency access checks, official portal links, and safe complaint escalation.',
    languageLabel: 'Language',
    offlineBanner:
      '[OFFLINE] You appear to be offline. All local safety guidance and checklists stay usable, but external official portals require an internet connection.',
    independentNotice:
      'Independent informational platform — NOT affiliated with any government agency. Does not submit applications, show live permit status, dispatch emergency responders, or guarantee approvals.',
    emergencyStripTitle: 'Immediate Life-Safety Danger?',
    emergencyStripText:
      'For active crowd crush, stampede risk, fire, smoke, structural collapse, or serious injury, call emergency services immediately — do not wait for an online form.',
    tabs: {
      route: '1. Route & Plan',
      safety: '2. Safety & Access',
      docs: '3. Docs & Evidence',
      stages: '4. Stages & Status',
      escalation: '5. Complaints & Escalation',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
      glossary: '8. Glossary',
    },
    controls: {
      jurisdiction: 'State / UT / Jurisdiction',
      tier: 'Authority Tier',
      pathway: 'What do you need help with?',
      venueType: 'Venue Type',
      crowdCount: 'Estimated Peak Crowd Size (optional)',
      eventDate: 'Planned Event Date (optional)',
      endTime24h: 'Outdoor PA / Event End Time (optional, HH:MM)',
      hasTemporaryStructure: 'Includes temporary stage, pandal, or tent structure',
      usesLoudspeaker: 'Uses loudspeaker / public address (PA) system',
      concernType: 'Safety Concern Type',
      simulateLoading: 'Preview Loading State',
      simulateEmpty: 'Preview Empty State',
      simulateError: 'Preview Error State',
      resetReady: 'Return to Guide',
    },
    storage: {
      heading: 'Local Draft Saving (Consent-Gated)',
      consentLabel:
        'Allow saving my non-sensitive checklist selections locally in this browser (zero data leaves your device; personal IDs are redacted).',
      saveBtn: 'Save Local Draft',
      clearBtn: 'Withdraw Consent & Purge',
      exportTxtBtn: 'Export Redacted Summary (.txt)',
      exportJsonBtn: 'Export Redacted Draft (.json)',
      notesLabel: 'Optional local planning note (no names, phone numbers, or IDs)',
      printBtn: 'Print Guide',
    },
  },
  hi: {
    eyebrow: 'नागरिक सुरक्षा मार्गदर्शिका',
    badge: 'स्वतंत्र मार्गदर्शिका · गैर-सरकारी',
    title: 'सार्वजनिक कार्यक्रम भीड़ सुरक्षा अनुमति और शिकायत मार्गदर्शिका',
    subtitle:
      'कार्यक्रम अनुमति, NDMA-आधारित भीड़ व अग्नि सुरक्षा तैयारी, आपातकालीन मार्ग जाँच, आधिकारिक पोर्टल लिंक और सुरक्षित शिकायत एस्केलेशन के लिए क्षेत्राधिकार-आधारित कार्यप्रवाह।',
    languageLabel: 'भाषा',
    offlineBanner:
      '[OFFLINE] आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय मार्गदर्शिका और चेकलिस्ट उपलब्ध हैं, लेकिन बाहरी आधिकारिक पोर्टल खोलने के लिए इंटरनेट आवश्यक है।',
    independentNotice:
      'स्वतंत्र सूचना मंच — किसी भी सरकारी विभाग से संबद्ध नहीं। यह आवेदन जमा नहीं करता, लाइव स्थिति नहीं दिखाता और स्वीकृति की गारंटी नहीं देता।',
    emergencyStripTitle: 'क्या तत्काल जीवन-सुरक्षा खतरा है?',
    emergencyStripText:
      'भगदड़, भीड़ दबाव, आग, धुआँ, ढाँचा गिरने या गंभीर चोट की स्थिति में तुरंत आपातकालीन सेवाओं को कॉल करें — ऑनलाइन फ़ॉर्म का इंतज़ार न करें।',
    tabs: {
      route: '1. रूट और योजना',
      safety: '2. सुरक्षा और मार्ग',
      docs: '3. दस्तावेज़ व साक्ष्य',
      stages: '4. चरण और स्थिति',
      escalation: '5. शिकायत व एस्केलेशन',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
      glossary: '8. शब्दावली',
    },
    controls: {
      jurisdiction: 'राज्य / केंद्र शासित प्रदेश / क्षेत्राधिकार',
      tier: 'प्राधिकरण स्तर',
      pathway: 'आपको किस मदद की ज़रूरत है?',
      venueType: 'स्थल प्रकार',
      crowdCount: 'अनुमानित अधिकतम भीड़ (वैकल्पिक)',
      eventDate: 'योजनाबद्ध कार्यक्रम तिथि (वैकल्पिक)',
      endTime24h: 'बाहरी लाउडस्पीकर / समाप्ति समय (वैकल्पिक, HH:MM)',
      hasTemporaryStructure: 'अस्थायी मंच, पंडाल या टेंट शामिल है',
      usesLoudspeaker: 'लाउडस्पीकर / पीए सिस्टम का उपयोग होगा',
      concernType: 'सुरक्षा चिंता का प्रकार',
      simulateLoading: 'लोडिंग स्थिति देखें',
      simulateEmpty: 'खाली स्थिति देखें',
      simulateError: 'त्रुटि स्थिति देखें',
      resetReady: 'गाइड पर लौटें',
    },
    storage: {
      heading: 'स्थानीय ड्राफ़्ट सहेजना (सहमति-आधारित)',
      consentLabel:
        'इस ब्राउज़र में मेरी गैर-संवेदनशील चेकलिस्ट स्थानीय रूप से सहेजने की अनुमति दें (कोई डेटा डिवाइस से बाहर नहीं जाता)।',
      saveBtn: 'स्थानीय ड्राफ़्ट सहेजें',
      clearBtn: 'सहमति वापस लें और हटाएँ',
      exportTxtBtn: 'संपादित सारांश निर्यात (.txt)',
      exportJsonBtn: 'संपादित ड्राफ़्ट निर्यात (.json)',
      notesLabel: 'वैकल्पिक स्थानीय नोट (नाम, फ़ोन या पहचान संख्या न लिखें)',
      printBtn: 'प्रिंट करें',
    },
  },
};

export function getCopy(lang = 'en') {
  return COPY[lang] || COPY.en;
}
