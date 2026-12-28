/**
 * Public drinking-water point directory data and moderation rules.
 * Operational reports never establish potability; laboratory provenance is separate.
 */

export const WATER_REPORT_KEY = 'civic-help-setu.water-point-reports.v1';
export const WATER_AUDIT_KEY = 'civic-help-setu.water-point-audit.v1';
export const WATER_CORRECTION_KEY = 'civic-help-setu.water-point-corrections.v1';
export const WATER_AMENITIES = Object.freeze([
  'step-free-approach',
  'accessible-tap-height',
  'drainage',
  'lighting',
  'seating',
  'handwashing',
  'rest-area',
]);
export const WATER_REPORT_ISSUES = Object.freeze([
  { value: 'broken-tap', label: 'Broken tap' },
  { value: 'no-supply', label: 'No water supply' },
  { value: 'leakage', label: 'Leakage' },
  { value: 'access-barrier', label: 'Accessibility barrier' },
  { value: 'unclean-area', label: 'Unclean surrounding area' },
  { value: 'other', label: 'Other' },
]);
export const WATER_FOLLOW_UP_STATES = Object.freeze([
  'not-submitted',
  'open',
  'in-progress',
  'resolved',
  'closed',
]);
export const WATER_REPORT_REVIEW_STATES = Object.freeze([
  'pending-review',
  'approved',
  'rejected',
]);

const MAX_REPORTS = 1000;
const MAX_DETAILS = 400;
const QUALITY_MAX_AGE_DAYS = 90;
const PII_PATTERN = /\b(?:\+?91[ -]?)?[6-9]\d{9}\b|\b[A-Z]{5}\d{4}[A-Z]\b|\b\d{4}[ -]?\d{4}[ -]?\d{4}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

export const DEMO_WATER_POINTS = Object.freeze([
  {
    id: 'demo-water-01',
    name: 'Sample Community Tap',
    locality: 'Illustrative locality',
    district: 'Demonstration district',
    facilityType: 'Public tap',
    operationalStatus: 'unknown',
    operationalCheckedAt: null,
    qualityStatus: 'unknown',
    testDate: null,
    testingAuthority: null,
    testSource: null,
    accessibility: Object.fromEntries(WATER_AMENITIES.map((key) => [key, 'unknown'])),
    maintenanceContact: 'Not published',
    latitude: null,
    longitude: null,
    sourceType: 'demo',
    sourceUrl: null,
    lastVerifiedAt: null,
    note: 'Fictional demonstration record; not a real facility.',
  },
  {
    id: 'demo-water-02',
    name: 'Sample Transit Water Point',
    locality: 'Illustrative locality',
    district: 'Demonstration district',
    facilityType: 'Public drinking-water kiosk',
    operationalStatus: 'unknown',
    operationalCheckedAt: null,
    qualityStatus: 'unknown',
    testDate: null,
    testingAuthority: null,
    testSource: null,
    accessibility: Object.fromEntries(WATER_AMENITIES.map((key) => [key, 'unknown'])),
    maintenanceContact: 'Not published',
    latitude: null,
    longitude: null,
    sourceType: 'demo',
    sourceUrl: null,
    lastVerifiedAt: null,
    note: 'Fictional demonstration record; not a real facility.',
  },
]);

export function validateDirectoryRecord(input = {}) {
  const errors = [];
  const id = String(input.id || '').trim();
  const name = String(input.name || '').trim();
  const locality = String(input.locality || '').trim();
  const facilityType = String(input.facilityType || '').trim();
  const latitude = input.latitude == null || input.latitude === '' ? null : Number(input.latitude);
  const longitude = input.longitude == null || input.longitude === '' ? null : Number(input.longitude);

  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(id)) errors.push('Use a non-identifying facility ID.');
  if (name.length < 2 || name.length > 120) errors.push('Facility name must be 2–120 characters.');
  if (!locality || locality.length > 120) errors.push('Locality is required.');
  if (!facilityType || facilityType.length > 80) errors.push('Facility type is required.');
  if ((latitude == null) !== (longitude == null)) errors.push('Provide both coordinates or neither.');
  if (latitude != null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) errors.push('Latitude must be between -90 and 90.');
  if (longitude != null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) errors.push('Longitude must be between -180 and 180.');
  if (input.sourceType === 'official' && !/^https:\/\//i.test(String(input.sourceUrl || ''))) errors.push('Official records require an HTTPS source URL.');
  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    value: {
      ...input,
      id,
      name,
      locality,
      facilityType,
      latitude,
      longitude,
      accessibility: Object.fromEntries(WATER_AMENITIES.map((key) => [key, ['yes', 'no'].includes(input.accessibility?.[key]) ? input.accessibility[key] : 'unknown'])),
    },
  };
}

