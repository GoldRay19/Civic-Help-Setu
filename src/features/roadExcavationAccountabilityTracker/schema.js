/**
 * @file schema.js
 * @description Domain schema, enums, freshness policies, workflow transition graph,
 * and strict validators for Issue #7485:
 * Road Excavation Permit and Utility Restoration Accountability Tracker.
 *
 * Design principles:
 * - Strictly separates official published/reference records from illustrative demo
 *   data and user-submitted unverified field reports.
 * - Rejects forbidden sensitive personal-data keys and malformed ISO dates.
 * - Keeps excavation end dates distinct from restoration due dates and sign-off dates.
 */

export const FEATURE_ID =
  'road-excavation-permit-utility-restoration-accountability-tracker';
export const ISSUE_NUMBER = 7485;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

/**
 * Configurable freshness thresholds (days since lastVerifiedDate) by record type.
 * Records past `reviewDueDays` show `review_due_soon`; past `staleDays` show `stale`
 * and cannot be presented as current verified guidance.
 */
export const FRESHNESS_POLICIES = Object.freeze({
  grievance_helpline: Object.freeze({ reviewDueDays: 21, staleDays: 30 }),
  permit_procedure_sop: Object.freeze({ reviewDueDays: 45, staleDays: 60 }),
  restoration_inspection_norm: Object.freeze({ reviewDueDays: 60, staleDays: 90 }),
  statutory_national_policy: Object.freeze({ reviewDueDays: 120, staleDays: 180 }),
});

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
  'utility_agency',
]);

export const AUTHORITY_TIER_LABELS = Object.freeze({
  central: 'Central / Union Ministry or Highway Body',
  state: 'State / UT Department & Grievance Portal',
  district: 'District Collectorate / Inter-Agency Coordination',
  municipal: 'Municipal Corporation / Urban Local Body',
  institutional: 'Campus / Industrial Estate / Cantonment Custodian',
  utility_agency: 'Utility Service Agency (Executing / Requesting Body)',
});

export const RECORD_ORIGIN_TYPES = Object.freeze({
  OFFICIAL_REFERENCE: 'official_published_reference',
  ILLUSTRATIVE_DEMO: 'illustrative_demo',
  USER_SUBMITTED: 'user_submitted_unverified',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'review_due_soon',
  'stale',
  'partial',
  'missing',
  'conflicting',
  'unsupported',
  'superseded',
  'unverified',
]);

export const UTILITY_TYPES = Object.freeze([
  { id: 'water_supply', label: 'Water Supply Pipeline' },
  { id: 'sewerage_drain', label: 'Sewerage / Stormwater Drain' },
  { id: 'electricity_cable', label: 'Underground Electricity Cable' },
  { id: 'piped_gas', label: 'City Gas Distribution (PNG)' },
  { id: 'telecom_fiber', label: 'Telecom / Optical Fiber Conduit' },
  { id: 'multi_utility', label: 'Multi-Utility / Common Duct' },
  { id: 'unknown_utility', label: 'Unclear / No Signage Displayed' },
]);

export const ROAD_CUSTODIAN_TYPES = Object.freeze([
  { id: 'municipal_road', label: 'Municipal / City Corporation Road' },
  { id: 'state_pwd_road', label: 'State PWD / State Highway' },
  { id: 'national_highway', label: 'National Highway (NHAI / MoRTH)' },
  { id: 'district_panchayat_road', label: 'District / Rural Panchayat Road' },
  { id: 'institutional_road', label: 'Campus / Industrial Estate / Cantonment Road' },
  { id: 'unknown_custodian', label: 'Unsure Who Owns the Road' },
]);

export const PERMIT_STATUSES = Object.freeze([
  { id: 'permit_verified', label: 'Permit notice visible / matched' },
  { id: 'permit_amended', label: 'Permit amended / extended' },
  { id: 'permit_missing', label: 'No permit displayed or found' },
  { id: 'permit_expired', label: 'Excavation beyond permit end date' },
  { id: 'emergency_cut', label: 'Emergency utility repair claimed' },
  { id: 'status_unknown', label: 'Unable to confirm permit status' },
]);

export const LIFECYCLE_STAGES = Object.freeze([
  {
    id: 'stage_1_permit',
    order: 1,
    label: 'Permit & Authority Verification',
    shortLabel: 'Permit Check',
  },
  {
    id: 'stage_2_barriers',
    order: 2,
    label: 'Safety Barriers & Public Notice',
    shortLabel: 'Safety Setup',
  },
  {
    id: 'stage_3_excavation',
    order: 3,
    label: 'Active Utility Excavation',
    shortLabel: 'Excavation',
  },
  {
    id: 'stage_4_backfill',
    order: 4,
    label: 'Backfilling & Trench Compaction',
    shortLabel: 'Backfill',
  },
  {
    id: 'stage_5_restoration',
    order: 5,
    label: 'Permanent Surface Restoration',
    shortLabel: 'Restoration',
  },
  {
    id: 'stage_6_inspection',
    order: 6,
    label: 'Joint Inspection & Defect Liability',
    shortLabel: 'Inspection',
  },
  {
    id: 'stage_7_closure',
    order: 7,
    label: 'Accountability Sign-Off / Escalation',
    shortLabel: 'Sign-Off',
  },
]);

