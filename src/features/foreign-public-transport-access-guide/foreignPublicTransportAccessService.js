export const ACCESS_DIRECTORY_REVIEWED_AT = '2026-12-28';

export const ACCESS_NEEDS = Object.freeze([
  { id: 'wheelchair', label: 'Wheelchair / mobility aid access' },
  { id: 'visual', label: 'Blind or low-vision assistance' },
  { id: 'hearing', label: 'Deaf or hard-of-hearing assistance' },
  { id: 'cognitive', label: 'Cognitive, communication or wayfinding support' },
  { id: 'temporary', label: 'Temporary mobility or injury-related support' },
  { id: 'general', label: 'General passenger assistance' },
]);

export const TRANSPORT_MODES = Object.freeze([
  { id: 'rail', label: 'Metro, subway and rail' },
  { id: 'bus', label: 'Public bus' },
  { id: 'paratransit', label: 'Specialised accessible / paratransit service' },
  { id: 'multi', label: 'Multi-modal journey' },
]);

export const TRANSPORT_DESTINATIONS = Object.freeze([
  { id: 'london-uk', label: 'London, United Kingdom', country: 'United Kingdom' },
  { id: 'toronto-ca', label: 'Toronto, Canada', country: 'Canada' },
  { id: 'nyc-us', label: 'New York City, United States', country: 'United States' },
  { id: 'singapore', label: 'Singapore', country: 'Singapore' },
]);

