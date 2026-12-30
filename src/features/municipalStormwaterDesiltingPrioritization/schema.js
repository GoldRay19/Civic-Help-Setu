/**
 * @file schema.js
 * @description Structured data models, enumerations, prioritization weights,
 * workflow state machine, and validators for Municipal Stormwater Asset Inventory
 * and Catchment-Level Desilting Prioritization Model (#5794).
 */

export const MODULE_SCHEMA_VERSION = '2026.12.stormwater.v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';

export const FRESHNESS_STATES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const FRESHNESS_THRESHOLDS = Object.freeze({
  CURRENT_DAYS: 30,
  AGING_DAYS: 180,
});

export const DOCUMENT_LIFECYCLE = Object.freeze({
  ACTIVE: 'active',
  SUPERSEDED: 'superseded',
  WITHDRAWN: 'withdrawn',
});

export const ASSET_TYPES = Object.freeze([
  'primary_trunk_drain',
  'secondary_roadside_drain',
  'box_culvert',
  'outfall_sluice_gate',
  'pumping_station',
  'silt_trap_chamber',
  'feeder_channel',
  'stormwater_inlet_grate',
]);

export const NETWORK_TYPES = Object.freeze([
  'stormwater_only',
  'combined_drain',
  'unconfirmed_stormwater_vs_sewer',
]);

export const PRIORITY_TIERS = Object.freeze({
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
  INSUFFICIENT_DATA: 'insufficient_data',
});

export const RECORD_ORIGINS = Object.freeze({
  EXISTING_STORMWATER_CATALOG: 'existing_stormwater_catalog',
  EXISTING_CATCHMENT_AUDIT: 'existing_catchment_audit',
  OFFICIAL_PORTAL_REFERENCE: 'official_portal_reference',
  ILLUSTRATIVE_TEMPLATE: 'illustrative_template',
  CITIZEN_LOCAL_DRAFT: 'citizen_local_draft',
  PUBLIC_INFO_SUBMISSION: 'public_info_submission',
});

export const RECORD_LAYERS = Object.freeze([
  'catchment',
  'asset',
  'maintenance_package',
  'source_reference',
]);

export const PACKET_STATUSES = Object.freeze({
  DRAFT: 'draft',
  LOCAL_VALIDATED: 'local_validated',
  READY_FOR_OFFICIAL_CHANNEL: 'ready_for_official_channel',
  SUBMITTED_EXTERNALLY_BY_CITIZEN: 'submitted_externally_by_citizen',
  AWAITING_AUTHORITY_RESPONSE: 'awaiting_authority_response',
  NEEDS_REVERIFICATION: 'needs_reverification',
  CLOSED_BY_CITIZEN: 'closed_by_citizen',
  WITHDRAWN_BY_CITIZEN: 'withdrawn_by_citizen',
});

/**
 * Enforced local preparation state machine.
 * Never represents live government approval, work-order completion, or dispatch.
 */
