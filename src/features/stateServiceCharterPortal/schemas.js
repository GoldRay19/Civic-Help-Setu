/**
 * @file schemas.js
 * @description Versioned schemas (v1.0.0) for the Public State Government Service Charter
 * Revision and Department Compliance Disclosure Portal (#5646).
 *
 * Covers the six required entities:
 *   1. authority
 *   2. service
 *   3. project
 *   4. location
 *   5. document
 *   6. status
 *
 * Enforces strict separation between official source data, derived information, and
 * public submissions, and explicitly forbids inferred compliance scores, ratings,
 * accreditation, or legal determinations.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-25';
export const STALE_REVIEW_MAX_DAYS = 180;
export const WARNING_REVIEW_DAYS = 120;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  SERVICE: 'service',
  PROJECT: 'project',
  LOCATION: 'location',
  DOCUMENT: 'document',
  STATUS: 'status',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  PUBLIC_SUBMISSION: 'public_submission',
});

export const DATA_LAYER_LABELS = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: 'Official Source Record',
  [DATA_LAYERS.DERIVED]: 'Derived Index / Comparison',
  [DATA_LAYERS.PUBLIC_SUBMISSION]: 'Public Submission (Unverified)',
});

export const RECORD_STATUS_CODES = Object.freeze({
  ACTIVE: 'active',
  SUPERSEDED: 'superseded',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  DRAFT: 'draft',
  UNDER_REVIEW: 'under_review',
  ARCHIVED: 'archived',
});

export const HEALTH_STATES = Object.freeze({
  HEALTHY: 'healthy',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const LEGAL_FORCE_TYPES = Object.freeze({
  STATUTORY_RTPS_GUARANTEE: 'statutory_rtps_guarantee',
  ADMINISTRATIVE_CHARTER_TARGET: 'administrative_charter_target',
  MIXED_COVERAGE: 'mixed_coverage',
  UNVERIFIED: 'unverified',
});

export const LEGAL_FORCE_LABELS = Object.freeze({
  [LEGAL_FORCE_TYPES.STATUTORY_RTPS_GUARANTEE]: 'Statutory Guarantee (Notified RTPS/PSG Act Schedule)',
  [LEGAL_FORCE_TYPES.ADMINISTRATIVE_CHARTER_TARGET]: 'Administrative Charter Target (Non-Statutory)',
  [LEGAL_FORCE_TYPES.MIXED_COVERAGE]: 'Mixed (Statutory Only for Notified Services)',
  [LEGAL_FORCE_TYPES.UNVERIFIED]: 'Unverified Legal Basis',
});

export const DOCUMENT_KINDS = Object.freeze({
  SERVICE_CHARTER: 'service_charter',
  REVISION_NOTICE: 'revision_notice',
  GOVERNMENT_ORDER: 'government_order',
  COMPLIANCE_DISCLOSURE: 'compliance_disclosure',
  PORTAL_NOTICE: 'portal_notice',
});

export const CORRECTION_STATUSES = Object.freeze({
  PENDING_TRIAGE: 'pending_triage',
  UNDER_REVIEW: 'under_review',
  NEEDS_EVIDENCE: 'needs_evidence',
  VERIFIED_FOR_DRAFT: 'verified_for_draft',
  REJECTED: 'rejected',
  PUBLISHED_TO_OVERLAY: 'published_to_overlay',
});

export const FORBIDDEN_SCORE_KEYS = Object.freeze([
  'complianceScore',
  'compliance_score',
  'score',
  'rating',
  'grade',
  'rank',
  'ranking',
  'accreditation',
  'accreditationStatus',
  'certification',
  'certified',
  'legalDecision',
  'overallScore',
  'healthScore',
  'trustScore',
]);

export const OUT_OF_SCOPE_NOTICE =
  'Scope & Non-Certification Notice: This portal tracks published service-charter versions, official revision notices, and department-published compliance disclosures strictly for public reference. It provides NO official accreditation, compliance certification, compliance score, legal decision, or automatic government transaction.';

export const NO_SCORE_POLICY_NOTICE =
  'No Compliance Score Policy: Published disclosure figures are shown verbatim as reported by the issuing department with source dates. This portal never calculates, infers, ranks, or assigns a compliance score, grade, or pass/fail certification.';

export const GOVERNANCE_METADATA = Object.freeze({
  issueNumber: 5646,
  schemaVersion: SCHEMA_VERSION,
  portalName: 'Public State Government Service Charter Revision & Department Compliance Disclosure Portal',
  updateFrequency: Object.freeze({
    charterEditions: 'Quarterly scheduled review, plus event-driven ingestion within 5 working days of a notified Government Order or revision notice.',
    complianceDisclosures: 'Monthly/quarterly check matching the issuing department disclosure schedule; stale warning raised after 120 days, marked stale after 180 days.',
    sourceHealthChecks: 'Weekly automated link, metadata, and provenance validation across registered official portals.',
    correctionQueueTriage: 'Editorial triage target of 7 working days for public submissions with verifiable official references.',
  }),
  sourceLimitations: Object.freeze([
    'State portals publish charters in heterogeneous formats (HTML tables, scanned PDFs, gazette notices); scanned orders may lag structured updates.',
    'An administrative Citizen Charter timeline is not a legally enforceable guarantee unless backed by a notified State Right to Public Services / Public Service Guarantee Act schedule.',
    'Official URLs may undergo temporary maintenance or migration; unavailable records remain visibly flagged while preserving the last verified snapshot.',
    'Raw compliance disclosures reflect department self-reporting as of the stated period and are never independently certified or converted into a score.',
    'Local browser preview mode stores user workflow edits and sample queue entries on-device only; production deployment requires server-side authentication and immutable storage.',
  ]),
  maintenanceOwnership: Object.freeze({
    primaryTeam: 'Civic-Help-Setu Standards & Public Disclosure Registry Maintainers',
    editorialReviewRole: 'Designated State Charter Reviewer (verifies provenance against .gov.in/.nic.in notices)',
    schemaOwner: 'Civic Data Schema Working Group',
    escalationPath: 'Raise a structured correction in the portal queue or open a repository issue citing the official Government Order number and URL.',
    documentationPath: 'docs/issue-5646-state-service-charter-portal.md',
  }),
  infersComplianceScore: false,
  providesAccreditation: false,
  providesLegalDecision: false,
  performsGovernmentTransactions: false,
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;

/**
 * Required fields for each versioned schema entity (v1.0.0).
 */
