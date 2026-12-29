/**
 * @file schema.js
 * @description Versioned domain schemas, enums, freshness policies, forbidden
 * sensitive keys, and deterministic validators for the Public Transport
 * Disruption and Passenger Rights Information Hub (#7484).
 */

export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'municipal_operator',
  'metro_spv',
  'consumer_forum',
  'accessibility_oversight',
]);

export const TRANSPORT_MODES = Object.freeze([
  'city_bus',
  'metro_rail',
  'suburban_rail',
  'long_distance_rail',
  'intercity_bus',
]);

export const DISRUPTION_TYPES = Object.freeze([
  'route_diversion',
  'cancellation_or_delay',
  'fare_or_refund_dispute',
  'accessibility_failure',
  'overcrowding_or_safety',
  'unannounced_curtailment',
]);

export const PROCESS_STAGE_IDS = Object.freeze([
  'verify_advisory',
  'document_evidence',
  'operator_grievance',
  'statutory_escalation',
  'rti_or_consumer_review',
]);

export const DATA_ORIGINS = Object.freeze([
  'official_reference',
  'illustrative_demo',
  'user_submitted_unverified',
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'official_source_linked',
  'illustrative_only',
  'unverified',
  'disputed',
  'resolved_by_official_record',
]);

export const COVERAGE_STATES = Object.freeze([
  'verified',
  'partial',
  'missing',
  'unsupported',
]);

export const CONFLICT_TYPES = Object.freeze([
  'contradictory_resumption',
  'route_diversion_mismatch',
  'refund_eligibility_dispute',
  'accessibility_gap_unreported',
  'missing_official_advisory',
  'jurisdiction_overlap',
]);

export const CONFLICT_SEVERITIES = Object.freeze([
  'low',
  'medium',
  'high',
  'critical',
]);

export const CONFLICT_REVIEW_STATUSES = Object.freeze([
  'open',
  'under_review',
  'needs_official_source',
  'escalated_for_check',
  'resolved_note_added',
  'dismissed_out_of_scope',
]);

export const ALLOWED_CONFLICT_TRANSITIONS = Object.freeze({
  open: Object.freeze(['under_review', 'needs_official_source', 'dismissed_out_of_scope']),
  under_review: Object.freeze([
    'needs_official_source',
    'escalated_for_check',
    'resolved_note_added',
    'dismissed_out_of_scope',
  ]),
  needs_official_source: Object.freeze(['under_review', 'escalated_for_check', 'dismissed_out_of_scope']),
  escalated_for_check: Object.freeze(['under_review', 'resolved_note_added', 'needs_official_source']),
  resolved_note_added: Object.freeze(['under_review']),
  dismissed_out_of_scope: Object.freeze(['open']),
});

export const FRESHNESS_POLICIES = Object.freeze({
  service_helpline: Object.freeze({
    id: 'service_helpline',
    label: 'Operator helpline & grievance portal',
    reviewAfterDays: 21,
    staleAfterDays: 30,
  }),
  operator_charter_sop: Object.freeze({
    id: 'operator_charter_sop',
    label: 'Citizen charter & diversion SOP',
    reviewAfterDays: 45,
    staleAfterDays: 60,
  }),
  consumer_redressal_portal: Object.freeze({
    id: 'consumer_redressal_portal',
    label: 'Consumer & RTI redressal portal',
    reviewAfterDays: 60,
    staleAfterDays: 90,
  }),
  national_accessibility_policy: Object.freeze({
    id: 'national_accessibility_policy',
    label: 'National policy & accessibility guidelines',
    reviewAfterDays: 120,
    staleAfterDays: 180,
  }),
});

/**
 * Field names that must never appear in persisted records, exports, or drafts
 * to enforce strict personal-data minimisation.
 */
export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'passport',
  'passportNumber',
  'drivingLicence',
  'voterId',
  'pnr',
  'pnrNumber',
  'ticketNumber',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'cardNumber',
  'phone',
  'mobile',
  'email',
  'fullName',
  'homeAddress',
  'exactGps',
]);

export const MAX_LOCAL_REPORTS = 50;
export const MAX_AUDIT_ENTRIES = 100;
export const MAX_NOTE_LENGTH = 500;
export const MAX_SUMMARY_LENGTH = 280;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function diffDaysIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((toMs - fromMs) / 86_400_000);
}

export function hasForbiddenSensitiveKeys(record) {
  if (!record || typeof record !== 'object') return [];
  const lowerForbidden = new Set(FORBIDDEN_SENSITIVE_KEYS.map((k) => k.toLowerCase()));
  const found = [];
  for (const key of Object.keys(record)) {
    if (lowerForbidden.has(key.toLowerCase())) {
      found.push(key);
    }
  }
  return found;
}

