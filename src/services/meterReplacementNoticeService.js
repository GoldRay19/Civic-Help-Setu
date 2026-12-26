/**
 * @file meterReplacementNoticeService.js
 * @description Pure domain engine for Electricity Meter Replacement Notice and Consumption
 * Dispute Evidence (#6124).
 *
 * Capabilities:
 * - Validation, PII rejection & duplicate detection for meter replacement notices and test requests
 * - Old-to-new meter reading handoff & pre- vs. post-replacement consumption comparison
 * - Unified chronological timeline distinguishing user-entered updates from official references
 * - Source verification status evaluation (verified, stale, conflicting, incomplete, unavailable, superseded)
 * - Defense-in-depth text redaction for logs, exports & printable summaries
 * - Authority-tier & jurisdiction boundary filtering (national / state / district / municipal / agency)
 * - Guided journey readiness progress calculation & printable summary generation
 */

import {
  ENTRY_ORIGINS,
  ENTRY_ORIGIN_LABELS,
  JURISDICTION_LEVELS,
  METER_TEST_TYPES,
  REPLACEMENT_AUTHORITATIVE_SOURCES,
  REPLACEMENT_DISCLAIMER,
  REPLACEMENT_EVIDENCE_CHECKLIST,
  REPLACEMENT_GLOSSARY,
  REPLACEMENT_JOURNEY_STEPS,
  REPLACEMENT_NOTICE_TYPES,
  REPLACEMENT_SCHEMA_VERSION,
  TEST_REQUEST_STATUSES,
  VERIFICATION_STATUSES,
} from '../data/meterReplacementNoticeData.js';
import {
  DEFAULT_REFERENCE_DATE,
  computeRecordFingerprint,
  computeStableId,
  daysBetweenIsoDates,
  hasForbiddenUtilityPII,
  isValidIsoDate,
} from './utilityMeterEvidenceService.js';
import { sanitizePlainText } from '../utils/safeContent.js';

export {
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  ENTRY_ORIGIN_LABELS,
  JURISDICTION_LEVELS,
  METER_TEST_TYPES,
  REPLACEMENT_AUTHORITATIVE_SOURCES,
  REPLACEMENT_DISCLAIMER,
  REPLACEMENT_EVIDENCE_CHECKLIST,
  REPLACEMENT_GLOSSARY,
  REPLACEMENT_JOURNEY_STEPS,
  REPLACEMENT_NOTICE_TYPES,
  REPLACEMENT_SCHEMA_VERSION,
  TEST_REQUEST_STATUSES,
  VERIFICATION_STATUSES,
};

const VALID_NOTICE_TYPES = new Set(REPLACEMENT_NOTICE_TYPES.map((t) => t.id));
const VALID_TEST_TYPES = new Set(METER_TEST_TYPES.map((t) => t.id));
const VALID_TEST_STATUSES = new Set(TEST_REQUEST_STATUSES.map((t) => t.id));
const VALID_ENTRY_ORIGINS = new Set(Object.values(ENTRY_ORIGINS));
const VALID_JURISDICTION_LEVELS = new Set(JURISDICTION_LEVELS.map((l) => l.id));

