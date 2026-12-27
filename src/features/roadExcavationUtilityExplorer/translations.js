/**
 * Multilingual-ready string catalog for Road Excavation Permission & Utility
 * Restoration Coordination Explorer (#6109).
 *
 * Unofficial Hindi starter labels are included to demonstrate multilingual
 * readiness; translated summaries never override authoritative official text.
 */

export const SUPPORTED_LOCALES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (unofficial summary)' },
]);

const STRINGS = {
  en: {
    eyebrow: 'Public Works · Utility Coordination · #6109',
    title: 'Road Excavation Permission & Utility Restoration Coordination Explorer',
    subtitle:
      'Link published excavation permits with utility owners, work periods, restoration obligations, and official complaint channels — keeping national, state, district, municipal, and agency rules separate.',
    independentBannerTitle: 'Independent civic-information tool — not a government authority',
    independentBannerBody:
      'Civic Help Setu does not issue permits, approve works, submit complaints automatically, make legal determinations, or guarantee restoration outcomes. Always confirm live status, fees, deadlines, and contacts directly on the linked official authority portal.',
    demoBadge: 'Illustrative demo permits linked to real official portal guidance',
    lowBandwidthOn: 'Standard View',
    lowBandwidthOff: 'Low-Bandwidth View',
    unofficialTranslationNote: '',
    tabs: {
      permits: 'Permits & Coordination',
      tiers: 'Jurisdiction Rules (5 Tiers)',
      journey: 'Citizen Journey & Evidence',
      review: 'Review Queue & Audit Log',
      glossary: 'Glossary & Sources',
    },
    filtersHeading: 'Filter excavation records',
    searchLabel: 'Search permits, authorities, utilities, or corridors',
    tierLabel: 'Jurisdiction Tier',
    statusLabel: 'Verification & Source Health',
    utilityLabel: 'Utility Type',
    resetFilters: 'Reset filters',
    allTiers: 'All 5 jurisdiction tiers',
    allStatuses: 'All statuses',
    allUtilities: 'All utility types',
    backToLearn: 'All learning tools',
    relatedTracker: 'Open Chennai & Mumbai municipal checklist tracker',
    userEnteredNotice:
      'User-entered notes and checklist entries are private to your browser and are NEVER presented as official permit or case status.',
    journeyHeading: 'Guided citizen journey & evidence organizer',
    printSummary: 'Print summary',
    exportJson: 'Export safe JSON',
    exportCsv: 'Export safe CSV',
    retry: 'Retry',
    offlineBanner:
      'You appear to be offline. Showing saved local reference data and your local draft only. Live official portals cannot be reached right now.',
    clearDraft: 'Clear saved draft',
  },
  hi: {
    eyebrow: 'लोक निर्माण · यूटिलिटी समन्वय · #6109',
    title: 'सड़क खुदाई अनुमति एवं यूटिलिटी पुनर्स्थापन समन्वय एक्सप्लोरर',
    subtitle:
      'प्रकाशित खुदाई अनुमतियों को यूटिलिटी स्वामी, कार्य अवधि, सड़क पुनर्स्थापन दायित्व और आधिकारिक शिकायत माध्यमों से जोड़कर समझें — राष्ट्रीय, राज्य, जिला, नगर निगम और एजेंसी नियमों को अलग रखते हुए।',
    independentBannerTitle: 'स्वतंत्र नागरिक-सूचना उपकरण — कोई सरकारी प्राधिकरण नहीं',
    independentBannerBody:
      'Civic Help Setu अनुमति जारी नहीं करता, स्वतः शिकायत दर्ज नहीं करता, कानूनी निर्णय नहीं देता और न ही परिणाम की गारंटी देता है। ताज़ा स्थिति, शुल्क, समय-सीमा और संपर्क विवरण हमेशा आधिकारिक पोर्टल पर सत्यापित करें।',
    demoBadge: 'वास्तविक आधिकारिक पोर्टल मार्गदर्शन से जुड़े उदाहरणात्मक डेमो रिकॉर्ड',
    lowBandwidthOn: 'सामान्य दृश्य',
    lowBandwidthOff: 'लो-बैंडविड्थ दृश्य',
    unofficialTranslationNote:
      'हिन्दी अनुवाद अनौपचारिक सहायता सारांश है। किसी भी अंतर की स्थिति में मूल आधिकारिक आदेश/दस्तावेज़ ही मान्य होगा।',
    tabs: {
      permits: 'अनुमतियाँ व समन्वय',
      tiers: 'अधिकार-क्षेत्र नियम (5 स्तर)',
      journey: 'नागरिक मार्गदर्शिका व साक्ष्य',
      review: 'समीक्षा कतार व ऑडिट लॉग',
      glossary: 'शब्दावली व स्रोत',
    },
    filtersHeading: 'खुदाई रिकॉर्ड फ़िल्टर करें',
    searchLabel: 'अनुमति, प्राधिकरण, यूटिलिटी या मार्ग खोजें',
    tierLabel: 'अधिकार-क्षेत्र स्तर',
    statusLabel: 'सत्यापन व स्रोत स्थिति',
    utilityLabel: 'यूटिलिटी प्रकार',
    resetFilters: 'फ़िल्टर रीसेट करें',
    allTiers: 'सभी 5 अधिकार-क्षेत्र स्तर',
    allStatuses: 'सभी स्थितियाँ',
    allUtilities: 'सभी यूटिलिटी प्रकार',
    backToLearn: 'सभी अध्ययन उपकरण',
    relatedTracker: 'चेन्नई व मुंबई नगर निगम चेकलिस्ट खोलें',
    userEnteredNotice:
      'उपयोगकर्ता द्वारा दर्ज नोट्स केवल आपके ब्राउज़र में निजी रूप से सुरक्षित रहते हैं और कभी भी आधिकारिक केस स्थिति के रूप में नहीं दिखाए जाते।',
    journeyHeading: 'निर्देशित नागरिक मार्गदर्शिका व साक्ष्य सूची',
    printSummary: 'सारांश प्रिंट करें',
    exportJson: 'सुरक्षित JSON निर्यात करें',
    exportCsv: 'सुरक्षित CSV निर्यात करें',
    retry: 'पुनः प्रयास करें',
    offlineBanner:
      'आप ऑफ़लाइन प्रतीत होते हैं। केवल सहेजा गया स्थानीय संदर्भ डेटा और आपका ड्राफ़्ट दिखाया जा रहा है।',
    clearDraft: 'सहेजा ड्राफ़्ट साफ़ करें',
  },
};

export function getCopy(locale = 'en') {
  const safeLocale = Object.hasOwn(STRINGS, locale) ? locale : 'en';
  return STRINGS[safeLocale];
}

export function t(locale, keyPath, fallback = '') {
  const bundle = getCopy(locale);
  const parts = String(keyPath).split('.');
  let current = bundle;
  for (const part of parts) {
    if (current && typeof current === 'object' && Object.hasOwn(current, part)) {
      current = current[part];
    } else {
      return fallback || keyPath;
    }
  }
  return typeof current === 'string' ? current : fallback || keyPath;
}
