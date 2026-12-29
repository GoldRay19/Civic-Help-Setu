/**
 * @file schema.js
 * @description Strict input, calendar-date, official HTTPS URL, source-record,
 * and correction-report validators for Public Hostel Safety, Maintenance and
 * Student Complaint Escalation (#6942).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.ac.in',
]);

// Verified statutory helpline host operated under UGC Anti-Ragging Regulations.
export const ALLOWED_EXPLICIT_OFFICIAL_HOSTS = Object.freeze([
  'antiragging.in',
]);

export const FRESHNESS_STATES = Object.freeze([
  'verified',
  'conflicting',
  'incomplete',
  'unavailable',
  'outdated',
]);

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const HOSTEL_TYPES = Object.freeze([
  'university_public_hostel',
  'welfare_hostel',
  'womens_working_hostel',
  'residential_school_emrs',
]);

export const ISSUE_CATEGORIES = Object.freeze([
  'fire_electrical_safety',
  'building_water_sanitation',
  'mess_food_hygiene',
  'ragging_harassment_threat',
  'fee_deposit_billing',
  'accessibility_barrier',
  'allotment_eviction_rules',
  'security_staff_misconduct',
]);

export const STATUS_CODES = Object.freeze([
  'not_started',
  'submitted_warden',
  'under_inspection',
  'pending_committee',
  'escalated_external',
  'overdue_no_response',
  'partial_fix_disputed',
  'closed_unsatisfied',
  'resolved_documented',
]);

export const DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_url',
  'authority_change',
  'rule_version',
  'conflicting_guidance',
  'missing_state_rule',
  'accessibility_issue',
  'privacy_concern',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real calendar ISO date (YYYY-MM-DD).
 * Rejects impossible dates like 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return false;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Returns true if the URL uses HTTPS and belongs to an allow-listed official domain.
 * Rejects http:, javascript:, data:, embedded credentials, and spoofed suffixes
 * such as "ugc.gov.in.evil.example".
 */
export function isOfficialHttpsUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!host) return false;
    if (ALLOWED_EXPLICIT_OFFICIAL_HOSTS.includes(host)) return true;
    return ALLOWED_OFFICIAL_HOST_SUFFIXES.some(
      (suffix) => host.endsWith(suffix) && host.length > suffix.length
    );
  } catch {
    return false;
  }
}

/**
 * Validates an official source record used across the catalog and UI.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  const requiredStrings = [
    'id',
    'title',
    'authority',
    'geography',
    'ruleVersion',
  ];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push(`Invalid or non-official HTTPS URL for source: ${record.id || 'unknown'}`);
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date for source: ${record.id || 'unknown'}`);
  }
  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push(`Invalid publishedAt ISO date for source: ${record.id || 'unknown'}`);
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push(`Invalid effectiveDate ISO date for source: ${record.id || 'unknown'}`);
  }
  if (!AUTHORITY_TIERS.includes(record.tier)) {
    errors.push(`Invalid authority tier: ${record.tier}`);
  }
  if (!FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${record.freshnessState}`);
  }
  if (!DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates user decision-point inputs and returns sanitized values plus field errors.
 */
export function validateDecisionInput(raw = {}) {
  const errors = {};
  const stateId =
    typeof raw.stateId === 'string' && raw.stateId.trim() ? raw.stateId.trim() : 'maharashtra';
  const tierId = AUTHORITY_TIERS.includes(raw.tierId) ? raw.tierId : 'local_body';
  const hostelTypeId = HOSTEL_TYPES.includes(raw.hostelTypeId)
    ? raw.hostelTypeId
    : 'university_public_hostel';
  const areaType = raw.areaType === 'rural' ? 'rural' : 'urban';
  const issueCategoryId = ISSUE_CATEGORIES.includes(raw.issueCategoryId)
    ? raw.issueCategoryId
    : 'building_water_sanitation';
  const currentStatusCode = STATUS_CODES.includes(raw.currentStatusCode)
    ? raw.currentStatusCode
    : 'not_started';

  const incidentDate =
    typeof raw.incidentDate === 'string' ? raw.incidentDate.trim() : '';
  if (incidentDate && !isValidIsoDate(incidentDate)) {
    errors.incidentDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }

  const complaintFiledDate =
    typeof raw.complaintFiledDate === 'string' ? raw.complaintFiledDate.trim() : '';
  if (complaintFiledDate && !isValidIsoDate(complaintFiledDate)) {
    errors.complaintFiledDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  }

  const daysSinceComplaintRaw =
    raw.daysSinceComplaint === '' || raw.daysSinceComplaint === null || raw.daysSinceComplaint === undefined
      ? ''
      : String(raw.daysSinceComplaint).trim();
  let daysSinceComplaint = null;
  if (daysSinceComplaintRaw !== '') {
    const parsed = Number(daysSinceComplaintRaw);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1095) {
      errors.daysSinceComplaint = 'Enter a whole number of days between 0 and 1095.';
    } else {
      daysSinceComplaint = parsed;
    }
  }

  const sanitized = {
    stateId,
    tierId,
    hostelTypeId,
    areaType,
    issueCategoryId,
    currentStatusCode,
    residentCategory:
      raw.residentCategory === 'minor_school'
        ? 'minor_school'
        : raw.residentCategory === 'working_adult'
          ? 'working_adult'
          : 'adult_student',
    isImmediateDanger: Boolean(raw.isImmediateDanger),
    isRetaliationRisk: Boolean(raw.isRetaliationRisk),
    prefersAnonymousRoute: Boolean(raw.prefersAnonymousRoute),
    hasWrittenComplaintCopy: Boolean(raw.hasWrittenComplaintCopy),
    hasSafetyEvidenceLog: Boolean(raw.hasSafetyEvidenceLog),
    affectedMultipleResidents: Boolean(raw.affectedMultipleResidents),
    incidentDate,
    complaintFiledDate,
    daysSinceComplaintRaw,
    daysSinceComplaint,
    checkedDocIds: Array.isArray(raw.checkedDocIds)
      ? raw.checkedDocIds.filter((id) => typeof id === 'string').slice(0, 40)
      : [],
    completedStageIds: Array.isArray(raw.completedStageIds)
      ? raw.completedStageIds.filter((id) => typeof id === 'string').slice(0, 20)
      : [],
    notes: sanitizePlainText(raw.notes || '', { max: 1000 }),
  };

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: sanitized,
  };
}
