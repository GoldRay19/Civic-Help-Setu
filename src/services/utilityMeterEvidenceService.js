/**
 * @file utilityMeterEvidenceService.js
 * @description Core domain engine for the Public Utility Meter Reading and Estimated
 * Bill Correction Evidence Workspace (#4351).
 *
 * Capabilities:
 * - Chronological meter reading vs. estimated/provisional bill comparison with transparent math
 * - Inspection record & official electricity/water grievance stage tracking
 * - Multi-level authority validation & primary source freshness/conflict/incomplete checks
 * - Strict PII rejection & external data minimization
 * - Deterministic stable IDs & duplicate prevention across readings, files & submissions
 * - Safe evidence file validation & metadata stripping via attachmentSafeUploadService
 * - Source-review queue (approved, needs_correction, rejected, retired, appeal) + hash-chained audit log
 * - Accessible multi-filter search, transparent sorting & registration-free cited exports
 * - Editable structured summary gated by mandatory user review before copy/print/share
 * - Schema migration (v0 -> v1) and safe rollback
 */

import {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  GRIEVANCE_STAGES,
  INSPECTION_STATUSES,
  JOURNEY_STATES,
  NO_GUARANTEE_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  READING_BASES,
  RESPONSIBLE_AUTHORITIES,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  UPLOAD_PRIVACY_DISCLOSURE,
  UTILITY_TYPES,
} from '../data/utilityMeterEvidenceData.js';
import { createAttachmentBatch, DEFAULT_POLICY } from './attachmentSafeUploadService.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  GRIEVANCE_STAGES,
  INSPECTION_STATUSES,
  JOURNEY_STATES,
  NO_GUARANTEE_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  READING_BASES,
  RESPONSIBLE_AUTHORITIES,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  UPLOAD_PRIVACY_DISCLOSURE,
  UTILITY_TYPES,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.org.in',
  '.ac.in',
  '.edu.in',
  '.uperc.org',
  '.nabl-india.org',
]);

const VALID_UTILITY_TYPES = new Set(UTILITY_TYPES.map((u) => u.id));
const VALID_READING_BASES = new Set(READING_BASES.map((b) => b.id));
const VALID_INSPECTION_STATUSES = new Set(INSPECTION_STATUSES.map((s) => s.id));
const VALID_STAGE_IDS = new Set(GRIEVANCE_STAGES.map((s) => s.id));
const VALID_AUTHORITY_LEVELS = new Set(AUTHORITY_LEVELS.map((l) => l.id));
const VALID_REVIEW_STATES = new Set(Object.values(SOURCE_REVIEW_STATES));
const VALID_BINDING_NATURES = new Set(Object.values(BINDING_NATURE));
const ALLOWED_MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);

