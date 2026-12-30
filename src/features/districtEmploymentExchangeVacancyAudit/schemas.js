/**
 * @file schemas.js
 * @description Reusable, versioned public-record schemas for the Public District
 * Employment Exchange Vacancy Notice and Employer Response Audit Trail (#5617).
 *
 * Out-of-scope guarantee:
 * These schemas model published authority notices, eligibility amendments,
 * corrigenda, deadline changes, employer response disclosures, selection notices,
 * and official response channels. They do NOT decide legal rights, certify
 * employer compliance, store applicant personal records, or submit official
 * applications automatically.
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

export const CURRENT_SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([
  LEGACY_SCHEMA_VERSION,
  CURRENT_SCHEMA_VERSION,
]);

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'programme',
  'document',
  'jurisdiction',
  'status',
]);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY_SUBMITTED: 'community_submitted',
});

export const DATA_LAYER_LIST = Object.freeze(Object.values(DATA_LAYERS));

export const AUTHORITY_TYPES = Object.freeze([
  'national_directorate',
  'state_directorate',
  'district_employment_exchange',
  'notified_employer',
  'official_response_channel',
]);

export const AUTHORITY_TYPE_LABELS = Object.freeze({
  national_directorate: 'National Directorate',
  state_directorate: 'State Employment Directorate',
  district_employment_exchange: 'District Employment Exchange',
  notified_employer: 'Notified Employer / Recruiting Office',
  official_response_channel: 'Official Response / Grievance Channel',
});

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'circle',
  'municipal',
]);

export const JURISDICTION_LEVEL_LABELS = Object.freeze({
  national: 'National',
  state: 'State / UT',
  district: 'District',
  circle: 'Exchange Circle / Sub-Region',
  municipal: 'Municipal / Local Body',
});

export const PROGRAMME_KINDS = Object.freeze([
  'vacancy_drive',
  'employer_recruitment',
  'employment_exchange_facility',
  'response_channel',
]);

export const NOTICE_STAGE_TYPES = Object.freeze([
  'vacancy_publication',
  'eligibility_amendment',
  'corrigendum',
  'deadline_change',
  'employer_response',
  'selection_notice',
  'official_response_channel',
  'cancellation_withdrawal',
  'archived_notice',
]);

export const STAGE_LABELS = Object.freeze({
  vacancy_publication: 'Vacancy Publication',
  eligibility_amendment: 'Eligibility Amendment',
  corrigendum: 'Official Corrigendum',
  deadline_change: 'Deadline Change',
  employer_response: 'Employer Response Disclosure',
  selection_notice: 'Selection Notice (Aggregate)',
  official_response_channel: 'Official Response Channel',
  cancellation_withdrawal: 'Cancellation / Withdrawal Notice',
  archived_notice: 'Archived Historical Notice',
});

export const NOTICE_LIFECYCLE_STATUSES = Object.freeze([
  'upcoming',
  'open',
  'extended',
  'awaiting_employer_response',
  'employer_responded',
  'selection_published',
  'closed',
  'cancelled',
  'superseded',
  'unavailable',
  'archived',
]);

export const STATUS_LABELS = Object.freeze({
  upcoming: 'Upcoming',
  open: 'Open',
  extended: 'Extended',
  awaiting_employer_response: 'Awaiting Employer Response',
  employer_responded: 'Employer Responded',
  selection_published: 'Selection Published (Aggregate)',
  closed: 'Closed',
  cancelled: 'Cancelled / Withdrawn',
  superseded: 'Superseded (Archived)',
  unavailable: 'Unavailable',
  archived: 'Archived',
});

export const HEALTH_STATUSES = Object.freeze([
  'healthy',
  'review_due_soon',
  'stale',
  'unavailable',
  'conflicting',
  'missing_provenance',
]);

export const HEALTH_LABELS = Object.freeze({
  healthy: 'Healthy',
  review_due_soon: 'Review Due Soon',
  stale: 'Stale',
  unavailable: 'Unavailable',
  conflicting: 'Conflicting',
  missing_provenance: 'Missing Provenance',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'current',
  'archived',
  'unavailable',
  'withdrawn',
]);

export const CHECKSUM_STATUSES = Object.freeze([
  'verified',
  'computed_local',
  'unavailable',
]);

export const EDITORIAL_STATUSES = Object.freeze([
  'not_required',
  'pending_review',
  'under_review',
  'needs_official_source',
  'conflict_escalated',
  'legal_ambiguity_hold',
  'redacted_and_archived',
  'rejected',
  'resolved_by_corrigendum',
]);

export const EDITORIAL_STATUS_LABELS = Object.freeze({
  not_required: 'Not Required',
  pending_review: 'Pending Review',
  under_review: 'Under Review',
  needs_official_source: 'Needs Official Source',
  conflict_escalated: 'Conflict Escalated',
  legal_ambiguity_hold: 'Legal Ambiguity Hold',
  redacted_and_archived: 'Redacted & Archived',
  rejected: 'Rejected',
  resolved_by_corrigendum: 'Resolved by Corrigendum',
});

export const APPROVED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.edu.in',
]);

export const APPROVED_EXACT_OFFICIAL_HOSTS = Object.freeze([
  'gov.in',
  'nic.in',
]);

export const FORBIDDEN_PERSONAL_AND_SCOPE_KEYS = Object.freeze([
  'applicantName',
  'candidateName',
  'rollNumber',
  'applicationId',
  'registrationNumber',
  'jobSeekerId',
  'employmentCardNumber',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'epic',
  'voterId',
  'passportNumber',
  'email',
  'phone',
  'mobile',
  'contactNumber',
  'dateOfBirth',
  'dob',
  'homeAddress',
  'residentialAddress',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'resume',
  'meritScore',
  'score',
  'marks',
  'rank',
  'shortlistNames',
  'selectedCandidates',
  'password',
  'otp',
  'token',
  'secret',
  'apiKey',
  'legalDecision',
  'certifyCompliance',
  'autoApply',
  'submitApplication',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TS_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const SHA256_RE = /^[a-f0-9]{64}$/i;

const JURISDICTION_RANK = Object.freeze({
  national: 0,
  state: 1,
  circle: 2,
  district: 3,
  municipal: 4,
});

function isRealCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  return isRealCalendarDate(y, m, d);
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TS_RE.test(value)) return false;
  const [datePart] = value.split('T');
  if (!isValidIsoDate(datePart)) return false;
  return !Number.isNaN(Date.parse(value));
}

export function isValidDateOrTimestamp(value) {
  return isValidIsoDate(value) || isValidIsoTimestamp(value);
}

export function toUtcMs(value) {
  if (!isValidDateOrTimestamp(value)) return Number.NaN;
  const normalized = isValidIsoDate(value) ? `${value}T00:00:00.000Z` : value;
  return Date.parse(normalized);
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value);
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return 0;
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function isValidSha256(value) {
  return typeof value === 'string' && SHA256_RE.test(value);
}

export function isApprovedOfficialUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (APPROVED_EXACT_OFFICIAL_HOSTS.includes(host)) return true;
    return APPROVED_OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function createEffectivePeriod({
  startAt = null,
  endAt = null,
  originalEndAt = null,
  extendedEndAt = null,
  label = '',
} = {}) {
  return {
    startAt,
    endAt,
    originalEndAt: originalEndAt ?? endAt,
    extendedEndAt,
    label,
  };
}

export function createProvenance({
  sourceName = '',
  sourceUrl = '',
  issuerAuthorityId = '',
  publishedAt = '',
  retrievedAt = '',
  reviewedAt = '',
  documentVersion = '1.0.0',
  retrievalStatus = 'current',
  supersededBy = null,
  supersedesDocumentId = null,
  checksumSha256 = null,
  checksumStatus = 'unavailable',
  isIllustrativeSeed = true,
} = {}) {
  return {
    sourceName,
    sourceUrl,
    issuerAuthorityId,
    publishedAt,
    retrievedAt,
    reviewedAt,
    documentVersion,
    retrievalStatus,
    supersededBy,
    supersedesDocumentId,
    checksumSha256,
    checksumStatus,
    isIllustrativeSeed: Boolean(isIllustrativeSeed),
  };
}

/**
 * Checks whether a child/target jurisdiction lies within an authority's covered
 * jurisdiction boundary. Prevents cross-state or cross-district rule spillover.
 */
