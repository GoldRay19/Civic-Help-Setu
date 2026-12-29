/**
 * @file translations.js
 * @description English (en) and Hindi (hi) UI copy helper for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 */

const COPY = {
  en: {
    skipToContent: 'Skip to planner content',
    eyebrow: 'Civic Navigation Guide · Issue #6940',
    title: 'Government Recruitment Application Correction & Document Verification Planner',
    subtitle:
      'Identify the right central, state, district, or local authority; prepare an offline privacy-safe document checklist; understand edit windows, process stages, and status labels; and find safe escalation options.',
    scopeBannerTitle: 'Information & Navigation Aid Only — Not a Government Service',
    scopeBannerBody:
      'Civic Help Setu does NOT submit applications, edit recruitment forms, verify documents, grant eligibility or provisional appointments, dispatch emergency services, or file grievances on your behalf.',
    onlineLabel: 'Online — official links open directly',
    offlineLabel: 'Offline — local planning works; live portal links require internet',
    consentLabel: 'Save my planner selections locally in this browser (optional)',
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
    helplineStripTitle: 'Urgent Help & Anti-Fraud Reminder',
    zeroFeeNote:
      'Never share passwords, OTPs, or full ID numbers. Beware unofficial agents promising guaranteed corrections or DV clearance for a fee.',
    loadingTitle: 'Preparing guided planner',
    loadingMsg: 'Loading verified local reference catalog...',
    emptyTitle: 'No matching source records',
    emptyMsg: 'Adjust your filter or freshness selection to view official references.',
    errorTitle: 'Unable to display planner',
    retryLabel: 'Retry',
  },
  hi: {
    skipToContent: 'प्लानर सामग्री पर जाएं',
    eyebrow: 'नागरिक मार्गदर्शन गाइड · इश्यू #6940',
    title: 'सरकारी भर्ती आवेदन सुधार एवं दस्तावेज़ सत्यापन प्लानर',
    subtitle:
      'सही केंद्र, राज्य, जिला या स्थानीय प्राधिकरण की पहचान करें; ऑफ़लाइन गोपनीयता-सुरक्षित दस्तावेज़ सूची तैयार करें; सुधार विंडो, प्रक्रिया चरण और स्थिति समझें; तथा सुरक्षित एस्केलेशन विकल्प जानें।',
    scopeBannerTitle: 'केवल सूचना एवं मार्गदर्शन सहायता — सरकारी सेवा नहीं',
    scopeBannerBody:
      'Civic Help Setu आवेदन जमा नहीं करता, भर्ती फ़ॉर्म संपादित नहीं करता, दस्तावेज़ सत्यापित नहीं करता, पात्रता तय नहीं करता, आपातकालीन डिस्पैच नहीं करता और शिकायत दर्ज नहीं करता।',
    onlineLabel: 'ऑनलाइन — आधिकारिक लिंक सीधे खुलेंगे',
    offlineLabel: 'ऑफ़लाइन — स्थानीय प्लानिंग उपलब्ध है; पोर्टल लिंक हेतु इंटरनेट चाहिए',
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
    helplineStripTitle: 'तुरंत सहायता व धोखाधड़ी चेतावनी',
    zeroFeeNote:
      'पासवर्ड, OTP या पूर्ण पहचान संख्या साझा न करें। शुल्क लेकर सुधार या DV क्लियर कराने का दावा करने वाले अनधिकृत एजेंटों से सावधान रहें।',
    loadingTitle: 'मार्गदर्शित प्लानर तैयार हो रहा है',
    loadingMsg: 'सत्यापित स्थानीय संदर्भ सूची लोड हो रही है...',
    emptyTitle: 'कोई मिलते-जुलते स्रोत नहीं मिले',
    emptyMsg: 'आधिकारिक संदर्भ देखने के लिए फ़िल्टर बदलें।',
    errorTitle: 'प्लानर दिखाने में त्रुटि',
    retryLabel: 'पुनः प्रयास करें',
  },
};

export function getCopy(lang = 'en') {
  return lang === 'hi' ? COPY.hi : COPY.en;
}