const REDACTION_RULES = Object.freeze([
  { pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-ID]' },
  { pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-TAX-ID]' },
  { pattern: /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/g, replacement: '[REDACTED-TOKEN]' },
  {
    pattern: /\b(?:otp|password|passcode|mpin|pin|cvv|biometric|fingerprint|iris)\b\s*[:=#-]?\s*\S+/gi,
    replacement: '[REDACTED-SECRET]',
  },
  { pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED-EMAIL]' },
  {
    pattern: /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g,
    replacement: '[REDACTED-PHONE]',
  },
  { pattern: /\b\d{9,18}\b/g, replacement: '[REDACTED-ACCOUNT]' },
]);

/**
 * Redacts personal identifiers, full account numbers, credentials, emails, and phones
 * from free-text logs, exports, or printable summaries.
 */
export function redactSensitiveUtilityText(input = '') {
  let out = String(input ?? '');
  for (const rule of REDACTION_RULES) {
    out = out.replace(rule.pattern, rule.replacement);
  }
  return out;
}

function parseOptionalNumber(raw) {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Validates and normalizes an electricity meter replacement notice record with PII rejection
 * and duplicate-detection fingerprint generation.
 */
export function validateMeterReplacementNotice(input = {}, existingNotices = []) {
  const errors = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Meter replacement notice details are required.'] };
  }

  if (hasForbiddenUtilityPII(input)) {
    return {
      ok: false,
      code: 'FORBIDDEN_PII',
      errors: [
        'Remove Aadhaar, PAN, mobile numbers, emails, passwords, OTPs, or unmasked 9–18 digit account numbers. Use masked references only (e.g., NTC-XXXX-104).',
      ],
    };
  }

  const noticeType = VALID_NOTICE_TYPES.has(input.noticeType)
    ? input.noticeType
    : '';
  if (!noticeType) {
    errors.push('Select a valid meter replacement notice reason.');
  }

  const issuingAuthority = sanitizePlainText(String(input.issuingAuthority || '').trim());
  if (issuingAuthority.length < 2) {
    errors.push('Enter the issuing electricity company or office name (at least 2 characters).');
  }

  const jurisdiction = sanitizePlainText(String(input.jurisdiction || '').trim());
  if (!jurisdiction) {
    errors.push('Select the state or jurisdiction for this notice.');
  }

  const noticeDate = String(input.noticeDate || '').trim();
  if (!isValidIsoDate(noticeDate)) {
    errors.push('Enter a valid notice date (YYYY-MM-DD).');
  }

  const replacementDate = String(input.replacementDate || '').trim();
  if (replacementDate && !isValidIsoDate(replacementDate)) {
    errors.push('Enter a valid scheduled or actual replacement date (YYYY-MM-DD).');
  }
  if (noticeDate && replacementDate && isValidIsoDate(noticeDate) && isValidIsoDate(replacementDate)) {
    if (replacementDate < noticeDate) {
      errors.push('Replacement date cannot be earlier than the notice date.');
    }
  }

  const noticeRefMasked = sanitizePlainText(String(input.noticeRefMasked || '').trim());
  const oldMeterSerialMasked = sanitizePlainText(String(input.oldMeterSerialMasked || '').trim());
  const newMeterSerialMasked = sanitizePlainText(String(input.newMeterSerialMasked || '').trim());
  const sealingMemoRefMasked = sanitizePlainText(String(input.sealingMemoRefMasked || '').trim());

  const oldFinalReading = parseOptionalNumber(input.oldFinalReading);
  if (Number.isNaN(oldFinalReading) || (oldFinalReading !== null && oldFinalReading < 0)) {
    errors.push('Old meter final reading must be a non-negative number.');
  }

  const newOpeningReading = parseOptionalNumber(input.newOpeningReading);
  if (Number.isNaN(newOpeningReading) || (newOpeningReading !== null && newOpeningReading < 0)) {
    errors.push('New meter opening reading must be a non-negative number.');
  }

  if (
    oldMeterSerialMasked &&
    newMeterSerialMasked &&
    oldMeterSerialMasked.toLowerCase() === newMeterSerialMasked.toLowerCase()
  ) {
    errors.push('New meter serial reference should differ from the removed old meter serial reference.');
  }

  const multiplyingFactorRaw = parseOptionalNumber(input.multiplyingFactor);
  const multiplyingFactor = multiplyingFactorRaw === null ? 1 : multiplyingFactorRaw;
  if (Number.isNaN(multiplyingFactor) || multiplyingFactor <= 0 || multiplyingFactor > 1000) {
    errors.push('Multiplying factor must be a positive number (usually 1 for standard domestic meters).');
  }

  const entryOrigin = VALID_ENTRY_ORIGINS.has(input.entryOrigin)
    ? input.entryOrigin
    : ENTRY_ORIGINS.USER_ENTERED;

  const sealingMemoReceived = Boolean(input.sealingMemoReceived);
  const advanceNoticeReceived = Boolean(input.advanceNoticeReceived);
  const notes = sanitizePlainText(String(input.notes || '').trim()).slice(0, 500);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const fingerprint = computeRecordFingerprint([
    noticeType,
    issuingAuthority.toLowerCase(),
    jurisdiction.toLowerCase(),
    noticeDate,
    replacementDate,
    noticeRefMasked.toLowerCase(),
    oldMeterSerialMasked.toLowerCase(),
    newMeterSerialMasked.toLowerCase(),
  ]);

  const isDuplicate = Array.isArray(existingNotices)
    ? existingNotices.some((item) => item && item.fingerprint === fingerprint)
    : false;
  if (isDuplicate) {
    return {
      ok: false,
      code: 'DUPLICATE_NOTICE',
      errors: ['This meter replacement notice appears to already be logged (matching type, authority, date, and references).'],
    };
  }

  const normalized = {
    id: computeStableId('mrn', [fingerprint]),
    fingerprint,
    noticeType,
    issuingAuthority,
    jurisdiction,
    noticeDate,
    replacementDate: replacementDate || '',
    noticeRefMasked: noticeRefMasked || 'REF-UNSPECIFIED',
    oldMeterSerialMasked,
    newMeterSerialMasked,
    oldFinalReading,
    newOpeningReading,
    multiplyingFactor,
    sealingMemoReceived,
    sealingMemoRefMasked,
    advanceNoticeReceived,
    entryOrigin,
    notes,
  };

  return { ok: true, normalized };
}

/**
 * Validates and normalizes a meter accuracy test request entry with PII rejection
 * and duplicate detection.
 */
export function validateMeterTestRequest(input = {}, existingRequests = []) {
  const errors = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['Meter test request details are required.'] };
  }

  if (hasForbiddenUtilityPII(input)) {
    return {
      ok: false,
      code: 'FORBIDDEN_PII',
      errors: [
        'Remove Aadhaar, PAN, mobile numbers, emails, passwords, OTPs, or unmasked 9–18 digit account numbers. Use masked receipt/docket references only.',
      ],
    };
  }

  const testType = VALID_TEST_TYPES.has(input.testType) ? input.testType : '';
  if (!testType) {
    errors.push('Select a valid meter test type (check meter, DISCOM lab, or NABL lab).');
  }

  const requestDate = String(input.requestDate || '').trim();
  if (!isValidIsoDate(requestDate)) {
    errors.push('Enter a valid test request date (YYYY-MM-DD).');
  }

  const status = VALID_TEST_STATUSES.has(input.status) ? input.status : 'preparing';
  const authorityOrLabName = sanitizePlainText(String(input.authorityOrLabName || '').trim());
  if (authorityOrLabName.length < 2) {
    errors.push('Enter the utility office or laboratory name.');
  }

  const receiptRefMasked = sanitizePlainText(String(input.receiptRefMasked || '').trim());
  const reportedErrorPct = parseOptionalNumber(input.reportedErrorPct);
  if (Number.isNaN(reportedErrorPct) || (reportedErrorPct !== null && Math.abs(reportedErrorPct) > 200)) {
    errors.push('Reported error percentage must be a number between -200 and 200.');
  }

  const entryOrigin = VALID_ENTRY_ORIGINS.has(input.entryOrigin)
    ? input.entryOrigin
    : ENTRY_ORIGINS.USER_ENTERED;

  const witnessedRequested = Boolean(input.witnessedRequested);
  const notes = sanitizePlainText(String(input.notes || '').trim()).slice(0, 500);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const fingerprint = computeRecordFingerprint([
    testType,
    requestDate,
    status,
    authorityOrLabName.toLowerCase(),
    receiptRefMasked.toLowerCase(),
  ]);

  const isDuplicate = Array.isArray(existingRequests)
    ? existingRequests.some((item) => item && item.fingerprint === fingerprint)
    : false;
  if (isDuplicate) {
    return {
      ok: false,
      code: 'DUPLICATE_TEST_REQUEST',
      errors: ['This meter test request appears to already be logged (matching type, date, lab, and reference).'],
    };
  }

  const normalized = {
    id: computeStableId('mtr', [fingerprint]),
    fingerprint,
    testType,
    requestDate,
    status,
    authorityOrLabName,
    receiptRefMasked: receiptRefMasked || 'RCPT-PENDING',
    witnessedRequested,
    reportedErrorPct,
    entryOrigin,
    notes,
  };

  return { ok: true, normalized };
}

