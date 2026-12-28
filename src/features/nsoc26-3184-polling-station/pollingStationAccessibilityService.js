export const ECI_SOURCE_CHECKED_AT = '2026-12-28';
export const STATION_SNAPSHOT_MAX_AGE_DAYS = 180;

export const POLLING_AMF_ITEMS = Object.freeze([
  { id: 'ground-floor', title: 'Ground-floor / step-free access', detail: 'Confirm the station room is on the ground floor or has an accessible step-free route.' },
  { id: 'accessible-approach', title: 'Accessible approach route', detail: 'Check the path from the public road, gate and parking / drop-off point.' },
  { id: 'ramp', title: 'Ramp with usable gradient and handrail', detail: 'Check ramp continuity, slope, surface, landing and handrail; a ramp label alone is not proof of usability.' },
  { id: 'drinking-water', title: 'Drinking water', detail: 'Confirm a safe drinking-water point is available and reachable.' },
  { id: 'shade-waiting', title: 'Shaded waiting area', detail: 'Confirm a shaded waiting space is available for electors.' },
  { id: 'accessible-toilet', title: 'Toilet with water and accessible approach', detail: 'Check the toilet is open, has water and can be reached by electors with mobility needs.' },
  { id: 'lighting', title: 'Adequate lighting', detail: 'Check the entrance, queue, waiting area and voting compartment are adequately lit.' },
  { id: 'voting-compartment', title: 'Standard voting compartment', detail: 'Confirm the compartment offers privacy and usable access.' },
  { id: 'signage', title: 'Clear polling-station signage', detail: 'Check station details, entrance direction and voter facilitation signs are visible.' },
  { id: 'queue-benches', title: 'Benches at regular queue intervals', detail: 'Check that seats are available for electors who need to sit while waiting.' },
  { id: 'voter-assistance-booth', title: 'Voter Assistance Booth (VAB)', detail: 'Confirm a visible help point is available to guide electors to the correct polling station / booth.' },
  { id: 'wheelchair', title: 'Wheelchair / mobility assistance', detail: 'Confirm the current poll-day arrangement with the polling officials or Saksham / ECINET channel.' },
  { id: 'volunteer', title: 'Trained volunteer assistance', detail: 'Check whether an official volunteer or polling staff member can assist without compromising voter choice or secrecy.' },
  { id: 'braille-access', title: 'Braille / accessible voting support', detail: 'Ask polling officials about current Braille and accessible EVM / voter-slip arrangements where applicable.' },
]);

export const ECI_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'elector-search',
    title: 'ECI Electoral Search — find current polling station',
    url: 'https://electoralsearch.eci.gov.in/',
    sourceType: 'official-elector-service',
    summary: 'Use the official ECI service to look up current electoral-roll and polling-station information. This guide does not ask for or store an EPIC number.',
    checkedAt: ECI_SOURCE_CHECKED_AT,
  },
  {
    id: 'eci-electors',
    title: 'Election Commission of India — Electors services',
    url: 'https://www.eci.gov.in/electors',
    sourceType: 'official-elector-service',
    summary: 'Official entry point for electoral services, polling-station lookup, ERO / BLO information and complaint channels.',
    checkedAt: ECI_SOURCE_CHECKED_AT,
  },
  {
    id: 'eci-pwd',
    title: 'ECI — Voters with disabilities',
    url: 'https://www.eci.gov.in/persons-with-disabilities',
    sourceType: 'official-accessibility-guidance',
    summary: 'ECI overview of accessible election initiatives, ramps, wheelchairs, assistance and other PwD voter facilities.',
    checkedAt: ECI_SOURCE_CHECKED_AT,
  },
  {
    id: 'saksham',
    title: 'Saksham ECI App — accessibility and assistance',
    url: 'https://www.eci.gov.in/saksham-app',
    sourceType: 'official-app-guidance',
    summary: 'Official information about polling-station information, wheelchair / pick-up assistance and accessibility support for voters with disabilities.',
    checkedAt: ECI_SOURCE_CHECKED_AT,
  },
  {
    id: 'eci-amf-2026',
    title: 'ECI Press Note — Assured Minimum Facilities, 22 March 2026',
    url: 'https://www.eci.gov.in/eci-backend/public/api/download?url=LMAhAK6sOPBp%2FNFF0iRfXbEB1EVSLT41NNLRjYNJJP1KivrUxbfqkDatmHy12e%2FzBiU51zPFZI5qMtjV1qgjFg193XTtp6Zn6FU9qB%2FYxKh%2BgI3QqAwd7aRKZhSAoynmCSv%2B1yJkuMeCkTzY9fhBvw%3D%3D',
    sourceType: 'official-election-direction',
    summary: 'ECI press note listing poll-day minimum facilities and voter assistance, including water, shaded waiting, toilets, lighting, ramps, signage, benches and Voter Assistance Booths.',
    checkedAt: ECI_SOURCE_CHECKED_AT,
  },
  {
    id: 'voter-helpline',
    title: 'ECI Voter Helpline — 1950',
    url: 'https://www.eci.gov.in/',
    sourceType: 'official-contact',
    summary: 'Call 1950 with the local STD code where required, or use the official ECI contact / grievance route for assistance.',
    checkedAt: ECI_SOURCE_CHECKED_AT,
  },
]);

