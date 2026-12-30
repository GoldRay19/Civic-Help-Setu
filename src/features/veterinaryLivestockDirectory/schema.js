/**
 * Schema validators for Veterinary Hospital Access and Livestock Disease
 * Reporting Directory (#7817).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_RECORD_TYPES = [
  'hospital',
  'dispensary',
  'district_centre',
  'mobile_unit',
  'state_portal',
];

export const ALLOWED_CARE_LANES = [
  'emergency_reporting',
  'routine_guidance',
  'vaccination_info',
];

export const ALLOWED_AVAILABILITY_STATUSES = [
  'officially_confirmed',
  'unconfirmed',
  'temporarily_closed',
  'permanently_closed',
  'superseded',
  'link_unavailable',
  'archived',
];

export const CLOSED_STATUSES = new Set([
  'temporarily_closed',
  'permanently_closed',
  'superseded',
]);

export const ALLOWED_SOURCE_LAYERS = [
  'official_public',
  'broadcaster_report',
  'archived_official',
];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_SPECIES = [
  'cattle_buffalo',
  'sheep_goat',
  'pigs',
  'poultry_birds',
  'companion_animals',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!sanitizePlainText(source.id || '', { max: 120, multiline: false })) {
    errors.push('Missing source id.');
  }
  if (!sanitizePlainText(source.title || '', { max: 240, multiline: false })) {
    errors.push('Missing source title.');
  }
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe source URL for ${source.id || 'unknown'}.`);
  }
  if (!ALLOWED_SOURCE_LAYERS.includes(source.layer)) {
    errors.push(`Invalid source layer: ${source.layer}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid source dataKind: ${source.dataKind}.`);
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt date for source ${source.id || 'unknown'}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateFacilityRecord(record, sourceIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Facility record must be an object.'] };
  }
  if (!record.id) errors.push('Missing facility id.');
  if (!record.name) errors.push('Missing facility name.');
  if (!record.stateId || !record.districtId) {
    errors.push(`Facility ${record.id} must include stateId and districtId.`);
  }
  if (!record.authorityId || !record.authorityName) {
    errors.push(`Facility ${record.id} must include authorityId and authorityName.`);
  }
  if (!ALLOWED_RECORD_TYPES.includes(record.recordType)) {
    errors.push(`Invalid recordType for ${record.id}: ${record.recordType}.`);
  }
  if (!ALLOWED_CARE_LANES.includes(record.careLane)) {
    errors.push(`Invalid careLane for ${record.id}: ${record.careLane}.`);
  }
  if (!ALLOWED_AVAILABILITY_STATUSES.includes(record.availabilityStatus)) {
    errors.push(`Invalid availabilityStatus for ${record.id}: ${record.availabilityStatus}.`);
  }
  if (!ALLOWED_SOURCE_LAYERS.includes(record.layer)) {
    errors.push(`Invalid layer for ${record.id}: ${record.layer}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind for ${record.id}: ${record.dataKind}.`);
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${record.id}.`);
  }
  if (record.availabilityStatus === 'officially_confirmed') {
    if (record.layer !== 'official_public') {
      errors.push(`Confirmed facility ${record.id} must come from official_public layer.`);
    }
    if (!record.officialConfirmationRef) {
      errors.push(`Confirmed facility ${record.id} requires officialConfirmationRef.`);
    }
    if (!isValidIsoDate(record.lastVerifiedAt)) {
      errors.push(`Confirmed facility ${record.id} requires valid lastVerifiedAt.`);
    }
    if (!record.publishedAvailability) {
      errors.push(`Confirmed facility ${record.id} requires publishedAvailability.`);
    }
  }
  if (CLOSED_STATUSES.has(record.availabilityStatus) && !record.closureReason) {
    errors.push(`Closed/superseded facility ${record.id} must include closureReason.`);
  }
  if (record.availabilityStatus === 'superseded' && !record.supersededById) {
    errors.push(`Superseded facility ${record.id} must specify supersededById.`);
  }
  if (record.overlappingJurisdiction) {
    if (!Array.isArray(record.jurisdictionAuthorities) || record.jurisdictionAuthorities.length < 2) {
      errors.push(`Overlapping facility ${record.id} must list at least two jurisdictionAuthorities.`);
    }
  }
  if (!Array.isArray(record.speciesSupported) || record.speciesSupported.length === 0) {
    errors.push(`Facility ${record.id} must list at least one supported species.`);
  } else {
    for (const sp of record.speciesSupported) {
      if (!ALLOWED_SPECIES.includes(sp)) {
        errors.push(`Unknown species ${sp} in ${record.id}.`);
      }
    }
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Facility ${record.id} must link at least one sourceId.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Facility ${record.id} references unknown sourceId ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateChannelRecord(record, expectedLane, sourceIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Channel record must be an object.'] };
  }
  if (!record.id || !record.title) errors.push('Channel missing id or title.');
  if (record.careLane !== expectedLane) {
    errors.push(`Channel ${record.id} must belong to lane ${expectedLane}.`);
  }
  if (!ALLOWED_SOURCE_LAYERS.includes(record.layer)) {
    errors.push(`Invalid layer in channel ${record.id}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind in channel ${record.id}.`);
  }
  if (!ALLOWED_AVAILABILITY_STATUSES.includes(record.availabilityStatus)) {
    errors.push(`Invalid availabilityStatus in channel ${record.id}.`);
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt in channel ${record.id}.`);
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Channel ${record.id} must link at least one sourceId.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Channel ${record.id} references unknown sourceId ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateVaccinationRecord(record, sourceIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Vaccination record must be an object.'] };
  }
  if (!record.id || !record.diseaseName) errors.push('Vaccination record missing id or diseaseName.');
  if (record.careLane !== 'vaccination_info') {
    errors.push(`Vaccination record ${record.id} must have careLane vaccination_info.`);
  }
  if (!Array.isArray(record.speciesSupported) || record.speciesSupported.length === 0) {
    errors.push(`Vaccination record ${record.id} must list speciesSupported.`);
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Vaccination record ${record.id} must link at least one sourceId.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Vaccination record ${record.id} references unknown sourceId ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateDirectoryDataset({
  sources = [],
  facilities = [],
  emergencyChannels = [],
  routineChannels = [],
  vaccinationPrograms = [],
} = {}) {
  const sourceErrors = [];
  const facilityErrors = [];
  const emergencyErrors = [];
  const routineErrors = [];
  const vaccinationErrors = [];
  const sourceIdSet = new Set();

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIdSet.add(s.id);
  }
  for (const f of facilities) {
    const res = validateFacilityRecord(f, sourceIdSet);
    if (!res.valid) facilityErrors.push({ id: f?.id, errors: res.errors });
  }
  for (const c of emergencyChannels) {
    const res = validateChannelRecord(c, 'emergency_reporting', sourceIdSet);
    if (!res.valid) emergencyErrors.push({ id: c?.id, errors: res.errors });
  }
  for (const c of routineChannels) {
    const res = validateChannelRecord(c, 'routine_guidance', sourceIdSet);
    if (!res.valid) routineErrors.push({ id: c?.id, errors: res.errors });
  }
  for (const v of vaccinationPrograms) {
    const res = validateVaccinationRecord(v, sourceIdSet);
    if (!res.valid) vaccinationErrors.push({ id: v?.id, errors: res.errors });
  }

  return {
    valid:
      sourceErrors.length === 0 &&
      facilityErrors.length === 0 &&
      emergencyErrors.length === 0 &&
      routineErrors.length === 0 &&
      vaccinationErrors.length === 0,
    sourceErrors,
    facilityErrors,
    emergencyErrors,
    routineErrors,
    vaccinationErrors,
  };
}
