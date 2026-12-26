/**
 * @file schemas.js
 * @description Versioned entity schemas (v1.0.0, migration from v0.9.0), provenance
 * contracts, official-source URL validation, forbidden-key guards, and record diffing
 * for the Public State Government Scheme Helpline Quality and Contact Change History
 * Directory (#5642).
 *
 * Out-of-scope guarantees:
 * - No official accreditation, compliance certification, legal decision, or automatic
 *   government transaction is represented or inferred by these schemas.
 * - Helpline numbers may only be marked official when backed by validated `.gov.in` /
 *   `.nic.in` HTTPS provenance in the `official` data layer.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'service',
  'project',
  'location',
  'document',
  'status',
]);

export const DATA_LAYERS = Object.freeze([
  'official',
  'derived',
  'public_submission',
]);

export const CONTACT_STATUSES = Object.freeze([
  'active',
  'changed',
  'withdrawn',
  'suspended',
]);

export const SOURCE_HEALTH_STATES = Object.freeze([
  'healthy',
  'warning',
  'stale',
  'conflicting',
  'unavailable',
  'missing_provenance',
]);

export const SCHEME_CATEGORIES = Object.freeze([
  'Agriculture & Farmer Support',
  'Health & Maternal Welfare',
  'Education & Scholarships',
  'Social Security & Pensions',
  'Food Security & PDS',
  'Labour & Employment',
  'Women & Child Support',
  'Disaster Relief & Emergency',
]);

export const DOCUMENT_TYPES = Object.freeze([
  'helpline_directory',
  'change_circular',
  'withdrawal_notice',
  'corrigendum',
  'portal_snapshot',
  'annual_disclosure',
  'grievance_notification',
]);

export const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
]);

export const OFFICIAL_EXACT_HOSTS = Object.freeze([
  'india.gov.in',
  'services.india.gov.in',
  'myscheme.gov.in',
  'umang.gov.in',
]);

export const FORBIDDEN_PII_AND_SECRET_KEYS = Object.freeze([
  'email',
  'personalPhone',
  'personalMobile',
  'callerNumber',
  'citizenName',
  'beneficiaryName',
  'aadhaar',
  'aadhar',
  'pan',
  'passport',
  'password',
  'otp',
  'token',
  'secret',
  'apiKey',
  'accessToken',
  'fileUpload',
  'attachmentBinary',
  'rawAudio',
  'ipAddress',
  'bankAccount',
  'ifsc',
]);

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'officialAccreditation',
  'accreditationStatus',
  'complianceCertificate',
  'complianceScore',
  'certificationStatus',
  'legalDecision',
  'bindingDetermination',
  'autoTransaction',
  'paymentInstruction',
]);

export const REQUIRED_BASE_FIELDS = Object.freeze([
  'id',
  'entityType',
  'schemaVersion',
  'dataLayer',
  'provenance',
]);

export const REQUIRED_PROVENANCE_FIELDS = Object.freeze([
  'sourceName',
  'sourceUrl',
  'publishedAt',
  'retrievedAt',
  'reviewedAt',
  'documentVersion',
]);

export const REQUIRED_FIELDS_BY_ENTITY = Object.freeze({
  authority: ['name', 'authorityLevel', 'stateCode', 'portalUrl'],
  service: [
    'schemeName',
    'serviceCode',
    'category',
    'helplineNumber',
    'contactStatus',
    'authorityId',
    'locationId',
    'projectId',
    'logicalSeriesId',
    'effectiveFrom',
    'supportingDocumentIds',
  ],
  project: ['title', 'fiscalYear', 'authorityId', 'locationId', 'programmeType'],
  location: ['label', 'stateCode', 'stateName', 'coverageScope'],
  document: [
    'title',
    'documentNumber',
    'documentType',
    'authorityId',
    'logicalSeriesId',
    'effectiveDate',
    'availabilityState',
  ],
  status: [
    'serviceId',
    'logicalSeriesId',
    'contactStatus',
    'sourceHealth',
    'availabilityState',
    'supportingDocumentIds',
    'asOfDate',
  ],
});

export const SCHEMA_DEFINITIONS = Object.freeze({
  authority: {
    entityType: 'authority',
    version: SCHEMA_VERSION,
    purpose:
      'State department, directorate, commission, or statutory body responsible for publishing official scheme helpline listings and circulars.',
    requiredFields: [...REQUIRED_BASE_FIELDS, ...REQUIRED_FIELDS_BY_ENTITY.authority],
    keyHighlights: ['name', 'authorityLevel', 'stateCode', 'portalUrl', 'grievancePortalUrl'],
  },
  service: {
    entityType: 'service',
    version: SCHEMA_VERSION,
    purpose:
      'Versioned official scheme helpline contact listing, including active/changed/withdrawn lifecycle, effective dates, and replacement links.',
    requiredFields: [...REQUIRED_BASE_FIELDS, ...REQUIRED_FIELDS_BY_ENTITY.service],
    keyHighlights: [
      'schemeName',
      'helplineNumber',
      'contactStatus',
      'tollFree',
      'operatingHours',
      'languages',
      'effectiveFrom',
      'effectiveTo',
      'replacesServiceId',
      'replacedByServiceId',
      'isOfficialNumber',
      'archivedHistory',
    ],
  },
  project: {
    entityType: 'project',
    version: SCHEMA_VERSION,
    purpose:
      'Government scheme programme or helpline modernization/consolidation initiative under which contact numbers are issued or migrated.',
    requiredFields: [...REQUIRED_BASE_FIELDS, ...REQUIRED_FIELDS_BY_ENTITY.project],
    keyHighlights: ['title', 'fiscalYear', 'programmeType', 'schemeCode', 'authorityId'],
  },
  location: {
    entityType: 'location',
    version: SCHEMA_VERSION,
    purpose:
      'Geographic jurisdiction (state, division, or district cluster) for which a scheme helpline number applies.',
    requiredFields: [...REQUIRED_BASE_FIELDS, ...REQUIRED_FIELDS_BY_ENTITY.location],
    keyHighlights: ['label', 'stateCode', 'stateName', 'coverageScope', 'districtCodes'],
  },
  document: {
    entityType: 'document',
    version: SCHEMA_VERSION,
    purpose:
      'Official directory snapshot, circular announcing a helpline change, withdrawal notice, or corrigendum with version and availability status.',
    requiredFields: [...REQUIRED_BASE_FIELDS, ...REQUIRED_FIELDS_BY_ENTITY.document],
    keyHighlights: [
      'title',
      'documentNumber',
      'documentType',
      'effectiveDate',
      'announcedHelplineNumber',
      'previousHelplineNumber',
      'availabilityState',
    ],
  },
  status: {
    entityType: 'status',
    version: SCHEMA_VERSION,
    purpose:
      'Current verification and quality record capturing contact lifecycle status, source health classification, and review traceability.',
    requiredFields: [...REQUIRED_BASE_FIELDS, ...REQUIRED_FIELDS_BY_ENTITY.status],
    keyHighlights: [
      'serviceId',
      'contactStatus',
      'sourceHealth',
      'availabilityState',
      'asOfDate',
      'verificationSummary',
    ],
  },
});

const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Checks whether a value is a valid semantic version string (`MAJOR.MINOR.PATCH`).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_PATTERN.test(value.trim());
}

/**
 * Checks whether a value is a valid ISO date (`YYYY-MM-DD`) or ISO timestamp.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_PATTERN.test(trimmed) && !ISO_DATETIME_PATTERN.test(trimmed)) {
    return false;
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;

  if (ISO_DATE_PATTERN.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number);
    const utc = new Date(Date.UTC(year, month - 1, day));
    return (
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() === month - 1 &&
      utc.getUTCDate() === day
    );
  }
  return true;
}

/**
 * Parses an ISO date or timestamp into epoch milliseconds (or `null`).
 * @param {unknown} value
 * @returns {number|null}
 */
