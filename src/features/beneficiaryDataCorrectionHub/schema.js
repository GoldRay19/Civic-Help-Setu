/**
 * @file schema.js
 * @description Schema constants, enums, and validators for the Government
 * Scheme Beneficiary Data Correction and Identity Mismatch Hub (#7334).
 */

export const HUB_SCHEMA_VERSION = '1.0.0';
export const SOURCE_STALE_AFTER_DAYS = 90;

export const VERIFICATION_TAGS = Object.freeze([
  'VERIFIED',
  'STATE_VARIES',
  'ESTIMATED',
  'UNVERIFIED',
  'CONFLICTING',
  'EXPIRED',
  'UNAVAILABLE',
]);

export const MISMATCH_TYPES = Object.freeze([
  'name',
  'dob',
  'address',
  'bank_detail',
]);

export const SCHEME_IDS = Object.freeze([
  'pm_kisan',
  'nsp_scholarship',
  'pds_ration',
  'eshram',
  'nsap_pension',
  'pmjay',
  'pmay',
  'lpg_dbt',
]);

export const JURISDICTION_IDS = Object.freeze([
  'central_all_india',
  'maharashtra',
  'uttar_pradesh',
  'karnataka',
  'tamil_nadu',
  'delhi_nct',
  'other_state_ut',
]);

export const RECORD_STATE_OPTIONS = Object.freeze([
  'missing',
  'conflicting',
  'expired',
  'unavailable',
  'unknown',
]);

export const SUBMISSION_CHANNELS = Object.freeze([
  'online_self_service',
  'aadhaar_seva_kendra',
  'bank_branch',
  'csc_assisted',
  'scheme_nodal_office',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isHttpsOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing source authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing source jurisdiction.');
  if (!isHttpsOfficialUrl(source.url)) errors.push(`Source URL must be valid https:// (${source.id || 'unknown'}).`);
  if (!isValidIsoDate(source.lastVerified)) errors.push(`Invalid lastVerified date (${source.id || 'unknown'}).`);
  if (!VERIFICATION_TAGS.includes(source.tag)) errors.push(`Invalid verification tag (${source.id || 'unknown'}).`);
  if (source.validUntil && !isValidIsoDate(source.validUntil)) {
    errors.push(`Invalid validUntil date (${source.id || 'unknown'}).`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateCatalogIntegrity(catalog) {
  const errors = [];
  if (!catalog || typeof catalog !== 'object') {
    return { valid: false, errors: ['Catalog must be an object.'] };
  }

  const sources = Array.isArray(catalog.officialSources) ? catalog.officialSources : [];
  const sourceIds = new Set();
  for (const src of sources) {
    const check = validateSourceRecord(src);
    if (!check.valid) errors.push(...check.errors);
    if (src?.id) {
      if (sourceIds.has(src.id)) errors.push(`Duplicate source id: ${src.id}`);
      sourceIds.add(src.id);
    }
  }

  const agencies = Array.isArray(catalog.agencies) ? catalog.agencies : [];
  const agencyIds = new Set();
  for (const agency of agencies) {
    if (!agency?.id || !agency?.name) errors.push('Agency missing id or name.');
    if (agency?.id) {
      if (agencyIds.has(agency.id)) errors.push(`Duplicate agency id: ${agency.id}`);
      agencyIds.add(agency.id);
    }
    if (!Array.isArray(agency?.sourceIds) || agency.sourceIds.length === 0) {
      errors.push(`Agency ${agency?.id || 'unknown'} must link to at least one source.`);
    } else {
      for (const sid of agency.sourceIds) {
        if (!sourceIds.has(sid)) errors.push(`Agency ${agency.id} references unknown sourceId: ${sid}`);
      }
    }
  }

  const schemes = Array.isArray(catalog.schemes) ? catalog.schemes : [];
  for (const scheme of schemes) {
    if (!scheme?.id || !SCHEME_IDS.includes(scheme.id)) {
      errors.push(`Invalid scheme id: ${scheme?.id}`);
    }
    for (const sid of scheme?.sourceIds || []) {
      if (!sourceIds.has(sid)) errors.push(`Scheme ${scheme.id} references unknown sourceId: ${sid}`);
    }
  }

  const jurisdictions = Array.isArray(catalog.jurisdictions) ? catalog.jurisdictions : [];
  for (const jur of jurisdictions) {
    if (!jur?.id || !JURISDICTION_IDS.includes(jur.id)) {
      errors.push(`Invalid jurisdiction id: ${jur?.id}`);
    }
    for (const sid of jur?.sourceIds || []) {
      if (!sourceIds.has(sid)) errors.push(`Jurisdiction ${jur.id} references unknown sourceId: ${sid}`);
    }
  }

  const mismatchDefs = Array.isArray(catalog.mismatchTypes) ? catalog.mismatchTypes : [];
  for (const mm of mismatchDefs) {
    if (!mm?.id || !MISMATCH_TYPES.includes(mm.id)) {
      errors.push(`Invalid mismatch type id: ${mm?.id}`);
    }
    for (const sid of mm?.sourceIds || []) {
      if (!sourceIds.has(sid)) errors.push(`Mismatch type ${mm.id} references unknown sourceId: ${sid}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateWorkflowInput(input = {}) {
  const fieldErrors = {};

  if (!JURISDICTION_IDS.includes(input.jurisdictionId)) {
    fieldErrors.jurisdictionId = 'Select a supported jurisdiction (State/UT or Central baseline).';
  }
  if (!SCHEME_IDS.includes(input.schemeId)) {
    fieldErrors.schemeId = 'Select a supported government scheme.';
  }
  if (!MISMATCH_TYPES.includes(input.mismatchType)) {
    fieldErrors.mismatchType = 'Select a supported mismatch type (name, date of birth, address, or bank details).';
  }
  if (input.submissionDate !== undefined && input.submissionDate !== '') {
    if (!isValidIsoDate(input.submissionDate)) {
      fieldErrors.submissionDate = 'Enter a valid date in YYYY-MM-DD format (no future invalid calendar dates).';
    }
  }
  if (input.priorUpdatesCount !== undefined && input.priorUpdatesCount !== '') {
    const num = Number(input.priorUpdatesCount);
    if (!Number.isInteger(num) || num < 0 || num > 10) {
      fieldErrors.priorUpdatesCount = 'Enter a whole number between 0 and 10 (do not enter ID or account numbers).';
    }
  }
  if (input.dataCondition && !RECORD_STATE_OPTIONS.includes(input.dataCondition)) {
    fieldErrors.dataCondition = 'Select a valid record status option.';
  }
  if (input.channelId && !SUBMISSION_CHANNELS.includes(input.channelId)) {
    fieldErrors.channelId = 'Select a supported submission channel.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
