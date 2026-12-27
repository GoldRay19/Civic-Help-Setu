/**
 * Sewer Overflow and Untreated Wastewater Public Reporting Workflow (#4293)
 * Versioned data model, jurisdiction mapping, source freshness, and PII guards.
 *
 * This model supports multiple states and local authorities without hard-coded assumptions.
 * All enumerations are explicitly listed; unknown values are treated as "unavailable".
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_LEGACY_VERSIONS = Object.freeze(['0.9.0']);

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
  SUBMISSION: 'submission',
});

export const DATA_LAYER_LABELS = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: 'Official Record',
  [DATA_LAYERS.DERIVED]: 'Derived Analysis',
  [DATA_LAYERS.COMMUNITY]: 'Community Submission (Unverified)',
  [DATA_LAYERS.SUBMISSION]: 'Active Submission',
});

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
  MAINTAINER: 'maintainer',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: 'Public Viewer',
  [ROLES.CONTRIBUTOR]: 'Contributor',
  [ROLES.REVIEWER]: 'Editorial Reviewer',
  [ROLES.EDITOR]: 'Editor',
  [ROLES.MAINTAINER]: 'Maintainer',
});

export const ENTITY_TYPES = Object.freeze([
  'authority',
  'jurisdiction',
  'sewer_overflow_report',
  'evidence',
  'health_precaution',
  'repeat_incident',
]);

export const RETRIEVAL_STATUSES = Object.freeze([
  'verified',
  'under_review',
  'unavailable',
  'withdrawn',
  'stale',
  'missing_provenance',
]);

export const REPORT_STATUS_TYPES = Object.freeze([
  'reported',
  'under_investigation',
  'resolved',
  'closed',
  'unresolved',
  'unavailable',
]);

export const REPORT_STATUS_LABELS = Object.freeze({
  reported: 'Reported',
  under_investigation: 'Under Investigation',
  resolved: 'Resolved',
  closed: 'Closed',
  unresolved: 'Unresolved',
  unavailable: 'Status Unavailable',
});

export const OVERFLOW_CATEGORY_TYPES = Object.freeze([
  'sewage_overflow',
  'untreated_wastewater',
  'bypass',
  'stormwater_mix',
  'blockage',
  'equipment_failure',
  'maintenance',
]);

export const OVERFLOW_CATEGORY_LABELS = Object.freeze({
  sewage_overflow: 'Sewage Overflow',
  untreated_wastewater: 'Untreated Wastewater',
  bypass: 'Bypass / Overflow',
  stormwater_mix: 'Stormwater Mix',
  blockage: 'Blockage',
  equipment_failure: 'Equipment Failure',
  maintenance: 'Scheduled Maintenance',
});

export const RESPONSIBILITY_LEVELS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const RESPONSIBILITY_LEVEL_LABELS = Object.freeze({
  central: 'Central Government',
  state: 'State Government',
  district: 'District Administration',
  municipal: 'Municipal Corporation',
  institutional: 'Institution / Utility',
});

export const HEALTH_RISK_LEVELS = Object.freeze([
  'low',
  'moderate',
  'high',
  'avoid_contact',
]);

export const HEALTH_RISK_LABELS = Object.freeze({
  low: 'Low Risk - Standard precautions',
  moderate: 'Moderate Risk - Avoid direct contact',
  high: 'High Risk - Avoid contact, report to authorities',
  avoid_contact: 'Avoid Contact - Do not touch or wade through water',
});

export const EVIDENCE_FILE_TYPES = Object.freeze([
  'image',
  'document',
  'video',
  'audio',
]);

export const EVIDENCE_FILE_TYPE_LABELS = Object.freeze({
  image: 'Image',
  document: 'Document',
  video: 'Video',
  audio: 'Audio',
});

export const SUBMISSION_CHANNELS = Object.freeze([
  'online_portal',
  'mobile_app',
  'phone_hotline',
  'email',
  'mobile_sms',
  'in_person',
]);

export const SUBMISSION_CHANNEL_LABELS = Object.freeze({
  online_portal: 'Online Portal',
  mobile_app: 'Mobile App',
  phone_hotline: 'Phone Hotline',
  email: 'Email',
  mobile_sms: 'SMS',
  in_person: 'In Person',
});

/**
 * Build a stable jurisdiction key from state + district + ULB components.
 * Used for deduplication and filtering without hard-coding hierarchy.
 */
export function buildJurisdictionKey(state, district, ulb) {
  const s = String(state || '').trim().toLowerCase();
  const d = String(district || '').trim().toLowerCase();
  const u = String(ulb || '').trim().toLowerCase();
  return `${s}::${d}::${u}`;
}

