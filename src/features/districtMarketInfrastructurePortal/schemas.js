/**
 * @file schemas.js
 * @description Versioned data schemas (v1.0.0) for the Public District Agricultural Market
 * Infrastructure Grant and Completion Verification Portal (#5641).
 *
 * Covers the six required entity types:
 *   authority, service, project, location, document, status
 *
 * Core invariants:
 * - Funding stages and completion evidence stages are strictly separate fields and enums.
 * - Official data (`official`), derived analytics (`derived`), and citizen corrections
 *   (`public_submission`) are strictly separated via `dataLayer`.
 * - Every material claim stores provenance, publication date, retrieval timestamp,
 *   review date, and semantic document version.
 * - Legacy v0.9.0 records migrate cleanly to v1.0.0 via `migrateRecordToCurrentVersion`.
 * - Out-of-scope claims (official accreditation, compliance certification, legal decisions,
 *   automatic government transactions) are explicitly forbidden.
 */

export const CURRENT_SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([LEGACY_SCHEMA_VERSION, CURRENT_SCHEMA_VERSION]);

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

export const DATA_LAYER_LABELS = Object.freeze({
  official: 'Official Record',
  derived: 'Derived Analysis',
  public_submission: 'Public Submission (Unverified)',
});

/**
 * Funding stages track administrative sanction and financial disbursement ONLY.
 * A funding stage NEVER implies tender award, construction completion, or public opening.
 */
export const FUNDING_STAGES = Object.freeze([
  'announced',
  'sanctioned',
  'funds_released',
  'utilized',
  'cancelled',
  'unknown',
]);

export const FUNDING_STAGE_LABELS = Object.freeze({
  announced: 'Announced',
  sanctioned: 'Grant Sanctioned',
  funds_released: 'Funds Released',
  utilized: 'Funds Utilized',
  cancelled: 'Cancelled / Lapsed',
  unknown: 'Unknown',
});

/**
 * Completion stages track physical execution, verification records, and public opening ONLY.
 */
export const COMPLETION_STAGES = Object.freeze([
  'not_started',
  'tender_issued',
  'work_awarded',
  'in_progress',
  'physically_completed',
  'completion_certified',
  'opened_for_public',
  'suspended',
  'unknown',
]);

export const COMPLETION_STAGE_LABELS = Object.freeze({
  not_started: 'Not Started',
  tender_issued: 'Tender Issued',
  work_awarded: 'Work Awarded',
  in_progress: 'Construction In Progress',
  physically_completed: 'Physically Completed',
  completion_certified: 'Completion Record Filed',
  opened_for_public: 'Opened for Public Use',
  suspended: 'Suspended / On Hold',
  unknown: 'Unknown',
});

export const LIFECYCLE_DOCUMENT_TYPES = Object.freeze([
  'grant_order',
  'fund_release_order',
  'tender_document',
  'work_milestone',
  'completion_record',
  'opening_notice',
  'corrigendum',
  'suspension_notice',
]);

export const LIFECYCLE_DOCUMENT_TYPE_LABELS = Object.freeze({
  grant_order: 'Grant Order',
  fund_release_order: 'Fund Release Order',
  tender_document: 'Tender Document',
  work_milestone: 'Work Milestone',
  completion_record: 'Completion Record',
  opening_notice: 'Public Opening Notice',
  corrigendum: 'Corrigendum / Amendment',
  suspension_notice: 'Suspension Notice',
});

/**
 * The five core lifecycle document slots connected in the project lifecycle view.
 * If a slot lacks an available official document, it is surfaced explicitly as `unavailable`.
 */
export const REQUIRED_LIFECYCLE_STAGES = Object.freeze([
  Object.freeze({ key: 'grant_order', label: 'Grant Order', phase: 'funding' }),
  Object.freeze({ key: 'tender_document', label: 'Tender Document', phase: 'procurement' }),
  Object.freeze({ key: 'work_milestone', label: 'Work Milestone', phase: 'execution' }),
  Object.freeze({ key: 'completion_record', label: 'Completion Record', phase: 'completion' }),
  Object.freeze({ key: 'opening_notice', label: 'Official Opening Notice', phase: 'opening' }),
]);

