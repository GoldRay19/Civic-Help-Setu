export const TANKER_REPORT_STORAGE_KEY = 'civic-help-setu.tanker-missed-trip-reports.v1';
export const TRIP_STATES = Object.freeze(['planned', 'dispatched', 'delayed', 'unverified', 'completed', 'cancelled']);
export const DEMO_TANKER_TRIPS = Object.freeze([
  {
    id: 'demo-trip-ward-a-morning',
    routeId: 'demo-route-ward-a',
    ward: 'Illustrative Ward A',
    serviceArea: 'Sample public service zone — fictional',
    department: 'Not published',
    plannedWindow: '08:00–10:00 (illustrative only)',
    status: 'unverified',
    revision: 1,
    scheduledFor: '2026-12-28',
    source: { label: 'No official dispatch record linked', url: '', verifiedAt: null },
    dispatchRecord: null,
    note: 'Fictional demonstration record. Not an actual tanker route or schedule.',
  },
  {
    id: 'demo-trip-ward-b-afternoon',
    routeId: 'demo-route-ward-b',
    ward: 'Illustrative Ward B',
    serviceArea: 'Sample public service zone — fictional',
    department: 'Not published',
    plannedWindow: '14:00–16:00 (illustrative only)',
    status: 'planned',
    revision: 1,
    scheduledFor: '2026-12-28',
    source: { label: 'No official dispatch record linked', url: '', verifiedAt: null },
    dispatchRecord: null,
    note: 'Fictional demonstration record. Not an actual tanker route or schedule.',
  },
]);

