/**
 * @file schema.js
 * @description Structured data schemas, enums, status transitions, and strict
 * validation helpers for the Government Hostel Resident Safeguarding,
 * Inspection Findings and Corrective Action Tracker (#5795).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs.government_hostel_safeguarding_tracker.v1';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  currentMaxDays: 30,
  agingMaxDays: 180,
});

export const HOSTEL_CATEGORIES = Object.freeze([
  'sc_st_welfare_hostel',
  'bc_obc_minority_hostel',
  'residential_school_emrs',
  'womens_working_hostel',
  'university_public_hostel',
]);

export const FINDING_CATEGORIES = Object.freeze([
  'safeguarding_supervision',
  'fire_electrical_safety',
  'water_sanitation_hygiene',
  'mess_food_safety',
  'structural_accessibility',
  'grievance_redressal_desk',
  'cctv_entry_security',
]);

export const DATA_STATUS_VALUES = Object.freeze([
  'verified_current',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
  'superseded',
  'withdrawn',
]);

export const DATA_ORIGINS = Object.freeze([
  'official_reference',
  'illustrative_sample',
  'guidance_awaiting_verification',
]);

export const DOC_LIFECYCLE_STATUSES = Object.freeze([
  'active',
  'superseded',
  'withdrawn',
]);

export const CORRECTIVE_ACTION_STAGES = Object.freeze([
  'open',
  'in_progress',
  'verification_pending',
  'closed_per_notice',
  'unavailable',
]);

export const LOCAL_WORKFLOW_STATUSES = Object.freeze([
  'draft',
  'prepared_locally',
  'awaiting_official_acknowledgement',
  'follow_up_noted',
  'closed_locally',
]);

export const WORKFLOW_STATUS_TRANSITIONS = Object.freeze({
  draft: Object.freeze(['prepared_locally']),
  prepared_locally: Object.freeze(['awaiting_official_acknowledgement', 'follow_up_noted', 'closed_locally']),
  awaiting_official_acknowledgement: Object.freeze(['follow_up_noted', 'closed_locally']),
  follow_up_noted: Object.freeze(['awaiting_official_acknowledgement', 'closed_locally']),
  closed_locally: Object.freeze([]),
});

export const SEVERITY_LEVELS = Object.freeze([
  'critical_life_safety',
  'high_safeguarding',
  'moderate_maintenance',
  'advisory_documentation',
  'unavailable',
]);

/**
 * Parses a YYYY-MM-DD ISO date strictly, rejecting calendar rollovers like 2026-02-31.
 * @param {string|null|undefined} input
 * @returns {Date|null}
 */