export const ACCESS_SERVICES = Object.freeze([
  {
    id: 'tfl-turn-up-go',
    destinationId: 'london-uk',
    provider: 'Transport for London (TfL)',
    service: 'Turn Up and Go and accessible step-free journey assistance',
    modes: ['rail', 'multi'],
    needs: ['wheelchair', 'visual', 'hearing', 'cognitive', 'temporary', 'general'],
    sourceUrl: 'https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/turn-up-and-go',
    secondaryUrl: 'https://tfl.gov.uk/transport-accessibility/',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'TfL provides Turn Up and Go staff assistance on the Tube, London Overground and Elizabeth line; the page says customers do not need to book this assistance in advance.',
      'Staff can help with step-free route alternatives, boarding ramps, boarding / alighting and interchange assistance, subject to local service conditions.',
      'TfL advises checking step-free access and disruption information before travel; if a reasonable accessible route is unavailable, staff can help plan an alternative.',
    ],
    practicalGuidance: [
      'For a journey involving National Rail services, check the Passenger Assist process separately and confirm the entire itinerary with the operator.',
      'Station lifts, ramps and platform layouts can change during planned works or unplanned disruption.',
    ],
    checklist: [
      'Use the TfL journey planner and step-free map to check origin, destination and every interchange.',
      'Check live lift / escalator status and service disruption on the day.',
      'If you need staff support on Tube, Overground or Elizabeth line, ask a member of staff for Turn Up and Go assistance.',
      'For National Rail connections, request Passenger Assist through the relevant operator / app and confirm the assistance covers each interchange.',
      'Allow time for lifts, ramps, transfers and accessible boarding.',
    ],
    nextSteps: [
      { label: 'Read TfL Turn Up and Go assistance', url: 'https://tfl.gov.uk/help-with-travel/accessible-and-step-free-travel/turn-up-and-go' },
      { label: 'Open TfL accessibility information', url: 'https://tfl.gov.uk/transport-accessibility/' },
      { label: 'Find a step-free journey', url: 'https://tfl.gov.uk/plan-a-journey/' },
    ],
    advanceBooking: 'TfL Turn Up and Go does not require advance booking on the listed services. National Rail Passenger Assist is a separate booking process.',
    timeSensitive: true,
    timeSensitiveReason: 'Lift outages, step-free access, service changes and staff availability can change during the day.',
  },
  {
    id: 'ttc-wheeltrans',
    destinationId: 'toronto-ca',
    provider: 'Toronto Transit Commission (TTC) — Wheel-Trans',
    service: 'Specialised door-to-door accessible public transport',
    modes: ['paratransit', 'multi'],
    needs: ['wheelchair', 'visual', 'hearing', 'cognitive', 'temporary'],
    sourceUrl: 'https://www.ttc.ca/wheel-trans',
    secondaryUrl: 'https://www.ttc.ca/wheel-trans/general-information',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'Wheel-Trans is TTC’s specialised accessible public transit service for eligible customers who cannot use conventional transit for all or part of a trip.',
      'TTC requires an application and eligibility determination for Wheel-Trans service; categories include unconditional, conditional and temporary eligibility.',
      'General information describes trip booking options, service area and visitor information; visitors should contact TTC before assuming they can book a trip.',
    ],
    practicalGuidance: [
      'Wheel-Trans eligibility is not automatic for visitors. Ask TTC about visitor eligibility, required proof and how far in advance an occasional trip must be booked.',
      'For conventional TTC service, check station elevator access, accessible bus routes and current elevator / escalator status.',
    ],
    checklist: [
      'Contact Wheel-Trans to confirm whether a visitor from outside Toronto can use the service and what proof is required.',
      'Check whether the trip is within the service area and whether a reservation is required.',
      'For conventional transit, check the TTC accessible station list and current elevator / escalator status.',
      'Confirm mobility device dimensions and boarding arrangements with TTC if relevant.',
      'Keep the trip confirmation and allow extra time for shared-ride pickup windows.',
    ],
    nextSteps: [
      { label: 'Open TTC Wheel-Trans service information', url: 'https://www.ttc.ca/wheel-trans' },
      { label: 'Read Wheel-Trans general information and booking', url: 'https://www.ttc.ca/wheel-trans/general-information' },
      { label: 'Check TTC accessible subway stations', url: 'https://www.ttc.ca/en/accessibility/Easier-access-on-the-TTC/Riding-the-Subway' },
    ],
    advanceBooking: 'Wheel-Trans is a reservation-based specialised service. Confirm eligibility, visitor access and current booking windows directly with TTC.',
    timeSensitive: true,
    timeSensitiveReason: 'Visitor eligibility, trip booking windows, service area and elevator status may change.',
  },
  {
    id: 'mta-access-a-ride',
    destinationId: 'nyc-us',
    provider: 'Metropolitan Transportation Authority (MTA)',
    service: 'Access-A-Ride paratransit and accessible trip planning',
    modes: ['paratransit', 'rail', 'bus', 'multi'],
    needs: ['wheelchair', 'visual', 'hearing', 'cognitive', 'temporary'],
    sourceUrl: 'https://new.mta.info/accessibility',
    secondaryUrl: 'https://www.mta.info/accessibility/paratransit',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'MTA provides accessibility information for subway, bus, commuter rail and Access-A-Ride paratransit.',
      'Access-A-Ride is an advance-reservation service for eligible people who cannot use public buses or subways because of a disability; an application and assessment are required.',
      'MTA accessible trip planning and station pages provide elevator / escalator status and route information. A visitor should confirm eligibility before relying on Access-A-Ride.',
    ],
    practicalGuidance: [
      'Do not assume a visitor qualifies for Access-A-Ride or can use it without registration. Ask MTA about temporary visitor eligibility and accepted documentation.',
      'For conventional subway journeys, check elevator availability at each station and interchange before departure.',
    ],
    checklist: [
      'Check the MTA accessibility page for the relevant subway, bus or commuter rail route.',
      'Check elevator and escalator status for the origin, destination and interchange stations.',
      'Contact Access-A-Ride to confirm visitor eligibility, any reciprocal arrangements and advance booking requirements.',
      'Ask whether telephone interpretation, relay or alternate-format information is available if needed.',
      'Keep the reservation confirmation and re-check planned service changes on the travel date.',
    ],
    nextSteps: [
      { label: 'Open MTA accessibility information', url: 'https://new.mta.info/accessibility' },
      { label: 'Read MTA Access-A-Ride paratransit information', url: 'https://www.mta.info/accessibility/paratransit' },
      { label: 'Check MTA planned service changes', url: 'https://www.mta.info/planned-service-changes' },
    ],
    advanceBooking: 'Access-A-Ride requires eligibility and advance reservations. Confirm temporary visitor access directly with MTA.',
    timeSensitive: true,
    timeSensitiveReason: 'Elevator outages, service changes, paratransit eligibility and reservation windows can change.',
  },
  {
    id: 'singapore-lta-inclusive',
    destinationId: 'singapore',
    provider: 'Singapore Land Transport Authority (LTA)',
    service: 'Inclusive public transport, passenger assistance and journey planning',
    modes: ['rail', 'bus', 'multi'],
    needs: ['wheelchair', 'visual', 'hearing', 'cognitive', 'temporary', 'general'],
    sourceUrl: 'https://www.lta.gov.sg/content/ltagov/en/getting_around/public_transport/a_better_public_transport_experience/an_inclusive_public_transport_system.html',
    secondaryUrl: 'https://www.lta.gov.sg/content/ltagov/en/getting_around/public_transport/plan_your_journey.html',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'LTA says all public buses and trains are wheelchair accessible and train stations have barrier-free access routes; a small number of bus stops may have site constraints.',
      'LTA describes tactile paving, braille / tactile aids, hearing enhancement systems at specified stations and passenger service staff who can lend assistance.',
      'The Helping Hand scheme includes cards / identifiers for commuters to request a seat, explain wheelchair needs or request stop alerts; a universal card allows users to specify support needs.',
    ],
    practicalGuidance: [
      'Use MyTransport / LTA journey planning to check bus stops, station exits, train times and route details.',
      'Ask staff at a Passenger Service Centre for help with boarding, wayfinding or service disruption.',
      'Check mobility-aid size and weight restrictions before travel; the rules can apply to wheelchairs and personal mobility aids.',
    ],
    checklist: [
      'Use the LTA journey planner to identify stations, exits, bus stops and transfer points.',
      'Check whether the origin and destination bus stops are barrier-free accessible.',
      'Ask station staff at the Passenger Service Centre for assistance if needed.',
      'Consider a Helping Hand card to communicate a specific support request.',
      'Check the current size / weight requirements for a wheelchair or personal mobility aid.',
    ],
    nextSteps: [
      { label: 'Read LTA inclusive public transport information', url: 'https://www.lta.gov.sg/content/ltagov/en/getting_around/public_transport/a_better_public_transport_experience/an_inclusive_public_transport_system.html' },
      { label: 'Open LTA journey planner information', url: 'https://www.lta.gov.sg/content/ltagov/en/getting_around/public_transport/plan_your_journey.html' },
      { label: 'Read LTA public transport assistance information', url: 'https://www.lta.gov.sg/content/ltagov/en/newsroom/2023/5/news-releases/helping-hand-scheme-expanded-to-assist-more-commuters.html' },
    ],
    advanceBooking: 'LTA describes station staff assistance and Helping Hand identifiers; confirm any operator-specific arrangements for a complex or group journey.',
    timeSensitive: true,
    timeSensitiveReason: 'Barrier-free bus stops, mobility aid limits, operator arrangements and service disruptions can change.',
  },
]);

