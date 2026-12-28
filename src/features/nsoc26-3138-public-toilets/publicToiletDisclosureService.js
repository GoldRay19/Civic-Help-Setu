export const PUBLIC_TOILET_STORAGE_KEY = 'civic-help-setu.public-toilet-disclosures.v1';

export const TOILET_AMENITIES = Object.freeze([
  { id: 'running-water', label: 'Running water' },
  { id: 'handwash', label: 'Handwashing point' },
  { id: 'soap', label: 'Soap available' },
  { id: 'lighting', label: 'Lighting' },
  { id: 'accessible-cubicle', label: 'Accessible cubicle' },
  { id: 'step-free-entry', label: 'Step-free entry / ramp' },
  { id: 'grab-rails', label: 'Grab rails' },
  { id: 'menstrual-bin', label: 'Menstrual hygiene disposal bin' },
  { id: 'changing-facility', label: 'Baby changing facility' },
  { id: 'cleaning', label: 'Cleaning / maintenance' },
  { id: 'signage', label: 'Clear signage' },
  { id: 'separate-cubicles', label: 'Separate cubicles as locally required' },
]);

export const EVIDENCE_SOURCES = Object.freeze([
  { value: 'official', label: 'Official local-body record', maxAgeHours: 30 * 24 },
  { value: 'operator-confirmed', label: 'Operator-confirmed', maxAgeHours: 7 * 24 },
  { value: 'community-reported', label: 'Community-reported', maxAgeHours: 24 },
]);

export const AMENITY_STATES = Object.freeze([
  { value: 'available', label: 'Available' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'unknown', label: 'Unknown' },
]);

export function normalizeToiletText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateFacilityRecord(input) {
  const errors = [];
  if (!input?.name?.trim() || input.name.length > 120) errors.push('Facility name is required.');
  if (!input?.locality?.trim() || input.locality.length > 120) errors.push('Public locality is required.');
  if (!input?.localBody?.trim() || input.localBody.length > 120) errors.push('Responsible local body is required.');
  if (!input?.openingSchedule?.trim() || input.openingSchedule.length > 160) errors.push('Opening schedule is required; use “not published” if unknown.');
  if ((input?.contactRoute || '').length > 180) errors.push('Local-body contact route must be 180 characters or fewer.');
  return errors;
}

export function createToiletFacility(input, id = 'public-toilet-' + Date.now()) {
  const errors = validateFacilityRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    facility: {
      id,
      name: input.name.trim(),
      locality: input.locality.trim(),
      localBody: input.localBody.trim(),
      openingSchedule: input.openingSchedule.trim(),
      contactRoute: String(input.contactRoute || '').trim(),
      createdAt: new Date().toISOString(),
      recordOrigin: 'community-entered-facility-candidate',
      reviewStatus: 'pending-review',
    },
  };
}

export function getAmenityFreshness(observation, now = Date.now()) {
  if (!observation || !AMENITY_STATES.some((item) => item.value === observation.status)) {
    return { status: 'unknown', label: 'Unknown', expired: true };
  }
  const source = EVIDENCE_SOURCES.find((item) => item.value === observation.evidenceSource);
  const observed = Date.parse(observation.observedAt || '');
  if (!source || !Number.isFinite(observed) || observed > now + 60000) {
    return { status: 'invalid', label: 'Evidence date / source invalid', expired: true };
  }
  const ageHours = (now - observed) / 3600000;
  if (ageHours > source.maxAgeHours) {
    return { status: 'expired', label: 'Needs re-verification', expired: true, ageHours };
  }
  return {
    status: observation.status,
    label: AMENITY_STATES.find((item) => item.value === observation.status).label,
    evidenceLabel: source.label,
    expired: false,
    ageHours,
  };
}

export function createAmenityObservation(input, id = 'toilet-amenity-' + Date.now()) {
  if (!input?.facilityId) return { ok: false, error: 'Choose a public toilet facility.' };
  if (!TOILET_AMENITIES.some((item) => item.id === input.amenityId)) return { ok: false, error: 'Choose a supported amenity.' };
  if (!AMENITY_STATES.some((item) => item.value === input.status)) return { ok: false, error: 'Choose an amenity state.' };
  if (!EVIDENCE_SOURCES.some((item) => item.value === input.evidenceSource)) return { ok: false, error: 'Choose the evidence source.' };
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) return { ok: false, error: 'Enter a valid inspection / observation date.' };
  if ((input.details || '').length > 240) return { ok: false, error: 'Details must be 240 characters or fewer.' };
  if (/\b(?:name|phone|email|house number|aadhaar|reporter)\b/i.test(input.details)) return { ok: false, error: 'Do not include reporter identity or private contact details.' };
  return {
    ok: true,
    observation: {
      id,
      facilityId: input.facilityId,
      amenityId: input.amenityId,
      status: input.status,
      evidenceSource: input.evidenceSource,
      observedAt: new Date(input.observedAt).toISOString(),
      details: String(input.details || '').trim(),
      reporterIdentity: null,
      publicReporterIdentity: false,
      createdAt: new Date().toISOString(),
    },
  };
}

export function findAmenityContradictions(observations, now = Date.now()) {
  const groups = new Map();
  for (const item of observations || []) {
    const key = item.facilityId + '|' + item.amenityId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const conflicts = [];
  for (const [key, items] of groups) {
    const active = items.filter((item) => !getAmenityFreshness(item, now).expired && item.status !== 'unknown');
    for (let index = 0; index < active.length; index += 1) {
      for (let next = index + 1; next < active.length; next += 1) {
        if (active[index].status !== active[next].status) {
          conflicts.push({ key, firstId: active[index].id, secondId: active[next].id, amenityId: active[index].amenityId });
        }
      }
    }
  }
  return conflicts;
}

export function createMaintenanceReport(input, id = 'toilet-maintenance-' + Date.now()) {
  if (!input?.facilityId) return { ok: false, error: 'Choose a public toilet facility.' };
  if (!['water', 'cleaning', 'lighting', 'accessibility', 'disposal-bin', 'other'].includes(input.issue)) return { ok: false, error: 'Choose a maintenance issue.' };
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) return { ok: false, error: 'Enter a valid observation date.' };
  if ((input.details || '').length > 300) return { ok: false, error: 'Details must be 300 characters or fewer.' };
  if (/\b(?:name|phone|email|house number|aadhaar|reporter)\b/i.test(input.details)) return { ok: false, error: 'Do not include reporter identity or private contact details.' };
  return {
    ok: true,
    report: {
      id,
      facilityId: input.facilityId,
      issue: input.issue,
      observedAt: new Date(input.observedAt).toISOString(),
      details: String(input.details || '').trim(),
      status: 'pending-review',
      reporterIdentity: null,
      publicReporterIdentity: false,
      createdAt: new Date().toISOString(),
    },
  };
}

export function getAccessibleAmenityLabel(amenityId) {
  return TOILET_AMENITIES.find((item) => item.id === amenityId)?.label || 'Unknown amenity';
}

export function readToiletWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(PUBLIC_TOILET_STORAGE_KEY) || '{}');
    return {
      facilities: Array.isArray(value.facilities) ? value.facilities : [],
      observations: Array.isArray(value.observations) ? value.observations : [],
      maintenanceReports: Array.isArray(value.maintenanceReports) ? value.maintenanceReports : [],
    };
  } catch {
    return { facilities: [], observations: [], maintenanceReports: [], error: 'Saved public toilet disclosure data could not be read.' };
  }
}

export function writeToiletWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(PUBLIC_TOILET_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy local-body contact details before leaving.' };
  }
}
