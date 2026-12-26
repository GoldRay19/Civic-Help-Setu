/**
 * Versioned domain schemas for Public District Library Collection Development
 * and Acquisition Disclosure Explorer (#5643).
 *
 * Schema v1.0.0 with forward migration support from v0.9.0.
 * Strictly separates official records, derived information, and public submissions.
 * Zero personal reading history or patron-level borrowing data is permitted.
 */

export const CURRENT_SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([
  ...SUPPORTED_LEGACY_VERSIONS,
  CURRENT_SCHEMA_VERSION,
]);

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

export const HEALTH_STATUSES = Object.freeze([
  'healthy',
  'review_warning',
  'stale',
  'conflicting',
  'unavailable',
  'missing_provenance',
]);

export const DOCUMENT_CATEGORIES = Object.freeze([
  'collection_policy',
  'acquisition_notice',
  'approved_budget',
  'catalogue_update',
  'procurement_circular',
  'amendment_corrigendum',
  'annual_report',
]);

export const ACQUISITION_DECISION_STATUSES = Object.freeze([
  'policy_active',
  'notice_open',
  'budget_approved',
  'acquisition_sanctioned',
  'catalogue_published',
  'deferred',
  'superseded',
  'withdrawn',
]);

export const SUGGESTION_TRACK_STATUSES = Object.freeze([
  'user_suggestion_received',
  'preliminary_triage',
  'forwarded_to_committee',
  'not_a_decision',
]);

export const OUT_OF_SCOPE_CLAIMS = Object.freeze([
  'officialAccreditation',
  'complianceCertification',
  'legalDecision',
  'automaticGovernmentTransaction',
  'accreditationStatus',
  'bindingLegalRuling',
]);

export const FORBIDDEN_PATRON_KEYS = Object.freeze([
  'readingHistory',
  'borrowedBooks',
  'borrowerHistory',
  'checkoutHistory',
  'loanHistory',
  'patronId',
  'patronName',
  'libraryCardNumber',
  'membershipNumber',
  'readerEmail',
  'readerPhone',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'email',
  'phone',
  'mobile',
  'homeAddress',
  'dateOfBirth',
  'password',
  'authToken',
  'apiKey',
  'sessionToken',
  'searchHistory',
  'readingPreferences',
]);

export const SOURCE_FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  warningAfterDays: 120,
  staleAfterDays: 180,
});

export const ENTITY_REQUIRED_FIELDS = Object.freeze({
  authority: ['id', 'entityType', 'name', 'level', 'jurisdiction', 'officialPortalUrl', 'grievanceChannel'],
  service: ['id', 'entityType', 'name', 'authorityId', 'disclosureCategory', 'slaDescription', 'escalationOffice'],
  project: [
    'id',
    'entityType',
    'logicalSeriesId',
    'title',
    'authorityId',
    'locationId',
    'fiscalYear',
    'decisionStatus',
    'approvedBudgetInr',
    'isUserSuggestion',
  ],
  location: ['id', 'entityType', 'name', 'district', 'state', 'authorityId', 'facilityScope', 'opacCatalogueUrl'],
  document: [
    'id',
    'entityType',
    'logicalSeriesId',
    'title',
    'category',
    'authorityId',
    'locationId',
    'fiscalYear',
    'summary',
    'availabilityStatus',
  ],
  status: [
    'id',
    'entityType',
    'projectId',
    'locationId',
    'decisionStatus',
    'sourceHealth',
    'supportingDocumentIds',
    'isOfficialDecision',
    'statementSummary',
  ],
});

const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/;

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value.trim());
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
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
 * Recursively finds any forbidden patron/reading-history or out-of-scope keys.
 */
export function findDisallowedKeys(obj, prefix = '') {
  const findings = {
    patronKeys: [],
    outOfScopeKeys: [],
  };
  if (!obj || typeof obj !== 'object') return findings;

  const patronSet = new Set(FORBIDDEN_PATRON_KEYS.map((k) => k.toLowerCase()));
  const scopeSet = new Set(OUT_OF_SCOPE_CLAIMS.map((k) => k.toLowerCase()));

  const walk = (node, path) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    Object.keys(node).forEach((key) => {
      const fullPath = path ? `${path}.${key}` : key;
      const lower = key.toLowerCase();
      if (patronSet.has(lower)) {
        findings.patronKeys.push(fullPath);
      }
      if (scopeSet.has(lower)) {
        findings.outOfScopeKeys.push(fullPath);
      }
      walk(node[key], fullPath);
    });
  };

  walk(obj, prefix);
  return findings;
}

/**
 * Normalizes a provenance block for consistent schema storage.
 */
export function createProvenance({
  sourceName = '',
  sourceUrl = '',
  publishedAt = '',
  retrievedAt = '',
  reviewedAt = '',
  documentVersion = '1.0.0',
  checksum = '',
  archiveNote = '',
} = {}) {
  return {
    sourceName: String(sourceName).trim(),
    sourceUrl: String(sourceUrl).trim(),
    publishedAt: String(publishedAt).trim(),
    retrievedAt: String(retrievedAt).trim(),
    reviewedAt: String(reviewedAt).trim(),
    documentVersion: String(documentVersion).trim(),
    checksum: String(checksum).trim(),
    archiveNote: String(archiveNote).trim(),
  };
}