export function getTransportDestination(id) {
  return TRANSPORT_DESTINATIONS.find((item) => item.id === id) || null;
}

export function filterAccessServices({ destinationId = 'all', need = 'all', mode = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return ACCESS_SERVICES.filter((service) => {
    const destinationMatches = destinationId === 'all' || service.destinationId === destinationId;
    const needMatches = need === 'all' || service.needs.includes(need);
    const modeMatches = mode === 'all' || service.modes.includes(mode);
    const text = [service.provider, service.service, service.destinationId].join(' ').toLowerCase();
    return destinationMatches && needMatches && modeMatches && (!needle || text.includes(needle));
  });
}

export function getAccessSourceFreshness(service, today = ACCESS_DIRECTORY_REVIEWED_AT) {
  if (!service?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(service.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check operator information' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function buildAccessibleJourney(input) {
  const errors = [];
  const destination = getTransportDestination(input?.destinationId);
  if (!destination) errors.push('Choose a listed destination.');
  if (!ACCESS_NEEDS.some((item) => item.id === input?.need)) errors.push('Choose an access need.');
  if (!TRANSPORT_MODES.some((item) => item.id === input?.mode)) errors.push('Choose a transport mode.');
  if (!String(input?.start || '').trim()) errors.push('Enter a general starting area or station.');
  if (!String(input?.end || '').trim()) errors.push('Enter a general destination or station.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    request: {
      destination,
      need: ACCESS_NEEDS.find((item) => item.id === input.need).label,
      mode: TRANSPORT_MODES.find((item) => item.id === input.mode).label,
      start: input.start.trim(),
      end: input.end.trim(),
      steps: [
        'Check the operator journey planner and choose an accessible route for the full journey, including interchanges.',
        'Confirm lift, ramp, accessible platform, bus stop and vehicle availability at each leg.',
        'Check live disruption notices and planned engineering works before leaving.',
        'Determine whether assistance is turn-up-and-go or must be booked in advance for the chosen operator.',
        'If using specialised paratransit, confirm visitor eligibility, registration, service area, reservation window and fare directly with the operator.',
        'Contact the operator if the required accessibility feature is unavailable and ask for an alternative route or transport arrangement.',
        'Keep any booking confirmation privately and re-check the route on the travel day.',
      ],
      status: 'planning-only-not-a-booking',
    },
  };
}

export function buildAssistanceRequestDraft(input) {
  const destination = getTransportDestination(input?.destinationId);
  if (!destination) return { ok: false, errors: ['Choose a listed destination.'] };
  if (!String(input?.request || '').trim()) return { ok: false, errors: ['Describe the assistance you want in non-sensitive terms.'] };
  if (String(input.request).length > 300) return { ok: false, errors: ['Keep the request under 300 characters.'] };
  if (/\b\d{8,}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input.request)) return { ok: false, errors: ['Remove booking references and personal contact details.'] };
  return {
    ok: true,
    draft: 'Hello, I am planning to use public transport in ' + destination.label + '. I would like to ask about the following accessibility assistance: ' + input.request.trim() + '. Please confirm whether this can be arranged, whether advance booking or eligibility registration is required, and what accessible alternatives are available if the service is disrupted. Thank you.',
  };
}

export function getAccessPrivacyNotice() {
  return 'Do not enter diagnosis details, medical records, passport numbers, home addresses, booking references or private contact details. Share required eligibility evidence only through the transport operator’s verified process.';
}

export function getAccessScopeNotice() {
  return 'This directory covers selected public transport services in London, Toronto, New York City and Singapore. Visitor eligibility, booking windows and accessibility facilities differ by operator and route.';
}
