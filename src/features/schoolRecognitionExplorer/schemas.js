/**
 * @file schemas.js
 * @description Reusable schemas, version/effective-period helpers, jurisdiction
 * hierarchy matching, explicit data-health states, provenance checks, and
 * out-of-scope guards for the Public Government School Recognition Renewal and
 * Inspection Record Version Explorer (#5620).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_REFERENCE_DATE = '2026-12-30';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const MS_PER_DAY = 86_400_000;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  JURISDICTION: 'jurisdiction',
  FACILITY: 'facility',
  DOCUMENT: 'document',
  STATUS: 'status',
  USER_OBSERVATION: 'user_observation',
  EDITORIAL_REVIEW: 'editorial_review',
});

export const SOURCE_LAYERS = Object.freeze({
  AUTHORITY_OFFICIAL: 'authority_official',
  USER_OBSERVATION: 'user_observation',
});

export const DATA_ORIGINS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  LOCAL_INGESTED_PREVIEW: 'local_ingested_preview',
  USER_SUBMITTED: 'user_submitted',
});

export const JURISDICTION_LEVELS = Object.freeze([
  'union',
  'state',
  'district',
  'block_or_zone',
]);

export const DOCUMENT_TYPES = Object.freeze({
  RECOGNITION_ORDER: 'recognition_order',
  RENEWAL_CONDITION_NOTICE: 'renewal_condition_notice',
  INSPECTION_SUMMARY: 'inspection_summary',
  STATUS_CHANGE_ORDER: 'status_change_order',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.RECOGNITION_ORDER]: 'Recognition Order',
  [DOCUMENT_TYPES.RENEWAL_CONDITION_NOTICE]: 'Renewal Conditions Notice',
  [DOCUMENT_TYPES.INSPECTION_SUMMARY]: 'Inspection Summary',
  [DOCUMENT_TYPES.STATUS_CHANGE_ORDER]: 'Official Status Change Order',
});

export const RECOGNITION_STATUSES = Object.freeze({
  RECOGNIZED: 'recognized',
  PROVISIONALLY_RECOGNIZED: 'provisionally_recognized',
  CONDITIONALLY_RENEWED: 'conditionally_renewed',
  RENEWAL_PENDING: 'renewal_pending',
  EXPIRED: 'expired',
  SUSPENDED: 'suspended',
  WITHDRAWN: 'withdrawn',
  STATUS_UNAVAILABLE: 'status_unavailable',
});

export const RECOGNITION_STATUS_LABELS = Object.freeze({
  [RECOGNITION_STATUSES.RECOGNIZED]: 'Recognized (Active per Published Order)',
  [RECOGNITION_STATUSES.PROVISIONALLY_RECOGNIZED]: 'Provisionally Recognized',
  [RECOGNITION_STATUSES.CONDITIONALLY_RENEWED]: 'Conditionally Renewed',
  [RECOGNITION_STATUSES.RENEWAL_PENDING]: 'Renewal Update Pending / Not Published',
  [RECOGNITION_STATUSES.EXPIRED]: 'Order Period Ended (No Renewal Linked)',
  [RECOGNITION_STATUSES.SUSPENDED]: 'Recognition Suspended',
  [RECOGNITION_STATUSES.WITHDRAWN]: 'Recognition Withdrawn',
  [RECOGNITION_STATUSES.STATUS_UNAVAILABLE]: 'Status Unavailable (Source Unpublished)',
});

export const DATA_STATES = Object.freeze({
  VERIFIED_CURRENT: 'verified_current',
  HISTORICAL_SUPERSEDED: 'historical_superseded',
  AGING: 'aging',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_UPDATE: 'missing_update',
  WITHDRAWN: 'withdrawn',
  INCOMPLETE: 'incomplete',
});

export const DATA_STATE_LABELS = Object.freeze({
  [DATA_STATES.VERIFIED_CURRENT]: 'Current & Verified',
  [DATA_STATES.HISTORICAL_SUPERSEDED]: 'Historical / Superseded',
  [DATA_STATES.AGING]: 'Aging (91–180d Since Review)',
  [DATA_STATES.STALE]: 'Stale (>180d — Re-check Source)',
  [DATA_STATES.CONFLICTING]: 'Conflicting Official Records',
  [DATA_STATES.UNAVAILABLE]: 'Unavailable / Unpublished',
  [DATA_STATES.MISSING_UPDATE]: 'Missing Update (Do Not Infer)',
  [DATA_STATES.WITHDRAWN]: 'Withdrawn Circular / Order',
  [DATA_STATES.INCOMPLETE]: 'Incomplete Metadata',
});

export const RETRIEVAL_STATES = Object.freeze([
  'retrieved',
  'archived',
  'unavailable',
  'withdrawn',
  'missing_source',
]);

export const EDITORIAL_TRIGGERS = Object.freeze({
  CONFLICT: 'conflict',
  SENSITIVE_CONTENT: 'sensitive_content',
  LEGAL_AMBIGUITY: 'legal_ambiguity',
  STALE_RECORD: 'stale_record',
  MISSING_UPDATE: 'missing_update',
  USER_FLAG: 'user_flag',
});

export const EDITORIAL_TRIGGER_LABELS = Object.freeze({
  [EDITORIAL_TRIGGERS.CONFLICT]: 'Conflicting Records',
  [EDITORIAL_TRIGGERS.SENSITIVE_CONTENT]: 'Sensitive Content / PII Risk',
  [EDITORIAL_TRIGGERS.LEGAL_AMBIGUITY]: 'Legal Ambiguity',
  [EDITORIAL_TRIGGERS.STALE_RECORD]: 'Stale Record (>180d)',
  [EDITORIAL_TRIGGERS.MISSING_UPDATE]: 'Missing Renewal / Status Update',
  [EDITORIAL_TRIGGERS.USER_FLAG]: 'User Observation Flag',
});

export const EDITORIAL_STATES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  IN_REVIEW: 'in_review',
  NEEDS_CLARIFICATION: 'needs_clarification',
  ESCALATED: 'escalated',
  APPROVED_FOR_PUBLICATION: 'approved_for_publication',
  REJECTED: 'rejected',
});

export const EDITORIAL_STATE_LABELS = Object.freeze({
  [EDITORIAL_STATES.PENDING_REVIEW]: 'Pending Human Review',
  [EDITORIAL_STATES.IN_REVIEW]: 'In Editorial Review',
  [EDITORIAL_STATES.NEEDS_CLARIFICATION]: 'Needs Source Clarification',
  [EDITORIAL_STATES.ESCALATED]: 'Escalated (Legal / Policy)',
  [EDITORIAL_STATES.APPROVED_FOR_PUBLICATION]: 'Approved for Reference PR',
  [EDITORIAL_STATES.REJECTED]: 'Rejected',
});

export const EDITORIAL_TRANSITIONS = Object.freeze({
  [EDITORIAL_STATES.PENDING_REVIEW]: Object.freeze([
    EDITORIAL_STATES.IN_REVIEW,
    EDITORIAL_STATES.NEEDS_CLARIFICATION,
    EDITORIAL_STATES.ESCALATED,
    EDITORIAL_STATES.APPROVED_FOR_PUBLICATION,
    EDITORIAL_STATES.REJECTED,
  ]),
  [EDITORIAL_STATES.IN_REVIEW]: Object.freeze([
    EDITORIAL_STATES.NEEDS_CLARIFICATION,
    EDITORIAL_STATES.ESCALATED,
    EDITORIAL_STATES.APPROVED_FOR_PUBLICATION,
    EDITORIAL_STATES.REJECTED,
  ]),
  [EDITORIAL_STATES.NEEDS_CLARIFICATION]: Object.freeze([
    EDITORIAL_STATES.IN_REVIEW,
    EDITORIAL_STATES.ESCALATED,
    EDITORIAL_STATES.APPROVED_FOR_PUBLICATION,
    EDITORIAL_STATES.REJECTED,
  ]),
  [EDITORIAL_STATES.ESCALATED]: Object.freeze([
    EDITORIAL_STATES.IN_REVIEW,
    EDITORIAL_STATES.NEEDS_CLARIFICATION,
    EDITORIAL_STATES.REJECTED,
  ]),
  [EDITORIAL_STATES.APPROVED_FOR_PUBLICATION]: Object.freeze([
    EDITORIAL_STATES.NEEDS_CLARIFICATION,
  ]),
  [EDITORIAL_STATES.REJECTED]: Object.freeze([
    EDITORIAL_STATES.PENDING_REVIEW,
  ]),
});

export const OUT_OF_SCOPE_CLAIMS = Object.freeze([
  /\blegally certified compliant\b/i,
  /\bgrants legal rights\b/i,
  /\bguaranteed renewal\b/i,
  /\bauto(?:matically)? submit(?:ted|s)? official application\b/i,
  /\bcertified by civic help setu\b/i,
  /\bbinding legal determination\b/i,
]);

export const MANDATORY_SCOPE_DISCLAIMER =
  'Informational reference only. Civic Help Setu does not decide legal rights, certify school compliance, or submit official recognition applications.';

/**
 * Validates calendar ISO date YYYY-MM-DD strictly (rejects 2026-02-30 etc.).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validates ISO-8601 date or UTC datetime string.
 */