export function matchesJurisdiction(authorityJurisdiction, targetJurisdiction) {
  if (!authorityJurisdiction || !targetJurisdiction) {
    return {
      matched: false,
      reason: 'Missing jurisdiction metadata for authority or target record.',
    };
  }

  const authLevel = authorityJurisdiction.level;
  const targetLevel = targetJurisdiction.level;
  if (!(authLevel in JURISDICTION_RANK) || !(targetLevel in JURISDICTION_RANK)) {
    return {
      matched: false,
      reason: 'Unknown jurisdiction level.',
    };
  }

  if (JURISDICTION_RANK[authLevel] > JURISDICTION_RANK[targetLevel]) {
    return {
      matched: false,
      reason: `Authority scope (${authLevel}) is narrower than target record scope (${targetLevel}).`,
    };
  }

  if (authLevel === 'national') {
    return {
      matched: true,
      reason: 'National authority jurisdiction covers subordinate jurisdictions.',
    };
  }

  const authState = String(authorityJurisdiction.stateCode || '').trim().toUpperCase();
  const targetState = String(targetJurisdiction.stateCode || '').trim().toUpperCase();
  if (!authState || !targetState || authState !== targetState) {
    return {
      matched: false,
      reason: `State mismatch: authority (${authState || 'unset'}) cannot govern target (${targetState || 'unset'}).`,
    };
  }

  if (authLevel === 'state') {
    return {
      matched: true,
      reason: `State authority (${authState}) covers records within ${authState}.`,
    };
  }

  const authDistrict = String(authorityJurisdiction.districtCode || '').trim().toUpperCase();
  const targetDistrict = String(targetJurisdiction.districtCode || '').trim().toUpperCase();
  if (!authDistrict || !targetDistrict || authDistrict !== targetDistrict) {
    return {
      matched: false,
      reason: `District mismatch: authority (${authDistrict || 'unset'}) cannot govern target (${targetDistrict || 'unset'}).`,
    };
  }

  if (authLevel === 'district') {
    return {
      matched: true,
      reason: `District authority (${authDistrict}) matches target district (${targetDistrict}).`,
    };
  }

  if (authLevel === 'circle') {
    const sameId = authorityJurisdiction.id === targetJurisdiction.id;
    const isParent = targetJurisdiction.parentJurisdictionId === authorityJurisdiction.id;
    if (!sameId && !isParent) {
      return {
        matched: false,
        reason: 'Circle jurisdiction does not cover target record jurisdiction.',
      };
    }
    return {
      matched: true,
      reason: 'Circle jurisdiction matches target record jurisdiction.',
    };
  }

  if (authorityJurisdiction.id !== targetJurisdiction.id) {
    return {
      matched: false,
      reason: 'Municipal jurisdiction mismatch.',
    };
  }

  return {
    matched: true,
    reason: 'Exact municipal jurisdiction match.',
  };
}

