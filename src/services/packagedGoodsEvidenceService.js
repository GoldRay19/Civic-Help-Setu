/**
 * @file packagedGoodsEvidenceService.js
 * @description Domain service for the Legal Metrology Packaged Goods Overcharge and Short-Weight
 * Evidence Guide (#6123).
 *
 * Extends `issue3323PackagedCommodityMrpLabelGuideService.js` directly (zero duplication of Legal
 * Metrology rules, MRP/USP calculators, Rule 26 exemptions, State Controller directory, or photo
 * checklist) with:
 * - Schema-validated 5-tier jurisdiction source provenance records (national, state, district,
 *   municipal, agency-specific)
 * - Amendment & version history tracking and superseded/conflicting/incomplete/unavailable/stale flags
 * - Duplicate detection across source records and evidence chronology entries
 * - Strict separation between user-entered chronology entries and officially recorded items
 * - Privacy minimization including password/OTP/credential/PII detection & redaction
 * - Permission-gated reviewer queue, reviewer notes, and append-only auditable change history
 * - Printable/plain-text/JSON privacy-safe summary export
 */

import {
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  GUIDED_JOURNEY_STEPS,
  INITIAL_SOURCE_RECORDS,
  JURISDICTION_LEVELS,
  PLATFORM_NON_AUTHORITY_NOTICE,
  REVIEW_DECISIONS,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  VERIFICATION_STATUSES,
} from '../data/packagedGoodsEvidenceData.js';
import {
  COMMODITY_SALE_CHANNELS,
  MANDATORY_DECLARATIONS,
  OFFICIAL_COMPLAINT_CHANNELS,
  PRIVACY_AND_EVIDENCE_NOTICE,
  RULE_EXEMPTIONS_AND_SPECIAL_CASES,
  SOURCE_VERSION_INFO,
  STATE_LEGAL_METROLOGY_DIRECTORY,
  SUSPECTED_VS_VERIFIED_COMPARISON,
  SUSPECTED_VS_VERIFIED_NOTICE,
  buildComplaintEscalationRoutes,
  buildPhotoReceiptChecklist,
  calculateExpectedUnitSalePrice,
  classifyPackagedCommodityObservation,
  compareChargedPriceVsMrp,
  detectSensitivePII,
  evaluateOfficialInspectionOutcome,
  evaluateSourceFreshness,
  explainMandatoryDeclarations,
  exportPackagedCommodityReportText,
  filterStateMetrologyDirectory,
  generatePackagedCommodityReport,
  getSourceVersionDisplay,
  isOfficialGovUrl,
  isValidIsoDate,
  lookupStateMetrologyController,
  neutralizeAccusatoryLanguage,
  sanitizeReportText,
} from './issue3323PackagedCommodityMrpLabelGuideService.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal, stripUrlForSharing } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  BINDING_NATURE,
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  GUIDED_JOURNEY_STEPS,
  INITIAL_SOURCE_RECORDS,
  JURISDICTION_LEVELS,
  PLAIN_LANGUAGE_GLOSSARY,
  PLATFORM_NON_AUTHORITY_NOTICE,
  REVIEW_DECISIONS,
  SALE_CHANNEL_OPTIONS,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  STATE_OPTIONS,
  VERIFICATION_STATUSES,
} from '../data/packagedGoodsEvidenceData.js';

export {
  COMMODITY_SALE_CHANNELS,
  MANDATORY_DECLARATIONS,
  OFFICIAL_COMPLAINT_CHANNELS,
  PRIVACY_AND_EVIDENCE_NOTICE,
  RULE_EXEMPTIONS_AND_SPECIAL_CASES,
  SOURCE_VERSION_INFO,
  STATE_LEGAL_METROLOGY_DIRECTORY,
  SUSPECTED_VS_VERIFIED_COMPARISON,
  SUSPECTED_VS_VERIFIED_NOTICE,
  buildComplaintEscalationRoutes,
  buildPhotoReceiptChecklist,
  calculateExpectedUnitSalePrice,
  classifyPackagedCommodityObservation,
  compareChargedPriceVsMrp,
  evaluateOfficialInspectionOutcome,
  evaluateSourceFreshness,
  explainMandatoryDeclarations,
  filterStateMetrologyDirectory,
  getSourceVersionDisplay,
  isOfficialGovUrl,
  isValidIsoDate,
  lookupStateMetrologyController,
};

