/**
 * @file schemas.js
 * @description Normalized, versioned data models (v1.0.0) with forward migration (v0.9.0 -> v1.0.0)
 * and deterministic version diffing for the Public Government Industrial Estate Common Utility
 * Service and Maintenance Accountability Map (#5632).
 *
 * Out-of-scope guarantees:
 * - Zero official certification, legal entitlement decision, or automatic government transaction.
 * - Zero private business, tenant, plot-allottee, or personal contact data collection.
 */

export const SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([LEGACY_SCHEMA_VERSION, SCHEMA_VERSION]);

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'asset',
  'document',
  'location',
  'reportingPeriod',
]);

export const ENTITY_TYPE_ALIASES = Object.freeze({
  agency: 'authority',
  programme: 'asset',
  program: 'asset',
  utilityAsset: 'asset',
  utility_asset: 'asset',
  doc: 'document',
  contract: 'document',
  outage: 'document',
  estate: 'location',
  zone: 'location',
  reporting_period: 'reportingPeriod',
  period: 'reportingPeriod',
});

export const DATA_LAYERS = Object.freeze([
  'official',
  'derived',
  'community_submitted',
]);

export const DATA_LAYER_META = Object.freeze({
  official: {
    id: 'official',
    label: 'Official',
    badgeText: '[OFFICIAL]',
    description:
      'Government-issued circular, contract summary, outage notice, or charter citing an HTTPS .gov.in/.nic.in source with retrieval timestamp and checksum.',
    isOfficialFinding: true,
  },
  derived: {
    id: 'derived',
    label: 'Derived',
    badgeText: '[DERIVED]',
    description:
      'System-computed comparison, timeline, SLA summary, version diff, conflict flag, or source-health indicator built from official records. Not an official finding.',
    isOfficialFinding: false,
  },
  community_submitted: {
    id: 'community_submitted',
    label: 'Community-Submitted',
    badgeText: '[COMMUNITY]',
    description:
      'Sanitized correction, outage observation, contradiction report, or sensitive-disclosure flag submitted for editorial review. Unverified until confirmed by an official source.',
    isOfficialFinding: false,
  },
});

export const UTILITY_CATEGORIES = Object.freeze([
  'roads',
  'drainage',
  'lighting',
  'water',
  'common_facilities',
  'power_distribution',
  'waste_cetp',
  'fire_safety',
]);

export const UTILITY_CATEGORY_LABELS = Object.freeze({
  roads: 'Shared Roads & Culverts',
  drainage: 'Stormwater & Drainage',
  lighting: 'Street & Corridor Lighting',
  water: 'Industrial Water Supply',
  common_facilities: 'Common Facilities & Amenity Blocks',
  power_distribution: 'Common Feeder & Substation',
  waste_cetp: 'CETP & Common Effluent / Waste',
  fire_safety: 'Shared Fire Hydrant & Station',
});

export const SERVICE_STATUSES = Object.freeze([
  'operational',
  'planned_outage',
  'active_interruption',
  'degraded',
  'unknown_stale',
]);

export const SERVICE_STATUS_LABELS = Object.freeze({
  operational: 'Operational',
  planned_outage: 'Planned Outage',
  active_interruption: 'Active Interruption',
  degraded: 'Degraded Service',
  unknown_stale: 'Status Missing / Stale',
});

export const DOCUMENT_TYPES = Object.freeze([
  'responsibility_order',
  'maintenance_contract',
  'outage_notice',
  'complaint_charter',
  'tariff_circular',
  'corrigendum',
  'withdrawal_notice',
]);

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  responsibility_order: 'Responsibility Order',
  maintenance_contract: 'Maintenance Contract',
  outage_notice: 'Outage / Interruption Notice',
  complaint_charter: 'Complaint Route & SLA Charter',
  tariff_circular: 'Common Maintenance Charge Circular',
  corrigendum: 'Corrigendum / Amendment',
  withdrawal_notice: 'Withdrawal / Cancellation Notice',
});

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'archived',
  'unavailable',
  'withdrawn',
  'pending',
]);

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'estate',
]);

export const SOURCE_HEALTH_STATUSES = Object.freeze([
  'healthy',
  'review_due_soon',
  'stale',
  'unavailable',
  'conflicting',
  'missing_provenance',
  'checksum_mismatch',
]);

