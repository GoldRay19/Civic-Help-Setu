/**
 * Domain schemas, validators, and boundary helpers for the
 * Religious Endowment Asset Lease Notice & Beneficiary Service Information Explorer.
 *
 * Issue: #6221
 * Design rule: Asset management records and beneficiary-facing service records are
 * strictly separated by structure and validation. Every substantive rule must link
 * to a verified HTTPS official source URL. No undocumented rules, statuses, or
 * availability are ever inferred.
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-26';

export const STALE_WARNING_DAYS = 90;
export const STALE_CRITICAL_DAYS = 180;

export const NOTICE_STATUSES = Object.freeze([
  'open',
  'amended',
  'closing_soon',
  'closed',
  'withdrawn',
  'unavailable_source',
]);

export const NOTICE_STATUS_LABELS = Object.freeze({
  open: 'Open Notice',
  amended: 'Amended / Corrigendum Issued',
  closing_soon: 'Closing Soon',
  closed: 'Closed / Past Deadline',
  withdrawn: 'Withdrawn Tender',
  unavailable_source: 'Source Unavailable',
});

export const FRESHNESS_LEVELS = Object.freeze({
  CURRENT: 'current',
  AGING: 'aging',
  STALE: 'stale',
  UNKNOWN: 'unknown',
});

export const ATTACHMENT_STATUSES = Object.freeze({
  AVAILABLE: 'available',
  MISSING: 'missing',
  BROKEN: 'broken',
  PENDING_UPLOAD: 'pending_upload',
});

export const DOCUMENTATION_STATUSES = Object.freeze({
  DOCUMENTED: 'documented',
  NOT_DOCUMENTED: 'not_documented',
});

export const HUMAN_REVIEW_STATUSES = Object.freeze({
  HUMAN_REVIEWED: 'human_reviewed',
  MACHINE_DRAFT: 'machine_draft_pending_review',
  NEEDS_RECHECK: 'needs_recheck',
});

export const HUMAN_REVIEW_LABELS = Object.freeze({
  human_reviewed: 'Human Reviewed',
  machine_draft_pending_review: 'Machine Draft — Pending Human Review',
  needs_recheck: 'Needs Recheck After Source Update',
});

export const EXTRACTION_METHODS = Object.freeze({
  MANUAL_TRANSCRIPTION: 'manual_transcription',
  STRUCTURED_PORTAL_PARSE: 'structured_portal_parse',
  PDF_OCR_VERIFIED: 'pdf_ocr_verified',
  EDITORIAL_SUMMARY: 'editorial_summary',
});

export const RECORD_DOMAINS = Object.freeze({
  ASSET_MANAGEMENT: 'asset_management',
  BENEFICIARY_SERVICE: 'beneficiary_service',
});

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse an ISO calendar date (YYYY-MM-DD) as UTC midnight timestamp.
 * Returns null for invalid or non-calendar dates (e.g. 2026-02-30).
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [year, month, day] = trimmed.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

/**
 * Whole calendar day difference: (laterDate - earlierDate) in days.
 * Returns null if either date is invalid.
 */
export function diffDaysUtc(earlierDate, laterDate) {
  const startMs = parseIsoDateUtc(earlierDate);
  const endMs = parseIsoDateUtc(laterDate);
  if (startMs === null || endMs === null) return null;
  return Math.round((endMs - startMs) / 86_400_000);
}

/**
 * Validate that a URL uses HTTPS and belongs to an official Indian government
 * or statutory domain (.gov.in / .nic.in). Rejects HTTP, javascript:, data:, etc.
 */
export function isOfficialSourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const hostname = parsed.hostname.toLowerCase();
  if (hostname.includes('..') || parsed.username || parsed.password) return false;
  return ALLOWED_OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length
  );
}

/**
 * Safe link sanitizer returning null if URL fails official HTTPS verification.
 */
export function safeOfficialUrl(rawUrl) {
  return isOfficialSourceUrl(rawUrl) ? rawUrl.trim() : null;
}

/**
 * Evaluate freshness of a record against referenceDate based on lastVerifiedDate.
 * Boundary rules:
 *   age < 0          => unknown (future-dated verification clock skew)
 *   0 <= age <= 90   => current
 *   91 <= age <= 180 => aging
 *   age > 180        => stale
 */
