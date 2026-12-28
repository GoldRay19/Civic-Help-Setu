export const RECALL_DIRECTORY_REVIEWED_AT = '2026-12-28';

export const PRODUCT_CATEGORIES = Object.freeze([
  { id: 'general-consumer', label: 'General consumer products' },
  { id: 'food', label: 'Food and beverages' },
  { id: 'health-products', label: 'Medicines and health products' },
  { id: 'medical-devices', label: 'Medical devices' },
  { id: 'vehicles', label: 'Vehicles and equipment' },
  { id: 'electrical', label: 'Electrical and household appliances' },
  { id: 'children', label: 'Children’s products and toys' },
  { id: 'other', label: 'Other product category' },
]);

export const RECALL_REGIONS = Object.freeze([
  { id: 'us', label: 'United States' },
  { id: 'canada', label: 'Canada' },
  { id: 'uk', label: 'United Kingdom' },
  { id: 'eu', label: 'European Union' },
  { id: 'australia', label: 'Australia' },
  { id: 'singapore', label: 'Singapore' },
  { id: 'global', label: 'International / cross-region' },
  { id: 'india', label: 'India — buyer reporting and domestic checks' },
]);

export const RECALL_SOURCES = Object.freeze([
  {
    id: 'us-cpsc',
    region: 'us',
    authority: 'U.S. Consumer Product Safety Commission (CPSC)',
    title: 'CPSC Recalls and Product Safety Warnings',
    url: 'https://www.cpsc.gov/Recalls',
    categories: ['general-consumer', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'CPSC covers many consumer products used in homes, schools, sports and recreation. Its recall page supports searches and filters and links to unsafe-product reporting.',
    searchTips: 'Search brand, exact product name, model number, product code, manufacturer and recall date. Compare product photos and affected model / lot ranges.',
    nextSteps: 'Follow the recall notice remedy and stop using the affected product as instructed. CPSC says recall remedy details can change.',
    reportUrl: 'https://www.saferproducts.gov/',
    timeSensitive: true,
    timeSensitiveReason: 'CPSC says recall data updates weekly and remedy availability may change daily.',
  },
  {
    id: 'us-fda',
    region: 'us',
    authority: 'U.S. Food and Drug Administration (FDA)',
    title: 'FDA Recalls, Market Withdrawals and Safety Alerts',
    url: 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts',
    categories: ['food', 'health-products', 'medical-devices'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'FDA publishes public notices for certain FDA-regulated product recalls, market withdrawals and safety alerts. The page states that not all recalls are necessarily posted there.',
    searchTips: 'Search the product name, manufacturer, active ingredient, device model, lot / batch, package size and notice date. Check the FDA archive for older notices.',
    nextSteps: 'Follow the exact FDA and manufacturer notice. For medicines or medical devices, ask a qualified healthcare professional about safe next steps rather than changing treatment based only on a search result.',
    reportUrl: 'https://www.fda.gov/safety/report-problem-fda',
    timeSensitive: true,
    timeSensitiveReason: 'Recall notices may be updated and archived; product-specific safety advice can change.',
  },
  {
    id: 'us-nhtsa',
    region: 'us',
    authority: 'U.S. National Highway Traffic Safety Administration (NHTSA)',
    title: 'NHTSA Vehicle, Tire and Equipment Recalls',
    url: 'https://www.nhtsa.gov/recalls',
    categories: ['vehicles'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'NHTSA provides vehicle safety recall lookup resources for vehicles, tires, car seats and related equipment.',
    searchTips: 'For a vehicle, use the 17-character VIN in the official NHTSA lookup. For a child car seat, tire or equipment item, use the manufacturer and model identifiers where supported.',
    nextSteps: 'Follow the manufacturer / NHTSA remedy instructions and contact an authorised dealer where required. A VIN lookup result may not cover every product type.',
    reportUrl: 'https://www.nhtsa.gov/report-a-safety-problem',
    timeSensitive: true,
    timeSensitiveReason: 'Vehicle and equipment recall information and remedy status may be updated.',
  },
  {
    id: 'canada-health',
    region: 'canada',
    authority: 'Health Canada',
    title: 'Recalls and Safety Alerts Database',
    url: 'https://recalls-rappels.canada.ca/en',
    categories: ['general-consumer', 'food', 'health-products', 'medical-devices', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'Health Canada provides a searchable database of recalls, advisories and safety alerts across consumer products, food, health products and vehicles.',
    searchTips: 'Search product name, brand, model, lot / batch, manufacturer and alert date. Check the product category and affected distribution information.',
    nextSteps: 'Read the complete alert, including hazard, affected units, geographic distribution and remedy. Do not assume a Canadian alert applies to every version sold in another country.',
    reportUrl: 'https://www.canada.ca/en/health-canada/services/consumer-product-safety/report-incident.html',
    timeSensitive: true,
    timeSensitiveReason: 'The database is updated as new recalls and alerts are published.',
  },
  {
    id: 'uk-opss',
    region: 'uk',
    authority: 'UK Office for Product Safety and Standards (OPSS)',
    title: 'UK Product Safety Alerts, Reports and Recalls',
    url: 'https://www.gov.uk/product-safety-alerts-reports-recalls',
    categories: ['general-consumer', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'UK Government publishes product safety alerts, reports and recalls issued by the Office for Product Safety and Standards.',
    searchTips: 'Search the product, brand, model, alert date and risk type. Check whether the notice is an alert, safety report or recall and which products / batches are affected.',
    nextSteps: 'Follow the official notice and contact the named responsible business using independently verified contact details.',
    reportUrl: 'https://www.gov.uk/guidance/consumer-product-safety-report-an-unsafe-product',
    timeSensitive: true,
    timeSensitiveReason: 'New alerts and corrective actions may be published after the original notice.',
  },
  {
    id: 'eu-safety-gate',
    region: 'eu',
    authority: 'European Commission',
    title: 'Safety Gate — dangerous non-food products',
    url: 'https://ec.europa.eu/safety-gate-alerts/screen/search',
    categories: ['general-consumer', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'official-regional-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'Safety Gate is the EU rapid alert system for dangerous non-food products and safety measures reported by participating authorities.',
    searchTips: 'Search product description, brand, risk type, reporting country and alert date. Confirm the measure and product identifiers in the full alert.',
    nextSteps: 'Check the alerting country and the measures listed. An EU alert may not describe every product variant or distribution channel outside the EU.',
    reportUrl: 'https://commission.europa.eu/business-economy-euro/product-safety-and-requirements/product-safety/consumer-product-safety_en',
    timeSensitive: true,
    timeSensitiveReason: 'Safety Gate alerts and national follow-up measures can change as authorities investigate.',
  },
  {
    id: 'australia-accc',
    region: 'australia',
    authority: 'Australian Competition and Consumer Commission (ACCC)',
    title: 'Product Safety Australia — recalls and safety alerts',
    url: 'https://www.productsafety.gov.au/recalls',
    categories: ['general-consumer', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'The Australian product safety portal provides consumer product recall and safety information from the ACCC and other responsible regulators.',
    searchTips: 'Search product name, brand, model, supplier, hazard and recall date. Check affected serial / batch ranges and the remedy instructions.',
    nextSteps: 'Follow the listed remedy and contact the supplier using the contact details in the official notice.',
    reportUrl: 'https://www.productsafety.gov.au/report-an-unsafe-product',
    timeSensitive: true,
    timeSensitiveReason: 'Recall and remedy notices may be updated after publication.',
  },
  {
    id: 'singapore-cpso',
    region: 'singapore',
    authority: 'Consumer Product Safety Office (CPSO), Singapore',
    title: 'International Product Recalls directory',
    url: 'https://www.consumerproductsafety.gov.sg/consumers/international-product-recalls/',
    categories: ['general-consumer', 'electrical', 'children', 'other'],
    authorityType: 'official-government-regulator',
    lastVerified: '2026-12-28',
    officialScope: 'CPSO provides a curated directory of links to overseas product recall databases, including the US, EU, Australia and Canada.',
    searchTips: 'Use this as a discovery directory, then search the original issuing regulator database and read its complete notice.',
    nextSteps: 'Do not treat a link directory as a recall notice. Confirm the product and remedy with the original authority and manufacturer.',
    reportUrl: 'https://www.consumerproductsafety.gov.sg/consumers/report-unsafe-products/',
    timeSensitive: true,
    timeSensitiveReason: 'The directory and linked regulator portals may be updated.',
  },
  {
    id: 'oecd-global',
    region: 'global',
    authority: 'Organisation for Economic Co-operation and Development (OECD)',
    title: 'Global Recalls Portal',
    url: 'https://globalrecalls.oecd.org/',
    categories: ['general-consumer', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'international-organisation',
    lastVerified: '2026-12-28',
    officialScope: 'The OECD Global Recalls Portal aggregates product recall information from participating authorities and jurisdictions.',
    searchTips: 'Use it as a cross-region discovery tool, then open the original national regulator notice to verify jurisdiction, product identifiers and remedy.',
    nextSteps: 'Confirm the original recall notice. Aggregated records may have different update timing or coverage from the issuing authority.',
    reportUrl: '',
    timeSensitive: true,
    timeSensitiveReason: 'Participating authority feeds and the original notice may be updated at different times.',
  },
  {
    id: 'india-nch',
    region: 'india',
    authority: 'Department of Consumer Affairs, Government of India',
    title: 'National Consumer Helpline',
    url: 'https://consumerhelpline.gov.in/',
    categories: ['general-consumer', 'food', 'health-products', 'electrical', 'children', 'vehicles', 'other'],
    authorityType: 'official-government',
    lastVerified: '2026-12-28',
    officialScope: 'The National Consumer Helpline is an Indian consumer grievance channel. It is not a foreign recall database; use it for consumer grievance guidance where an overseas product was purchased in India.',
    searchTips: 'Keep the Indian seller / marketplace, invoice, product listing and correspondence details ready for the official grievance process.',
    nextSteps: 'Check the relevant Indian regulator as well as the foreign recall notice. The helpline does not replace a product-specific safety alert or medical advice.',
    reportUrl: 'https://consumerhelpline.gov.in/',
    timeSensitive: true,
    timeSensitiveReason: 'Consumer grievance procedures and contact options can change.',
  },
]);

export function getRecallSource(id) {
  return RECALL_SOURCES.find((source) => source.id === id) || null;
}

export function filterRecallSources({ region = 'all', category = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return RECALL_SOURCES.filter((source) => {
    const regionMatches = region === 'all' || source.region === region;
    const categoryMatches = category === 'all' || source.categories.includes(category);
    const text = [source.authority, source.title, source.officialScope].join(' ').toLowerCase();
    return regionMatches && categoryMatches && (!needle || text.includes(needle));
  });
}

export function getRecallSourceFreshness(source, today = RECALL_DIRECTORY_REVIEWED_AT) {
  if (!source?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(source.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check source before use' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function validateRecallFilters(filters) {
  const errors = [];
  if (filters.region !== 'all' && !RECALL_REGIONS.some((item) => item.id === filters.region)) errors.push('Choose a listed region.');
  if (filters.category !== 'all' && !PRODUCT_CATEGORIES.some((item) => item.id === filters.category)) errors.push('Choose a supported product category.');
  return { ok: errors.length === 0, errors };
}

export function buildRecallSearchTerms(input) {
  const fields = [
    ['Product', input?.product],
    ['Brand / manufacturer', input?.brand],
    ['Model / product code', input?.model],
    ['Lot / batch / serial range', input?.lot],
  ];
  const parts = fields.filter(([, value]) => String(value || '').trim()).map(([label, value]) => label + ': ' + String(value).trim());
  if (!parts.length) return { ok: false, errors: ['Enter at least a product name, brand, model or lot identifier.'] };
  if (parts.some((part) => /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(part))) {
    return { ok: false, errors: ['Do not include email addresses or private account details in product search terms.'] };
  }
  return {
    ok: true,
    query: parts.join('\n'),
    keywords: parts.map((part) => part.split(': ')[1]).join(' '),
  };
}

export function getRecallComparisonChecklist() {
  return [
    'Match the exact brand, product name, model number, serial / lot / batch range and product photographs.',
    'Check the country where the product was sold and whether the notice applies to online or cross-border sales.',
    'Read the hazard description and stop-use instructions in the original authority notice.',
    'Check the notice date, updates, affected production dates and whether the remedy is still available.',
    'Contact the seller or manufacturer through independently verified official contact details.',
    'Keep the invoice, order record and product packaging privately in case the authority or seller requests proof.',
    'If the product caused injury or illness, seek appropriate medical advice and use the relevant official incident-reporting route.',
  ];
}

export function getRecallSafetyNotice() {
  return 'A recall search is not a safety certification. If a product appears to match an official recall, stop using it as instructed in the notice and contact the issuing authority or manufacturer. Do not rely on a marketplace listing or seller assurance alone.';
}

export function getRecallScopeNotice() {
  return 'This directory links to selected official recall databases. It does not run a live cross-country product search or confirm that a product is safe, recalled or eligible for a remedy.';
}

export function getRecallEmptyState() {
  return { title: 'No matching authority links found', message: 'Try another region or product category. No result here does not prove that a product is safe or has never been recalled.' };
}

export function getRecallEvidenceNotice() {
  return 'Keep the purchase invoice, product label, model / serial / lot code and official recall notice privately. Never publish personal order numbers, payment details or home address.';
}