export const ENTITY_SCHEMA_DEFINITIONS = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'name',
      'jurisdictionLevel',
      'stateCode',
      'department',
      'officialPortalUrl',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.LOCATION]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'stateCode',
      'stateName',
      'scope',
      'label',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.PROJECT]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'authorityId',
      'locationId',
      'title',
      'cyclePeriod',
      'disclosureCadence',
      'linkedDocumentIds',
      'statusCode',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.DOCUMENT]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'authorityId',
      'locationId',
      'documentKind',
      'referenceNumber',
      'title',
      'documentVersion',
      'publishedAt',
      'effectiveDate',
      'retrievedAt',
      'reviewedAt',
      'sourceUrl',
      'availability',
      'statusCode',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.SERVICE]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'seriesId',
      'authorityId',
      'locationId',
      'projectId',
      'serviceName',
      'serviceCategory',
      'documentVersion',
      'effectiveDate',
      'timelineDays',
      'timelineUnit',
      'requiredDocuments',
      'feeStatement',
      'grievanceRoute',
      'legalForce',
      'officialOrderDocumentId',
      'statusCode',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.STATUS]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'targetEntityType',
      'targetId',
      'statusCode',
      'healthState',
      'recordedAt',
      'reason',
      'provenance',
    ]),
  }),
});

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_RE.test(value)) return false;
  const normalized = value.length === 10 ? `${value}T00:00:00Z` : value;
  const parsed = new Date(normalized);
  return !Number.isNaN(parsed.getTime());
}

