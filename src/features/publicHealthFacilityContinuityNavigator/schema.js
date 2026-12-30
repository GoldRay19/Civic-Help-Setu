/**
 * Schema validators and safety invariants for the Public Health Facility
 * Continuity Navigator (#8350).
 *
 * Explicit invariants:
 * - Rejects patient medical records or unnecessary personal/sensitive health fields.
 * - Rejects clinical diagnosis/treatment decision fields and unverified live counts.
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const DEPARTMENT_IDS = Object.freeze([
  'opd',
  'diagnostics',
  'emergency_desk',
  'medicine_counter',
  'maternal_child',
]);

export const DEPARTMENT_STATUSES = Object.freeze([
  'operational',
  'reduced',
  'suspended',
  'unknown',
]);

export const VERIFICATION_STATES = Object.freeze([
  'verified',
  'pending_review',
  'needs_correction',
  'incomplete',
  'unverified',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const FORBIDDEN_PATIENT_FIELDS = Object.freeze([
  'patientName',
  'patientId',
  'abhaId',
  'abhaNumber',
  'pmjayId',
  'uhid',
  'mrn',
  'medicalRecord',
  'medicalRecords',
  'medicalHistory',
  'diagnosis',
  'symptoms',
  'prescription',
  'labResults',
  'bloodGroup',
  'dateOfBirth',
  'dob',
  'age',
  'gender',
  'aadhaar',
  'phone',
  'mobile',
  'email',
  'address',
  'homeAddress',
  'patientNotes',
]);

export const FORBIDDEN_CLINICAL_OR_LIVE_FIELDS = Object.freeze([
  'bedsAvailable',
  'availableBeds',
  'bedCount',
  'icuBedsAvailable',
  'doctorsAvailable',
  'doctorCount',
  'medicineStockCount',
  'stockQuantity',
  'treatmentPlan',
  'treatmentAdvice',
  'clinicalDecision',
  'recommendedMedication',
  'triageDecision',
]);

const ALL_FORBIDDEN_FIELDS = Object.freeze([
  ...FORBIDDEN_PATIENT_FIELDS,
  ...FORBIDDEN_CLINICAL_OR_LIVE_FIELDS,
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TS_RE.test(value)) return false;
  if (!isValidIsoDate(value.slice(0, 10))) return false;
  return Number.isFinite(Date.parse(value));
}

export function findForbiddenFields(record) {
  if (!record || typeof record !== 'object') return [];
  const found = [];
  const lowerForbidden = new Map(ALL_FORBIDDEN_FIELDS.map((k) => [k.toLowerCase(), k]));
  const stack = [record];
  const visited = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object' || visited.has(current)) continue;
    visited.add(current);
    if (Array.isArray(current)) {
      current.forEach((item) => {
        if (item && typeof item === 'object') stack.push(item);
      });
      continue;
    }
    Object.entries(current).forEach(([key, val]) => {
      if (lowerForbidden.has(key.toLowerCase())) {
        found.push(key);
      } else if (val && typeof val === 'object') {
        stack.push(val);
      }
    });
  }
  return Array.from(new Set(found));
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.owner || typeof source.owner !== 'string') errors.push('Missing source owner.');
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing source jurisdiction.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid source lastVerifiedAt for ${source.id || '(unknown)'}.`);
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid source dataKind.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateFacilityProfile(facility, sourceIdSet = null) {
  const errors = [];
  if (!facility || typeof facility !== 'object') {
    return { valid: false, errors: ['Facility must be an object.'] };
  }
  const forbidden = findForbiddenFields(facility);
  if (forbidden.length > 0) {
    errors.push(`Forbidden patient/clinical/live fields present: ${forbidden.join(', ')}.`);
  }
  if (!facility.id || typeof facility.id !== 'string') errors.push('Missing facility id.');
  if (!facility.name || typeof facility.name !== 'string') errors.push('Missing facility name.');
  if (!facility.facilityType || typeof facility.facilityType !== 'string') {
    errors.push('Missing facilityType.');
  }
  if (!facility.stateId || !facility.districtId || !facility.locality) {
    errors.push('Facility must include stateId, districtId, and locality.');
  }
  if (!DATA_KINDS.includes(facility.dataKind)) {
    errors.push('Invalid facility dataKind.');
  }
  if (!sourceIdSet || !sourceIdSet.has(facility.sourceId)) {
    if (!facility.sourceId) errors.push('Missing facility sourceId.');
    else if (sourceIdSet) errors.push(`Unknown sourceId: ${facility.sourceId}.`);
  }
  if (!facility.sourceLabel || typeof facility.sourceLabel !== 'string') {
    errors.push('Facility must display sourceLabel.');
  }
  if (facility.lastVerifiedAt && !isValidIsoTimestamp(facility.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt timestamp on ${facility.id || '(unknown)'}.`);
  }
  if (!facility.departments || typeof facility.departments !== 'object') {
    errors.push('Facility must define departments map.');
  } else {
    Object.entries(facility.departments).forEach(([deptId, dept]) => {
      if (!DEPARTMENT_IDS.includes(deptId)) {
        errors.push(`Unsupported department id: ${deptId}.`);
      }
      if (!dept || typeof dept !== 'object') {
        errors.push(`Department ${deptId} must be an object.`);
        return;
      }
      if (!DEPARTMENT_STATUSES.includes(dept.status)) {
        errors.push(`Department ${deptId} has invalid status: ${dept.status}.`);
      }
      if (dept.lastVerifiedAt && !isValidIsoTimestamp(dept.lastVerifiedAt)) {
        errors.push(`Department ${deptId} has invalid lastVerifiedAt.`);
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

export function validateStatusUpdatePayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Update payload must be an object.'] };
  }
  const forbidden = findForbiddenFields(payload);
  if (forbidden.length > 0) {
    errors.push(
      `Remove personal, medical-record, or clinical/live-count fields before saving: ${forbidden.join(', ')}.`,
    );
  }
  if (!payload.facilityId || typeof payload.facilityId !== 'string') {
    errors.push('Select a facility.');
  }
  if (!DEPARTMENT_IDS.includes(payload.departmentId)) {
    errors.push('Select a supported department/service.');
  }
  if (!DEPARTMENT_STATUSES.includes(payload.status)) {
    errors.push('Select a supported service status.');
  }
  if (payload.verifiedAt !== undefined && !isValidIsoTimestamp(payload.verifiedAt)) {
    errors.push('Provide a valid ISO timestamp with timezone for verification time.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateReferralOrGapRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  const forbidden = findForbiddenFields(record);
  if (forbidden.length > 0) {
    errors.push(
      `No patient medical records or sensitive personal fields may be collected: ${forbidden.join(', ')}.`,
    );
  }
  if (!DEPARTMENT_IDS.includes(record.serviceId)) {
    errors.push('Choose a valid service category.');
  }
  if (!record.locality || typeof record.locality !== 'string' || record.locality.trim().length < 2) {
    errors.push('Enter the locality or block (no street/home address).');
  }
  return { valid: errors.length === 0, errors };
}
