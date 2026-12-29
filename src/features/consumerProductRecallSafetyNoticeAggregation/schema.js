/**
 * @file schema.js
 * @description Versioned domain models, workflow stages, status enums, and
 * strict validation helpers for Consumer Product Recall and Public Safety
 * Notice Aggregation (#7488).
 *
 * Design guarantees:
 * - Official regulator/manufacturer notices are strictly separated from
 *   unverified citizen observations (`recordOrigin`).
 * - Dates are validated as strict calendar ISO dates (`YYYY-MM-DD`) or `null`.
 * - Missing fields are preserved explicitly and never inferred or fabricated.
 */

export const SCHEMA_VERSION = '2026.12.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const DEFAULT_MAX_AGE_DAYS = 180;
export const AGING_THRESHOLD_DAYS = 90;
export const MAX_LOCAL_REPORTS = 40;
export const MAX_AUDIT_ENTRIES = 120;
export const MAX_CHECKLIST_ITEMS = 40;

export const RECORD_ORIGINS = Object.freeze({
  OFFICIAL_REGULATOR: 'official_regulator',
  OFFICIAL_MANUFACTURER: 'official_manufacturer',
  USER_REPORT: 'user_report',
});

export const AUTHORITY_TYPES = Object.freeze({
  REGULATOR: 'regulator',
  STANDARDS_BODY: 'standards_body',
  STATE_REGULATOR: 'state_regulator',
  CONSUMER_COMMISSION: 'consumer_commission',
  MANUFACTURER_VOLUNTARY: 'manufacturer_voluntary',
});

export const NOTICE_STATUSES = Object.freeze([
  'active_recall',
  'amended',
  'superseded',
  'closed_resolved',
  'conflicting_notice',
  'awaiting_verification',
  'unavailable',
]);

export const HAZARD_SEVERITIES = Object.freeze([
  'critical_safety',
  'moderate_hazard',
  'advisory_precaution',
  'unspecified',
]);

export const REMEDY_TYPES = Object.freeze([
  'stop_use_return_refund',
  'free_repair_replacement',
  'batch_quarantine_dispose',
  'dealer_inspection',
  'not_specified',
]);

export const FRESHNESS_STATES = Object.freeze([
  'fresh',
  'aging',
  'stale',
  'missing_date',
  'invalid_date',
  'future_date',
]);

export const CONFIDENCE_BANDS = Object.freeze([
  'high_official_dated',
  'moderate_verify_amendment',
  'low_stale_or_incomplete',
  'unresolved_conflict',
  'unverified_user_report',
]);

export const REVIEW_DECISIONS = Object.freeze([
  'pending_review',
  'needs_clarification',
  'corroborated_official_match',
  'escalated_conflict_review',
  'dismissed_no_official_basis',
]);

export const PROCESS_STAGES = Object.freeze([
  Object.freeze({
    id: 'ingestion_triage',
    stepNumber: 1,
    title: 'Ingestion & Source Triage',
    plainTitle: '1. Gather & check source origin',
    description:
      'Separate official regulator notices, manufacturer voluntary bulletins, and unverified citizen observations before review.',
  }),
  Object.freeze({
    id: 'source_verification',
    stepNumber: 2,
    title: 'Freshness & Jurisdiction Verification',
    plainTitle: '2. Verify dates, region & missing fields',
    description:
      'Validate ISO publication/verification dates, flag records older than the freshness threshold, and keep unknown jurisdictions quarantined from national results.',
  }),
  Object.freeze({
    id: 'conflict_review',
    stepNumber: 3,
    title: 'Conflict & Supersession Review',
    plainTitle: '3. Review conflicting or replaced notices',
    description:
      'Compare disagreeing notices side by side on batch codes, jurisdiction, and remedies; record human review rationale in the append-only audit log.',
  }),
  Object.freeze({
    id: 'citizen_guidance_routing',
    stepNumber: 4,
    title: 'Citizen Guidance & Authority Routing',
    plainTitle: '4. Match product safely & find authority',
    description:
      'Check model/batch readiness without declaring unverified items safe, complete stop-use steps, and identify the right regulator portal and helpline.',
  }),
  Object.freeze({
    id: 'outcome_audit',
    stepNumber: 5,
    title: 'Audit Trail & Privacy-Safe Export',
    plainTitle: '5. Keep records safe & export summary',
    description:
      'Review immutable decision history, confirm personal identifiers are redacted, and export or print a privacy-safe checklist.',
  }),
]);