const VALID_JURISDICTION_IDS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const VALID_VERIFICATION_STATUSES = new Set(Object.values(VERIFICATION_STATUSES));
const VALID_REVIEW_DECISIONS = new Set(Object.values(REVIEW_DECISIONS));

const EXTRA_CREDENTIAL_PATTERNS = Object.freeze([
  { id: 'otp', label: 'OTP / one-time passcode', regex: /\b(?:otp|one[\s-]?time[\s-]?pass(?:word|code)?)\s*[:=#-]?\s*\d{4,8}\b/i },
  { id: 'password', label: 'password / PIN', regex: /\b(?:password|passwd|pwd|mpin|pin)\s*[:=#-]\s*\S+/i },
  { id: 'bank_ifsc', label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  { id: 'cvv', label: 'card CVV/CVC', regex: /\b(?:cvv|cvc)\s*[:=#-]?\s*\d{3,4}\b/i },
]);

/**
 * Detects PII plus passwords, OTPs, IFSC codes, and card CVV values.
 */
export function detectRestrictedInput(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = new Set(detectSensitivePII(text));
  for (const pattern of EXTRA_CREDENTIAL_PATTERNS) {
    if (pattern.regex.test(text)) findings.add(pattern.label);
  }
  return [...findings];
}

/**
 * Strips HTML/control chars, redacts credentials/OTPs/PII, and bounds length.
 */
export function redactSensitiveInput(text, maxLength = 500) {
  if (typeof text !== 'string') return '';
  let out = sanitizePlainText(text, { max: 2000, multiline: true });
  out = minimizeForExternal(out);
  out = sanitizeReportText(out, 2000);
  out = out
    .replace(/\b(?:otp|one[\s-]?time[\s-]?pass(?:word|code)?)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]')
    .replace(/\b(?:password|passwd|pwd|mpin|pin)\s*[:=#-]\s*\S+/gi, '[REDACTED_CREDENTIAL]')
    .replace(/\b(?:cvv|cvc)\s*[:=#-]?\s*\d{3,4}\b/gi, '[REDACTED_CVV]')
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]')
    .trim();
  if (maxLength > 0 && out.length > maxLength) {
    return `${out.slice(0, maxLength - 3)}...`;
  }
  return out;
}

/**
 * Builds a normalized duplicate fingerprint for a public source record.
 */
export function computeSourceFingerprint(record = {}) {
  const cleanUrl = stripUrlForSharing(safeHttpUrl(record.sourceUrl || '')).toLowerCase().replace(/\/+$/, '');
  const title = sanitizePlainText(record.title || '', { max: 240, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const jurisdictionLevel = String(record.jurisdictionLevel || '').trim().toLowerCase();
  return `${jurisdictionLevel}|${cleanUrl}|${title}`;
}

/**
 * Validates a public source record against provenance and jurisdiction rules.
 */
export function validateSourceRecord(record = {}) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: [{ field: 'record', message: 'Source record must be an object.' }], warnings };
  }

  const title = typeof record.title === 'string' ? record.title.trim() : '';
  const authority = typeof record.issuingAuthority === 'string' ? record.issuingAuthority.trim() : '';
  const jurisdictionLevel = typeof record.jurisdictionLevel === 'string' ? record.jurisdictionLevel.trim() : '';
  const jurisdiction = typeof record.jurisdiction === 'string' ? record.jurisdiction.trim() : '';
  const sourceUrl = typeof record.sourceUrl === 'string' ? record.sourceUrl.trim() : '';
  const status = typeof record.verificationStatus === 'string' ? record.verificationStatus.trim() : '';

  if (title.length < 5) {
    errors.push({ field: 'title', message: 'Provide a descriptive source title (at least 5 characters).' });
  }
  if (authority.length < 4) {
    errors.push({ field: 'issuingAuthority', message: 'Provide the issuing government authority name.' });
  }
  if (!VALID_JURISDICTION_IDS.has(jurisdictionLevel)) {
    errors.push({
      field: 'jurisdictionLevel',
      message: `Jurisdiction level must be one of: ${[...VALID_JURISDICTION_IDS].join(', ')}.`,
    });
  }
  if (jurisdiction.length < 2) {
    errors.push({ field: 'jurisdiction', message: 'Specify the covered jurisdiction (e.g., All India, Maharashtra).' });
  }
  if (!sourceUrl || !safeHttpUrl(sourceUrl) || !isOfficialGovUrl(sourceUrl)) {
    errors.push({
      field: 'sourceUrl',
      message: 'Source URL must be an HTTPS official .gov.in or .nic.in address.',
    });
  }
  if (!VALID_VERIFICATION_STATUSES.has(status)) {
    errors.push({
      field: 'verificationStatus',
      message: `Verification status must be one of: ${[...VALID_VERIFICATION_STATUSES].join(', ')}.`,
    });
  }

  if (record.publicationDate !== null && record.publicationDate !== undefined && record.publicationDate !== '') {
    if (!isValidIsoDate(record.publicationDate)) {
      errors.push({ field: 'publicationDate', message: 'Publication date must be a valid YYYY-MM-DD date or null.' });
    }
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && record.effectiveDate !== '') {
    if (!isValidIsoDate(record.effectiveDate)) {
      errors.push({ field: 'effectiveDate', message: 'Effective date must be a valid YYYY-MM-DD date or null.' });
    }
  }
  if (record.lastVerified !== null && record.lastVerified !== undefined && record.lastVerified !== '') {
    if (!isValidIsoDate(record.lastVerified)) {
      errors.push({ field: 'lastVerified', message: 'Last verified timestamp must be a valid YYYY-MM-DD date or null.' });
    }
  } else if (status === VERIFICATION_STATUSES.VERIFIED) {
    errors.push({ field: 'lastVerified', message: 'Verified records must include a valid last-verified date.' });
  } else {
    warnings.push('Missing last-verified date; record will be flagged for review.');
  }

  const sensitiveFindings = [
    ...detectRestrictedInput(title),
    ...detectRestrictedInput(authority),
    ...detectRestrictedInput(record.reviewerNotes || ''),
    ...detectRestrictedInput(record.plainLanguageSummary || ''),
  ];
  if (sensitiveFindings.length > 0) {
    errors.push({
      field: 'privacy',
      message: `Remove personal data or credentials before saving (${[...new Set(sensitiveFindings)].join(', ')}).`,
    });
  }

  if (status === VERIFICATION_STATUSES.VERIFIED && (!record.publicationDate || !record.effectiveDate)) {
    warnings.push('Publication or effective date is not recorded; display as unspecified rather than inferring.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Evaluates all freshness, provenance, and review-needed flags on a source record.
 */
export function assessSourceRecordFlags(record = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const flags = [];
  const status = record.verificationStatus || VERIFICATION_STATUSES.INCOMPLETE;
  const freshness = record.lastVerified
    ? evaluateSourceFreshness(record.lastVerified, referenceDate)
    : { status: 'missing', ageDays: null, message: 'No last-verified date recorded.' };

  if (status === VERIFICATION_STATUSES.SUPERSEDED || record.supersededById) {
    flags.push({ code: 'superseded', label: 'Superseded', severity: 'high', message: 'Replaced by a newer amendment or record.' });
  }
  if (status === VERIFICATION_STATUSES.CONFLICTING) {
    flags.push({ code: 'conflicting', label: 'Conflicting', severity: 'high', message: 'Official sources disagree or show overlapping portals.' });
  }
  if (status === VERIFICATION_STATUSES.INCOMPLETE || !record.issuingAuthority || !record.sourceUrl || !record.lastVerified) {
    flags.push({ code: 'incomplete', label: 'Incomplete', severity: 'medium', message: 'Missing required provenance or local contact fields.' });
  }
  if (status === VERIFICATION_STATUSES.UNAVAILABLE) {
    flags.push({ code: 'unavailable', label: 'Unavailable', severity: 'medium', message: 'Authoritative feed or portal entry is currently unavailable.' });
  }
  if (status === VERIFICATION_STATUSES.STALE || freshness.status === 'stale') {
    flags.push({ code: 'stale', label: 'Stale', severity: 'high', message: freshness.message || 'Verification overdue (>180 days).' });
  } else if (freshness.status === 'aging') {
    flags.push({ code: 'aging', label: 'Re-check soon', severity: 'low', message: freshness.message });
  } else if (freshness.status === 'future_dated') {
    flags.push({ code: 'future_dated', label: 'Future-dated', severity: 'medium', message: freshness.message });
  }

  return {
    freshness,
    flags,
    needsReview: flags.some((f) => f.severity === 'high' || f.severity === 'medium'),
  };
}

/**
 * Finds duplicate source records by ID, exact normalized URL+title+level fingerprint,
 * or matching normalized URL within the same jurisdiction level.
 */
export function detectDuplicateSources(candidate = {}, existingRecords = []) {
  const candidateId = String(candidate.id || '').trim();
  const candidateFp = computeSourceFingerprint(candidate);
  const candidateUrl = stripUrlForSharing(safeHttpUrl(candidate.sourceUrl || '')).toLowerCase().replace(/\/+$/, '');
  const candidateTitle = sanitizePlainText(candidate.title || '', { max: 200, multiline: false }).toLowerCase();

  return existingRecords.filter((rec) => {
    if (candidateId && rec.id === candidateId) return true;
    const fp = computeSourceFingerprint(rec);
    if (candidateFp && fp === candidateFp) return true;
    const recUrl = stripUrlForSharing(safeHttpUrl(rec.sourceUrl || '')).toLowerCase().replace(/\/+$/, '');
    const recTitle = sanitizePlainText(rec.title || '', { max: 200, multiline: false }).toLowerCase();
    return Boolean(
      candidateUrl &&
        recUrl === candidateUrl &&
        rec.jurisdictionLevel === candidate.jurisdictionLevel &&
        candidateTitle &&
        recTitle === candidateTitle
    );
  });
}

/**
 * Filters and annotates source records across separated jurisdiction tiers and review flags.
 */
export function querySourceRecords(
  records = INITIAL_SOURCE_RECORDS,
  {
    query = '',
    jurisdictionLevel = 'all',
    statusFilter = 'all',
    flaggedOnly = false,
    includeSuperseded = true,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return records
    .map((record) => ({
      ...record,
      assessment: assessSourceRecordFlags(record, referenceDate),
    }))
    .filter((record) => {
      if (!includeSuperseded && record.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED) return false;
      if (jurisdictionLevel !== 'all' && record.jurisdictionLevel !== jurisdictionLevel) return false;
      if (statusFilter !== 'all' && record.verificationStatus !== statusFilter) return false;
      if (flaggedOnly && !record.assessment.needsReview) return false;
      if (!q) return true;
      const haystack = [
        record.title,
        record.issuingAuthority,
        record.jurisdiction,
        record.jurisdictionLevel,
        record.plainLanguageSummary,
        record.officialWordingNote,
        record.reviewerNotes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
}

/**
 * Creates a sanitized, duplicate-checked evidence chronology entry.
 * Always marks `entryOrigin` strictly so user notes never masquerade as official status.
 */
export function createChronologyEntry(input = {}, existingEntries = []) {
  const eventDate = typeof input.eventDate === 'string' ? input.eventDate.trim() : '';
  const eventType = typeof input.eventType === 'string' ? input.eventType.trim() : 'observation';
  const rawSummary = typeof input.summary === 'string' ? input.summary : '';
  const requestedOrigin =
    input.entryOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD
      ? ENTRY_ORIGINS.OFFICIAL_RECORD
      : ENTRY_ORIGINS.USER_ENTERED;

  const errors = [];
  if (!isValidIsoDate(eventDate)) {
    errors.push({ field: 'eventDate', message: 'Enter a valid event date (YYYY-MM-DD).' });
  }
  if (!rawSummary.trim() || rawSummary.trim().length < 5) {
    errors.push({ field: 'summary', message: 'Describe what happened in at least 5 characters.' });
  }

  // Official records require explicit officer/commission metadata to prevent mislabeling user notes.
  const hasOfficialRef =
    typeof input.officialReference === 'string' && input.officialReference.trim().length >= 4;
  if (requestedOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD && !hasOfficialRef) {
    errors.push({
      field: 'officialReference',
      message: 'Official records require a reference number (e.g., docket or inspection memo ID). Save as a user-entered note otherwise.',
    });
  }

  const piiFindings = detectRestrictedInput(rawSummary);
  const { text: neutralSummary, reframedTerms } = neutralizeAccusatoryLanguage(
    redactSensitiveInput(rawSummary, 400)
  );
  const normalizedEvidenceRef = redactSensitiveInput(input.evidenceRef || '', 120);

  const duplicate = existingEntries.find(
    (entry) =>
      entry.eventDate === eventDate &&
      entry.eventType === eventType &&
      entry.summary.toLowerCase() === neutralSummary.toLowerCase()
  );
  if (duplicate) {
    errors.push({
      field: 'duplicate',
      message: 'A matching chronology entry already exists for this date and description.',
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, piiDetected: piiFindings };
  }

  const entry = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    eventDate,
    eventType,
    summary: neutralSummary,
    evidenceRef: normalizedEvidenceRef || null,
    entryOrigin: requestedOrigin,
    statusLabel:
      requestedOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD
        ? 'Official record reference (verify on portal)'
        : 'User-entered note — not official case status',
    isOfficialCaseStatus: false,
    officialReference:
      requestedOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD
        ? redactSensitiveInput(input.officialReference, 80)
        : null,
    piiRedacted: piiFindings,
    reframedTerms,
    createdAt: new Date().toISOString(),
  };

  return { ok: true, entry, piiDetected: piiFindings };
}

/**
 * Sorts chronology entries in chronological order (oldest to newest).
 */
export function sortChronology(entries = []) {
  return [...entries].sort((a, b) => {
    const cmp = String(a.eventDate || '').localeCompare(String(b.eventDate || ''));
    if (cmp !== 0) return cmp;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
}

/**
 * Evaluates a guided citizen draft using the reused #3323 rule engine + #6123 checks.
 */
export function evaluatePackagedGoodsDraft(input = {}, { referenceDate = DEFAULT_REFERENCE_DATE } = {}) {
  const errors = [];
  if (input.printedMrp !== '' && input.printedMrp !== null && input.printedMrp !== undefined) {
    const mrp = Number(input.printedMrp);
    if (!Number.isFinite(mrp) || mrp <= 0) {
      errors.push({ field: 'printedMrp', message: 'Printed MRP must be a positive number.' });
    }
  }
  if (input.billedAmount !== '' && input.billedAmount !== null && input.billedAmount !== undefined) {
    const billed = Number(input.billedAmount);
    if (!Number.isFinite(billed) || billed < 0) {
      errors.push({ field: 'billedAmount', message: 'Billed amount must be zero or a positive number.' });
    }
  }
  if (input.netQuantityValue !== '' && input.netQuantityValue !== null && input.netQuantityValue !== undefined) {
    const qty = Number(input.netQuantityValue);
    if (!Number.isFinite(qty) || qty <= 0) {
      errors.push({ field: 'netQuantityValue', message: 'Declared net quantity must be greater than zero.' });
    }
  }
  if (input.purchaseDate && !isValidIsoDate(input.purchaseDate)) {
    errors.push({ field: 'purchaseDate', message: 'Purchase date must be a valid YYYY-MM-DD date.' });
  }

  const sanitizedNotes = redactSensitiveInput(input.notes || '', 500);
  const piiDetected = [
    ...detectRestrictedInput(input.productName || ''),
    ...detectRestrictedInput(input.sellerName || ''),
    ...detectRestrictedInput(input.notes || ''),
  ];

  if (errors.length > 0) {
    return { ok: false, errors, piiDetected: [...new Set(piiDetected)] };
  }

  const normalizedInput = {
    ...input,
    productName: redactSensitiveInput(input.productName || '', 120),
    sellerName: redactSensitiveInput(input.sellerName || '', 120),
    notes: sanitizedNotes,
    printedMrp: input.printedMrp === '' ? null : input.printedMrp,
    billedAmount: input.billedAmount === '' ? null : input.billedAmount,
    netQuantityValue: input.netQuantityValue === '' ? null : input.netQuantityValue,
    observedNetQuantity: input.observedNetQuantity === '' ? null : input.observedNetQuantity,
    printedUnitSalePrice: input.printedUnitSalePrice === '' ? null : input.printedUnitSalePrice,
    referenceDate,
  };

  const generated = generatePackagedCommodityReport(normalizedInput);
  const priceCheck =
    normalizedInput.printedMrp !== null && normalizedInput.billedAmount !== null
      ? compareChargedPriceVsMrp({
          printedMrp: normalizedInput.printedMrp,
          quantityPurchased: normalizedInput.quantityPurchased || 1,
          billedAmount: normalizedInput.billedAmount,
          extraTaxOrFeeAdded: normalizedInput.extraTaxOrFeeAdded || 0,
        })
      : null;

  return {
    ok: true,
    report: generated.report,
    priceCheck,
    piiDetected: [...new Set(piiDetected)],
    plainTextSummary: buildPrintableSummaryText({
      report: generated.report,
      chronology: input.chronology || [],
      referenceDate,
    }),
  };
}

/**
 * Computes completion percentage and step readiness for the 5-step guided journey.
 */
export function computeJourneyProgress({
  hasPackageDetails = false,
  checklist = null,
  chronologyCount = 0,
  selectedStateCode = '',
  hasSummary = false,
} = {}) {
  const stepDone = {
    check: Boolean(hasPackageDetails),
    checklist: Boolean(checklist && checklist.readyForSubmission),
    chronology: chronologyCount > 0,
    channels: Boolean(selectedStateCode),
    summary: Boolean(hasSummary),
  };
  const completedCount = Object.values(stepDone).filter(Boolean).length;
  const totalSteps = GUIDED_JOURNEY_STEPS.length;
  return {
    stepDone,
    completedCount,
    totalSteps,
    percent: Math.round((completedCount / totalSteps) * 100),
  };
}

/**
 * Produces a plain-text, privacy-minimized printable summary that keeps
 * user-entered chronology items explicitly distinct from official records.
 */
export function buildPrintableSummaryText({
  report,
  chronology = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const baseText = exportPackagedCommodityReportText({ report });
  const sorted = sortChronology(chronology);
  const lines = [
    PLATFORM_NON_AUTHORITY_NOTICE,
    `Generated Reference Date: ${referenceDate} | Schema: ${SCHEMA_VERSION}`,
    '',
    baseText,
    '',
    '5. EVIDENCE CHRONOLOGY (USER NOTES SEPARATED FROM OFFICIAL RECORDS)',
  ];

  if (sorted.length === 0) {
    lines.push('- No chronology entries recorded.');
  } else {
    for (const entry of sorted) {
      const originTag =
        entry.entryOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD
          ? `[OFFICIAL RECORD REF: ${entry.officialReference || 'UNSPECIFIED'} — VERIFY ON PORTAL]`
          : '[USER-ENTERED NOTE — NOT OFFICIAL CASE STATUS]';
      lines.push(`- ${entry.eventDate} | ${entry.eventType} | ${originTag}: ${entry.summary}`);
      if (entry.evidenceRef) {
        lines.push(`  Evidence label: ${entry.evidenceRef}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * In-memory governance engine for public source records, citizen correction flags,
 * duplicate protection, amendment history, RBAC-enforced review, and append-only audit logs.
 */
export function createPackagedGoodsGovernanceEngine({
  initialSources = INITIAL_SOURCE_RECORDS,
  initialQueue = [],
  initialAuditLog = [],
  enforceClientPermission = true,
} = {}) {
  let sources = initialSources.map((s) => ({
    ...s,
    versionHistory: Array.isArray(s.versionHistory) ? s.versionHistory.map((v) => ({ ...v })) : [],
  }));
  let submissions = initialQueue.map((q) => ({ ...q }));
  let auditLog = initialAuditLog.map((a) => ({ ...a }));

  const appendAudit = ({ action, targetKind, targetId, actorLabel, summary, previousStatus, nextStatus }) => {
    const entry = {
      id: `aud-${Date.now()}-${auditLog.length + 1}`,
      timestamp: new Date().toISOString(),
      action,
      targetKind,
      targetId,
      actor: redactSensitiveInput(actorLabel || 'anonymous', 80),
      summary: redactSensitiveInput(summary || '', 300),
      previousStatus: previousStatus || null,
      nextStatus: nextStatus || null,
    };
    auditLog = [...auditLog, entry];
    return entry;
  };

  return {
    getSources(filters = {}) {
      return querySourceRecords(sources, filters);
    },

    getSubmissionFlags() {
      return submissions.map((item) => ({ ...item }));
    },

    /**
     * Anyone may flag a source as stale, conflicting, incomplete, unavailable, or superseded.
     * Submissions are strictly stored as unverified notes pending reviewer verification.
     */
    submitSourceFlag({ sourceId, flagType, note, proposedUrl = '', submittedBy = 'resident' } = {}) {
      const target = sources.find((s) => s.id === sourceId);
      if (!target) {
        return { ok: false, error: 'Source record not found.' };
      }
      const allowedFlags = new Set(Object.values(VERIFICATION_STATUSES));
      if (!allowedFlags.has(flagType)) {
        return { ok: false, error: `Flag type must be one of: ${[...allowedFlags].join(', ')}.` };
      }
      const cleanNote = redactSensitiveInput(note || '', 300);
      if (cleanNote.length < 10) {
        return { ok: false, error: 'Provide at least 10 characters explaining what looks outdated or conflicting.' };
      }
      if (proposedUrl && !isOfficialGovUrl(proposedUrl)) {
        return { ok: false, error: 'Proposed replacement URL must be an HTTPS .gov.in or .nic.in address.' };
      }

      const duplicate = submissions.find(
        (item) =>
          item.sourceId === sourceId &&
          item.flagType === flagType &&
          item.reviewState === REVIEW_DECISIONS.AWAITING_REVIEW &&
          item.note.toLowerCase() === cleanNote.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: 'A matching review flag is already awaiting moderation.' };
      }

      const submission = {
        id: `sub-${Date.now()}-${submissions.length + 1}`,
        sourceId,
        flagType,
        note: cleanNote,
        proposedUrl: proposedUrl ? stripUrlForSharing(safeHttpUrl(proposedUrl)) : null,
        submittedBy: redactSensitiveInput(submittedBy, 60),
        entryOrigin: ENTRY_ORIGINS.USER_ENTERED,
        isOfficialStatus: false,
        reviewState: REVIEW_DECISIONS.AWAITING_REVIEW,
        reviewerNotes: null,
        createdAt: new Date().toISOString(),
      };
      submissions = [...submissions, submission];
      appendAudit({
        action: 'source_flag_submitted',
        targetKind: 'submission',
        targetId: submission.id,
        actorLabel: submission.submittedBy,
        summary: `Flagged ${sourceId} as ${flagType} (unverified submission)`,
        previousStatus: target.verificationStatus,
        nextStatus: REVIEW_DECISIONS.AWAITING_REVIEW,
      });

      return { ok: true, submission };
    },

    /**
     * Admin-only: ingest a validated public source record with duplicate protection.
     */
    ingestSource(actor, record) {
      if (enforceClientPermission) {
        requirePermission('packagedGoodsGuide.review', actor);
      }
      const validation = validateSourceRecord(record);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }
      const duplicates = detectDuplicateSources(record, sources);
      if (duplicates.length > 0) {
        return {
          ok: false,
          errors: [
            {
              field: 'duplicate',
              message: `Duplicate source detected (matches ${duplicates[0].id}). Update or supersede the existing record instead.`,
            },
          ],
          duplicates: duplicates.map((d) => d.id),
        };
      }

      const newRecord = {
        ...record,
        sourceUrl: stripUrlForSharing(safeHttpUrl(record.sourceUrl)),
        title: redactSensitiveInput(record.title, 200),
        issuingAuthority: redactSensitiveInput(record.issuingAuthority, 200),
        plainLanguageSummary: redactSensitiveInput(record.plainLanguageSummary || '', 400),
        officialWordingNote: redactSensitiveInput(record.officialWordingNote || '', 500),
        reviewerNotes: redactSensitiveInput(record.reviewerNotes || 'Approved during source ingestion.', 300),
        reviewState: record.reviewState || REVIEW_DECISIONS.APPROVED,
        supersedesId: record.supersedesId || null,
        supersededById: null,
        versionHistory: [
          {
            versionId: record.sourceVersion || `${record.lastVerified || DEFAULT_REFERENCE_DATE}-ingested`,
            date: record.lastVerified || DEFAULT_REFERENCE_DATE,
            summary: `Ingested into ${SOURCE_SCHEMA_VERSION}.`,
            changeType: 'initial',
          },
        ],
      };

      if (newRecord.supersedesId) {
        sources = sources.map((s) =>
          s.id === newRecord.supersedesId
            ? {
                ...s,
                verificationStatus: VERIFICATION_STATUSES.SUPERSEDED,
                reviewState: REVIEW_DECISIONS.SUPERSEDED,
                supersededById: newRecord.id,
                versionHistory: [
                  ...s.versionHistory,
                  {
                    versionId: `${newRecord.lastVerified || DEFAULT_REFERENCE_DATE}-superseded`,
                    date: newRecord.lastVerified || DEFAULT_REFERENCE_DATE,
                    summary: `Superseded by ${newRecord.id}.`,
                    changeType: 'superseded',
                  },
                ],
              }
            : s
        );
      }

      sources = [...sources, newRecord];
      appendAudit({
        action: 'source_ingested',
        targetKind: 'source',
        targetId: newRecord.id,
        actorLabel: actor?.username || actor?.id || 'admin',
        summary: `Ingested ${newRecord.jurisdictionLevel} source: ${newRecord.title}`,
        previousStatus: null,
        nextStatus: newRecord.verificationStatus,
      });

      return { ok: true, record: newRecord, warnings: validation.warnings };
    },

    /**
     * Admin-only: review queue inspection.
     */
    getReviewQueue(actor) {
      if (enforceClientPermission) {
        requirePermission('packagedGoodsGuide.review', actor);
      }
      const flaggedSources = querySourceRecords(sources, { flaggedOnly: true });
      const pendingSubmissions = submissions.filter((s) => s.reviewState === REVIEW_DECISIONS.AWAITING_REVIEW);
      return {
        flaggedSources,
        pendingSubmissions,
        totalPending: flaggedSources.length + pendingSubmissions.length,
      };
    },

    /**
     * Admin-only: decide on a source record or resident flag with mandatory reviewer note.
     */
    moderateItem(actor, { targetKind, targetId, decision, reason, nextVerificationStatus } = {}) {
      if (enforceClientPermission) {
        requirePermission('packagedGoodsGuide.review', actor);
      }
      if (!VALID_REVIEW_DECISIONS.has(decision)) {
        return { ok: false, error: `Invalid review decision: ${decision}` };
      }
      const cleanReason = redactSensitiveInput(reason || '', 300);
      if (cleanReason.length < 5) {
        return { ok: false, error: 'Reviewer note (at least 5 characters) is required for auditability.' };
      }

      const actorName = actor?.username || actor?.id || 'admin';
      const today = new Date().toISOString().slice(0, 10);

      if (targetKind === 'source') {
        const idx = sources.findIndex((s) => s.id === targetId);
        if (idx === -1) return { ok: false, error: 'Source record not found.' };
        const prev = sources[idx];
        const statusUpdate =
          nextVerificationStatus && VALID_VERIFICATION_STATUSES.has(nextVerificationStatus)
            ? nextVerificationStatus
            : decision === REVIEW_DECISIONS.APPROVED
              ? VERIFICATION_STATUSES.VERIFIED
              : decision === REVIEW_DECISIONS.SUPERSEDED
                ? VERIFICATION_STATUSES.SUPERSEDED
                : prev.verificationStatus;

        const updated = {
          ...prev,
          reviewState: decision,
          verificationStatus: statusUpdate,
          reviewerNotes: cleanReason,
          lastVerified: decision === REVIEW_DECISIONS.APPROVED ? today : prev.lastVerified,
          versionHistory: [
            ...prev.versionHistory,
            {
              versionId: `${today}-${decision}`,
              date: today,
              summary: cleanReason,
              changeType: 'review_decision',
            },
          ],
        };
        sources = [...sources.slice(0, idx), updated, ...sources.slice(idx + 1)];
        appendAudit({
          action: 'source_moderated',
          targetKind: 'source',
          targetId,
          actorLabel: actorName,
          summary: cleanReason,
          previousStatus: prev.reviewState,
          nextStatus: decision,
        });
        return { ok: true, item: updated };
      }

      if (targetKind === 'submission') {
        const idx = submissions.findIndex((s) => s.id === targetId);
        if (idx === -1) return { ok: false, error: 'Submission not found.' };
        const prev = submissions[idx];
        const updated = {
          ...prev,
          reviewState: decision,
          reviewerNotes: cleanReason,
          decidedAt: new Date().toISOString(),
          decidedBy: redactSensitiveInput(actorName, 60),
        };
        submissions = [...submissions.slice(0, idx), updated, ...submissions.slice(idx + 1)];
        appendAudit({
          action: 'submission_moderated',
          targetKind: 'submission',
          targetId,
          actorLabel: actorName,
          summary: cleanReason,
          previousStatus: prev.reviewState,
          nextStatus: decision,
        });
        return { ok: true, item: updated };
      }

      return { ok: false, error: 'targetKind must be "source" or "submission".' };
    },

    /**
     * Admin-only: read append-only change history.
     */
    getAuditLog(actor) {
      if (enforceClientPermission) {
        requirePermission('packagedGoodsGuide.audit', actor);
      }
      return auditLog.map((entry) => ({ ...entry }));
    },
  };
}
