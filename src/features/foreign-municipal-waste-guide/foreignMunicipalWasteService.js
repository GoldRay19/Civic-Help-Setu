export const WASTE_REVIEWED_AT = '2026-12-28';

export const WASTE_CATEGORIES = Object.freeze([
  { id: 'household', label: 'Household garbage' },
  { id: 'recycling', label: 'Recycling and packaging' },
  { id: 'organics', label: 'Food and garden waste' },
  { id: 'bulky', label: 'Bulky items and furniture' },
  { id: 'hazardous', label: 'Household hazardous waste' },
  { id: 'electronics', label: 'Electronics and batteries' },
  { id: 'construction', label: 'Renovation and construction debris' },
  { id: 'missed-pickup', label: 'Missed collection or overflowing bins' },
  { id: 'illegal-dumping', label: 'Illegal dumping and public litter' },
]);

export const WASTE_DESTINATIONS = Object.freeze([
  { id: 'toronto-ca', city: 'Toronto', country: 'Canada', jurisdiction: 'City of Toronto, Ontario' },
  { id: 'new-york-us', city: 'New York City', country: 'United States', jurisdiction: 'New York City, New York' },
]);

export const WASTE_SERVICES = Object.freeze([
  {
    id: 'toronto-household',
    destinationId: 'toronto-ca',
    provider: 'City of Toronto — Solid Waste Management Services',
    category: ['household', 'organics', 'bulky', 'hazardous', 'electronics', 'construction', 'missed-pickup'],
    service: 'Household collection, waste sorting, depots and service requests',
    authorityType: 'official-municipal',
    sourceUrl: 'https://www.toronto.ca/services-payments/recycling-organics-garbage/',
    jurisdiction: 'Toronto municipal service area, Ontario, Canada',
    lastVerified: '2026-12-28',
    verificationNote: 'Official City service pages located during directory preparation. Confirm address-specific rules and service responsibility before using.',
    officialGuidance: [
      'The City provides separate guidance for houses, apartments / multi-unit buildings, non-residential properties and drop-off depots.',
      'The City states that residential recycling collection responsibility moved to Circular Materials from January 1, 2026. Confirm current recycling collection instructions with Circular Materials.',
      'The City directs residents to Waste Wizard and collection schedule resources to determine how individual items should be sorted.',
    ],
    generalGuidance: [
      'Collection responsibilities can differ between a single-family home, apartment building, condominium and commercial property.',
      'Do not place batteries, chemicals, electronics, construction debris or other special items in ordinary garbage unless the current official item guidance expressly allows it.',
    ],
    checklist: [
      'Identify whether the address is a house, apartment / condo or non-residential property.',
      'Use the City Waste Wizard to check the exact item and current set-out instructions.',
      'For residential recycling, check the current Circular Materials service instructions because collection responsibility changed in 2026.',
      'Confirm the collection day, set-out time, bin type, bag / tag rule and holiday changes for the address.',
      'For bulky, hazardous, electronic or construction items, check the accepted-item and drop-off depot rules before transport.',
      'For a missed collection, use the official service request route and retain the reference number privately.',
    ],
    nextSteps: [
      { label: 'Open City garbage, organics and recycling guide', url: 'https://www.toronto.ca/services-payments/recycling-organics-garbage/' },
      { label: 'Open Toronto Waste Wizard', url: 'https://www.toronto.ca/services-payments/recycling-organics-garbage/waste-wizard/' },
      { label: 'Check drop-off depot accepted items', url: 'https://www.toronto.ca/services-payments/recycling-organics-garbage/drop-off-depots/accepted-items/' },
      { label: 'Report waste and litter issues to Toronto 311', url: 'https://www.toronto.ca/home/311-toronto-at-your-service/waste-and-litter/' },
      { label: 'Check Circular Materials Toronto recycling service', url: 'https://www.circularmaterials.ca/toronto/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Collection schedules, holiday changes, recycling-provider responsibility, accepted items, fees and depot access can change.',
    importantChange: 'Toronto residential recycling collection moved to Circular Materials on January 1, 2026. Do not rely on older City blue-bin instructions for the current residential service.',
  },
  {
    id: 'toronto-bulky',
    destinationId: 'toronto-ca',
    provider: 'City of Toronto — Oversized and Metal Items',
    category: ['bulky', 'missed-pickup'],
    service: 'Oversized furniture, metal items and missed collection guidance',
    authorityType: 'official-municipal',
    sourceUrl: 'https://www.toronto.ca/services-payments/recycling-organics-garbage/houses/oversized-metal-items/',
    jurisdiction: 'Toronto municipal service area, Ontario, Canada',
    lastVerified: '2026-12-28',
    verificationNote: 'Official municipal service page located during directory preparation. Check property type, collection day and current annual fee details.',
    officialGuidance: [
      'The City describes curbside collection of accepted oversized items on the regular garbage collection day for eligible properties.',
      'The City states that an annual oversized-item fee applies to each house and multi-residential unit, whether or not the service is used.',
      'The City provides instructions for item placement and reporting a missed oversized-item collection.',
    ],
    generalGuidance: [
      'Confirm whether the property manager or municipal service is responsible for collection at a multi-unit address.',
      'Do not leave items on the sidewalk until the current local set-out window is confirmed.',
    ],
    checklist: [
      'Check whether the item appears on the City accepted oversized-item list.',
      'Confirm the address-specific garbage collection day and placement rules.',
      'Check whether the annual service fee or another property-specific charge applies.',
      'Keep public sidewalks, accessible routes and fire exits clear.',
      'If collection is missed, use the City reporting link and retain the service reference.',
    ],
    nextSteps: [
      { label: 'Read oversized and metal item rules', url: 'https://www.toronto.ca/services-payments/recycling-organics-garbage/houses/oversized-metal-items/' },
      { label: 'Report missed collection', url: 'https://www.toronto.ca/home/311-toronto-at-your-service/waste-and-litter/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Accepted items, service charges and collection-day instructions may change.',
    importantChange: 'A service fee and eligibility rules apply; do not assume a free appointment-based collection service.',
  },
  {
    id: 'nyc-residential',
    destinationId: 'new-york-us',
    provider: 'NYC Department of Sanitation (DSNY)',
    category: ['household', 'recycling', 'organics', 'electronics', 'bulky', 'hazardous'],
    service: 'Residential trash, recycling, compost and special-item disposal',
    authorityType: 'official-municipal',
    sourceUrl: 'https://www.nyc.gov/site/dsny/collection/residents.page',
    jurisdiction: 'New York City, New York, United States',
    lastVerified: '2026-12-28',
    verificationNote: 'Official NYC Department of Sanitation pages located during directory preparation. Confirm current building-specific rules and set-out windows.',
    officialGuidance: [
      'DSNY describes weekly curbside collection for NYC residents and separate set-out instructions for trash, recycling and composting.',
      'The current residential page distinguishes container and bag rules by building size and material stream.',
      'DSNY publishes special disposal instructions for large items, electronics and other regulated household waste.',
    ],
    generalGuidance: [
      'Building owners, supers and residents may have different responsibilities for storage areas and set-out.',
      'The local sanitation district and building type can affect the practical collection process.',
    ],
    checklist: [
      'Confirm the building unit count and whether the building has a designated waste storage area.',
      'Check the DSNY collection page for the current trash, recycling and compost set-out time.',
      'Use the current recycling guide to separate materials correctly and avoid contamination.',
      'Check special-item rules for mattresses, appliances, electronics, tires and construction debris.',
      'Use the official missed-collection or 311 route if the scheduled pickup is not completed.',
    ],
    nextSteps: [
      { label: 'Read DSNY collection services for residents', url: 'https://www.nyc.gov/site/dsny/collection/residents.page' },
      { label: 'Read DSNY recycling rules', url: 'https://www.nyc.gov/site/dsny/collection/residents/recycling.page' },
      { label: 'Read large and bulky item rules', url: 'https://www.nyc.gov/site/dsny/collection/get-rid-of/large-items.page' },
      { label: 'Find NYC 311 sanitation services', url: 'https://portal.311.nyc.gov/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Set-out windows, holiday schedules, recycling rules and special-item requirements can change.',
    importantChange: 'The NYC residential set-out rules are material- and building-specific. Check the current DSNY page instead of applying one rule to every property.',
  },
  {
    id: 'nyc-bulk',
    destinationId: 'new-york-us',
    provider: 'NYC Department of Sanitation — Large Items',
    category: ['bulky', 'electronics', 'construction', 'hazardous'],
    service: 'Large item collection and special disposal routes',
    authorityType: 'official-municipal',
    sourceUrl: 'https://www.nyc.gov/site/dsny/collection/get-rid-of/large-items.page',
    jurisdiction: 'New York City, New York, United States',
    lastVerified: '2026-12-28',
    verificationNote: 'Official DSNY large-item page located during directory preparation. Re-check item-specific instructions before set-out.',
    officialGuidance: [
      'DSNY describes free curbside removal for eligible large items and says pickup appointments are no longer offered.',
      'The City separates metal and rigid plastic items from other non-recyclable large items for set-out.',
      'Air conditioners, refrigerators, electronics, mattresses, construction debris and other special items have additional rules.',
    ],
    generalGuidance: [
      'Do not assume every appliance or bulky item follows ordinary trash collection.',
      'Check whether an item needs a special set-out, advance preparation or a separate drop-off channel.',
    ],
    checklist: [
      'Check the DSNY item-specific rules before moving the item to the curb.',
      'Confirm whether the item is recyclable, ordinary trash or a special-disposal item.',
      'Follow the current collection-day and set-out window for the correct waste stream.',
      'Do not book a pickup appointment unless the official service page says appointments are available.',
      'For a missed pickup, report through the official 311 / DSNY channel.',
    ],
    nextSteps: [
      { label: 'Read DSNY large-item rules', url: 'https://www.nyc.gov/site/dsny/collection/get-rid-of/large-items.page' },
      { label: 'Open NYC 311', url: 'https://portal.311.nyc.gov/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'The City may change item-specific disposal, collection and appointment procedures.',
    importantChange: 'DSNY currently states that large-item pickup appointments are no longer offered. Follow the published curbside instructions instead.',
  },
  {
    id: 'nyc-report',
    destinationId: 'new-york-us',
    provider: 'NYC 311 and Department of Sanitation',
    category: ['missed-pickup', 'illegal-dumping'],
    service: 'Report missed collection, waste complaints and illegal dumping',
    authorityType: 'official-government',
    sourceUrl: 'https://portal.311.nyc.gov/',
    jurisdiction: 'New York City, New York, United States',
    lastVerified: '2026-12-28',
    verificationNote: 'Official city service portal located during directory preparation. Complaint categories and evidence requirements may vary.',
    officialGuidance: [
      'NYC 311 provides official service request routes for sanitation complaints and missed collection.',
      'The Department of Sanitation is responsible for municipal collection and street-cleaning functions; report routing depends on the issue type.',
    ],
    generalGuidance: [
      'Provide a precise public location and a neutral description only through the official reporting form.',
      'Do not confront a person suspected of illegal dumping or enter a hazardous area to gather evidence.',
    ],
    checklist: [
      'Choose the closest official 311 complaint category for the issue.',
      'Record the public location, date and a factual description of the waste or missed service.',
      'Attach photographs only if safe and permitted by the official portal; avoid capturing unnecessary faces, number plates or private property.',
      'Submit through NYC 311 and keep the service request number privately.',
      'Use emergency services for immediate danger, fire, injury or hazardous exposure rather than a routine sanitation complaint.',
    ],
    nextSteps: [
      { label: 'Open NYC 311 service portal', url: 'https://portal.311.nyc.gov/' },
      { label: 'Read DSNY responsibilities', url: 'https://www.nyc.gov/site/dsny/about/about-dsny.page' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Complaint routing, evidence requirements and response procedures may change.',
    importantChange: 'A routine sanitation report is not an emergency response service.',
  },
]);

export function getWasteDestination(id) {
  return WASTE_DESTINATIONS.find((item) => item.id === id) || null;
}

export function getWasteService(id) {
  return WASTE_SERVICES.find((item) => item.id === id) || null;
}

export function filterWasteServices({ destinationId = 'all', category = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return WASTE_SERVICES.filter((service) => {
    const destinationMatch = destinationId === 'all' || service.destinationId === destinationId;
    const categoryMatch = category === 'all' || service.category.includes(category);
    const text = [service.provider, service.service, service.jurisdiction, service.importantChange].join(' ').toLowerCase();
    return destinationMatch && categoryMatch && (!needle || text.includes(needle));
  });
}

export function getWasteSourceFreshness(service, today = WASTE_REVIEWED_AT) {
  if (!service?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(service.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check current municipal instructions' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function validateWasteFilters(filters) {
  const errors = [];
  if (filters.destinationId !== 'all' && !getWasteDestination(filters.destinationId)) errors.push('Select a listed destination.');
  if (filters.category !== 'all' && !WASTE_CATEGORIES.some((item) => item.id === filters.category)) errors.push('Select a supported waste category.');
  return { ok: errors.length === 0, errors };
}

export function getWasteEmptyState(filters) {
  if (filters.destinationId !== 'all' && !getWasteDestination(filters.destinationId)) {
    return { title: 'Destination not listed', message: 'Use the local municipal authority website to find the current waste provider.' };
  }
  return { title: 'No matching waste service found', message: 'Try another category or clear filters. A missing listing does not mean that a collection or recycling service is unavailable.' };
}

export function getWasteLoadingState() {
  return { title: 'Loading municipal service guide', message: 'Preparing official waste, recycling and reporting routes.' };
}

export function getWasteErrorState(message) {
  return { title: 'Municipal guide unavailable', message: message || 'Try again or use the official municipal source links.' };
}

export function getWastePrivacyNotice() {
  return 'Do not enter passport numbers, immigration details, account passwords, payment credentials, home access codes or personal identity documents. Submit location and contact details only through the official municipal reporting portal when required.';
}

export function getWasteEvidenceChecklist() {
  return [
    'Confirm the correct municipal authority and service area for the property.',
    'Identify the waste category and check the current official item-specific rule.',
    'Record the collection date and the public service location without adding unnecessary personal details.',
    'If reporting a missed collection, keep the municipal service request reference privately.',
    'If safe and permitted, take a factual photograph without capturing bystanders or unrelated private information.',
    'Do not touch unknown chemicals, sharps, batteries or hazardous waste; use the official specialist disposal route.',
  ];
}

export function createWasteReportNote(input, idFactory = () => 'waste-note-' + Date.now().toString(36)) {
  const service = getWasteService(input?.serviceId);
  if (!service) return { ok: false, errors: ['Choose a listed municipal service.'] };
  if (!String(input?.issue || '').trim()) return { ok: false, errors: ['Describe the service issue without personal information.'] };
  if (String(input.issue).length > 240) return { ok: false, errors: ['Keep the note under 240 characters.'] };
  if (/\b\d{10,17}\b|\b\d{12}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input.issue)) {
    return { ok: false, errors: ['Remove identity numbers and contact details from the note.'] };
  }
  return { ok: true, record: { id: idFactory(), serviceId: service.id, issue: input.issue.trim(), createdAt: new Date().toISOString(), status: 'private-draft-not-submitted' } };
}

export const WASTE_GENERAL_SOURCES = Object.freeze([
  { id: 'toronto-311', title: 'City of Toronto Waste and Litter service', url: 'https://www.toronto.ca/home/311-toronto-at-your-service/waste-and-litter/', jurisdiction: 'Toronto, Canada' },
  { id: 'nyc-311', title: 'NYC 311', url: 'https://portal.311.nyc.gov/', jurisdiction: 'New York City, USA' },
  { id: 'dsny', title: 'NYC Department of Sanitation', url: 'https://www.nyc.gov/site/dsny/index.page', jurisdiction: 'New York City, USA' },
]);
