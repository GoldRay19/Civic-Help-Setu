/**
 * @file schemas.js
 * @description Normalized, versioned public-record schemas for the Public District
 * Government College Faculty Vacancy and Recruitment Notice Timeline (#5628).
 *
 * Out-of-scope guarantee:
 * This module models published official recruitment notices, corrigenda, reservation
 * rosters, application windows, and aggregate selection updates. It does NOT certify
 * vacancies, determine legal entitlement, store personal candidate data, or execute
 * automatic government transactions.
 */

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
  'location',
  'reporting_period',
]);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY_SUBMITTED: 'community_submitted',
});

export const DATA_LAYER_LIST = Object.freeze(Object.values(DATA_LAYERS));

export const JURISDICTION_SCOPES = Object.freeze([
  'state',
  'district',
  'institution',
]);

export const POST_CATEGORIES = Object.freeze([
  'Assistant Professor',
  'Associate Professor',
  'Professor',
  'Principal',
  'Guest Faculty',
  'Librarian',
  'Director of Physical Education',
]);

export const NOTICE_STAGE_TYPES = Object.freeze([
  'advertisement',
  'reservation_roster',
  'corrigendum',
  'window_extension',
  'syllabus_scheme',
  'exam_schedule',
  'interview_schedule',
  'selection_update',
  'cancellation_withdrawal',
  'archived_notice',
]);

export const STAGE_LABELS = Object.freeze({
  advertisement: 'Recruitment Notice',
  reservation_roster: 'Reservation Roster',
  corrigendum: 'Official Corrigendum',
  window_extension: 'Application Window Extension',
  syllabus_scheme: 'Selection Scheme / Syllabus',
  exam_schedule: 'Written Exam Schedule',
  interview_schedule: 'Interview Schedule',
  selection_update: 'Published Selection Update (Aggregate)',
  cancellation_withdrawal: 'Cancellation / Withdrawal Notice',
  archived_notice: 'Archived Historical Notice',
});

export const CYCLE_STATUSES = Object.freeze([
  'upcoming',
  'open',
  'extended',
  'closed',
  'selection_published',
  'cancelled',
  'archived',
  'unavailable',
]);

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

export const HEALTH_STATUSES = Object.freeze([
  'healthy',
  'review_due_soon',
  'stale',
  'unavailable',
  'conflicting',
  'missing_provenance',
]);

export const RESERVATION_CATEGORIES = Object.freeze([
  'UR',
  'OBC',
  'SC',
  'ST',
  'EWS',
  'PwBD',
]);

/**
 * Keys forbidden anywhere inside ingested records, UI state, or exports to enforce
 * strict exclusion of personal candidate data and out-of-scope legal/certification claims.
 */
export const FORBIDDEN_PII_KEYS = Object.freeze([
  'candidateName',
  'candidateNames',
  'applicantName',
  'applicantNames',
  'rollNumber',
  'rollNumbers',
  'applicationNumber',
  'registrationId',
  'hallTicketNumber',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'dob',
  'dateOfBirth',
  'email',
  'personalEmail',
  'phone',
  'mobile',
  'mobileNumber',
  'fatherName',
  'motherName',
  'personalAddress',
  'candidateMarks',
  'interviewScore',
  'meritListNames',
  'rankListNames',
  'casteCertificateNo',
  'bankAccount',
  'ifsc',
  'password',
  'accessToken',
  'secretKey',
]);

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'officialCertification',
  'isCertified',
  'legalEntitlement',
  'entitlementDecision',
  'autoSubmit',
  'transactionExecuted',
  'governmentTransactionId',
  'selectionGuaranteed',
  'appointmentOrderVerified',
]);

export const ALL_FORBIDDEN_KEYS = Object.freeze([
  ...FORBIDDEN_PII_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS,
]);

export const APPROVED_OFFICIAL_DOMAINS = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.edu.in',
  'aicte-india.org',
  'ugc.gov.in',
  'upsc.gov.in',
]);

export function isValidSha256Hex(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value.trim());
}

