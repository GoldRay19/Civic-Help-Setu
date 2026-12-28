export const SERVICE_ANIMAL_REVIEWED_AT = '2026-12-28';

export const TRAVEL_DESTINATIONS = Object.freeze([
  { id: 'us', label: 'United States', authority: 'CDC / USDA / US Department of Transportation' },
  { id: 'uk', label: 'Great Britain', authority: 'UK Government / Department for Transport / APHA' },
  { id: 'canada', label: 'Canada', authority: 'Canadian Food Inspection Agency / Canadian Transportation Agency' },
  { id: 'singapore', label: 'Singapore', authority: 'Animal and Veterinary Service (AVS)' },
  { id: 'india', label: 'India — return journey', authority: 'Animal Quarantine and Certification Services (AQCS)' },
]);

export const ANIMAL_TRAVEL_TYPES = Object.freeze([
  { id: 'trained-service-dog', label: 'Trained service / assistance dog' },
  { id: 'guide-dog', label: 'Guide dog' },
  { id: 'hearing-dog', label: 'Hearing dog' },
  { id: 'other-assistance-dog', label: 'Other trained assistance dog' },
  { id: 'emotional-support-animal', label: 'Emotional support animal — check separate rules' },
  { id: 'pet', label: 'Pet travelling with passenger' },
]);

export const TRAVEL_MODES = Object.freeze([
  { id: 'air', label: 'Air travel' },
  { id: 'land', label: 'Land / rail / ferry' },
  { id: 'multiple', label: 'Multiple modes / connecting journey' },
]);

