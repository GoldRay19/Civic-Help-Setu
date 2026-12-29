export const BUS_STOP_FEATURES = Object.freeze([
  { key: 'shelter', label: 'Weather shelter', help: 'A roof or covered waiting area.' },
  { key: 'seating', label: 'Seating', help: 'A usable seat or resting support.' },
  { key: 'lighting', label: 'Lighting', help: 'Lighting for the waiting and boarding area.' },
  { key: 'kerbAccess', label: 'Step-free kerb access', help: 'A safe step-free connection to the boarding area.' },
  { key: 'tactilePaving', label: 'Tactile guidance', help: 'Tactile paving that supports wayfinding.' },
  { key: 'routeSignage', label: 'Route and stop signage', help: 'Readable stop identity and route information.' },
]);

export const FEATURE_VALUES = Object.freeze(['yes', 'no', 'unknown']);
export const RECORD_STALE_DAYS = 180;
export const STORAGE_KEY = 'civic-help-setu.bus-stop-audit.v1';

export const DEMO_STOPS = Object.freeze([
  {
    id: 'demo-central-market',
    name: 'Sample Central Market Stop',
    locality: 'Illustrative locality',
    district: 'Demo district',
    sourceType: 'demo',
    moderationStatus: 'illustrative',
    lastVerifiedAt: null,
    note: 'Fictional demonstration record. Not a real stop or an official inventory entry.',
    features: { shelter: 'unknown', seating: 'unknown', lighting: 'unknown', kerbAccess: 'unknown', tactilePaving: 'unknown', routeSignage: 'unknown' },
  },
  {
    id: 'demo-community-clinic',
    name: 'Sample Community Clinic Stop',
    locality: 'Illustrative locality',
    district: 'Demo district',
    sourceType: 'demo',
    moderationStatus: 'illustrative',
    lastVerifiedAt: null,
    note: 'Fictional demonstration record. Replace only with a verified authority inventory.',
    features: { shelter: 'unknown', seating: 'unknown', lighting: 'unknown', kerbAccess: 'unknown', tactilePaving: 'unknown', routeSignage: 'unknown' },
  },
]);

export function normalizeFeatureValues(features = {}) {
  return Object.fromEntries(
    BUS_STOP_FEATURES.map(({ key }) => [
      key,
      FEATURE_VALUES.includes(features[key]) ? features[key] : 'unknown',
    ]),
  );
}

export function assessStopAccessibility(stop) {
  if (!stop || stop.sourceType !== 'official' || stop.moderationStatus !== 'verified') {
    return { status: 'not-assessed', label: 'Not assessed', reason: 'Only a current, verified official inventory can support an accessibility assessment.' };
  }

  const features = normalizeFeatureValues(stop.features);
  const missing = BUS_STOP_FEATURES.filter(({ key }) => features[key] !== 'yes').map(({ label }) => label);
  if (missing.length === 0) {
    return { status: 'verified-features-present', label: 'All listed features verified present', reason: 'This is a feature checklist, not a certification or guarantee of an accessible journey.' };
  }
  return {
    status: 'gaps-recorded',
    label: 'One or more features not confirmed present',
    reason: `Not confirmed present: ${missing.join(', ')}.`,
  };
}

export function isRecordStale(record, now = Date.now()) {
  if (!record?.lastVerifiedAt || record.sourceType !== 'official' || record.moderationStatus !== 'verified') return true;
  const timestamp = Date.parse(record.lastVerifiedAt);
  if (!Number.isFinite(timestamp)) return true;
  return now - timestamp > RECORD_STALE_DAYS * 24 * 60 * 60 * 1000;
}

export function filterStops(stops, { query = '', source = 'all', feature = 'all' } = {}) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  return stops.filter((stop) => {
    const searchable = [stop.name, stop.locality, stop.district].filter(Boolean).join(' ').toLocaleLowerCase();
    const matchesQuery = !normalizedQuery || searchable.includes(normalizedQuery);
    const matchesSource = source === 'all' || stop.sourceType === source;
    const matchesFeature = feature === 'all' || normalizeFeatureValues(stop.features)[feature] === 'yes';
    return matchesQuery && matchesSource && matchesFeature;
  });
}

export function validateObservation(input) {
  const errors = {};
  if (!input.name?.trim()) errors.name = 'Enter the stop name or a clear nearby landmark.';
  if (!input.locality?.trim()) errors.locality = 'Enter a locality or neighbourhood.';
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) errors.observedAt = 'Choose a valid observation date.';
  if (input.note?.length > 500) errors.note = 'Keep the note within 500 characters.';
  return errors;
}

export function createObservation(input, id = `observation-${Date.now()}`) {
  const errors = validateObservation(input);
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      name: input.name.trim(),
      locality: input.locality.trim(),
      district: input.district?.trim() || 'Not supplied',
      sourceType: 'citizen-observation',
      moderationStatus: 'pending-review',
      submittedAt: new Date(input.observedAt).toISOString(),
      lastVerifiedAt: null,
      note: input.note?.trim() || '',
      features: normalizeFeatureValues(input.features),
    },
  };
}

export function buildImprovementReport(stop) {
  const features = normalizeFeatureValues(stop.features);
  const lines = [
    `BUS STOP IMPROVEMENT REVIEW`,
    `Stop: ${stop.name}`,
    `Locality: ${stop.locality || 'Not supplied'}`,
    `District: ${stop.district || 'Not supplied'}`,
    `Record source: ${stop.sourceType}`,
    `Review status: ${stop.moderationStatus}`,
    '',
    'AMENITY CHECKLIST',
    ...BUS_STOP_FEATURES.map(({ key, label }) => `- ${label}: ${features[key]}`),
    '',
    'ASSESSMENT',
    assessStopAccessibility(stop).reason,
    '',
    'This report is a preparation aid. Citizen observations are unverified and must not be treated as official inventory or a formal accessibility certification.',
  ];
  return lines.join('\n');
}

export function readStoredObservations(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((record) => record && typeof record.id === 'string' && record.sourceType === 'citizen-observation')
      : [];
  } catch {
    return [];
  }
}

export function saveStoredObservations(records, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(records));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Your observation was not saved.' };
  }
}