export const ALLOWED_PACKET_TRANSITIONS = Object.freeze({
  [PACKET_STATUSES.DRAFT]: Object.freeze([
    PACKET_STATUSES.LOCAL_VALIDATED,
    PACKET_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [PACKET_STATUSES.LOCAL_VALIDATED]: Object.freeze([
    PACKET_STATUSES.READY_FOR_OFFICIAL_CHANNEL,
    PACKET_STATUSES.DRAFT,
    PACKET_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [PACKET_STATUSES.READY_FOR_OFFICIAL_CHANNEL]: Object.freeze([
    PACKET_STATUSES.SUBMITTED_EXTERNALLY_BY_CITIZEN,
    PACKET_STATUSES.NEEDS_REVERIFICATION,
    PACKET_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [PACKET_STATUSES.SUBMITTED_EXTERNALLY_BY_CITIZEN]: Object.freeze([
    PACKET_STATUSES.AWAITING_AUTHORITY_RESPONSE,
    PACKET_STATUSES.NEEDS_REVERIFICATION,
    PACKET_STATUSES.CLOSED_BY_CITIZEN,
  ]),
  [PACKET_STATUSES.AWAITING_AUTHORITY_RESPONSE]: Object.freeze([
    PACKET_STATUSES.CLOSED_BY_CITIZEN,
    PACKET_STATUSES.NEEDS_REVERIFICATION,
  ]),
  [PACKET_STATUSES.NEEDS_REVERIFICATION]: Object.freeze([
    PACKET_STATUSES.LOCAL_VALIDATED,
    PACKET_STATUSES.WITHDRAWN_BY_CITIZEN,
  ]),
  [PACKET_STATUSES.CLOSED_BY_CITIZEN]: Object.freeze([]),
  [PACKET_STATUSES.WITHDRAWN_BY_CITIZEN]: Object.freeze([]),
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

/**
 * Transparent, illustrative catchment-level desilting prioritization weights.
 * Sums to 100. Missing inputs are NEVER coerced to zero; catchments missing
 * required fields are marked `insufficient_data` instead of ranked.
 */
export const PRIORITIZATION_MODEL_VERSION = 'illustrative-weighted-v1.0';
export const PRIORITIZATION_WEIGHTS = Object.freeze({
  floodRecurrenceScore: 30, // 0..100 scale from published chronic waterlogging history
  siltationRatioPct: 25, // 0..100% of channel cross-section reported silted
  outfallBottleneckScore: 20, // 0..100 (0 = unobstructed, 50 = partial constriction, 100 = severe/tidal lock)
  criticalFacilityExposureScore: 15, // 0..100 (hospitals, schools, transit corridors nearby)
  daysSinceLastDesilting: 10, // normalized: 0 days => 0, >=365 days => 100
});

export const WORKFLOW_STEPS = Object.freeze([
  {
    id: 1,
    key: 'jurisdiction',
    titleEn: 'Jurisdiction & Journey',
    titleHi: 'क्षेत्राधिकार और यात्रा',
    summaryEn: 'Select your state, district, municipality, and citizen journey without mixing records from different authorities.',
    summaryHi: 'अलग-अलग विभागों के रिकॉर्ड मिलाए बिना अपना राज्य, ज़िला, नगरपालिका और यात्रा चुनें।',
  },
  {
    id: 2,
    key: 'asset_source',
    titleEn: 'Catchment, Asset & Source',
    titleHi: 'कैचमेंट, परिसंपत्ति और स्रोत',
    summaryEn: 'Link a stormwater catchment or masked asset code, responsible office, and dated official notice.',
    summaryHi: 'स्टॉर्मवॉटर कैचमेंट या कोड, ज़िम्मेदार कार्यालय और दिनांकित आधिकारिक सूचना जोड़ें।',
  },
  {
    id: 3,
    key: 'observations',
    titleEn: 'Observed Conditions & Inputs',
    titleHi: 'दर्ज स्थितियाँ और आँकड़े',
    summaryEn: 'Record neutral public observations and any published desilting parameters (leave blank if unpublished).',
    summaryHi: 'तटस्थ सार्वजनिक अवलोकन और प्रकाशित डिसिल्टिंग आँकड़े लिखें (अप्रकाशित होने पर खाली छोड़ें)।',
  },
  {
    id: 4,
    key: 'review',
    titleEn: 'Validation & Prioritization Check',
    titleHi: 'सत्यापन और प्राथमिकता जाँच',
    summaryEn: 'Inspect warnings, missing-data protection, privacy redactions, duplicate alerts, and official escalation offices.',
    summaryHi: 'चेतावनियाँ, गोपनीयता सुरक्षा, डुप्लिकेट संकेत और आधिकारिक शिकायत कार्यालय जाँचें।',
  },
  {
    id: 5,
    key: 'packet',
    titleEn: 'Save, History & Citizen View',
    titleHi: 'सहेजें, इतिहास और नागरिक प्रति',
    summaryEn: 'Save locally on this device, inspect the auditable event log, print, or export TXT/JSON/CSV.',
    summaryHi: 'इस डिवाइस पर निजी रूप से सहेजें, घटना इतिहास देखें, प्रिंट करें या TXT/JSON/CSV डाउनलोड करें।',
  },
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return false;
  return new Date(parsed).toISOString().slice(0, 10) === value;
}

export function validateLocation(location) {
  const errors = [];
  if (!location || typeof location !== 'object') {
    return { valid: false, errors: ['Location record must be an object.'] };
  }
  for (const field of ['stateCode', 'stateName', 'district', 'municipality', 'jurisdictionKey']) {
    if (!location[field] || typeof location[field] !== 'string') {
      errors.push(`${field} is required.`);
    }
  }
  if (
    location.jurisdictionKey &&
    location.stateCode &&
    !String(location.jurisdictionKey).startsWith(`${location.stateCode}/`)
  ) {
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
  if (
    office.lastVerifiedAt !== null &&
    office.lastVerifiedAt !== undefined &&
    !isValidIsoDate(office.lastVerifiedAt)
  ) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD or null.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateSourceDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Source document must be an object.'] };
  }
  for (const field of ['documentId', 'familyId', 'title', 'publisher', 'stateCode', 'authorityId', 'version']) {
    if (!doc[field] || typeof doc[field] !== 'string') {
      errors.push(`${field} is required.`);
    }
  }
  if (!Object.values(DOCUMENT_LIFECYCLE).includes(doc.lifecycleState)) {
    errors.push(`lifecycleState must be one of ${Object.values(DOCUMENT_LIFECYCLE).join(', ')}.`);
  }
  if (doc.url !== null && doc.url !== undefined && doc.url !== '' && !String(doc.url).startsWith('https://')) {
    errors.push('url must use https:// when provided.');
  }
  for (const field of ['publicationDate', 'effectiveDate', 'lastVerifiedAt']) {
    const val = doc[field];
    if (val !== null && val !== undefined && val !== '' && !isValidIsoDate(val)) {
      errors.push(`${field} must be YYYY-MM-DD or null.`);
    }
  }
  if (doc.lifecycleState === DOCUMENT_LIFECYCLE.SUPERSEDED && !doc.supersededById) {
    errors.push('Superseded document must include supersededById.');
  }
  if (doc.lifecycleState === DOCUMENT_LIFECYCLE.WITHDRAWN && !doc.withdrawnReason) {
    errors.push('Withdrawn document must include withdrawnReason.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAssetRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Asset record must be an object.'] };
  }
  for (const field of [
    'recordId',
    'authorityId',
    'stateCode',
    'district',
    'municipality',
    'jurisdictionKey',
    'title',
    'recordOrigin',
    'recordLayer',
  ]) {
    if (!record[field] || typeof record[field] !== 'string') {
      errors.push(`${field} is required.`);
    }
  }
  if (record.assetType && !ASSET_TYPES.includes(record.assetType)) {
    errors.push(`Unknown assetType: ${record.assetType}.`);
  }
  if (record.networkType && !NETWORK_TYPES.includes(record.networkType)) {
    errors.push(`Unknown networkType: ${record.networkType}.`);
  }
  if (!Array.isArray(record.sourceDocumentIds) || record.sourceDocumentIds.length === 0) {
    errors.push('At least one sourceDocumentId is required.');
  }
  if (record.jurisdictionKey && record.stateCode && !record.jurisdictionKey.startsWith(`${record.stateCode}/`)) {
    errors.push('jurisdictionKey must match stateCode prefix (no cross-authority mixing).');
  }
  for (const numField of ['lengthMeters', 'designCapacityCumecs', 'siltationRatioPct', 'floodRecurrenceScore']) {
    const val = record[numField];
    if (val !== null && val !== undefined && (typeof val !== 'number' || !Number.isFinite(val) || val < 0)) {
      errors.push(`${numField} must be a non-negative number or null (unavailable).`);
    }
  }
  for (const dateField of ['publicationDate', 'lastVerifiedAt', 'lastDesiltedDate']) {
    const val = record[dateField];
    if (val !== null && val !== undefined && !isValidIsoDate(val)) {
      errors.push(`${dateField} must be YYYY-MM-DD or null.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateAuditEvent(event) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Audit event must be an object.'] };
  }
  for (const field of ['eventId', 'timestamp', 'actorRole', 'action', 'toStatus', 'sourceAttribution']) {
    if (!event[field] || typeof event[field] !== 'string') {
      errors.push(`${field} is required.`);
    }
  }
  return { valid: errors.length === 0, errors };
}
