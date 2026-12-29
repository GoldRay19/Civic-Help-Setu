/**
 * Plain-language UI copy (English & Hindi) and municipal budget glossary (#6951).
 */

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
]);

export const UI_COPY = Object.freeze({
  en: {
    eyebrow: 'Civic Budget & Works Explorer',
    badge: 'Local-Only Guide',
    title: 'Municipal Budget, Ward Works and Expenditure Tracking Explorer',
    subtitle:
      'Identify the right authority across central, state, district, and local bodies, prepare privacy-safe records, understand budget-to-expenditure stages, verify source freshness, and find safe escalation options.',
    tabs: [
      { key: 'pathway', label: '1. Pathway & Authority' },
      { key: 'documents', label: '2. Checklist & Stages' },
      { key: 'sources', label: '3. Official Sources' },
      { key: 'tracker', label: '4. Local Tracker & Corrections' },
      { key: 'escalation', label: '5. Escalation & Glossary' },
    ],
    offlineNotice:
      'You are currently offline. Saved local notes, checklists, and bundled guidance remain available, but external government portals cannot be opened until you reconnect.',
    compactOn: 'Print-Friendly View',
    compactOff: 'Standard View',
    retryLabel: 'Retry loading',
    storageLocal: 'Storage: browser localStorage only (no backend upload).',
    storageMemory: 'Storage: temporary session memory (browser storage unavailable).',
  },
  hi: {
    eyebrow: 'नागरिक बजट और कार्य मार्गदर्शिका',
    badge: 'केवल स्थानीय मार्गदर्शिका',
    title: 'नगरपालिका बजट, वार्ड कार्य और व्यय ट्रैकिंग एक्सप्लोरर',
    subtitle:
      'केंद्र, राज्य, जिला और स्थानीय निकाय स्तर पर सही प्राधिकरण पहचानें, गोपनीयता-सुरक्षित दस्तावेज़ तैयार करें, बजट से व्यय तक के चरण समझें, स्रोत की ताज़गी जांचें और सुरक्षित शिकायत विकल्प खोजें।',
    tabs: [
      { key: 'pathway', label: '1. मार्ग और प्राधिकरण' },
      { key: 'documents', label: '2. चेकलिस्ट और चरण' },
      { key: 'sources', label: '3. आधिकारिक स्रोत' },
      { key: 'tracker', label: '4. स्थानीय ट्रैकर और सुधार' },
      { key: 'escalation', label: '5. एस्केलेशन और शब्दावली' },
    ],
    offlineNotice:
      'आप अभी ऑफ़लाइन हैं। सहेजे गए स्थानीय नोट्स और चेकलिस्ट उपलब्ध हैं, लेकिन बाहरी सरकारी पोर्टल इंटरनेट जुड़ने तक नहीं खुलेंगे।',
    compactOn: 'प्रिंट-अनुकूल दृश्य',
    compactOff: 'सामान्य दृश्य',
    retryLabel: 'पुनः प्रयास करें',
    storageLocal: 'स्टोरेज: केवल ब्राउज़र localStorage (कोई सर्वर अपलोड नहीं)।',
    storageMemory: 'स्टोरेज: अस्थायी सेशन मेमोरी (ब्राउज़र स्टोरेज अनुपलब्ध)।',
  },
});

export const BUDGET_GLOSSARY = Object.freeze([
  {
    term: 'Budget Estimate (BE)',
    definition: 'Planned spending approved before the financial year starts. It is a ceiling/plan — not money already spent.',
  },
  {
    term: 'Revised Estimate (RE)',
    definition: 'Updated mid-year estimate reflecting actual revenue, delayed works, or shifted priorities.',
  },
  {
    term: 'Actuals (Expenditure)',
    definition: 'Audited or posted cash expenditure paid against certified bills for a completed financial year.',
  },
  {
    term: 'CapEx vs. OpEx',
    definition: 'CapEx builds/upgrades durable assets (roads, drains, tanks). OpEx pays recurring operations (salaries, power, collection). Keep them separate when comparing.',
  },
  {
    term: 'Administrative Sanction (AS)',
    definition: 'Formal approval from the competent municipal body or commissioner to take up a proposed work and allocate funds.',
  },
  {
    term: 'Technical Sanction (TS)',
    definition: 'Engineering approval confirming drawings, specifications, and Bill of Quantities (BoQ) cost estimates.',
  },
  {
    term: 'Measurement Book (MB)',
    definition: 'Official engineering record of actual physical quantities executed on site, used as the legal basis for paying contractor bills.',
  },
  {
    term: 'Running Account (RA) Bill',
    definition: 'Interim payment released to a contractor for a completed portion of an ongoing work.',
  },
  {
    term: 'Defect Liability Period (DLP)',
    definition: 'Warranty period after completion during which the contractor must repair defects at their own cost.',
  },
  {
    term: 'Tied Grant & Utilization Certificate (UC)',
    definition: 'Ring-fenced funds restricted to specific sectors (e.g., water/sanitation). A UC certifies the grant was used for its intended purpose.',
  },
]);
