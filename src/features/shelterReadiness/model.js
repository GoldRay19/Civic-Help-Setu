export const attributes = ['stepFree', 'ramps', 'accessibleToilet', 'accessibleSignage', 'routeContinuity',
  'routeWayfinding', 'backupPower', 'communication', 'familyArea', 'serviceAnimals', 'quietArea',
  'visualAlerts', 'caregiverSpace', 'medicalSupport'];
export const transports = ['accessibleTransport', 'roadAccess', 'pickup'];
export const auditTargets = ['shelter', 'approachRoute'];
export const auditValues = ['yes', 'no', 'unknown'];
export const auditConfidence = ['directObservation', 'communityReport'];
export const reportKinds = ['volunteer', 'unverified'];
export const reportReasons = ['featureMismatch', 'capacityUnclear', 'transportConcern', 'routeAccessConcern', 'unsafeFacility'];
export const capacityStates = ['available', 'full', 'unknown'];
export const states = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];
export const sources = {
  balasore: {
    authority: 'Balasore District Disaster Management Authority / OSDMA',
    title: 'Balasore District Disaster Management Plan 2025–26',
    url: 'https://www.osdma.org/wp-content/uploads/2019/05/BALASORE_DDMP_2025-26.pdf',
    period: '2025–26', checked: '2026-12-24',
    section: 'Bhogarai shelter table',
    evacuationReference: 'https://www.osdma.org/wp-content/uploads/2019/05/BALASORE_DDMP_2025-26.pdf#page=326',
    evacuationSection: 'Chapter 12, flood preparedness, item 17',
  },
};

// Only public facility names and coordinates from the district plan are retained.
// The plan does not verify current opening, accessibility or capacity.
const rows = [
  ['analia-nodal', 'Analia Govt. Nodal', 21.701453, 87.460745],
  ['analia-east', 'Analia East UGUP', 21.7006, 87.470763],
  ['simanta', 'Simanta High School', 21.701429, 87.460588],
  ['khedsahi', 'Khedsahi UGUP', 21.696257, 87.45911],
  ['barbatia', 'Barbatia Janardan High School', 21.686298, 87.326163],
];
export const facilities = rows.map(([id, name, lat, lon]) => ({
  id, name, lat, lon, state: 'Odisha', district: 'Balasore', source: 'balasore',
  attributes: {}, transport: {}, capacity: { state: 'unknown', observedAt: null, provenance: 'official' },
}));

export function capacityConfidence(capacity, now = Date.now()) {
  if (!capacity || !['available', 'full'].includes(capacity.state) || !capacity.observedAt) return 'unknown';
  const time = Date.parse(capacity.observedAt);
  if (!Number.isFinite(time) || time > now) return 'unknown';
  // This is a display caution, never an availability guarantee.
  return now - time > 60 * 60 * 1000 ? 'stale' : 'recentUnconfirmed';
}

export function checkFreshness(check, now = Date.now()) {
  const time = Date.parse(check?.capacity?.observedAt);
  if (!check?.authorityChecked || !Number.isFinite(time) || time > now) return 'unknown';
  return now - time > 3600000 ? 'stale' : 'recent';
}

export function filterFacilities({ state = '', district = '', required = [], includeUnknown = false } = {}) {
  if (required.some(key => !attributes.includes(key))) return [];
  return facilities.filter(f => (!state || f.state === state) && (!district || f.district === district) &&
    required.every(key => f.attributes[key] === true || (includeUnknown && f.attributes[key] == null)));
}

export function matchExplanation(facility, required) {
  const confirmed = required.filter(key => facility.attributes[key] === true);
  const unknown = required.filter(key => facility.attributes[key] == null);
  const unavailable = required.filter(key => facility.attributes[key] === false);
  return { confirmed, unknown, unavailable };
}