export const CONFLICT_SEVERITIES = Object.freeze(['high', 'medium', 'low']);

export const CONFLICT_CATEGORIES = Object.freeze([
  { id: 'date_mismatch', label: 'Permit vs. Field Date Mismatch' },
  { id: 'restoration_overdue', label: 'Restoration Past Due Date' },
  { id: 'missing_permit', label: 'Active Digging Without Permit Reference' },
  { id: 'agency_mismatch', label: 'Utility Agency / Scope Mismatch' },
  { id: 'safety_hazard', label: 'Missing Barriers / Open Trench Hazard' },
  { id: 'contradictory_closure', label: 'Marked Closed While Road Remains Damaged' },
  { id: 'jurisdiction_overlap', label: 'Cross-Tier Jurisdiction Ambiguity' },
]);

export const REVIEW_STATUSES = Object.freeze([
  'open',
  'in_review',
  'needs_official_verification',
  'escalated_externally',
  'resolved_with_note',
  'dismissed_duplicate',
]);

export const REVIEW_ACTIONS = Object.freeze([
  'accept_for_review',
  'flag_discrepancy',
  'mark_needs_official_verification',
  'escalate_externally',
  'resolve_with_note',
  'dismiss_duplicate',
  'reopen',
]);

export const REVIEW_TRANSITIONS = Object.freeze({
  open: Object.freeze([
    'accept_for_review',
    'flag_discrepancy',
    'mark_needs_official_verification',
    'dismiss_duplicate',
  ]),
  in_review: Object.freeze([
    'mark_needs_official_verification',
    'escalate_externally',
    'resolve_with_note',
    'dismiss_duplicate',
  ]),
  needs_official_verification: Object.freeze([
    'accept_for_review',
    'escalate_externally',
    'resolve_with_note',
  ]),
  escalated_externally: Object.freeze(['resolve_with_note', 'reopen']),
  resolved_with_note: Object.freeze(['reopen']),
  dismissed_duplicate: Object.freeze(['reopen']),
});

export const ACTION_TO_NEXT_STATUS = Object.freeze({
  accept_for_review: 'in_review',
  flag_discrepancy: 'needs_official_verification',
  mark_needs_official_verification: 'needs_official_verification',
  escalate_externally: 'escalated_externally',
  resolve_with_note: 'resolved_with_note',
  dismiss_duplicate: 'dismissed_duplicate',
  reopen: 'open',
});

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'phone',
  'mobile',
  'email',
  'bankAccount',
  'ifsc',
  'password',
  'token',
  'secret',
  'fullName',
  'homeAddress',
  'exactGps',
  'latitude',
  'longitude',
  'contractorPhone',
  'officerPhone',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const PERMIT_REF_RE = /^[A-Z0-9][A-Z0-9/-]{3,31}$/;

/**
 * Validates that a string is a real Gregorian ISO date (YYYY-MM-DD).
 * Rejects impossible calendar dates like 2026-02-30.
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

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_RE.test(value);
}

export function parseUtcDayMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

export function diffDaysUtc(earlierIso, laterIso) {
  const start = parseUtcDayMs(earlierIso);
  const end = parseUtcDayMs(laterIso);
  if (start === null || end === null) return null;
  return Math.round((end - start) / 86400000);
}

function collectForbiddenKeys(obj, prefix = '', found = []) {
  if (!obj || typeof obj !== 'object') return found;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectForbiddenKeys(item, `${prefix}[${idx}]`, found));
    return found;
  }
  const lowerForbidden = new Set(FORBIDDEN_SENSITIVE_KEYS.map((k) => k.toLowerCase()));
  for (const key of Object.keys(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (lowerForbidden.has(key.toLowerCase())) {
      found.push(path);
    }
    if (obj[key] && typeof obj[key] === 'object') {
      collectForbiddenKeys(obj[key], path, found);
    }
  }
  return found;
}

/**
 * Validates a permit record (official reference, illustrative demo, or user-submitted).
 * Enforces:
 * - No forbidden sensitive personal keys.
 * - User-submitted records can NEVER self-assert `verified`.
 * - Distinct excavationEndDate, restorationDueDate, and completionSignOffDate ordering checks.
 */