export function parseStrictIsoDate(input) {
  if (typeof input !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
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
 * Builds a canonical jurisdiction key without mixing different authorities.
 * @param {string} stateCode
 * @param {string} district
 * @param {string} municipalityOrBlock
 * @returns {string}
 */
export function buildJurisdictionKey(stateCode, district = '', municipalityOrBlock = '') {
  const s = String(stateCode || '').trim().toUpperCase();
  const d = String(district || '').trim();
  const m = String(municipalityOrBlock || '').trim();
  return [s, d, m].filter(Boolean).join('/');
}

/**
 * Checks whether a list of records spans more than one authorityId.
 * @param {Array<{authorityId?: string}>} records
 * @returns {{ hasMixing: boolean, authorityIds: string[] }}
 */
export function detectAuthorityMixing(records = []) {
  const unique = new Set();
  for (const rec of records) {
    if (rec && typeof rec.authorityId === 'string' && rec.authorityId.trim()) {
      unique.add(rec.authorityId.trim());
    }
  }
  const authorityIds = Array.from(unique);
  return {
    hasMixing: authorityIds.length > 1,
    authorityIds,
  };
}

/**
 * Validates a participating responsible office record.
 */
export function validateOfficeRecord(office) {
  const errors = [];
  if (!office || typeof office !== 'object') {
    return { valid: false, errors: ['Office record must be an object.'] };
  }
  if (!office.officeId || typeof office.officeId !== 'string') {
    errors.push('officeId is required.');
  }
  if (!office.officeName || typeof office.officeName !== 'string') {
    errors.push('officeName is required.');
  }
  if (!office.authorityId || typeof office.authorityId !== 'string') {
    errors.push('authorityId is required.');
  }
  if (!office.stateCode || typeof office.stateCode !== 'string') {
    errors.push('stateCode is required.');
  }
  if (!office.tier || !['local_body', 'district', 'state', 'central'].includes(office.tier)) {
    errors.push('tier must be local_body, district, state, or central.');
  }
  if (office.lastVerifiedDate !== null && !parseStrictIsoDate(office.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a source document or official notice provenance record.
 */
export function validateSourceDocument(doc, { isOfficialUrl } = {}) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Source document must be an object.'] };
  }
  if (!doc.documentId || typeof doc.documentId !== 'string') {
    errors.push('documentId is required.');
  }
  if (!doc.title || typeof doc.title !== 'string') {
    errors.push('title is required.');
  }
  if (!doc.authorityId || typeof doc.authorityId !== 'string') {
    errors.push('authorityId is required.');
  }
  if (!doc.publisher || typeof doc.publisher !== 'string') {
    errors.push('publisher is required.');
  }
  if (!doc.version || typeof doc.version !== 'string') {
    errors.push('version is required.');
  }
  if (!DOC_LIFECYCLE_STATUSES.includes(doc.lifecycleStatus)) {
    errors.push(`lifecycleStatus must be one of: ${DOC_LIFECYCLE_STATUSES.join(', ')}.`);
  }
  if (doc.lifecycleStatus === 'superseded' && !doc.supersededById) {
    errors.push('Superseded document must reference supersededById.');
  }
  if (doc.lifecycleStatus === 'withdrawn' && !doc.withdrawnReason) {
    errors.push('Withdrawn document must include withdrawnReason.');
  }
  if (doc.publicationDate !== null && !parseStrictIsoDate(doc.publicationDate)) {
    errors.push('publicationDate must be a valid YYYY-MM-DD date or null.');
  }
  if (doc.effectiveDate !== null && !parseStrictIsoDate(doc.effectiveDate)) {
    errors.push('effectiveDate must be a valid YYYY-MM-DD date or null.');
  }
  if (doc.lastVerifiedDate !== null && !parseStrictIsoDate(doc.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (doc.sourceUrl) {
    if (typeof isOfficialUrl === 'function' && !isOfficialUrl(doc.sourceUrl)) {
      errors.push('sourceUrl must use HTTPS and point to an official government/statutory domain.');
    }
  } else if (doc.dataStatus !== 'unavailable') {
    errors.push('sourceUrl is required unless dataStatus is unavailable.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an auditable event history item.
 */
export function validateAuditEvent(event) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Audit event must be an object.'] };
  }
  if (!event.eventId || typeof event.eventId !== 'string') {
    errors.push('eventId is required.');
  }
  if (!event.timestamp || typeof event.timestamp !== 'string' || Number.isNaN(Date.parse(event.timestamp))) {
    errors.push('timestamp must be a valid ISO date/time string.');
  }
  if (!event.status || typeof event.status !== 'string') {
    errors.push('status is required.');
  }
  if (!event.sourceAttribution || typeof event.sourceAttribution !== 'string') {
    errors.push('sourceAttribution is required.');
  }
  if (!event.summary || typeof event.summary !== 'string') {
    errors.push('summary is required.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a structured hostel safeguarding, inspection & corrective action record.
 */
export function validateHostelRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Hostel record must be an object.'] };
  }
  const requiredStrings = [
    'recordId',
    'title',
    'maskedFacilityCode',
    'stateCode',
    'stateName',
    'district',
    'municipalityOrBlock',
    'authorityId',
    'authorityName',
    'responsibleOfficeId',
  ];
  for (const field of requiredStrings) {
    if (!record[field] || typeof record[field] !== 'string') {
      errors.push(`${field} is required.`);
    }
  }
  if (!HOSTEL_CATEGORIES.includes(record.hostelCategory)) {
    errors.push(`hostelCategory must be one of: ${HOSTEL_CATEGORIES.join(', ')}.`);
  }
  if (!DATA_ORIGINS.includes(record.dataOrigin)) {
    errors.push(`dataOrigin must be one of: ${DATA_ORIGINS.join(', ')}.`);
  }
  if (!DATA_STATUS_VALUES.includes(record.explicitDataStatus)) {
    errors.push(`explicitDataStatus must be one of: ${DATA_STATUS_VALUES.join(', ')}.`);
  }
  const expectedKey = buildJurisdictionKey(record.stateCode, record.district, record.municipalityOrBlock);
  if (record.jurisdictionKey !== expectedKey) {
    errors.push(`jurisdictionKey must match "${expectedKey}".`);
  }
  if (record.publicationDate !== null && !parseStrictIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be a valid YYYY-MM-DD date or null.');
  }
  if (record.lastInspectionDate !== null && !parseStrictIsoDate(record.lastInspectionDate)) {
    errors.push('lastInspectionDate must be a valid YYYY-MM-DD date or null.');
  }
  if (record.lastVerifiedDate !== null && !parseStrictIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  if (record.explicitDataStatus === 'conflicting' && (!Array.isArray(record.conflictDetails) || record.conflictDetails.length < 2)) {
    errors.push('Conflicting records must list at least 2 conflictDetails entries.');
  }
  if (record.openFindingsCount !== null && (typeof record.openFindingsCount !== 'number' || record.openFindingsCount < 0)) {
    errors.push('openFindingsCount must be a non-negative number or null (never guessed).');
  }
  if (record.closedActionsCount !== null && (typeof record.closedActionsCount !== 'number' || record.closedActionsCount < 0)) {
    errors.push('closedActionsCount must be a non-negative number or null (never guessed).');
  }
  if (!Array.isArray(record.sourceDocumentIds)) {
    errors.push('sourceDocumentIds must be an array.');
  }
  if (!Array.isArray(record.auditHistory) || record.auditHistory.length === 0) {
    errors.push('auditHistory must contain at least one event.');
  } else {
    for (const evt of record.auditHistory) {
      const evtResult = validateAuditEvent(evt);
      if (!evtResult.valid) {
        errors.push(...evtResult.errors.map((err) => `auditHistory: ${err}`));
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a public-information submission queued locally for admin review.
 */
export function validatePublicSubmission(input, { isOfficialUrl } = {}) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Submission must be an object.'] };
  }
  if (!input.title || String(input.title).trim().length < 8) {
    errors.push('Title must be at least 8 characters.');
  }
  if (!input.stateCode || !String(input.stateCode).trim()) {
    errors.push('State/UT is required.');
  }
  if (!input.authorityId || !String(input.authorityId).trim()) {
    errors.push('Responsible authority is required.');
  }
  if (!input.version || !String(input.version).trim()) {
    errors.push('Document or notice version/reference is required.');
  }
  if (!input.summary || String(input.summary).trim().length < 20) {
    errors.push('Factual summary must be at least 20 characters.');
  }
  if (input.sourceUrl) {
    if (typeof isOfficialUrl === 'function' && !isOfficialUrl(input.sourceUrl)) {
      errors.push('Source URL must use HTTPS and belong to an official government/statutory domain.');
    }
  } else {
    errors.push('Official HTTPS source URL is required for review.');
  }
  if (input.publicationDate && !parseStrictIsoDate(input.publicationDate)) {
    errors.push('Publication date must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}
