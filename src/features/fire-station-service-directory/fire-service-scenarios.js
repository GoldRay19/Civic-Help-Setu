export const FIRE_SERVICE_SCENARIOS = Object.freeze([
  {
    id: 'station-relocated',
    title: 'Public station address appears to have changed',
    firstCheck: 'Compare the old and new address against a current official directory or public notice.',
    safeNextStep: 'Mark the old record as needing review and request confirmation through the authority contact.',
    doNot: 'Do not assume a station has closed or relocated based on an unofficial map listing.',
  },
  {
    id: 'duplicate-listing',
    title: 'Two directory entries may describe one station',
    firstCheck: 'Compare official station names, public addresses, authority names and publication dates.',
    safeNextStep: 'Flag both records as possible duplicates and ask the authority to confirm the correct listing.',
    doNot: 'Do not merge records automatically or remove a listing without confirmation.',
  },
  {
    id: 'unknown-coverage',
    title: 'A resident asks which station covers an address',
    firstCheck: 'Look for an official published jurisdiction or service-area description.',
    safeNextStep: 'Refer the resident to the official fire authority contact for location-specific confirmation.',
    doNot: 'Do not calculate a coverage boundary or infer dispatch responsibility from distance.',
  },
  {
    id: 'response-time',
    title: 'A resident asks for an estimated response time',
    firstCheck: 'Check whether the authority publishes a response-time standard and its limitations.',
    safeNextStep: 'Provide the official emergency contact information and explain that this directory cannot estimate response.',
    doNot: 'Do not promise a response time or imply that a station listing indicates current availability.',
  },
  {
    id: 'training-enquiry',
    title: 'A school asks about fire safety awareness training',
    firstCheck: 'Find the authority’s public education or community outreach programme.',
    safeNextStep: 'Use the published enquiry or registration channel and ask about current programme availability.',
    doNot: 'Do not invent training dates, seats, certificates or eligibility requirements.',
  },
  {
    id: 'inspection-request',
    title: 'A facility asks how to request an inspection',
    firstCheck: 'Identify the competent authority and its published inspection request procedure.',
    safeNextStep: 'Direct the facility to the official form or public enquiry office.',
    doNot: 'Do not issue an inspection certificate or claim that a building is compliant.',
  },
  {
    id: 'outdated-number',
    title: 'A public contact number may be outdated',
    firstCheck: 'Compare it with the latest official department website or government notice.',
    safeNextStep: 'Mark the entry unverified and ask the authority to confirm the current public contact.',
    doNot: 'Do not substitute a number found in an unverified third-party directory.',
  },
  {
    id: 'closed-source',
    title: 'The official station directory page is unavailable',
    firstCheck: 'Check whether the authority has a newer portal, notice archive or public contact page.',
    safeNextStep: 'Keep the record unverified and request the current directory from the department.',
    doNot: 'Do not treat a temporarily unavailable page as evidence that the station is closed.',
  },
  {
    id: 'jurisdiction-conflict',
    title: 'Two authorities describe different service boundaries',
    firstCheck: 'Compare the publication dates and the exact jurisdiction terms in both official sources.',
    safeNextStep: 'Ask both authorities which office has responsibility for the locality.',
    doNot: 'Do not select a boundary or promise dispatch coverage on behalf of an authority.',
  },
  {
    id: 'public-education',
    title: 'A community group seeks fire prevention material',
    firstCheck: 'Find official public leaflets, safety campaign pages or published awareness resources.',
    safeNextStep: 'Link to the official material and state its publication date.',
    doNot: 'Do not rewrite technical instructions in a way that changes their safety meaning.',
  },
  {
    id: 'accessibility',
    title: 'A person requests accessible fire safety information',
    firstCheck: 'Check whether the authority publishes accessible formats or a public accommodation contact.',
    safeNextStep: 'Ask for a screen-reader-friendly, large-print or other appropriate public format.',
    doNot: 'Do not collect diagnoses or promise an accommodation that has not been confirmed.',
  },
  {
    id: 'contact-correction',
    title: 'A public station contact needs correction',
    firstCheck: 'Record the listing title, source URL and date checked.',
    safeNextStep: 'Send the correction through the authority’s published contact channel and retain its acknowledgement.',
    doNot: 'Do not publish private correspondence or staff personal phone numbers.',
  },
]);

export function findFireServiceScenarios(query) {
  const term = String(query || '').trim().toLowerCase();
  if (!term) return FIRE_SERVICE_SCENARIOS;
  return FIRE_SERVICE_SCENARIOS.filter((item) => [item.title, item.firstCheck, item.safeNextStep].join(' ').toLowerCase().includes(term));
}

export function getFireServiceScenario(id) {
  return FIRE_SERVICE_SCENARIOS.find((item) => item.id === id) || null;
}

export function buildScenarioActionList(scenario) {
  if (!scenario) return [];
  return [
    scenario.firstCheck,
    scenario.safeNextStep,
    'Record the official source and the date checked.',
    'Keep unknown information explicitly marked as unknown.',
    scenario.doNot,
  ];
}
