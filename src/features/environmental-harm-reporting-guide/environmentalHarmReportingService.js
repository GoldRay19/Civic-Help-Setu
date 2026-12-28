export const ENVIRONMENTAL_REVIEWED_AT = '2026-12-28';

export const INCIDENT_TYPES = Object.freeze([
  { id: 'air', label: 'Air pollution, smoke or odour' },
  { id: 'water', label: 'Water pollution, sewage or spill' },
  { id: 'land', label: 'Land contamination or hazardous material' },
  { id: 'illegal-dumping', label: 'Illegal dumping and waste crime' },
  { id: 'wildlife', label: 'Wildlife or natural habitat harm' },
  { id: 'noise', label: 'Industrial or commercial noise' },
  { id: 'other', label: 'Other environmental harm' },
]);

export const ENVIRONMENTAL_DESTINATIONS = Object.freeze([
  { id: 'ontario-ca', label: 'Ontario, Canada', jurisdiction: 'Province of Ontario' },
  { id: 'new-york-us', label: 'New York State / New York City, United States', jurisdiction: 'New York State and New York City agencies' },
  { id: 'england-uk', label: 'England, United Kingdom', jurisdiction: 'England — Environment Agency and local councils' },
]);

export const ENVIRONMENTAL_ROUTES = Object.freeze([
  {
    id: 'ontario-pollution',
    destinationId: 'ontario-ca',
    provider: 'Ontario Ministry of the Environment — Pollution Reporting',
    service: 'Public reporting of pollution, illegal dumping and environmental incidents',
    incidentTypes: ['air', 'water', 'land', 'illegal-dumping', 'noise', 'wildlife', 'other'],
    authorityType: 'official-provincial-government',
    jurisdiction: 'Province of Ontario, Canada',
    sourceUrl: 'https://www.ontario.ca/page/report-pollution-and-spills',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'Ontario provides an online public pollution-reporting tool for potential incidents affecting land, water or air, illegal waste dumping and improper pesticide use.',
      'The public reporting hotline is 1-866-663-8477 and is listed as available 24 hours a day, 7 days a week.',
      'The Ministry says online reports can include date, time, location, source, issue type, weather and observed environmental effects; photos, audio or video may be uploaded through its official tool.',
    ],
    generalGuidance: [
      'Use the public reporting route if you are a witness. Legal spill-reporting duties for a person responsible for a spill are a separate process.',
      'Do not approach a spill, enter a contaminated area or handle unknown substances to collect evidence.',
    ],
    checklist: [
      'Record the date, approximate time and public location from a safe position.',
      'Describe what you observed without guessing the chemical, cause or responsible person.',
      'Note whether the event appears ongoing and any visible effect on water, land, air or wildlife.',
      'Record weather or wind conditions only if known and safe to observe.',
      'Use the Ministry public reporting tool or 24-hour public hotline.',
      'Keep the report reference privately and follow any instructions from the Ministry.',
    ],
    nextSteps: [
      { label: 'Read Ontario report pollution and spills guidance', url: 'https://www.ontario.ca/page/report-pollution-and-spills' },
      { label: 'Open Ontario public pollution reporting', url: 'https://www.ontario.ca/page/report-pollution-and-spills' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Spill response and pollution reporting should be made promptly; contact emergency services if there is immediate danger.',
    caution: 'A member of the public reporting a witnessed incident should not confuse this with the separate legal reporting obligations of a person responsible for a regulated spill.',
  },
  {
    id: 'ny-dec-violation',
    destinationId: 'new-york-us',
    provider: 'New York State Department of Environmental Conservation (DEC)',
    service: 'Report suspected environmental violations and harm to natural resources',
    incidentTypes: ['air', 'water', 'land', 'illegal-dumping', 'wildlife', 'noise', 'other'],
    authorityType: 'official-state-government',
    jurisdiction: 'New York State, United States',
    sourceUrl: 'https://www.ny.gov/services/report-environmental-violation',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'New York State directs the public to DEC to report suspected environmental violations affecting natural resources.',
      'The State asks reporters to record who, what, where, when and how, and provides a 24-hour DEC hotline at 1-844-332-3267.',
      'The State page says callers may request to file a complaint anonymously.',
    ],
    generalGuidance: [
      'If the issue is in New York City, a city agency such as DSNY or DEP may have a more specific reporting route for illegal dumping or waterway pollution.',
      'A report is an allegation for agency assessment, not proof that a violation occurred.',
    ],
    checklist: [
      'Write down what happened, where and when, and whether the event is ongoing.',
      'Record objective observations such as visible discharge, unusual colour, odour or affected wildlife.',
      'Do not trespass, confront suspected polluters or collect samples yourself.',
      'Use the DEC reporting route or 24-hour hotline and ask about anonymous reporting if needed.',
      'For a NYC-specific issue, check whether 311 or a City agency has a more specific route.',
    ],
    nextSteps: [
      { label: 'Read New York State report an environmental violation', url: 'https://www.ny.gov/services/report-environmental-violation' },
      { label: 'Open DEC environmental conservation', url: 'https://dec.ny.gov/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Ongoing pollution and wildlife impacts may require prompt authority assessment.',
    caution: 'This State route is not a substitute for emergency response. Use 911 if there is an immediate threat to life or safety.',
  },
  {
    id: 'nyc-illegal-dumping',
    destinationId: 'new-york-us',
    provider: 'NYC Department of Sanitation (DSNY)',
    service: 'Report illegal dumping on public property',
    incidentTypes: ['illegal-dumping', 'land'],
    authorityType: 'official-municipal',
    jurisdiction: 'New York City, New York, United States',
    sourceUrl: 'https://www.nyc.gov/site/dsny/what-we-do/cleaning/illegal-dumping.page',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'DSNY provides a route to report illegal dumping on public property and request removal.',
      'The City distinguishes public property reports from waste dumped on private property, which DSNY does not remove.',
      'The City advises witnesses not to approach or engage with dumpers.',
    ],
    generalGuidance: [
      'Use the report category that best matches the location and whether the dumping is ongoing, past or chronic.',
      'Do not follow a vehicle or attempt to collect evidence from a person involved.',
    ],
    checklist: [
      'Identify whether the material is on public property or private property.',
      'Record the public location, date, approximate time and material type from a safe place.',
      'Do not approach or engage with the dumper.',
      'Use the DSNY official illegal-dumping report route or NYC 311.',
      'Keep the service request number privately.',
    ],
    nextSteps: [
      { label: 'Read DSNY illegal dumping reporting instructions', url: 'https://www.nyc.gov/site/dsny/what-we-do/cleaning/illegal-dumping.page' },
      { label: 'Open NYC 311', url: 'https://portal.311.nyc.gov/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Active dumping and public safety conditions should be reported promptly.',
    caution: 'DSNY does not remove unwanted items from private property. Do not approach or engage with suspected dumpers.',
  },
  {
    id: 'nyc-waterway',
    destinationId: 'new-york-us',
    provider: 'NYC Department of Environmental Protection (DEP)',
    service: 'Report waterway pollution and suspected illicit discharge',
    incidentTypes: ['water', 'land', 'illegal-dumping'],
    authorityType: 'official-municipal',
    jurisdiction: 'New York City, New York, United States',
    sourceUrl: 'https://www.nyc.gov/site/dep/water/trash-in-waterways.page',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'NYC DEP directs residents to 311 for waterway complaints involving floatables, trash, oil, gasoline, sewage, unusual water colour and suspected illicit discharge.',
      'The City lists separate 311 categories for dry-weather sewage discharge, dumping into catch basins or sewers and oil spills.',
    ],
    generalGuidance: [
      'Describe the waterway or public access point and what you observed; do not enter water or approach an outfall.',
      'If a chemical or oil spill appears active, use the official urgent reporting route and keep a safe distance.',
    ],
    checklist: [
      'Identify the public waterway, catch basin or outfall location.',
      'Record the date, approximate time, water appearance and whether the condition is ongoing.',
      'Do not touch, sample or enter polluted water.',
      'Use the matching NYC 311 waterway or pollution complaint category.',
      'Keep the service request reference privately and follow any agency instructions.',
    ],
    nextSteps: [
      { label: 'Read NYC DEP trash in waterways reporting routes', url: 'https://www.nyc.gov/site/dep/water/trash-in-waterways.page' },
      { label: 'Open NYC 311', url: 'https://portal.311.nyc.gov/' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Ongoing water pollution can spread; report promptly and avoid contact with affected water.',
    caution: 'This is a NYC municipal reporting route. Do not treat it as a substitute for emergency response or state / federal spill reporting.',
  },
  {
    id: 'england-environment-agency',
    destinationId: 'england-uk',
    provider: 'UK Government — Report an environmental problem',
    service: 'Find the correct Environment Agency or local council reporting route',
    incidentTypes: ['air', 'water', 'land', 'illegal-dumping', 'wildlife', 'noise', 'other'],
    authorityType: 'official-national-government',
    jurisdiction: 'England, United Kingdom',
    sourceUrl: 'https://www.gov.uk/report-environmental-problem',
    lastVerified: '2026-12-28',
    officialGuidance: [
      'The UK Government says the correct reporting route depends on the environmental problem and distinguishes England from Wales, Scotland and Northern Ireland.',
      'The guidance directs water pollution, land pollution, damage to nature, waste crime and other incidents to different authorities.',
      'The Environment Agency incident hotline is 0800 80 70 60 and is listed as a 24-hour service for specified incidents in England.',
      'The guidance directs some issues such as local smells, litter, fly-tipping and noise to the local council.',
    ],
    generalGuidance: [
      'Choose the issue-specific route rather than sending every concern to one general department.',
      'If the event is outside England, use the separate devolved-nation reporting route.',
    ],
    checklist: [
      'Identify whether the issue is water pollution, land pollution, waste crime, wildlife damage, odour, noise or another incident.',
      'Confirm that the incident is in England; other UK nations use different reporting routes.',
      'Record what you saw, the public location, approximate time and whether it is ongoing.',
      'Use the UK Government page to open the correct Environment Agency or local council reporting channel.',
      'Keep the report reference privately and follow any authority instructions.',
    ],
    nextSteps: [
      { label: 'Open UK Government environmental reporting guide', url: 'https://www.gov.uk/report-environmental-problem' },
      { label: 'Find your local council', url: 'https://www.gov.uk/find-local-council' },
    ],
    timeSensitive: true,
    timeSensitiveReason: 'The correct authority depends on incident type and location; report active pollution promptly.',
    caution: 'This record covers England. Wales, Scotland and Northern Ireland have separate incident-reporting routes.',
  },
]);

export function getEnvironmentalDestination(id) {
  return ENVIRONMENTAL_DESTINATIONS.find((item) => item.id === id) || null;
}

export function filterEnvironmentalRoutes({ destinationId = 'all', incidentType = 'all', query = '' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return ENVIRONMENTAL_ROUTES.filter((route) => {
    const destinationMatches = destinationId === 'all' || route.destinationId === destinationId;
    const incidentMatches = incidentType === 'all' || route.incidentTypes.includes(incidentType);
    const text = [route.provider, route.service, route.jurisdiction].join(' ').toLowerCase();
    return destinationMatches && incidentMatches && (!needle || text.includes(needle));
  });
}

export function getEnvironmentalSourceFreshness(route, today = ENVIRONMENTAL_REVIEWED_AT) {
  if (!route?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(route.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check official instructions' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function validateEnvironmentalFilters(filters) {
  const errors = [];
  if (filters.destinationId !== 'all' && !getEnvironmentalDestination(filters.destinationId)) errors.push('Choose a listed jurisdiction.');
  if (filters.incidentType !== 'all' && !INCIDENT_TYPES.some((item) => item.id === filters.incidentType)) errors.push('Choose a supported incident type.');
  return { ok: errors.length === 0, errors };
}

export function getEnvironmentalEmptyState() {
  return { title: 'No matching reporting route found', message: 'Try another incident category or destination. A missing listing does not mean that an authority has no reporting process.' };
}

export function getEnvironmentalSafetyNotice() {
  return 'Do not enter contaminated areas, touch unknown substances, collect samples, trespass or confront suspected polluters. Move to a safe location and call emergency services if people are in immediate danger.';
}

export function getEnvironmentalPrivacyNotice() {
  return 'This preparation tool does not need your passport number, home address, private contact details or identity documents. Use the official authority form for any contact details it requires.';
}

export function getEnvironmentalEvidenceChecklist() {
  return [
    'Record the date and approximate time from a safe location.',
    'Describe what you observed without guessing the pollutant, cause or responsible person.',
    'Note the public location or nearest public landmark; provide exact coordinates only through the official reporting channel if requested.',
    'Record whether the event appears ongoing and any visible effect on water, land, air, plants or wildlife.',
    'Note weather or wind conditions only if known and safe to observe.',
    'Take photographs or video only from a safe, lawful public place and avoid unnecessary faces, number plates or private details.',
    'Do not touch, sample, smell closely or move unknown substances or waste.',
  ];
}

export function buildEnvironmentalReportDraft(input) {
  const errors = [];
  if (!INCIDENT_TYPES.some((item) => item.id === input?.incidentType)) errors.push('Choose an incident category.');
  if (!String(input?.date || '').match(/^\d{4}-\d{2}-\d{2}$/)) errors.push('Enter the incident date.');
  if (!String(input?.location || '').trim()) errors.push('Enter a general public location or landmark.');
  if (!String(input?.observations || '').trim()) errors.push('Describe what you observed.');
  if (String(input?.observations || '').length > 600) errors.push('Keep observations under 600 characters.');
  if (/\b\d{10,17}\b|\b\d{12}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input?.observations || '')) errors.push('Remove personal contact details and identity numbers.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    draft: [
      'Incident category: ' + INCIDENT_TYPES.find((item) => item.id === input.incidentType).label,
      'Date: ' + input.date,
      'Approximate time: ' + (input.time || 'Not known'),
      'General public location: ' + input.location.trim(),
      'Observed facts: ' + input.observations.trim(),
      'Ongoing: ' + (input.ongoing ? 'Possibly ongoing' : 'Not known / not ongoing'),
      'Please advise the correct reporting route and whether further information is required.',
    ].join('\n'),
  };
}