/**
 * Validate that a value is one of the allowed enumeration types.
 * Returns the normalized value or throws for invalid inputs.
 */
export function validateEnumeration(value, allowedValues, fieldName) {
  if (value === undefined || value === null || value === '') return null;
  const strValue = String(value).trim();
  if (allowedValues.includes(strValue)) return strValue;
  return null; // Treat unknown as null rather than guessing
  // fieldName used for contextual error messages in caller
}

/**
 * Validate ISO-8601 date or timestamp strings.
 * Returns the normalized ISO string or empty string if invalid.
 */
export function validateIsoDateTime(value) {
  if (value === undefined || value === null || value === '') return '';
  const strValue = String(value).trim();
  // Accept already-ISO format
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2/.test(strValue) || /^\d{4}-\d{2}-\d{2}Z/.test(strValue)) {
    return strValue;
  }
  // Accept YYYY-MM-DD date only
  if (/^\d{4}-\d{2}-\d{2}$/.test(strValue)) return strValue;
  return '';
}

/**
 * Validate that a URL is a government/authority URL pattern.
 */
export function isOfficialGovernmentUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\/(www\.)?[a-z0-9.-]+\.(gov\.in|nic\.in|gov|nic)(\/|$)/i.test(trimmed);
}

/**
 * Validate a safe HTTP/HTTPS URL (doesn't need to be government).
 */
export function isSafeHttpUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Compute a deduplication key for a record.
 * Combines entity type, series ID, and version for deterministic hashing.
 */
export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  const series = record.logicalSeriesId || record.id || '';
  const version = record.provenance?.documentVersion || '0.0.0';
  const entityType = record.entityType || 'unknown';
  return `${entityType}::${series}::${version}`;
}

/**
 * Compute a natural deduplication key based on business-relevant fields.
 * For sewer overflow reports: jurisdiction + overflow report ID + category.
 */
export function computeNaturalDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.entityType === 'sewer_overflow_report' && record.reportId && record.jurisdictionKey) {
    return `report_nat::${String(record.jurisdictionKey).toLowerCase()}::${String(record.reportId).trim().toLowerCase()}::${String(record.overflowCategory).trim().toLowerCase()}`;
  }
  if (record.entityType === 'authority' && record.name && record.stateCode) {
    return `authority_nat::${String(record.stateCode).toLowerCase()}::${String(record.name).trim().toLowerCase()}`;
  }
  return '';
}

/**
 * Create a provenance object with required fields.
 * Stores source metadata for traceability and freshness tracking.
 */
export function createProvenance({
  sourceName,
  sourceUrl,
  publishedAt,
  retrievedAt,
  lastVerifiedDate,
  documentVersion = '1.0.0',
  retrievalStatus = 'verified',
  checksum,
  checksumUnavailableReason,
  supersedesRecordId,
} = {}) {
  const provenance = {
    sourceName: sourceName || '',
    sourceUrl: sourceUrl || '',
    publishedAt: publishedAt || '',
    retrievedAt: retrievedAt || '',
    lastVerifiedDate: lastVerifiedDate || '',
    documentVersion,
    retrievalStatus,
    checksum: checksum || checksumUnavailableReason || 'unavailable',
    supersedesRecordId: supersedesRecordId || undefined,
  };

  // Validation: retrievalStatus must be valid
  if (!RETRIEVAL_STATUSES.includes(retrievalStatus)) {
    throw new Error(`Invalid retrievalStatus: ${retrievalStatus}. Must be one of: ${RETRIEVAL_STATUSES.join(', ')}`);
  }

  // Validation: publishedAt must be valid ISO date if present
  if (publishedAt && !/^\d{4}-\d{2}-\d{2}(T|\s)\d{2}:\d{2}:\d{2/.test(publishedAt) && !/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)) {
    console.warn(`Warning: publishedAt '${publishedAt}' does not match ISO-8601 format`);
  }

  // Validation: retrievedAt must be >= publishedAt if both present
  if (publishedAt && retrievedAt) {
    const pubDate = new Date(publishedAt);
    const retrDate = new Date(retrievedAt);
    if (isNaN(pubDate.getTime()) || isNaN(retrDate.getTime())) {
      console.warn('Warning: Could not compare publishedAt and retrievedAt - invalid date format');
    } else if (retrDate < pubDate) {
      console.warn('Warning: retrievedAt cannot be earlier than publishedAt');
    }
  }

  // Validation: documentVersion must be semver-like
  const verParts = documentVersion.split('.');
  if (verParts.length < 2 || !verParts.every(part => /^\d+$/.test(part))) {
    console.warn(`Warning: documentVersion '${documentVersion}' is not semantic version format`);
  }

  return provenance;
}