/**
 * Forward-migrates legacy 0.9.0 records into normalized 1.0.0 schema records.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new TypeError('Cannot migrate non-object record.');
  }

  const fromVersion = record.schemaVersion || LEGACY_SCHEMA_VERSION;
  if (fromVersion === CURRENT_SCHEMA_VERSION) {
    return { ...record };
  }

  if (fromVersion !== LEGACY_SCHEMA_VERSION) {
    throw new Error(`Unsupported schema version for migration: ${fromVersion}`);
  }

  const existingProvenance =
    record.provenance && typeof record.provenance === 'object' ? record.provenance : {};

  const normalizedProvenance = createProvenance({
    sourceName: existingProvenance.sourceName || record.sourceName || '',
    sourceUrl: existingProvenance.sourceUrl || record.sourceUrl || '',
    issuerAuthorityId:
      existingProvenance.issuerAuthorityId || record.issuerAuthorityId || record.authorityId || '',
    publishedAt: existingProvenance.publishedAt || record.publishedAt || '',
    retrievedAt: existingProvenance.retrievedAt || record.retrievedAt || record.publishedAt || '',
    reviewedAt: existingProvenance.reviewedAt || record.reviewedAt || record.lastVerifiedAt || '',
    documentVersion:
      existingProvenance.documentVersion || record.documentVersion || record.version || '1.0.0',
    retrievalStatus: existingProvenance.retrievalStatus || record.retrievalStatus || 'current',
    supersededBy: existingProvenance.supersededBy ?? record.supersededBy ?? null,
    supersedesDocumentId:
      existingProvenance.supersedesDocumentId ?? record.supersedesDocumentId ?? null,
    checksumSha256: existingProvenance.checksumSha256 ?? record.checksumSha256 ?? null,
    checksumStatus:
      existingProvenance.checksumStatus ||
      (record.checksumSha256 || existingProvenance.checksumSha256 ? 'verified' : 'unavailable'),
    isIllustrativeSeed:
      existingProvenance.isIllustrativeSeed ?? record.isIllustrativeSeed ?? false,
  });

  const normalizedPeriod =
    record.effectivePeriod && typeof record.effectivePeriod === 'object'
      ? createEffectivePeriod(record.effectivePeriod)
      : record.effectiveStart || record.effectiveEnd
        ? createEffectivePeriod({
            startAt: record.effectiveStart || null,
            endAt: record.effectiveEnd || null,
            originalEndAt: record.originalEnd || record.effectiveEnd || null,
            extendedEndAt: record.extendedEnd || null,
          })
        : undefined;

  const rest = { ...record };
  delete rest.layer;
  delete rest.sourceName;
  delete rest.sourceUrl;
  delete rest.publishedAt;
  delete rest.retrievedAt;
  delete rest.reviewedAt;
  delete rest.lastVerifiedAt;
  delete rest.documentVersion;
  delete rest.retrievalStatus;
  delete rest.checksumSha256;
  delete rest.checksumStatus;
  delete rest.effectiveStart;
  delete rest.effectiveEnd;
  delete rest.originalEnd;
  delete rest.extendedEnd;

  return {
    ...rest,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dataLayer: record.dataLayer || record.layer || DATA_LAYERS.OFFICIAL,
    provenance: normalizedProvenance,
    ...(normalizedPeriod ? { effectivePeriod: normalizedPeriod } : {}),
    migratedFromVersion: LEGACY_SCHEMA_VERSION,
  };
}

function flattenForDiff(obj, prefix = '', out = {}) {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    out[prefix || 'value'] = obj;
    return out;
  }

  if (Array.isArray(obj)) {
    out[prefix || 'value'] = obj;
    return out;
  }

  const keys = Object.keys(obj).sort();
  for (const key of keys) {
    if (key === 'archivedHistory' || key === 'migratedFromVersion') continue;
    const path = prefix ? `${prefix}.${key}` : key;
    const val = obj[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      flattenForDiff(val, path, out);
    } else {
      out[path] = val;
    }
  }
  return out;
}

/**
 * Produces deterministic field-level differences between two record versions.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  const prevFlat = flattenForDiff(previousRecord || {});
  const nextFlat = flattenForDiff(nextRecord || {});
  const allKeys = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(nextFlat)])).sort();

  const changes = [];
  for (const field of allKeys) {
    const before = prevFlat[field];
    const after = nextFlat[field];
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      let changeType = 'modified';
      if (before === undefined) changeType = 'added';
      else if (after === undefined) changeType = 'removed';
      changes.push({ field, changeType, before, after });
    }
  }

  return {
    previousId: previousRecord?.id || null,
    nextId: nextRecord?.id || null,
    previousVersion: previousRecord?.provenance?.documentVersion || null,
    nextVersion: nextRecord?.provenance?.documentVersion || null,
    hasChanges: changes.length > 0,
    changeCount: changes.length,
    changes,
  };
}

/**
 * Basic structural requirements per entity type. Used by ingestion validation
 * and standalone schema unit tests.
 */
