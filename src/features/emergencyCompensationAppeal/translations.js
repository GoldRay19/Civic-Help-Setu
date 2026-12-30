/**
 * @file translations.js
 * @description Plain-language English (`en`) and Hindi (`hi`) UI copy for #8060.
 */

export const TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Emergency Relief Prep Tool',
    badge: 'Not a Legal Ruling',
    title: 'Emergency compensation appeal and delayed relief grievance organiser',
    subtitle:
      'Prepare a privacy-safe case packet when disaster-relief or compensation applications are delayed, rejected, or recorded incorrectly. Explains the relevant authority, published appeal steps, deadline variations, evidence checklist, and masked reference tracking — without legal determinations or payout promises.',
    disclaimer:
      'Independent case-preparation tool — NOT a government portal, legal determination, eligibility decision, official filing, or promise of payment. Verify active Government Orders and deadlines on official portals.',
    privacyNote:
      'Privacy by default: nothing is saved in your browser unless you opt in below. Do not enter Aadhaar, PAN, phone, email, bank account, IFSC, UPI, or full claim/policy numbers. No files are uploaded.',
    lowBandwidthLabel: 'Low-bandwidth mode',
    languageToggle: 'हिन्दी में देखें',
    consentLabel: 'Opt in to save my redacted draft on this device (off by default)',
    clearDataLabel: 'Clear saved draft',
    schemeLabel: 'Relief or insurance scheme',
    stateLabel: 'State / UT (or All-India fallback)',
    issueLabel: 'What went wrong?',
    missingRefLabel: 'I do not have a reference or acknowledgment number',
    tabs: {
      pathway: 'Appeal Pathway',
      evidence: 'Evidence Checklist',
      tracker: 'References & Deadlines',
      export: 'Summary & Download',
      sources: 'Official Sources',
      glossary: 'Plain-Language Terms',
    },
    sourceStates: {
      verified: 'Verified',
      stale: 'Stale (>180 days)',
      conflicting: 'Conflicting guidance',
      unavailable: 'Unavailable source',
      incomplete: 'Incomplete detail',
    },
    actions: {
      resetFilters: 'Reset filters',
      print: 'Print summary',
      copyText: 'Copy plain-text summary',
      downloadTxt: 'Download .txt',
      downloadJson: 'Download .json',
      downloadCsv: 'Download .csv',
      retry: 'Retry loading catalog',
    },
  },
  hi: {
    eyebrow: 'आपात राहत तैयारी मार्गदर्शिका',
    badge: 'कानूनी निर्णय नहीं',
    title: 'आपातकालीन मुआवज़ा अपील और विलंबित राहत शिकायत आयोजक',
    subtitle:
      'यदि आपदा राहत या मुआवज़ा आवेदन लंबित है, अस्वीकृत हुआ है या गलत दर्ज है, तो गोपनीयता-सुरक्षित केस विवरण तैयार करें। यह उपकरण सक्षम प्राधिकारी, प्रकाशित अपील प्रक्रिया, समय-सीमा अंतर, साक्ष्य सूची और मास्क्ड रेफ़रेंस ट्रैकिंग समझाता है — कोई कानूनी फैसला या भुगतान का वादा नहीं करता।',
    disclaimer:
      'यह स्वतंत्र केस-तैयारी उपकरण है — सरकारी पोर्टल, कानूनी निर्णय, पात्रता फैसला, आधिकारिक आवेदन या भुगतान गारंटी नहीं है। सक्रिय आदेश और अंतिम तिथियाँ आधिकारिक पोर्टल पर सत्यापित करें।',
    privacyNote:
      'डिफ़ॉल्ट रूप से गोपनीय: जब तक आप नीचे अनुमति नहीं देते, कुछ भी ब्राउज़र में सहेजा नहीं जाता। आधार, पैन, फ़ोन, ईमेल, बैंक खाता, IFSC, UPI या पूरा दावा नंबर दर्ज न करें। कोई फ़ाइल अपलोड नहीं होती।',
    lowBandwidthLabel: 'लो-बैंडविड्थ मोड',
    languageToggle: 'Switch to English',
    consentLabel: 'केवल इस डिवाइस पर रेडैक्टेड ड्राफ्ट सहेजने की अनुमति दें (डिफ़ॉल्ट बंद)',
    clearDataLabel: 'सहेजा गया ड्राफ्ट हटाएँ',
    schemeLabel: 'राहत या बीमा योजना',
    stateLabel: 'राज्य / केंद्र शासित प्रदेश (या अखिल भारतीय आधार)',
    issueLabel: 'क्या समस्या हुई?',
    missingRefLabel: 'मेरे पास अभी कोई रेफ़रेंस या पावती संख्या नहीं है',
    tabs: {
      pathway: 'अपील प्रक्रिया',
      evidence: 'साक्ष्य सूची',
      tracker: 'रेफ़रेंस व समय-सीमा',
      export: 'सारांश और डाउनलोड',
      sources: 'आधिकारिक स्रोत',
      glossary: 'सरल शब्दावली',
    },
    sourceStates: {
      verified: 'सत्यापित',
      stale: 'पुराना (>180 दिन)',
      conflicting: 'परस्पर विरोधी जानकारी',
      unavailable: 'स्रोत अनुपलब्ध',
      incomplete: 'अधूरा विवरण',
    },
    actions: {
      resetFilters: 'फ़िल्टर रीसेट करें',
      print: 'सारांश प्रिंट करें',
      copyText: 'टेक्स्ट सारांश कॉपी करें',
      downloadTxt: '.txt डाउनलोड करें',
      downloadJson: '.json डाउनलोड करें',
      downloadCsv: '.csv डाउनलोड करें',
      retry: 'फिर से लोड करें',
    },
  },
});

export function getCopy(lang = 'en') {
  return lang === 'hi' ? TRANSLATIONS.hi : TRANSLATIONS.en;
}
