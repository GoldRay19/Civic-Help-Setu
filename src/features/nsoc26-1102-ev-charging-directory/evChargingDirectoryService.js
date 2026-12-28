export const EV_STORAGE_KEY = 'civic-help-setu.ev-directory.reports.v1';
export const CONNECTORS = Object.freeze(['CCS2', 'CHAdeMO', 'Type 2 AC', 'Bharat DC-001', 'Bharat AC-001', 'Other']);
export const POWER_BANDS = Object.freeze(['up-to-7kW', '7-to-22kW', '22-to-50kW', '50kW-plus', 'unknown']);
export const DEMO_CHARGERS = Object.freeze([
  { id: 'demo-civic-centre', name: 'Sample Civic Centre Charger', locality: 'Illustrative locality', operator: 'Demo operator', connectors: ['CCS2', 'Type 2 AC'], power: '22-to-50kW', access: 'public', payment: ['UPI', 'RFID'], accessibleParking: 'unknown', stepFreeApproach: 'unknown', hours: 'Not published', sourceType: 'demo', operatorStatus: 'not-connected', lastVerifiedAt: null },
  { id: 'demo-transit-hub', name: 'Sample Transit Hub Charger', locality: 'Illustrative locality', operator: 'Demo operator', connectors: ['Bharat DC-001'], power: 'unknown', access: 'restricted-hours', payment: ['Operator app'], accessibleParking: 'unknown', stepFreeApproach: 'unknown', hours: 'Confirm with operator', sourceType: 'demo', operatorStatus: 'not-connected', lastVerifiedAt: null },
]);
export function filterChargers(records, filters = {}) {
  const query = (filters.query || '').trim().toLocaleLowerCase();
  return records.filter((item) => {
    const searchable = [item.name, item.locality, item.operator].join(' ').toLocaleLowerCase();
    return (!query || searchable.includes(query))
      && (!filters.connector || item.connectors.includes(filters.connector))
      && (!filters.power || item.power === filters.power)
      && (!filters.accessibility || item[filters.accessibility] === 'yes');
  });
}
export function operatorAvailabilityLabel(charger, now = Date.now()) {
  if (charger.operatorStatus !== 'live' || !charger.lastVerifiedAt) return 'Availability not confirmed by a live operator feed';
  const verified = Date.parse(charger.lastVerifiedAt);
  if (!Number.isFinite(verified) || now - verified > 15 * 60 * 1000) return 'Operator feed is stale; availability is unknown';
  return 'Operator-reported status is available; confirm directly with the operator';
}
export function validateCommunityReport(input) {
  const errors = {};
  if (!input.chargerId) errors.chargerId = 'Select a charging location.';
  if (!['available', 'unavailable', 'damaged', 'access-issue', 'other'].includes(input.status)) errors.status = 'Choose a valid observation.';
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) errors.observedAt = 'Enter a valid observation time.';
  if ((input.note || '').length > 400) errors.note = 'Keep the note within 400 characters.';
  return errors;
}
export function createCommunityReport(input, id = `ev-report-${Date.now()}`) {
  const errors = validateCommunityReport(input);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, record: { id, chargerId: input.chargerId, status: input.status, observedAt: new Date(input.observedAt).toISOString(), note: (input.note || '').trim(), sourceType: 'community-observation', moderationStatus: 'pending-review' } };
}
export function createCorrection(input, id = `ev-correction-${Date.now()}`) {
  if (!input.chargerId || !['incorrect-details', 'duplicate-location', 'accessibility', 'payment', 'other'].includes(input.reason)) return { ok: false, message: 'Choose a location and a correction reason.' };
  return { ok: true, record: { id, chargerId: input.chargerId, reason: input.reason, details: (input.details || '').slice(0, 400), submittedAt: new Date().toISOString(), sourceType: 'community-correction', moderationStatus: 'pending-review' } };
}
export function readReports(storage = globalThis.localStorage) {
  try { const value = JSON.parse(storage?.getItem(EV_STORAGE_KEY) || '[]'); return Array.isArray(value) ? value.filter((item) => item?.moderationStatus === 'pending-review') : []; }
  catch { return []; }
}
export function saveReports(reports, storage = globalThis.localStorage) {
  try { storage?.setItem(EV_STORAGE_KEY, JSON.stringify(reports)); return { ok: true }; }
  catch { return { ok: false, message: 'Browser storage is unavailable; the report was not saved.' }; }
}
