/**
 * @file translations.js
 * @description Bilingual English (en) and Hindi (hi) UI copy for Issue #7485.
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
]);

export const UI_COPY = Object.freeze({
  en: {
    skipLink: 'Skip to tracker content',
    eyebrow: 'Civic Infrastructure Accountability',
    badge: 'Source-Backed • Informational Only',
    title: 'Road Excavation Permit & Utility Restoration Accountability Tracker',
    subtitle:
      'Cross-check road custodians, excavation vs. restoration deadlines, utility agencies, conflicting field observations, and tamper-evident audit logs — strictly separating official references from unverified reports.',
    disclaimerTitle: 'Not an official permit portal or determination',
    disclaimerBody:
      'Civic Help Setu does not issue excavation permits, certify road restoration quality, make legal determinations, or submit government applications/complaints. All local notes stay in your browser only.',
    offlineBanner:
      'You appear to be offline. Reference rules and your saved local reports remain usable; external official portals require internet access.',
    corruptRecovered:
      'Saved browser data or audit integrity check failed and was safely reset to protect record reliability.',
    storageLocal: 'Saved locally in browser (never sent off-device)',
    storageMemory: 'Temporary in-memory mode (browser storage unavailable)',
    compactPrintOn: 'Exit print view',
    compactPrintOff: 'Print summary view',
    tabs: {
      pathway: '1. Routing & Stages',
      records: '2. Permits vs Reports',
      conflicts: '3. Conflict Review & Audit',
      log: '4. Add Field Report',
      sources: '5. Sources & Checklist',
    },
    emptyConflictsTitle: 'No active conflicts match your filter',
    emptyConflictsBody:
      'Switch filters or log a new unverified field observation to compare against permit timelines.',
    emptyRecordsTitle: 'No records match your current filter',
    emptyRecordsBody: 'Reset jurisdiction or text filters to view all illustrative demo entries.',
    emptyReportsTitle: 'No citizen field reports added yet',
    emptyReportsBody:
      'Use the form above to record a privacy-minimized observation locally (no Aadhaar, PAN, phone, or personal names).',
  },
  hi: {
    skipLink: 'ट्रैकर सामग्री पर जाएं',
    eyebrow: 'नागरिक अवसंरचना जवाबदेही',
    badge: 'स्रोत-आधारित • केवल जानकारी के लिए',
    title: 'सड़क खुदाई परमिट एवं यूटिलिटी बहाली जवाबदेही ट्रैकर',
    subtitle:
      'सड़क मालिक प्राधिकरण, खुदाई बनाम बहाली की समय-सीमा, यूटिलिटी एजेंसियों, विरोधाभासी फील्ड रिपोर्ट और ऑडिट इतिहास की जांच करें — आधिकारिक संदर्भों और अपुष्ट रिपोर्टों को स्पष्ट रूप से अलग रखते हुए।',
    disclaimerTitle: 'यह आधिकारिक परमिट पोर्टल या निर्णय नहीं है',
    disclaimerBody:
      'सिविक हेल्प सेतु खुदाई परमिट जारी नहीं करता, सड़क बहाली की गुणवत्ता प्रमाणित नहीं करता, कोई कानूनी निर्णय नहीं देता और आपकी ओर से सरकारी आवेदन या शिकायत जमा नहीं करता। सभी स्थानीय नोट्स केवल आपके ब्राउज़र में सुरक्षित रहते हैं।',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। संदर्भ नियम और आपकी स्थानीय रिपोर्ट उपलब्ध हैं; आधिकारिक पोर्टल लिंक के लिए इंटरनेट आवश्यक है।',
    corruptRecovered:
      'सहेजा गया ब्राउज़र डेटा या ऑडिट जांच विफल हुई और सुरक्षा के लिए रीसेट कर दिया गया।',
    storageLocal: 'ब्राउज़र में स्थानीय रूप से सहेजा गया (कहीं भेजा नहीं जाता)',
    storageMemory: 'अस्थायी मेमोरी मोड (ब्राउज़र स्टोरेज अनुपलब्ध)',
    compactPrintOn: 'प्रिंट दृश्य बंद करें',
    compactPrintOff: 'प्रिंट सारांश दृश्य',
    tabs: {
      pathway: '1. रूटिंग और चरण',
      records: '2. परमिट बनाम रिपोर्ट',
      conflicts: '3. विवाद समीक्षा और ऑडिट',
      log: '4. फील्ड रिपोर्ट जोड़ें',
      sources: '5. स्रोत और चेकलिस्ट',
    },
    emptyConflictsTitle: 'इस फ़िल्टर से कोई सक्रिय विवाद नहीं मिला',
    emptyConflictsBody:
      'फ़िल्टर बदलें या परमिट समय-सीमा से तुलना करने के लिए नई अपुष्ट फील्ड रिपोर्ट जोड़ें।',
    emptyRecordsTitle: 'इस फ़िल्टर से कोई रिकॉर्ड नहीं मिला',
    emptyRecordsBody: 'सभी उदाहरणात्मक डेमो रिकॉर्ड देखने के लिए फ़िल्टर रीसेट करें।',
    emptyReportsTitle: 'अभी कोई नागरिक फील्ड रिपोर्ट नहीं जोड़ी गई है',
    emptyReportsBody:
      'गोपनीयता-सुरक्षित अवलोकन स्थानीय रूप से सहेजने के लिए ऊपर दिए गए फ़ॉर्म का उपयोग करें (आधार, पैन, फ़ोन या निजी नाम न लिखें)।',
  },
});