export function isValidIsoDateTime(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (isValidIsoDate(trimmed)) return true;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return false;
  }
  const datePart = trimmed.slice(0, 10);
  if (!isValidIsoDate(datePart)) return false;
  return !Number.isNaN(Date.parse(trimmed));
}

/**
 * Normalizes DD/MM/YYYY or ISO date/datetime strings. Returns '' when invalid.
 */
export function normalizeDateInput(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (isValidIsoDateTime(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const candidate = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    return isValidIsoDate(candidate) ? candidate : '';
  }
  return '';
}

export function parseUtcMs(dateValue) {
  if (!dateValue || typeof dateValue !== 'string') return Number.NaN;
  const trimmed = dateValue.trim();
  if (isValidIsoDate(trimmed)) return Date.parse(`${trimmed}T00:00:00Z`);
  if (isValidIsoDateTime(trimmed)) return Date.parse(trimmed);
  return Number.NaN;
}

export function daysBetweenDates(olderDate, newerDate = CATALOG_REFERENCE_DATE) {
  const olderMs = parseUtcMs(olderDate);
  const newerMs = parseUtcMs(newerDate);
  if (Number.isNaN(olderMs) || Number.isNaN(newerMs)) return null;
  return Math.floor((newerMs - olderMs) / MS_PER_DAY);
}

/**
 * Parses versions such as "v1.0", "1.2", or "2.1.3".
 */
export function parseVersionTuple(version) {
  if (typeof version !== 'string') return null;
  const cleaned = version.trim().replace(/^v/i, '');
  const match = cleaned.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?$/);
  if (!match) return null;
  return [
    Number(match[1]),
    match[2] !== undefined ? Number(match[2]) : 0,
    match[3] !== undefined ? Number(match[3]) : 0,
  ];
}