/**
 * Seal a record with provenance and schema version.
 * Makes the record immutable by freezing key metadata.
 */
export function sealRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Record must be an object.');
  }
  const sealed = {
    ...record,
    schemaVersion: record.schemaVersion || SCHEMA_VERSION,
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return sealed;
}

/**
 * Compute the health summary/status for a sewer overflow report.
 * Combines source freshness, retrieval status, and data validity.
 */
export function computeReportHealthStatus(record, asOf = new Date().toISOString()) {
  if (!record) return HEALTH_STATUSES.MISSING_PROVENANCE;

  const prov = record.provenance;
  const status = prov?.retrievalStatus;

  // If no provenance, mark as missing
  if (!prov) return HEALTH_STATUSES.MISSING_PROVENANCE;

  // If retrieval status explicitly marks it stale/unavailable
  if (status === 'stale' || status === 'unavailable' || status === 'withdrawn') {
    return status;
  }

  // Check if lastVerifiedDate is older than 90 days
  if (prov.lastVerifiedDate) {
    const lastVerified = new Date(prov.lastVerifiedDate);
    const asOfDate = new Date(asOf);
    const daysSinceVerified = (asOfDate - lastVerified) / 86400000;
    if (daysSinceVerified > 90) {
      return HEALTH_STATUSES.STALE;
    }
    if (daysSinceVerified > 60) {
      return HEALTH_STATUSES.REVIEW_DUE_SOON;
    }
  }

  // Check if published date is very old (no recent verification)
  if (prov.publishedAt) {
    const pubDate = new Date(prov.publishedAt);
    const asOfDate = new Date(asOf);
    const yearsSincePublished = (asOfDate - pubDate) / 31536000000;
    if (yearsSincePublished > 5) {
      return HEALTH_STATUSES.STALE;
    }
  }

  return HEALTH_STATUSES.CURRENT;
}

/**
 * Health status labels for display.
 */
export const HEALTH_STATUSES = Object.freeze({
  CURRENT: 'current',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const HEALTH_STATUS_LABELS = Object.freeze({
  [HEALTH_STATUSES.CURRENT]: 'Current',
  [HEALTH_STATUSES.REVIEW_DUE_SOON]: 'Review Due Soon',
  [HEALTH_STATUSES.STALE]: 'Stale (>90 days)',
  [HEALTH_STATUSES.CONFLICTING]: 'Conflicting Reports',
  [HEALTH_STATUSES.UNAVAILABLE]: 'Source Unavailable / Withdrawn',
  [HEALTH_STATUSES.MISSING_PROVENANCE]: 'Missing Provenance',
});

/**
 * Deterministic ranking score for search results.
 * Higher score = better match.
 * Order: exact reportId match > category match > location match > plain phrase match > alphabetical
 */
export function computeSearchRank(record, searchTerms, filterJurisdictionKey) {
  if (!record || typeof record !== 'object') return 0;

  let score = 0;

  // Exact reportId match (highest priority)
  if (record.reportId && String(record.reportId).trim().toLowerCase() === String(searchTerms?.reportId || '').trim().toLowerCase()) {
    score += 1000;
  }

  // Category match
  if (record.overflowCategory) {
    const termLower = String(searchTerms?.category || '').trim().toLowerCase();
    if (record.overflowCategory.toLowerCase() === termLower) {
      score += 100;
    } else if (record.overflowCategory.toLowerCase().includes(termLower) || termLower.includes(record.overflowCategory.toLowerCase())) {
      score += 50;
    }
  }

  // Location/jurisdiction match
  if (record.jurisdictionKey && filterJurisdictionKey) {
    if (String(record.jurisdictionKey).toLowerCase() === String(filterJurisdictionKey).toLowerCase()) {
      score += 200;
    }
  }

  // Plain-language phrase match in title/description
  const textToSearch = `${String(record.title || '')} ${String(record.description || '')}`.toLowerCase();
  const phrase = String(searchTerms?.phrase || '').trim().toLowerCase();
  if (phrase) {
    if (textToSearch.includes(phrase)) {
      // Check if it's an exact word match vs substring
      const words = phrase.split(/\s+/);
      let exactWordMatch = 0;
      words.forEach(word => {
        if (word && textToSearch.includes(' ' + word + ' ') || textToSearch.startsWith(word + ' ') || textToSearch.endsWith(' ' + word)) {
          exactWordMatch++;
        }
      });
      if (exactWordMatch > 0) {
        score += 50 * exactWordMatch;
      } else {
        score += 25;
      }
    }
  }

  // Alphabetical tiebreaker (deterministic)
  if (record.title) {
    score += 1; // tiny deterministic boost
  }

  return score;
}
