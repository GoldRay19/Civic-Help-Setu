/**
 * @file translations.js
 * @description Bilingual UI labels (English & Hindi) and plain-language rental
 * housing glossary (#7487).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

const UI_COPY = {
  en: {
    eyebrow: 'Independent Informational Decision Tree',
    title: 'Rental Housing Public Authority Jurisdiction & Remedy Decision Tree',
    subtitle:
      'Trace which Indian public authority, statutory forum, or support channel applies to a rental housing issue — with explainable rule steps, dated official sources, conflicting-rule review, audit history, and strict Official vs. Unverified record separation.',
    disclaimerTitle: 'Not an official determination or application portal',
    disclaimerBody:
      'Civic Help Setu is an independent civic-information platform. This tool does not make legal or official determinations, does not verify landlord/tenant facts, and never submits complaints or applications to any government authority.',
    offlineBanner:
      'You are offline. Static official reference rules remain available locally, and entries stay on your device (or in session memory only).',
    sessionOnlyOn: 'Session-only privacy mode ON — nothing is written to localStorage.',
    sessionOnlyOff: 'Local browser storage active (auto-redacted before save).',
    privacyToggle: 'Session-only privacy mode',
    resetBtn: 'Reset workspace',
    tabs: {
      tree: 'Decision Tree',
      stages: 'Stages & Remedies',
      conflicts: 'Conflict Review',
      reports: 'Records & Reports',
      audit: 'Audit History',
      sources: 'Official Sources',
      glossary: 'Gap & Glossary',
    },
    intakeHeading: 'Jurisdiction & Tenancy Inputs',
    officialBadge: 'Official Reference',
    unverifiedBadge: 'Unverified User-Submitted Local Record',
    illustrativeBadge: 'Illustrative Edge Case',
    derivedBadge: 'Derived Informational Guidance',
    copyBriefBtn: 'Copy sanitized prep brief',
    briefCopied: 'Sanitized preparation brief copied (no personal identifiers included).',
  },
  hi: {
    eyebrow: 'स्वतंत्र सूचनात्मक निर्णय वृक्ष',
    title: 'किराया आवास लोक प्राधिकरण अधिकार-क्षेत्र एवं उपाय निर्णय वृक्ष',
    subtitle:
      'स्पष्ट नियम चरणों, तिथियुक्त आधिकारिक स्रोतों, विरोधाभासी नियम समीक्षा, ऑडिट इतिहास और आधिकारिक बनाम असत्यापित रिकॉर्ड के स्पष्ट विभाजन के साथ जानें कि किराया आवास विवाद में कौन-सा लोक प्राधिकरण लागू होता है।',
    disclaimerTitle: 'यह कोई आधिकारिक निर्णय या आवेदन पोर्टल नहीं है',
    disclaimerBody:
      'सिविक हेल्प सेतु एक स्वतंत्र नागरिक-सूचना मंच है। यह टूल कोई कानूनी या आधिकारिक निर्णय नहीं करता, तथ्यों को सत्यापित नहीं करता, और किसी सरकारी प्राधिकरण को आवेदन या शिकायत नहीं भेजता।',
    offlineBanner:
      'आप ऑफ़लाइन हैं। आधिकारिक संदर्भ नियम स्थानीय रूप से उपलब्ध हैं और प्रविष्टियाँ आपके डिवाइस पर ही रहती हैं।',
    sessionOnlyOn: 'सत्र-केवल गोपनीयता मोड चालू है — localStorage में कुछ भी सहेजा नहीं जा रहा है।',
    sessionOnlyOff: 'स्थानीय ब्राउज़र संग्रह सक्रिय है (सहेजने से पहले स्वचालित गोपनीयता संपादन)।',
    privacyToggle: 'सत्र-केवल गोपनीयता मोड',
    resetBtn: 'वर्कस्पेस रीसेट करें',
    tabs: {
      tree: 'निर्णय वृक्ष',
      stages: 'चरण और उपाय',
      conflicts: 'विरोधाभास समीक्षा',
      reports: 'रिकॉर्ड और रिपोर्ट',
      audit: 'ऑडिट इतिहास',
      sources: 'आधिकारिक स्रोत',
      glossary: 'त्रुटि व शब्दावली',
    },
    intakeHeading: 'अधिकार-क्षेत्र और किरायेदारी विवरण',
    officialBadge: 'आधिकारिक संदर्भ',
    unverifiedBadge: 'असत्यापित उपयोगकर्ता स्थानीय रिकॉर्ड',
    illustrativeBadge: 'उदाहरण के लिए सीमा-स्थिति',
    derivedBadge: 'व्युत्पन्न सूचनात्मक मार्गदर्शन',
    copyBriefBtn: 'संपादित तैयारी सारांश कॉपी करें',
    briefCopied: 'व्यक्तिगत विवरण रहित तैयारी सारांश कॉपी किया गया।',
  },
};

export function getCopy(lang = 'en') {
  return UI_COPY[lang] || UI_COPY.en;
}

export const GLOSSARY_TERMS = [
  {
    id: 'mta-2021',
    term: 'Model Tenancy Act, 2021 (MTA)',
    hindi: 'मॉडल किरायेदारी अधिनियम, 2021',
    definition:
      'Central model framework circulated by MoHUA. Because land and urban development are State subjects, it applies only where a State/UT adopts or enacts aligned legislation (for example, UP 2021, Assam 2021, or TN 2017/AP 2017 predecessors).',
  },
  {
    id: 'rent-authority',
    term: 'Rent Authority',
    hindi: 'किराया प्राधिकरण',
    definition:
      'Statutory administrative officer designated under MTA-aligned State tenancy laws to receive written tenancy intimations, handle deposit/essential-service complaints, and fix interim relief.',
  },
  {
    id: 'rent-court',
    term: 'Rent Court / Small Causes Court',
    hindi: 'किराया न्यायालय / लघु वाद न्यायालय',
    definition:
      'Specialized court handling tenancy disputes, recovery of possession, or appeals from Rent Authority orders depending on the State statute (e.g., Small Causes Court in parts of Maharashtra).',
  },
  {
    id: 'rent-tribunal',
    term: 'Rent Tribunal',
    hindi: 'किराया न्यायाधिकरण',
    definition:
      'Appellate quasi-judicial body above the Rent Court under modern State tenancy laws, hearing appeals against Rent Court orders.',
  },
  {
    id: 'leave-and-license',
    term: 'Leave & License Agreement',
    hindi: 'लीव एंड लाइसेंस समझौता',
    definition:
      'Common residential arrangement in Maharashtra (Section 24 of MRC Act, 1999) granting permissive occupation without creating traditional permanent tenancy rights.',
  },
  {
    id: 'sub-registrar',
    term: 'Sub-Registrar / Stamp Office',
    hindi: 'उप-पंजीयक / स्टाम्प कार्यालय',
    definition:
      'State registration department handling stamp duty, e-stamping, and formal registration of lease or leave-and-license agreements (e.g., Kaveri in Karnataka, IGR in Maharashtra).',
  },
  {
    id: 'essential-services',
    term: 'Essential Services Cut-off',
    hindi: 'आवश्यक सेवाएँ बाधित करना',
    definition:
      'Withholding water, electricity, sanitation, lift, or access to force eviction. Most Indian tenancy statutes prohibit unilateral disconnection without due process.',
  },
  {
    id: 'e-jagriti',
    term: 'e-Jagriti & NCH 1915',
    hindi: 'ई-जागृति एवं राष्ट्रीय उपभोक्ता हेल्पलाइन 1915',
    definition:
      'Department of Consumer Affairs unified online platform (integrating e-Daakhil) for consumer disputes involving deficient paid services such as broker/platform/PG service contracts—not ordinarily private landlord-tenant title/rent disputes.',
  },
  {
    id: 'dlsa-nalsa',
    term: 'DLSA / SLSA / NALSA Legal Aid',
    hindi: 'निःशुल्क विधिक सहायता (DLSA / SLSA / NALSA)',
    definition:
      'Public legal services authorities providing free legal advice, Lok Adalat mediation, and representation to eligible citizens under Section 12 of the Legal Services Authorities Act, 1987.',
  },
  {
    id: 'police-112',
    term: 'Emergency 112 / Local Police',
    hindi: 'आपातकालीन 112 / स्थानीय पुलिस',
    definition:
      'Immediate safety channel for illegal forcible lockout, threats, trespass, or physical harm. Police do not adjudicate civil rent amounts or contract interpretation.',
  },
  {
    id: 'official-vs-local',
    term: 'Official Record vs. User-Submitted Report',
    hindi: 'आधिकारिक रिकॉर्ड बनाम उपयोगकर्ता रिपोर्ट',
    definition:
      'Official records come from statutes, gazettes, registered agreements, or signed authority orders. Notes, screenshots, and tracker entries entered in this tool are unverified local records.',
  },
  {
    id: 'stale-source',
    term: 'Stale / Conflicting Source State',
    hindi: 'पुराना / विरोधाभासी स्रोत स्थिति',
    definition:
      'Sources older than 180 days from verification date are flagged stale. Conflicting rules occur when municipal guidance, older rent-control laws, and newer tenancy acts overlap without local clarification.',
  },
];