export function isValidVersion(version) {
  return parseVersionTuple(version) !== null;
}

/**
 * Compares two version strings. Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareVersions(a, b) {
  const ta = parseVersionTuple(a);
  const tb = parseVersionTuple(b);
  if (!ta || !tb) {
    return String(a || '').localeCompare(String(b || ''));
  }
  for (let i = 0; i < 3; i += 1) {
    if (ta[i] < tb[i]) return -1;
    if (ta[i] > tb[i]) return 1;
  }
  return 0;
}

/**
 * Checks whether an object canonical JSON digest matches deterministically.
 * Uses dual 32-bit FNV-1a (sync, SSR-safe, zero dependencies).
 * Clearly labeled as a deterministic integrity fingerprint (not cryptographic SHA-256).
 */
export function canonicalizeValue(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeValue(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeValue(value[k])}`).join(',')}}`;
}

export function computeDeterministicDigest(payload) {
  const text = typeof payload === 'string' ? payload : canonicalizeValue(payload);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `fnv-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}-${text.length}`;
}

/**
 * Builds a content-addressed fingerprint excluding volatile hash/log fields.
 */
export function computeDocumentFingerprint(doc) {
  return computeDeterministicDigest({
    facilityId: doc.facilityId || '',
    authorityId: doc.authorityId || '',
    jurisdictionId: doc.jurisdictionId || '',
    documentType: doc.documentType || '',
    lineageId: doc.lineageId || '',
    version: doc.version || '',
    orderNumber: doc.orderNumber || '',
    statusCode: doc.statusCode || '',
    effectiveFrom: doc.effectiveFrom || null,
    effectiveTo: doc.effectiveTo || null,
    sourceUrl: doc.sourceUrl || '',
    programmeScope: Array.isArray(doc.programmeScope) ? [...doc.programmeScope].sort() : [],
    conditions: Array.isArray(doc.conditions) ? [...doc.conditions].sort() : [],
    inspectionSummary: doc.inspectionSummary || null,
    withdrawnReason: doc.withdrawnReason || null,
  });
}