export function validReport(body) {
  return Boolean(body && Object.keys(body).every(k => ['facilityId', 'kind', 'reason', 'consent'].includes(k)) &&
    facilities.some(f => f.id === body.facilityId) && reportKinds.includes(body.kind) &&
    reportReasons.includes(body.reason) && body.consent === true);
}

export function createCommunityAudit(input, now = Date.now()) {
  const allowedKeys = ['facilityId', 'target', 'attribute', 'value', 'confidence', 'observedAt'];
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
    Object.keys(input).some(key => !allowedKeys.includes(key)) ||
    !facilities.some(facility => facility.id === input.facilityId) ||
    !auditTargets.includes(input.target) || ![...attributes, ...transports].includes(input.attribute) ||
    !auditValues.includes(input.value) || !auditConfidence.includes(input.confidence)) {
    return { valid: false, error: 'invalid' };
  }
  const timestamp = Date.parse(input.observedAt);
  if (!Number.isFinite(timestamp) || timestamp > now) return { valid: false, error: 'invalidTime' };
  return {
    valid: true,
    record: {
      facilityId: input.facilityId,
      target: input.target,
      attribute: input.attribute,
      value: input.value,
      confidence: input.confidence,
      observedAt: new Date(timestamp).toISOString(),
      provenance: 'community-unverified',
    },
  };
}

export function summarizeCommunityAudits(records, facilityId, target, attribute) {
  const matching = (records || []).filter(record => record.facilityId === facilityId &&
    record.target === target && record.attribute === attribute);
  if (!matching.length) return { status: 'unverified', value: 'unknown', confidence: 'none', lastAuditedAt: null, count: 0 };
  const latest = [...matching].sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))[0];
  const observedValues = new Set(matching.map(record => record.value).filter(value => value !== 'unknown'));
  if (observedValues.size > 1) {
    return { status: 'conflicting', value: 'unknown', confidence: 'conflicting', lastAuditedAt: latest.observedAt, count: matching.length };
  }
  if (latest.value === 'unknown') {
    return { status: 'unverified', value: 'unknown', confidence: latest.confidence, lastAuditedAt: latest.observedAt, count: matching.length };
  }
  return { status: 'communityObservation', value: latest.value, confidence: latest.confidence, lastAuditedAt: latest.observedAt, count: matching.length };
}

export function printableSummary(list, required, communityAudits = []) {
  return ['Shelter readiness directory', 'Confirm availability, accessibility and transport with emergency authorities.',
    'Requested features: ' + (required.join(', ') || 'None selected'),
    'Community audits below are user-entered and unverified; conflicting observations are not resolved.',
    ...list.flatMap(f => [f.name + ' · ' + f.district + ', ' + f.state,
      'Features: ' + attributes.map(key => key + ': ' + (f.attributes[key] == null ? 'unknown' : f.attributes[key] ? 'listed' : 'not listed')).join('; '),
      'Capacity: ' + capacityConfidence(f.capacity), sources[f.source].title + ' · checked ' + sources[f.source].checked,
      sources[f.source].url]),
    'LOCAL ROUTE AUDIT NOTES',
    ...communityAudits.map(record => {
      const facility = facilities.find(item => item.id === record.facilityId);
      return `${facility?.name || 'Unknown listed shelter'} · ${record.target} · ${record.attribute}: ${record.value} · ${record.confidence} · ${record.observedAt} · unverified community observation`;
    })].join('\n');
}

export function matchStatus(facility, required, confirmation, now = Date.now()) {
  const effective = { ...facility.attributes, ...(checkFreshness(confirmation, now) === 'recent' ? confirmation.attributes : {}) };
  const missing = required.filter(key => effective[key] !== true);
  const recent = confirmation?.authorityChecked === true &&
    capacityConfidence(confirmation.capacity, now) === 'recentUnconfirmed' &&
    confirmation.capacity.state === 'available';
  return { missing, readyForFollowUp: missing.length === 0 && Boolean(recent) };
}