export const REQUIRED_FIELDS_BY_ENTITY = Object.freeze({
  authority: ['id', 'entityType', 'name', 'authorityType', 'jurisdictionId', 'officialPortalUrl'],
  programme: [
    'id',
    'entityType',
    'logicalSeriesId',
    'title',
    'programmeKind',
    'authorityId',
    'jurisdictionId',
    'statusId',
    'effectivePeriod',
  ],
  document: [
    'id',
    'entityType',
    'logicalSeriesId',
    'programmeId',
    'title',
    'stageType',
    'authorityId',
    'jurisdictionId',
    'statusId',
    'effectivePeriod',
    'summary',
  ],
  jurisdiction: ['id', 'entityType', 'name', 'level', 'stateCode'],
  status: ['id', 'entityType', 'statusCode', 'label', 'category', 'authorityId', 'effectivePeriod'],
});

export function getSchemaSummary() {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    supportedVersions: SUPPORTED_SCHEMA_VERSIONS,
    entityTypes: ENTITY_TYPES,
    dataLayers: DATA_LAYER_LIST,
    requiredFields: REQUIRED_FIELDS_BY_ENTITY,
    outOfScope: [
      'No legal rights determinations',
      'No employer compliance certification',
      'No automatic government application submission',
      'No collection or retention of applicant personal records',
    ],
  };
}
