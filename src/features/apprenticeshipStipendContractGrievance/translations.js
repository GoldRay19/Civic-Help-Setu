/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy helper for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 */

const COPY = {
  en: {
    skipToContent: 'Skip to workflow content',
    eyebrow: 'Civic Navigation Guide · Issue #6941',
    title: 'Apprenticeship Stipend Non-Payment & Contract Grievance Workflow',
    subtitle:
      'Identify the right central, state, district, or local authority; prepare a privacy-safe document checklist; understand process stages and status labels; and find safe escalation options.',
    scopeBannerTitle: 'Information & Navigation Aid Only — Not a Government Service',
    scopeBannerBody:
      'Civic Help Setu does NOT register contracts, release or approve stipends, adjudicate legal trainee status, dispatch emergency help, or file complaints on your behalf. Not every workplace trainee is legally an apprentice.',
    onlineLabel: 'Online — official links open directly',
    offlineLabel: 'Offline — local guidance works; live portal links require internet',
    consentLabel: 'Save my workflow selections locally in this browser (optional)',
    consentOffHint: 'Off by default: zero data is written to browser storage.',
    consentOnHint: 'Saved locally after redaction. Never sent to any server.',
    clearDataBtn: 'Clear Saved Data',
    exportTxtBtn: 'Export Redacted .TXT',
    exportJsonBtn: 'Export Redacted .JSON',
    exportCsvBtn: 'Export Authorities .CSV',
    langToggleLabel: 'हिंदी में देखें',
    tabs: {
      triage: '1. Decision Points',
      authority: '2. Authorities (4-Tier)',
      documents: '3. Document Checklist',
      process: '4. Process & Status',
      escalation: '5. Safe Escalation',
      sources: '6. Official Sources',
      correction: '7. Report Correction',
    },
    helplineStripTitle: 'Urgent Help & Free Registration Warning',
    zeroFeeNote: 'Official NAPS & NATS 2.0 candidate registration is free. Never pay fees or share OTPs.',
    loadingTitle: 'Preparing guided workflow',
    loadingMsg: 'Loading verified local reference catalog...',
    emptyTitle: 'No matching source records',
    emptyMsg: 'Adjust your filter or freshness selection to view official references.',
    errorTitle: 'Unable to display workflow',
    retryLabel: 'Retry',
  },
  hi: {
    skipToContent: 'वर्कफ़्लो सामग्री पर जाएं',
    eyebrow: 'नागरिक मार्गदर्शन गाइड · इश्यू #6941',
    title: 'अप्रेंटिसशिप स्टाइपेंड न मिलने व कॉन्ट्रैक्ट शिकायत वर्कफ़्लो',
    subtitle:
      'सही केंद्र, राज्य, जिला या स्थानीय प्राधिकरण की पहचान करें; गोपनीयता-सुरक्षित दस्तावेज़ सूची तैयार करें; प्रक्रिया चरण और स्थिति समझें; और सुरक्षित एस्केलेशन विकल्प जानें।',
    scopeBannerTitle: 'केवल सूचना एवं मार्गदर्शन सहायता — सरकारी सेवा नहीं',
    scopeBannerBody:
      'Civic Help Setu कॉन्ट्रैक्ट पंजीकृत नहीं करता, स्टाइपेंड जारी/स्वीकृत नहीं करता, कानूनी स्थिति तय नहीं करता, आपातकालीन डिस्पैच नहीं करता और शिकायत दर्ज नहीं करता। हर कार्यस्थल ट्रेनी कानूनी रूप से अप्रेंटिस नहीं होता।',
    onlineLabel: 'ऑनलाइन — आधिकारिक लिंक सीधे खुलेंगे',
    offlineLabel: 'ऑफ़लाइन — स्थानीय मार्गदर्शन उपलब्ध है; पोर्टल लिंक हेतु इंटरनेट चाहिए',
    consentLabel: 'मेरे चयन इस ब्राउज़र में स्थानीय रूप से सहेजें (वैकल्पिक)',
    consentOffHint: 'डिफ़ॉल्ट रूप से बंद: ब्राउज़र स्टोरेज में कोई डेटा नहीं लिखा जाता।',
    consentOnHint: 'रिडैक्शन के बाद केवल स्थानीय रूप से सहेजा गया। किसी सर्वर पर नहीं भेजा जाता।',
    clearDataBtn: 'सहेजा डेटा हटाएँ',
    exportTxtBtn: 'रिडैक्टेड .TXT डाउनलोड करें',
    exportJsonBtn: 'रिडैक्टेड .JSON डाउनलोड करें',
    exportCsvBtn: 'प्राधिकरण .CSV डाउनलोड करें',
    langToggleLabel: 'View in English',
    tabs: {
      triage: '1. निर्णय बिंदु',
      authority: '2. प्राधिकरण (4-स्तर)',
      documents: '3. दस्तावेज़ सूची',
      process: '4. प्रक्रिया व स्थिति',
      escalation: '5. सुरक्षित एस्केलेशन',
      sources: '6. आधिकारिक स्रोत',
      correction: '7. सुधार रिपोर्ट',
    },
    helplineStripTitle: 'तुरंत सहायता व निःशुल्क पंजीकरण चेतावनी',
    zeroFeeNote: 'आधिकारिक NAPS व NATS 2.0 पंजीकरण निःशुल्क है। कोई शुल्क न दें और OTP साझा न करें।',
    loadingTitle: 'मार्गदर्शित वर्कफ़्लो तैयार हो रहा है',
    loadingMsg: 'सत्यापित स्थानीय संदर्भ सूची लोड हो रही है...',
    emptyTitle: 'कोई मिलते-जुलते स्रोत नहीं मिले',
    emptyMsg: 'आधिकारिक संदर्भ देखने के लिए फ़िल्टर बदलें।',
    errorTitle: 'वर्कफ़्लो दिखाने में त्रुटि',
    retryLabel: 'पुनः प्रयास करें',
  },
};

export function getCopy(lang = 'en') {
  return lang === 'hi' ? COPY.hi : COPY.en;
}
