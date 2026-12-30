export const PUBLIC_FIRE_SERVICE_TYPES = Object.freeze([
  {
    id: 'emergency-contact',
    title: 'Emergency contact information',
    publicFields: ['Official public emergency number', 'Authority that publishes the number', 'Date last confirmed'],
    exclusions: ['Do not invent a local number.', 'Do not promise that this directory dispatches responders.'],
  },
  {
    id: 'station-address',
    title: 'Public station address',
    publicFields: ['Official station name', 'Public street address', 'District or municipal jurisdiction'],
    exclusions: ['Do not infer station entrance or restricted access instructions.', 'Do not publish staff home addresses.'],
  },
  {
    id: 'fire-prevention',
    title: 'Fire prevention information',
    publicFields: ['Public prevention leaflets', 'Official inspection enquiry process', 'Public safety campaign notices'],
    exclusions: ['Do not claim an inspection has passed without a published record.', 'Do not provide technical advice beyond official public guidance.'],
  },
  {
    id: 'community-training',
    title: 'Community awareness and training',
    publicFields: ['Public programme description', 'Published eligibility or audience', 'Official registration channel'],
    exclusions: ['Do not invent dates, seats or registration availability.', 'Do not collect participant identity documents.'],
  },
  {
    id: 'school-awareness',
    title: 'School and community awareness sessions',
    publicFields: ['Public education programme information', 'School or community enquiry contact', 'Published learning materials'],
    exclusions: ['Do not publish student information or staff rosters.', 'Do not imply a school is certified based on a session listing.'],
  },
  {
    id: 'inspection-request',
    title: 'Public inspection or advisory request',
    publicFields: ['Competent authority', 'Published request procedure', 'Required public form or reference'],
    exclusions: ['Do not promise inspection outcomes or timelines.', 'Do not present this guide as an inspection certificate.'],
  },
  {
    id: 'public-notice',
    title: 'Public notices and advisories',
    publicFields: ['Notice title', 'Issuing authority', 'Publication date', 'Official source URL'],
    exclusions: ['Do not present an old notice as current.', 'Do not remove context from a safety advisory.'],
  },
  {
    id: 'jurisdiction',
    title: 'Jurisdiction and service area',
    publicFields: ['Published district or local authority boundary', 'Source map or official description', 'Boundary review date'],
    exclusions: ['Do not infer station response coverage from distance.', 'Do not publish dispatch boundaries unless officially public.'],
  },
  {
    id: 'accessibility',
    title: 'Accessible public service information',
    publicFields: ['Accessible-format public information', 'Public enquiry contact', 'Published accessibility accommodation process'],
    exclusions: ['Do not collect health diagnoses.', 'Do not guarantee a specific accommodation without authority confirmation.'],
  },
  {
    id: 'correction',
    title: 'Directory correction and feedback',
    publicFields: ['Official correction channel', 'Information required to identify the public record', 'Acknowledgement reference process'],
    exclusions: ['Do not publish private correspondence or personal contact details.', 'Do not mark a correction as accepted before confirmation.'],
  },
]);

export const COVERAGE_REVIEW_DIMENSIONS = Object.freeze([
  { id: 'source', label: 'Official source', question: 'Is the station or service listed on an official State/UT or local authority source?' },
  { id: 'identity', label: 'Station identity', question: 'Do the station name and public address match the official record?' },
  { id: 'jurisdiction', label: 'Jurisdiction', question: 'Is the district or local authority explicitly stated in the source?' },
  { id: 'date', label: 'Source date', question: 'Is the publication date or last-checked date recorded?' },
  { id: 'service', label: 'Service category', question: 'Is the entry clearly labelled as education, inspection, contact or station directory information?' },
  { id: 'availability', label: 'Availability', question: 'Have response time, staffing and live readiness been left unknown unless officially published?' },
  { id: 'duplicate', label: 'Duplicate check', question: 'Have possible duplicate names and addresses been flagged for authority confirmation?' },
  { id: 'privacy', label: 'Operational privacy', question: 'Does the entry avoid staff rosters, access controls and internal operational details?' },
]);

export function validateStationEntry(entry) {
  const errors = [];
  if (!String(entry?.stationName || '').trim()) errors.push('Station name is required.');
  if (!String(entry?.authority || '').trim()) errors.push('Responsible fire authority is required.');
  if (!String(entry?.publicAddress || '').trim()) errors.push('Public address or published locality is required.');
  if (!String(entry?.sourceUrl || '').startsWith('https://')) errors.push('Use an official HTTPS source URL.');
  if (!entry?.sourceDate) errors.push('Record the source publication or last-checked date.');
  if (entry?.responseTime !== undefined && entry.responseTime !== '') errors.push('Do not add estimated response times unless they are explicitly published by the authority.');
  if (entry?.staffing !== undefined && entry.staffing !== '') errors.push('Do not add operational staffing information to the public directory.');
  return errors;
}

export function compareStationEntries(left, right) {
  const normalize = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  const sameName = normalize(left?.stationName) && normalize(left.stationName) === normalize(right?.stationName);
  const sameAddress = normalize(left?.publicAddress) && normalize(left.publicAddress) === normalize(right?.publicAddress);
  const sameAuthority = normalize(left?.authority) && normalize(left.authority) === normalize(right?.authority);
  return {
    possibleDuplicate: Boolean(sameName && (sameAddress || sameAuthority)),
    sameName: Boolean(sameName),
    sameAddress: Boolean(sameAddress),
    sameAuthority: Boolean(sameAuthority),
    instruction: 'Possible duplicates require confirmation from the authority; do not merge records automatically.',
  };
}

export function reviewCoverageAnswers(answers = {}) {
  const total = COVERAGE_REVIEW_DIMENSIONS.length;
  const completed = COVERAGE_REVIEW_DIMENSIONS.filter((item) => answers[item.id] === true).length;
  return {
    total,
    completed,
    percentage: Math.round(completed / total * 100),
    outstanding: COVERAGE_REVIEW_DIMENSIONS.filter((item) => answers[item.id] !== true).map((item) => item.question),
  };
}

export function getServiceType(id) {
  return PUBLIC_FIRE_SERVICE_TYPES.find((item) => item.id === id) || null;
}

export function serviceTypeSearch(query) {
  const term = String(query || '').trim().toLowerCase();
  if (!term) return PUBLIC_FIRE_SERVICE_TYPES;
  return PUBLIC_FIRE_SERVICE_TYPES.filter((item) => [item.title, item.publicFields.join(' '), item.exclusions.join(' ')].join(' ').toLowerCase().includes(term));
}
