import { actorLabel, requirePermission } from '../../services/accessControl';

export const PARK_DIRECTORY_STORAGE_KEY = 'civic-help-setu.public-park-directory.v1';

export const PARK_AMENITIES = Object.freeze([
  { id: 'playground', label: 'Playground' },
  { id: 'walking-trail', label: 'Walking trail' },
  { id: 'seating', label: 'Seating / benches' },
  { id: 'drinking-water', label: 'Drinking water' },
  { id: 'public-toilet', label: 'Public toilet' },
  { id: 'accessible-route', label: 'Accessible route' },
  { id: 'wheelchair-access', label: 'Wheelchair access' },
  { id: 'lighting', label: 'Lighting' },
  { id: 'open-gym', label: 'Open gym equipment' },
  { id: 'sports-court', label: 'Sports court' },
  { id: 'shade', label: 'Shaded area' },
  { id: 'waste-bin', label: 'Waste bins' },
]);

export const AMENITY_EVIDENCE = Object.freeze([
  { value: 'official', label: 'Official local-body record', maxAgeHours: 30 * 24 },
  { value: 'operator-confirmed', label: 'Operator-confirmed', maxAgeHours: 7 * 24 },
  { value: 'community-reported', label: 'Community-reported', maxAgeHours: 24 },
  { value: 'unknown', label: 'Unknown / not verified', maxAgeHours: 0 },
]);

export const MAINTENANCE_CATEGORIES = Object.freeze([
  { value: 'playground-equipment', label: 'Playground equipment' },
  { value: 'lighting', label: 'Lighting' },
  { value: 'pathway', label: 'Pathway / accessible route' },
  { value: 'toilet', label: 'Public toilet' },
  { value: 'water', label: 'Drinking water' },
  { value: 'waste', label: 'Waste / sanitation' },
  { value: 'tree', label: 'Tree / landscape' },
  { value: 'other', label: 'Other maintenance issue' },
]);

export function normalizeParkText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateParkSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Responsible local body is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official park source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function getParkSourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Park source not verified' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Needs source re-verification' };
  return { status: 'current', label: 'Source details entered' };
}

export function getAmenityState(amenity, now = Date.now()) {
  if (!amenity || !['available', 'unavailable', 'unknown'].includes(amenity.status)) {
    return { status: 'unknown', label: 'Unknown', expired: true };
  }
  if (amenity.status === 'unknown' || amenity.evidenceSource === 'unknown') {
    return { status: 'unknown', label: 'Not verified', expired: true };
  }
  const source = AMENITY_EVIDENCE.find((item) => item.value === amenity.evidenceSource);
  const observed = Date.parse(amenity.observedAt || '');
  if (!source || !Number.isFinite(observed) || observed > now + 60000) {
    return { status: 'invalid', label: 'Evidence date invalid', expired: true };
  }
  const ageHours = (now - observed) / 3600000;
  if (ageHours > source.maxAgeHours) return { status: 'expired', label: 'Needs re-verification', expired: true, ageHours };
  return {
    status: amenity.status,
    label: amenity.status === 'available' ? 'Available' : 'Unavailable',
    evidenceLabel: source.label,
    expired: false,
    ageHours,
  };
}

export function validateParkRecord(input) {
  const errors = [];
  if (!input?.name?.trim() || input.name.length > 140) errors.push('Park name is required.');
  if (!input?.locality?.trim() || input.locality.length > 140) errors.push('Public locality is required.');
  if (!input?.district?.trim() || input.district.length > 100) errors.push('District is required.');
  if (!input?.openingHours?.trim() || input.openingHours.length > 160) errors.push('Opening hours are required; enter “not published” if unknown.');
  if ((input?.accessibilityNotes || '').length > 500) errors.push('Accessibility notes must be 500 characters or fewer.');
  if ((input?.contactRoute || '').length > 180) errors.push('Contact route must be 180 characters or fewer.');
  if (!Array.isArray(input?.amenities)) errors.push('Amenity information must be a list.');
  for (const amenity of input?.amenities || []) {
    if (!PARK_AMENITIES.some((item) => item.id === amenity.id)) errors.push('An unsupported amenity was supplied.');
    if (!['available', 'unavailable', 'unknown'].includes(amenity.status)) errors.push('Amenity status is invalid.');
    if (!AMENITY_EVIDENCE.some((item) => item.value === amenity.evidenceSource)) errors.push('Amenity evidence source is invalid.');
    if (amenity.status !== 'unknown' && (!amenity.observedAt || !Number.isFinite(Date.parse(amenity.observedAt)))) errors.push('A non-unknown amenity needs an observation date.');
  }
  errors.push(...validateParkSource(input?.source));
  return [...new Set(errors)];
}

export function findDuplicatePark(records, input) {
  const name = normalizeParkText(input?.name);
  const locality = normalizeParkText(input?.locality);
  if (!name || !locality) return null;
  return (records || []).find((record) =>
    normalizeParkText(record.name) === name && normalizeParkText(record.locality) === locality
  ) || null;
}