/**
 * Upgrades legacy v0.9.0 records cleanly into v1.0.0 without dropping provenance
 * or altering original historical metadata.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new TypeError('Record must be a non-null object.');
  }
  const version = record.schemaVersion || '0.9.0';
  if (version === CURRENT_SCHEMA_VERSION) {
    return {
      ...record,
      provenance: createProvenance(record.provenance),
    };
  }
  if (!SUPPORTED_LEGACY_VERSIONS.includes(version)) {
    throw new RangeError(`Unsupported schema version: ${version}`);
  }

  // Legacy v0.9.0 mapped flat fields (source, url, pubDate, fetchedAt, docRev, layer)
  const legacyProv = record.provenance || {};
  const provenance = createProvenance({
    sourceName: legacyProv.sourceName || record.source || record.sourceLabel || '',
    sourceUrl: legacyProv.sourceUrl || record.url || record.sourceLink || '',
    publishedAt: legacyProv.publishedAt || record.pubDate || record.publishedDate || '',
    retrievedAt: legacyProv.retrievedAt || record.fetchedAt || record.capturedAt || '',
    reviewedAt: legacyProv.reviewedAt || record.lastReviewed || record.pubDate || '',
    documentVersion: legacyProv.documentVersion || record.docRev || '1.0.0',
    checksum: legacyProv.checksum || '',
    archiveNote: legacyProv.archiveNote || 'Migrated from schema v0.9.0',
  });

  const normalized = {
    ...record,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    migratedFromVersion: version,
    dataLayer: DATA_LAYERS.includes(record.dataLayer)
      ? record.dataLayer
      : record.layer === 'suggestion'
        ? 'public_submission'
        : record.layer === 'computed'
          ? 'derived'
          : 'official',
    provenance,
  };

  if (normalized.entityType === 'project') {
    normalized.logicalSeriesId = normalized.logicalSeriesId || normalized.seriesId || normalized.id;
    normalized.decisionStatus = normalized.decisionStatus || normalized.status || 'policy_active';
    normalized.approvedBudgetInr =
      typeof normalized.approvedBudgetInr === 'number'
        ? normalized.approvedBudgetInr
        : Number(normalized.budgetInr || 0);
    normalized.isUserSuggestion = Boolean(normalized.isUserSuggestion);
  }

  if (normalized.entityType === 'location') {
    normalized.facilityScope = normalized.facilityScope || 'public_district_library';
    normalized.opacCatalogueUrl = normalized.opacCatalogueUrl || '';
  }

  if (normalized.entityType === 'document') {
    normalized.logicalSeriesId = normalized.logicalSeriesId || normalized.seriesId || normalized.id;
    normalized.availabilityStatus = normalized.availabilityStatus || 'available';
  }

  if (normalized.entityType === 'status') {
    normalized.supportingDocumentIds = Array.isArray(normalized.supportingDocumentIds)
      ? normalized.supportingDocumentIds
      : Array.isArray(normalized.documentIds)
        ? normalized.documentIds
        : [];
    normalized.isOfficialDecision =
      typeof normalized.isOfficialDecision === 'boolean'
        ? normalized.isOfficialDecision
        : normalized.dataLayer === 'official';
  }

  return normalized;
}

const IGNORED_DIFF_KEYS = new Set(['migratedFromVersion', 'archivedHistory']);

function valuesEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, idx) => valuesEqual(item, b[idx]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a).sort();
    const keysB = Object.keys(b).sort();
    if (!valuesEqual(keysA, keysB)) return false;
    return keysA.every((k) => valuesEqual(a[k], b[k]));
  }
  return false;
}

/**
 * Computes field-level changes (including nested provenance.*) between two
 * revisions of the same record.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  const prev = previousRecord && typeof previousRecord === 'object' ? previousRecord : {};
  const next = nextRecord && typeof nextRecord === 'object' ? nextRecord : {};
  const changes = [];

  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  keys.forEach((key) => {
    if (IGNORED_DIFF_KEYS.has(key)) return;
    if (key === 'provenance') {
      const pPrev = prev.provenance || {};
      const pNext = next.provenance || {};
      const pKeys = new Set([...Object.keys(pPrev), ...Object.keys(pNext)]);
      pKeys.forEach((pk) => {
        if (!valuesEqual(pPrev[pk], pNext[pk])) {
          changes.push({
            field: `provenance.${pk}`,
            before: pPrev[pk] ?? null,
            after: pNext[pk] ?? null,
          });
        }
      });
      return;
    }
    if (!valuesEqual(prev[key], next[key])) {
      changes.push({
        field: key,
        before: prev[key] ?? null,
        after: next[key] ?? null,
      });
    }
  });

  changes.sort((a, b) => a.field.localeCompare(b.field));
  return {
    recordId: next.id || prev.id || '',
    previousVersion: prev.provenance?.documentVersion || prev.schemaVersion || 'unknown',
    nextVersion: next.provenance?.documentVersion || next.schemaVersion || 'unknown',
    hasChanges: changes.length > 0,
    changeCount: changes.length,
    changes,
  };
}

/**
 * Builds an unverified derived analytical notice object.
 */
export function createDerivedNotice({
  id,
  title,
  summary,
  sourceRecordIds = [],
  severity = 'info',
  computedAt,
  derivationRule = '',
}) {
  return {
    id,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dataLayer: 'derived',
    isOfficialDecision: false,
    title,
    summary,
    sourceRecordIds: [...sourceRecordIds],
    severity,
    computedAt: computedAt || new Date().toISOString(),
    derivationRule,
  };
}