/**
 * Evaluates a replacement-dispute source record for freshness, conflicts, missing fields,
 * unavailability, superseded links, and unverified status.
 */
export function evaluateReplacementSourceStatus(source, asOfDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: VERIFICATION_STATUSES.INCOMPLETE,
      flags: ['incomplete'],
      ageDays: null,
      isStale: false,
      isSuperseded: false,
      isUnavailable: false,
      hasConflict: false,
      needsCautionBanner: true,
    };
  }

  const flags = [];
  const intervalDays = Number(source.reviewIntervalDays) > 0 ? Number(source.reviewIntervalDays) : 90;
  const ageDays = source.lastVerifiedAt ? daysBetweenIsoDates(source.lastVerifiedAt, asOfDate) : null;

  const isSuperseded =
    source.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED || Boolean(source.supersededById);
  if (isSuperseded) flags.push('superseded');

  const isUnavailable = source.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE;
  if (isUnavailable) flags.push('unavailable');

  const hasConflict =
    source.verificationStatus === VERIFICATION_STATUSES.CONFLICTING ||
    Boolean(String(source.conflictNote || '').trim());
  if (hasConflict) flags.push('conflicting');

  const isAwaiting = source.verificationStatus === VERIFICATION_STATUSES.AWAITING_VERIFICATION;
  if (isAwaiting) flags.push('awaiting_verification');

  const missingFields = Array.isArray(source.missingFields) ? source.missingFields.filter(Boolean) : [];
  if (!source.url) missingFields.push('url');
  if (!source.publicationDate) missingFields.push('publicationDate');
  if (!source.lastVerifiedAt && !isUnavailable) missingFields.push('lastVerifiedAt');

  const isIncomplete =
    source.verificationStatus === VERIFICATION_STATUSES.INCOMPLETE || missingFields.length > 0;
  if (isIncomplete) flags.push('incomplete');

  const isStale =
    source.verificationStatus === VERIFICATION_STATUSES.STALE ||
    (ageDays !== null && ageDays > intervalDays);
  if (isStale) flags.push('stale');

  let effectiveStatus = VERIFICATION_STATUSES.VERIFIED;
  if (isSuperseded) effectiveStatus = VERIFICATION_STATUSES.SUPERSEDED;
  else if (isUnavailable) effectiveStatus = VERIFICATION_STATUSES.UNAVAILABLE;
  else if (hasConflict) effectiveStatus = VERIFICATION_STATUSES.CONFLICTING;
  else if (isAwaiting) effectiveStatus = VERIFICATION_STATUSES.AWAITING_VERIFICATION;
  else if (isStale) effectiveStatus = VERIFICATION_STATUSES.STALE;
  else if (isIncomplete) effectiveStatus = VERIFICATION_STATUSES.INCOMPLETE;

  return {
    effectiveStatus,
    flags: Array.from(new Set(flags)),
    ageDays,
    missingFields: Array.from(new Set(missingFields)),
    isStale,
    isSuperseded,
    isUnavailable,
    hasConflict,
    isIncomplete,
    needsCautionBanner: flags.length > 0,
  };
}