export const SERVICE_ANIMAL_SOURCES = Object.freeze([
  {
    id: 'us-dot-service-animals',
    destinationId: 'us',
    authority: 'U.S. Department of Transportation',
    title: 'Air Travel with Service Animals',
    url: 'https://www.transportation.gov/individuals/aviation-consumer-protection/service-animals',
    lastVerified: '2026-12-28',
    officialScope: 'DOT guidance and forms for service animals on flights to, within and from the United States under the Air Carrier Access Act.',
    keyChecks: [
      'DOT guidance defines a service animal for air travel as a dog individually trained to do work or perform tasks for the benefit of a qualified individual with a disability.',
      'Airlines may require the DOT Service Animal Air Transportation Form and, for longer flights, the relief attestation form.',
      'Emotional support animals are not treated as service animals under the US air travel rule.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Airline form versions, submission deadlines and carrier processes can change.',
  },
  {
    id: 'us-cdc-dogs',
    destinationId: 'us',
    authority: 'U.S. Centers for Disease Control and Prevention (CDC)',
    title: 'Bringing a Dog into the United States',
    url: 'https://www.cdc.gov/importation/dogs/index.html',
    lastVerified: '2026-12-28',
    officialScope: 'CDC entry requirements for all dogs entering the United States, including service dogs, based on where the dog has been in the previous six months.',
    keyChecks: [
      'CDC states that all dogs entering the United States must meet its dog import requirements, including service dogs.',
      'The CDC Dog Import Form is required for each dog entering the United States; additional requirements depend on rabies-risk country history and the dog’s age / health.',
      'Airline accommodation approval does not replace CDC animal-health entry requirements.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'CDC dog entry requirements and country risk classifications can change.',
  },
  {
    id: 'uk-assistance-dogs',
    destinationId: 'uk',
    authority: 'UK Government / Department for Transport',
    title: 'Air passenger travel guide — assistance dogs',
    url: 'https://assets.publishing.service.gov.uk/media/67598d5b9f669f2e28ce2aff/air-passenger-travel-guide-easy-read.pdf',
    lastVerified: '2026-12-28',
    officialScope: 'UK government passenger guide describing assistance dog carriage in the aircraft cabin and the need to contact the airline in advance.',
    keyChecks: [
      'The guide says airlines must allow passengers to travel with their assistance dog in the cabin free of charge, subject to applicable rules.',
      'The guide advises contacting the airline in advance and checking the country-specific rules for the origin and destination.',
      'The guide says assistance dogs must meet requirements and have a certificate to prove this; confirm the exact accepted evidence with the airline.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Carrier procedures, approved evidence and destination import requirements may change.',
  },
  {
    id: 'uk-pet-entry',
    destinationId: 'uk',
    authority: 'UK Government / Animal and Plant Health Agency',
    title: 'Bring a pet dog, cat or ferret to Great Britain',
    url: 'https://www.gov.uk/bringing-pet-animals-to-great-britain',
    lastVerified: '2026-12-28',
    officialScope: 'UK Government animal-health and entry requirements for dogs, cats and ferrets entering Great Britain.',
    keyChecks: [
      'Pet entry requirements depend on origin country and may include microchip, rabies vaccination, tapeworm treatment and an approved health certificate or passport.',
      'These animal-health entry rules are separate from airline recognition of an assistance dog.',
      'Northern Ireland has separate pet travel guidance from Great Britain.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Country lists, certificates, vaccination and route rules can change.',
  },
  {
    id: 'canada-cfia',
    destinationId: 'canada',
    authority: 'Canadian Food Inspection Agency (CFIA)',
    title: 'Importing dogs into Canada',
    url: 'https://inspection.canada.ca/en/animal-health/terrestrial-animals/imports/policies/live-animals/pets',
    lastVerified: '2026-12-28',
    officialScope: 'CFIA animal-health entry rules for dogs entering Canada, including required documentation based on age, origin and purpose.',
    keyChecks: [
      'CFIA import rules depend on the dog’s country of origin, age, purpose and vaccination status.',
      'Service dog designation does not automatically remove animal-health import requirements.',
      'Check current CFIA rules and any additional provincial / territorial requirements before travel.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Import requirements and country-specific rules can change.',
  },
  {
    id: 'canada-cta',
    destinationId: 'canada',
    authority: 'Canadian Transportation Agency',
    title: 'Travelling with a service dog',
    url: 'https://otc-cta.gc.ca/eng/publication/accessible-transportation-service-dogs',
    lastVerified: '2026-12-28',
    officialScope: 'Canadian accessible transportation guidance for passengers travelling with a service dog on federally regulated transportation.',
    keyChecks: [
      'The CTA guidance describes carrier obligations and documentation / training evidence for service dogs on federally regulated transportation.',
      'The carrier may need advance notice and specific documentation; check the current carrier policy and CTA guidance.',
      'The CTA accessibility framework is separate from CFIA animal-health import requirements.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Carrier evidence requirements and accessibility guidance may be updated.',
  },
  {
    id: 'singapore-avs',
    destinationId: 'singapore',
    authority: 'Singapore Animal and Veterinary Service (AVS)',
    title: 'Bringing animals into Singapore',
    url: 'https://avs.nparks.gov.sg/pets/bringing-animals-into-singapore-and-exporting/bringing-animals-into-singapore/',
    lastVerified: '2026-12-28',
    officialScope: 'Singapore animal import requirements, permits, veterinary conditions and country classification for dogs and cats.',
    keyChecks: [
      'Singapore AVS requires import procedures for dogs and cats based on the exporting country category and applicable veterinary conditions.',
      'Check whether an import licence, veterinary certificate, vaccination, quarantine or approved route is required for the exact animal and origin.',
      'Service-animal access and animal-health import approval are separate processes.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Country classification, import licence and veterinary requirements can change.',
  },
  {
    id: 'india-aqcs',
    destinationId: 'india',
    authority: 'Animal Quarantine and Certification Services (AQCS), Government of India',
    title: 'AQCS — Animal import / export and quarantine information',
    url: 'https://aqcsindia.gov.in/',
    lastVerified: '2026-12-28',
    officialScope: 'Indian Government animal quarantine and certification service information for animal imports, exports and related clearances.',
    keyChecks: [
      'For a return journey to India, confirm current AQCS import / re-entry requirements for the animal species and origin country.',
      'Check the current veterinary health certificate, vaccination, microchip, permit and arrival-station requirements with AQCS.',
      'Airline assistance-dog accommodation and Indian animal-health clearance are separate approvals.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Indian import permits, arrival station procedures and veterinary documentation may change.',
  },
]);

export function getTravelDestination(id) {
  return TRAVEL_DESTINATIONS.find((item) => item.id === id) || null;
}

export function getServiceAnimalSources(destinationId) {
  return SERVICE_ANIMAL_SOURCES.filter((source) => source.destinationId === destinationId);
}

export function getServiceAnimalSourceFreshness(source, today = SERVICE_ANIMAL_REVIEWED_AT) {
  if (!source?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(source.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check entry and carrier rules' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function buildServiceAnimalJourney(input) {
  const errors = [];
  const destination = getTravelDestination(input?.destinationId);
  if (!destination) errors.push('Choose the destination or return country.');
  if (!ANIMAL_TRAVEL_TYPES.some((item) => item.id === input?.animalType)) errors.push('Choose the animal travel category.');
  if (!TRAVEL_MODES.some((item) => item.id === input?.travelMode)) errors.push('Choose the travel mode.');
  if (errors.length) return { ok: false, errors };
  const animalLabel = ANIMAL_TRAVEL_TYPES.find((item) => item.id === input.animalType).label;
  return {
    ok: true,
    journey: {
      destination,
      animalType: animalLabel,
      travelMode: input.travelMode,
      steps: [
        'Confirm the destination animal-health import rules for the dog’s origin country, recent travel history, age and vaccination status.',
        'Ask the airline or transport operator to confirm in writing that it accepts this service-animal type on the requested route and aircraft.',
        'Request the carrier’s current service-animal form, evidence standard, submission deadline, seating / floor-space rules and relief requirements.',
        'Confirm whether the destination requires an import permit, health certificate, microchip, vaccination record, parasite treatment, quarantine or approved arrival route.',
        'Check any transit country requirements separately; a connection may trigger additional animal-health or carrier rules.',
        'Ask the airport / ground transport provider about assistance, check-in, security screening and relief-area arrangements.',
        'Carry the original veterinary and training / identification documents requested by the authorities and carrier; keep copies securely.',
        'Reconfirm all requirements shortly before departure and do not travel until both the carrier and destination authority requirements are satisfied.',
      ],
      notice: 'This is a preparation checklist only. It does not certify the animal as a service animal, approve entry, or guarantee airline acceptance.',
    },
  };
}

export function buildAirlineRequestDraft(input) {
  if (!getTravelDestination(input?.destinationId)) return { ok: false, errors: ['Choose a destination.'] };
  if (!ANIMAL_TRAVEL_TYPES.some((item) => item.id === input?.animalType)) return { ok: false, errors: ['Choose the animal category.'] };
  if (!String(input?.route || '').trim()) return { ok: false, errors: ['Enter the route or flight sector without a booking reference.'] };
  if (String(input.route).length > 120) return { ok: false, errors: ['Keep the route under 120 characters.'] };
  if (/\b\d{8,}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input.route)) return { ok: false, errors: ['Do not include booking references, phone numbers or email addresses.'] };
  const destination = getTravelDestination(input.destinationId);
  const animal = ANIMAL_TRAVEL_TYPES.find((item) => item.id === input.animalType).label;
  return {
    ok: true,
    draft: 'Subject: Request for service animal travel requirements\n\nHello,\n\nI plan to travel on the route ' + input.route.trim() + ' to ' + destination.label + ' with an animal described as: ' + animal + '.\n\nPlease confirm the current service-animal acceptance policy, required forms and evidence, advance submission deadline, seating / floor-space arrangements, relief requirements, transit rules and any fees. Please also confirm whether the destination animal-health entry requirements must be completed separately.\n\nThank you.',
  };
}

export function getServiceAnimalChecklist() {
  return [
    'Confirm the animal category is recognised by the airline and destination accessibility rules; emotional support animal policies may differ.',
    'Check destination and transit animal-health import rules separately from airline accommodation.',
    'Obtain the carrier’s current forms and submit them before its stated deadline.',
    'Confirm training / task evidence, harness or identification requirements, and any behaviour / control expectations.',
    'Confirm seating, floor space, aisle access, cabin restrictions and relief arrangements for the full itinerary.',
    'Check veterinary certificate, microchip, vaccination, parasite treatment, import permit and quarantine requirements.',
    'Arrange airport assistance and accessible ground transport at origin, transit and destination.',
    'Carry official documents securely and reconfirm the rules before departure.',
  ];
}

export function getServiceAnimalSafetyNotice() {
  return 'A service-animal accommodation approval is not an animal-health import permit. Confirm both independently. Do not travel with an animal until the airline and destination authorities have confirmed the requirements.';
}

export function getServiceAnimalPrivacyNotice() {
  return 'Do not enter diagnosis details, passport numbers, booking references, home addresses or private medical records in this guide. Share required evidence only with the airline and competent government authority through verified channels.';
}