export const JURISDICTION_SCOPES = Object.freeze([
  'national',
  'state',
  'district',
  'local',
  'unknown',
]);

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  pending_review: Object.freeze([
    'needs_clarification',
    'corroborated_official_match',
    'escalated_conflict_review',
    'dismissed_no_official_basis',
  ]),
  needs_clarification: Object.freeze([
    'pending_review',
    'corroborated_official_match',
    'escalated_conflict_review',
    'dismissed_no_official_basis',
  ]),
  escalated_conflict_review: Object.freeze([
    'needs_clarification',
    'corroborated_official_match',
    'dismissed_no_official_basis',
  ]),
  corroborated_official_match: Object.freeze(['escalated_conflict_review']),
  dismissed_no_official_basis: Object.freeze(['pending_review']),
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a strict calendar date string in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Parses a valid ISO date string into UTC epoch milliseconds, or returns null.
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Computes signed day difference (laterDate - earlierDate). Returns null if invalid.
 */
export function diffIsoDays(earlierDate, laterDate) {
  const start = parseIsoDateUtc(earlierDate);
  const end = parseIsoDateUtc(laterDate);
  if (start === null || end === null) return null;
  return Math.round((end - start) / 86_400_000);
}

/**
 * Validates an authority descriptor and returns structured validation errors.
 */