export const POLL_DAY_PREPARATION = Object.freeze([
  'Check your current polling station using the official ECI electoral search shortly before poll day; do not rely on an old voter slip or a saved address.',
  'Confirm the station name, building and entrance with the current official lookup or local election office.',
  'If you need wheelchair, transport or volunteer assistance, request it through Saksham / ECINET or the official local election contact before poll day.',
  'Carry an identity document accepted by the current ECI instructions. This checklist does not collect or store identity numbers.',
  'Use the Voter Assistance Booth or polling officials for directions if the station / booth has changed.',
  'If a ramp, toilet, water point or other facility is unavailable, tell the Presiding Officer / polling officials and use the official grievance channel.',
  'Do not photograph ballots, EVM screens, marked voter slips or other voters; preserve voting secrecy.',
]);

export const ACCESSIBILITY_OBSERVATION_GUIDANCE = Object.freeze([
  'Describe the public facility gap, such as a blocked ramp, missing signage, inaccessible toilet or absent drinking water.',
  'Record only the polling-station public name / location, date and approximate time if necessary for the authority to investigate.',
  'Do not include a voter name, EPIC number, electoral-roll serial number, phone number, disability diagnosis or photograph of another voter.',
  'Do not record or share how a person voted, ballot choices, EVM contents or any information that could compromise secrecy.',
  'Report the issue to the Presiding Officer / polling officials and the District Election Officer / Chief Electoral Officer through official channels.',
  'For a PwD assistance request, use the official Saksham / ECINET service or ask the election office; this guide does not submit the request.',
]);