export const CONFLICT_FIELDS = Object.freeze([
  'managingAuthorityId',
  'slaHours',
  'expectedRestorationAt',
  'contractEndDate',
]);

/**
 * Keys forbidden on any ingested record or export to guarantee zero private
 * business data, PII, or out-of-scope determinations.
 */
export const FORBIDDEN_PRIVATE_BUSINESS_KEYS = Object.freeze([
  'gstin',
  'cin',
  'pan',
  'tan',
  'udyamNumber',
  'udyam_number',
  'aadhaar',
  'aadhaarNumber',
  'tenantName',
  'tenant_name',
  'businessName',
  'business_name',
  'companyName',
  'company_name',
  'ownerName',
  'owner_name',
  'proprietorName',
  'plotAllottee',
  'plot_allottee',
  'privatePlotNo',
  'private_plot_no',
  'unitNumber',
  'unit_number',
  'factoryAddress',
  'factory_address',
  'factoryLicenseNo',
  'factory_license_no',
  'turnoverInr',
  'turnover_inr',
  'leaseAmountInr',
  'rentAmount',
  'tradeSecret',
  'employeeList',
  'contactEmail',
  'email',
  'phone',
  'mobile',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upiId',
]);

export const FORBIDDEN_OUT_OF_SCOPE_KEYS = Object.freeze([
  'officialCertification',
  'certificationStatus',
  'legalEntitlement',
  'entitlementDecision',
  'autoSubmit',
  'governmentTransactionId',
  'paymentReceipt',
  'complianceScore',
  'businessCreditRating',
  'penaltyOrder',
]);

export const FORBIDDEN_KEYS = Object.freeze([
  ...FORBIDDEN_PRIVATE_BUSINESS_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS,
]);

export const OFFICIAL_SOURCE_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
]);