export function validateAuthorityRecord(authority) {
  const errors = [];
  if (!authority || typeof authority !== 'object') {
    return { valid: false, errors: ['Authority record must be an object.'] };
  }
  if (!authority.id || typeof authority.id !== 'string') errors.push('Missing authority id.');
  if (!authority.name || typeof authority.name !== 'string') errors.push('Missing authority name.');
  if (!Object.values(AUTHORITY_TYPES).includes(authority.authorityType)) {
    errors.push(`Unsupported authorityType: ${String(authority.authorityType)}`);
  }
  if (!JURISDICTION_SCOPES.includes(authority.jurisdictionScope)) {
    errors.push(`Unsupported jurisdictionScope: ${String(authority.jurisdictionScope)}`);
  }
  if (authority.verificationDate !== null && !isValidIsoDate(authority.verificationDate)) {
    errors.push('Authority verificationDate must be a valid YYYY-MM-DD date or null.');
  }
  if (
    typeof authority.officialPortalUrl !== 'string' ||
    !authority.officialPortalUrl.startsWith('https://')
  ) {
    errors.push('Authority officialPortalUrl must use https://.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an official notice record and surfaces missing/invalid fields
 * transparently instead of silently filling defaults.
 */
export function validateRecallNotice(notice) {
  const errors = [];
  const missingFields = [];

  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice must be an object.'], missingFields: ['notice'] };
  }

  if (!notice.id || typeof notice.id !== 'string') errors.push('Missing notice id.');
  if (!notice.title || typeof notice.title !== 'string') errors.push('Missing notice title.');
  if (!notice.categoryId || typeof notice.categoryId !== 'string') {
    errors.push('Missing categoryId.');
  }
  if (!notice.authorityId || typeof notice.authorityId !== 'string') {
    errors.push('Missing authorityId.');
  }

  if (
    notice.recordOrigin !== RECORD_ORIGINS.OFFICIAL_REGULATOR &&
    notice.recordOrigin !== RECORD_ORIGINS.OFFICIAL_MANUFACTURER
  ) {
    errors.push('Official notice recordOrigin must be official_regulator or official_manufacturer.');
  }

  if (!NOTICE_STATUSES.includes(notice.status)) {
    errors.push(`Invalid notice status: ${String(notice.status)}`);
  }
  if (!HAZARD_SEVERITIES.includes(notice.severity)) {
    errors.push(`Invalid hazard severity: ${String(notice.severity)}`);
  }
  if (!REMEDY_TYPES.includes(notice.remedyType)) {
    errors.push(`Invalid remedyType: ${String(notice.remedyType)}`);
  }
  if (!JURISDICTION_SCOPES.includes(notice.jurisdictionScope)) {
    errors.push(`Invalid jurisdictionScope: ${String(notice.jurisdictionScope)}`);
  }

  if (notice.jurisdictionScope === 'unknown') missingFields.push('jurisdiction');
  if (!Array.isArray(notice.batchCodes) || notice.batchCodes.length === 0) {
    missingFields.push('batchCodes');
  }
  if (!notice.modelNumbers || !Array.isArray(notice.modelNumbers) || notice.modelNumbers.length === 0) {
    missingFields.push('modelNumbers');
  }
  if (!notice.remedySummary || typeof notice.remedySummary !== 'string') {
    missingFields.push('remedySummary');
  }

  const dates = notice.sourceDates || {};
  if (!dates.publicationDate) missingFields.push('publicationDate');
  else if (!isValidIsoDate(dates.publicationDate)) {
    errors.push('sourceDates.publicationDate must be YYYY-MM-DD.');
  }

  if (!dates.verificationDate) missingFields.push('verificationDate');
  else if (!isValidIsoDate(dates.verificationDate)) {
    errors.push('sourceDates.verificationDate must be YYYY-MM-DD.');
  }

  if (dates.effectiveFrom && !isValidIsoDate(dates.effectiveFrom)) {
    errors.push('sourceDates.effectiveFrom must be YYYY-MM-DD.');
  }
  if (dates.effectiveTo && !isValidIsoDate(dates.effectiveTo)) {
    errors.push('sourceDates.effectiveTo must be YYYY-MM-DD.');
  }
  if (
    dates.effectiveFrom &&
    dates.effectiveTo &&
    isValidIsoDate(dates.effectiveFrom) &&
    isValidIsoDate(dates.effectiveTo) &&
    diffIsoDays(dates.effectiveFrom, dates.effectiveTo) < 0
  ) {
    errors.push('sourceDates.effectiveTo cannot precede sourceDates.effectiveFrom.');
  }

  if (notice.remedyDeadline === null || notice.remedyDeadline === undefined) {
    missingFields.push('remedyDeadline');
  } else if (!isValidIsoDate(notice.remedyDeadline)) {
    errors.push('remedyDeadline must be YYYY-MM-DD or null.');
  }

  if (typeof notice.officialSourceUrl !== 'string' || !notice.officialSourceUrl.startsWith('https://')) {
    errors.push('officialSourceUrl must be an https:// URL.');
  }

  return {
    valid: errors.length === 0,
    errors,
    missingFields: Array.from(new Set([...(notice.missingFields || []), ...missingFields])),
  };
}

/**
 * Validates a user-submitted observation record, enforcing strict separation
 * from official records.
 */
export function validateUserObservation(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Observation entry must be an object.'] };
  }
  if (entry.recordOrigin !== RECORD_ORIGINS.USER_REPORT) {
    errors.push('User observations must keep recordOrigin set to user_report.');
  }
  if (!entry.productSummary || typeof entry.productSummary !== 'string') {
    errors.push('productSummary is required.');
  }
  if (!entry.categoryId || typeof entry.categoryId !== 'string') {
    errors.push('categoryId is required.');
  }
  if (!entry.stateId || typeof entry.stateId !== 'string') {
    errors.push('stateId is required.');
  }
  if (!REVIEW_DECISIONS.includes(entry.reviewDecision)) {
    errors.push(`Invalid reviewDecision: ${String(entry.reviewDecision)}`);
  }
  if (entry.submittedDate && !isValidIsoDate(entry.submittedDate)) {
    errors.push('submittedDate must be YYYY-MM-DD.');
  }
  if (!Array.isArray(entry.auditHistory)) {
    errors.push('auditHistory must be an array.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Builds an immutable audit log entry for workflow review transitions.
 */
export function createAuditEntry({
  id,
  timestampDate,
  actorRole,
  action,
  fromDecision = null,
  toDecision = null,
  rationale,
  referenceUrl = '',
}) {
  return Object.freeze({
    id: String(id || `aud_${Date.now()}`),
    timestampDate: isValidIsoDate(timestampDate) ? timestampDate : DEFAULT_REFERENCE_DATE,
    actorRole: String(actorRole || 'local_reviewer'),
    action: String(action || 'status_updated'),
    fromDecision,
    toDecision,
    rationale: String(rationale || '').trim(),
    referenceUrl: typeof referenceUrl === 'string' ? referenceUrl.trim() : '',
  });
}