export function normalizeTripText(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

export function filterTankerTrips(trips, filters = {}) {
  const query = normalizeTripText(filters.query);
  return trips.filter((trip) => {
    const text = [trip.ward, trip.serviceArea, trip.department, trip.routeId].join(' ').toLocaleLowerCase();
    return (!query || text.includes(query))
      && (!filters.status || trip.status === filters.status)
      && (!filters.date || trip.scheduledFor === filters.date);
  });
}

export function validateTrip(trip) {
  const errors = [];
  if (!trip || !String(trip.id || '').trim()) errors.push('A stable trip ID is required.');
  if (!TRIP_STATES.includes(trip?.status)) errors.push('Trip status is not supported.');
  if (!trip?.routeId || !trip?.scheduledFor || !trip?.plannedWindow) errors.push('Route, date and planned dispatch window are required.');
  if (!Number.isInteger(trip?.revision) || trip.revision < 1) errors.push('Schedule revision must be a positive integer.');
  if (trip?.dispatchRecord) {
    if (trip.status !== 'dispatched' && trip.status !== 'completed') errors.push('Delivery claims require a dispatched or completed trip record.');
    if (!trip.dispatchRecord.recordId || !trip.dispatchRecord.recordedAt || !trip.dispatchRecord.sourceUrl) errors.push('Dispatch evidence needs a record ID, timestamp and source URL.');
    if (trip.dispatchRecord.quantity !== undefined && (!Number.isFinite(trip.dispatchRecord.quantity) || trip.dispatchRecord.quantity <= 0 || !trip.dispatchRecord.unit)) errors.push('A delivery quantity must be positive and include its unit.');
  }
  return errors;
}

export function displayDeliveryEvidence(trip) {
  const record = trip?.dispatchRecord;
  if (!record || !['dispatched', 'completed'].includes(trip.status) || !record.recordId || !record.recordedAt || !record.sourceUrl) {
    return { supported: false, label: 'No supported delivery quantity', detail: 'A delivery amount is not shown without an attributable dispatch record.' };
  }
  const quantity = Number.isFinite(record.quantity) && record.unit
    ? `${record.quantity} ${record.unit}`
    : 'Quantity not published';
  return { supported: true, label: quantity, detail: `Dispatch record ${record.recordId}, recorded ${record.recordedAt}.`, sourceUrl: record.sourceUrl };
}

export function compareScheduleRevisions(previous, next) {
  if (!previous || !next || previous.id !== next.id) return { ok: false, reason: 'Both revisions must refer to the same trip ID.' };
  if (next.revision <= previous.revision) return { ok: false, reason: 'A revised schedule must have a higher revision number.' };
  return {
    ok: true,
    changed: previous.scheduledFor !== next.scheduledFor || previous.plannedWindow !== next.plannedWindow || previous.status !== next.status,
    previousRevision: previous.revision,
    nextRevision: next.revision,
  };
}

export function findDuplicateTripIds(trips) {
  const seen = new Set();
  const duplicates = new Set();
  for (const trip of trips || []) {
    if (!trip?.id) continue;
    if (seen.has(trip.id)) duplicates.add(trip.id);
    seen.add(trip.id);
  }
  return [...duplicates];
}

function parseWindow(windowText) {
  const match = /^(\d{2}):(\d{2})\s*[–-]\s*(\d{2}):(\d{2})$/.exec(String(windowText || '').trim());
  if (!match) return null;
  const [, sh, sm, eh, em] = match;
  const start = Number(sh) * 60 + Number(sm);
  const end = Number(eh) * 60 + Number(em);
  return start < end && end <= 1440 ? { start, end } : null;
}

export function findRouteOverlaps(trips) {
  const overlaps = [];
  const groups = new Map();
  for (const trip of trips || []) {
    const key = `${trip.scheduledFor}::${trip.routeId}`;
    const parsed = parseWindow(trip.plannedWindow);
    if (!parsed) continue;
    const group = groups.get(key) || [];
    group.push({ trip, ...parsed });
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    group.sort((a, b) => a.start - b.start);
    for (let index = 1; index < group.length; index += 1) {
      const previous = group[index - 1];
      const current = group[index];
      if (current.start < previous.end) overlaps.push({ routeId: current.trip.routeId, date: current.trip.scheduledFor, firstTripId: previous.trip.id, secondTripId: current.trip.id });
    }
  }
  return overlaps;
}

const SENSITIVE_PATTERNS = [
  /\b(?:\+?\d[\d\s().-]{8,}\d)\b/,
  /\b(?:house|flat|apartment|plot|door)\s*(?:no\.?|number)?\s*[:#-]?\s*[a-z0-9/-]+/i,
  /\b\d{1,5}\s+[a-z0-9 .'-]+\b(?:street|st|road|rd|lane|nagar|colony)\b/i,
];

export function validateCoarseLocation(value) {
  const text = String(value || '').trim();
  if (text.length < 2) return { ok: false, message: 'Enter a ward, neighbourhood or public landmark.' };
  if (text.length > 80) return { ok: false, message: 'Keep the locality description within 80 characters.' };
  if (SENSITIVE_PATTERNS.some((pattern) => pattern.test(text))) {
    return { ok: false, message: 'Do not enter a phone number or exact household address. Use only a ward, neighbourhood or public landmark.' };
  }
  return { ok: true, value: text };
}

export function createMissedTripReport(input, id = `tanker-report-${Date.now()}`) {
  if (!input?.tripId) return { ok: false, error: 'Select the affected scheduled trip.' };
  if (!['missed', 'late', 'partial-delivery', 'other'].includes(input.issue)) return { ok: false, error: 'Choose a report category.' };
  const location = validateCoarseLocation(input.locality);
  if (!location.ok) return location;
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) return { ok: false, error: 'Enter a valid observation date and time.' };
  return {
    ok: true,
    report: {
      id,
      tripId: input.tripId,
      issue: input.issue,
      locality: location.value,
      observedAt: new Date(input.observedAt).toISOString(),
      details: String(input.details || '').trim().slice(0, 300),
      submittedAt: new Date().toISOString(),
      status: 'pending-review',
      publicFields: ['tripId', 'issue', 'locality', 'observedAt', 'status'],
    },
  };
}

export function readMissedTripReports(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(TANKER_REPORT_STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item && item.status === 'pending-review') : [];
  } catch {
    return [];
  }
}

export function saveMissedTripReports(reports, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TANKER_REPORT_STORAGE_KEY, JSON.stringify(reports));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. The report was not saved.' };
  }
}

export function getTripStatusLabel(status) {
  return ({
    planned: 'Planned — not a live arrival estimate',
    dispatched: 'Dispatched — confirm through the department',
    delayed: 'Delayed — revised arrival not confirmed',
    unverified: 'Unverified — no authoritative status',
    completed: 'Completed — dispatch record required',
    cancelled: 'Cancelled — check the issuing authority',
  })[status] || 'Unverified';
}