const PII_PATTERNS = [
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // 12-digit Aadhaar
  /\b[A-Z]{5}\d{4}[A-Z]\b/i, // PAN
  /\b\d{9,18}\b/, // Unmasked 9-18 digit consumer/bank account numbers
  /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/, // Indian mobile number
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email
  /\b(?:otp|password|passcode|mpin|pin|cvv|biometric|fingerprint|iris)\b\s*[:=#-]?\s*\S+/i,
  /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/, // JWT
];

const FORBIDDEN_KEY_RE = /^(?:aadhaar\w*|aadhar\w*|pan\w*|full_?account\w*|account_?number|consumer_?number_?full|phone|mobile|email|e_?mail|otp|password|passcode|pin|mpin|cvv|biometric\w*)$/i;

/**
 * Recursively detects prohibited PII, full consumer account numbers, or credentials.
 */
export function hasForbiddenUtilityPII(payload) {
  if (payload === null || payload === undefined) return false;
  if (typeof payload === 'string') {
    return PII_PATTERNS.some((re) => re.test(payload));
  }
  if (Array.isArray(payload)) {
    return payload.some((item) => hasForbiddenUtilityPII(item));
  }
  if (typeof payload === 'object') {
    return Object.entries(payload).some(([key, value]) => {
      if (FORBIDDEN_KEY_RE.test(key) && value !== null && value !== undefined && String(value).trim() !== '') {
        return true;
      }
      return hasForbiddenUtilityPII(value);
    });
  }
  return false;
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DAY_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Computes signed whole days between two YYYY-MM-DD dates (toDate - fromDate).
 */
export function daysBetweenIsoDates(fromDate, toDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const a = Date.parse(`${fromDate}T00:00:00.000Z`);
  const b = Date.parse(`${toDate}T00:00:00.000Z`);
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * Validates that a source URL uses HTTPS, is not a shortener/IP/localhost, and belongs to
 * an official government, regulator, or accredited institutional domain.
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, reason: 'URL is required.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'URL is malformed.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Official source URLs must use https://.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || IPV4_RE.test(host)) {
    return { ok: false, reason: 'Localhost and raw IP URLs are not accepted.' };
  }
  if (SHORTENER_HOST_RE.test(host)) {
    return { ok: false, reason: 'URL shorteners are not accepted for official sources.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded credentials in URLs are forbidden.' };
  }
  const isOfficialHost = OFFICIAL_HOST_SUFFIXES.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
  if (!isOfficialHost) {
    return { ok: false, reason: 'URL host must belong to an official .gov.in, .nic.in, or accredited regulator domain.' };
  }
  return { ok: true, normalizedUrl: `${parsed.origin}${parsed.pathname}${parsed.search}` };
}

/**
 * Validates authority level and optional authority ID mapping.
 */
export function validateAuthorityMapping(authorityLevel, authorityId = '') {
  if (!VALID_AUTHORITY_LEVELS.has(authorityLevel)) {
    return { ok: false, reason: `Unknown authority level: ${authorityLevel || 'missing'}.` };
  }
  if (authorityId) {
    const match = RESPONSIBLE_AUTHORITIES.find((a) => a.id === authorityId);
    if (!match) {
      return { ok: false, reason: `Unknown responsible authority id: ${authorityId}.` };
    }
    if (match.level !== authorityLevel) {
      return {
        ok: false,
        reason: `Authority ${match.name} belongs to level "${match.level}", not "${authorityLevel}".`,
      };
    }
  }
  return { ok: true };
}

/**
 * Validates an official source record against schema, date, URL, and authority constraints.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { ok: false, errors: ['Source record must be an object.'] };
  }
  if (hasForbiddenUtilityPII(source)) {
    errors.push('Source record must not contain personal data or credentials.');
  }
  if (typeof source.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,80}$/.test(source.id)) {
    errors.push('Source id must be lowercase alphanumeric/hyphen (3-81 chars).');
  }
  if (typeof source.sourceName !== 'string' || source.sourceName.trim().length < 5) {
    errors.push('sourceName is required (at least 5 characters).');
  }
  if (typeof source.authority !== 'string' || source.authority.trim().length < 3) {
    errors.push('authority is required.');
  }
  if (typeof source.jurisdiction !== 'string' || source.jurisdiction.trim().length < 2) {
    errors.push('jurisdiction is required.');
  }
  const authCheck = validateAuthorityMapping(source.authorityLevel, source.authorityId || '');
  if (!authCheck.ok) errors.push(authCheck.reason);

  const urlCheck = validateOfficialUrl(source.url);
  if (!urlCheck.ok) errors.push(urlCheck.reason);

  if (source.issueDate && !isValidIsoDate(source.issueDate)) {
    errors.push('issueDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (source.lastCheckedAt && !isValidIsoDate(source.lastCheckedAt)) {
    errors.push('lastCheckedAt must be a valid YYYY-MM-DD calendar date.');
  }
  if (source.issueDate && source.lastCheckedAt && source.lastCheckedAt < source.issueDate) {
    errors.push('lastCheckedAt cannot precede issueDate.');
  }
  if (!VALID_BINDING_NATURES.has(source.bindingNature)) {
    errors.push('bindingNature must be binding_requirement, explanatory_note, or unverified_submission.');
  }
  if (!VALID_REVIEW_STATES.has(source.reviewStatus)) {
    errors.push('reviewStatus is invalid.');
  }
  if (
    source.reviewIntervalDays !== undefined &&
    (!Number.isFinite(Number(source.reviewIntervalDays)) || Number(source.reviewIntervalDays) < 7 || Number(source.reviewIntervalDays) > 365)
  ) {
    errors.push('reviewIntervalDays must be between 7 and 365 days.');
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Evaluates source staleness, verification readiness, conflicts, and missing fields.
 */
export function evaluateSourceFreshness(source, asOfDate = DEFAULT_REFERENCE_DATE) {
  const intervalDays = Number(source?.reviewIntervalDays || 90);
  const missingFields = Array.isArray(source?.missingFields) ? [...source.missingFields] : [];
  if (!source?.lastCheckedAt && !missingFields.includes('lastCheckedAt')) {
    missingFields.push('lastCheckedAt');
  }
  const daysSinceCheck = source?.lastCheckedAt ? daysBetweenIsoDates(source.lastCheckedAt, asOfDate) : null;
  const isStale = daysSinceCheck === null ? true : daysSinceCheck > intervalDays;
  const isUnverified =
    source?.reviewStatus === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION ||
    source?.bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION;
  const hasConflict = Boolean(source?.conflictNote && String(source.conflictNote).trim());
  const hasUncertainty = Boolean(source?.uncertaintyNote && String(source.uncertaintyNote).trim());
  const isInactive =
    source?.reviewStatus === SOURCE_REVIEW_STATES.REJECTED ||
    source?.reviewStatus === SOURCE_REVIEW_STATES.RETIRED;

  const warnings = [];
  if (isUnverified) warnings.push('Awaiting reviewer verification — do not treat as an official rule.');
  if (source?.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION) {
    warnings.push('Flagged for correction — verify details directly on the authority portal.');
  }
  if (isStale && !isUnverified) {
    warnings.push(
      daysSinceCheck === null
        ? 'Missing last-checked verification date.'
        : `Source check is ${daysSinceCheck} days old (review interval: ${intervalDays} days).`
    );
  }
  if (hasConflict) warnings.push(`Conflict noted: ${source.conflictNote}`);
  if (hasUncertainty) warnings.push(`Uncertainty: ${source.uncertaintyNote}`);
  if (missingFields.length > 0) warnings.push(`Incomplete fields: ${missingFields.join(', ')}.`);

  return {
    daysSinceCheck,
    reviewIntervalDays: intervalDays,
    isStale,
    isUnverified,
    hasConflict,
    hasUncertainty,
    isInactive,
    missingFields,
    needsCautionBanner: isStale || isUnverified || hasConflict || missingFields.length > 0 || source?.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION,
    warnings,
  };
}

/**
 * Computes a stable deterministic 32-bit FNV-1a hex fingerprint for duplicate detection.
 */
export function computeRecordFingerprint(parts = []) {
  const canonical = JSON.stringify(parts);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i += 1) {
    const c = canonical.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/**
 * Generates a stable deterministic identifier from prefix and semantic key parts.
 */
export function computeStableId(prefix, parts) {
  const cleanPrefix = String(prefix || 'rec').replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'rec';
  return `${cleanPrefix}-${computeRecordFingerprint(parts)}`;
}

/**
 * Validates intake metadata for a meter/bill correction dossier without collecting PII.
 */
export function validateUtilityCaseIntake(input = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (hasForbiddenUtilityPII(input)) {
    errors.push('Remove Aadhaar, PAN, full account numbers (9+ digits), phone numbers, emails, or OTPs before continuing.');
  }

  const utilityType = String(input.utilityType || 'electricity').trim().toLowerCase();
  if (!VALID_UTILITY_TYPES.has(utilityType)) {
    errors.push('Utility type must be electricity or water.');
  }

  const jurisdiction = sanitizePlainText(String(input.jurisdiction || 'Delhi').trim(), { maxLength: 80 });
  if (jurisdiction.length < 2) {
    errors.push('Jurisdiction / State or City is required.');
  }

  const authorityId = sanitizePlainText(String(input.authorityId || '').trim(), { maxLength: 80 });
  if (authorityId && !RESPONSIBLE_AUTHORITIES.some((a) => a.id === authorityId)) {
    errors.push('Selected utility authority is not recognized.');
  }

  const currentStageId = String(input.currentStageId || 'stage_1_billing_desk').trim();
  if (!VALID_STAGE_IDS.has(currentStageId)) {
    errors.push('Selected grievance stage is invalid.');
  }

  const inspectionStatus = String(input.inspectionStatus || 'not_requested').trim();
  if (!VALID_INSPECTION_STATUSES.has(inspectionStatus)) {
    errors.push('Selected inspection status is invalid.');
  }

  const maskedConsumerRef = sanitizePlainText(String(input.maskedConsumerRef || 'XXXX-0000').trim(), { maxLength: 32 });
  if (!maskedConsumerRef || /\d{7,}/.test(maskedConsumerRef)) {
    errors.push('Use a masked consumer reference (e.g., XXXX-4821) with at most 6 trailing digits.');
  }

  const disputeDate = String(input.disputeDate || asOfDate).trim();
  if (!isValidIsoDate(disputeDate)) {
    errors.push('Dispute / latest bill date must be a valid YYYY-MM-DD date.');
  } else if (disputeDate > asOfDate) {
    errors.push('Dispute date cannot be in the future.');
  }

  const summaryNote = sanitizePlainText(String(input.summaryNote || '').trim(), { maxLength: 400 });

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      utilityType: VALID_UTILITY_TYPES.has(utilityType) ? utilityType : 'electricity',
      jurisdiction: jurisdiction || 'Delhi',
      authorityId,
      currentStageId: VALID_STAGE_IDS.has(currentStageId) ? currentStageId : 'stage_1_billing_desk',
      inspectionStatus: VALID_INSPECTION_STATUSES.has(inspectionStatus) ? inspectionStatus : 'not_requested',
      maskedConsumerRef,
      disputeDate: isValidIsoDate(disputeDate) ? disputeDate : asOfDate,
      summaryNote,
    },
  };
}

