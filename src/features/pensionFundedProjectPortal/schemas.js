/**
 * @file schemas.js
 * @description Normalized data models, provenance metadata, distinct data-layer labels,
 * distinct funding-stage semantics (allocated vs released vs utilized), version migration,
 * and deterministic field-level diff utilities for the Public Government Pension Funded
 * Project Disclosure and Outcome Reconciliation Portal (#5627).
 *
 * Out-of-scope guarantees:
 * - No official certification, legal entitlement decision, or automatic government transaction.
 * - Gaps between allocated, released, and utilized amounts are NOT treated as proof of misuse.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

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

export const DATA_LAYER_META = Object.freeze({
  official: Object.freeze({
    id: 'official',
    label: 'Official Record',
    shortLabel: 'Official',
    description:
      'Sourced directly from published government orders, treasury releases, utilization certificates, or audit disclosures on approved HTTPS domains.',
  }),
  derived: Object.freeze({
    id: 'derived',
    label: 'Derived Analysis',
    shortLabel: 'Derived',
    description:
      'Computed locally from linked records (totals, variances, source-health checks, timelines, and contradiction flags). Not an official finding or audit verdict.',
  }),
  community_submitted: Object.freeze({
    id: 'community_submitted',
    label: 'Community Submitted',
    shortLabel: 'Community',
    description:
      'Sanitized public correction tips or sensitive-disclosure flags awaiting editorial review. Never overwrites official records automatically.',
  }),
});

export const FUND_STAGES = Object.freeze({
  ALLOCATED: 'allocated',
  RELEASED: 'released',
  UTILIZED: 'utilized',
});

export const FUND_STAGE_META = Object.freeze({
  allocated: Object.freeze({
    id: 'allocated',
    label: 'Allocated',
    description: 'Administrative approval or budget sanction ceiling committed for the project.',
  }),
  released: Object.freeze({
    id: 'released',
    label: 'Released',
    description: 'Funds actually disbursed by the treasury or pension fund authority in tranches.',
  }),
  utilized: Object.freeze({
    id: 'utilized',
    label: 'Utilized',
    description: 'Expenditure backed by submitted utilization certificates or audited statements.',
  }),
});

export const DOCUMENT_STAGES = Object.freeze([
  'sanction_order',
  'fund_release',
  'milestone_report',
  'utilization_certificate',
  'completion_report',
  'outcome_claim',
  'audit_observation',
  'corrigendum',
]);

export const DOCUMENT_STAGE_ORDER = Object.freeze({
  sanction_order: 1,
  fund_release: 2,
  milestone_report: 3,
  utilization_certificate: 4,
  completion_report: 5,
  outcome_claim: 6,
  audit_observation: 7,
  corrigendum: 8,
});

export const DOCUMENT_STAGE_LABELS = Object.freeze({
  sanction_order: 'Sanction Order / Approval',
  fund_release: 'Fund Release Order',
  milestone_report: 'Milestone Progress Report',
  utilization_certificate: 'Utilization Certificate (UC)',
  completion_report: 'Completion Report',
  outcome_claim: 'Outcome Claim',
  audit_observation: 'Audit / Review Observation',
  corrigendum: 'Corrigendum / Revision',
});

export const AUTHORITY_ROLES = Object.freeze([
  'sanctioning_authority',
  'pension_fund_board',
  'treasury',
  'implementing_agency',
  'audit_body',
]);

export const JURISDICTION_SCOPES = Object.freeze(['national', 'state', 'district', 'municipal']);

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'retrieved',
  'partial',
  'unavailable',
  'pending_verification',
]);

export const CHECKSUM_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'unavailable',
  'mismatch',
]);

export const COMPLETION_STATUSES = Object.freeze([
  'completed',
  'partially_completed',
  'in_progress',
  'stalled',
  'not_started',
  'disputed',
  'unreported',
]);

export const OUTCOME_EVIDENCE_STATUSES = Object.freeze([
  'verified_document',
  'partial_evidence',
  'self_reported',
  'conflicting',
  'missing',
]);

export const PROGRAMME_CATEGORIES = Object.freeze([
  'senior_care_infrastructure',
  'pension_delivery_modernization',
  'pensioner_health_facility',
  'treasury_digitization',
  'accessibility_retrofits',
  'community_welfare_centre',
]);

export const CATEGORY_LABELS = Object.freeze({
  senior_care_infrastructure: 'Senior Care Infrastructure',
  pension_delivery_modernization: 'Pension Delivery Modernization',
  pensioner_health_facility: 'Pensioner Health Facility',
  treasury_digitization: 'Treasury Digitization',
  accessibility_retrofits: 'Accessibility Retrofits',
  community_welfare_centre: 'Community Welfare Centre',
});

export const SOURCE_HEALTH_STATUSES = Object.freeze([
  'healthy',
  'review_due_soon',
  'stale',
  'unavailable',
  'conflicting',
  'missing_provenance',
]);

export const NON_MISUSE_DISCLAIMER =
  'Allocated, released, and utilized amounts are distinct financial stages. Any difference or missing record reflects reporting timing lags, pending utilization certificates, or incomplete disclosure—NOT proof of misuse, irregularity, or fraud.';

export const OUT_OF_SCOPE_DISCLAIMER =
  'This portal is an informational disclosure explorer using illustrative sample records. It provides no official certification, no legal entitlement decision, and no automatic government transaction.';

export const APPROVED_OFFICIAL_DOMAINS = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.edu.in',
  'cag.gov.in',
  'pfrda.org.in',
  'epfindia.gov.in',
  'pensionersportal.gov.in',
]);

export const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
export const SHA256_REGEX = /^[a-f0-9]{64}$/i;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeProvenance(raw = {}) {
  const src = isPlainObject(raw) ? raw : {};
  const checksumRaw =
    typeof src.checksumSha256 === 'string' ? src.checksumSha256.trim().toLowerCase() : null;
  const checksumStatus =
    src.checksumStatus ||
    (checksumRaw && SHA256_REGEX.test(checksumRaw) ? 'verified' : 'unavailable');

  return {
    sourceName: typeof src.sourceName === 'string' ? src.sourceName.trim() : '',
    sourceUrl: typeof src.sourceUrl === 'string' ? src.sourceUrl.trim() : '',
    publishedAt: typeof src.publishedAt === 'string' ? src.publishedAt.trim() : null,
    retrievedAt: typeof src.retrievedAt === 'string' ? src.retrievedAt.trim() : null,
    reviewedAt: typeof src.reviewedAt === 'string' ? src.reviewedAt.trim() : null,
    documentVersion:
      typeof src.documentVersion === 'string' ? src.documentVersion.trim() : '1.0.0',
    retrievalStatus: src.retrievalStatus || 'pending_verification',
    supersededBy: typeof src.supersededBy === 'string' ? src.supersededBy.trim() : null,
    checksumSha256: checksumRaw || null,
    checksumStatus,
    referenceNumber:
      typeof src.referenceNumber === 'string' ? src.referenceNumber.trim() : null,
  };
}

export function normalizeFundValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100) / 100;
}

/**
 * Migrates legacy v0.9.0 flat records to normalized v1.0.0 structure while preserving
 * existing values and marking `migratedFromVersion`.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!isPlainObject(record)) return record;
  const cloned = JSON.parse(JSON.stringify(record));
  const version = cloned.schemaVersion || '0.9.0';

  if (version === SCHEMA_VERSION) {
    if (!cloned.provenance) {
      cloned.provenance = normalizeProvenance({});
    }
    if (!cloned.dataLayer && cloned.layer) {
      cloned.dataLayer = cloned.layer;
      delete cloned.layer;
    }
    return cloned;
  }

  if (version === '0.9.0') {
    const provenance = normalizeProvenance({
      sourceName: cloned.sourceName || cloned.provenance?.sourceName || '',
      sourceUrl: cloned.sourceUrl || cloned.provenance?.sourceUrl || '',
      publishedAt: cloned.publishedAt || cloned.provenance?.publishedAt || null,
      retrievedAt: cloned.retrievedAt || cloned.provenance?.retrievedAt || null,
      reviewedAt: cloned.lastVerifiedAt || cloned.reviewedAt || cloned.provenance?.reviewedAt || null,
      documentVersion: cloned.version || cloned.provenance?.documentVersion || '1.0.0',
      retrievalStatus: cloned.retrievalStatus || cloned.provenance?.retrievalStatus || 'retrieved',
      supersededBy: cloned.supersededBy || cloned.provenance?.supersededBy || null,
      checksumSha256: cloned.checksum || cloned.checksumSha256 || cloned.provenance?.checksumSha256 || null,
      checksumStatus: cloned.checksumStatus || cloned.provenance?.checksumStatus,
      referenceNumber: cloned.referenceNumber || cloned.provenance?.referenceNumber || null,
    });

    const dataLayer = cloned.dataLayer || cloned.layer || DATA_LAYERS.OFFICIAL;
    delete cloned.layer;
    delete cloned.sourceName;
    delete cloned.sourceUrl;
    delete cloned.publishedAt;
    delete cloned.retrievedAt;
    delete cloned.lastVerifiedAt;
    delete cloned.reviewedAt;
    delete cloned.version;
    delete cloned.retrievalStatus;
    delete cloned.supersededBy;
    delete cloned.checksum;
    delete cloned.checksumSha256;
    delete cloned.checksumStatus;
    delete cloned.referenceNumber;

    const migrated = {
      ...cloned,
      schemaVersion: SCHEMA_VERSION,
      migratedFromVersion: '0.9.0',
      dataLayer,
      provenance,
    };

    if (migrated.entityType === 'programme') {
      if (migrated.allocatedAmountLakhs === undefined && migrated.allocatedLakhs !== undefined) {
        migrated.allocatedAmountLakhs = normalizeFundValue(migrated.allocatedLakhs);
        delete migrated.allocatedLakhs;
      }
      if (migrated.releasedAmountLakhs === undefined && migrated.releasedLakhs !== undefined) {
        migrated.releasedAmountLakhs = normalizeFundValue(migrated.releasedLakhs);
        delete migrated.releasedLakhs;
      }
      if (migrated.utilizedAmountLakhs === undefined && migrated.utilizedLakhs !== undefined) {
        migrated.utilizedAmountLakhs = normalizeFundValue(migrated.utilizedLakhs);
        delete migrated.utilizedLakhs;
      }
    }

    return migrated;
  }

  return cloned;
}

const IGNORED_DIFF_KEYS = new Set(['archivedHistory', 'migratedFromVersion']);

function flattenForDiff(obj, prefix = '', out = {}) {
  if (!isPlainObject(obj)) return out;
  Object.keys(obj)
    .sort()
    .forEach((key) => {
      if (IGNORED_DIFF_KEYS.has(key)) return;
      const fullKey = prefix ? `${prefix}.${key}` : key;
      const val = obj[key];
      if (isPlainObject(val)) {
        flattenForDiff(val, fullKey, out);
      } else {
        out[fullKey] = val;
      }
    });
  return out;
}

/**
 * Computes deterministic field-level differences between two record versions.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  const prevFlat = flattenForDiff(previousRecord || {});
  const nextFlat = flattenForDiff(nextRecord || {});
  const allKeys = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(nextFlat)])).sort();
  const changes = [];

  for (const field of allKeys) {
    const before = prevFlat[field] === undefined ? null : prevFlat[field];
    const after = nextFlat[field] === undefined ? null : nextFlat[field];
    const beforeJson = JSON.stringify(before);
    const afterJson = JSON.stringify(after);
    if (beforeJson !== afterJson) {
      changes.push({
        field,
        before,
        after,
      });
    }
  }

  return changes;
}

export function formatInrLakhs(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return 'Not reported';
  }
  const num = Number(amount);
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L`;
}

export function formatInrCroresFromLakhs(amount) {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return 'Not reported';
  }
  const cr = Number(amount) / 100;
  return `₹${cr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
}
