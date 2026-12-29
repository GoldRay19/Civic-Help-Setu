export const POLLING_READINESS_STORAGE_KEY = 'civic-help-setu.polling-station-readiness.v1';

export const STATION_FACILITIES = Object.freeze([
  { id: 'step-free-route', label: 'Step-free route / ramp' },
  { id: 'accessible-entry', label: 'Accessible entrance and door width' },
  { id: 'signage', label: 'Clear directional and queue signage' },
  { id: 'queue-support', label: 'Queue assistance and priority arrangements' },
  { id: 'drinking-water', label: 'Drinking water' },
  { id: 'seating', label: 'Seating / rest area' },
  { id: 'accessible-toilet', label: 'Accessible toilet' },
  { id: 'lighting', label: 'Adequate lighting' },
  { id: 'help-desk', label: 'Assistance desk / trained staff' },
  { id: 'parking-dropoff', label: 'Accessible drop-off / parking arrangement' },
]);

export const STATION_CHECKLIST = Object.freeze([
  'Confirm the station name and location through the official election authority.',
  'Check the official notice for any station boundary or building change.',
  'Review the published accessibility arrangements and assistance contact.',
  'Plan the route and accessible drop-off with the responsible election office.',
  'Carry only the identification and documents required by the official instructions.',
  'If a barrier is encountered, contact the official help desk or district election office.',
  'Do not share voter identification numbers or personal polling assignment details in public reports.',
]);

export function normalizeStationText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateStationSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Election authority or district office is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Source URL must use HTTPS.');
  if (!source?.verifiedAt || !Number.isFinite(Date.parse(source.verifiedAt))) errors.push('Last-verified date is required.');
  return errors;
}

export function getStationFreshness(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.verifiedAt) {
    return { status: 'unverified', label: 'Not verified', detail: 'No attributable election authority source and verification date are attached.' };
  }
  const verified = Date.parse(source.verifiedAt);
  if (!Number.isFinite(verified) || verified > now + 60000) {
    return { status: 'invalid', label: 'Verification date invalid', detail: 'Check the source verification date.' };
  }
  if (now - verified > 30 * 86400000) {
    return { status: 'stale', label: 'Needs re-verification', detail: 'Polling station details can change. Recheck the district election office notice.' };
  }
  return { status: 'current', label: 'Recently verified source entered', detail: 'Confirm with the election authority before polling day.' };
}

export function validateStationRecord(input) {
  const errors = [];
  if (!input?.stationName?.trim() || input.stationName.length > 120) errors.push('Station name is required and must be 120 characters or fewer.');
  if (!input?.locality?.trim() || input.locality.length > 120) errors.push('Locality is required and must be 120 characters or fewer.');
  if (!Array.isArray(input?.facilities) || input.facilities.some((item) => !STATION_FACILITIES.some((facility) => facility.id === item.id))) errors.push('Facility list contains an unsupported item.');
  if (!['published', 'not-published', 'unknown'].includes(input?.publicationStatus)) errors.push('Choose a publication status.');
  if (input?.source) errors.push(...validateStationSource(input.source));
  if ((input?.notes || '').length > 400) errors.push('Notes must be 400 characters or fewer.');
  return [...new Set(errors)];
}

export function createStationRecord(input, id = 'station-record-' + Date.now()) {
  const errors = validateStationRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      stationName: input.stationName.trim(),
      locality: input.locality.trim(),
      facilities: input.facilities.map((item) => ({ ...item })),
      publicationStatus: input.publicationStatus,
      source: input.source ? { ...input.source } : null,
      notes: String(input.notes || '').trim(),
      createdAt: new Date().toISOString(),
      recordOrigin: 'community-entered',
      reviewState: 'pending-review',
    },
  };
}

export function validateNonIdentifyingObservation(input) {
  const errors = [];
  if (!input?.stationRecordId) errors.push('Select a station record.');
  if (!['missing-facility', 'blocked-route', 'signage', 'queue-support', 'other'].includes(input?.issue)) errors.push('Choose an observation category.');
  if (!input?.observedAt || !Number.isFinite(Date.parse(input.observedAt))) errors.push('Enter a valid observation date.');
  const details = String(input?.details || '');
  if (details.length > 300) errors.push('Details must be 300 characters or fewer.');
  if (/\b(?:voter\s*id|epic|elector\s*photo\s*identity)\b/i.test(details)) errors.push('Do not include voter ID or EPIC details.');
  if (/\b\d{8,}\b/.test(details)) errors.push('Do not include long identification numbers or personal reference numbers.');
  if (/\b(?:house|flat|door)\s*(?:no\.?|number)?\s*[:#-]?\s*[a-z0-9/-]+/i.test(details)) errors.push('Do not include a private household address.');
  return errors;
}

export function createFacilityObservation(input, id = 'station-observation-' + Date.now()) {
  const errors = validateNonIdentifyingObservation(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    observation: {
      id,
      stationRecordId: input.stationRecordId,
      issue: input.issue,
      observedAt: new Date(input.observedAt).toISOString(),
      details: String(input.details || '').trim(),
      status: 'pending-review',
      containsPersonalAssignment: false,
      createdAt: new Date().toISOString(),
    },
  };
}

export function getFacilityStatus(facility) {
  if (!facility || !['present', 'absent', 'unknown'].includes(facility.status)) {
    return { status: 'unknown', label: 'Not published / unknown' };
  }
  if (facility.status === 'present') return { status: 'present', label: 'Published as available' };
  if (facility.status === 'absent') return { status: 'absent', label: 'Published as unavailable' };
  return { status: 'unknown', label: 'Not confirmed' };
}

export function filterStationRecords(records, query = '') {
  const normalized = normalizeStationText(query);
  if (!normalized) return records || [];
  return (records || []).filter((record) =>
    normalizeStationText([record.stationName, record.locality].join(' ')).includes(normalized)
  );
}

export function buildOfflineStationChecklist(stationName = '') {
  return [
    'Polling station: ' + (stationName || 'Confirm through the official election authority'),
    '',
    ...STATION_CHECKLIST.map((item) => '[ ] ' + item),
    '',
    'This checklist does not look up or store an individual voter assignment.',
  ].join('\n');
}

export function readPollingWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(POLLING_READINESS_STORAGE_KEY) || '{}');
    return {
      stations: Array.isArray(value.stations) ? value.stations : [],
      observations: Array.isArray(value.observations) ? value.observations : [],
    };
  } catch {
    return { stations: [], observations: [], error: 'Saved local polling readiness data could not be read.' };
  }
}

export function writePollingWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(POLLING_READINESS_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy or print the checklist before leaving.' };
  }
}