/**
 * Validates a single meter reading / bill entry.
 */
export function validateMeterReadingEntry(entry = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (hasForbiddenUtilityPII(entry)) {
    errors.push('Reading entry contains prohibited personal data or full account numbers.');
  }
  const readingDate = String(entry.readingDate || '').trim();
  if (!isValidIsoDate(readingDate)) {
    errors.push('Reading date must be a valid YYYY-MM-DD date.');
  } else if (readingDate > asOfDate) {
    errors.push('Reading date cannot be later than today.');
  }

  const readingBasis = String(entry.readingBasis || 'actual_reading').trim();
  if (!VALID_READING_BASES.has(readingBasis)) {
    errors.push('Reading basis is invalid.');
  }

  const meterValue = Number(entry.meterValue);
  if (!Number.isFinite(meterValue) || meterValue < 0 || meterValue > 99999999) {
    errors.push('Meter dial reading must be a non-negative number.');
  }

  const billedUnits = entry.billedUnits === '' || entry.billedUnits === undefined || entry.billedUnits === null
    ? 0
    : Number(entry.billedUnits);
  if (!Number.isFinite(billedUnits) || billedUnits < 0 || billedUnits > 9999999) {
    errors.push('Billed units/kL must be a non-negative number.');
  }

  const billedAmountInr = entry.billedAmountInr === '' || entry.billedAmountInr === undefined || entry.billedAmountInr === null
    ? 0
    : Number(entry.billedAmountInr);
  if (!Number.isFinite(billedAmountInr) || billedAmountInr < 0 || billedAmountInr > 99999999) {
    errors.push('Billed amount must be a non-negative number.');
  }

  const billNumberMasked = sanitizePlainText(String(entry.billNumberMasked || 'BILL-XXXX').trim(), { maxLength: 36 });
  if (/\d{7,}/.test(billNumberMasked)) {
    errors.push('Mask bill/account numbers to 6 or fewer visible digits.');
  }

  const notes = sanitizePlainText(String(entry.notes || '').trim(), { maxLength: 300 });
  const fingerprint = computeRecordFingerprint([readingDate, readingBasis, meterValue, billedUnits, billedAmountInr, billNumberMasked]);

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      id: entry.id && typeof entry.id === 'string' ? entry.id : computeStableId('rd', [fingerprint]),
      readingDate,
      readingBasis: VALID_READING_BASES.has(readingBasis) ? readingBasis : 'actual_reading',
      meterValue: Number.isFinite(meterValue) ? meterValue : 0,
      billedUnits: Number.isFinite(billedUnits) ? billedUnits : 0,
      billedAmountInr: Number.isFinite(billedAmountInr) ? billedAmountInr : 0,
      billNumberMasked: billNumberMasked || 'BILL-XXXX',
      photoAttached: Boolean(entry.photoAttached),
      notes,
      fingerprint,
    },
  };
}

/**
 * Validates a utility site inspection or meter-testing record.
 */
export function validateInspectionRecord(record = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  if (hasForbiddenUtilityPII(record)) {
    errors.push('Inspection record contains prohibited personal data.');
  }
  const inspectionDate = String(record.inspectionDate || '').trim();
  if (!isValidIsoDate(inspectionDate)) {
    errors.push('Inspection date must be a valid YYYY-MM-DD date.');
  } else if (inspectionDate > asOfDate) {
    errors.push('Inspection date cannot be in the future.');
  }

  const status = String(record.status || 'inspection_requested').trim();
  if (!VALID_INSPECTION_STATUSES.has(status)) {
    errors.push('Inspection status is invalid.');
  }

  const observedReading =
    record.observedReading === '' || record.observedReading === undefined || record.observedReading === null
      ? null
      : Number(record.observedReading);
  if (observedReading !== null && (!Number.isFinite(observedReading) || observedReading < 0)) {
    errors.push('Observed reading must be a non-negative number.');
  }

  const authorityName = sanitizePlainText(String(record.authorityName || '').trim(), { maxLength: 120 });
  if (authorityName.length < 3) {
    errors.push('Inspecting office or laboratory name is required.');
  }
  const referenceMasked = sanitizePlainText(String(record.referenceMasked || 'INSP-XXXX').trim(), { maxLength: 36 });
  if (/\d{7,}/.test(referenceMasked)) {
    errors.push('Mask inspection reference numbers to 6 or fewer visible digits.');
  }
  const notes = sanitizePlainText(String(record.notes || '').trim(), { maxLength: 300 });
  const fingerprint = computeRecordFingerprint([inspectionDate, status, observedReading, authorityName, referenceMasked]);

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      id: record.id && typeof record.id === 'string' ? record.id : computeStableId('insp', [fingerprint]),
      inspectionDate,
      status: VALID_INSPECTION_STATUSES.has(status) ? status : 'inspection_requested',
      observedReading,
      authorityName,
      referenceMasked: referenceMasked || 'INSP-XXXX',
      notes,
      fingerprint,
    },
  };
}

/**
 * Compares chronological meter readings, billed units, estimated cycles, and inspection records.
 * Uses neutral, transparent calculation formulas without asserting fraud or misconduct.
 */