export function evaluateFreshness(lastVerifiedDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  const ageDays = diffDaysUtc(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      level: FRESHNESS_LEVELS.UNKNOWN,
      ageDays: null,
      isStale: true,
      label: 'Verification Date Missing or Invalid',
    };
  }
  if (ageDays < 0) {
    return {
      level: FRESHNESS_LEVELS.UNKNOWN,
      ageDays,
      isStale: true,
      label: 'Future-Dated Verification — Recheck Required',
    };
  }
  if (ageDays <= STALE_WARNING_DAYS) {
    return {
      level: FRESHNESS_LEVELS.CURRENT,
      ageDays,
      isStale: false,
      label: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago`,
    };
  }
  if (ageDays <= STALE_CRITICAL_DAYS) {
    return {
      level: FRESHNESS_LEVELS.AGING,
      ageDays,
      isStale: true,
      label: `Aging (${ageDays} days since verification)`,
    };
  }
  return {
    level: FRESHNESS_LEVELS.STALE,
    ageDays,
    isStale: true,
    label: `Stale (${ageDays} days since verification)`,
  };
}

/**
 * Evaluate tender timeline deadline relative to referenceDate.
 * Handles boundary days explicitly:
 *   - deadline < ref       => closed
 *   - 0 <= remaining <= 7  => closing_soon
 *   - remaining > 7        => open
 *   - withdrawn            => withdrawn
 */
export function evaluateTimelineStatus({
  tenderStatus,
  bidDeadlineDate,
  sourceAvailability = 'available',
  hasAmendments = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  if (sourceAvailability === 'unavailable') {
    return {
      effectiveStatus: 'unavailable_source',
      daysRemaining: null,
      label: 'Official source temporarily unavailable',
    };
  }
  if (tenderStatus === 'withdrawn') {
    return {
      effectiveStatus: 'withdrawn',
      daysRemaining: null,
      label: 'Tender withdrawn by administering authority',
    };
  }
  const daysRemaining = diffDaysUtc(referenceDate, bidDeadlineDate);
  if (daysRemaining === null) {
    return {
      effectiveStatus: hasAmendments ? 'amended' : 'open',
      daysRemaining: null,
      label: 'Bid deadline not disclosed in source',
    };
  }
  if (daysRemaining < 0) {
    return {
      effectiveStatus: 'closed',
      daysRemaining,
      label: `Closed ${Math.abs(daysRemaining)} day${Math.abs(daysRemaining) === 1 ? '' : 's'} ago`,
    };
  }
  if (daysRemaining === 0) {
    return {
      effectiveStatus: 'closing_soon',
      daysRemaining: 0,
      label: 'Closes today (verify official cutoff time)',
    };
  }
  if (daysRemaining <= 7) {
    return {
      effectiveStatus: 'closing_soon',
      daysRemaining,
      label: `Closing in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`,
    };
  }
  return {
    effectiveStatus: hasAmendments ? 'amended' : 'open',
    daysRemaining,
    label: `${daysRemaining} days remaining`,
  };
}

/**
 * Validate a single rule citation linked to an official order, notice, or policy.
 */
export function validateRuleCitation(rule) {
  const errors = [];
  if (!rule || typeof rule !== 'object') {
    return { valid: false, errors: ['Rule entry must be an object.'] };
  }
  if (!rule.id || typeof rule.id !== 'string') {
    errors.push('Rule is missing an identifier.');
  }
  if (!rule.ruleText || typeof rule.ruleText !== 'string' || rule.ruleText.trim().length < 5) {
    errors.push(`Rule "${rule.id || 'unknown'}" is missing plain-language ruleText.`);
  }
  if (!rule.orderReference || typeof rule.orderReference !== 'string') {
    errors.push(`Rule "${rule.id || 'unknown'}" must cite an official order, notice, or policy reference.`);
  }
  if (!isOfficialSourceUrl(rule.officialSourceUrl)) {
    errors.push(`Rule "${rule.id || 'unknown'}" requires a valid HTTPS .gov.in or .nic.in officialSourceUrl.`);
  }
  if (parseIsoDateUtc(rule.publicationDate) === null) {
    errors.push(`Rule "${rule.id || 'unknown'}" has an invalid or missing publicationDate.`);
  }
  if (parseIsoDateUtc(rule.effectiveDate) === null) {
    errors.push(`Rule "${rule.id || 'unknown'}" has an invalid or missing effectiveDate.`);
  }
  if (parseIsoDateUtc(rule.lastVerifiedDate) === null) {
    errors.push(`Rule "${rule.id || 'unknown'}" has an invalid or missing lastVerifiedDate.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Detect missing or broken source attachments requiring editorial review.
 */
export function findMissingAttachments(record) {
  const attachments = Array.isArray(record?.attachments) ? record.attachments : [];
  return attachments.filter(
    (att) =>
      att.status === ATTACHMENT_STATUSES.MISSING ||
      att.status === ATTACHMENT_STATUSES.BROKEN ||
      att.status === ATTACHMENT_STATUSES.PENDING_UPLOAD ||
      !att.url ||
      !isOfficialSourceUrl(att.url)
  );
}

/**
 * Check whether an endowment record cleanly separates asset management
 * from beneficiary-facing service details and satisfies required metadata.
 */
export function validateEndowmentRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings };
  }

  for (const field of [
    'id',
    'title',
    'jurisdiction',
    'authorityName',
    'authorityCode',
    'district',
    'assetReference',
    'publicationDate',
    'effectiveDate',
    'lastVerifiedDate',
  ]) {
    if (typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required metadata field: ${field}`);
    }
  }

  if (!isOfficialSourceUrl(record.officialSourceUrl)) {
    errors.push('Record requires an HTTPS .gov.in or .nic.in officialSourceUrl.');
  }

  for (const dateField of ['publicationDate', 'effectiveDate', 'lastVerifiedDate']) {
    if (record[dateField] && parseIsoDateUtc(record[dateField]) === null) {
      errors.push(`Invalid ISO date for ${dateField}: ${record[dateField]}`);
    }
  }

  // Structural domain separation checks
  const asset = record.assetManagement;
  const beneficiary = record.beneficiaryService;

  if (!asset || asset.domain !== RECORD_DOMAINS.ASSET_MANAGEMENT) {
    errors.push('assetManagement must be present with domain="asset_management".');
  }
  if (!beneficiary || beneficiary.domain !== RECORD_DOMAINS.BENEFICIARY_SERVICE) {
    errors.push('beneficiaryService must be present with domain="beneficiary_service".');
  }
  if (asset && ('beneficiaries' in asset || 'publicFacilities' in asset || 'serviceTimings' in asset)) {
    errors.push('assetManagement must not mix beneficiary-facing service fields.');
  }
  if (beneficiary && ('emdInr' in beneficiary || 'reserveRentInr' in beneficiary || 'bidDeadlineDate' in beneficiary)) {
    errors.push('beneficiaryService must not mix lease tender or financial bidding fields.');
  }

  // Rule citations
  const rules = Array.isArray(asset?.rules) ? asset.rules : [];
  if (rules.length === 0) {
    errors.push('At least one source-linked rule citation is required in assetManagement.rules.');
  }
  for (const rule of rules) {
    const check = validateRuleCitation(rule);
    if (!check.valid) errors.push(...check.errors);
  }

  // Effective date ordering check
  const pubMs = parseIsoDateUtc(record.publicationDate);
  const effMs = parseIsoDateUtc(record.effectiveDate);
  if (pubMs !== null && effMs !== null && effMs < pubMs) {
    warnings.push('Effective date precedes publication date — verify retrospective order citation.');
  }

  // Missing attachments flag
  const missingAttachments = findMissingAttachments(record);
  if (missingAttachments.length > 0) {
    warnings.push(`${missingAttachments.length} source attachment(s) flagged for editorial review.`);
  }

  // Conflict flags
  if (Array.isArray(record.conflicts) && record.conflicts.length > 0) {
    warnings.push(`${record.conflicts.length} conflicting source statement(s) detected.`);
  }

  // Undocumented beneficiary facilities
  if (
    beneficiary?.documentationStatus === DOCUMENTATION_STATUSES.DOCUMENTED &&
    (!Array.isArray(beneficiary.facilities) || beneficiary.facilities.length === 0)
  ) {
    errors.push('Documented beneficiary service must list at least one sourced facility.');
  }
  if (
    beneficiary?.documentationStatus === DOCUMENTATION_STATUSES.NOT_DOCUMENTED &&
    Array.isArray(beneficiary.facilities) &&
    beneficiary.facilities.length > 0
  ) {
    errors.push('Undocumented beneficiary service must not fabricate or list facilities.');
  }

  // Multilingual review status metadata check
  if (record.summaries && typeof record.summaries === 'object') {
    for (const [lang, entry] of Object.entries(record.summaries)) {
      if (!entry?.text) {
        errors.push(`Summary for language "${lang}" is missing text.`);
      }
      if (!Object.values(HUMAN_REVIEW_STATUSES).includes(entry?.humanReviewStatus)) {
        errors.push(`Summary for language "${lang}" has invalid humanReviewStatus.`);
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Normalize raw/external notice payloads defensively so malformed records
 * produce safe error feedback rather than runtime crashes.
 */
export function parseNoticePayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Notice payload must be a JSON object.' };
  }
  const validation = validateEndowmentRecord(raw);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      errors: validation.errors,
      warnings: validation.warnings,
    };
  }
  return {
    ok: true,
    record: raw,
    warnings: validation.warnings,
  };
}

/**
 * Format an ISO date cleanly for display, with explicit fallback.
 */
export function formatDisplayDate(isoDate) {
  if (parseIsoDateUtc(isoDate) === null) return 'Not disclosed in source';
  return isoDate;
}

/**
 * Format currency disclosed in source; never guesses or substitutes zero.
 */
export function formatDisclosedInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    return 'Not disclosed in source';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
