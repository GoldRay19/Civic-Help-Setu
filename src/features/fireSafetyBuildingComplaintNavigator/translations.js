/**
 * Plain-language UI strings for Fire Safety Certificate Verification and Building
 * Complaint Navigator (#7324).
 */

export const TRANSLATIONS = {
  en: {
    skipLink: 'Skip to navigator workspace',
    eyebrow: 'Fire Safety Civic Navigator',
    badge: 'Independent · No Live Status',
    title: 'Fire Safety Certificate Verification & Building Complaint Navigator',
    subtitle:
      'Check which fire safety certificate may apply, verify records on official portals, understand renewal and inspection pathways, and prepare factual hazard observations for competent authorities.',
    independentNotice:
      'Independent informational platform: Civic Help Setu is NOT affiliated with any government fire service, does NOT query live certificate databases, does NOT guarantee outcomes, and NEVER declares a building safe or unsafe.',
    emergencyHeading: 'Emergency first — active fire, smoke, gas leak, or trapped people?',
    emergencyBody:
      'Do NOT use this guide during an emergency. Civic Help Setu cannot dispatch responders. Call 101 (Fire Service) or 112 (ERSS) immediately and move to safety.',
    emergencyActiveBanner:
      'URGENT: Active hazard selected. Stop completing this checklist and call 101 or 112 immediately.',
    emergencyClearBtn: 'Clear emergency selection (no active danger right now)',
    offlineNotice:
      'You appear to be offline. Reference guidance stays usable locally, but official external portal links require an internet connection.',
    tabs: {
      navigate: 'Navigator',
      renewal: 'Renewal & Inspection',
      checklist: 'Evidence Checklist',
      report: 'Report Hazard',
      sources: 'Official Sources',
      update: 'Update Source',
      glossary: 'Glossary',
    },
    previewStatesLabel: 'View state preview',
    consentLabel:
      'Save non-personal draft progress locally in this browser (optional, off by default; sensitive IDs are auto-redacted before save).',
    purgeBtn: 'Withdraw consent & clear saved draft',
    exportTxtBtn: 'Export redacted summary (.txt)',
    exportJsonBtn: 'Export redacted summary (.json)',
    noUploadsNotice: 'No file uploads accepted. Keep photos, certificates, and personal IDs on your own device for submission directly to official authorities.',
  },
  hi: {
    skipLink: 'नेविगेटर कार्यक्षेत्र पर जाएँ',
    eyebrow: 'अग्नि सुरक्षा नागरिक नेविगेटर',
    badge: 'स्वतंत्र · लाइव स्थिति नहीं',
    title: 'अग्नि सुरक्षा प्रमाणपत्र सत्यापन एवं भवन शिकायत नेविगेटर',
    subtitle:
      'जाँचें कि कौन सा अग्नि सुरक्षा प्रमाणपत्र लागू हो सकता है, आधिकारिक पोर्टलों पर रिकॉर्ड देखें, नवीनीकरण व निरीक्षण प्रक्रिया समझें, और सक्षम अधिकारियों के लिए तथ्यात्मक शिकायत तैयार करें।',
    independentNotice:
      'स्वतंत्र सूचना मंच: Civic Help Setu किसी सरकारी अग्निशमन विभाग से संबद्ध नहीं है, लाइव प्रमाणपत्र स्थिति नहीं जाँचता, किसी परिणाम की गारंटी नहीं देता और किसी भवन को सुरक्षित या असुरक्षित घोषित नहीं करता।',
    emergencyHeading: 'पहले आपातकाल — क्या अभी आग, धुआँ, गैस रिसाव या कोई फँसा हुआ है?',
    emergencyBody:
      'आपातकाल में इस गाइड का उपयोग न करें। Civic Help Setu बचाव दल नहीं भेज सकता। तुरंत 101 (अग्निशमन सेवा) या 112 (ERSS) पर कॉल करें और सुरक्षित स्थान पर जाएँ।',
    emergencyActiveBanner:
      'तुरंत कार्रवाई: सक्रिय खतरा चुना गया है। यह फॉर्म रोकें और अभी 101 या 112 पर कॉल करें।',
    emergencyClearBtn: 'आपातकालीन चयन हटाएँ (अभी कोई सक्रिय खतरा नहीं है)',
    offlineNotice:
      'आप ऑफ़लाइन प्रतीत होते हैं। स्थानीय मार्गदर्शन उपलब्ध रहेगा, लेकिन बाहरी आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    tabs: {
      navigate: 'नेविगेटर',
      renewal: 'नवीनीकरण व निरीक्षण',
      checklist: 'साक्ष्य सूची',
      report: 'खतरा रिपोर्ट करें',
      sources: 'आधिकारिक स्रोत',
      update: 'स्रोत अपडेट',
      glossary: 'शब्दावली',
    },
    previewStatesLabel: 'स्थिति पूर्वावलोकन',
    consentLabel:
      'गैर-व्यक्तिगत ड्राफ़्ट प्रगति इस ब्राउज़र में स्थानीय रूप से सहेजें (वैकल्पिक, डिफ़ॉल्ट रूप से बंद; सहेजने से पहले संवेदनशील पहचान स्वतः छुपाई जाती है)।',
    purgeBtn: 'सहमति हटाएँ और सहेजा डेटा मिटाएँ',
    exportTxtBtn: 'रेडैक्टेड सारांश डाउनलोड करें (.txt)',
    exportJsonBtn: 'रेडैक्टेड सारांश डाउनलोड करें (.json)',
    noUploadsNotice: 'कोई फ़ाइल अपलोड स्वीकार नहीं की जाती। फ़ोटो, प्रमाणपत्र और पहचान दस्तावेज़ केवल आधिकारिक अधिकारियों को देने के लिए अपने डिवाइस पर रखें।',
  },
};

export const getTranslations = (lang = 'en') => TRANSLATIONS[lang] || TRANSLATIONS.en;