export const SOURCE_HEALTH_STATES = Object.freeze([
  'healthy',
  'review_warning',
  'stale',
  'conflicting',
  'unavailable',
  'missing_provenance',
]);

export const SOURCE_HEALTH_LABELS = Object.freeze({
  healthy: 'Healthy',
  review_warning: 'Review Due Soon',
  stale: 'Stale (>180d)',
  conflicting: 'Conflicting Records',
  unavailable: 'Source Unavailable',
  missing_provenance: 'Missing Provenance',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'available',
  'unavailable',
  'withdrawn',
  'archived',
]);

export const MARKET_FACILITY_TYPES = Object.freeze([
  'apmc_yard',
  'cold_storage',
  'grading_shed',
  'assaying_lab',
  'enam_platform',
  'auction_canopy',
  'rural_haat',
  'warehouse',
]);

export const MARKET_FACILITY_TYPE_LABELS = Object.freeze({
  apmc_yard: 'APMC Market Yard',
  cold_storage: 'Cold Storage / Packhouse',
  grading_shed: 'Grading & Sorting Shed',
  assaying_lab: 'Quality Assaying Lab',
  enam_platform: 'e-NAM Trading Platform',
  auction_canopy: 'Covered Auction Canopy',
  rural_haat: 'Rural Periodic Haat',
  warehouse: 'Produce Storage Warehouse',
});

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'officialAccreditation',
  'complianceCertificate',
  'complianceCertified',
  'legalDecision',
  'legalVerdict',
  'autoTransaction',
  'automatedPayout',
  'governmentApprovalTxId',
  'accreditationGranted',
  'auditPassedCertification',
]);

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'ifscCode',
  'phone',
  'phoneNumber',
  'mobile',
  'email',
  'emailAddress',
  'homeAddress',
  'personalId',
  'password',
  'token',
  'credential',
  'voterId',
  'passportNumber',
  'farmerId',
  'contractorPersonalPhone',
  'contractorPersonalEmail',
  'privateContact',
]);

export const REVIEW_WARNING_DAYS = 120;
export const STALE_THRESHOLD_DAYS = 180;

const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Checks whether a value is a valid semantic version string (MAJOR.MINOR.PATCH).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_PATTERN.test(value.trim());
}

/**
 * Checks whether a value is a valid ISO-8601 date or timestamp.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

/**
 * Checks whether a URL uses HTTPS and points to an official Indian government domain
 * (`.gov.in` or `.nic.in`) without embedded credentials.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isOfficialGovernmentUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:') return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL is a valid HTTPS URL (used for non-official or general reference checks).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

/**
 * Normalizes a provenance object cleanly without mutating the input.
 * @param {Record<string, any>} raw
 * @returns {Record<string, any>}
 */
export function normalizeProvenance(raw = {}) {
  return {
    sourceName: typeof raw.sourceName === 'string' ? raw.sourceName.trim() : '',
    sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl.trim() : '',
    publishedAt: raw.publishedAt ?? null,
    retrievedAt: raw.retrievedAt ?? null,
    reviewedAt: raw.reviewedAt ?? null,
    documentVersion: typeof raw.documentVersion === 'string' ? raw.documentVersion.trim() : '1.0.0',
    retrievalStatus: RETRIEVAL_STATUSES.includes(raw.retrievalStatus) ? raw.retrievalStatus : 'available',
    supersededBy: raw.supersededBy ?? null,
    notes: typeof raw.notes === 'string' ? raw.notes.trim() : '',
  };
}

/**
 * Recursively detects forbidden out-of-scope or PII keys in an object.
 * @param {unknown} obj
 * @param {readonly string[]} forbiddenKeys
 * @param {string} [prefix]
 * @returns {string[]}
 */