export function normaliseEciText(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getPollingFacilityItem(id) {
  return POLLING_AMF_ITEMS.find((item) => item.id === id) || null;
}

export function getStationSnapshotStatus(snapshot, today = new Date().toISOString().slice(0, 10)) {
  if (!snapshot) return { status: 'unknown', label: 'No public station snapshot' };
  if (snapshot.boundaryChanged) return { status: 'review-required', label: 'Polling-station boundary / assignment change reported — recheck ECI' };
  if (!snapshot.lastVerifiedAt || !isValidDate(snapshot.lastVerifiedAt)) return { status: 'unknown', label: 'Verification date missing or invalid' };
  const age = Date.parse(today + 'T00:00:00Z') - Date.parse(snapshot.lastVerifiedAt + 'T00:00:00Z');
  if (age < 0) return { status: 'unknown', label: 'Verification date is in the future' };
  if (age > STATION_SNAPSHOT_MAX_AGE_DAYS * 86400000) return { status: 'stale', label: 'Old station snapshot — recheck boundary and location' };
  return { status: 'current', label: 'Recent public snapshot — still confirm current ECI assignment' };
}

export function validateStationSnapshot(input) {
  const errors = [];
  const stationName = normaliseEciText(input?.stationName);
  const locality = normaliseEciText(input?.locality);
  const district = normaliseEciText(input?.district);
  const state = normaliseEciText(input?.state);
  const sourceUrl = normaliseEciText(input?.sourceUrl);
  const lastVerifiedAt = normaliseEciText(input?.lastVerifiedAt);
  const electionCycle = normaliseEciText(input?.electionCycle);
  if (stationName.length < 2 || stationName.length > 160) errors.push('Enter a public polling-station name.');
  if (locality.length < 2 || locality.length > 120) errors.push('Enter a public locality or ward.');
  if (district.length < 2 || district.length > 100) errors.push('Enter a district.');
  if (state.length < 2 || state.length > 80) errors.push('Enter a state or union territory.');
  if (!/^https:\/\//i.test(sourceUrl)) errors.push('Provide an official HTTPS source link.');
  if (!isValidDate(lastVerifiedAt)) errors.push('Enter a valid public-source verification date.');
  if (electionCycle.length > 80) errors.push('Election cycle label is too long.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    snapshot: {
      id: normaliseEciText(input.id) || 'station-' + Date.now(),
      stationName,
      locality,
      district,
      state,
      sourceUrl,
      lastVerifiedAt,
      electionCycle,
      boundaryChanged: Boolean(input.boundaryChanged),
      boundaryChangeNote: normaliseEciText(input.boundaryChangeNote).slice(0, 200),
      provenance: 'Public-source snapshot submitted by user; not an individual voter assignment',
    },
  };
}

export function validateFacilityObservation(input) {
  const errors = [];
  const stationPublicName = normaliseEciText(input?.stationPublicName);
  const facilityId = normaliseEciText(input?.facilityId);
  const observedAt = normaliseEciText(input?.observedAt);
  const details = normaliseEciText(input?.details);
  const location = normaliseEciText(input?.location);
  const sensitivePatterns = [
    /\b(?:epic|voter id|elector photo identity|roll serial|serial number|aadhaar|phone number|mobile number|disability diagnosis)\b/i,
    /\b\d{10,12}\b/,
    /\b[A-Z]{3}\d{7}\b/i,
  ];
  if (stationPublicName.length < 2 || stationPublicName.length > 160) errors.push('Enter the public polling-station name.');
  if (!getPollingFacilityItem(facilityId)) errors.push('Choose a facility from the checklist.');
  if (!isValidDate(observedAt)) errors.push('Enter the date of observation.');
  if (location.length > 160) errors.push('Public location detail must be 160 characters or fewer.');
  if (details.length < 10 || details.length > 500) errors.push('Describe the facility issue in 10 to 500 characters.');
  if (sensitivePatterns.some((pattern) => pattern.test([details, location].join(' ')))) errors.push('Remove voter identifiers, personal contact details and disability or health information.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    observation: {
      id: 'observation-' + Date.now(),
      stationPublicName,
      facilityId,
      observedAt,
      location,
      details,
      status: 'draft-not-submitted',
      createdAt: new Date().toISOString(),
      privacy: 'non-identifying-observation-only',
      notice: 'This is a local draft only. It has not been sent to the Presiding Officer, DEO or ECI.',
    },
  };
}

export function getFacilityChecklistSummary(completedIds) {
  const completed = new Set(completedIds || []);
  const total = POLLING_AMF_ITEMS.length;
  const count = POLLING_AMF_ITEMS.filter((item) => completed.has(item.id)).length;
  return {
    completed: count,
    total,
    percent: Math.round((count / total) * 100),
    label: count === total ? 'Checklist completed' : count + ' of ' + total + ' facilities checked',
  };
}

export function createOfflineChecklistText(completedIds) {
  const completed = new Set(completedIds || []);
  return [
    'Polling-station accessibility readiness checklist',
    'Print this checklist or save it for offline reference.',
    'Station assignment and boundaries must be rechecked through official ECI services.',
    '',
    ...POLLING_AMF_ITEMS.map((item) => (completed.has(item.id) ? '[x] ' : '[ ] ') + item.title + ' — ' + item.detail),
    '',
    'Do not record voter ID numbers, EPIC, roll serials, disability diagnoses or vote choices.',
    'Official lookup: https://electoralsearch.eci.gov.in/',
    'Official assistance: https://www.eci.gov.in/saksham-app',
    'Voter Helpline: 1950 (local STD code may be required).',
  ].join('\n');
}

export function getStationBoundaryNotice() {
  return 'Polling-station locations, part numbers and assignments can change after electoral-roll revisions, rationalisation or delimitation. This guide does not determine an individual’s assigned station. Always recheck the current assignment through ECI Electoral Search or the Voter Helpline.';
}

export function getVoterPrivacyNotice() {
  return 'Never enter an EPIC / voter ID number, electoral-roll serial, voter name, phone number, disability diagnosis or vote choice. Station lookup is performed only on the official ECI service and this guide does not receive or store the result.';
}

export function getAccessibilityReportNotice() {
  return 'Observations are non-identifying drafts. They are not automatically submitted. Report urgent poll-day barriers directly to polling officials / the Presiding Officer and use official DEO / CEO / ECI grievance channels.';
}

export function getECIContactSummary() {
  return 'For voter information, use the official ECI electoral search or call Voter Helpline 1950 (add the local STD code where required). For wheelchair, pick-and-drop or assistance requests, use the current Saksham / ECINET service and confirm the arrangement with local election officials.';
}