export function filterWaterPoints(points = [], filters = {}) {
  const query = String(filters.query || '').trim().toLocaleLowerCase();
  const facilityType = String(filters.facilityType || '');
  const district = String(filters.district || '').trim().toLocaleLowerCase();
  const accessibility = String(filters.accessibility || '');
  return points.filter((point) => {
    const searchable = [point.name, point.locality, point.district, point.facilityType].join(' ').toLocaleLowerCase();
    if (query && !searchable.includes(query)) return false;
    if (facilityType && point.facilityType !== facilityType) return false;
    if (district && !String(point.district || '').toLocaleLowerCase().includes(district)) return false;
    if (accessibility && point.accessibility?.[accessibility] !== 'yes') return false;
    return true;
  });
}

export function calculateDistanceKm(origin, destination) {
  const rawValues = [origin?.latitude, origin?.longitude, destination?.latitude, destination?.longitude];
  if (rawValues.some((value) => value == null || value === '')) return null;
  const values = rawValues.map(Number);
  if (!values.every(Number.isFinite)) return null;
  const [lat1, lon1, lat2, lon2] = values;
  if (Math.abs(lat1) > 90 || Math.abs(lat2) > 90 || Math.abs(lon1) > 180 || Math.abs(lon2) > 180) return null;
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function sortWaterPointsByDistance(points = [], origin) {
  return points
    .map((point) => ({ ...point, distanceKm: calculateDistanceKm(origin, point) }))
    .sort((a, b) => {
      if (a.distanceKm == null && b.distanceKm == null) return a.name.localeCompare(b.name);
      if (a.distanceKm == null) return 1;
      if (b.distanceKm == null) return -1;
      return a.distanceKm - b.distanceKm;
    });
}

export function waterQualitySummary(point, now = Date.now()) {
  const testTime = point?.testDate ? Date.parse(point.testDate) : NaN;
  const sourceValid = /^https:\/\//i.test(String(point?.testSource || ''));
  if (point?.qualityStatus !== 'tested' || !Number.isFinite(testTime) || !point.testingAuthority || !sourceValid) {
    return {
      status: 'unknown',
      label: 'Water-quality safety unknown',
      detail: 'No complete, attributable laboratory test record is available. Do not infer potability from appearance or community reports.',
    };
  }
  const ageDays = (now - testTime) / 86400000;
  if (ageDays < 0) return { status: 'invalid', label: 'Test date needs verification', detail: 'The test date is in the future.' };
  if (ageDays > QUALITY_MAX_AGE_DAYS) return { status: 'stale', label: 'Laboratory test record is old', detail: 'The linked test is older than 90 days. Confirm current quality with the responsible authority.' };
  return {
    status: 'tested',
    label: 'Recent laboratory test record linked',
    detail: 'Test dated ' + point.testDate + ' by ' + point.testingAuthority + '. Review the linked report and its scope; a past test is not a guarantee of current quality.',
  };
}

export function formatOperationalStatus(point) {
  if (point?.operationalStatus === 'working') return 'Reported working';
  if (point?.operationalStatus === 'not-working') return 'Reported not working';
  if (point?.operationalStatus === 'temporarily-closed') return 'Reported temporarily closed';
  return 'Operation unknown';
}

export function validateWaterReport(input = {}) {
  const errors = {};
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(String(input.pointId || ''))) errors.pointId = 'Select a listed water point.';
  if (!WATER_REPORT_ISSUES.some((item) => item.value === input.issue)) errors.issue = 'Select a report category.';
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) errors.observedAt = 'Enter a valid observation date.';
  if (Date.parse(input.observedAt) > Date.now() + 86400000) errors.observedAt = 'Observation date cannot be in the future.';
  const details = String(input.details || '').trim();
  if (details.length > MAX_DETAILS) errors.details = 'Keep details within 400 characters.';
  if (PII_PATTERN.test(details)) errors.details = 'Do not include names, phone numbers, identity numbers or email addresses.';
  return errors;
}

export function createWaterReport(input, id = 'water-report-' + Date.now()) {
  const errors = validateWaterReport(input);
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      pointId: input.pointId,
      issue: input.issue,
      observedAt: new Date(input.observedAt).toISOString(),
      details: String(input.details || '').trim(),
      sourceType: 'citizen-report',
      moderationStatus: 'pending-review',
      followUpStatus: 'not-submitted',
      createdAt: Date.now(),
    },
  };
}

export function moderateWaterReport(report, { actorRole, decision, reason, at = Date.now() } = {}) {
  if (!report || report.sourceType !== 'citizen-report') return { ok: false, error: 'Only a citizen maintenance report can be moderated.' };
  if (!['admin', 'water-maintainer'].includes(actorRole)) return { ok: false, error: 'Only an authorised maintainer may moderate reports.' };
  if (!['approved', 'rejected'].includes(decision)) return { ok: false, error: 'Choose approve or reject.' };
  if (String(reason || '').trim().length < 8) return { ok: false, error: 'Provide a moderation reason.' };
  return {
    ok: true,
    record: { ...report, moderationStatus: decision, moderatedBy: actorRole, moderationReason: String(reason).trim().slice(0, 200), moderatedAt: at },
  };
}