export function validateSourceReference(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authorityId || typeof source.authorityId !== 'string') errors.push('Missing authorityId.');
  if (!COVERAGE_STATES.includes(source.coverage)) {
    errors.push(`Invalid coverage state: ${String(source.coverage)}.`);
  }
  if (!FRESHNESS_POLICIES[source.freshnessPolicy]) {
    errors.push(`Invalid freshnessPolicy: ${String(source.freshnessPolicy)}.`);
  }
  if (source.publicationDate !== null && !isValidIsoDate(source.publicationDate)) {
    errors.push('publicationDate must be null or a valid YYYY-MM-DD date.');
  }
  if (source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be null or a valid YYYY-MM-DD date.');
  }
  if (source.dataOrigin && source.dataOrigin !== 'official_reference') {
    errors.push('Source references must have dataOrigin "official_reference".');
  }
  return { valid: errors.length === 0, errors };
}

export function validateDisruptionAdvisory(advisory) {
  const errors = [];
  if (!advisory || typeof advisory !== 'object') {
    return { valid: false, errors: ['Advisory must be an object.'] };
  }
  const sensitive = hasForbiddenSensitiveKeys(advisory);
  if (sensitive.length > 0) {
    errors.push(`Forbidden sensitive keys present: ${sensitive.join(', ')}.`);
  }
  if (!advisory.id || typeof advisory.id !== 'string') errors.push('Missing advisory id.');
  if (!TRANSPORT_MODES.includes(advisory.mode)) errors.push(`Invalid mode: ${String(advisory.mode)}.`);
  if (!DISRUPTION_TYPES.includes(advisory.disruptionType)) {
    errors.push(`Invalid disruptionType: ${String(advisory.disruptionType)}.`);
  }
  if (!DATA_ORIGINS.includes(advisory.dataOrigin)) {
    errors.push(`Invalid dataOrigin: ${String(advisory.dataOrigin)}.`);
  }
  if (advisory.dataOrigin === 'user_submitted_unverified') {
    errors.push('Official-format advisories cannot use dataOrigin user_submitted_unverified.');
  }
  if (
    advisory.dataOrigin === 'illustrative_demo' &&
    advisory.verificationStatus === 'official_source_linked'
  ) {
    errors.push('Illustrative demo advisories cannot claim verificationStatus official_source_linked.');
  }
  if (!isValidIsoDate(advisory.disruptionStartDate)) {
    errors.push('disruptionStartDate must be a valid YYYY-MM-DD date.');
  }
  for (const dateField of [
    'announcedRestorationDate',
    'revisedRestorationDate',
    'actualResumptionDate',
    'refundClaimWindowEndDate',
  ]) {
    if (advisory[dateField] !== null && advisory[dateField] !== undefined && !isValidIsoDate(advisory[dateField])) {
      errors.push(`${dateField} must be null or a valid YYYY-MM-DD date.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validatePassengerReport(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Report must be an object.'] };
  }
  const sensitive = hasForbiddenSensitiveKeys(report);
  if (sensitive.length > 0) {
    errors.push(`Forbidden sensitive keys present: ${sensitive.join(', ')}.`);
  }
  if (!report.id || typeof report.id !== 'string') errors.push('Missing report id.');
  if (!TRANSPORT_MODES.includes(report.mode)) errors.push(`Invalid mode: ${String(report.mode)}.`);
  if (!DISRUPTION_TYPES.includes(report.disruptionType)) {
    errors.push(`Invalid disruptionType: ${String(report.disruptionType)}.`);
  }
  if (report.dataOrigin !== 'user_submitted_unverified') {
    errors.push('Passenger reports must be locked to dataOrigin "user_submitted_unverified".');
  }
  if (report.verificationStatus !== 'unverified') {
    errors.push('Passenger reports must be locked to verificationStatus "unverified".');
  }
  if (!isValidIsoDate(report.observedDate)) {
    errors.push('observedDate must be a valid YYYY-MM-DD date.');
  }
  if (!report.summary || typeof report.summary !== 'string' || report.summary.trim().length < 8) {
    errors.push('summary must contain at least 8 characters.');
  }
  if (typeof report.summary === 'string' && report.summary.length > MAX_SUMMARY_LENGTH) {
    errors.push(`summary must be ${MAX_SUMMARY_LENGTH} characters or fewer.`);
  }
  return { valid: errors.length === 0, errors };
}