export function parseIsoTimestamp(value) {
  if (!isValidIsoDate(value)) return null;
  return Date.parse(value.trim());
}

/**
 * Validates that a URL uses HTTPS (no `javascript:`, `http:`, `data:`, etc.).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isSafeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL belongs to an official Indian government HTTPS domain
 * (`.gov.in`, `.nic.in`, or explicit allowlisted hosts).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isOfficialHttpsUrl(value) {
  if (!isSafeHttpsUrl(value)) return false;
  try {
    const host = new URL(value.trim()).hostname.toLowerCase();
    if (OFFICIAL_EXACT_HOSTS.includes(host)) return true;
    return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

/**
 * Normalizes a helpline phone string for comparison and deduplication while
 * preserving readable formatting in the source record.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeHelplineNumber(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[^0-9+]/g, '');
}

/**
 * Checks whether a helpline number follows a plausible public helpline format
 * (short code 3-6 digits, toll-free 1800/19xx/14xxx, or STD landline with 0/area code).
 * Rejects empty or non-dialable placeholders.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidHelplineFormat(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!/^[0-9+\-\s()]{3,20}$/.test(trimmed)) return false;
  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly.length >= 3 && digitsOnly.length <= 13;
}

/**
 * Recursively finds any forbidden PII, secret, upload, or out-of-scope keys.
 * @param {unknown} input
 * @param {readonly string[]} forbiddenKeys
 * @param {string} [prefix]
 * @returns {string[]}
 */
