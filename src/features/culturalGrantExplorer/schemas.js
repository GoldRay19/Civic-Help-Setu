/**
 * @file schemas.js
 * @description Versioned, normalized data models for the Public State Cultural Grant
 * Application Evaluation Criteria and Award Disclosure Explorer (#5633).
 *
 * Normalized entity types:
 * - authority
 * - programme (asset or cultural grant programme)
 * - document (scheme rules, evaluation criteria, application notice, corrigendum, award disclosure, clarification channel, withdrawal notice)
 * - location (state / district / zone coverage — zero personal applicant addresses)
 * - reportingPeriod (financial year / grant cycle)
 *
 * Out-of-scope guarantees:
 * - No official certification, legal entitlement decision, or automatic government transaction.
 * - No inferred applicant ranking or synthetic applicant scoring.
 * - Personal applicant details are minimized and rejected on ingestion.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'programme',
  'document',
  'location',
  'reportingPeriod',
]);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY_SUBMITTED: 'community_submitted',
});

export const DATA_LAYER_VALUES = Object.freeze(Object.values(DATA_LAYERS));

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: {
    id: DATA_LAYERS.OFFICIAL,
    label: 'Official Source',
    shortLabel: 'Official',
    description:
      'Published by a government department, statutory academy, or public cultural authority on an HTTPS .gov.in / .nic.in portal.',
    badgeTone: 'official',
    isOfficialRecord: true,
  },
  [DATA_LAYERS.DERIVED]: {
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Analysis',
    shortLabel: 'Derived',
    description:
      'Computed locally from linked official records (timelines, diffs, conflict flags, health checks, factual counts). Not an official finding.',
    badgeTone: 'derived',
    isOfficialRecord: false,
  },
  [DATA_LAYERS.COMMUNITY_SUBMITTED]: {
    id: DATA_LAYERS.COMMUNITY_SUBMITTED,
    label: 'Community-Submitted',
    shortLabel: 'Community',
    description:
      'Sanitized correction, missing-link tip, or clarification note submitted by a member of the public and pending editorial verification.',
    badgeTone: 'community',
    isOfficialRecord: false,
  },
});

export const DOCUMENT_TYPES = Object.freeze({
  SCHEME_RULES: 'scheme_rules',
  EVALUATION_CRITERIA: 'evaluation_criteria',
  APPLICATION_NOTICE: 'application_notice',
  CORRIGENDUM: 'corrigendum',
  AWARD_DISCLOSURE: 'award_disclosure',
  CLARIFICATION_CHANNEL: 'clarification_channel',
  WITHDRAWAL_NOTICE: 'withdrawal_notice',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.SCHEME_RULES]: 'Scheme Rules',
  [DOCUMENT_TYPES.EVALUATION_CRITERIA]: 'Evaluation Criteria',
  [DOCUMENT_TYPES.APPLICATION_NOTICE]: 'Application Notice',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Corrigendum / Amendment',
  [DOCUMENT_TYPES.AWARD_DISCLOSURE]: 'Award Disclosure',
  [DOCUMENT_TYPES.CLARIFICATION_CHANNEL]: 'Clarification Channel',
  [DOCUMENT_TYPES.WITHDRAWAL_NOTICE]: 'Withdrawal Notice',
});

export const RETRIEVAL_STATUSES = Object.freeze({
  ACTIVE: 'active',
  ARCHIVED: 'archived',
  UNAVAILABLE: 'unavailable',
  WITHDRAWN: 'withdrawn',
});

export const SOURCE_HEALTH_STATUSES = Object.freeze({
  HEALTHY: 'healthy',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  MISSING_PROVENANCE: 'missing_provenance',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  CHECKSUM_MISMATCH: 'checksum_mismatch',
});

export const SOURCE_HEALTH_META = Object.freeze({
  [SOURCE_HEALTH_STATUSES.HEALTHY]: {
    id: SOURCE_HEALTH_STATUSES.HEALTHY,
    label: 'Verified & Current',
    tone: 'ok',
  },
  [SOURCE_HEALTH_STATUSES.REVIEW_DUE_SOON]: {
    id: SOURCE_HEALTH_STATUSES.REVIEW_DUE_SOON,
    label: 'Review Due Soon',
    tone: 'info',
  },
  [SOURCE_HEALTH_STATUSES.STALE]: {
    id: SOURCE_HEALTH_STATUSES.STALE,
    label: 'Stale (>180 days)',
    tone: 'warn',
  },
  [SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE]: {
    id: SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE,
    label: 'Missing Provenance',
    tone: 'danger',
  },
  [SOURCE_HEALTH_STATUSES.CONFLICTING]: {
    id: SOURCE_HEALTH_STATUSES.CONFLICTING,
    label: 'Conflicting Sources',
    tone: 'danger',
  },
  [SOURCE_HEALTH_STATUSES.UNAVAILABLE]: {
    id: SOURCE_HEALTH_STATUSES.UNAVAILABLE,
    label: 'Unavailable / Withdrawn',
    tone: 'warn',
  },
  [SOURCE_HEALTH_STATUSES.CHECKSUM_MISMATCH]: {
    id: SOURCE_HEALTH_STATUSES.CHECKSUM_MISMATCH,
    label: 'Checksum Mismatch',
    tone: 'danger',
  },
});

export const REQUIRED_PROVENANCE_FIELDS = Object.freeze([
  'sourceName',
  'sourceUrl',
  'publishedAt',
  'retrievedAt',
  'lastVerifiedAt',
  'documentVersion',
  'retrievalStatus',
]);

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upiId',
  'email',
  'phone',
  'mobile',
  'homeAddress',
  'residentialAddress',
  'dateOfBirth',
  'dob',
  'applicantName',
  'applicantEmail',
  'applicantPhone',
  'applicantAddress',
  'beneficiaryPersonalName',
  'guardianName',
  'casteCertificateNumber',
  'incomeCertificateNumber',
  'password',
  'token',
  'apiKey',
  'secret',
]);

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'applicantRank',
  'applicantRanking',
  'inferredRank',
  'meritRank',
  'rankScore',
  'selectionScore',
  'approvalProbability',
  'predictedOutcome',
  'officialCertification',
  'legalEntitlementDecision',
  'entitlementStatus',
  'autoAwardDecision',
  'autoTransactionId',
]);

export const FORBIDDEN_KEYS_SET = new Set([
  ...FORBIDDEN_PII_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS,
]);

export const GRANT_CATEGORIES = Object.freeze([
  'performing_arts',
  'visual_arts_crafts',
  'literature_publishing',
  'heritage_conservation',
  'community_festivals',
  'archival_documentation',
]);

export const GRANT_CATEGORY_LABELS = Object.freeze({
  performing_arts: 'Performing Arts',
  visual_arts_crafts: 'Visual Arts & Crafts',
  literature_publishing: 'Literature & Publishing',
  heritage_conservation: 'Heritage Conservation',
  community_festivals: 'Community Festivals',
  archival_documentation: 'Archival & Documentation',
});

const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
const OFFICIAL_GOV_HOST_PATTERN = /(?:^|\.)(?:gov\.in|nic\.in)$/i;

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_PATTERN.test(value.trim());
}

export function isValidSha256(value) {
  return typeof value === 'string' && SHA256_PATTERN.test(value.trim());
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) return false;
  const parsed = Date.parse(value.trim());
  if (Number.isNaN(parsed)) return false;
  // Reject calendar rollovers such as 2026-02-30.
  const datePart = value.trim().slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function isOfficialGovernmentUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  return OFFICIAL_GOV_HOST_PATTERN.test(parsed.hostname);
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return 0;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

/**
 * Normalizes legacy v0.9.0 records into schema v1.0.0 without discarding original metadata.
 */
