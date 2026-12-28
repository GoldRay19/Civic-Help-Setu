/**
 * Plain-language English (en) and Hindi (hi) UI strings plus a procurement
 * transparency glossary for issue #6950.
 */

export const GLOSSARY = Object.freeze([
  {
    term: 'NIT',
    meaning: 'Notice Inviting Tender — the formal public announcement specifying scope, eligibility, estimated value, and bidding deadline.',
  },
  {
    term: 'BOQ',
    meaning: 'Bill of Quantities — itemized schedule of work/goods quantities and unit descriptions used to compare bidder prices.',
  },
  {
    term: 'Corrigendum',
    meaning: 'An official amendment changing specifications, eligibility rules, BOQ, or deadlines after the NIT is published.',
  },
  {
    term: 'L1 / QCBS',
    meaning: 'L1 means Lowest Evaluated Responsive Bid (price-first). QCBS (Quality and Cost Based Selection) weights both technical quality and price.',
  },
  {
    term: 'AOC',
    meaning: 'Award of Contract — public summary published after contract award naming the awarded entity, contract value, and duration.',
  },
  {
    term: 'LoA',
    meaning: 'Letter of Acceptance — written notice confirming acceptance of a winning bid before signing the final contract agreement.',
  },
  {
    term: 'EMD / PBG',
    meaning: 'Earnest Money Deposit (bid security) and Performance Bank Guarantee (security held to ensure contract completion).',
  },
  {
    term: 'EOT / Variation',
    meaning: 'Extension of Time (revised completion deadline) and Variation Order (approved change in scope, quantities, or cost).',
  },
  {
    term: 'GFR 2017',
    meaning: 'General Financial Rules — the Government of India baseline rules governing central public procurement and financial accountability.',
  },
  {
    term: 'PIO / First Appeal',
    meaning: 'Public Information Officer who handles RTI Section 6(1) requests, and the senior officer handling Section 19(1) appeals within 30 days.',
  },
  {
    term: 'PIDPI',
    meaning: 'Public Interest Disclosure and Protection of Informers — CVC channel for confidential corruption complaints filed following strict postal rules.',
  },
  {
    term: 'CPSE',
    meaning: 'Central Public Sector Enterprise — government-owned company governed by Union procurement, CVC, and CAG oversight.',
  },
]);

export const COPY = Object.freeze({
  en: {
    eyebrow: 'Transparency & Citizen Navigation Guide',
    badge: 'Information Aid Only',
    title: 'Public Procurement Contract Award Transparency & Citizen Query Tool',
    subtitle:
      'Find the right procurement authority across central, state, district, and local bodies, inspect official source freshness, prepare privacy-safe document checklists, and draft non-transmitted citizen or RTI queries.',
    skipLink: 'Skip to main workspace',
    scopeHeading: 'Not a government service or legal determination',
    scopeBody:
      'Civic Help Setu is strictly an information and navigation aid. It does not publish official awards, approve or cancel tenders, adjudicate procurement disputes, guarantee outcomes, or dispatch emergency services. For active public-safety hazards at a work site, call 112 immediately.',
    offlineNotice:
      'You appear to be offline. Official government portals cannot be opened live right now, but this guide, cached source metadata, checklists, and local drafts continue to work offline in your browser.',
    languageLabel: 'Language',
    compactLabel: 'Compact / Print view',
    offlineSimLabel: 'Simulate offline view',
    tabs: {
      pathway: '1. Authority & Pathway',
      stages: '2. Stages & Checklist',
      sources: '3. Official Sources',
      notebook: '4. Local Query Notebook',
      escalation: '5. Safe Escalation & Glossary',
    },
    buttons: {
      saveEntry: 'Save Redacted Query Entry Locally',
      exportJson: 'Export JSON',
      exportCsv: 'Export CSV',
      exportTxt: 'Export Query Draft (TXT)',
      clearAll: 'Clear Local Data',
      prepareCorrection: 'Prepare Redacted Correction Draft',
      loadSample: 'Load Illustrative Samples',
      print: 'Print Checklist / Draft',
    },
  },
  hi: {
    eyebrow: 'पारदर्शिता एवं नागरिक मार्गदर्शन',
    badge: 'केवल सूचना सहायता',
    title: 'सार्वजनिक खरीद अनुबंध आवंटन पारदर्शिता और नागरिक प्रश्न उपकरण',
    subtitle:
      'केंद्र, राज्य, जिला और स्थानीय निकायों में सही खरीद प्राधिकरण पहचानें, आधिकारिक स्रोतों की अद्यतन स्थिति देखें, गोपनीयता-सुरक्षित दस्तावेज़ सूची तैयार करें और केवल ब्राउज़र में सुरक्षित RTI/नागरिक प्रश्न ड्राफ्ट बनाएं।',
    skipLink: 'मुख्य कार्यक्षेत्र पर जाएं',
    scopeHeading: 'यह सरकारी सेवा या कानूनी निर्णय नहीं है',
    scopeBody:
      'Civic Help Setu केवल सूचना और मार्गदर्शन का माध्यम है। यह आधिकारिक अनुबंध आवंटन प्रकाशित नहीं करता, निविदा स्वीकृत/रद्द नहीं करता, कानूनी निर्णय नहीं देता, परिणाम की गारंटी नहीं देता और आपातकालीन सेवा नहीं है। कार्यस्थल पर तत्काल खतरे की स्थिति में तुरंत 112 पर कॉल करें।',
    offlineNotice:
      'आप अभी ऑफ़लाइन प्रतीत होते हैं। सरकारी पोर्टल अभी लाइव नहीं खुलेंगे, लेकिन यह गाइड, स्रोत विवरण, चेकलिस्ट और स्थानीय ड्राफ्ट आपके ब्राउज़र में ऑफ़लाइन काम करते रहेंगे।',
    languageLabel: 'भाषा',
    compactLabel: 'संक्षिप्त / प्रिंट दृश्य',
    offlineSimLabel: 'ऑफ़लाइन दृश्य परीक्षण',
    tabs: {
      pathway: '1. प्राधिकरण और मार्ग',
      stages: '2. चरण और चेकलिस्ट',
      sources: '3. आधिकारिक स्रोत',
      notebook: '4. स्थानीय प्रश्न नोटबुक',
      escalation: '5. सुरक्षित शिकायत और शब्दावली',
    },
    buttons: {
      saveEntry: 'संपादित प्रश्न प्रविष्टि स्थानीय रूप से सहेजें',
      exportJson: 'JSON निर्यात',
      exportCsv: 'CSV निर्यात',
      exportTxt: 'प्रश्न ड्राफ्ट (TXT)',
      clearAll: 'स्थानीय डेटा हटाएं',
      prepareCorrection: 'संशोधित सुधार ड्राफ्ट तैयार करें',
      loadSample: 'उदाहरण प्रविष्टियां जोड़ें',
      print: 'चेकलिस्ट / ड्राफ्ट प्रिंट करें',
    },
  },
});
