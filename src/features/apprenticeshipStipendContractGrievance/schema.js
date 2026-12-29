/**
 * @file schema.js
 * @description Strict calendar-date, official HTTPS URL allowlist, source record,
 * workflow state, and correction-draft validators for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 */

import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  JURISDICTION_TIERS,
  STATES,
  PATHWAYS,
  ISSUE_CATEGORIES,
  STIPEND_BANDS,
  STATUS_EXPLANATIONS,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const VALID_TIER_IDS = new Set(JURISDICTION_TIERS.map((t) => t.id));
const VALID_STATE_IDS = new Set(STATES.map((s) => s.id));
const VALID_PATHWAY_IDS = new Set(PATHWAYS.map((p) => p.id));
const VALID_ISSUE_IDS = new Set(ISSUE_CATEGORIES.map((i) => i.id));
const VALID_BAND_IDS = new Set(STIPEND_BANDS.map((b) => b.id));
const VALID_STATUS_IDS = new Set(STATUS_EXPLANATIONS.map((s) => s.id));
const VALID_FRESHNESS_STATES = new Set(['verified', 'incomplete', 'conflicting', 'unavailable', 'outdated']);
const VALID_DATA_KINDS = new Set(['official_reference', 'illustrative_demo']);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  'broken_or_moved_url',
  'outdated_stipend_rule',
  'wrong_jurisdiction_authority',
  'missing_state_ut_desk',
  'conflicting_circular_note',
  'accessibility_or_copy_error',
]);

const VALID_CORRECTION_TYPES = new Set(CORRECTION_ISSUE_TYPES);

/**
 * Checks whether a string is a calendar-valid ISO date (YYYY-MM-DD).
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Computes whole UTC days between two valid ISO dates (to - from).
 * Returns null if either date is invalid.
 */
export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const diffMs = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  return Math.floor(diffMs / 86400000);
}

/**
 * Validates that a URL is HTTPS, has no embedded credentials or control chars,
 * and matches the allowlisted official authority host list (or .gov.in / .nic.in subdomain).
 */
export function isAllowedOfficialUrl(url) {
  const normalized = safeHttpUrl(url);
  if (!normalized || !normalized.startsWith('https://')) return false;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_OFFICIAL_HOSTS.includes(host)) return true;
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

/**
 * Returns safe normalized HTTPS official URL or '' if disallowed.
 */
export function toSafeOfficialUrl(url) {
  if (!isAllowedOfficialUrl(url)) return '';
  return safeHttpUrl(url);
}

/**
 * Validates an official source record against provenance requirements.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion']) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required text field: ${field}`);
    }
  }
  if (!isAllowedOfficialUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an allowlisted HTTPS official authority URL.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a calendar-valid ISO date (YYYY-MM-DD).');
  }
  if (record.publishedAt !== null && record.publishedAt !== undefined && !isValidIsoDate(record.publishedAt)) {
    errors.push('publishedAt must be null or a calendar-valid ISO date.');
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be null or a calendar-valid ISO date.');
  }
  if (!VALID_TIER_IDS.has(record.tier)) {
    errors.push(`Invalid jurisdiction tier: ${String(record.tier)}`);
  }
  if (!VALID_FRESHNESS_STATES.has(record.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(record.freshnessState)}`);
  }
  if (!VALID_DATA_KINDS.has(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates and normalizes workflow selection state.
 */
export function validateGuideState(raw = {}) {
  const warnings = [];
  const stateId = VALID_STATE_IDS.has(raw?.stateId) ? raw.stateId : 'maharashtra';
  if (raw?.stateId && !VALID_STATE_IDS.has(raw.stateId)) {
    warnings.push('Unknown state selection reset to Maharashtra.');
  }
  const tierId = VALID_TIER_IDS.has(raw?.tierId) ? raw.tierId : 'central';
  const pathwayId = VALID_PATHWAY_IDS.has(raw?.pathwayId) ? raw.pathwayId : 'naps_designated';
  const issueCategoryId = VALID_ISSUE_IDS.has(raw?.issueCategoryId)
    ? raw.issueCategoryId
    : 'stipend_non_payment';
  const stipendBandId = VALID_BAND_IDS.has(raw?.stipendBandId) ? raw.stipendBandId : 'iti_certificate';
  const currentStatusId = VALID_STATUS_IDS.has(raw?.currentStatusId)
    ? raw.currentStatusId
    : 'not_started';
  const areaType = raw?.areaType === 'rural' ? 'rural' : 'urban';

  const rawReported = raw?.reportedStipendInr;
  let reportedStipendInr = '';
  if (rawReported !== '' && rawReported !== null && rawReported !== undefined) {
    const num = Number(rawReported);
    if (Number.isFinite(num) && num >= 0 && num <= 200000) {
      reportedStipendInr = Math.round(num);
    } else {
      warnings.push('Reported monthly stipend must be between 0 and 200000.');
    }
  }

  const rawMonths = raw?.monthsDelayed;
  let monthsDelayed = '';
  if (rawMonths !== '' && rawMonths !== null && rawMonths !== undefined) {
    const num = Number(rawMonths);
    if (Number.isInteger(num) && num >= 0 && num <= 60) {
      monthsDelayed = num;
    } else {
      warnings.push('Months delayed must be a whole number between 0 and 60.');
    }
  }

  return {
    valid: warnings.length === 0,
    warnings,
    normalized: {
      stateId,
      tierId,
      pathwayId,
      issueCategoryId,
      stipendBandId,
      currentStatusId,
      areaType,
      isUnder18: Boolean(raw?.isUnder18),
      isRetaliationRisk: Boolean(raw?.isRetaliationRisk),
      prefersAnonymousRoute: Boolean(raw?.prefersAnonymousRoute),
      isImmediateSafetyRisk: Boolean(raw?.isImmediateSafetyRisk),
      askedForFeeOrOtp: Boolean(raw?.askedForFeeOrOtp),
      hasWrittenRequestTrail: Boolean(raw?.hasWrittenRequestTrail),
      hasContractCopyOffline: Boolean(raw?.hasContractCopyOffline),
      reportedStipendInr,
      monthsDelayed,
    },
  };
}

/**
 * Structural validation of a correction report input (before PII blocking).
 */
export function validateCorrectionInput(input = {}) {
  const errors = [];
  const issueType = typeof input?.issueType === 'string' ? input.issueType.trim() : '';
  const scope = typeof input?.scope === 'string' ? input.scope.trim() : '';
  const officialUrl = typeof input?.officialUrl === 'string' ? input.officialUrl.trim() : '';
  const summary = typeof input?.summary === 'string' ? input.summary.trim() : '';

  if (!VALID_CORRECTION_TYPES.has(issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  if (scope.length < 3 || scope.length > 140) {
    errors.push('Enter the affected State/UT, pathway, or authority scope (3–140 characters).');
  }
  if (officialUrl && !isAllowedOfficialUrl(officialUrl)) {
    errors.push('Optional official URL must use HTTPS on an allowlisted .gov.in / .nic.in / official authority domain.');
  }
  if (summary.length < 15 || summary.length > 1200) {
    errors.push('Provide a factual summary between 15 and 1200 characters (without personal data).');
  }
  return { valid: errors.length === 0, errors };
}
