/**
 * @file schema.js
 * @description Schema constants and validators for the Veterinary Hospital Access
 * and Livestock Disease Reporting Directory (#7817).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_LAYERS = [
  'official_public',
  'broadcaster_report',
  'archived_official',
];

export const ALLOWED_RECORD_TYPES = [
  'facility',
  'mobile_unit',
  'disease_reporting',
  'portal',
];

export const ALLOWED_CARE_TRACKS = ['emergency', 'routine', 'both'];

export const ALLOWED_OPERATIONAL_STATUSES = [
  'open',
  'temporarily_closed',
  'permanently_closed',
  'unknown',
];

export const ALLOWED_AVAILABILITY_STATUSES = [
  'officially_confirmed',
  'unconfirmed',
  'portal_only',
  'archived',
];

export const ALLOWED_ACCESS_STATUSES = ['reachable', 'unavailable', 'unknown'];

export const ALLOWED_JURISDICTION_SCOPES = [
  'district',
  'multi_district',
  'state_wide',
  'national',
];

export const ALLOWED_AUTHORITY_LEVELS = [
  'national',
  'state',
  'district',
  'municipal',
  'broadcaster',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD date string.
 */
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

/**
 * Checks whether a URL is a safe HTTPS URL.
 */
export function isSafeHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  return Boolean(safe && safe.startsWith('https://'));
}

/**
 * Validates an official source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing source authority.');
  if (!isSafeHttpsUrl(source.url)) {
    errors.push(`Source ${source.id || '(unknown)'} must use a safe HTTPS URL.`);
  }
  if (!ALLOWED_LAYERS.includes(source.layer)) {
    errors.push(`Invalid source layer: ${source.layer}.`);
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate for source ${source.id || '(unknown)'}.`);
  }
  if (!Number.isFinite(source.reviewCadenceDays) || source.reviewCadenceDays <= 0) {
    errors.push(`Invalid reviewCadenceDays for source ${source.id || '(unknown)'}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one veterinary directory or disease-reporting record.
 */
export function validateDirectoryRecord(record, sourceIdSet = null, districtIdSet = null, authorityIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.name || typeof record.name !== 'string') errors.push('Missing record name.');
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind for ${record.id}: ${record.dataKind}.`);
  }
  if (!ALLOWED_LAYERS.includes(record.layer)) {
    errors.push(`Invalid layer for ${record.id}: ${record.layer}.`);
  }
  if (!ALLOWED_RECORD_TYPES.includes(record.recordType)) {
    errors.push(`Invalid recordType for ${record.id}: ${record.recordType}.`);
  }
  if (!ALLOWED_CARE_TRACKS.includes(record.careTrack)) {
    errors.push(`Invalid careTrack for ${record.id}: ${record.careTrack}.`);
  }
  if (!ALLOWED_OPERATIONAL_STATUSES.includes(record.operationalStatus)) {
    errors.push(`Invalid operationalStatus for ${record.id}: ${record.operationalStatus}.`);
  }
  if (!ALLOWED_AVAILABILITY_STATUSES.includes(record.availabilityStatus)) {
    errors.push(`Invalid availabilityStatus for ${record.id}: ${record.availabilityStatus}.`);
  }
  if (!ALLOWED_ACCESS_STATUSES.includes(record.accessStatus)) {
    errors.push(`Invalid accessStatus for ${record.id}: ${record.accessStatus}.`);
  }
  if (!ALLOWED_JURISDICTION_SCOPES.includes(record.jurisdictionScope)) {
    errors.push(`Invalid jurisdictionScope for ${record.id}: ${record.jurisdictionScope}.`);
  }
  if (!Array.isArray(record.coveredDistricts) || record.coveredDistricts.length === 0) {
    errors.push(`Record ${record.id} must specify coveredDistricts.`);
  } else if (districtIdSet) {
    for (const did of record.coveredDistricts) {
      if (did !== '*' && !districtIdSet.has(did)) {
        errors.push(`Record ${record.id} references unknown district id: ${did}.`);
      }
    }
  }
  if (!record.primaryAuthorityId || (authorityIdSet && !authorityIdSet.has(record.primaryAuthorityId))) {
    errors.push(`Record ${record.id} has missing or unknown primaryAuthorityId.`);
  }
  if (Array.isArray(record.overlappingAuthorityIds) && authorityIdSet) {
    for (const aid of record.overlappingAuthorityIds) {
      if (!authorityIdSet.has(aid)) {
        errors.push(`Record ${record.id} references unknown overlappingAuthorityId: ${aid}.`);
      }
    }
  }
  if (
    (record.operationalStatus === 'temporarily_closed' ||
      record.operationalStatus === 'permanently_closed') &&
    !record.closureReason
  ) {
    errors.push(`Closed record ${record.id} must provide a closureReason.`);
  }
  if (record.availabilityStatus === 'officially_confirmed' && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Confirmed record ${record.id} must carry a valid lastVerifiedDate.`);
  }
  if (record.dataKind === 'official_reference') {
    if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
      errors.push(`Official record ${record.id} must reference at least one sourceId.`);
    } else if (sourceIdSet) {
      for (const sid of record.sourceIds) {
        if (!sourceIdSet.has(sid)) {
          errors.push(`Record ${record.id} references unknown sourceId: ${sid}.`);
        }
      }
    }
  }
  if (record.helpline && !/^\d{3,12}$/.test(String(record.helpline))) {
    errors.push(`Record ${record.id} has invalid helpline format.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one vaccination protocol/programme record.
 */
export function validateVaccinationRecord(record, sourceIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Vaccination record must be an object.'] };
  }
  if (!record.id) errors.push('Missing vaccination id.');
  if (!record.diseaseName) errors.push('Missing diseaseName.');
  if (!Array.isArray(record.species) || record.species.length === 0) {
    errors.push(`Vaccination ${record.id} must list species.`);
  }
  if (!record.doseSchedule) errors.push(`Vaccination ${record.id} missing doseSchedule.`);
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Vaccination ${record.id} missing valid lastVerifiedDate.`);
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Vaccination ${record.id} must reference at least one sourceId.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Vaccination ${record.id} references unknown sourceId: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the complete directory dataset.
 */
export function validateDataset({
  sources = [],
  districts = [],
  authorities = [],
  records = [],
  vaccinations = [],
} = {}) {
  const sourceIds = new Set();
  const districtIds = new Set(districts.map((d) => d.id));
  const authorityIds = new Set(authorities.map((a) => a.id));

  const sourceErrors = [];
  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }

  const recordErrors = [];
  for (const r of records) {
    const res = validateDirectoryRecord(r, sourceIds, districtIds, authorityIds);
    if (!res.valid) recordErrors.push({ id: r?.id, errors: res.errors });
  }

  const vaccinationErrors = [];
  for (const v of vaccinations) {
    const res = validateVaccinationRecord(v, sourceIds);
    if (!res.valid) vaccinationErrors.push({ id: v?.id, errors: res.errors });
  }

  return {
    valid:
      sourceErrors.length === 0 &&
      recordErrors.length === 0 &&
      vaccinationErrors.length === 0,
    sourceErrors,
    recordErrors,
    vaccinationErrors,
  };
}