export function validatePermitRecordSchema(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'] };
  }

  const forbidden = collectForbiddenKeys(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden sensitive fields present: ${forbidden.join(', ')}`);
  }

  if (typeof record.id !== 'string' || record.id.trim().length < 4) {
    errors.push('Record id must be a non-empty string (min 4 chars).');
  }

  if (
    !Object.values(RECORD_ORIGIN_TYPES).includes(record.dataOrigin)
  ) {
    errors.push(`Invalid dataOrigin: ${String(record.dataOrigin)}`);
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${String(record.verificationStatus)}`);
  }

  if (
    record.dataOrigin === RECORD_ORIGIN_TYPES.USER_SUBMITTED &&
    record.verificationStatus === 'verified'
  ) {
    errors.push(
      'User-submitted unverified reports cannot claim verificationStatus "verified".',
    );
  }

  if (
    record.dataOrigin === RECORD_ORIGIN_TYPES.ILLUSTRATIVE_DEMO &&
    record.verificationStatus === 'verified'
  ) {
    errors.push(
      'Illustrative demo records cannot claim verificationStatus "verified" as live official status.',
    );
  }

  if (!AUTHORITY_TIERS.includes(record.authorityTier)) {
    errors.push(`Invalid authorityTier: ${String(record.authorityTier)}`);
  }

  if (record.permitRef) {
    const cleaned = String(record.permitRef).trim().toUpperCase();
    if (!PERMIT_REF_RE.test(cleaned)) {
      errors.push('permitRef must be 4-32 uppercase alphanumeric/hyphen/slash characters.');
    }
  }

  if (record.excavationStartDate && !isValidIsoDate(record.excavationStartDate)) {
    errors.push('excavationStartDate must be a valid YYYY-MM-DD date.');
  }
  if (record.excavationEndDate && !isValidIsoDate(record.excavationEndDate)) {
    errors.push('excavationEndDate must be a valid YYYY-MM-DD date.');
  }
  if (record.restorationDueDate && !isValidIsoDate(record.restorationDueDate)) {
    errors.push('restorationDueDate must be a valid YYYY-MM-DD date.');
  }
  if (record.completionSignOffDate && !isValidIsoDate(record.completionSignOffDate)) {
    errors.push('completionSignOffDate must be a valid YYYY-MM-DD date.');
  }

  if (
    record.excavationStartDate &&
    record.excavationEndDate &&
    isValidIsoDate(record.excavationStartDate) &&
    isValidIsoDate(record.excavationEndDate) &&
    diffDaysUtc(record.excavationStartDate, record.excavationEndDate) < 0
  ) {
    errors.push('excavationEndDate cannot precede excavationStartDate.');
  }

  if (
    record.excavationEndDate &&
    record.restorationDueDate &&
    isValidIsoDate(record.excavationEndDate) &&
    isValidIsoDate(record.restorationDueDate) &&
    diffDaysUtc(record.excavationEndDate, record.restorationDueDate) < 0
  ) {
    errors.push('restorationDueDate cannot precede excavationEndDate.');
  }

  if (record.stageId && !LIFECYCLE_STAGES.some((s) => s.id === record.stageId)) {
    errors.push(`Invalid stageId: ${String(record.stageId)}`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a citizen-submitted local field report entry.
 * Always locked to `dataOrigin: 'user_submitted_unverified'` and `verificationStatus: 'unverified'`.
 */
export function validateFieldReportSchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return { valid: false, errors: ['Field report must be a plain object.'] };
  }

  const forbidden = collectForbiddenKeys(entry);
  if (forbidden.length > 0) {
    errors.push(`Forbidden sensitive fields present: ${forbidden.join(', ')}`);
  }

  if (!entry.maskedRef || typeof entry.maskedRef !== 'string') {
    errors.push('A masked reference label is required.');
  }

  if (!entry.stateCode || typeof entry.stateCode !== 'string') {
    errors.push('State/UT code is required.');
  }

  if (!isValidIsoDate(entry.observedDate)) {
    errors.push('observedDate must be a valid YYYY-MM-DD date.');
  }

  if (entry.reportedStageId && !LIFECYCLE_STAGES.some((s) => s.id === entry.reportedStageId)) {
    errors.push(`Invalid reportedStageId: ${String(entry.reportedStageId)}`);
  }

  if (entry.utilityTypeId && !UTILITY_TYPES.some((u) => u.id === entry.utilityTypeId)) {
    errors.push(`Invalid utilityTypeId: ${String(entry.utilityTypeId)}`);
  }

  if (entry.dataOrigin !== RECORD_ORIGIN_TYPES.USER_SUBMITTED) {
    errors.push('Field reports must use dataOrigin "user_submitted_unverified".');
  }

  if (entry.verificationStatus !== 'unverified') {
    errors.push('Field reports must remain verificationStatus "unverified".');
  }

  if (typeof entry.summary !== 'string' || entry.summary.trim().length < 5) {
    errors.push('Observation summary must be at least 5 characters.');
  }

  return { valid: errors.length === 0, errors };
}
