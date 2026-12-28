export const DIRECTORY_LAST_REVIEWED = '2026-12-28';

export const SERVICE_TYPES = Object.freeze([
  { id: 'library-membership', label: 'Public library membership' },
  { id: 'community-learning', label: 'Community learning and events' },
  { id: 'language-learning', label: 'Language classes and conversation groups' },
  { id: 'newcomer-support', label: 'Newcomer and settlement learning support' },
  { id: 'digital-access', label: 'Digital access and research resources' },
  { id: 'children-family', label: 'Children and family learning' },
]);

export const DESTINATIONS = Object.freeze([
  { id: 'toronto-ca', city: 'Toronto', country: 'Canada', jurisdiction: 'City of Toronto, Ontario', region: 'North America' },
  { id: 'new-york-us', city: 'New York City', country: 'United States', jurisdiction: 'Five boroughs of New York City, New York', region: 'North America' },
]);

export const LIBRARY_SERVICES = Object.freeze([
  {
    id: 'tpl-newcomer',
    destinationId: 'toronto-ca',
    provider: 'Toronto Public Library',
    serviceName: 'Newcomer library access and English learning',
    type: ['library-membership', 'language-learning', 'newcomer-support', 'digital-access', 'community-learning'],
    sourceKind: 'official-service-provider',
    sourceLabel: 'Official library service guidance',
    sourceUrl: 'https://tpl.ca/using-the-library/new-to-canada/information-for-newcomers/english/',
    branchesUrl: 'https://tpl.ca/branches/',
    jurisdiction: 'Toronto Public Library service area, Ontario, Canada',
    lastVerified: '2026-12-28',
    verificationNote: 'Official provider page located during directory preparation; re-open the page before relying on current membership rules or class dates.',
    freshness: 'review-before-use',
    officialRequirements: [
      'Toronto Public Library states that a free library card is available; its newcomer page describes two pieces of identification, one showing name and Toronto address, for card access.',
      'Membership and proof-of-address rules may differ for people outside the service area. Confirm the current card type and accepted documents with library staff.',
    ],
    generalGuidance: [
      'The library lists English-learning materials, newcomer support, language resources, programs and access to computers and Wi-Fi.',
      'A settlement worker may be available through listed partner locations. Availability and registration differ by location.',
    ],
    checklist: [
      'Check the library-card eligibility and accepted identification page for your current residence status.',
      'Prepare a current proof of name and local address only if the official membership instructions request it.',
      'Choose a nearby branch and confirm opening hours, appointment requirements and current program schedule.',
      'For English classes or settlement support, contact the listed branch or partner to confirm intake and available language support.',
    ],
    nextSteps: [
      { label: 'Read newcomer and English-learning guidance', url: 'https://tpl.ca/using-the-library/new-to-canada/information-for-newcomers/english/' },
      { label: 'Find a Toronto Public Library branch', url: 'https://tpl.ca/branches/' },
      { label: 'Review newcomer settlement services', url: 'https://tpl.ca/using-the-library/new-to-canada/toronto/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Class schedules, branch hours, settlement-worker availability and card policies can change.',
    notes: 'The page describes Toronto-specific service details. Do not assume the same rules apply elsewhere in Ontario or Canada.',
  },
  {
    id: 'nypl-immigrant',
    destinationId: 'new-york-us',
    provider: 'New York Public Library',
    serviceName: 'Immigrant learning, English conversation and library programmes',
    type: ['library-membership', 'language-learning', 'newcomer-support', 'community-learning', 'digital-access', 'children-family'],
    sourceKind: 'official-service-provider',
    sourceLabel: 'Official library service guidance',
    sourceUrl: 'https://www.nypl.org/education/adults/english-language-learning',
    branchesUrl: 'https://www.nypl.org/locations',
    jurisdiction: 'Bronx, Manhattan and Staten Island, New York City',
    lastVerified: '2026-12-28',
    verificationNote: 'Official NYPL pages located during directory preparation; confirm the current service area, eligibility and programme schedule before visiting.',
    freshness: 'review-before-use',
    officialRequirements: [
      'NYPL serves the Bronx, Manhattan and Staten Island. Brooklyn and Queens have separate public library systems.',
      'Library-card eligibility and borrowing rules are determined by the library system; confirm current accepted identification and residency rules directly with NYPL.',
    ],
    generalGuidance: [
      'NYPL offers English-language learning and public programmes. Programme availability varies by branch and session.',
      'Public events and in-branch resources may have different participation rules from borrowing physical or digital materials.',
    ],
    checklist: [
      'Confirm that your destination address falls within the NYPL service area.',
      'Check current library-card application rules and accepted documents before bringing identity documents.',
      'Search the current English-language learning calendar for registration, level and delivery format.',
      'Contact the branch or programme team about accessibility, interpretation and any session-specific intake.',
    ],
    nextSteps: [
      { label: 'Explore NYPL English-language learning', url: 'https://www.nypl.org/education/adults/english-language-learning' },
      { label: 'Find NYPL locations', url: 'https://www.nypl.org/locations' },
      { label: 'Read NYPL library-card information', url: 'https://www.nypl.org/help/library-card' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Course registration, programme dates, branch schedules and service areas may change.',
    notes: 'NYPL does not serve Brooklyn or Queens. Check Brooklyn Public Library or Queens Public Library for those boroughs.',
  },
  {
    id: 'bpl-immigrant',
    destinationId: 'new-york-us',
    provider: 'Brooklyn Public Library',
    serviceName: 'Immigrant learning and community programmes',
    type: ['language-learning', 'newcomer-support', 'community-learning', 'children-family'],
    sourceKind: 'official-service-provider',
    sourceLabel: 'Official library service guidance',
    sourceUrl: 'https://www.bklynlibrary.org/learn/immigrants',
    branchesUrl: 'https://www.bklynlibrary.org/locations',
    jurisdiction: 'Brooklyn, New York City',
    lastVerified: '2026-12-28',
    verificationNote: 'Official provider programme page located during directory preparation; check the live event calendar for current intake.',
    freshness: 'review-before-use',
    officialRequirements: [
      'Brooklyn Public Library is the public library system for Brooklyn. Confirm programme-specific registration and age requirements with the provider.',
    ],
    generalGuidance: [
      'The provider describes immigrant-focused programmes, English conversation groups, citizenship classes and adult literacy courses.',
      'Its page states that listed programmes are free and open to the public; individual events may still require registration or have capacity limits.',
    ],
    checklist: [
      'Confirm the programme is offered at a branch convenient to your location.',
      'Check whether the class is drop-in or requires registration and whether there is a level assessment.',
      'Review the event page for age range, dates, language and accessibility details.',
    ],
    nextSteps: [
      { label: 'Explore immigrant learning programmes', url: 'https://www.bklynlibrary.org/learn/immigrants' },
      { label: 'Find Brooklyn Public Library locations', url: 'https://www.bklynlibrary.org/locations' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Classes and event availability depend on the current programme calendar.',
    notes: 'Use this provider for Brooklyn. Do not use NYPL membership or branch assumptions for Brooklyn.',
  },
  {
    id: 'qpl-adult-learning',
    destinationId: 'new-york-us',
    provider: 'Queens Public Library',
    serviceName: 'Adult learner English and high-school equivalency preparation',
    type: ['language-learning', 'community-learning', 'newcomer-support'],
    sourceKind: 'official-government-directory',
    sourceLabel: 'NYC government service listing',
    sourceUrl: 'https://www.nyc.gov/employment/programs/qpl-adult-learner-program',
    branchesUrl: 'https://www.queenslibrary.org/about-us/locations',
    jurisdiction: 'Queens, New York City',
    lastVerified: '2026-12-28',
    verificationNote: 'NYC government programme listing located during directory preparation; confirm current application windows and class capacity.',
    officialRequirements: [
      'The NYC service listing describes programme-specific age and language eligibility. Check the current listing and QPL intake process before applying.',
      'The listing describes adults aged 17 and older for its High School Equivalency preparation and English classes; verify the current criteria directly with QPL.',
    ],
    generalGuidance: [
      'The programme listing describes beginner, intermediate and advanced English classes, both virtual and in person, plus High School Equivalency preparation.',
      'The published schedule varies by class level. An inquiry form and follow-up process may be required.',
    ],
    checklist: [
      'Check the current programme eligibility and class level details on the NYC service page.',
      'Complete the official inquiry process if the programme is accepting new learners.',
      'Watch for the provider response and confirm the next information session or placement step.',
      'Ask whether remote participation, accessibility support or language assistance is available.',
    ],
    nextSteps: [
      { label: 'Read the NYC government programme listing', url: 'https://www.nyc.gov/employment/programs/qpl-adult-learner-program' },
      { label: 'Find Queens Public Library locations', url: 'https://www.queenslibrary.org/about-us/locations' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Intake windows, class schedules and places are subject to change.',
    notes: 'This is a Queens-specific provider listing. Do not assume the programme is available in other boroughs.',
  },
  {
    id: 'nyc-we-speak',
    destinationId: 'new-york-us',
    provider: 'NYC Mayor’s Office of Immigrant Affairs',
    serviceName: 'We Speak NYC English-learning and civic learning',
    type: ['language-learning', 'community-learning', 'newcomer-support'],
    sourceKind: 'official-government',
    sourceLabel: 'Official city government programme',
    sourceUrl: 'https://www.nyc.gov/site/immigrants/language-needs/learn-english.page',
    branchesUrl: 'https://www.nyc.gov/WeSpeakNYC',
    jurisdiction: 'New York City',
    lastVerified: '2026-12-28',
    verificationNote: 'Official NYC programme page located during directory preparation; confirm current class locations and registration.',
    officialRequirements: [
      'The city page describes English-learning support for immigrant New Yorkers. Confirm current programme intake and any location-specific conditions with the city.',
    ],
    generalGuidance: [
      'The programme describes beginner and intermediate in-person English classes and free online learning materials.',
      'Classes and locations may be hosted through partner sites; check the current city programme page for details.',
    ],
    checklist: [
      'Review the current city programme description and class-finding instructions.',
      'Confirm the location, level, schedule and whether a registration form is required.',
      'Ask the programme contact about accessibility and interpretation if needed.',
    ],
    nextSteps: [
      { label: 'Read NYC English-learning programme details', url: 'https://www.nyc.gov/site/immigrants/language-needs/learn-english.page' },
      { label: 'Open We Speak NYC learning portal', url: 'https://www.nyc.gov/WeSpeakNYC' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Class locations and schedules can change with partner availability.',
    notes: 'City programme for New York City. It is not a library-card application.',
  },
]);

export function getDestination(destinationId) {
  return DESTINATIONS.find((item) => item.id === destinationId) || null;
}

export function getService(serviceId) {
  return LIBRARY_SERVICES.find((item) => item.id === serviceId) || null;
}

export function filterLibraryServices({ destinationId = 'all', serviceType = 'all', query = '' } = {}) {
  const needle = String(query).trim().toLocaleLowerCase();
  return LIBRARY_SERVICES.filter((item) => {
    const destinationMatches = destinationId === 'all' || item.destinationId === destinationId;
    const typeMatches = serviceType === 'all' || item.type.includes(serviceType);
    const text = [item.provider, item.serviceName, item.jurisdiction, item.notes].join(' ').toLocaleLowerCase();
    return destinationMatches && typeMatches && (!needle || text.includes(needle));
  });
}

export function getSourceFreshness(service, today = DIRECTORY_LAST_REVIEWED) {
  if (!service?.lastVerified) return { state: 'unverified', label: 'Last-verified date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(service.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check source before use' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function getServiceChecklist(serviceId) {
  const service = getService(serviceId);
  if (!service) return [];
  return [...service.checklist];
}

export function validateDirectoryFilters(filters) {
  const errors = [];
  if (filters.destinationId !== 'all' && !getDestination(filters.destinationId)) errors.push('Choose a listed destination.');
  if (filters.serviceType !== 'all' && !SERVICE_TYPES.some((item) => item.id === filters.serviceType)) errors.push('Choose a supported service type.');
  return { ok: errors.length === 0, errors };
}

export function getDirectoryEmptyState(filters) {
  if (filters.destinationId !== 'all' && !getDestination(filters.destinationId)) {
    return { title: 'Destination not in this directory yet', message: 'Choose a listed city or use the official discovery links to find the local library authority.' };
  }
  return { title: 'No matching services found', message: 'Try another service filter or clear the search. A missing listing does not mean that a service is unavailable.' };
}

export function getDirectoryErrorState(error) {
  return {
    title: 'Directory could not be loaded',
    message: error || 'The service list is temporarily unavailable. Try again or use the official provider links below.',
  };
}

export function getDirectoryLoadingState() {
  return { title: 'Loading library and learning services', message: 'Preparing the destination and service directory.' };
}

export function getPrivacyNotice() {
  return 'This guide does not need your passport number, visa number, library password, payment details or full identity documents. Check document requirements on the provider’s official page and show originals only through the provider’s secure process.';
}

export function getScopeNotice() {
  return 'This directory currently includes selected services in Toronto and New York City. It is not a global directory and does not determine immigration status, library membership eligibility or admission to a class.';
}

export function getOfficialStatusLabel(service) {
  if (service.sourceKind === 'official-government') return 'Official government programme';
  if (service.sourceKind === 'official-government-directory') return 'Government service listing';
  return 'Official service-provider information';
}

export function buildDiscoveryChecklist(destination) {
  const name = destination?.city || 'your destination city';
  return [
    'Identify the public library system that serves your residential address in ' + name + '.',
    'Check whether visiting, using in-library resources, attending public events and borrowing materials have different access rules.',
    'Read the provider’s current membership page before preparing proof of address or identity.',
    'Check language class level, age range, registration window and whether the programme is drop-in or appointment-based.',
    'Confirm branch opening hours, accessibility, interpretation and current programme capacity.',
    'Use only official provider channels for registration and keep any application reference privately.',
  ];
}

export function createSavedServiceNote(serviceId, note, idFactory = () => 'library-note-' + Date.now().toString(36)) {
  const service = getService(serviceId);
  if (!service) return { ok: false, errors: ['Choose a service from the directory.'] };
  if (String(note || '').length > 240) return { ok: false, errors: ['Keep the private note under 240 characters.'] };
  if (/\b\d{10,17}\b|\b\d{12}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(note || '')) {
    return { ok: false, errors: ['Remove identity numbers and contact details from the note.'] };
  }
  return {
    ok: true,
    record: {
      id: idFactory(),
      serviceId,
      note: String(note || '').trim(),
      createdAt: new Date().toISOString(),
      privacy: 'non-identifying-local-note',
    },
  };
}

export const OFFICIAL_DISCOVERY = Object.freeze([
  { id: 'canada-library', label: 'Canadian public library directory and services', url: 'https://www.canada.ca/en/canadian-heritage/services/libraries.html', jurisdiction: 'Canada', sourceKind: 'official-government' },
  { id: 'nyc-library', label: 'NYC public library service information', url: 'https://www.nyc.gov/site/operations/performance/library.page', jurisdiction: 'New York City', sourceKind: 'official-government' },
  { id: 'tpl', label: 'Toronto Public Library', url: 'https://tpl.ca/', jurisdiction: 'Toronto, Canada', sourceKind: 'official-service-provider' },
]);