/**
 * Checks whether an object graph contains any forbidden compliance-score,
 * ranking, accreditation, or legal-decision keys.
 */
export function findForbiddenScoreKeys(value, path = '', depth = 0, out = []) {
  if (value === null || typeof value !== 'object' || depth > 8) return out;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenScoreKeys(item, `${path}[${idx}]`, depth + 1, out));
    return out;
  }
  const forbiddenSet = new Set(FORBIDDEN_SCORE_KEYS.map((k) => k.toLowerCase()));
  for (const [key, entry] of Object.entries(value)) {
    const fullPath = path ? `${path}.${key}` : key;
    if (forbiddenSet.has(key.toLowerCase())) {
      out.push(fullPath);
    }
    findForbiddenScoreKeys(entry, fullPath, depth + 1, out);
  }
  return out;
}

export function assertNoComplianceScore(payload) {
  const hits = findForbiddenScoreKeys(payload);
  if (hits.length > 0) {
    throw new Error(`Compliance score / certification fields are forbidden: ${hits.join(', ')}`);
  }
  return true;
}

/**
 * Validates the provenance object attached to every registry record.
 */
export function validateProvenance(provenance, options = {}) {
  const { isOfficialUrlFn } = options;
  const errors = [];
  if (!provenance || typeof provenance !== 'object' || Array.isArray(provenance)) {
    return { valid: false, errors: ['provenance must be a non-null object'] };
  }
  for (const field of ['sourceName', 'sourceUrl', 'publishedAt', 'retrievedAt', 'reviewedAt', 'documentVersion']) {
    if (typeof provenance[field] !== 'string' || !provenance[field].trim()) {
      errors.push(`provenance.${field} is required`);
    }
  }
  if (provenance.publishedAt && !isValidIsoDate(provenance.publishedAt)) {
    errors.push('provenance.publishedAt must be YYYY-MM-DD');
  }
  if (provenance.retrievedAt && !isValidIsoTimestamp(provenance.retrievedAt)) {
    errors.push('provenance.retrievedAt must be an ISO date or timestamp');
  }
  if (provenance.reviewedAt && !isValidIsoDate(provenance.reviewedAt)) {
    errors.push('provenance.reviewedAt must be YYYY-MM-DD');
  }
  if (typeof isOfficialUrlFn === 'function' && provenance.sourceUrl) {
    if (!isOfficialUrlFn(provenance.sourceUrl)) {
      errors.push('provenance.sourceUrl must be an HTTPS official government (.gov.in / .nic.in) URL');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a single versioned entity record against ENTITY_SCHEMA_DEFINITIONS.
 */
export function validateEntityRecord(record, options = {}) {
  const { isOfficialUrlFn } = options;
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a non-null object'] };
  }

  const forbiddenScoreHits = findForbiddenScoreKeys(record);
  if (forbiddenScoreHits.length > 0) {
    errors.push(`Forbidden compliance score / certification fields detected: ${forbiddenScoreHits.join(', ')}`);
  }

  const schema = ENTITY_SCHEMA_DEFINITIONS[record.entityType];
  if (!schema) {
    return { valid: false, errors: [`Unknown entityType: ${String(record.entityType)}`] };
  }

  if (!SUPPORTED_SCHEMA_VERSIONS.includes(record.schemaVersion)) {
    errors.push(`Unsupported schemaVersion: ${String(record.schemaVersion)} (supported: ${SUPPORTED_SCHEMA_VERSIONS.join(', ')})`);
  }

  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer: ${String(record.dataLayer)}`);
  }

  for (const field of schema.requiredFields) {
    if (record[field] === undefined || record[field] === null || record[field] === '') {
      errors.push(`Missing required field: ${field}`);
    }
  }

  const provResult = validateProvenance(record.provenance, { isOfficialUrlFn });
  if (!provResult.valid) {
    errors.push(...provResult.errors);
  }

  if (record.entityType === ENTITY_TYPES.AUTHORITY && record.officialPortalUrl && typeof isOfficialUrlFn === 'function') {
    if (!isOfficialUrlFn(record.officialPortalUrl)) {
      errors.push('officialPortalUrl must be an HTTPS official government (.gov.in / .nic.in) URL');
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (!Object.values(DOCUMENT_KINDS).includes(record.documentKind)) {
      errors.push(`Invalid documentKind: ${String(record.documentKind)}`);
    }
    if (record.publishedAt && !isValidIsoDate(record.publishedAt)) {
      errors.push('publishedAt must be YYYY-MM-DD');
    }
    if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
      errors.push('effectiveDate must be YYYY-MM-DD');
    }
    if (record.retrievedAt && !isValidIsoTimestamp(record.retrievedAt)) {
      errors.push('retrievedAt must be an ISO date or timestamp');
    }
    if (record.reviewedAt && !isValidIsoDate(record.reviewedAt)) {
      errors.push('reviewedAt must be YYYY-MM-DD');
    }
    if (record.sourceUrl && typeof isOfficialUrlFn === 'function' && !isOfficialUrlFn(record.sourceUrl)) {
      errors.push('sourceUrl must be an HTTPS official government (.gov.in / .nic.in) URL');
    }
    if (!['available', 'unavailable', 'archived'].includes(record.availability)) {
      errors.push(`Invalid availability: ${String(record.availability)}`);
    }
    if (!Object.values(RECORD_STATUS_CODES).includes(record.statusCode)) {
      errors.push(`Invalid statusCode: ${String(record.statusCode)}`);
    }
  }

  if (record.entityType === ENTITY_TYPES.SERVICE) {
    if (typeof record.timelineDays !== 'number' || !Number.isFinite(record.timelineDays) || record.timelineDays < 0) {
      errors.push('timelineDays must be a non-negative number');
    }
    if (!Array.isArray(record.requiredDocuments) || record.requiredDocuments.length === 0) {
      errors.push('requiredDocuments must be a non-empty array');
    }
    if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
      errors.push('effectiveDate must be YYYY-MM-DD');
    }
    if (!Object.values(LEGAL_FORCE_TYPES).includes(record.legalForce)) {
      errors.push(`Invalid legalForce: ${String(record.legalForce)}`);
    }
    if (!record.grievanceRoute || typeof record.grievanceRoute !== 'object') {
      errors.push('grievanceRoute must be an object describing first/appellate officer routes');
    } else {
      if (typeof record.grievanceRoute.designatedOfficer !== 'string' || !record.grievanceRoute.designatedOfficer.trim()) {
        errors.push('grievanceRoute.designatedOfficer is required');
      }
      if (typeof record.grievanceRoute.appellateAuthority !== 'string' || !record.grievanceRoute.appellateAuthority.trim()) {
        errors.push('grievanceRoute.appellateAuthority is required');
      }
    }
    if (!Object.values(RECORD_STATUS_CODES).includes(record.statusCode)) {
      errors.push(`Invalid statusCode: ${String(record.statusCode)}`);
    }
  }

  if (record.entityType === ENTITY_TYPES.PROJECT) {
    if (!Array.isArray(record.linkedDocumentIds)) {
      errors.push('linkedDocumentIds must be an array');
    }
    if (!Object.values(RECORD_STATUS_CODES).includes(record.statusCode)) {
      errors.push(`Invalid statusCode: ${String(record.statusCode)}`);
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    if (!Object.values(RECORD_STATUS_CODES).includes(record.statusCode)) {
      errors.push(`Invalid statusCode: ${String(record.statusCode)}`);
    }
    if (!Object.values(HEALTH_STATES).includes(record.healthState)) {
      errors.push(`Invalid healthState: ${String(record.healthState)}`);
    }
    if (record.recordedAt && !isValidIsoTimestamp(record.recordedAt)) {
      errors.push('recordedAt must be an ISO date or timestamp');
    }
  }

  return { valid: errors.length === 0, errors };
}
