/**
 * @file translations.js
 * @description Bilingual English / Hindi labels for the Construction Worker Welfare
 * Benefit Portability & Renewal Engine (#7501).
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    skipLink: 'Skip to main engine workspace',
    title: 'Construction Worker Welfare Benefit Portability & Renewal Engine',
    subtitle:
      'Governed planning workspace for BOCW board renewals, inter-state benefit portability, role-based workflow stages, ambiguity review, and official-source provenance.',
    disclaimerHeading: 'Informational Guidance Only — Not an Official Decision or Submission',
    disclaimerBody:
      'This tool is an independent public-service guidance and preparation engine. It does NOT submit applications, issue renewals, verify identity, or make statutory benefit decisions. All official determinations belong solely to State BOCW Welfare Boards and District Labour Offices.',
    languageLabel: 'Language',
    roleLabel: 'Active Role (Simulation)',
    offlineBadge: 'Offline — working from bundled reference catalog',
    onlineBadge: 'Online — official links reachable',
    previewLabel: 'View state',
    tabs: {
      setup: '1. Case & Corridor',
      assessment: '2. Renewal & Portability',
      workflow: '3. Workflow Stages',
      governance: '4. Roles & Config',
      ambiguity: '5. Ambiguity Queue',
      sources: '6. Sources & History',
      privacy: '7. Privacy & Export',
    },
    saveDraft: 'Save local draft',
    clearDraft: 'Clear saved data',
    consentLabel: 'I consent to save this redacted, non-sensitive case locally in my browser only.',
    consentRequired: 'Check the consent box first before saving any local draft.',
    savedNotice: 'Saved redacted local draft',
    clearedNotice: 'Cleared all saved browser state for this engine.',
    loadingTitle: 'Loading BOCW portability & renewal catalog…',
    emptyTitle: 'No matching source records found for the current filter.',
    errorTitle: 'Could not render the portability & renewal workspace.',
    retryButton: 'Retry workspace',
  },
  hi: {
    skipLink: 'मुख्य इंजन कार्यक्षेत्र पर जाएं',
    title: 'निर्माण श्रमिक कल्याण लाभ पोर्टेबिलिटी और नवीनीकरण इंजन',
    subtitle:
      'बीओसीडब्ल्यू बोर्ड नवीनीकरण, अंतर-राज्य लाभ पोर्टेबिलिटी, भूमिका-आधारित कार्यप्रवाह चरण, अस्पष्टता समीक्षा और आधिकारिक स्रोत सत्यापन के लिए मार्गदर्शक कार्यक्षेत्र।',
    disclaimerHeading: 'केवल सूचनात्मक मार्गदर्शन — यह आधिकारिक निर्णय या आवेदन नहीं है',
    disclaimerBody:
      'यह उपकरण केवल एक स्वतंत्र जन-सेवा मार्गदर्शन और तैयारी सहायक है। यह आवेदन जमा नहीं करता, नवीनीकरण जारी नहीं करता और न ही कानूनी निर्णय लेता है। सभी आधिकारिक निर्णय केवल राज्य बीओसीडब्ल्यू कल्याण बोर्ड और जिला श्रम कार्यालय द्वारा किए जाते हैं।',
    languageLabel: 'भाषा',
    roleLabel: 'सक्रिय भूमिका (सिमुलेशन)',
    offlineBadge: 'ऑफ़लाइन — बंडल किए गए संदर्भ कैटलॉग से काम चल रहा है',
    onlineBadge: 'ऑनलाइन — आधिकारिक लिंक उपलब्ध हैं',
    previewLabel: 'दृश्य स्थिति',
    tabs: {
      setup: '1. केस और राज्य मार्ग',
      assessment: '2. नवीनीकरण व पोर्टेबिलिटी',
      workflow: '3. कार्यप्रवाह चरण',
      governance: '4. भूमिकाएं व नियम',
      ambiguity: '5. अस्पष्टता समीक्षा',
      sources: '6. स्रोत व इतिहास',
      privacy: '7. गोपनीयता व निर्यात',
    },
    saveDraft: 'स्थानीय ड्राफ्ट सहेजें',
    clearDraft: 'सहेजा गया डेटा हटाएं',
    consentLabel: 'मैं केवल अपने ब्राउज़र में यह संवेदनशील-रहित ड्राफ्ट सहेजने की सहमति देता/देती हूं।',
    consentRequired: 'स्थानीय ड्राफ्ट सहेजने से पहले सहमति बॉक्स चुनें।',
    savedNotice: 'संवेदनशील-रहित स्थानीय ड्राफ्ट सहेजा गया',
    clearedNotice: 'इस इंजन का सारा सहेजा गया ब्राउज़र डेटा हटा दिया गया है।',
    loadingTitle: 'बीओसीडब्ल्यू पोर्टेबिलिटी कैटलॉग लोड हो रहा है…',
    emptyTitle: 'वर्तमान फ़िल्टर के लिए कोई मिलान करने वाला स्रोत रिकॉर्ड नहीं मिला।',
    errorTitle: 'पोर्टेबिलिटी व नवीनीकरण कार्यक्षेत्र प्रदर्शित नहीं किया जा सका।',
    retryButton: 'पुनः प्रयास करें',
  },
});

export function getStrings(lang) {
  return lang === 'hi' ? TRANSLATIONS.hi : TRANSLATIONS.en;
}
