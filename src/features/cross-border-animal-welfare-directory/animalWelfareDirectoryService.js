export const ANIMAL_DIRECTORY_REVIEWED_AT = '2026-12-28';

export const ANIMAL_CASE_TYPES = Object.freeze([
  { id: 'lost-owned-pet', label: 'My pet is missing' },
  { id: 'found-pet', label: 'I found a pet' },
  { id: 'stray-dog', label: 'Loose or stray dog' },
  { id: 'injured-animal', label: 'Sick or injured animal' },
  { id: 'cruelty-neglect', label: 'Suspected cruelty or neglect' },
  { id: 'cross-border', label: 'Pet is across a national border' },
]);

export const ANIMAL_DESTINATIONS = Object.freeze([
  { id: 'toronto-ca', label: 'Toronto, Canada', country: 'Canada', jurisdiction: 'City of Toronto, Ontario' },
  { id: 'new-york-us', label: 'New York City, United States', country: 'United States', jurisdiction: 'New York City, New York' },
  { id: 'england-uk', label: 'England, United Kingdom', country: 'United Kingdom', jurisdiction: 'Local authority in England' },
  { id: 'british-columbia-ca', label: 'British Columbia, Canada', country: 'Canada', jurisdiction: 'Local municipality and BC SPCA service areas' },
]);