/**
 * Effective period helpers.
 */
export function isEffectiveOnDate(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const refMs = parseUtcMs(referenceDate);
  if (Number.isNaN(refMs)) return false;
  const fromMs = parseUtcMs(record?.effectiveFrom);
  if (Number.isNaN(fromMs) || fromMs > refMs) return false;
  if (!record?.effectiveTo) return true;
  const toMs = parseUtcMs(record.effectiveTo);
  if (Number.isNaN(toMs)) return false;
  return refMs <= toMs;
}

export function isEffectivePeriodLapsed(record, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!record?.effectiveTo) return false;
  const refMs = parseUtcMs(referenceDate);
  const toMs = parseUtcMs(record.effectiveTo);
  if (Number.isNaN(refMs) || Number.isNaN(toMs)) return false;
  return refMs > toMs;
}

export function periodsOverlap(a, b) {
  const aStart = parseUtcMs(a?.effectiveFrom);
  const bStart = parseUtcMs(b?.effectiveFrom);
  if (Number.isNaN(aStart) || Number.isNaN(bStart)) return false;
  const aEnd = a?.effectiveTo ? parseUtcMs(a.effectiveTo) : Number.POSITIVE_INFINITY;
  const bEnd = b?.effectiveTo ? parseUtcMs(b.effectiveTo) : Number.POSITIVE_INFINITY;
  if (Number.isNaN(aEnd) || Number.isNaN(bEnd)) return false;
  return aStart <= bEnd && bStart <= aEnd;
}

export function detectForbiddenDecisionClaims(text) {
  const normalized = sanitizePlainText(String(text || ''));
  return OUT_OF_SCOPE_CLAIMS.filter((pattern) => pattern.test(normalized)).map((pattern) =>
    pattern.source,
  );
}

/**
 * Reusable entity schema validators.
 */
