/**
 * @file schema.js
 * @description Structured data schemas, lifecycle enums, workflow stages,
 * auditable transition state machine, and validators for State Public
 * Distribution Ration Stock Allocation and Fair Price Shop Exception Monitor (#5801).
 */

export const MODULE_SCHEMA_VERSION = '2026.12.v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const FRESHNESS_STATES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const DOCUMENT_LIFECYCLE = Object.freeze({
  ACTIVE: 'active',
  SUPERSEDED: 'superseded',
  WITHDRAWN: 'withdrawn',
});

export const EXCEPTION_CATEGORIES = Object.freeze([
  'stock_out_vs_ledger',
  'allocation_mismatch',
  'short_weighment',
  'overcharging',
  'missing_pos_slip',
  'biometric_epos_failure',
  'dealer_change_notice',
  'stale_or_missing_board',
  'shop_closed_hours',
  'rule_conflict_review',
]);

export const COMMODITIES = Object.freeze([
  'combined_foodgrain',
  'rice',
  'wheat',
  'coarse_grain',
  'sugar',
]);

export const CARD_CATEGORIES = Object.freeze([
  'AAY',
  'PHH',
  'STATE_PRIORITY',
  'UNKNOWN',
]);

export const RECORD_ORIGINS = Object.freeze({
  EXISTING_DIRECTORY_SNAPSHOT: 'existing_directory_snapshot',
  ILLUSTRATIVE_ALLOCATION_FIXTURE: 'illustrative_allocation_fixture',
  OFFICIAL_NOTICE_REFERENCE: 'official_notice_reference',
  CITIZEN_LOCAL_DRAFT: 'citizen_local_draft',
  PUBLIC_INFO_SUBMISSION: 'public_info_submission',
});

export const EXCEPTION_STATUSES = Object.freeze({
  DRAFT: 'draft',
  LOCAL_VALIDATED: 'local_validated',
  READY_FOR_OFFICIAL_CHANNEL: 'ready_for_official_channel',
  LOGGED_EXTERNALLY_BY_CITIZEN: 'logged_externally_by_citizen',
  AWAITING_AUTHORITY_RESPONSE: 'awaiting_authority_response',
  NEEDS_REVERIFICATION: 'needs_reverification',
  CLOSED_BY_CITIZEN: 'closed_by_citizen',
  WITHDRAWN_BY_CITIZEN: 'withdrawn_by_citizen',
});

/**
 * Enforced local preparation state transitions.
 * These NEVER represent live government case status.
 */