export function findForbiddenKeys(input, forbiddenKeys, prefix = '') {
  if (!input || typeof input !== 'object') return [];
  const lowerForbidden = new Map(forbiddenKeys.map((k) => [k.toLowerCase(), k]));
  const hits = [];

  if (Array.isArray(input)) {
    input.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, forbiddenKeys, `${prefix}[${index}]`));
    });
    return hits;
  }

  Object.entries(input).forEach(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (lowerForbidden.has(key.toLowerCase())) {
      hits.push(path);
    }
    if (value && typeof value === 'object') {
      hits.push(...findForbiddenKeys(value, forbiddenKeys, path));
    }
  });

  return hits;
}

/**
 * Checks whether a record carries forbidden out-of-scope certification,
 * accreditation, legal decision, or transaction keys.
 * @param {unknown} record
 * @returns {string[]}
 */
export function findOutOfScopeKeys(record) {
  return findForbiddenKeys(record, FORBIDDEN_OUT_OF_SCOPE_KEYS);
}

/**
 * Checks whether a record carries forbidden PII, credential, or upload keys.
 * @param {unknown} record
 * @returns {string[]}
 */
export function findForbiddenPiiKeys(record) {
  return findForbiddenKeys(record, FORBIDDEN_PII_AND_SECRET_KEYS);
}

/**
 * Strict check determining whether a service record qualifies to display its
 * helpline number as an official contact.
 * @param {Record<string, any>} record
 * @returns {boolean}
 */
export function isVerifiedOfficialHelpline(record) {
  if (!record || typeof record !== 'object') return false;
  if (record.entityType !== 'service') return false;
  if (record.dataLayer !== 'official') return false;
  if (record.isCrowdSourced === true) return false;
  if (record.isOfficialNumber !== true) return false;
  if (!isValidHelplineFormat(record.helplineNumber)) return false;

  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') return false;
  if (!isOfficialHttpsUrl(prov.sourceUrl)) return false;
  if (!prov.sourceName || typeof prov.sourceName !== 'string') return false;
  if (!isValidIsoDate(prov.publishedAt) || !isValidIsoDate(prov.retrievedAt) || !isValidIsoDate(prov.reviewedAt)) {
    return false;
  }
  if (!isValidSemver(prov.documentVersion)) return false;

  return true;
}