export function migrateRecordToCurrentVersion(rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    throw new Error('Cannot migrate null or non-object record.');
  }

  const record = structuredClone(rawRecord);
  const fromVersion = record.schemaVersion || '0.9.0';

  if (fromVersion === SCHEMA_VERSION) {
    return record;
  }

  if (!SUPPORTED_LEGACY_VERSIONS.includes(fromVersion)) {
    throw new Error(`Unsupported schemaVersion for migration: ${fromVersion}`);
  }

  // Upgrade v0.9.0 flat fields to v1.0.0 normalized shape.
  const entityTypeMap = {
    scheme: 'programme',
    program: 'programme',
    notice: 'document',
    period: 'reportingPeriod',
    reporting_period: 'reportingPeriod',
  };

  if (record.entityType && entityTypeMap[record.entityType]) {
    record.entityType = entityTypeMap[record.entityType];
  }

  if (!record.dataLayer && record.layer) {
    const layerMap = {
      official: DATA_LAYERS.OFFICIAL,
      derived: DATA_LAYERS.DERIVED,
      community: DATA_LAYERS.COMMUNITY_SUBMITTED,
      public_submission: DATA_LAYERS.COMMUNITY_SUBMITTED,
    };
    record.dataLayer = layerMap[record.layer] || DATA_LAYERS.OFFICIAL;
    delete record.layer;
  }

  if (!record.provenance || typeof record.provenance !== 'object') {
    record.provenance = {
      sourceName: record.sourceName || '',
      sourceUrl: record.sourceUrl || '',
      publishedAt: record.publishedAt || '',
      retrievedAt: record.retrievedAt || '',
      lastVerifiedAt: record.lastVerifiedAt || record.reviewedAt || record.retrievedAt || '',
      documentVersion: record.documentVersion || '1.0.0',
      retrievalStatus: record.retrievalStatus || RETRIEVAL_STATUSES.ACTIVE,
      checksumSha256: record.checksumSha256 || null,
      supersededBy: record.supersededBy || null,
    };
    delete record.sourceName;
    delete record.sourceUrl;
    delete record.publishedAt;
    delete record.retrievedAt;
    delete record.lastVerifiedAt;
    delete record.reviewedAt;
    delete record.documentVersion;
    delete record.retrievalStatus;
    delete record.checksumSha256;
    delete record.supersededBy;
  }

  if (record.entityType === 'document' && !record.logicalSeriesId) {
    record.logicalSeriesId = `${record.programmeId || 'unlinked'}:${record.reportingPeriodId || 'any'}:${record.documentType || 'generic'}`;
  }

  if (record.entityType === 'programme' && record.locationId && !Array.isArray(record.locationIds)) {
    record.locationIds = [record.locationId];
    delete record.locationId;
  }

  record.schemaVersion = SCHEMA_VERSION;
  record.migratedFromVersion = fromVersion;
  return record;
}

const DIFF_IGNORED_FIELDS = new Set(['archivedHistory', 'migratedFromVersion', 'health']);

function flattenForDiff(obj, prefix = '', out = {}) {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    out[prefix] = obj;
    return out;
  }
  if (Array.isArray(obj)) {
    out[prefix] = JSON.stringify(obj);
    return out;
  }
  Object.keys(obj)
    .sort()
    .forEach((key) => {
      if (!prefix && DIFF_IGNORED_FIELDS.has(key)) return;
      const path = prefix ? `${prefix}.${key}` : key;
      flattenForDiff(obj[key], path, out);
    });
  return out;
}

/**
 * Computes deterministic field-level differences between two record versions.
 */
export function diffRecordVersions(previousRecord, currentRecord) {
  const prevFlat = flattenForDiff(previousRecord || {});
  const currFlat = flattenForDiff(currentRecord || {});
  const keys = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(currFlat)])).sort();

  const changes = [];
  keys.forEach((field) => {
    const before = prevFlat[field];
    const after = currFlat[field];
    if (before !== after) {
      changes.push({
        field,
        before: before === undefined ? null : before,
        after: after === undefined ? null : after,
      });
    }
  });
  return changes;
}
