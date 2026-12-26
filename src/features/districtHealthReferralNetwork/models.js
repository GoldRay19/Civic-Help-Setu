/**
 * @file models.js
 * @description Normalized schema definitions (v1.0.0), provenance enums, PHI/triage/verdict
 * blocklists, and structural validators for the Public District Government Health Programme
 * Referral and Diagnostic Network Directory (#5630).
 *
 * Out-of-scope guarantees:
 * - Official process reference only; never performs triage, clinical advice, or diagnosis.
 * - Never stores personal health information (PHI) or patient identities.
 * - No official certification, legal entitlement decision, or automatic government transaction.
 */

export const SOURCE_SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
});

export const PROVENANCE_LABELS = Object.freeze({
  [PROVENANCE_TYPES.OFFICIAL]: 'Official Published Source',
  [PROVENANCE_TYPES.DERIVED]: 'Derived Analysis / Check',
  [PROVENANCE_TYPES.COMMUNITY]: 'Community-Submitted (Unverified)',
});

export const FACILITY_ROLES = Object.freeze([
  'primary_aam_phc',
  'secondary_chc_fru',
  'diagnostic_hub_lab',
  'district_hospital',
  'grievance_desk',
]);

export const FACILITY_ROLE_LABELS = Object.freeze({
  primary_aam_phc: 'Primary Facility (AAM / PHC)',
  secondary_chc_fru: 'Community Health Centre / FRU',
  diagnostic_hub_lab: 'Public Diagnostic Hub / Lab',
  district_hospital: 'District Hospital (DH)',
  grievance_desk: 'Health Grievance & Helpdesk',
});

export const HEALTH_STATUSES = Object.freeze({
  HEALTHY: 'healthy',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const HEALTH_STATUS_LABELS = Object.freeze({
  [HEALTH_STATUSES.HEALTHY]: 'Healthy',
  [HEALTH_STATUSES.REVIEW_DUE_SOON]: 'Review Due Soon',
  [HEALTH_STATUSES.STALE]: 'Stale (>180 days)',
  [HEALTH_STATUSES.CONFLICTING]: 'Conflicting Sources',
  [HEALTH_STATUSES.UNAVAILABLE]: 'Source Unavailable',
  [HEALTH_STATUSES.MISSING_PROVENANCE]: 'Missing Provenance',
});

export const AVAILABILITY_STATUSES = Object.freeze([
  'published_available',
  'scheduled_days_only',
  'hub_referred',
  'temporarily_suspended',
  'unknown_missing',
]);

export const AVAILABILITY_LABELS = Object.freeze({
  published_available: 'Published Available',
  scheduled_days_only: 'Scheduled Days Only',
  hub_referred: 'Sample / Patient Referred to Hub',
  temporarily_suspended: 'Temporarily Suspended (Official Notice)',
  unknown_missing: 'Not Published / Missing',
});

export const DOCUMENT_TYPES = Object.freeze([
  'referral_guideline',
  'diagnostic_charter',
  'facility_directory',
  'grievance_circular',
  'service_schedule',
  'corrigendum',
  'suspension_notice',
  'withdrawal_notice',
]);

export const CORRECTION_STATUSES = Object.freeze([
  'submitted',
  'held_sensitive',
  'under_review',
  'needs_official_source',
  'verified_for_update',
  'promoted',
  'rejected',
]);

export const CORRECTION_TYPES = Object.freeze([
  'referral_route_change',
  'diagnostic_availability_update',
  'grievance_channel_correction',
  'broken_or_outdated_source',
  'conflicting_official_notices',
  'facility_role_correction',
]);

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.nhm.gov.in',
  '.mohfw.gov.in',
]);

/**
 * Keys forbidden across all stored records to block PHI, patient identities,
 * clinical triage/diagnosis data, credentials, and out-of-scope verdicts.
 */
export const FORBIDDEN_DATA_KEYS = Object.freeze([
  'patientname',
  'patientid',
  'abhaid',
  'abanumber',
  'healthid',
  'mrn',
  'opdnumber',
  'ipdnumber',
  'uhid',
  'aadhaar',
  'aadhar',
  'pan',
  'ssn',
  'passport',
  'phone',
  'mobile',
  'personalemail',
  'email',
  'homeaddress',
  'dob',
  'dateofbirth',
  'age',
  'gender',
  'bloodgroup',
  'symptoms',
  'symptomlist',
  'diagnosis',
  'provisionaldiagnosis',
  'triagelevel',
  'triagescore',
  'prescription',
  'medication',
  'labresult',
  'testresult',
  'biopsy',
  'xrayreport',
  'medicalrecord',
  'clinicalnotes',
  'dischargesummary',
  'pregnancyweek',
  'hivstatus',
  'tbstatus',
  'password',
  'otp',
  'accesstoken',
  'authtoken',
  'sessioncookie',
  'secretkey',
  'officialcertification',
  'certificationgrade',
  'legalentitlementdecision',
  'entitlementverdict',
  'autotriage',
  'autotxid',
  'transactionreceipt',
]);