/**
 * Separates and filters replacement-dispute sources strictly by jurisdiction and authority
 * level so national, state, district, municipal, and agency rules stay clearly distinct.
 */
export function filterReplacementSourcesByJurisdiction(
  sources = REPLACEMENT_AUTHORITATIVE_SOURCES,
  { jurisdiction = 'All', authorityLevel = 'All', includeSuperseded = false, asOfDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const list = Array.isArray(sources) ? sources : [];
  const filtered = list
    .map((src) => ({
      ...src,
      statusMeta: evaluateReplacementSourceStatus(src, asOfDate),
    }))
    .filter((src) => {
      if (!includeSuperseded && src.statusMeta.isSuperseded) return false;
      if (authorityLevel && authorityLevel !== 'All') {
        if (!VALID_JURISDICTION_LEVELS.has(authorityLevel) || src.authorityLevel !== authorityLevel) {
          return false;
        }
      }
      if (jurisdiction && jurisdiction !== 'All' && jurisdiction !== 'All India') {
        // Strict jurisdiction boundary: show matching state plus All India baseline entries clearly labelled
        if (src.jurisdiction !== jurisdiction && src.jurisdiction !== 'All India') {
          return false;
        }
      }
      return true;
    });

  const tierOrder = Object.fromEntries(JURISDICTION_LEVELS.map((l) => [l.id, l.order]));
  filtered.sort((a, b) => (tierOrder[a.authorityLevel] || 99) - (tierOrder[b.authorityLevel] || 99));

  const groupedByLevel = JURISDICTION_LEVELS.map((level) => ({
    ...level,
    sources: filtered.filter((s) => s.authorityLevel === level.id),
  })).filter((g) => g.sources.length > 0);

  return { filtered, groupedByLevel };
}

/**
 * Checks meter-replacement handoff continuity, pre- vs. post-replacement consumption shifts,
 * and builds a unified chronological timeline marking user-entered vs. official references.
 */
export function analyzeReplacementAndConsumptionContinuity({
  notices = [],
  readings = [],
  testRequests = [],
  inspections = [],
} = {}) {
  const sortedNotices = [...(Array.isArray(notices) ? notices : [])].sort((a, b) =>
    String(a.replacementDate || a.noticeDate || '').localeCompare(
      String(b.replacementDate || b.noticeDate || '')
    )
  );
  const sortedReadings = [...(Array.isArray(readings) ? readings : [])].sort((a, b) =>
    String(a.readingDate || '').localeCompare(String(b.readingDate || ''))
  );
  const sortedTests = [...(Array.isArray(testRequests) ? testRequests : [])].sort((a, b) =>
    String(a.requestDate || '').localeCompare(String(b.requestDate || ''))
  );
  const sortedInspections = [...(Array.isArray(inspections) ? inspections : [])].sort((a, b) =>
    String(a.inspectionDate || '').localeCompare(String(b.inspectionDate || ''))
  );

  const findings = [];
  const latestNotice = sortedNotices[sortedNotices.length - 1] || null;
  const pivotDate = latestNotice?.replacementDate || latestNotice?.noticeDate || null;

  // Check notice documentation gaps
  for (const notice of sortedNotices) {
    if (!notice.sealingMemoReceived) {
      findings.push({
        code: 'missing_sealing_memo',
        severity: 'warning',
        message: `Notice ${notice.noticeRefMasked} (${notice.noticeDate}): sealing / meter-change memo is not yet recorded as received. Request a copy showing old and new meter serial numbers.`,
      });
    }
    if (!notice.advanceNoticeReceived && notice.noticeType === 'scheduled_smart_meter') {
      findings.push({
        code: 'no_advance_notice',
        severity: 'info',
        message: `Scheduled smart-meter notice ${notice.noticeRefMasked}: user noted no advance notice was received. Verify applicable state supply code notice rules.`,
      });
    }
    if (notice.newOpeningReading !== null && notice.newOpeningReading !== undefined && notice.newOpeningReading > 0) {
      findings.push({
        code: 'nonzero_opening_reading',
        severity: 'warning',
        message: `New meter ${notice.newMeterSerialMasked || 'unspecified'} shows a non-zero opening reading (${notice.newOpeningReading} kWh). Confirm billing subtracts this starting value.`,
      });
    }
    if (notice.multiplyingFactor && notice.multiplyingFactor !== 1) {
      findings.push({
        code: 'non_unit_multiplying_factor',
        severity: 'info',
        message: `Multiplying factor recorded as ${notice.multiplyingFactor}. Confirm the bill applies the same factor to both old and new meter periods.`,
      });
    }
  }

  // Detect unexplained reading drops without a replacement notice
  for (let i = 1; i < sortedReadings.length; i += 1) {
    const prev = sortedReadings[i - 1];
    const curr = sortedReadings[i];
    if (
      typeof prev.meterValue === 'number' &&
      typeof curr.meterValue === 'number' &&
      curr.meterValue < prev.meterValue
    ) {
      const coveredByNotice = sortedNotices.some((n) => {
        const d = n.replacementDate || n.noticeDate;
        return d && d >= prev.readingDate && d <= curr.readingDate;
      });
      if (!coveredByNotice) {
        findings.push({
          code: 'unlinked_reading_drop',
          severity: 'warning',
          message: `Reading dropped from ${prev.meterValue} (${prev.readingDate}) to ${curr.meterValue} (${curr.readingDate}) with no logged meter replacement notice in between. Log the replacement slip or check for a rollover/estimated-bill reset.`,
        });
      }
    }
  }

  // Pre- vs. post-replacement average billed units comparison
  let preAverageUnits = null;
  let postAverageUnits = null;
  let consumptionRatio = null;

  if (pivotDate && sortedReadings.length > 0) {
    const preReadings = sortedReadings.filter(
      (r) => r.readingDate && r.readingDate < pivotDate && Number.isFinite(Number(r.billedUnits))
    );
    const postReadings = sortedReadings.filter(
      (r) => r.readingDate && r.readingDate >= pivotDate && Number.isFinite(Number(r.billedUnits))
    );

    if (preReadings.length > 0) {
      preAverageUnits = Number(
        (preReadings.reduce((sum, r) => sum + Number(r.billedUnits), 0) / preReadings.length).toFixed(2)
      );
    }
    if (postReadings.length > 0) {
      postAverageUnits = Number(
        (postReadings.reduce((sum, r) => sum + Number(r.billedUnits), 0) / postReadings.length).toFixed(2)
      );
    }
    if (preAverageUnits !== null && preAverageUnits > 0 && postAverageUnits !== null) {
      consumptionRatio = Number((postAverageUnits / preAverageUnits).toFixed(2));
      if (consumptionRatio >= 1.5) {
        findings.push({
          code: 'post_replacement_consumption_jump',
          severity: 'warning',
          message: `Average billed units after ${pivotDate} (${postAverageUnits} units/cycle) are ${consumptionRatio}x the pre-replacement average (${preAverageUnits} units/cycle). This is an advisory comparison—check carryover units, multiplying factor, seasonal load, or request a meter accuracy test.`,
        });
      }
    }
  }

  // Check test requests for high user-reported error margin (informational only)
  for (const test of sortedTests) {
    if (typeof test.reportedErrorPct === 'number' && Math.abs(test.reportedErrorPct) >= 3) {
      findings.push({
        code: 'reported_meter_error_margin',
        severity: 'warning',
        message: `User-recorded test entry ${test.receiptRefMasked} notes ${test.reportedErrorPct}% error. Verify the official signed lab report and applicable SERC permissible error limit before claiming adjustment.`,
      });
    }
  }

  // Unified chronology keeping entryOrigin crystal clear
  const chronology = [
    ...sortedNotices.map((n) => ({
      id: n.id,
      date: n.replacementDate || n.noticeDate,
      kind: 'replacement_notice',
      kindLabel: 'Replacement Notice',
      title: `${n.issuingAuthority} — ${n.noticeRefMasked}`,
      detail: `Reason: ${n.noticeType} · Old: ${n.oldMeterSerialMasked || 'n/a'} (${n.oldFinalReading ?? 'n/a'}) → New: ${n.newMeterSerialMasked || 'n/a'} (${n.newOpeningReading ?? 'n/a'})`,
      entryOrigin: n.entryOrigin || ENTRY_ORIGINS.USER_ENTERED,
    })),
    ...sortedReadings.map((r) => ({
      id: r.id || `rd-${r.readingDate}`,
      date: r.readingDate,
      kind: 'reading',
      kindLabel: 'Meter Reading / Bill',
      title: `Dial: ${r.meterValue} · Billed: ${r.billedUnits} units`,
      detail: `Ref: ${r.billNumberMasked || 'n/a'} · Basis: ${r.readingBasis || 'unspecified'}`,
      entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
    })),
    ...sortedTests.map((t) => ({
      id: t.id,
      date: t.requestDate,
      kind: 'test_request',
      kindLabel: 'Meter Test Request',
      title: `${t.authorityOrLabName} — ${t.receiptRefMasked}`,
      detail: `Type: ${t.testType} · Status: ${t.status}${t.witnessedRequested ? ' · Witnessed requested' : ''}`,
      entryOrigin: t.entryOrigin || ENTRY_ORIGINS.USER_ENTERED,
    })),
    ...sortedInspections.map((x) => ({
      id: x.id || `insp-${x.inspectionDate}`,
      date: x.inspectionDate,
      kind: 'inspection',
      kindLabel: 'Site Inspection',
      title: `${x.authorityName} — ${x.referenceMasked || 'n/a'}`,
      detail: `Milestone: ${x.status}${x.observedReading !== null && x.observedReading !== undefined ? ` · Observed: ${x.observedReading}` : ''}`,
      entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
    })),
  ].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  return {
    pivotDate,
    preAverageUnits,
    postAverageUnits,
    consumptionRatio,
    findings,
    chronology,
    noticeCount: sortedNotices.length,
    testRequestCount: sortedTests.length,
  };
}

/**
 * Calculates guided citizen journey progress across required vs. optional checklist evidence
 * and logged workspace records.
 */
export function calculateDisputeReadinessProgress({
  checkedEvidenceIds = [],
  notices = [],
  readings = [],
  testRequests = [],
  checklist = REPLACEMENT_EVIDENCE_CHECKLIST,
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedEvidenceIds) ? checkedEvidenceIds : []);
  const requiredItems = checklist.filter((item) => item.required);
  const optionalItems = checklist.filter((item) => !item.required);

  const requiredDone = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => checkedSet.has(item.id)).length;

  const percent =
    requiredItems.length > 0
      ? Math.round((requiredDone / requiredItems.length) * 100)
      : 0;

  const steps = REPLACEMENT_JOURNEY_STEPS.map((step) => {
    const stepRequired = requiredItems.filter((i) => i.stepId === step.id);
    const stepChecked = stepRequired.filter((i) => checkedSet.has(i.id)).length;
    const hasActivity =
      (step.id === 'notice_review' && notices.length > 0) ||
      (step.id === 'reading_handoff' && notices.some((n) => n.oldFinalReading !== null || n.newOpeningReading !== null)) ||
      (step.id === 'test_request' && testRequests.length > 0) ||
      (step.id === 'billing_dispute' && readings.length > 0) ||
      (step.id === 'escalation_packet' && requiredDone === requiredItems.length && requiredItems.length > 0);
    return {
      ...step,
      requiredTotal: stepRequired.length,
      requiredDone: stepChecked,
      complete: stepRequired.length > 0 ? stepChecked === stepRequired.length : hasActivity,
      hasActivity,
    };
  });

  return {
    percent,
    requiredDone,
    requiredTotal: requiredItems.length,
    optionalDone,
    optionalTotal: optionalItems.length,
    steps,
  };
}