export const ANIMAL_SERVICES = Object.freeze([
  {
    id: 'toronto-lost-found',
    destinationId: 'toronto-ca',
    provider: 'City of Toronto — Toronto Animal Services',
    service: 'Lost and found pet reports, shelter search and found-animal guidance',
    caseTypes: ['lost-owned-pet', 'found-pet', 'stray-dog'],
    authorityType: 'official-municipal',
    jurisdiction: 'City of Toronto, Ontario, Canada',
    sourceUrl: 'https://www.toronto.ca/community-people/animals-pets/lost-found-pets/',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'The City provides a list of found animals and a process to report a lost pet through Toronto Animal Services or 311.',
      'The City asks owners to contact their microchip provider and check the local shelter / found-animal listings.',
      'People who find an animal are directed to report it to 311 for guidance on safe next steps.',
    ],
    generalGuidance: [
      'Search nearby shelters and veterinary clinics as well as the municipal found-animal list. Online photos may not clearly identify every animal.',
      'If the pet may have been moved across a border, contact the local authority where it was last seen and the microchip registry before arranging transport.',
    ],
    checklist: [
      'File a lost-pet report with Toronto Animal Services or 311 as soon as possible.',
      'Contact the microchip registry and mark the pet as missing; verify that registry contact details are current.',
      'Check the City found-animal list and visit the relevant shelter when advised.',
      'Prepare a recent photo, distinguishing features and proof of ownership for the official reclaim process.',
      'If you find a pet, report its location to 311 and follow the operator’s instructions; do not attempt to handle an unsafe animal.',
    ],
    nextSteps: [
      { label: 'Open Toronto Lost and Found Pets', url: 'https://www.toronto.ca/community-people/animals-pets/lost-found-pets/' },
      { label: 'Contact Toronto 311', url: 'https://www.toronto.ca/home/311-toronto-at-your-service/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Shelter intake lists, animal locations and reclaim procedures change frequently.',
    safetyNotice: 'Do not share a full microchip number, home address or identity documents in public posts. Give proof of ownership only through the verified shelter process.',
  },
  {
    id: 'ontario-animal-welfare',
    destinationId: 'toronto-ca',
    provider: 'Ontario Animal Welfare Services',
    service: 'Report animal distress, abuse or neglect',
    caseTypes: ['injured-animal', 'cruelty-neglect'],
    authorityType: 'official-provincial-government',
    jurisdiction: 'Province of Ontario, Canada',
    sourceUrl: 'https://www.ontario.ca/page/animal-welfare',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'Ontario identifies Animal Welfare Services as the provincial enforcement service for the Provincial Animal Welfare Services Act.',
      'The province provides the Ontario Animal Protection Call Centre for animals in distress or neglected, and directs some roaming or wildlife issues to local animal control.',
      'The provincial page distinguishes urgent emergencies from routine animal welfare reports.',
    ],
    generalGuidance: [
      'Give the authority a factual description of the animal’s condition and location; do not investigate or confront a suspected offender.',
      'If an animal is in immediate danger or a person is at risk, use the local emergency channel rather than a routine web form.',
    ],
    checklist: [
      'Determine whether the concern is animal distress / neglect, a roaming animal or an immediate emergency.',
      'Use the provincial Animal Protection Call Centre for an animal in distress or suspected neglect.',
      'Use local animal control for roaming domestic animals or wildlife assistance where directed.',
      'Keep any report reference privately and provide only information requested by the authority.',
    ],
    nextSteps: [
      { label: 'Read Ontario animal welfare reporting guidance', url: 'https://www.ontario.ca/page/animal-welfare' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Emergency routing and enforcement contacts can change; check the provincial page for current instructions.',
    safetyNotice: 'Do not enter private property, touch an injured animal or confront a suspected abuser. Contact trained responders.',
  },
  {
    id: 'nyc-lost-found',
    destinationId: 'new-york-us',
    provider: 'NYC Health — Lost and Found Pets',
    service: 'Lost pet reports, found pet guidance and shelter reunification',
    caseTypes: ['lost-owned-pet', 'found-pet', 'stray-dog', 'injured-animal'],
    authorityType: 'official-municipal',
    jurisdiction: 'New York City, New York, United States',
    sourceUrl: 'https://www.nyc.gov/site/doh/services/lost-and-found-pets.page',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'NYC Health directs owners to file a lost-pet report and check Animal Care Centers (ACC) shelter arrivals.',
      'The City advises people who find an animal to use identification / microchip scanning at a shelter or veterinary hospital when safe.',
      'For an animal that appears sick or injured, the City directs people to call 311; for a threatening or dangerous animal, the page directs people to protect themselves and call 911.',
    ],
    generalGuidance: [
      'Check shelters in person when possible because online photographs and descriptions may not be sufficient to identify a pet.',
      'Contact the microchip registry promptly and keep the registered contact information current.',
    ],
    checklist: [
      'File the official NYC lost-pet report and check ACC shelter arrivals daily.',
      'If you find a pet, avoid physical contact with a fearful or aggressive animal and contact 311 for guidance.',
      'For a safe, approachable animal, ask a shelter or veterinary hospital about microchip scanning.',
      'Prepare proof of ownership for the official shelter reclaim process.',
      'If theft is suspected, contact the police through the appropriate non-emergency channel.',
    ],
    nextSteps: [
      { label: 'Read NYC lost and found pet guidance', url: 'https://www.nyc.gov/site/doh/services/lost-and-found-pets.page' },
      { label: 'Open NYC 311', url: 'https://portal.311.nyc.gov/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Shelter arrivals and animal location records update frequently; check listings every day.',
    safetyNotice: 'Do not attempt to restrain an aggressive, frightened or injured animal. Keep children and other pets away and call the appropriate service.',
  },
  {
    id: 'england-stray-dogs',
    destinationId: 'england-uk',
    provider: 'UK Government — Local authority stray dog responsibilities',
    service: 'Report stray or abandoned dogs and identify the responsible local authority',
    caseTypes: ['lost-owned-pet', 'found-pet', 'stray-dog'],
    authorityType: 'official-national-government',
    jurisdiction: 'Local authorities in England, United Kingdom',
    sourceUrl: 'https://www.gov.uk/guidance/stray-and-abandoned-dogs-local-authority-responsibilities',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'The UK Government states that local authorities in England have a statutory duty to deal with stray dogs found in their area.',
      'The guidance says police are responsible for reports of stolen dogs, while local authorities handle stray dog responsibilities.',
      'The guidance describes scanning for a microchip and checking identification as part of the local authority process.',
    ],
    generalGuidance: [
      'Contact the local council dog warden for the area where the dog was found or last seen.',
      'For a lost pet, also contact the microchip database and local veterinary practices; if theft is suspected, contact police.',
    ],
    checklist: [
      'Identify the local council for the location where the dog was found or went missing.',
      'Report a stray dog to the local authority dog warden.',
      'Contact the microchip database and update the pet’s missing status.',
      'If theft is suspected, report it to the police.',
      'Ask the council how to inspect its stray dog register and reclaim a dog safely.',
    ],
    nextSteps: [
      { label: 'Read UK Government stray dog responsibilities', url: 'https://www.gov.uk/guidance/stray-and-abandoned-dogs-local-authority-responsibilities' },
      { label: 'Read RSPCA lost and found pet advice', url: 'https://www.rspca.org.uk/en/adviceandwelfare/pets/lost' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'The local council, dog warden contacts and animal holding locations depend on the exact area.',
    safetyNotice: 'This statutory stray-dog guidance is for England. Do not assume the same local-authority process applies in Scotland, Wales or Northern Ireland.',
  },
  {
    id: 'bc-spca-lost',
    destinationId: 'british-columbia-ca',
    provider: 'BC SPCA — Lost animal help',
    service: 'Lost and found animal guidance, microchip registry and local animal care contacts',
    caseTypes: ['lost-owned-pet', 'found-pet', 'stray-dog', 'injured-animal'],
    authorityType: 'recognised-animal-welfare-provider',
    jurisdiction: 'British Columbia, Canada',
    sourceUrl: 'https://spca.bc.ca/get-help/lost-animal/',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'BC SPCA advises owners to update microchip, tattoo or licence records and contact the responsible local animal care service.',
      'The organisation explains how local animal control, veterinary clinics and BC SPCA centres may be involved depending on the community.',
      'The provider advises people not to approach an animal that appears scared, aggressive or unwilling to come near.',
    ],
    generalGuidance: [
      'Search local shelters and veterinary clinics in addition to online listings.',
      'If the pet may have travelled across a border, contact the microchip database and the animal authority in the place where the pet was last seen.',
    ],
    checklist: [
      'Report the pet missing to the microchip registry and verify contact details.',
      'Contact the local animal control service and BC SPCA centre serving the area.',
      'Check local animal shelter listings and visit in person when advised.',
      'If you find a pet, check for visible identification only if safe and contact the local animal service for a microchip scan.',
      'If the animal is not approachable, keep a safe distance and contact trained responders.',
    ],
    nextSteps: [
      { label: 'Read BC SPCA lost animal guidance', url: 'https://spca.bc.ca/get-help/lost-animal/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Local shelter intake, service coverage and animal records can change frequently.',
    safetyNotice: 'Do not chase or restrain a frightened animal. Keep a safe distance and contact local animal control or BC SPCA.',
  },
]);

export const CROSS_BORDER_TRAVEL_SOURCES = Object.freeze([
  {
    id: 'uk-pet-travel',
    title: 'UK Government — Bring your pet to Great Britain',
    jurisdiction: 'Great Britain',
    url: 'https://www.gov.uk/bring-pet-to-great-britain',
    purpose: 'Official entry requirements for bringing a pet into Great Britain. Check the current rules before arranging cross-border movement.',
  },
  {
    id: 'us-aphis',
    title: 'USDA APHIS — Pet travel',
    jurisdiction: 'United States',
    url: 'https://www.aphis.usda.gov/pet-travel',
    purpose: 'Official US animal and plant health import / export information for pets. Requirements depend on species and origin / destination.',
  },
  {
    id: 'canada-cfia',
    title: 'Canadian Food Inspection Agency — Travelling with pets',
    jurisdiction: 'Canada',
    url: 'https://inspection.canada.ca/en/animal-health/terrestrial-animals/exports/pets',
    purpose: 'Official Canadian animal-health travel and export information. Confirm current species-specific requirements before travel.',
  },
]);

export function getAnimalDestination(id) {
  return ANIMAL_DESTINATIONS.find((item) => item.id === id) || null;
}

export function getAnimalService(id) {
  return ANIMAL_SERVICES.find((item) => item.id === id) || null;
}

export function filterAnimalServices({ destinationId = 'all', caseType = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return ANIMAL_SERVICES.filter((service) => {
    const destinationMatches = destinationId === 'all' || service.destinationId === destinationId;
    const caseMatches = caseType === 'all' || service.caseTypes.includes(caseType);
    const text = [service.provider, service.service, service.jurisdiction].join(' ').toLowerCase();
    return destinationMatches && caseMatches && (!needle || text.includes(needle));
  });
}

export function getAnimalSourceFreshness(service, today = ANIMAL_DIRECTORY_REVIEWED_AT) {
  if (!service?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(service.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check authority guidance' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function validateAnimalFilters(filters) {
  const errors = [];
  if (filters.destinationId !== 'all' && !getAnimalDestination(filters.destinationId)) errors.push('Choose a listed destination.');
  if (filters.caseType !== 'all' && !ANIMAL_CASE_TYPES.some((item) => item.id === filters.caseType)) errors.push('Choose a supported animal welfare case type.');
  return { ok: errors.length === 0, errors };
}

export function getAnimalEmptyState() {
  return { title: 'No matching animal welfare service found', message: 'Try another destination or case type. A missing listing does not mean that animal services are unavailable.' };
}

export function getAnimalPrivacyNotice() {
  return 'Do not enter passport numbers, home addresses, full microchip IDs, payment details or private veterinary records in this guide. Share identifying details only with a verified municipal shelter, veterinarian or official animal authority when required.';
}

export function getAnimalSafetyNotice() {
  return 'Do not chase, restrain or handle a frightened, aggressive or injured animal. Keep a safe distance and contact trained local responders. Use emergency services if a person is in immediate danger.';
}

export function getAnimalCrossBorderChecklist() {
  return [
    'Contact the animal authority or shelter in the country where the pet was last seen; local records are usually held there.',
    'Notify the microchip registry and confirm that its lost-pet flag and contact details are current.',
    'Ask the shelter how to verify ownership securely and what evidence is accepted for reclaiming the pet.',
    'Before arranging transport, check the destination country’s current animal-health, vaccination, microchip and certificate requirements.',
    'Confirm which person or organisation is authorised to collect the animal and whether written release permission is needed.',
    'Use a reputable, verifiable animal transport provider and confirm the airline / carrier requirements directly.',
    'Do not pay an unexpected “release”, “customs” or “emergency” fee to an unverified person claiming to have found the pet.',
  ];
}

export function buildLostPetReportDraft(input) {
  const errors = [];
  if (!String(input?.animalType || '').trim()) errors.push('Choose the animal type.');
  if (!String(input?.lastSeenArea || '').trim()) errors.push('Enter a general last-seen area, not a home address.');
  if (String(input?.description || '').length > 300) errors.push('Keep the animal description under 300 characters.');
  if (/\b\d{10,17}\b|\b\d{12}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input?.description || '')) errors.push('Remove personal contact details and full identification numbers.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    draft: [
      'Animal type: ' + input.animalType,
      'General last-seen area: ' + input.lastSeenArea.trim(),
      'Description: ' + String(input.description || '').trim(),
      'Please advise how to file an official lost-pet report and what proof of ownership is required.',
    ].join('\n'),
  };
}