export function compareMeterReadingsAndBills(readings = [], inspections = [], utilityType = 'electricity') {
  const unitLabel = utilityType === 'water' ? 'kL' : 'kWh';
  const sorted = [...(Array.isArray(readings) ? readings : [])]
    .filter((r) => r && isValidIsoDate(r.readingDate))
    .sort((a, b) => String(a.readingDate).localeCompare(String(b.readingDate)));

  if (sorted.length < 2) {
    return {
      hasComparison: false,
      unitLabel,
      sortedReadings: sorted,
      metrics: {
        totalActualDelta: null,
        totalBilledUnits: sorted.reduce((acc, r) => acc + Number(r.billedUnits || 0), 0),
        consecutiveEstimatedCount: 0,
        regressionCount: 0,
        latestBilledAmountInr: sorted.length ? Number(sorted[sorted.length - 1].billedAmountInr || 0) : 0,
      },
      findings: [],
      formulaExplanation: 'At least two chronological dated readings are required to compare dial progression against billed units.',
      summaryText: 'Add at least two dated meter readings to compute actual dial change versus billed consumption.',
    };
  }

  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const actualReadings = sorted.filter((r) => r.readingBasis === 'actual_reading' || r.readingBasis === 'inspection_verified');
  const anchorStart = actualReadings[0] || first;
  const anchorEnd = actualReadings[actualReadings.length - 1] || latest;
  const totalActualDelta = Number(anchorEnd.meterValue) - Number(anchorStart.meterValue);

  // Exclude the baseline opening reading's billedUnits when summing subsequent cycle bills if > 1 cycle
  const cycleReadings = sorted.slice(1);
  const totalBilledUnits = cycleReadings.reduce((sum, r) => sum + Number(r.billedUnits || 0), 0);
  const priorCycles = sorted.slice(0, -1);
  const avgPriorUnits = priorCycles.reduce((sum, r) => sum + Number(r.billedUnits || 0), 0) / priorCycles.length;
  const avgPriorBill = priorCycles.reduce((sum, r) => sum + Number(r.billedAmountInr || 0), 0) / priorCycles.length;

  let maxConsecutiveEstimated = 0;
  let currentStreak = 0;
  for (const r of sorted) {
    if (r.readingBasis === 'estimated_provisional' || r.readingBasis === 'locked_door' || r.readingBasis === 'average_billed') {
      currentStreak += 1;
      if (currentStreak > maxConsecutiveEstimated) maxConsecutiveEstimated = currentStreak;
    } else {
      currentStreak = 0;
    }
  }

  let regressionCount = 0;
  const findings = [];

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (Number(curr.meterValue) < Number(prev.meterValue)) {
      regressionCount += 1;
      findings.push({
        code: 'dial_lower_than_prior_billed_reading',
        severity: 'review_recommended',
        message: `On ${curr.readingDate}, recorded dial (${curr.meterValue} ${unitLabel}) is lower than prior entry (${prev.meterValue} ${unitLabel} on ${prev.readingDate}). This commonly occurs after prior over-estimation or meter replacement and warrants bill true-up or meter-change record check.`,
      });
    }
  }

  if (maxConsecutiveEstimated >= 2) {
    findings.push({
      code: 'consecutive_provisional_cycles',
      severity: 'review_recommended',
      message: `${maxConsecutiveEstimated} consecutive estimated/provisional/average billing cycles detected. Check state supply code or municipal provisional caps (Electricity Rules 2020 generally cap provisional bills at 2 consecutive cycles without notice).`,
    });
  }

  if (totalActualDelta >= 0 && totalBilledUnits > totalActualDelta * 1.15 && totalBilledUnits - totalActualDelta >= 5) {
    findings.push({
      code: 'billed_exceeds_actual_dial_delta',
      severity: 'review_recommended',
      message: `Cumulative billed consumption across subsequent cycles (${totalBilledUnits} ${unitLabel}) exceeds the actual dial progression (${totalActualDelta} ${unitLabel} between ${anchorStart.readingDate} and ${anchorEnd.readingDate}) by ${totalBilledUnits - totalActualDelta} ${unitLabel}. Request true-up reconciliation.`,
    });
  }

  if (avgPriorUnits > 0 && Number(latest.billedUnits) > avgPriorUnits * 1.8) {
    findings.push({
      code: 'latest_billed_units_spike',
      severity: 'info',
      message: `Latest billed consumption (${latest.billedUnits} ${unitLabel}) is ${(Number(latest.billedUnits) / avgPriorUnits).toFixed(2)}x the prior average (${avgPriorUnits.toFixed(1)} ${unitLabel}).`,
    });
  }

  if (avgPriorBill > 0 && Number(latest.billedAmountInr) > avgPriorBill * 2.0) {
    findings.push({
      code: 'latest_bill_amount_jump',
      severity: 'info',
      message: `Latest billed amount (Rs ${latest.billedAmountInr}) is ${(Number(latest.billedAmountInr) / avgPriorBill).toFixed(2)}x the prior average (Rs ${avgPriorBill.toFixed(0)}).`,
    });
  }

  const validInspections = (Array.isArray(inspections) ? inspections : []).filter((x) => x && isValidIsoDate(x.inspectionDate));
  if (validInspections.length > 0) {
    const latestInsp = [...validInspections].sort((a, b) => a.inspectionDate.localeCompare(b.inspectionDate)).pop();
    if (latestInsp.observedReading !== null && Math.abs(latestInsp.observedReading - Number(latest.meterValue)) > 10) {
      findings.push({
        code: 'inspection_vs_latest_reading_gap',
        severity: 'review_recommended',
        message: `Inspection reading (${latestInsp.observedReading} ${unitLabel} on ${latestInsp.inspectionDate}) differs from latest logged reading (${latest.meterValue} ${unitLabel} on ${latest.readingDate}).`,
      });
    }
  }

  const formulaExplanation = `Actual progression = (${anchorEnd.meterValue} - ${anchorStart.meterValue}) = ${totalActualDelta} ${unitLabel}; subsequent billed total = ${totalBilledUnits} ${unitLabel}; max consecutive estimated cycles = ${maxConsecutiveEstimated}.`;

  const summaryText =
    findings.length > 0
      ? `${findings.length} comparison check(s) flagged for review (${formulaExplanation}).`
      : `Readings and billed cycles align within normal tolerance (${formulaExplanation}).`;

  return {
    hasComparison: true,
    unitLabel,
    sortedReadings: sorted,
    metrics: {
      totalActualDelta,
      totalBilledUnits,
      consecutiveEstimatedCount: maxConsecutiveEstimated,
      regressionCount,
      latestBilledAmountInr: Number(latest.billedAmountInr || 0),
      avgPriorUnits: Number(avgPriorUnits.toFixed(1)),
      avgPriorBill: Number(avgPriorBill.toFixed(0)),
    },
    findings,
    formulaExplanation,
    summaryText,
  };
}

/**
 * Creates default multi-filter search state.
 */
export function createDefaultFilters() {
  return {
    query: '',
    utilityType: 'all',
    authorityLevel: 'all',
    jurisdiction: 'all',
    bindingNature: 'all',
    reviewStatus: 'all',
    stageId: 'all',
    sortBy: 'relevance',
  };
}

/**
 * Searches and filters checklist items and official sources with transparent matching & ordering explanations.
 */