export function updateWaterFollowUp(report, { actorRole, status, reason, at = Date.now() } = {}) {
  if (!report || report.moderationStatus !== 'approved') return { ok: false, error: 'Approve the report before changing maintenance follow-up.' };
  if (!['admin', 'water-maintainer'].includes(actorRole)) return { ok: false, error: 'Only an authorised maintainer may update follow-up.' };
  if (!WATER_FOLLOW_UP_STATES.includes(status) || status === 'not-submitted') return { ok: false, error: 'Choose a valid maintenance follow-up status.' };
  if (String(reason || '').trim().length < 8) return { ok: false, error: 'Provide a maintenance update reason.' };
  return {
    ok: true,
    record: { ...report, followUpStatus: status, followUpReason: String(reason).trim().slice(0, 200), followUpBy: actorRole, followUpAt: at },
  };
}

export function createWaterCorrectionRequest(input = {}, id = 'water-correction-' + Date.now()) {
  const errors = {};
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(String(input.pointId || ''))) errors.pointId = 'Select a listed water point.';
  if (!['name', 'locality', 'facilityType', 'operationalStatus', 'accessibility', 'maintenanceContact', 'sourceUrl'].includes(input.field)) errors.field = 'Choose a directory field to correct.';
  if (String(input.proposedValue || '').trim().length < 2 || String(input.proposedValue || '').length > 160) errors.proposedValue = 'Provide a proposed value between 2 and 160 characters.';
  if (String(input.reason || '').trim().length < 8) errors.reason = 'Explain why the directory entry needs correction.';
  if (PII_PATTERN.test([input.proposedValue, input.reason].join(' '))) errors.reason = 'Do not include personal contact or identity information.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      pointId: input.pointId,
      field: input.field,
      proposedValue: String(input.proposedValue).trim(),
      reason: String(input.reason).trim().slice(0, 200),
      sourceType: 'citizen-correction',
      moderationStatus: 'pending-review',
      createdAt: Date.now(),
    },
  };
}

export function moderateWaterCorrection(request, { actorRole, decision, reason, at = Date.now() } = {}) {
  if (!request || request.sourceType !== 'citizen-correction') return { ok: false, error: 'Only a citizen directory correction can be moderated.' };
  if (!['admin', 'water-maintainer'].includes(actorRole)) return { ok: false, error: 'Only an authorised maintainer may moderate corrections.' };
  if (!['approved', 'rejected'].includes(decision)) return { ok: false, error: 'Choose approve or reject.' };
  if (String(reason || '').trim().length < 8) return { ok: false, error: 'Provide a moderation reason.' };
  return {
    ok: true,
    record: { ...request, moderationStatus: decision, moderatedBy: actorRole, moderationReason: String(reason).trim().slice(0, 200), moderatedAt: at },
  };
}

export function readWaterCorrections(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(WATER_CORRECTION_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => item?.sourceType === 'citizen-correction').slice(0, MAX_REPORTS) : [];
  } catch {
    return [];
  }
}

export function saveWaterCorrections(records, storage = globalThis.localStorage) {
  try {
    storage?.setItem(WATER_CORRECTION_KEY, JSON.stringify(records.slice(0, MAX_REPORTS)));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Correction request could not be saved in this browser.' };
  }
}

export function createWaterAuditEvent({ reportId, actorRole, action, reason, at = Date.now() }) {
  return {
    id: 'water-audit-' + at + '-' + Math.random().toString(36).slice(2, 8),
    reportId: String(reportId || ''),
    actorRole: String(actorRole || 'unknown'),
    action: String(action || 'unknown'),
    reason: String(reason || '').slice(0, 200),
    at,
  };
}

export function readWaterReports(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(WATER_REPORT_KEY) || '[]');
    return Array.isArray(value)
      ? value.filter((item) => item?.sourceType === 'citizen-report').slice(0, MAX_REPORTS)
      : [];
  } catch {
    return [];
  }
}

export function saveWaterReports(records, storage = globalThis.localStorage) {
  if (!Array.isArray(records) || records.length > MAX_REPORTS) return { ok: false, message: 'Report list exceeds the local safety limit.' };
  try {
    storage?.setItem(WATER_REPORT_KEY, JSON.stringify(records));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable; this report was not saved.' };
  }
}

export function readWaterAudit(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(WATER_AUDIT_KEY) || '[]');
    return Array.isArray(value) ? value.slice(-MAX_REPORTS) : [];
  } catch {
    return [];
  }
}

export function saveWaterAudit(events, storage = globalThis.localStorage) {
  try {
    storage?.setItem(WATER_AUDIT_KEY, JSON.stringify(events.slice(-MAX_REPORTS)));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Audit history could not be saved in this browser.' };
  }
}

export function buildWaterReportExport(reports = []) {
  return reports.map((report) => ({
    reportId: report.id,
    pointId: report.pointId,
    issue: report.issue,
    observedAt: report.observedAt,
    moderationStatus: report.moderationStatus,
    followUpStatus: report.followUpStatus,
    createdAt: report.createdAt,
  }));
}