export const OUT_OF_SCOPE_PATTERNS = Object.freeze([
  /\bmedical\s+advice\b/i,
  /\bwe\s+diagnose\b/i,
  /\byou\s+(?:likely\s+)?have\b/i,
  /\bofficially\s+certified\s+by\s+(?:the\s+)?government\b/i,
  /\blegal\s+entitlement\s+approved\b/i,
  /\bauto[-\s]?submitted\s+to\s+government\b/i,
]);

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_TIMESTAMP_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;
export const CHECKSUM_RE = /^(sha256:[a-f0-9]{64}|fnv1a64:[a-f0-9]{16})$/;

export const NORMALIZED_COLLECTIONS = Object.freeze([
  'authorities',
  'locations',
  'assets',
  'facilities',
  'referralRoutes',
  'diagnosticServices',
  'grievanceChannels',
  'documents',
  'reportingPeriods',
  'communityReports',
  'editorialReviews',
]);

export function normalizeKeyName(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isOfficialHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return ALLOWED_OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );
}

export function isSafeHttpOrHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function findForbiddenKeys(input, prefix = '') {
  const hits = [];
  if (!input || typeof input !== 'object') return hits;
  if (Array.isArray(input)) {
    input.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, `${prefix}[${index}]`));
    });
    return hits;
  }
  for (const [key, value] of Object.entries(input)) {
    const normalized = normalizeKeyName(key);
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_DATA_KEYS.includes(normalized)) {
      hits.push(fullPath);
    }
    if (value && typeof value === 'object') {
      hits.push(...findForbiddenKeys(value, fullPath));
    }
  }
  return hits;
}

export function stripForbiddenKeys(input) {
  if (Array.isArray(input)) {
    return input.map((item) => stripForbiddenKeys(item));
  }
  if (!input || typeof input !== 'object') return input;
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (FORBIDDEN_DATA_KEYS.includes(normalizeKeyName(key))) continue;
    clean[key] = stripForbiddenKeys(value);
  }
  return clean;
}

export function hasOutOfScopeClaim(text) {
  if (!text || typeof text !== 'string') return false;
  return OUT_OF_SCOPE_PATTERNS.some((pattern) => pattern.test(text));
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_RE.test(value)) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value);
}

export function isValidChecksum(value) {
  return typeof value === 'string' && CHECKSUM_RE.test(value);
}

const REQUIRED_FIELDS_BY_ENTITY = Object.freeze({
  authority: ['id', 'name', 'authorityType', 'state', 'officialPortalUrl', 'provenance'],
  location: ['id', 'facilityCode', 'state', 'district', 'block', 'provenance'],
  asset: ['id', 'code', 'name', 'programmeType', 'state', 'authorityId', 'provenance'],
  facility: [
    'id',
    'name',
    'role',
    'locationId',
    'authorityId',
    'programmeIds',
    'sourceDocumentId',
    'lastVerifiedDate',
    'provenance',
  ],
  referralRoute: [
    'id',
    'seriesId',
    'title',
    'programmeId',
    'locationId',
    'authorityId',
    'fromFacilityId',
    'toFacilityId',
    'steps',
    'reportingPeriodId',
    'sourceDocumentId',
    'lastVerifiedDate',
    'version',
    'provenance',
  ],
  diagnosticService: [
    'id',
    'seriesId',
    'serviceName',
    'modality',
    'programmeId',
    'facilityId',
    'locationId',
    'availabilityStatus',
    'reportingPeriodId',
    'sourceDocumentId',
    'lastVerifiedDate',
    'version',
    'provenance',
  ],
  grievanceChannel: [
    'id',
    'title',
    'level',
    'authorityId',
    'locationId',
    'channelType',
    'contactReference',
    'sourceDocumentId',
    'lastVerifiedDate',
    'provenance',
  ],
  document: [
    'id',
    'seriesId',
    'title',
    'documentType',
    'authorityId',
    'locationId',
    'reportingPeriodId',
    'version',
    'provenance',
  ],
  reportingPeriod: ['id', 'label', 'startDate', 'endDate', 'cadence', 'provenance'],
  communityReport: ['id', 'title', 'summary', 'submittedAt', 'provenance', 'status'],
  editorialReview: ['id', 'reviewType', 'targetRecordId', 'status', 'summary', 'createdAt'],
});