export const ALLOWED_EXCEPTION_TRANSITIONS = Object.freeze({
  [EXCEPTION_STATUSES.DRAFT]: Object.freeze([
    EXCEPTION_STATUSES.LOCAL_VALIDATED,
    EXCEPTION_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [EXCEPTION_STATUSES.LOCAL_VALIDATED]: Object.freeze([
    EXCEPTION_STATUSES.READY_FOR_OFFICIAL_CHANNEL,
    EXCEPTION_STATUSES.DRAFT,
    EXCEPTION_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [EXCEPTION_STATUSES.READY_FOR_OFFICIAL_CHANNEL]: Object.freeze([
    EXCEPTION_STATUSES.LOGGED_EXTERNALLY_BY_CITIZEN,
    EXCEPTION_STATUSES.NEEDS_REVERIFICATION,
    EXCEPTION_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [EXCEPTION_STATUSES.LOGGED_EXTERNALLY_BY_CITIZEN]: Object.freeze([
    EXCEPTION_STATUSES.AWAITING_AUTHORITY_RESPONSE,
    EXCEPTION_STATUSES.NEEDS_REVERIFICATION,
    EXCEPTION_STATUSES.CLOSED_BY_CITIZEN,
  ]),
  [EXCEPTION_STATUSES.AWAITING_AUTHORITY_RESPONSE]: Object.freeze([
    EXCEPTION_STATUSES.CLOSED_BY_CITIZEN,
    EXCEPTION_STATUSES.NEEDS_REVERIFICATION,
  ]),
  [EXCEPTION_STATUSES.NEEDS_REVERIFICATION]: Object.freeze([
    EXCEPTION_STATUSES.LOCAL_VALIDATED,
    EXCEPTION_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [EXCEPTION_STATUSES.CLOSED_BY_CITIZEN]: Object.freeze([]),
  [EXCEPTION_STATUSES.WITHDRAWN_BY_CITIZEN]: Object.freeze([]),
});

export const ADMIN_SUBMISSION_STATUSES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  APPROVED_FOR_CATALOG_PR: 'approved_for_catalog_pr',
  DUPLICATE: 'duplicate',
  NEEDS_CORRECTION: 'needs_correction',
  FLAGGED_CONFLICTING: 'flagged_conflicting',
  REJECTED: 'rejected',
});

export const ALLOWED_ADMIN_DECISIONS = Object.freeze([
  ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR,
  ADMIN_SUBMISSION_STATUSES.DUPLICATE,
  ADMIN_SUBMISSION_STATUSES.NEEDS_CORRECTION,
  ADMIN_SUBMISSION_STATUSES.FLAGGED_CONFLICTING,
  ADMIN_SUBMISSION_STATUSES.REJECTED,
]);

export const WORKFLOW_STEPS = Object.freeze([
  {
    id: 1,
    key: 'jurisdiction',
    titleEn: 'Jurisdiction & Journey',
    titleHi: 'क्षेत्राधिकार और यात्रा',
    summaryEn: 'Choose your state, district, local body, and participating office without mixing rules across authorities.',
    summaryHi: 'अलग-अलग विभागों के नियम मिलाए बिना अपना राज्य, ज़िला और स्थानीय क्षेत्र चुनें।',
  },
  {
    id: 2,
    key: 'shop_source',
    titleEn: 'Shop & Source Context',
    titleHi: 'दुकान और स्रोत संदर्भ',
    summaryEn: 'Link a Fair Price Shop reference code, allocation month, and dated official notice.',
    summaryHi: 'राशन दुकान कोड, आवंटन माह और दिनांकित आधिकारिक सूचना जोड़ें।',
  },
  {
    id: 3,
    key: 'details',
    titleEn: 'Allocation & Exception Details',
    titleHi: 'आवंटन और अपवाद विवरण',
    summaryEn: 'Record publicly displayed stock board figures (leave blank if unpublished) and exception details.',
    summaryHi: 'सार्वजनिक स्टॉक बोर्ड के आँकड़े (अप्रकाशित होने पर खाली छोड़ें) और अपवाद विवरण लिखें।',
  },
  {
    id: 4,
    key: 'review',
    titleEn: 'Validation & Review',
    titleHi: 'सत्यापन और समीक्षा',
    summaryEn: 'Check warnings, privacy redactions, duplicate alerts, and official escalation offices.',
    summaryHi: 'चेतावनियाँ, गोपनीयता सुरक्षा, डुप्लिकेट संकेत और आधिकारिक शिकायत कार्यालय जाँचें।',
  },
  {
    id: 5,
    key: 'packet',
    titleEn: 'Save & Citizen Packet',
    titleHi: 'सहेजें और नागरिक सारांश',
    summaryEn: 'Save locally on this device, inspect the auditable event log, print, or download JSON/CSV/TXT.',
    summaryHi: 'इस डिवाइस पर निजी रूप से सहेजें, घटना इतिहास देखें, प्रिंट करें या सारांश डाउनलोड करें।',
  },
]);

export const FRESHNESS_THRESHOLDS = Object.freeze({
  CURRENT_DAYS: 30,
  AGING_DAYS: 180,
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MONTH_RE = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isValidYearMonth(value, maxMonth = DEFAULT_REFERENCE_DATE.slice(0, 7)) {
  if (typeof value !== 'string' || !YEAR_MONTH_RE.test(value)) return false;
  return value <= maxMonth;
}

export function validateLocation(location) {
  const errors = [];
  if (!location || typeof location !== 'object') {
    return { valid: false, errors: ['Location record must be an object.'] };
  }
  if (!location.stateCode || typeof location.stateCode !== 'string') errors.push('stateCode is required.');
  if (!location.stateName || typeof location.stateName !== 'string') errors.push('stateName is required.');
  if (!location.district || typeof location.district !== 'string') errors.push('district is required.');
  if (!location.municipalityOrBlock || typeof location.municipalityOrBlock !== 'string') {
    errors.push('municipalityOrBlock is required.');
  }
  if (!location.jurisdictionKey || !String(location.jurisdictionKey).startsWith(`${location.stateCode}/`)) {
    errors.push('jurisdictionKey must start with stateCode/.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateResponsibleOffice(office) {
  const errors = [];
  if (!office || typeof office !== 'object') {
    return { valid: false, errors: ['Responsible office must be an object.'] };
  }
  for (const field of ['officeId', 'authorityId', 'stateCode', 'level', 'name', 'role']) {
    if (!office[field] || typeof office[field] !== 'string') {
      errors.push(`${field} is required.`);
    }
  }
  if (office.officialPortalUrl && !String(office.officialPortalUrl).startsWith('https://')) {
    errors.push('officialPortalUrl must use https:// when provided.');
  }
  if (office.lastVerifiedAt !== null && office.lastVerifiedAt !== undefined && !isValidIsoDate(office.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateSourceDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Source document must be an object.'] };
  }
  for (const field of ['documentId', 'familyId', 'title', 'publisher', 'stateCode', 'authorityId', 'version']) {
    if (!doc[field] || typeof doc[field] !== 'string') errors.push(`${field} is required.`);
  }
  if (!Object.values(DOCUMENT_LIFECYCLE).includes(doc.lifecycleState)) {
    errors.push(`lifecycleState must be one of ${Object.values(DOCUMENT_LIFECYCLE).join(', ')}.`);
  }
  if (doc.url !== null && doc.url !== undefined && doc.url !== '' && !String(doc.url).startsWith('https://')) {
    errors.push('url must use https:// when provided.');
  }
  for (const dateField of ['publicationDate', 'effectiveDate', 'lastVerifiedAt']) {
    const val = doc[dateField];
    if (val !== null && val !== undefined && val !== '' && !isValidIsoDate(val)) {
      errors.push(`${dateField} must be YYYY-MM-DD or null.`);
    }
  }
  if (doc.lifecycleState === DOCUMENT_LIFECYCLE.SUPERSEDED && !doc.supersededById) {
    errors.push('Superseded document must reference supersededById.');
  }
  if (doc.lifecycleState === DOCUMENT_LIFECYCLE.WITHDRAWN && !doc.withdrawnReason) {
    errors.push('Withdrawn document must provide withdrawnReason.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAllocationRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Allocation record must be an object.'] };
  }
  for (const field of ['recordId', 'authorityId', 'stateCode', 'district', 'municipalityOrBlock', 'jurisdictionKey', 'title', 'recordOrigin']) {
    if (!record[field] || typeof record[field] !== 'string') errors.push(`${field} is required.`);
  }
  if (!Array.isArray(record.sourceDocumentIds) || record.sourceDocumentIds.length === 0) {
    errors.push('At least one sourceDocumentId is required.');
  }
  for (const qtyField of ['allocatedQuintals', 'distributedQuintals', 'reportedClosingQuintals']) {
    const val = record[qtyField];
    if (val !== null && val !== undefined && (typeof val !== 'number' || !Number.isFinite(val) || val < 0)) {
      errors.push(`${qtyField} must be a non-negative number or null (unavailable).`);
    }
  }
  if (record.publicationDate !== null && record.publicationDate !== undefined && !isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be YYYY-MM-DD or null.');
  }
  if (record.lastVerifiedAt !== null && record.lastVerifiedAt !== undefined && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD or null.');
  }
  if (record.jurisdictionKey && record.stateCode && !record.jurisdictionKey.startsWith(`${record.stateCode}/`)) {
    errors.push('jurisdictionKey must match stateCode prefix (no cross-authority mixing).');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAuditEvent(event) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Audit event must be an object.'] };
  }
  for (const field of ['eventId', 'timestamp', 'actorRole', 'action', 'toStatus']) {
    if (!event[field] || typeof event[field] !== 'string') errors.push(`${field} is required.`);
  }
  return { valid: errors.length === 0, errors };
}