/**
 * Generates a redacted, printable Markdown/plain-text summary separating user-entered
 * records from officially published source references.
 */
export function buildReplacementDisputePrintSummary({
  intake = {},
  notices = [],
  testRequests = [],
  analysis = null,
  checkedEvidenceIds = [],
  sources = [],
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedEvidenceIds) ? checkedEvidenceIds : []);
  const lines = [
    'ELECTRICITY METER REPLACEMENT NOTICE & CONSUMPTION DISPUTE SUMMARY',
    '='.repeat(66),
    `Prepared on: ${asOfDate}`,
    `Schema: ${REPLACEMENT_SCHEMA_VERSION}`,
    `Jurisdiction: ${intake.jurisdiction || 'Not specified'}`,
    `Masked Consumer Reference: ${redactSensitiveUtilityText(intake.maskedConsumerRef || 'Not provided')}`,
    '',
    `IMPORTANT DISCLAIMER: ${REPLACEMENT_DISCLAIMER}`,
    '',
    '1. USER-ENTERED METER REPLACEMENT NOTICES (NOT OFFICIAL LIVE STATUS)',
    '--------------------------------------------------------------------',
  ];

  if (notices.length === 0) {
    lines.push('None recorded yet.');
  } else {
    for (const n of notices) {
      const originLabel = ENTRY_ORIGIN_LABELS[n.entryOrigin]?.plainLabel || 'Added by you';
      lines.push(
        `- [${originLabel}] ${n.noticeDate} | ${n.issuingAuthority} | Ref: ${redactSensitiveUtilityText(n.noticeRefMasked)} | Reason: ${n.noticeType}`
      );
      lines.push(
        `  Old meter: ${redactSensitiveUtilityText(n.oldMeterSerialMasked || 'n/a')} (Final: ${n.oldFinalReading ?? 'n/a'}) -> New meter: ${redactSensitiveUtilityText(n.newMeterSerialMasked || 'n/a')} (Opening: ${n.newOpeningReading ?? 'n/a'}) | MF: ${n.multiplyingFactor || 1} | Sealing memo: ${n.sealingMemoReceived ? `Yes (${redactSensitiveUtilityText(n.sealingMemoRefMasked || 'ref noted')})` : 'No'}`
      );
      if (n.notes) {
        lines.push(`  Note: ${redactSensitiveUtilityText(n.notes)}`);
      }
    }
  }

  lines.push(
    '',
    '2. USER-ENTERED METER TEST REQUESTS (NOT OFFICIAL LIVE STATUS)',
    '--------------------------------------------------------------'
  );
  if (testRequests.length === 0) {
    lines.push('None recorded yet.');
  } else {
    for (const t of testRequests) {
      const originLabel = ENTRY_ORIGIN_LABELS[t.entryOrigin]?.plainLabel || 'Added by you';
      lines.push(
        `- [${originLabel}] ${t.requestDate} | ${t.authorityOrLabName} | ${t.testType} | Status: ${t.status} | Ref: ${redactSensitiveUtilityText(t.receiptRefMasked)} | Witnessed: ${t.witnessedRequested ? 'Yes' : 'No'}`
      );
      if (t.notes) {
        lines.push(`  Note: ${redactSensitiveUtilityText(t.notes)}`);
      }
    }
  }

  lines.push(
    '',
    '3. CONSUMPTION & CONTINUITY CHECKS (ADVISORY ARITHMETIC ONLY)',
    '-------------------------------------------------------------'
  );
  if (analysis) {
    lines.push(
      `Pivot replacement date: ${analysis.pivotDate || 'Not set'}`,
      `Pre-replacement average billed units: ${analysis.preAverageUnits ?? 'Insufficient data'}`,
      `Post-replacement average billed units: ${analysis.postAverageUnits ?? 'Insufficient data'}`,
      `Post/Pre ratio: ${analysis.consumptionRatio ?? 'n/a'}`
    );
    if (analysis.findings.length === 0) {
      lines.push('No automated caution flags detected from entered data.');
    } else {
      for (const f of analysis.findings) {
        lines.push(`- [${f.severity.toUpperCase()}] ${redactSensitiveUtilityText(f.message)}`);
      }
    }
  } else {
    lines.push('No continuity analysis generated.');
  }

  lines.push(
    '',
    '4. EVIDENCE CHECKLIST (REQUIRED VS. OPTIONAL)',
    '---------------------------------------------'
  );
  for (const item of REPLACEMENT_EVIDENCE_CHECKLIST) {
    const tag = item.required ? 'REQUIRED' : 'OPTIONAL';
    lines.push(`${checkedSet.has(item.id) ? '[x]' : '[ ]'} [${tag}] ${item.plainLabel}`);
  }

  lines.push(
    '',
    '5. PUBLISHED AUTHORITY SOURCES & FRESHNESS',
    '------------------------------------------'
  );
  for (const s of sources) {
    const meta = s.statusMeta || evaluateReplacementSourceStatus(s, asOfDate);
    lines.push(
      `- [${s.authorityLevel.toUpperCase()} | ${s.jurisdiction} | ${meta.effectiveStatus}] ${s.sourceName} — ${s.issuingAuthority} (${s.url}) | Published: ${s.publicationDate || 'n/a'} | Effective: ${s.effectiveDate || 'n/a'} | Last verified: ${s.lastVerifiedAt || 'unavailable'}`
    );
  }

  return redactSensitiveUtilityText(lines.join('\n'));
}