export function findForbiddenKeys(obj, forbiddenKeys, prefix = '') {
  if (!obj || typeof obj !== 'object') return [];
  const lowerSet = new Set(forbiddenKeys.map((k) => k.toLowerCase()));
  const found = [];
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      found.push(...findForbiddenKeys(item, forbiddenKeys, `${prefix}[${index}]`));
    });
    return found;
  }
  Object.keys(obj).forEach((key) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (lowerSet.has(key.toLowerCase())) {
      found.push(path);
    } else if (obj[key] && typeof obj[key] === 'object') {
      found.push(...findForbiddenKeys(obj[key], forbiddenKeys, path));
    }
  });
  return found;
}

/**
 * Migrates a legacy v0.9.0 record forward to the current v1.0.0 schema.
 * Records already at v1.0.0 are returned as shallow normalized copies.
 * Throws for unsupported schema versions.
 *
 * v0.9.0 → v1.0.0 changes:
 * - Splits combined `stage` field on `project` into distinct `fundingStage` and `completionStage`.
 * - Wraps flat `sourceName`, `sourceUrl`, `publishedDate`, `fetchedAt`, `checkedDate`, `docVer`
 *   into a structured `provenance` block with normalized ISO fields.
 * - Normalizes `layer` -> `dataLayer` and defaults missing `logicalSeriesId` to `id`.
 * - Records `migratedFromVersion: '0.9.0'`.
 *
 * @param {Record<string, any>} record
 * @returns {Record<string, any>}
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Cannot migrate non-object record.');
  }
  const version = record.schemaVersion || LEGACY_SCHEMA_VERSION;
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(version)) {
    throw new Error(`Unsupported schema version "${version}". Supported: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')}.`);
  }
  if (version === CURRENT_SCHEMA_VERSION) {
    return {
      ...record,
      logicalSeriesId: record.logicalSeriesId || record.id,
      provenance: normalizeProvenance(record.provenance),
    };
  }

  // Upgrade from 0.9.0 -> 1.0.0
  const legacyStage = typeof record.stage === 'string' ? record.stage : '';
  const fundingStage = record.fundingStage
    || (FUNDING_STAGES.includes(legacyStage) ? legacyStage : 'unknown');
  const completionStage = record.completionStage
    || (COMPLETION_STAGES.includes(legacyStage) ? legacyStage : 'unknown');

  const migrated = {
    ...record,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    migratedFromVersion: LEGACY_SCHEMA_VERSION,
    logicalSeriesId: record.logicalSeriesId || record.id,
    dataLayer: DATA_LAYERS.includes(record.dataLayer)
      ? record.dataLayer
      : (DATA_LAYERS.includes(record.layer) ? record.layer : 'official'),
    provenance: normalizeProvenance({
      sourceName: record.provenance?.sourceName || record.sourceName || '',
      sourceUrl: record.provenance?.sourceUrl || record.sourceUrl || '',
      publishedAt: record.provenance?.publishedAt || record.publishedDate || null,
      retrievedAt: record.provenance?.retrievedAt || record.fetchedAt || null,
      reviewedAt: record.provenance?.reviewedAt || record.checkedDate || null,
      documentVersion: record.provenance?.documentVersion || record.docVer || '1.0.0',
      retrievalStatus: record.provenance?.retrievalStatus || record.retrievalStatus || 'available',
      supersededBy: record.provenance?.supersededBy || record.supersededBy || null,
      notes: record.provenance?.notes || '',
    }),
  };

  if (record.entityType === 'project') {
    migrated.fundingStage = fundingStage;
    migrated.completionStage = completionStage;
    if (!Array.isArray(migrated.supportingDocumentIds)) {
      migrated.supportingDocumentIds = Array.isArray(record.documentIds) ? [...record.documentIds] : [];
    }
    if (!Array.isArray(migrated.authorityIds)) {
      migrated.authorityIds = record.authorityId ? [record.authorityId] : [];
    }
  }

  delete migrated.layer;
  delete migrated.stage;
  delete migrated.sourceName;
  delete migrated.sourceUrl;
  delete migrated.publishedDate;
  delete migrated.fetchedAt;
  delete migrated.checkedDate;
  delete migrated.docVer;

  return migrated;
}

const IGNORED_DIFF_KEYS = new Set(['archivedHistory', 'migratedFromVersion']);

function valuesEqual(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a === undefined || b === undefined) return false;
  if (typeof a === 'object' && typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return false;
}

/**
 * Computes field-level changes between two versions of the same logical record,
 * including nested `provenance.*` properties.
 *
 * @param {Record<string, any>} previousRecord
 * @param {Record<string, any>} nextRecord
 * @returns {Array<{ field: string, before: any, after: any, changeType: 'added'|'removed'|'modified' }>}
 */