export const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/;
export const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidIsoDateOrTimestamp(value) {
  if (typeof value !== 'string') return false;
  if (ISO_DATE_REGEX.test(value)) return isValidIsoDate(value);
  if (!ISO_DATETIME_REGEX.test(value)) return false;
  const datePart = value.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function parseComparableTime(value) {
  if (!value || typeof value !== 'string') return null;
  if (ISO_DATE_REGEX.test(value)) {
    return isValidIsoDate(value) ? Date.parse(`${value}T00:00:00Z`) : null;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function compareSemver(a, b) {
  if (!SEMVER_REGEX.test(String(a || '')) || !SEMVER_REGEX.test(String(b || ''))) {
    return 0;
  }
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function isOfficialGovUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return OFFICIAL_SOURCE_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );
}

export function normalizeEntityType(rawType) {
  if (!rawType || typeof rawType !== 'string') return '';
  if (ENTITY_TYPES.includes(rawType)) return rawType;
  return ENTITY_TYPE_ALIASES[rawType] || rawType;
}

export function normalizeProvenance(raw = {}) {
  return {
    sourceName: typeof raw.sourceName === 'string' ? raw.sourceName.trim() : '',
    sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl.trim() : '',
    publishedAt: typeof raw.publishedAt === 'string' ? raw.publishedAt.trim() : '',
    retrievedAt: typeof raw.retrievedAt === 'string' ? raw.retrievedAt.trim() : '',
    lastVerifiedAt: typeof raw.lastVerifiedAt === 'string' ? raw.lastVerifiedAt.trim() : '',
    documentVersion: typeof raw.documentVersion === 'string' ? raw.documentVersion.trim() : '1.0.0',
    retrievalStatus: RETRIEVAL_STATUSES.includes(raw.retrievalStatus) ? raw.retrievalStatus : 'pending',
    checksumSha256: typeof raw.checksumSha256 === 'string' ? raw.checksumSha256.trim().toLowerCase() : '',
    supersededBy: typeof raw.supersededBy === 'string' && raw.supersededBy.trim() ? raw.supersededBy.trim() : null,
  };
}

/**
 * Migrates legacy v0.9.0 records (flat provenance fields, legacy `layer`, aliased entity types)
 * into normalized v1.0.0 records without mutating the input object.
 */
export function migrateRecordToCurrentVersion(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('Record must be a non-null plain object');
  }

  const incomingVersion = record.schemaVersion || LEGACY_SCHEMA_VERSION;
  const entityType = normalizeEntityType(record.entityType || record.type);
  const dataLayer = DATA_LAYERS.includes(record.dataLayer)
    ? record.dataLayer
    : DATA_LAYERS.includes(record.layer)
      ? record.layer
      : 'official';

  const provenanceInput = record.provenance && typeof record.provenance === 'object'
    ? record.provenance
    : {
        sourceName: record.sourceName || record.source || '',
        sourceUrl: record.sourceUrl || record.url || '',
        publishedAt: record.publishedAt || record.issuedAt || '',
        retrievedAt: record.retrievedAt || record.fetchedAt || '',
        lastVerifiedAt: record.lastVerifiedAt || record.verifiedAt || '',
        documentVersion: record.documentVersion || record.version || '1.0.0',
        retrievalStatus: record.retrievalStatus || record.status || 'verified',
        checksumSha256: record.checksumSha256 || record.checksum || '',
        supersededBy: record.supersededBy || null,
      };

  const base = {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    entityType,
    dataLayer,
    provenance: normalizeProvenance(provenanceInput),
  };

  // Strip legacy top-level duplicates after lifting into normalized fields
  delete base.type;
  delete base.layer;
  delete base.sourceName;
  delete base.source;
  delete base.sourceUrl;
  delete base.url;
  delete base.publishedAt;
  delete base.issuedAt;
  delete base.retrievedAt;
  delete base.fetchedAt;
  delete base.lastVerifiedAt;
  delete base.verifiedAt;
  delete base.documentVersion;
  delete base.version;
  delete base.retrievalStatus;
  delete base.checksumSha256;
  delete base.checksum;
  delete base.supersededBy;

  if (incomingVersion !== SCHEMA_VERSION) {
    base.migratedFromVersion = incomingVersion;
  }

  if (entityType === 'asset') {
    base.outageNoticeIds = Array.isArray(base.outageNoticeIds) ? [...base.outageNoticeIds] : [];
    base.reportingPeriodIds = Array.isArray(base.reportingPeriodIds) ? [...base.reportingPeriodIds] : [];
    if (!base.statusUpdatedAt && base.serviceStatusUpdatedAt) {
      base.statusUpdatedAt = base.serviceStatusUpdatedAt;
      delete base.serviceStatusUpdatedAt;
    }
  }

  if (entityType === 'document') {
    base.archivedHistory = Array.isArray(base.archivedHistory) ? [...base.archivedHistory] : [];
    base.assetIds = Array.isArray(base.assetIds) ? [...base.assetIds] : [];
    base.reportingPeriodIds = Array.isArray(base.reportingPeriodIds) ? [...base.reportingPeriodIds] : [];
  }

  return base;
}

function flattenForDiff(obj, prefix = '', out = {}) {
  if (obj === null || obj === undefined) {
    if (prefix) out[prefix] = obj;
    return out;
  }
  if (Array.isArray(obj)) {
    out[prefix] = JSON.stringify(obj);
    return out;
  }
  if (typeof obj !== 'object') {
    out[prefix] = obj;
    return out;
  }
  const keys = Object.keys(obj).sort();
  for (const key of keys) {
    if (key === 'archivedHistory') continue;
    const nextPath = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      (key === 'provenance' || key === 'contractSummary' || key === 'outageSummary' || key === 'complaintRoute')
    ) {
      flattenForDiff(value, nextPath, out);
    } else if (Array.isArray(value)) {
      out[nextPath] = JSON.stringify(value);
    } else if (typeof value === 'object' && value !== null) {
      flattenForDiff(value, nextPath, out);
    } else {
      out[nextPath] = value;
    }
  }
  return out;
}

/**
 * Produces deterministic, field-level diffs sorted by path between two record versions.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  const prevFlat = flattenForDiff(previousRecord || {});
  const nextFlat = flattenForDiff(nextRecord || {});
  const allPaths = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(nextFlat)])).sort();

  const changes = [];
  for (const field of allPaths) {
    const hasPrev = Object.prototype.hasOwnProperty.call(prevFlat, field);
    const hasNext = Object.prototype.hasOwnProperty.call(nextFlat, field);
    if (!hasPrev && hasNext) {
      changes.push({ field, changeType: 'added', before: undefined, after: nextFlat[field] });
    } else if (hasPrev && !hasNext) {
      changes.push({ field, changeType: 'removed', before: prevFlat[field], after: undefined });
    } else if (prevFlat[field] !== nextFlat[field]) {
      changes.push({ field, changeType: 'modified', before: prevFlat[field], after: nextFlat[field] });
    }
  }
  return changes;
}
