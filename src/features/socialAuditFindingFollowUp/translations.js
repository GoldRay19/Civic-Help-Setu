/**
 * @file translations.js
 * @description Plain-language English (en) and Hindi (hi) copy plus a social-audit
 * glossary for Issue #6952.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Accountability & Transparency Guide',
    badge: 'Information Aid Only',
    title: 'Social Audit Finding Follow-Up and Corrective Action Register',
    subtitle:
      'Identify the right social audit authority across central, state, district, and local bodies, understand Action Taken Report (ATR) stages, prepare privacy-safe records, and find lawful escalation routes.',
    scopeHeading: 'Not a Government Service, Legal Determination, or Guarantee of Outcome',
    scopeBody:
      'Civic Help Setu is an information and navigation aid only. It does not publish official audit reports, issue recovery orders, approve ATR closures, dispatch emergency help, or guarantee enforcement. Always verify findings and deadlines with the competent official authority.',
    safetyHeading: 'Urgent Safety or Retaliation Warning',
    safetyBody:
      'If participating in a social audit, Gram Sabha, or public hearing leads to immediate physical danger, threats, or harassment, do not rely on this page. Contact emergency helpline 112, your local police station, or District Legal Services Authority (DLSA) free legal aid.',
    offlineBanner:
      'You are currently offline. Saved local register entries, document checklists, process stages, and exports continue to work on this device. Official external links require internet access.',
    loadingTitle: 'Loading social audit follow-up guide',
    loadingMessage: 'Preparing jurisdiction rules, source freshness flags, and local register...',
    errorTitle: 'Could not load social audit follow-up catalog',
    errorMessage: 'The local reference guide encountered an unexpected error. Try reloading or inspect the offline guidance checklist.',
    tabs: {
      pathway: '1. Pathway & Authority',
      documents: '2. Checklist & Stages',
      sources: '3. Sources & Freshness',
      register: '4. Action Register & Corrections',
      escalation: '5. Escalation & Glossary',
    },
    compactPrint: 'Print / Compact View',
    exitCompactPrint: 'Exit Compact View',
    resetDefaults: 'Reset Filters',
  },
  hi: {
    eyebrow: 'नागरिक जवाबदेही एवं पारदर्शिता मार्गदर्शिका',
    badge: 'केवल सूचना सहायता',
    title: 'सामाजिक अंकेक्षण निष्कर्ष अनुवर्तन एवं सुधारात्मक कार्रवाई रजिस्टर',
    subtitle:
      'केंद्र, राज्य, जिला और स्थानीय निकाय स्तर पर सही सामाजिक अंकेक्षण (सोशल ऑडिट) प्राधिकरण की पहचान करें, कार्रवाई रिपोर्ट (ATR) के चरण समझें, गोपनीयता-सुरक्षित दस्तावेज़ तैयार करें और सुरक्षित अपील मार्ग खोजें।',
    scopeHeading: 'यह सरकारी सेवा, कानूनी निर्णय या परिणाम की गारंटी नहीं है',
    scopeBody:
      'सिविक हेल्प सेतु केवल एक सूचना और मार्गदर्शन सहायता है। यह आधिकारिक ऑडिट रिपोर्ट जारी नहीं करता, वसूली आदेश नहीं देता, ATR बंद होने की स्वीकृति नहीं देता और आपातकालीन सेवा नहीं भेजता। हमेशा सक्षम सरकारी कार्यालय से विवरण सत्यापित करें।',
    safetyHeading: 'आपातकालीन सुरक्षा या प्रतिशोध चेतावनी',
    safetyBody:
      'यदि ग्राम सभा या जन सुनवाई में भाग लेने से तत्काल खतरा, धमकी या उत्पीड़न हो, तो इस पेज पर निर्भर न रहें। आपातकालीन हेल्पलाइन 112, स्थानीय पुलिस या जिला विधिक सेवा प्राधिकरण (DLSA) से संपर्क करें।',
    offlineBanner:
      'आप अभी ऑफ़लाइन हैं। सहेजी गई स्थानीय प्रविष्टियाँ, दस्तावेज़ जाँच-सूची, प्रक्रिया चरण और एक्सपोर्ट इस डिवाइस पर काम करते रहेंगे। बाहरी सरकारी लिंक के लिए इंटरनेट आवश्यक है।',
    loadingTitle: 'सामाजिक अंकेक्षण मार्गदर्शिका लोड हो रही है',
    loadingMessage: 'क्षेत्राधिकार नियम, स्रोत ताज़गी और स्थानीय रजिस्टर तैयार किया जा रहा है...',
    errorTitle: 'सामाजिक अंकेक्षण डेटा लोड नहीं हो सका',
    errorMessage: 'संदर्भ मार्गदर्शिका लोड करने में त्रुटि हुई। कृपया पुनः प्रयास करें।',
    tabs: {
      pathway: '1. प्राधिकरण और मार्ग',
      documents: '2. दस्तावेज़ और चरण',
      sources: '3. स्रोत और अद्यतन स्थिति',
      register: '4. कार्रवाई रजिस्टर और सुधार',
      escalation: '5. अपील मार्ग और शब्दावली',
    },
    compactPrint: 'प्रिंट / संक्षिप्त दृश्य',
    exitCompactPrint: 'संक्षिप्त दृश्य बंद करें',
    resetDefaults: 'फ़िल्टर रीसेट करें',
  },
});

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Social Audit Unit (SAU)',
    hi: 'सामाजिक अंकेक्षण इकाई',
    meaning:
      'An independent body mandated under scheme rules (such as MGNREGA Audit of Schemes Rules, 2011) to verify records with residents and present findings before the Gram Sabha or Ward Sabha.',
  },
  {
    term: 'Action Taken Report (ATR)',
    hi: 'की गई कार्रवाई की रिपोर्ट (ATR)',
    meaning:
      'The formal written response by the implementing department explaining corrective action, recovery, disciplinary step, or documentary evidence addressing each audit finding para.',
  },
  {
    term: 'Audit Para',
    hi: 'ऑडिट पैरा',
    meaning:
      'A numbered observation inside a social audit or AuditOnline report describing a specific variance, missing record, delayed wage, or work quality issue awaiting verified closure.',
  },
  {
    term: 'Gram Sabha / Ward Sabha Public Hearing',
    hi: 'ग्राम सभा / वार्ड सभा जन सुनवाई',
    meaning:
      'The public forum where draft social audit findings are read aloud, residents verify field realities, and officials record initial objections and proposed corrective actions.',
  },
  {
    term: 'Measurement Book (MB)',
    hi: 'माप पुस्तिका (MB)',
    meaning:
      'The official engineering register recording physical dimensions and quantities of completed public works used to cross-check bills and payment claims.',
  },
  {
    term: 'Ombudsperson',
    hi: 'लोकपाल / ओम्बड्सपर्सन',
    meaning:
      'A designated independent authority at the district level (under schemes like MGNREGA) that receives unresolved complaints and social audit findings for reasoned awards.',
  },
  {
    term: 'AuditOnline',
    hi: 'ऑडिटऑनलाइन पोर्टल',
    meaning:
      'The Ministry of Panchayati Raj digital platform tracking statutory audits, observations, and Action Taken Reports for Panchayati Raj Institutions across India.',
  },
  {
    term: 'Recovery Order',
    hi: 'वसूली आदेश',
    meaning:
      'A formal order issued only by a competent government authority directing recovery of confirmed excess payment or misappropriated funds back into the public account.',
  },
]);
