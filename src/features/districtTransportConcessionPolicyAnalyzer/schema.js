/**
 * @file schema.js
 * @description Reusable schemas, enums, strict date/timestamp parsers,
 * jurisdiction matching helpers, and status derivation rules for the
 * District Public Transport Concession Policy Change & Passenger Transition
 * Analyzer (#5621).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs.district_transport_concession_policy_analyzer.v1';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  currentMaxDays: 30,
  agingMaxDays: 180,
});

export const ENTITY_KINDS = Object.freeze([
  'authority',
  'programme',
  'document',
  'jurisdiction',
  'status',
]);

export const AUTHORITY_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'operator',
]);

export const TRANSIT_MODES = Object.freeze([
  'bus',
  'metro',
  'suburban_rail',
  'multi_modal',
]);

export const SERVICE_CATEGORIES = Object.freeze([
  'ordinary_bus',
  'express_bus',
  'ac_bus',
  'metro',
  'suburban_rail',
  'inter_district',
]);

export const CONCESSION_CATEGORIES = Object.freeze([
  'student',
  'senior_citizen',
  'disability_escort',
  'general_commuter',
  'women_commuter',
  'route_exclusion',
]);

export const DOCUMENT_TYPES = Object.freeze([
  'circular',
  'notification',
  'gazette_order',
  'passenger_guidance',
  'fare_revision_notice',
  'withdrawal_order',
]);

export const DOC_LIFECYCLE_STATUSES = Object.freeze([
  'active',
  'superseded',
  'withdrawn',
  'draft',
]);

export const DATA_ORIGINS = Object.freeze([
  'official_reference',
  'illustrative_sample',
  'unverified_operator_index',
  'guidance_awaiting_verification',
]);

export const RECORD_LANES = Object.freeze({
  AUTHORITY_PUBLISHED: 'authority_published',
  USER_OBSERVATION: 'user_observation',
});

export const STATUS_VALUES = Object.freeze([
  'verified_current',
  'aging',
  'stale',
  'conflicting',
  'unavailable',
  'superseded',
  'withdrawn',
  'incomplete',
  'awaiting_editorial_review',
]);

export const EXPLICIT_OVERRIDE_STATUSES = Object.freeze([
  'withdrawn',
  'superseded',
  'conflicting',
  'unavailable',
  'incomplete',
  'awaiting_editorial_review',
]);

export const EDITORIAL_FLAG_REASONS = Object.freeze([
  'conflict',
  'sensitive_content',
  'legal_ambiguity',
  'source_update',
  'stale_record',
  'incomplete_source',
]);

export const EDITORIAL_DECISIONS = Object.freeze([
  'approved_for_pr',
  'needs_clarification',
  'escalated_legal_review',
  'rejected',
]);

export const OBSERVATION_CATEGORIES = Object.freeze([
  'signage_mismatch',
  'renewal_counter_change',
  'route_exclusion_notice',
  'circular_link_issue',
  'general_clarification_needed',
]);

export const COMPARISON_DIFF_FIELDS = Object.freeze([
  ['benefitSummary', 'Concession Benefit / Fare Summary'],
  ['serviceCategories', 'Service Categories Covered'],
  ['routeScope', 'Route Scope & Exclusions'],
  ['ageBandLabel', 'Published Category Band Label'],
  ['renewalWindowLabel', 'Renewal Window & Process'],
  ['gracePeriodDays', 'Grace Period (Days)'],
  ['transitionGuidance', 'Passenger Transition Guidance'],
  ['effectiveFrom', 'Effective From Date'],
  ['effectiveUntil', 'Effective Until Date'],
]);

/**
 * Parses a strict YYYY-MM-DD ISO date, rejecting calendar rollovers like 2026-02-31.
 * @param {string|null|undefined} input
 * @returns {Date|null}
 */
export function parseStrictIsoDate(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Parses a strict ISO-8601 date-time timestamp (or YYYY-MM-DD) safely.
 * @param {string|null|undefined} input
 * @returns {Date|null}
 */
export function parseStrictIsoTimestamp(input) {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return parseStrictIsoDate(trimmed);
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(trimmed);
  if (!match) return null;
  if (!parseStrictIsoDate(`${match[1]}-${match[2]}-${match[3]}`)) return null;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Computes whole UTC days between two dates (reference - target).
 * @param {string|null|undefined} targetInput
 * @param {string} [referenceInput]
 * @returns {number|null}
 */
export function daysBetweenUtc(targetInput, referenceInput = DEFAULT_REFERENCE_DATE) {
  const target = parseStrictIsoTimestamp(targetInput);
  const reference = parseStrictIsoTimestamp(referenceInput);
  if (!target || !reference) return null;
  const targetDay = Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate());
  const refDay = Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth(), reference.getUTCDate());
  return Math.floor((refDay - targetDay) / (24 * 60 * 60 * 1000));
}

