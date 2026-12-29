/**
 * @file translations.js
 * @description Bilingual (English & Hindi) UI copy and plain-language glossary for #7308.
 * Falls back cleanly to English for any untranslated key.
 */

export const UI_MESSAGES = Object.freeze({
  en: {
    eyebrow: 'Service Continuity & Offline Access',
    title: 'Government Service Portal Outage & Offline Application Alternatives',
    subtitle:
      'Find verified official offline counters, assisted service centres, helplines, and written/postal alternatives when government portals are inaccessible — with transparent source links, jurisdiction boundaries, last-verified dates, and expiry dates.',
    badge: 'Independent Reference — No Live Status Claimed',
    printSummary: 'Print Summary',
    refresh: 'Refresh',
    tabRoute: 'Find Alternatives',
    tabDirectory: 'Verified Directory',
    tabChecklist: 'Checklist & Notes',
    tabFollowUp: 'Follow-Up Steps',
    tabAdmin: 'Admin Maintenance',
    tabGlossary: 'Glossary',
    noLiveClaimTitle: 'No live portal monitoring or government affiliation',
    resetFilters: 'Reset filters',
    emptyTitle: 'No matching alternative channels found',
    emptyHint: 'Try clearing filters, changing State/UT, or enabling superseded history.',
    exportJson: 'Export JSON',
    exportCsv: 'Export CSV',
    userNoteLabel: 'User-entered note — NOT official case status',
  },
  hi: {
    eyebrow: 'सेवा निरंतरता एवं ऑफ़लाइन पहुँच',
    title: 'सरकारी सेवा पोर्टल आउटेज और ऑफ़लाइन आवेदन विकल्प निर्देशिका',
    subtitle:
      'सरकारी पोर्टल अनुपलब्ध होने पर सत्यापित ऑफ़लाइन काउंटर, सहायता केंद्र, हेल्पलाइन और लिखित/डाक विकल्प खोजें — आधिकारिक स्रोत लिंक, अधिकार क्षेत्र, अंतिम सत्यापन तिथि और समाप्ति तिथि के साथ।',
    badge: 'स्वतंत्र संदर्भ — कोई लाइव स्थिति दावा नहीं',
    printSummary: 'सारांश प्रिंट करें',
    refresh: 'रीफ़्रेश',
    tabRoute: 'विकल्प खोजें',
    tabDirectory: 'सत्यापित निर्देशिका',
    tabChecklist: 'चेकलिस्ट एवं नोट्स',
    tabFollowUp: 'फ़ॉलो-अप चरण',
    tabAdmin: 'प्रशासक रखरखाव',
    tabGlossary: 'शब्दावली',
    noLiveClaimTitle: 'कोई लाइव पोर्टल निगरानी या सरकारी संबद्धता नहीं',
    resetFilters: 'फ़िल्टर रीसेट करें',
    emptyTitle: 'कोई मेल खाने वाला वैकल्पिक माध्यम नहीं मिला',
    emptyHint: 'फ़िल्टर साफ़ करें, राज्य/केंद्र शासित प्रदेश बदलें, या पुराना इतिहास दिखाएँ।',
    exportJson: 'JSON निर्यात करें',
    exportCsv: 'CSV निर्यात करें',
    userNoteLabel: 'उपयोगकर्ता टिप्पणी — आधिकारिक स्थिति नहीं',
  },
});

export function getUiMessage(lang, key) {
  const bundle = UI_MESSAGES[lang] || UI_MESSAGES.en;
  return bundle[key] || UI_MESSAGES.en[key] || key;
}

export const PLAIN_LANGUAGE_GLOSSARY = Object.freeze([
  {
    term: 'Expiry Date (Record Validity)',
    meaning: 'The date by which a maintainer must re-verify an offline counter or fallback procedure against its official government source. Past this date, the entry is flagged Expired.',
  },
  {
    term: 'Last-Verified Date',
    meaning: 'The date a reviewer last checked the official .gov.in or .nic.in source URL. It does NOT represent live server uptime.',
  },
  {
    term: 'Jurisdiction Boundary',
    meaning: 'Whether a rule belongs to Central, State/UT, District, Municipal, or a Statutory Agency. Rules from one state or city do not automatically apply to another.',
  },
  {
    term: 'CSC / e-Sevai / Grama One / e-Mitra / BSK',
    meaning: 'Government-authorized assisted service centres where residents without internet or reliable devices can submit supported applications in person.',
  },
  {
    term: 'Acknowledgement Slip',
    meaning: 'A date-stamped receipt issued by an offline counter, assisted centre, or post office proving when you submitted your application. Keep the original safely offline.',
  },
  {
    term: 'Superseded Record',
    meaning: 'An older version preserved for transparency after an updated or corrected entry was published. History is never silently overwritten.',
  },
  {
    term: 'Conflicting Entry',
    meaning: 'Two active records for the same portal and jurisdiction showing differing instructions. Verify directly on the official portal before travelling.',
  },
  {
    term: 'CPGRAMS / RTS / RTI',
    meaning: 'Official grievance, Right to Services, and Right to Information channels for escalating prolonged outages or requesting written circulars on deadlines.',
  },
]);