/**
 * Validates a single normalized record against its entity schema, provenance rules,
 * PHI/triage blocklist, and out-of-scope claim rules.
 *
 * @param {string} entityType
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateEntityRecord(entityType, record) {
  const errors = [];
  const warnings = [];
  const required = REQUIRED_FIELDS_BY_ENTITY[entityType];
  if (!required) {
    return { valid: false, errors: [`Unknown entity type: ${entityType}`], warnings };
  }
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings };
  }

  for (const field of required) {
    const val = record[field];
    const isMissing =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '') ||
      (Array.isArray(val) && val.length === 0 && field === 'steps');
    if (isMissing) {
      // Allow missing provenance fields to surface as audit warnings for unverified drafts
      if (
        (entityType === 'document' && ['sourceUrl', 'lastVerifiedDate'].includes(field)) ||
        (entityType === 'diagnosticService' &&
          field === 'lastVerifiedDate' &&
          record.availabilityStatus === 'unknown_missing')
      ) {
        warnings.push(`Missing provenance field: ${field}`);
      } else {
        errors.push(`Missing required field "${field}" on ${entityType}.`);
      }
    }
  }

  const forbidden = findForbiddenKeys(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden PHI/clinical/out-of-scope key(s) detected: ${forbidden.join(', ')}`);
  }

  const validProvenanceValues = Object.values(PROVENANCE_TYPES);
  if (record.provenance && !validProvenanceValues.includes(record.provenance)) {
    errors.push(`Invalid provenance "${record.provenance}".`);
  }

  if (entityType === 'communityReport') {
    if (record.provenance !== PROVENANCE_TYPES.COMMUNITY) {
      errors.push('Community reports must carry provenance "community".');
    }
    if (record.isOfficialRecord === true) {
      errors.push('Community reports cannot be marked as official records.');
    }
  }

  if (entityType === 'facility' && record.role && !FACILITY_ROLES.includes(record.role)) {
    errors.push(`Invalid facility role "${record.role}".`);
  }

  if (
    entityType === 'diagnosticService' &&
    record.availabilityStatus &&
    !AVAILABILITY_STATUSES.includes(record.availabilityStatus)
  ) {
    errors.push(`Invalid availabilityStatus "${record.availabilityStatus}".`);
  }

  if (entityType === 'document') {
    if (record.documentType && !DOCUMENT_TYPES.includes(record.documentType)) {
      errors.push(`Invalid documentType "${record.documentType}".`);
    }
    if (record.sourceUrl && !isOfficialHttpsUrl(record.sourceUrl)) {
      errors.push(
        `Document sourceUrl must use HTTPS on an official government domain (.gov.in / .nic.in): ${record.sourceUrl}`,
      );
    }
    if (!record.sourceUrl) {
      warnings.push('Document is missing an official sourceUrl.');
    }
    if (!record.lastVerifiedDate) {
      warnings.push('Document is missing lastVerifiedDate.');
    }
    if (record.publishedAt && !isValidIsoTimestamp(record.publishedAt)) {
      errors.push(`Invalid publishedAt timestamp: ${record.publishedAt}`);
    }
    if (record.retrievedAt && !isValidIsoTimestamp(record.retrievedAt)) {
      errors.push(`Invalid retrievedAt timestamp: ${record.retrievedAt}`);
    }
    if (
      record.publishedAt &&
      record.retrievedAt &&
      isValidIsoTimestamp(record.publishedAt) &&
      isValidIsoTimestamp(record.retrievedAt) &&
      new Date(record.retrievedAt).getTime() < new Date(record.publishedAt).getTime()
    ) {
      errors.push('retrievedAt timestamp cannot precede publishedAt timestamp.');
    }
    if (record.checksum && !isValidChecksum(record.checksum)) {
      errors.push(`Invalid checksum format: ${record.checksum}`);
    }
  }

  if (entityType === 'authority' && record.officialPortalUrl) {
    if (!isOfficialHttpsUrl(record.officialPortalUrl)) {
      errors.push(`Authority officialPortalUrl must be an official HTTPS portal URL.`);
    }
  }

  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate (expected YYYY-MM-DD): ${record.lastVerifiedDate}`);
  }

  if (record.version && !isValidSemver(record.version)) {
    errors.push(`Invalid semantic version (expected X.Y.Z): ${record.version}`);
  }

  if (entityType === 'reportingPeriod') {
    if (record.startDate && !isValidIsoDate(record.startDate)) {
      errors.push(`Invalid startDate: ${record.startDate}`);
    }
    if (record.endDate && !isValidIsoDate(record.endDate)) {
      errors.push(`Invalid endDate: ${record.endDate}`);
    }
    if (
      record.startDate &&
      record.endDate &&
      isValidIsoDate(record.startDate) &&
      isValidIsoDate(record.endDate) &&
      record.endDate < record.startDate
    ) {
      errors.push('Reporting period endDate cannot precede startDate.');
    }
  }

  const textFields = [record.title, record.summary, record.description, record.notes].filter(
    (item) => typeof item === 'string',
  );
  for (const text of textFields) {
    if (hasOutOfScopeClaim(text)) {
      errors.push('Record contains out-of-scope medical advice, certification, or verdict text.');
      break;
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function buildEmptyDirectoryDataset() {
  return {
    schemaVersion: SOURCE_SCHEMA_VERSION,
    referenceDate: '2026-12-25',
    authorities: [],
    locations: [],
    assets: [],
    facilities: [],
    referralRoutes: [],
    diagnosticServices: [],
    grievanceChannels: [],
    documents: [],
    reportingPeriods: [],
    communityReports: [],
    editorialReviews: [],
  };
}