export function isValidSemver(value) {
  return typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value.trim());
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

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  return Number.isFinite(Date.parse(value));
}

export function isOfficialHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return APPROVED_OFFICIAL_DOMAINS.some((suffix) =>
      suffix.startsWith('.') ? host.endsWith(suffix) : host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export function normalizeReservationBreakdown(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const normalized = {};
  for (const cat of RESERVATION_CATEGORIES) {
    const val = raw[cat];
    normalized[cat] = Number.isInteger(val) && val >= 0 ? val : 0;
  }
  return normalized;
}

export function sumReservationBreakdown(breakdown) {
  if (!breakdown || typeof breakdown !== 'object') return 0;
  return RESERVATION_CATEGORIES.reduce(
    (sum, cat) => sum + (Number.isInteger(breakdown[cat]) && breakdown[cat] >= 0 ? breakdown[cat] : 0),
    0
  );
}

/**
 * Checks whether a normalized entity record matches a requested jurisdiction scope.
 * Returns structured status so UI and tests can distinguish exact matches, mismatches,
 * and missing jurisdiction metadata.
 */
export function matchesJurisdiction(record, scope = {}, authorityMap = new Map(), locationMap = new Map()) {
  if (!record || typeof record !== 'object') {
    return { matches: false, status: 'missing_jurisdiction', reason: 'Record is missing or invalid.' };
  }

  const targetState = typeof scope.state === 'string' && scope.state.trim() ? scope.state.trim().toLowerCase() : null;
  const targetDistrict = typeof scope.district === 'string' && scope.district.trim() ? scope.district.trim().toLowerCase() : null;
  const targetAuthorityId = typeof scope.authorityId === 'string' && scope.authorityId.trim() ? scope.authorityId.trim() : null;

  const location = record.locationId ? locationMap.get(record.locationId) : null;
  const authority = record.entityType === 'authority'
    ? record
    : ((record.authorityId || record.issuerAuthorityId)
        ? authorityMap.get(record.authorityId || record.issuerAuthorityId)
        : null);

  const recordState = (record.state || location?.state || authority?.state || '').trim();
  const recordDistrict = (record.district || location?.district || '').trim();
  const districtsCovered = Array.isArray(authority?.districtsCovered)
    ? authority.districtsCovered.map((d) => d.trim().toLowerCase())
    : [];

  if (targetState || targetDistrict) {
    if (!recordState && !recordDistrict && districtsCovered.length === 0) {
      return {
        matches: false,
        status: 'missing_jurisdiction',
        reason: 'Record lacks state and district jurisdiction metadata.',
      };
    }
  }

  if (targetState && recordState.toLowerCase() !== targetState) {
    return {
      matches: false,
      status: 'mismatch_state',
      reason: `Record state "${recordState || 'unknown'}" does not match "${scope.state}".`,
    };
  }

  if (targetDistrict) {
    const matchesDirectDistrict = recordDistrict && recordDistrict.toLowerCase() === targetDistrict;
    const matchesCoveredDistrict =
      authority?.jurisdictionScope === 'state'
        ? (districtsCovered.length === 0 || districtsCovered.includes(targetDistrict))
        : districtsCovered.includes(targetDistrict);

    if (!matchesDirectDistrict && !(record.entityType === 'authority' && matchesCoveredDistrict)) {
      return {
        matches: false,
        status: 'mismatch_district',
        reason: `Record district "${recordDistrict || 'unspecified'}" does not match "${scope.district}".`,
      };
    }
  }

  if (targetAuthorityId) {
    const recAuthId = record.entityType === 'authority' ? record.id : (record.authorityId || record.issuerAuthorityId);
    if (recAuthId !== targetAuthorityId) {
      return {
        matches: false,
        status: 'mismatch_authority',
        reason: `Authority "${recAuthId || 'unknown'}" does not match "${targetAuthorityId}".`,
      };
    }
  }

  return { matches: true, status: 'match', reason: 'Jurisdiction matched.' };
}

/**
 * Upgrades legacy v0.9.0 records into normalized v1.0.0 schema while preserving
 * provenance lineage and recording migratedFromVersion.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Cannot migrate non-object record.');
  }
  const version = record.schemaVersion || LEGACY_SCHEMA_VERSION;
  if (version === CURRENT_SCHEMA_VERSION) {
    return { ...record };
  }
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(version)) {
    throw new Error(`Unsupported schemaVersion: ${version}`);
  }

  const normalizedLayer =
    record.dataLayer ||
    (record.layer === 'community' ? DATA_LAYERS.COMMUNITY_SUBMITTED : record.layer) ||
    DATA_LAYERS.OFFICIAL;

  const provenance = record.provenance && typeof record.provenance === 'object'
    ? { ...record.provenance }
    : {
        sourceName: record.sourceName || 'Unspecified Official Issuer',
        sourceUrl: record.sourceUrl || '',
        publishedAt: record.publishedAt || '',
        retrievedAt: record.retrievedAt || '',
        reviewedAt: record.reviewedAt || record.lastVerified || '',
        documentVersion: record.documentVersion || '1.0.0',
        retrievalStatus: record.retrievalStatus || 'current',
        supersededBy: record.supersededBy || null,
        checksumSha256: record.checksumSha256 || null,
        checksumStatus: isValidSha256Hex(record.checksumSha256) ? 'verified' : 'unavailable',
      };

  const migrated = {
    ...record,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    migratedFromVersion: version,
    dataLayer: normalizedLayer,
    provenance,
  };

  if (record.entityType === 'programme') {
    if (migrated.vacantPostsReported === undefined && Number.isInteger(record.vacancies)) {
      migrated.vacantPostsReported = record.vacancies;
    }
    if (!migrated.logicalSeriesId) {
      migrated.logicalSeriesId = record.seriesId || record.id;
    }
    if (!Array.isArray(migrated.archivedHistory)) {
      migrated.archivedHistory = [];
    }
  }

  if (record.entityType === 'document') {
    if (!migrated.issuerAuthorityId && record.authorityId) {
      migrated.issuerAuthorityId = record.authorityId;
    }
    if (!migrated.stageType && record.noticeType) {
      migrated.stageType = record.noticeType;
    }
  }

  // Remove deprecated flat legacy keys after migration.
  delete migrated.layer;
  delete migrated.sourceName;
  delete migrated.sourceUrl;
  delete migrated.lastVerified;
  delete migrated.vacancies;
  delete migrated.seriesId;
  delete migrated.noticeType;

  return migrated;
}

/**
 * Produces deterministic field-level differences between two versions of a record,
 * including nested provenance and reservationBreakdown objects.
 */
export function diffRecordVersions(previousRecord, currentRecord) {
  const prev = previousRecord || {};
  const curr = currentRecord || {};
  const changes = [];
  const nestedObjects = new Set(['provenance', 'reservationBreakdown']);
  const ignoredTopKeys = new Set(['archivedHistory']);

  const allKeys = new Set([...Object.keys(prev), ...Object.keys(curr)]);
  for (const key of Array.from(allKeys).sort()) {
    if (ignoredTopKeys.has(key)) continue;
    const beforeVal = prev[key];
    const afterVal = curr[key];

    if (nestedObjects.has(key) && (typeof beforeVal === 'object' || typeof afterVal === 'object')) {
      const bObj = beforeVal && typeof beforeVal === 'object' ? beforeVal : {};
      const aObj = afterVal && typeof afterVal === 'object' ? afterVal : {};
      const subKeys = new Set([...Object.keys(bObj), ...Object.keys(aObj)]);
      for (const sub of Array.from(subKeys).sort()) {
        if (JSON.stringify(bObj[sub]) !== JSON.stringify(aObj[sub])) {
          changes.push({
            field: `${key}.${sub}`,
            before: bObj[sub] ?? null,
            after: aObj[sub] ?? null,
          });
        }
      }
      continue;
    }

    if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
      changes.push({
        field: key,
        before: beforeVal ?? null,
        after: afterVal ?? null,
      });
    }
  }

  return changes;
}