export function diffRecordVersions(previousRecord = {}, nextRecord = {}) {
  const prev = previousRecord || {};
  const next = nextRecord || {};
  const diffs = [];
  const allKeys = new Set([...Object.keys(prev), ...Object.keys(next)]);

  const sortedKeys = Array.from(allKeys).sort((a, b) => a.localeCompare(b));
  for (const key of sortedKeys) {
    if (IGNORED_DIFF_KEYS.has(key)) continue;
    if (key === 'provenance') {
      const pBefore = prev.provenance && typeof prev.provenance === 'object' ? prev.provenance : {};
      const pAfter = next.provenance && typeof next.provenance === 'object' ? next.provenance : {};
      const provKeys = Array.from(new Set([...Object.keys(pBefore), ...Object.keys(pAfter)])).sort();
      for (const pk of provKeys) {
        const beforeVal = pBefore[pk];
        const afterVal = pAfter[pk];
        if (!valuesEqual(beforeVal, afterVal)) {
          diffs.push({
            field: `provenance.${pk}`,
            before: beforeVal ?? null,
            after: afterVal ?? null,
            changeType: beforeVal === undefined ? 'added' : afterVal === undefined ? 'removed' : 'modified',
          });
        }
      }
      continue;
    }

    const beforeVal = prev[key];
    const afterVal = next[key];
    if (!valuesEqual(beforeVal, afterVal)) {
      diffs.push({
        field: key,
        before: beforeVal ?? null,
        after: afterVal ?? null,
        changeType: beforeVal === undefined ? 'added' : afterVal === undefined ? 'removed' : 'modified',
      });
    }
  }

  return diffs;
}

/**
 * Computes whether a project's funding stage is ahead of its completion evidence
 * (e.g., grant sanctioned or funds released without completion record or opening notice).
 * This is a derived analytical signal — never an official finding or certification.
 *
 * @param {Record<string, any>} project
 * @returns {{ hasGap: boolean, summary: string }}
 */
export function assessFundingCompletionGap(project) {
  if (!project || typeof project !== 'object') {
    return { hasGap: false, summary: 'Project data unavailable.' };
  }
  const funding = project.fundingStage || 'unknown';
  const completion = project.completionStage || 'unknown';
  const funded = ['sanctioned', 'funds_released', 'utilized'].includes(funding);
  const completedOrOpen = ['physically_completed', 'completion_certified', 'opened_for_public'].includes(completion);

  if (funding === 'cancelled' && !completedOrOpen) {
    return {
      hasGap: false,
      summary: 'Grant cancelled/lapsed; no public opening record expected unless superseded.',
    };
  }
  if (funded && !completedOrOpen) {
    return {
      hasGap: true,
      summary: `Funding is "${FUNDING_STAGE_LABELS[funding] || funding}" while completion evidence is "${COMPLETION_STAGE_LABELS[completion] || completion}". Sanction or release does not prove completion or public opening.`,
    };
  }
  if (!funded && completedOrOpen) {
    return {
      hasGap: true,
      summary: `Completion evidence is "${COMPLETION_STAGE_LABELS[completion] || completion}" while funding stage is "${FUNDING_STAGE_LABELS[funding] || funding}". Verify linked grant order.`,
    };
  }
  return {
    hasGap: false,
    summary: `Funding ("${FUNDING_STAGE_LABELS[funding] || funding}") and completion ("${COMPLETION_STAGE_LABELS[completion] || completion}") stages are separately linked to available records.`,
  };
}

/**
 * Factory helper to produce a clean `derived` entity notice without mutating official data.
 * @param {Record<string, any>} fields
 * @returns {Record<string, any>}
 */
export function createDerivedRecord(fields) {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dataLayer: 'derived',
    isOfficialFinding: false,
    ...fields,
  };
}