/**
 * Upgrades a legacy v0.9.0 record into schema v1.0.0 without silently promoting
 * non-official or crowd-sourced records into the official layer.
 * @param {Record<string, any>} record
 * @returns {Record<string, any>}
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new TypeError('Record must be a non-null object.');
  }

  const fromVersion = record.schemaVersion || '0.9.0';
  if (fromVersion === SCHEMA_VERSION && record.provenance && typeof record.provenance === 'object') {
    return { ...record, provenance: { ...record.provenance } };
  }

  if (!SUPPORTED_LEGACY_VERSIONS.includes(fromVersion)) {
    throw new Error(`Unsupported schema version for migration: ${fromVersion}`);
  }

  const legacyProv = record.provenance && typeof record.provenance === 'object' ? record.provenance : {};
  const normalizedDataLayer = DATA_LAYERS.includes(record.dataLayer)
    ? record.dataLayer
    : record.isCrowdSourced === true
      ? 'public_submission'
      : 'derived';

  const migrated = {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: fromVersion,
    dataLayer: normalizedDataLayer,
    provenance: {
      sourceName: legacyProv.sourceName || record.sourceName || 'Unspecified Source',
      sourceUrl: legacyProv.sourceUrl || record.sourceUrl || '',
      publishedAt: legacyProv.publishedAt || record.publishedAt || '',
      retrievedAt: legacyProv.retrievedAt || record.retrievedAt || '',
      reviewedAt: legacyProv.reviewedAt || record.reviewedAt || '',
      documentVersion: legacyProv.documentVersion || record.docVersion || record.documentVersion || '0.9.0',
      retrievalMethod: legacyProv.retrievalMethod || record.retrievalMethod || 'manual_snapshot',
      isIllustrativeSeed: Boolean(legacyProv.isIllustrativeSeed ?? record.isIllustrativeSeed ?? false),
    },
  };

  if (migrated.entityType === 'service') {
    migrated.isOfficialNumber =
      normalizedDataLayer === 'official' &&
      migrated.isCrowdSourced !== true &&
      Boolean(migrated.isOfficialNumber) &&
      isOfficialHttpsUrl(migrated.provenance.sourceUrl);
    migrated.archivedHistory = Array.isArray(migrated.archivedHistory) ? migrated.archivedHistory : [];
    migrated.supportingDocumentIds = Array.isArray(migrated.supportingDocumentIds)
      ? migrated.supportingDocumentIds
      : Array.isArray(migrated.documentIds)
        ? migrated.documentIds
        : [];
  }

  delete migrated.sourceName;
  delete migrated.sourceUrl;
  delete migrated.publishedAt;
  delete migrated.retrievedAt;
  delete migrated.reviewedAt;
  delete migrated.docVersion;
  delete migrated.documentIds;

  return migrated;
}

const IGNORED_DIFF_KEYS = new Set(['archivedHistory', 'updatedAt', 'migratedFromVersion']);

function valuesEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Computes field-level diffs (including nested `provenance.*`) between two versions
 * of a record so citizens and reviewers can audit exactly what changed.
 * @param {Record<string, any>|null} previousRecord
 * @param {Record<string, any>|null} currentRecord
 * @returns {Array<{ field: string, before: any, after: any }>}
 */
export function diffRecordVersions(previousRecord, currentRecord) {
  if (!previousRecord && !currentRecord) return [];
  const prev = previousRecord && typeof previousRecord === 'object' ? previousRecord : {};
  const curr = currentRecord && typeof currentRecord === 'object' ? currentRecord : {};

  const diffs = [];
  const allKeys = Array.from(new Set([...Object.keys(prev), ...Object.keys(curr)])).sort();

  allKeys.forEach((key) => {
    if (IGNORED_DIFF_KEYS.has(key)) return;
    if (key === 'provenance') {
      const prevProv = prev.provenance && typeof prev.provenance === 'object' ? prev.provenance : {};
      const currProv = curr.provenance && typeof curr.provenance === 'object' ? curr.provenance : {};
      const provKeys = Array.from(new Set([...Object.keys(prevProv), ...Object.keys(currProv)])).sort();
      provKeys.forEach((pKey) => {
        if (!valuesEqual(prevProv[pKey], currProv[pKey])) {
          diffs.push({
            field: `provenance.${pKey}`,
            before: prevProv[pKey] ?? null,
            after: currProv[pKey] ?? null,
          });
        }
      });
      return;
    }

    if (!valuesEqual(prev[key], curr[key])) {
      diffs.push({
        field: key,
        before: prev[key] ?? null,
        after: curr[key] ?? null,
      });
    }
  });

  return diffs;
}

/**
 * Ensures a record carries only known safe base shape before rendering or exporting.
 * @param {Record<string, any>} record
 * @returns {string}
 */
export function getEntityLabel(entityType) {
  switch (entityType) {
    case 'authority':
      return 'Issuing Authority';
    case 'service':
      return 'Scheme Helpline';
    case 'project':
      return 'Programme / Initiative';
    case 'location':
      return 'Coverage Location';
    case 'document':
      return 'Official Document / Circular';
    case 'status':
      return 'Verification Status';
    default:
      return 'Record';
  }
}