export function createParkRecord(input, existingRecords = [], id = 'park-' + Date.now()) {
  const errors = validateParkRecord(input);
  if (errors.length) return { ok: false, errors };
  const duplicate = findDuplicatePark(existingRecords, input);
  if (duplicate) return { ok: false, duplicateId: duplicate.id, errors: ['A park with the same name and locality already exists. Review the existing record instead of creating a duplicate.'] };
  return {
    ok: true,
    park: {
      id,
      name: input.name.trim(),
      locality: input.locality.trim(),
      district: input.district.trim(),
      openingHours: input.openingHours.trim(),
      contactRoute: String(input.contactRoute || '').trim(),
      accessibilityNotes: String(input.accessibilityNotes || '').trim(),
      amenities: input.amenities.map((item) => ({ ...item })),
      source: { ...input.source },
      status: 'pending-review',
      createdAt: new Date().toISOString(),
      changeHistory: [],
    },
  };
}

export function filterParks(records, filters = {}) {
  const query = normalizeParkText(filters.query);
  return (records || []).filter((park) => {
    const searchable = normalizeParkText([park.name, park.locality, park.district].join(' '));
    const hasAmenity = !filters.amenity || park.amenities.some((item) => item.id === filters.amenity && getAmenityState(item).status === 'available');
    return (!query || searchable.includes(query))
      && (!filters.district || normalizeParkText(park.district) === normalizeParkText(filters.district))
      && hasAmenity;
  });
}

export function createParkMaintenanceReport(input, id = 'park-maintenance-' + Date.now()) {
  if (!input?.parkId) return { ok: false, error: 'Choose a public park.' };
  if (!MAINTENANCE_CATEGORIES.some((item) => item.value === input.category)) return { ok: false, error: 'Choose a maintenance category.' };
  if (!input?.observedAt || !Number.isFinite(Date.parse(input.observedAt))) return { ok: false, error: 'Enter a valid observation date.' };
  if (!input?.details?.trim() || input.details.length > 500) return { ok: false, error: 'Enter factual details of 500 characters or fewer.' };
  if (/\b(?:name|phone|email|house number|aadhaar|reporter|child name)\b/i.test(input.details)) return { ok: false, error: 'Do not include personal identity, contact or private address details.' };
  return {
    ok: true,
    report: {
      id,
      parkId: input.parkId,
      category: input.category,
      observedAt: new Date(input.observedAt).toISOString(),
      details: input.details.trim(),
      status: 'pending-review',
      reporterIdentity: null,
      createdAt: new Date().toISOString(),
      changeHistory: [],
    },
  };
}

function auditEntry(action, reason, previousStatus, nextStatus) {
  return {
    action,
    reason: String(reason || '').trim(),
    previousStatus,
    nextStatus,
    actor: actorLabel(),
    changedAt: new Date().toISOString(),
  };
}

export function moderateParkRecord(park, decision, reason) {
  requirePermission('parks.moderate');
  if (!park?.id) return { ok: false, error: 'Park record not found.' };
  if (!['approved', 'rejected', 'needs-correction'].includes(decision)) return { ok: false, error: 'Choose a valid moderation decision.' };
  if (!String(reason || '').trim()) return { ok: false, error: 'A moderation reason is required.' };
  const entry = auditEntry('park-' + decision, reason, park.status, decision);
  return {
    ok: true,
    park: { ...park, status: decision, updatedAt: new Date().toISOString(), changeHistory: [...(park.changeHistory || []), entry] },
  };
}

export function moderateParkMaintenanceReport(report, decision, reason) {
  requirePermission('parks.moderate');
  if (!report?.id) return { ok: false, error: 'Maintenance report not found.' };
  if (!['acknowledged', 'resolved', 'rejected', 'needs-correction'].includes(decision)) return { ok: false, error: 'Choose a valid report decision.' };
  if (!String(reason || '').trim()) return { ok: false, error: 'A moderation reason is required.' };
  const entry = auditEntry('maintenance-' + decision, reason, report.status, decision);
  return {
    ok: true,
    report: { ...report, status: decision, updatedAt: new Date().toISOString(), changeHistory: [...(report.changeHistory || []), entry] },
  };
}

export function readParkWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(PARK_DIRECTORY_STORAGE_KEY) || '{}');
    return {
      parks: Array.isArray(value.parks) ? value.parks : [],
      maintenanceReports: Array.isArray(value.maintenanceReports) ? value.maintenanceReports : [],
    };
  } catch {
    return { parks: [], maintenanceReports: [], error: 'Saved park directory data could not be read.' };
  }
}

export function writeParkWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(PARK_DIRECTORY_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy the park or maintenance reference before leaving.' };
  }
}

export function readParkModerationAudit(parks, reports) {
  requirePermission('parks.moderate');
  return [
    ...(parks || []).flatMap((park) => (park.changeHistory || []).map((entry) => ({ ...entry, subject: park.name, subjectType: 'park' }))),
    ...(reports || []).flatMap((report) => (report.changeHistory || []).map((entry) => ({ ...entry, subject: report.id, subjectType: 'maintenance-report' }))),
  ].sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt));
}