/**
 * Builds a canonical jurisdiction key: STATE/District/AuthorityCode.
 */
export function buildJurisdictionKey({ stateCode = '', district = '', authorityCode = '' } = {}) {
  const parts = [stateCode, district, authorityCode]
    .map((p) => String(p || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean);
  return parts.join('/');
}

/**
 * Reusable Jurisdiction schema factory.
 */
export function createJurisdictionRecord(input = {}) {
  const stateCode = String(input.stateCode || '').trim().toUpperCase();
  const stateName = String(input.stateName || '').trim();
  const district = String(input.district || '').trim();
  const authorityCode = String(input.authorityCode || '').trim().toUpperCase();
  const serviceArea = String(input.serviceArea || '').trim();
  const routeCorridorNote = input.routeCorridorNote ? String(input.routeCorridorNote).trim() : null;
  const jurisdictionKey =
    String(input.jurisdictionKey || '').trim() ||
    buildJurisdictionKey({ stateCode, district, authorityCode });

  return Object.freeze({
    schemaKind: 'jurisdiction',
    schemaVersion: SCHEMA_VERSION,
    jurisdictionKey,
    stateCode,
    stateName,
    district,
    authorityCode,
    serviceArea,
    routeCorridorNote,
  });
}

export function validateJurisdiction(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Jurisdiction must be an object.'] };
  }
  if (!/^[A-Z]{2,4}$/.test(String(record.stateCode || ''))) {
    errors.push('Jurisdiction requires a 2–4 letter uppercase stateCode.');
  }
  if (!String(record.stateName || '').trim()) {
    errors.push('Jurisdiction requires stateName.');
  }
  if (!String(record.district || '').trim()) {
    errors.push('Jurisdiction requires district.');
  }
  if (!String(record.authorityCode || '').trim()) {
    errors.push('Jurisdiction requires authorityCode.');
  }
  if (!String(record.jurisdictionKey || '').trim()) {
    errors.push('Jurisdiction requires jurisdictionKey.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Strictly matches a record jurisdiction against filter criteria.
 * Returns both boolean match and match specificity for auditability.
 */
export function matchJurisdiction(recordJurisdiction, filter = {}) {
  if (!recordJurisdiction || typeof recordJurisdiction !== 'object') {
    return { matches: false, scope: 'invalid', reasons: ['Missing jurisdiction record.'] };
  }
  const reasons = [];
  const fState = String(filter.stateCode || '').trim().toUpperCase();
  const fDistrict = String(filter.district || '').trim().toLowerCase();
  const fKey = String(filter.jurisdictionKey || '').trim().toLowerCase();

  if (fState && String(recordJurisdiction.stateCode || '').trim().toUpperCase() !== fState) {
    return { matches: false, scope: 'state_mismatch', reasons: [`State mismatch: expected ${fState}.`] };
  }
  if (fDistrict && String(recordJurisdiction.district || '').trim().toLowerCase() !== fDistrict) {
    return { matches: false, scope: 'district_mismatch', reasons: [`District mismatch: expected ${filter.district}.`] };
  }
  if (fKey && String(recordJurisdiction.jurisdictionKey || '').trim().toLowerCase() !== fKey) {
    return { matches: false, scope: 'jurisdiction_key_mismatch', reasons: [`Jurisdiction key mismatch.`] };
  }

  let scope = 'all';
  if (fKey) {
    scope = 'exact_jurisdiction';
    reasons.push('Exact jurisdiction key match.');
  } else if (fDistrict) {
    scope = 'district';
    reasons.push(`Matched district ${recordJurisdiction.district}.`);
  } else if (fState) {
    scope = 'state';
    reasons.push(`Matched state ${recordJurisdiction.stateCode}.`);
  } else {
    reasons.push('No jurisdiction filter applied.');
  }
  return { matches: true, scope, reasons };
}

/**
 * Reusable Authority schema factory.
 */
export function createAuthorityRecord(input = {}) {
  return Object.freeze({
    schemaKind: 'authority',
    schemaVersion: SCHEMA_VERSION,
    authorityId: String(input.authorityId || '').trim(),
    code: String(input.code || '').trim().toUpperCase(),
    name: String(input.name || '').trim(),
    level: String(input.level || 'district').trim(),
    modes: Object.freeze(Array.isArray(input.modes) ? [...input.modes] : ['bus']),
    stateCode: String(input.stateCode || '').trim().toUpperCase(),
    district: String(input.district || '').trim(),
    officialPortalUrl: String(input.officialPortalUrl || '').trim(),
    jurisdictionKey: String(input.jurisdictionKey || '').trim(),
    dataOrigin: String(input.dataOrigin || 'illustrative_sample').trim(),
  });
}

export function validateAuthority(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Authority must be an object.'] };
  }
  if (!String(record.authorityId || '').trim()) errors.push('Authority requires authorityId.');
  if (!String(record.name || '').trim()) errors.push('Authority requires name.');
  if (!AUTHORITY_LEVELS.includes(record.level)) {
    errors.push(`Authority level must be one of: ${AUTHORITY_LEVELS.join(', ')}.`);
  }
  if (!Array.isArray(record.modes) || record.modes.some((m) => !TRANSIT_MODES.includes(m))) {
    errors.push(`Authority modes must use: ${TRANSIT_MODES.join(', ')}.`);
  }
  if (!String(record.jurisdictionKey || '').trim()) {
    errors.push('Authority requires jurisdictionKey.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Reusable Programme / Facility schema factory.
 */
export function createProgrammeRecord(input = {}) {
  return Object.freeze({
    schemaKind: 'programme',
    schemaVersion: SCHEMA_VERSION,
    programmeId: String(input.programmeId || '').trim(),
    name: String(input.name || '').trim(),
    kind: input.kind === 'facility' ? 'facility' : 'programme',
    concessionCategory: String(input.concessionCategory || 'general_commuter').trim(),
    modes: Object.freeze(Array.isArray(input.modes) ? [...input.modes] : ['bus']),
    description: String(input.description || '').trim(),
    officialGuidanceScope: String(input.officialGuidanceScope || '').trim(),
  });
}

export function validateProgramme(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Programme must be an object.'] };
  }
  if (!String(record.programmeId || '').trim()) errors.push('Programme requires programmeId.');
  if (!String(record.name || '').trim()) errors.push('Programme requires name.');
  if (!['programme', 'facility'].includes(record.kind)) {
    errors.push('Programme kind must be "programme" or "facility".');
  }
  if (!CONCESSION_CATEGORIES.includes(record.concessionCategory)) {
    errors.push(`Invalid concessionCategory: ${record.concessionCategory}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Reusable Status schema factory.
 */
export function createStatusRecord(input = {}) {
  const code = STATUS_VALUES.includes(input.code) ? input.code : 'unavailable';
  return Object.freeze({
    schemaKind: 'status',
    schemaVersion: SCHEMA_VERSION,
    code,
    reason: input.reason ? String(input.reason).trim() : null,
    derivedAt: input.derivedAt ? String(input.derivedAt).trim() : null,
    ageDays: typeof input.ageDays === 'number' ? input.ageDays : null,
    isExplicitOverride: EXPLICIT_OVERRIDE_STATUSES.includes(code),
    requiresReview: ['conflicting', 'stale', 'incomplete', 'awaiting_editorial_review'].includes(code),
  });
}

export function validateStatus(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Status must be an object.'] };
  }
  if (!STATUS_VALUES.includes(record.code)) {
    errors.push(`Status code must be one of: ${STATUS_VALUES.join(', ')}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Derives a document or rule's explicit status, ensuring explicit flags
 * (withdrawn, superseded, conflicting, unavailable, incomplete, awaiting review)
 * always override date-based freshness thresholds.
 */
export function deriveRecordStatus(record = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return createStatusRecord({
      code: 'unavailable',
      reason: 'Missing record payload.',
      derivedAt: referenceDate,
    });
  }
  if (record.lifecycleStatus === 'withdrawn' || record.explicitStatus === 'withdrawn') {
    return createStatusRecord({
      code: 'withdrawn',
      reason: record.withdrawnReason || 'Circular withdrawn by issuing authority.',
      derivedAt: referenceDate,
    });
  }
  if (record.lifecycleStatus === 'superseded' || record.explicitStatus === 'superseded') {
    return createStatusRecord({
      code: 'superseded',
      reason: record.supersededByDocumentId
        ? `Superseded by ${record.supersededByDocumentId}.`
        : 'Superseded by a newer circular version.',
      derivedAt: referenceDate,
    });
  }
  if (record.hasConflict || record.explicitStatus === 'conflicting') {
    return createStatusRecord({
      code: 'conflicting',
      reason: record.conflictNote || 'Conflicting rules detected across active circulars.',
      derivedAt: referenceDate,
    });
  }
  if (record.explicitStatus === 'awaiting_editorial_review' || record.lifecycleStatus === 'draft') {
    return createStatusRecord({
      code: 'awaiting_editorial_review',
      reason: record.editorialReason || 'Pending human editorial review before publication.',
      derivedAt: referenceDate,
    });
  }
  if (record.explicitStatus === 'unavailable' || record.isUnavailable) {
    return createStatusRecord({
      code: 'unavailable',
      reason: record.unavailableReason || 'Verified official circular text is not yet available.',
      derivedAt: referenceDate,
    });
  }
  if (record.explicitStatus === 'incomplete' || record.isIncomplete) {
    return createStatusRecord({
      code: 'incomplete',
      reason: record.incompleteReason || 'One or more required circular fields are missing.',
      derivedAt: referenceDate,
    });
  }

  const checkDate = record.reviewedAt || record.retrievedAt || record.publishedDate || null;
  const ageDays = daysBetweenUtc(checkDate, referenceDate);
  if (ageDays === null) {
    return createStatusRecord({
      code: 'unavailable',
      reason: 'Missing valid review or retrieval timestamp.',
      derivedAt: referenceDate,
      ageDays: null,
    });
  }
  if (ageDays > FRESHNESS_THRESHOLDS.agingMaxDays) {
    return createStatusRecord({
      code: 'stale',
      reason: `Last reviewed/retrieved ${ageDays} days ago (exceeds ${FRESHNESS_THRESHOLDS.agingMaxDays}-day threshold).`,
      derivedAt: referenceDate,
      ageDays,
    });
  }
  if (ageDays > FRESHNESS_THRESHOLDS.currentMaxDays) {
    return createStatusRecord({
      code: 'aging',
      reason: `Last reviewed/retrieved ${ageDays} days ago (review due at ${FRESHNESS_THRESHOLDS.agingMaxDays} days).`,
      derivedAt: referenceDate,
      ageDays,
    });
  }
  return createStatusRecord({
    code: 'verified_current',
    reason: `Reviewed/retrieved ${Math.max(0, ageDays)} days ago within ${FRESHNESS_THRESHOLDS.currentMaxDays}-day window.`,
    derivedAt: referenceDate,
    ageDays: Math.max(0, ageDays),
  });
}

/**
 * Reusable Document (Circular / Notification / Guidance) schema factory.
 */
export function createDocumentRecord(input = {}) {
  return Object.freeze({
    schemaKind: 'document',
    schemaVersion: SCHEMA_VERSION,
    recordLane: RECORD_LANES.AUTHORITY_PUBLISHED,
    documentId: String(input.documentId || '').trim(),
    circularNumber: String(input.circularNumber || '').trim(),
    title: String(input.title || '').trim(),
    documentType: String(input.documentType || 'circular').trim(),
    version: String(input.version || '1.0').trim(),
    supersedesDocumentId: input.supersedesDocumentId ? String(input.supersedesDocumentId).trim() : null,
    supersededByDocumentId: input.supersededByDocumentId ? String(input.supersededByDocumentId).trim() : null,
    authorityId: String(input.authorityId || '').trim(),
    programmeIds: Object.freeze(Array.isArray(input.programmeIds) ? [...input.programmeIds] : []),
    jurisdictionKey: String(input.jurisdictionKey || '').trim(),
    publishedDate: input.publishedDate ? String(input.publishedDate).trim() : null,
    effectiveFrom: input.effectiveFrom ? String(input.effectiveFrom).trim() : null,
    effectiveUntil: input.effectiveUntil ? String(input.effectiveUntil).trim() : null,
    sourceUrl: String(input.sourceUrl || '').trim(),
    retrievedAt: input.retrievedAt ? String(input.retrievedAt).trim() : null,
    reviewedAt: input.reviewedAt ? String(input.reviewedAt).trim() : null,
    lifecycleStatus: String(input.lifecycleStatus || 'active').trim(),
    explicitStatus: input.explicitStatus ? String(input.explicitStatus).trim() : null,
    withdrawnReason: input.withdrawnReason ? String(input.withdrawnReason).trim() : null,
    conflictNote: input.conflictNote ? String(input.conflictNote).trim() : null,
    unavailableReason: input.unavailableReason ? String(input.unavailableReason).trim() : null,
    incompleteReason: input.incompleteReason ? String(input.incompleteReason).trim() : null,
    editorialReason: input.editorialReason ? String(input.editorialReason).trim() : null,
    sensitivityFlag: Boolean(input.sensitivityFlag),
    legalAmbiguityFlag: Boolean(input.legalAmbiguityFlag),
    dataOrigin: String(input.dataOrigin || 'illustrative_sample').trim(),
    plainSummary: String(input.plainSummary || '').trim(),
    officialClauseExcerpt: input.officialClauseExcerpt ? String(input.officialClauseExcerpt).trim() : null,
    transitionNote: input.transitionNote ? String(input.transitionNote).trim() : null,
  });
}

export function validateDocument(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Document must be an object.'] };
  }
  if (!String(record.documentId || '').trim()) errors.push('Document requires documentId.');
  if (!String(record.circularNumber || '').trim()) errors.push('Document requires circularNumber.');
  if (!String(record.title || '').trim()) errors.push('Document requires title.');
  if (!DOCUMENT_TYPES.includes(record.documentType)) {
    errors.push(`Invalid documentType: ${record.documentType}.`);
  }
  if (!String(record.version || '').trim()) errors.push('Document requires version.');
  if (!String(record.authorityId || '').trim()) errors.push('Document requires authorityId.');
  if (!String(record.jurisdictionKey || '').trim()) errors.push('Document requires jurisdictionKey.');
  if (!DOC_LIFECYCLE_STATUSES.includes(record.lifecycleStatus)) {
    errors.push(`Invalid lifecycleStatus: ${record.lifecycleStatus}.`);
  }
  if (!DATA_ORIGINS.includes(record.dataOrigin)) {
    errors.push(`Invalid dataOrigin: ${record.dataOrigin}.`);
  }
  if (record.publishedDate !== null && !parseStrictIsoDate(record.publishedDate)) {
    errors.push('Document publishedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (record.effectiveFrom !== null && !parseStrictIsoDate(record.effectiveFrom)) {
    errors.push('Document effectiveFrom must be a valid YYYY-MM-DD date or null.');
  }
  if (record.effectiveUntil !== null && !parseStrictIsoDate(record.effectiveUntil)) {
    errors.push('Document effectiveUntil must be a valid YYYY-MM-DD date or null.');
  }
  if (record.effectiveFrom && record.effectiveUntil) {
    const start = parseStrictIsoDate(record.effectiveFrom);
    const end = parseStrictIsoDate(record.effectiveUntil);
    if (start && end && end.getTime() < start.getTime()) {
      errors.push('Document effectiveUntil cannot precede effectiveFrom.');
    }
  }
  if (record.retrievedAt !== null && !parseStrictIsoTimestamp(record.retrievedAt)) {
    errors.push('Document retrievedAt must be a valid ISO-8601 timestamp or null.');
  }
  if (record.reviewedAt !== null && !parseStrictIsoTimestamp(record.reviewedAt)) {
    errors.push('Document reviewedAt must be a valid ISO-8601 date/timestamp or null.');
  }
  if (record.explicitStatus !== null && !STATUS_VALUES.includes(record.explicitStatus)) {
    errors.push(`Invalid explicitStatus: ${record.explicitStatus}.`);
  }
  if (record.recordLane !== RECORD_LANES.AUTHORITY_PUBLISHED) {
    errors.push('Official documents must remain in the authority_published lane.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Checks whether two effective date periods overlap. Open-ended periods are
 * treated as extending to infinity on their null boundary.
 */
export function effectivePeriodsOverlap(aFrom, aUntil, bFrom, bUntil) {
  const startA = aFrom ? parseStrictIsoDate(aFrom)?.getTime() : -Infinity;
  const endA = aUntil ? parseStrictIsoDate(aUntil)?.getTime() : Infinity;
  const startB = bFrom ? parseStrictIsoDate(bFrom)?.getTime() : -Infinity;
  const endB = bUntil ? parseStrictIsoDate(bUntil)?.getTime() : Infinity;
  if (Number.isNaN(startA) || Number.isNaN(endA) || Number.isNaN(startB) || Number.isNaN(endB)) {
    return false;
  }
  return startA <= endB && startB <= endA;
}

/**
 * Formats a nullable rule value explicitly without ever coercing null to 0.
 */
export function formatNullableValue(value, unavailableLabel = 'Unavailable') {
  if (value === null || value === undefined || value === '') return unavailableLabel;
  if (Array.isArray(value)) {
    return value.length === 0 ? unavailableLabel : value.join(', ');
  }
  return String(value);
}