export function validateAuthorityRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Authority record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Authority id is required.');
  if (!record.name || typeof record.name !== 'string') errors.push('Authority name is required.');
  if (!record.tier || !JURISDICTION_LEVELS.includes(record.tier)) {
    errors.push(`Authority tier must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
  }
  if (!record.jurisdictionId || typeof record.jurisdictionId !== 'string') {
    errors.push('Authority jurisdictionId is required.');
  }
  if (record.portalUrl && !safeHttpUrl(record.portalUrl)) {
    errors.push('Authority portalUrl must be a valid HTTP/HTTPS URL.');
  }
  if (record.reviewedAt && !isValidIsoDateTime(record.reviewedAt)) {
    errors.push('Authority reviewedAt must be a valid ISO date or timestamp.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Jurisdiction record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Jurisdiction id is required.');
  if (!record.name || typeof record.name !== 'string') errors.push('Jurisdiction name is required.');
  if (!JURISDICTION_LEVELS.includes(record.level)) {
    errors.push(`Jurisdiction level must be one of: ${JURISDICTION_LEVELS.join(', ')}.`);
  }
  if (!record.stateCode || typeof record.stateCode !== 'string') {
    errors.push('Jurisdiction stateCode is required.');
  }
  if (record.level !== 'union' && !record.stateName) {
    errors.push('Non-union jurisdiction must include stateName.');
  }
  if (record.level === 'district' && !record.districtName) {
    errors.push('District jurisdiction must include districtName.');
  }
  if (record.level === 'block_or_zone' && !record.blockOrZoneName) {
    errors.push('Block or zone jurisdiction must include blockOrZoneName.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateFacilityRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Facility record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Facility id is required.');
  if (!record.maskedCode || typeof record.maskedCode !== 'string') {
    errors.push('Facility maskedCode is required.');
  }
  if (!record.displayName || typeof record.displayName !== 'string') {
    errors.push('Facility displayName is required.');
  }
  if (!record.facilityType || typeof record.facilityType !== 'string') {
    errors.push('Facility facilityType is required.');
  }
  if (!record.jurisdictionId || typeof record.jurisdictionId !== 'string') {
    errors.push('Facility jurisdictionId is required.');
  }
  if (!record.authorityId || typeof record.authorityId !== 'string') {
    errors.push('Facility authorityId is required.');
  }
  if (!Array.isArray(record.programmes) || record.programmes.length === 0) {
    errors.push('Facility programmes must be a non-empty array.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateDocumentRecord(record) {
  const errors = [];
  const warnings = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Document record must be an object.'], warnings };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Document id is required.');
  if (!record.lineageId || typeof record.lineageId !== 'string') {
    errors.push('Document lineageId is required for version tracking.');
  }
  if (!record.facilityId || typeof record.facilityId !== 'string') {
    errors.push('Document facilityId is required.');
  }
  if (!record.authorityId || typeof record.authorityId !== 'string') {
    errors.push('Document authorityId is required.');
  }
  if (!record.jurisdictionId || typeof record.jurisdictionId !== 'string') {
    errors.push('Document jurisdictionId is required.');
  }
  if (!Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
    errors.push(`Document documentType must be one of: ${Object.values(DOCUMENT_TYPES).join(', ')}.`);
  }
  if (!isValidVersion(record.version)) {
    errors.push('Document version must be a valid version string (e.g., 1.0, 2.0.1).');
  }
  if (!record.title || typeof record.title !== 'string') {
    errors.push('Document title is required.');
  }
  if (!Object.values(RECOGNITION_STATUSES).includes(record.statusCode)) {
    errors.push('Document statusCode must be a recognized status enum value.');
  }
  if (record.sourceLayer && record.sourceLayer !== SOURCE_LAYERS.AUTHORITY_OFFICIAL) {
    errors.push('Official documents must have sourceLayer "authority_official".');
  }
  if (record.retrievalState && !RETRIEVAL_STATES.includes(record.retrievalState)) {
    errors.push(`Document retrievalState must be one of: ${RETRIEVAL_STATES.join(', ')}.`);
  }
  if (record.retrievalState !== 'unavailable' && record.retrievalState !== 'missing_source') {
    if (!record.sourceUrl || !safeHttpUrl(record.sourceUrl)) {
      errors.push('Document sourceUrl must be a valid HTTP/HTTPS URL.');
    }
  } else if (!record.sourceUrl) {
    warnings.push('Source URL is unavailable; record will be marked unavailable rather than inferred.');
  }
  if (record.effectiveFrom && !isValidIsoDate(record.effectiveFrom)) {
    errors.push('Document effectiveFrom must be a valid YYYY-MM-DD date.');
  }
  if (record.effectiveTo && !isValidIsoDate(record.effectiveTo)) {
    errors.push('Document effectiveTo must be a valid YYYY-MM-DD date.');
  }
  if (
    record.effectiveFrom &&
    record.effectiveTo &&
    isValidIsoDate(record.effectiveFrom) &&
    isValidIsoDate(record.effectiveTo) &&
    parseUtcMs(record.effectiveTo) < parseUtcMs(record.effectiveFrom)
  ) {
    errors.push('Document effectiveTo cannot be earlier than effectiveFrom.');
  }
  if (record.retrievedAt && !isValidIsoDateTime(record.retrievedAt)) {
    errors.push('Document retrievedAt must be a valid ISO date or timestamp.');
  }
  if (record.reviewedAt && !isValidIsoDateTime(record.reviewedAt)) {
    errors.push('Document reviewedAt must be a valid ISO date or timestamp.');
  }
  if (!record.retrievedAt) {
    warnings.push('Missing retrievedAt timestamp; completeness will be flagged.');
  }
  if (!record.reviewedAt) {
    warnings.push('Missing reviewedAt date; editorial review date should be recorded.');
  }
  if (record.explicitState === DATA_STATES.WITHDRAWN && !record.withdrawnReason) {
    warnings.push('Withdrawn document should include withdrawnReason.');
  }
  const claimHits = detectForbiddenDecisionClaims(`${record.title || ''} ${record.summary || ''}`);
  if (claimHits.length > 0) {
    errors.push('Document text contains out-of-scope compliance or legal-rights claims.');
  }
  return { valid: errors.length === 0, errors, warnings };
}

export function validateStatusRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Status record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Status id is required.');
  if (!record.facilityId || typeof record.facilityId !== 'string') {
    errors.push('Status facilityId is required.');
  }
  if (!record.authorityId || typeof record.authorityId !== 'string') {
    errors.push('Status authorityId is required.');
  }
  if (!record.jurisdictionId || typeof record.jurisdictionId !== 'string') {
    errors.push('Status jurisdictionId is required.');
  }
  if (!record.documentId || typeof record.documentId !== 'string') {
    errors.push('Status documentId link is required.');
  }
  if (!Object.values(RECOGNITION_STATUSES).includes(record.statusCode)) {
    errors.push('Status statusCode is invalid.');
  }
  if (record.sourceUrl && !safeHttpUrl(record.sourceUrl)) {
    errors.push('Status sourceUrl must be a valid HTTP/HTTPS URL.');
  }
  if (record.reviewedAt && !isValidIsoDateTime(record.reviewedAt)) {
    errors.push('Status reviewedAt must be a valid ISO date or timestamp.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateUserObservation(observation) {
  const errors = [];
  if (!observation || typeof observation !== 'object') {
    return { valid: false, errors: ['Observation must be an object.'] };
  }
  if (!observation.facilityId || typeof observation.facilityId !== 'string') {
    errors.push('Please select a school/facility.');
  }
  if (!observation.observationType || typeof observation.observationType !== 'string') {
    errors.push('Please select an observation type.');
  }
  const summary = sanitizePlainText(observation.summary || '', { max: 1200 });
  if (summary.length < 12) {
    errors.push('Observation summary must be at least 12 characters.');
  }
  if (observation.referenceUrl && !safeHttpUrl(observation.referenceUrl)) {
    errors.push('Reference URL must start with http:// or https://.');
  }
  const claimHits = detectForbiddenDecisionClaims(summary);
  if (claimHits.length > 0) {
    errors.push('Observation cannot claim binding legal rights or automatic official certification.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Resolves full jurisdiction lineage from root (union) to leaf (block_or_zone).
 */
export function resolveJurisdictionAncestors(jurisdictionId, jurisdictionMap) {
  const chain = [];
  const visited = new Set();
  let currentId = jurisdictionId;
  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const node = jurisdictionMap.get(currentId);
    if (!node) break;
    chain.unshift(node);
    currentId = node.parentJurisdictionId || null;
  }
  return chain;
}

/**
 * Strict cascading jurisdiction matching.
 * Supports filtering by stateName, districtName, blockOrZoneName, jurisdictionId, and authorityId.
 * Optionally matches ancestor/descendant lineage only when matchHierarchy is true (default false for strict separation).
 */
export function jurisdictionMatches(
  record,
  filter = {},
  jurisdictionMap = new Map(),
) {
  if (!record) return false;
  if (filter.authorityId && record.authorityId !== filter.authorityId) {
    return false;
  }
  if (filter.jurisdictionId) {
    if (record.jurisdictionId === filter.jurisdictionId) {
      // Exact match
    } else if (filter.matchHierarchy) {
      const chain = resolveJurisdictionAncestors(record.jurisdictionId, jurisdictionMap);
      if (!chain.some((j) => j.id === filter.jurisdictionId)) return false;
    } else {
      return false;
    }
  }
  const node = jurisdictionMap.get(record.jurisdictionId);
  if (filter.stateName) {
    if (!node) return false;
    if (node.level === 'union' && !filter.includeUnionRecords) return false;
    if (node.level !== 'union' && node.stateName !== filter.stateName) return false;
  }
  if (filter.districtName) {
    if (!node || node.districtName !== filter.districtName) return false;
  }
  if (filter.blockOrZoneName) {
    if (!node || node.blockOrZoneName !== filter.blockOrZoneName) return false;
  }
  return true;
}

/**
 * Checks whether a list of records spans multiple authorities or states so the UI
 * can show an explicit cross-authority separation warning banner.
 */
export function detectCrossAuthorityMix(records = []) {
  const authorityIds = Array.from(new Set(records.map((r) => r?.authorityId).filter(Boolean)));
  const jurisdictionIds = Array.from(new Set(records.map((r) => r?.jurisdictionId).filter(Boolean)));
  return {
    hasMultipleAuthorities: authorityIds.length > 1,
    authorityCount: authorityIds.length,
    authorityIds,
    jurisdictionCount: jurisdictionIds.length,
    jurisdictionIds,
  };
}