export function searchAndFilterEvidenceWorkspace(
  rawFilters = {},
  { sources = OFFICIAL_SOURCES, checklistItems = EVIDENCE_CHECKLIST_ITEMS, asOfDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const filters = { ...createDefaultFilters(), ...(rawFilters || {}) };
  const q = String(filters.query || '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const authorityRank = new Map(AUTHORITY_LEVELS.map((l) => [l.id, l.order]));

  const items = checklistItems.map((item) => {
    const source = sourceById.get(item.sourceId) || null;
    const freshness = source ? evaluateSourceFreshness(source, asOfDate) : null;
    return {
      ...item,
      source,
      freshness,
      authorityLevel: source?.authorityLevel || 'institutional',
      jurisdictions: item.jurisdictions || ['All India'],
      reviewStatus: source?.reviewStatus || SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
    };
  });

  const matched = [];
  for (const row of items) {
    if (filters.utilityType !== 'all' && row.utilityType !== 'both' && row.utilityType !== filters.utilityType) {
      continue;
    }
    if (filters.authorityLevel !== 'all' && row.authorityLevel !== filters.authorityLevel) {
      continue;
    }
    if (
      filters.jurisdiction !== 'all' &&
      !row.jurisdictions.some((j) => j.toLowerCase() === filters.jurisdiction.toLowerCase() || j === 'All India')
    ) {
      continue;
    }
    if (filters.bindingNature !== 'all' && row.bindingNature !== filters.bindingNature) {
      continue;
    }
    if (filters.reviewStatus !== 'all' && row.reviewStatus !== filters.reviewStatus) {
      continue;
    }
    if (filters.stageId !== 'all' && row.stageId !== filters.stageId) {
      continue;
    }

    const haystack = [
      row.title,
      row.plainTitle,
      row.actionHint,
      row.source?.sourceName,
      row.source?.authority,
      row.source?.jurisdiction,
      ...(row.requiredDocuments || []),
      ...(row.source?.tags || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const matchedTokens = tokens.filter((tok) => haystack.includes(tok));
    if (tokens.length > 0 && matchedTokens.length < tokens.length) {
      continue;
    }

    const matchReasons = [];
    if (matchedTokens.length > 0) matchReasons.push(`Matched keywords: ${matchedTokens.join(', ')}`);
    if (filters.utilityType !== 'all') matchReasons.push(`Utility: ${filters.utilityType}`);
    if (filters.authorityLevel !== 'all') matchReasons.push(`Authority level: ${filters.authorityLevel}`);
    if (filters.jurisdiction !== 'all') matchReasons.push(`Jurisdiction: ${filters.jurisdiction}`);
    if (filters.bindingNature !== 'all') matchReasons.push(`Rule type: ${filters.bindingNature}`);
    if (filters.stageId !== 'all') matchReasons.push(`Stage: ${filters.stageId}`);
    if (matchReasons.length === 0) matchReasons.push('Matches default workspace checklist');

    const relevanceScore =
      matchedTokens.length * 10 +
      (row.bindingNature === BINDING_NATURE.BINDING_REQUIREMENT ? 3 : 1) +
      (row.freshness?.isStale ? 0 : 2);

    matched.push({
      ...row,
      relevanceScore,
      matchReasons,
    });
  }

  const sortBy = filters.sortBy || 'relevance';
  matched.sort((a, b) => {
    if (sortBy === 'authority_level') {
      const ra = authorityRank.get(a.authorityLevel) ?? 99;
      const rb = authorityRank.get(b.authorityLevel) ?? 99;
      return ra !== rb ? ra - rb : a.title.localeCompare(b.title);
    }
    if (sortBy === 'last_checked_desc') {
      const da = a.source?.lastCheckedAt || '0000-00-00';
      const db = b.source?.lastCheckedAt || '0000-00-00';
      return db !== da ? db.localeCompare(da) : a.title.localeCompare(b.title);
    }
    if (sortBy === 'title_asc') {
      return a.title.localeCompare(b.title);
    }
    // Transparent relevance tie-break: score desc, binding before explanatory, then stage order
    if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
    return a.title.localeCompare(b.title);
  });

  const sortDescriptions = {
    relevance: 'Ordered by keyword match count, binding statutory priority, and verified freshness.',
    authority_level: 'Ordered from Central -> State -> District -> Municipal -> Institutional authority.',
    last_checked_desc: 'Ordered from most recently verified source date to oldest or missing date.',
    title_asc: 'Ordered alphabetically by checklist item title (A-Z).',
  };

  return {
    filters,
    totalCount: items.length,
    results: matched,
    sortOrderReason: sortDescriptions[sortBy] || sortDescriptions.relevance,
  };
}

/**
 * Validates and strips metadata from evidence attachments via attachmentSafeUploadService,
 * enforcing pre-upload privacy disclosure consent and zero PII in file names.
 */
export async function validateAndPrepareEvidenceFile({
  fileName,
  declaredType = '',
  bytes,
  existingAttachments = [],
  consentAccepted = false,
  encoder,
  policy = DEFAULT_POLICY,
}) {
  if (!consentAccepted) {
    return {
      ok: false,
      error: 'Read and acknowledge the pre-upload privacy, storage, and residual-risk notice before checking a file.',
      code: 'CONSENT_REQUIRED',
    };
  }
  if (hasForbiddenUtilityPII(fileName)) {
    return {
      ok: false,
      error: 'Rename the file so its filename does not include Aadhaar, PAN, phone, email, or full account numbers.',
      code: 'PII_IN_FILENAME',
    };
  }

  const batch = createAttachmentBatch({
    policy,
    encoder,
  });

  const outcome = await batch.add({
    name: fileName || 'evidence-file',
    declaredType,
    bytes,
  });

  if (!outcome.ok) {
    return {
      ok: false,
      code: outcome.error.code,
      error: outcome.error.message,
      fix: outcome.error.fix,
    };
  }

  const existingList = Array.isArray(existingAttachments) ? existingAttachments : [];
  const duplicateHit = existingList.find((item) => item?.sha256 && item.sha256 === outcome.attachment.sha256);
  if (duplicateHit) {
    return {
      ok: false,
      code: 'duplicate',
      error: `This file is already attached (matches "${duplicateHit.displayName || 'existing file'}").`,
      fix: 'Nothing to do. It will be indexed once.',
    };
  }
  if (existingList.length >= policy.maxFiles) {
    return {
      ok: false,
      code: 'too_many_files',
      error: `The attachment limit (${policy.maxFiles}) is reached.`,
      fix: 'Remove a file before adding another.',
    };
  }
  const existingBytes = existingList.reduce((sum, item) => sum + Number(item?.finalBytes || 0), 0);
  if (existingBytes + outcome.attachment.finalBytes > policy.maxTotalBytes) {
    return {
      ok: false,
      code: 'total_too_large',
      error: 'Adding this file would exceed the total evidence size limit.',
      fix: 'Remove a file or choose a smaller one.',
    };
  }

  return {
    ok: true,
    attachment: outcome.attachment,
  };
}

/**
 * Projects public-safe source records (hides rejected/retired unless flagged, attaches freshness).
 */
export function projectPublicSources(sources = OFFICIAL_SOURCES, asOfDate = DEFAULT_REFERENCE_DATE) {
  return (Array.isArray(sources) ? sources : [])
    .filter((s) => s && s.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED && s.reviewStatus !== SOURCE_REVIEW_STATES.RETIRED)
    .map((s) => ({
      ...s,
      freshness: evaluateSourceFreshness(s, asOfDate),
      isOfficialVerified:
        s.reviewStatus === SOURCE_REVIEW_STATES.APPROVED &&
        s.bindingNature !== BINDING_NATURE.UNVERIFIED_SUBMISSION,
    }));
}

/**
 * Creates a stateful source-review governance engine with duplicate prevention,
 * backend/client RBAC checks, moderation transitions, appeal handling, and hash-chained audit log.
 */
export function createSourceGovernanceEngine({
  initialSources = OFFICIAL_SOURCES,
  initialSubmissions = [],
  initialAuditLog = [],
  now = () => new Date().toISOString(),
  enforceClientPermission = false,
} = {}) {
  const sources = new Map((initialSources || []).map((s) => [s.id, structuredClone(s)]));
  const submissions = new Map((initialSubmissions || []).map((s) => [s.id, structuredClone(s)]));
  const auditLog = [...(initialAuditLog || [])];
  const submissionFingerprints = new Set(
    (initialSubmissions || []).map((s) => s.fingerprint).filter(Boolean)
  );

  function appendAudit(actor, action, targetKind, targetId, fromStatus, toStatus, reason) {
    const prevHash = auditLog.length ? auditLog[auditLog.length - 1].entryHash : 'genesis';
    const timestamp = now();
    const entryHash = computeRecordFingerprint([prevHash, timestamp, actor?.id || 'anon', action, targetKind, targetId, fromStatus, toStatus, reason]);
    const entry = {
      id: computeStableId('aud', [timestamp, targetId, action, entryHash]),
      timestamp,
      actorId: actor?.id || 'anonymous',
      actorRole: actor?.role || 'citizen',
      action,
      targetKind,
      targetId,
      fromStatus,
      toStatus,
      reason: minimizeForExternal(String(reason || '')),
      prevHash,
      entryHash,
    };
    auditLog.push(entry);
    return entry;
  }

  function assertReviewer(actor) {
    if (enforceClientPermission) {
      requirePermission('utilityMeterEvidence.review', actor);
    } else if (!actor || !ALLOWED_MODERATION_ROLES.has(String(actor.role || '').toLowerCase())) {
      const err = new Error('Reviewer or admin authorization is required.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  function assertAuditReader(actor) {
    if (enforceClientPermission) {
      requirePermission('utilityMeterEvidence.audit', actor);
    } else if (!actor || !ALLOWED_MODERATION_ROLES.has(String(actor.role || '').toLowerCase())) {
      const err = new Error('Audit access requires reviewer or admin role.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  return {
    listSources() {
      return Array.from(sources.values()).map((s) => structuredClone(s));
    },

    listSubmissions() {
      return Array.from(submissions.values()).map((s) => structuredClone(s));
    },

    submitFlagOrCorrection(payload = {}, actor = { id: 'public_visitor', role: 'citizen' }) {
      if (hasForbiddenUtilityPII(payload)) {
        const err = new Error('Submissions must not contain personal data, phone numbers, emails, Aadhaar, or full account numbers.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const sourceId = sanitizePlainText(String(payload.sourceId || '').trim(), { maxLength: 80 });
      const submissionType = sanitizePlainText(String(payload.submissionType || 'stale_or_conflict').trim(), { maxLength: 40 });
      const jurisdiction = sanitizePlainText(String(payload.jurisdiction || 'All India').trim(), { maxLength: 80 });
      const reportedIssue = sanitizePlainText(String(payload.reportedIssue || '').trim(), { maxLength: 500 });

      if (!reportedIssue || reportedIssue.length < 10) {
        const err = new Error('Describe the stale rule, conflict, or broken link in at least 10 characters using neutral facts.');
        err.code = 'VALIDATION_ERROR';
        throw err;
      }

      let normalizedUrl = '';
      if (payload.proposedUrl) {
        const urlCheck = validateOfficialUrl(payload.proposedUrl);
        if (!urlCheck.ok) {
          const err = new Error(urlCheck.reason);
          err.code = 'INVALID_URL';
          throw err;
        }
        normalizedUrl = urlCheck.normalizedUrl;
      }

      const fingerprint = computeRecordFingerprint([sourceId, submissionType, jurisdiction, reportedIssue.toLowerCase(), normalizedUrl]);
      if (submissionFingerprints.has(fingerprint)) {
        const err = new Error('An identical source correction or staleness report has already been logged.');
        err.code = 'DUPLICATE_SUBMISSION';
        throw err;
      }
      submissionFingerprints.add(fingerprint);

      const submission = {
        id: computeStableId('sub', [fingerprint]),
        sourceId: sourceId || 'general-utility-source',
        submissionType,
        jurisdiction,
        reportedIssue,
        proposedUrl: normalizedUrl,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        submittedByRef: actor?.id || 'public_visitor',
        fingerprint,
        createdAt: now(),
        moderationReason: '',
      };

      submissions.set(submission.id, submission);
      const auditEntry = appendAudit(
        actor,
        'submission_created',
        'submission',
        submission.id,
        null,
        SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        `Public flag submitted for ${submission.sourceId}`
      );
      return { submission: structuredClone(submission), auditEntry };
    },

    moderateItem(actor, { targetKind = 'source', targetId, decision, reason = '', correctedFields = {} } = {}) {
      assertReviewer(actor);
      if (!VALID_REVIEW_STATES.has(decision) || decision === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION) {
        const err = new Error('Moderation decision must be approved, needs_correction, rejected, or retired.');
        err.code = 'INVALID_DECISION';
        throw err;
      }
      const cleanReason = sanitizePlainText(String(reason || '').trim(), { maxLength: 300 });
      if (cleanReason.length < 5) {
        const err = new Error('Provide a neutral moderation reason (at least 5 characters).');
        err.code = 'REASON_REQUIRED';
        throw err;
      }
      if (hasForbiddenUtilityPII(correctedFields) || hasForbiddenUtilityPII(cleanReason)) {
        const err = new Error('Moderation fields must not contain personal data.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const map = targetKind === 'submission' ? submissions : sources;
      const item = map.get(targetId);
      if (!item) {
        const err = new Error(`Target ${targetKind} (${targetId}) not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }

      const fromStatus = item.reviewStatus;
      if (correctedFields.url) {
        const urlCheck = validateOfficialUrl(correctedFields.url);
        if (!urlCheck.ok) {
          const err = new Error(urlCheck.reason);
          err.code = 'INVALID_URL';
          throw err;
        }
        item.url = urlCheck.normalizedUrl;
      }
      if (correctedFields.lastCheckedAt && isValidIsoDate(correctedFields.lastCheckedAt)) {
        item.lastCheckedAt = correctedFields.lastCheckedAt;
      }
      if (typeof correctedFields.conflictNote === 'string') {
        item.conflictNote = sanitizePlainText(correctedFields.conflictNote, { maxLength: 300 });
      }
      if (decision === SOURCE_REVIEW_STATES.APPROVED && targetKind === 'source') {
        item.lastCheckedAt = item.lastCheckedAt || now().slice(0, 10);
        if (item.bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION) {
          item.bindingNature = BINDING_NATURE.EXPLANATORY_NOTE;
        }
      }

      item.reviewStatus = decision;
      item.moderationReason = cleanReason;
      item.updatedAt = now();
      map.set(item.id, item);

      const auditEntry = appendAudit(actor, `moderate_${decision}`, targetKind, item.id, fromStatus, decision, cleanReason);
      return { item: structuredClone(item), auditEntry };
    },

    appealModeration(actor, { targetKind = 'submission', targetId, reason = '' } = {}) {
      const cleanReason = sanitizePlainText(String(reason || '').trim(), { maxLength: 300 });
      if (cleanReason.length < 8) {
        const err = new Error('Appeal reason must be at least 8 characters.');
        err.code = 'REASON_REQUIRED';
        throw err;
      }
      const map = targetKind === 'submission' ? submissions : sources;
      const item = map.get(targetId);
      if (!item) {
        const err = new Error(`Target ${targetKind} (${targetId}) not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }
      if (
        item.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED &&
        item.reviewStatus !== SOURCE_REVIEW_STATES.NEEDS_CORRECTION
      ) {
        const err = new Error('Only rejected or needs_correction items can be appealed.');
        err.code = 'INVALID_STATE_TRANSITION';
        throw err;
      }
      const fromStatus = item.reviewStatus;
      item.reviewStatus = SOURCE_REVIEW_STATES.AWAITING_VERIFICATION;
      item.appealNote = cleanReason;
      item.updatedAt = now();
      map.set(item.id, item);

      const auditEntry = appendAudit(actor, 'appeal_submitted', targetKind, item.id, fromStatus, item.reviewStatus, cleanReason);
      return { item: structuredClone(item), auditEntry };
    },

    listQueue(actor) {
      assertReviewer(actor);
      return {
        sources: Array.from(sources.values()).map((s) => structuredClone(s)),
        submissions: Array.from(submissions.values()).map((s) => structuredClone(s)),
      };
    },

    getAuditLog(actor) {
      assertAuditReader(actor);
      return auditLog.map((e) => structuredClone(e));
    },
  };
}

/**
 * Builds an editable, neutral structured evidence summary with dates, reading deltas,
 * inspection references, attachment hashes, and cited official sources.
 */
export function buildStructuredSummaryDraft({
  intake = {},
  comparison = null,
  inspections = [],
  attachments = [],
  citedSources = [],
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const utilityLabel = intake.utilityType === 'water' ? 'Municipal Water Supply' : 'Electricity (DISCOM)';
  const stageObj = GRIEVANCE_STAGES.find((s) => s.id === intake.currentStageId) || GRIEVANCE_STAGES[0];
  const inspStatusObj = INSPECTION_STATUSES.find((s) => s.id === intake.inspectionStatus) || INSPECTION_STATUSES[0];

  const lines = [
    `PUBLIC UTILITY METER READING & ESTIMATED BILL CORRECTION EVIDENCE SUMMARY`,
    `Generated Date: ${asOfDate} | Utility: ${utilityLabel} | Jurisdiction: ${intake.jurisdiction || 'Not specified'}`,
    `Masked Consumer Reference: ${intake.maskedConsumerRef || 'XXXX-0000'} | Current Stage: ${stageObj.label}`,
    `Inspection Status: ${inspStatusObj.label}`,
    ``,
    `1. METER READING vs. BILLED CONSUMPTION COMPARISON`,
  ];

  if (comparison?.hasComparison) {
    lines.push(`- ${comparison.formulaExplanation}`);
    for (const f of comparison.findings) {
      lines.push(`- [Check] ${f.message}`);
    }
    for (const r of comparison.sortedReadings) {
      lines.push(
        `  * ${r.readingDate} | ${r.readingBasis} | Dial: ${r.meterValue} ${comparison.unitLabel} | Billed: ${r.billedUnits} ${comparison.unitLabel} (Rs ${r.billedAmountInr}) | Ref: ${r.billNumberMasked}`
      );
    }
  } else {
    lines.push(`- Fewer than two chronological readings logged; attach prior bills and current meter reading photo.`);
  }

  lines.push(``, `2. INSPECTION & METER TEST RECORDS`);
  if (Array.isArray(inspections) && inspections.length > 0) {
    for (const insp of inspections) {
      lines.push(
        `- ${insp.inspectionDate} | ${insp.authorityName} (${insp.referenceMasked}) | Status: ${insp.status}${insp.observedReading !== null && insp.observedReading !== undefined ? ` | Observed: ${insp.observedReading}` : ''}`
      );
    }
  } else {
    lines.push(`- No formal utility site inspection or meter-test report recorded yet.`);
  }

  lines.push(``, `3. EVIDENCE FILES INDEX (METADATA-STRIPPED HASHES)`);
  if (Array.isArray(attachments) && attachments.length > 0) {
    for (const a of attachments) {
      lines.push(`- ${a.displayName} (${a.mimeType}, ${a.finalBytes} bytes, sha256:${String(a.sha256 || '').slice(0, 12)})`);
    }
  } else {
    lines.push(`- No local attachments indexed yet.`);
  }

  lines.push(``, `4. CITED PRIMARY SOURCES & VERIFICATION DATES`);
  for (const src of citedSources) {
    lines.push(
      `- ${src.sourceName} (${src.authority}) | URL: ${src.url} | Issued: ${src.issueDate || 'N/A'} | Last Checked: ${src.lastCheckedAt || 'Unverified'}`
    );
  }

  lines.push(
    ``,
    `DISCLAIMER: ${OFFICIAL_HANDOFF_NOTICE}`,
    `NOTE: Review and verify every reading, date, and masked reference before copying or submitting externally.`
  );

  return minimizeForExternal(lines.join('\n'));
}

/**
 * Enforces mandatory user review before copying, printing, or sharing generated text.
 */
export function prepareSummarySharePayload({ summaryText = '', reviewedByUser = false, citedSources = [] } = {}) {
  if (!reviewedByUser) {
    return {
      ok: false,
      code: 'REVIEW_REQUIRED',
      error: 'Confirm that you have reviewed the generated dates, readings, and masked references before copying or sharing.',
    };
  }
  const cleanText = minimizeForExternal(String(summaryText || '').trim());
  if (!cleanText || cleanText.length < 20) {
    return {
      ok: false,
      code: 'EMPTY_SUMMARY',
      error: 'Summary text is empty. Generate or enter a summary before copying.',
    };
  }
  return {
    ok: true,
    text: cleanText,
    citationCount: Array.isArray(citedSources) ? citedSources.length : 0,
  };
}

/**
 * Exports a registration-free Markdown checklist and JSON evidence index with source citations.
 */
export function exportEvidenceChecklistBundle({
  intake = {},
  comparison = null,
  inspections = [],
  attachments = [],
  checkedItemIds = [],
  checklistResults = [],
  citedSources = OFFICIAL_SOURCES,
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const checkedSet = new Set(checkedItemIds || []);
  const markdownLines = [
    `# Public Utility Meter & Estimated Bill Correction Evidence Checklist`,
    `- Exported: ${asOfDate}`,
    `- Utility: ${intake.utilityType === 'water' ? 'Municipal Water Supply' : 'Electricity (DISCOM)'}`,
    `- Jurisdiction: ${intake.jurisdiction || 'All India'}`,
    `- Masked Reference: ${intake.maskedConsumerRef || 'XXXX-0000'}`,
    `- Schema Version: ${SCHEMA_VERSION}`,
    ``,
    `> ${OFFICIAL_HANDOFF_NOTICE}`,
    ``,
    `## Checklist Items`,
    ...checklistResults.map((item) => {
      const box = checkedSet.has(item.id) ? '[x]' : '[ ]';
      const srcNote = item.source
        ? ` — Source: ${item.source.sourceName} (${item.source.url}, Checked: ${item.source.lastCheckedAt || 'Unverified'})`
        : '';
      return `- ${box} **${item.title}** [${item.bindingNature}]${srcNote}`;
    }),
    ``,
    `## Comparison Snapshot`,
    comparison?.hasComparison ? `- ${comparison.formulaExplanation}` : '- Fewer than 2 readings recorded.',
    ``,
    `## Cited Official Sources`,
    ...citedSources.map(
      (s) =>
        `- **${s.sourceName}** (${s.authority}, ${s.jurisdiction}) — ${s.url} | Issued: ${s.issueDate || 'N/A'} | Last Checked: ${s.lastCheckedAt || 'Unverified'} | Status: ${s.reviewStatus}`
    ),
  ];

  const jsonIndex = {
    schemaVersion: SCHEMA_VERSION,
    sourceSchemaVersion: SOURCE_SCHEMA_VERSION,
    exportedAt: asOfDate,
    notice: OFFICIAL_HANDOFF_NOTICE,
    disclaimer: NO_GUARANTEE_DISCLAIMER,
    intake: {
      utilityType: intake.utilityType || 'electricity',
      jurisdiction: intake.jurisdiction || 'All India',
      maskedConsumerRef: intake.maskedConsumerRef || 'XXXX-0000',
      currentStageId: intake.currentStageId || 'stage_1_billing_desk',
      inspectionStatus: intake.inspectionStatus || 'not_requested',
    },
    comparisonSummary: comparison
      ? {
          hasComparison: comparison.hasComparison,
          metrics: comparison.metrics,
          findings: comparison.findings,
          formulaExplanation: comparison.formulaExplanation,
        }
      : null,
    inspections: (inspections || []).map((x) => ({
      id: x.id,
      inspectionDate: x.inspectionDate,
      status: x.status,
      observedReading: x.observedReading,
      authorityName: x.authorityName,
      referenceMasked: x.referenceMasked,
    })),
    attachments: (attachments || []).map((a) => ({
      id: a.id,
      displayName: a.displayName,
      mimeType: a.mimeType,
      finalBytes: a.finalBytes,
      sha256: a.sha256,
    })),
    checkedItemIds: Array.from(checkedSet),
    sources: citedSources.map((s) => ({
      id: s.id,
      sourceName: s.sourceName,
      authority: s.authority,
      authorityLevel: s.authorityLevel,
      jurisdiction: s.jurisdiction,
      url: s.url,
      issueDate: s.issueDate || null,
      lastCheckedAt: s.lastCheckedAt || null,
      bindingNature: s.bindingNature,
      reviewStatus: s.reviewStatus,
    })),
  };

  return {
    markdown: minimizeForExternal(markdownLines.join('\n')),
    jsonString: JSON.stringify(jsonIndex, null, 2),
    jsonIndex,
  };
}

/**
 * Migrates legacy v0 or uninitialized state into schema v1 with rollback snapshot.
 */
export function migrateUtilityMeterState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return {
      schemaVersion: SCHEMA_VERSION,
      consentGranted: false,
      intake: {
        utilityType: 'electricity',
        jurisdiction: 'Delhi',
        authorityId: 'auth-derc-delhi',
        currentStageId: 'stage_1_billing_desk',
        inspectionStatus: 'not_requested',
        maskedConsumerRef: 'XXXX-4821',
        disputeDate: DEFAULT_REFERENCE_DATE,
        summaryNote: '',
      },
      readings: [],
      inspections: [],
      replacementNotices: [],
      testRequests: [],
      replacementCheckedIds: [],
      checkedItemIds: [],
      attachmentSummaries: [],
      summaryDraft: '',
      reviewedByUser: false,
      updatedAt: null,
    };
  }

  if (rawState.schemaVersion === SCHEMA_VERSION) {
    return {
      ...rawState,
      consentGranted: Boolean(rawState.consentGranted),
      readings: Array.isArray(rawState.readings) ? rawState.readings : [],
      inspections: Array.isArray(rawState.inspections) ? rawState.inspections : [],
      replacementNotices: Array.isArray(rawState.replacementNotices) ? rawState.replacementNotices : [],
      testRequests: Array.isArray(rawState.testRequests) ? rawState.testRequests : [],
      replacementCheckedIds: Array.isArray(rawState.replacementCheckedIds) ? rawState.replacementCheckedIds : [],
      checkedItemIds: Array.isArray(rawState.checkedItemIds) ? rawState.checkedItemIds : [],
      attachmentSummaries: Array.isArray(rawState.attachmentSummaries) ? rawState.attachmentSummaries : [],
      summaryDraft: typeof rawState.summaryDraft === 'string' ? rawState.summaryDraft : '',
      reviewedByUser: Boolean(rawState.reviewedByUser),
    };
  }

  // Upgrade v0 legacy state cleanly while keeping exact rollback snapshot
  return {
    schemaVersion: SCHEMA_VERSION,
    consentGranted: Boolean(rawState.consentGranted),
    intake: {
      utilityType: rawState.utilityType || rawState.intake?.utilityType || 'electricity',
      jurisdiction: rawState.jurisdiction || rawState.intake?.jurisdiction || 'Delhi',
      authorityId: rawState.authorityId || rawState.intake?.authorityId || '',
      currentStageId: rawState.currentStageId || rawState.intake?.currentStageId || 'stage_1_billing_desk',
      inspectionStatus: rawState.inspectionStatus || rawState.intake?.inspectionStatus || 'not_requested',
      maskedConsumerRef: rawState.maskedConsumerRef || rawState.intake?.maskedConsumerRef || 'XXXX-0000',
      disputeDate: rawState.disputeDate || rawState.intake?.disputeDate || DEFAULT_REFERENCE_DATE,
      summaryNote: rawState.summaryNote || rawState.intake?.summaryNote || '',
    },
    readings: Array.isArray(rawState.readings) ? rawState.readings : [],
    inspections: Array.isArray(rawState.inspections) ? rawState.inspections : [],
    replacementNotices: Array.isArray(rawState.replacementNotices) ? rawState.replacementNotices : [],
    testRequests: Array.isArray(rawState.testRequests) ? rawState.testRequests : [],
    replacementCheckedIds: Array.isArray(rawState.replacementCheckedIds) ? rawState.replacementCheckedIds : [],
    checkedItemIds: Array.isArray(rawState.checkedItemIds) ? rawState.checkedItemIds : [],
    attachmentSummaries: Array.isArray(rawState.attachmentSummaries) ? rawState.attachmentSummaries : [],
    summaryDraft: typeof rawState.summaryDraft === 'string' ? rawState.summaryDraft : '',
    reviewedByUser: Boolean(rawState.reviewedByUser),
    updatedAt: rawState.updatedAt || null,
    _rollbackSnapshot: structuredClone(rawState),
  };
}

/**
 * Safely rolls back a migrated v1 state to its pre-migration snapshot if present.
 */
export function rollbackUtilityMeterState(v1State) {
  if (!v1State || typeof v1State !== 'object') return null;
  if (v1State._rollbackSnapshot) {
    return structuredClone(v1State._rollbackSnapshot);
  }
  return {
    utilityType: v1State.intake?.utilityType || 'electricity',
    jurisdiction: v1State.intake?.jurisdiction || 'Delhi',
    maskedConsumerRef: v1State.intake?.maskedConsumerRef || 'XXXX-0000',
    readings: v1State.readings || [],
    inspections: v1State.inspections || [],
    checkedItemIds: v1State.checkedItemIds || [],
    consentGranted: Boolean(v1State.consentGranted),
  };
}
