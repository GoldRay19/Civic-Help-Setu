import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DEFAULT_AS_OF_DATE = '2026-12-27';

export const JURISDICTION_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
});

export const COLLECTION_ACCESS_TIERS = Object.freeze({
  PUBLIC_CATALOGUE: 'public_catalogue',
  READING_ROOM: 'reading_room',
  RESTRICTED_COLLECTION: 'restricted_collection',
});

export const REPRODUCTION_USE_TYPES = Object.freeze({
  PERSONAL_RESEARCH: 'personal_research',
  PUBLICATION: 'academic_publication',
  COMMERCIAL_USE: 'commercial_use',
});

export const RECORD_TYPES = Object.freeze({
  INSTITUTION_PROFILE: 'institution_profile',
  ACCESS_POLICY: 'access_policy',
  FEE_SCHEDULE: 'fee_schedule',
  REPRODUCTION_RIGHTS: 'reproduction_rights',
  ACCESSIBILITY_GUIDANCE: 'accessibility_guidance',
  SUSPENSION_NOTICE: 'suspension_notice',
  CATALOGUE_PORTAL: 'catalogue_portal',
});

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  STALE: 'stale',
  PENDING_VERIFICATION: 'pending_verification',
  SUPERSEDED: 'superseded',
  UNAVAILABLE: 'unavailable',
});

export const LINK_STATUSES = Object.freeze({
  REACHABLE: 'reachable',
  BROKEN: 'broken',
  REDIRECT_UNVERIFIED: 'redirect_unverified',
  NOT_PUBLISHED: 'not_published',
});

export const CONTACT_STATUSES = Object.freeze({
  CURRENT: 'current',
  OUTDATED: 'outdated',
  UNVERIFIED: 'unverified',
});

export const APPLICATION_STAGES = Object.freeze([
  { id: 'not_submitted', label: 'Preparing request (not yet submitted)' },
  { id: 'submitted_ack_received', label: 'Submitted — acknowledgement reference entered' },
  { id: 'under_curatorial_review', label: 'Under curatorial / archival review (self-reported)' },
  { id: 'clarification_requested', label: 'Additional details / letter requested (self-reported)' },
  { id: 'fee_payment_pending', label: 'Fee quotation / payment pending (self-reported)' },
  { id: 'approved_scheduled', label: 'Approved / appointment or reproduction cleared (self-reported)' },
  { id: 'closed_or_deferred', label: 'Deferred, withdrawn, or closed (self-reported)' },
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  FRESH_MAX_DAYS: 90,
  STALE_AFTER_DAYS: 180,
  CRITICAL_STALE_DAYS: 365,
});

export const RESTRICTED_FIELD_KEYS = Object.freeze([
  'vaultLocation',
  'storageRoom',
  'reserveBay',
  'bayNumber',
  'rackNumber',
  'shelfLocation',
  'cabinetCode',
  'securityCode',
  'alarmZone',
  'keyholderName',
  'donorPersonalContact',
  'unpublishedAccessionNote',
  'internalInventoryPath',
]);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const RESTRICTED_TEXT_RE =
  /\b(?:vault\s*(?:no\.?|#|code|room)?\s*[:=-]?\s*[A-Z0-9-]+|reserve\s+(?:bay|rack|room|vault)\s*[:=-]?\s*[A-Z0-9-]+|rack\s*(?:no\.?|#)\s*[:=-]?\s*[A-Z0-9-]+|shelf\s*(?:no\.?|#)\s*[:=-]?\s*[A-Z0-9-]+|alarm\s+zone\s*[:=-]?\s*[A-Z0-9-]+|security\s+code\s*[:=-]?\s*[A-Z0-9-]+)\b/gi;

/**
 * Strictly parses YYYY-MM-DD into a UTC Date object.
 * Rejects impossible calendar dates such as 2026-02-30.
 * @param {string|null|undefined} value
 * @returns {Date|null}
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Calculates deterministic UTC day difference (later - earlier).
 */
export function diffUtcDays(earlier, later) {
  if (!(earlier instanceof Date) || !(later instanceof Date)) return null;
  return Math.floor((later.getTime() - earlier.getTime()) / MS_PER_DAY);
}

/**
 * Evaluates date freshness and chronology integrity for a source record.
 */
export function evaluateDateFreshness(
  { effectiveDate, publicationDate, lastVerifiedDate } = {},
  asOfDate = DEFAULT_AS_OF_DATE
) {
  const refDate = parseIsoDate(asOfDate) || parseIsoDate(DEFAULT_AS_OF_DATE);
  const effective = parseIsoDate(effectiveDate);
  const published = parseIsoDate(publicationDate);
  const verified = parseIsoDate(lastVerifiedDate);

  const chronologyWarnings = [];
  if (effectiveDate && !effective) {
    chronologyWarnings.push('Effective date is not a valid YYYY-MM-DD date.');
  }
  if (publicationDate && !published) {
    chronologyWarnings.push('Publication date is not a valid YYYY-MM-DD date.');
  }
  if (lastVerifiedDate && !verified) {
    chronologyWarnings.push('Last-verified date is not a valid YYYY-MM-DD date.');
  }
  if (effective && published && effective.getTime() < published.getTime()) {
    chronologyWarnings.push(
      'Effective date precedes publication date (confirm whether this was notified retrospectively).'
    );
  }
  if (verified && published && verified.getTime() < published.getTime()) {
    chronologyWarnings.push('Last-verified date precedes publication date.');
  }

  if (effective && refDate && effective.getTime() > refDate.getTime()) {
    return {
      status: 'upcoming',
      label: 'Upcoming Effective Date',
      daysSinceVerified: verified ? diffUtcDays(verified, refDate) : null,
      isStale: false,
      chronologyWarnings,
    };
  }

  if (!verified || !refDate) {
    return {
      status: 'unverified',
      label: 'Verification Date Missing',
      daysSinceVerified: null,
      isStale: true,
      chronologyWarnings,
    };
  }

  const daysSinceVerified = diffUtcDays(verified, refDate);
  if (daysSinceVerified < 0) {
    chronologyWarnings.push('Last-verified date is in the future relative to the review date.');
    return {
      status: 'invalid_future_verification',
      label: 'Future Verification Date',
      daysSinceVerified,
      isStale: true,
      chronologyWarnings,
    };
  }

  if (daysSinceVerified <= FRESHNESS_THRESHOLDS_DAYS.FRESH_MAX_DAYS) {
    return {
      status: 'fresh',
      label: 'Recently Verified',
      daysSinceVerified,
      isStale: false,
      chronologyWarnings,
    };
  }

  if (daysSinceVerified <= FRESHNESS_THRESHOLDS_DAYS.STALE_AFTER_DAYS) {
    return {
      status: 'aging',
      label: 'Review Recommended',
      daysSinceVerified,
      isStale: false,
      chronologyWarnings,
    };
  }

  if (daysSinceVerified <= FRESHNESS_THRESHOLDS_DAYS.CRITICAL_STALE_DAYS) {
    return {
      status: 'stale',
      label: 'Stale — Manual Re-check Due',
      daysSinceVerified,
      isStale: true,
      chronologyWarnings,
    };
  }

  return {
    status: 'critical_stale',
    label: 'Critically Stale (> 1 Year)',
    daysSinceVerified,
    isStale: true,
    chronologyWarnings,
  };
}

/**
 * Checks whether a value recursively contains restricted vault/storage fields or patterns.
 */
export function assertNoRestrictedLocationDisclosure(value, path = 'root', violations = []) {
  if (value === null || value === undefined) {
    return { safe: violations.length === 0, violations };
  }

  if (typeof value === 'string') {
    RESTRICTED_TEXT_RE.lastIndex = 0;
    if (RESTRICTED_TEXT_RE.test(value)) {
      violations.push(`${path}: potential restricted storage or vault location reference`);
    }
    return { safe: violations.length === 0, violations };
  }

  if (typeof value !== 'object') {
    return { safe: violations.length === 0, violations };
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      assertNoRestrictedLocationDisclosure(item, `${path}[${index}]`, violations);
    });
    return { safe: violations.length === 0, violations };
  }

  const blockedLower = new Set(RESTRICTED_FIELD_KEYS.map((k) => k.toLowerCase()));
  for (const [key, item] of Object.entries(value)) {
    if (blockedLower.has(key.toLowerCase())) {
      violations.push(`${path}.${key}: restricted field must not be published or stored`);
      continue;
    }
    assertNoRestrictedLocationDisclosure(item, `${path}.${key}`, violations);
  }

  return { safe: violations.length === 0, violations };
}

/**
 * Scrubs personal identifiers and restricted location tags from user-entered text.
 */
export function redactSensitiveText(input, { max = 1200 } = {}) {
  const cleaned = sanitizePlainText(input, { max });
  if (!cleaned) return '';
  return cleaned
    .replace(EMAIL_RE, '[redacted-email]')
    .replace(AADHAAR_RE, '[redacted-id]')
    .replace(PAN_RE, '[redacted-id]')
    .replace(PHONE_RE, '[redacted-phone]')
    .replace(RESTRICTED_TEXT_RE, '[redacted-location]');
}

/**
 * Neutralizes leading spreadsheet formula characters before CSV export.
 */
export function neutralizeCsvCell(value) {
  const text = String(value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  const safe = /^[=+\-@\t]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Flags outdated contact details, broken application links, missing sources, or superseded status.
 */
export function flagContactAndLinkIssues(record) {
  const flags = [];
  if (!record || typeof record !== 'object') {
    return [{ code: 'invalid_record', severity: 'error', message: 'Source record is malformed.' }];
  }

  const hasValidSourceUrl = Boolean(safeHttpUrl(record.sourceUrl));
  if (!hasValidSourceUrl) {
    flags.push({
      code: 'invalid_or_missing_source_url',
      severity: 'error',
      message: 'Official source URL is missing or uses an unsafe protocol.',
    });
  }

  if (record.linkStatus === LINK_STATUSES.BROKEN) {
    flags.push({
      code: 'broken_application_link',
      severity: 'warning',
      message:
        'Direct application or policy link was flagged as broken; use the institution primary portal to locate the current circular.',
    });
  } else if (record.linkStatus === LINK_STATUSES.REDIRECT_UNVERIFIED) {
    flags.push({
      code: 'redirect_unverified',
      severity: 'warning',
      message: 'Link redirects to a different path and needs manual maintainer verification.',
    });
  } else if (record.linkStatus === LINK_STATUSES.NOT_PUBLISHED) {
    flags.push({
      code: 'not_published_online',
      severity: 'info',
      message: 'No standalone online document is published; contact the official institution desk.',
    });
  }

  const contactStatus = record.contactVerification?.status;
  if (contactStatus === CONTACT_STATUSES.OUTDATED) {
    flags.push({
      code: 'outdated_contact_details',
      severity: 'warning',
      message:
        record.contactVerification?.note ||
        'Listed contact channel was flagged as outdated; verify on the official website before sending documents.',
    });
  } else if (contactStatus === CONTACT_STATUSES.UNVERIFIED) {
    flags.push({
      code: 'unverified_contact_details',
      severity: 'info',
      message:
        record.contactVerification?.note ||
        'Direct contact details are not independently verified in this guide; consult the official portal.',
    });
  }

  if (record.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED || record.supersededBy) {
    flags.push({
      code: 'superseded_record',
      severity: 'warning',
      message: record.supersededBy
        ? `Superseded by ${record.supersededBy.label || record.supersededBy.recordId}${record.supersededBy.effectiveDate ? ` (effective ${record.supersededBy.effectiveDate})` : ''}.`
        : 'This source record has been superseded by a newer official notice.',
    });
  }

  if (record.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
    flags.push({
      code: 'source_unavailable',
      severity: 'error',
      message: 'Authoritative source document is currently unavailable.',
    });
  }

  return flags;
}

/**
 * Validates that a source record satisfies required explicit provenance fields
 * and privacy constraints.
 */
export function validateSourceRecord(record, asOfDate = DEFAULT_AS_OF_DATE) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings, freshness: null };
  }

  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.institutionId || typeof record.institutionId !== 'string') {
    errors.push('Missing institutionId.');
  }
  if (!Object.values(RECORD_TYPES).includes(record.recordType)) {
    errors.push(`Invalid recordType: ${record.recordType}`);
  }

  if (
    !record.jurisdiction ||
    !Object.values(JURISDICTION_LEVELS).includes(record.jurisdiction.level) ||
    !record.jurisdiction.region ||
    !record.jurisdiction.governingAuthority
  ) {
    errors.push('Jurisdiction must specify level (central/state), region, and governingAuthority.');
  }

  if (!record.documentTitle || typeof record.documentTitle !== 'string') {
    errors.push('Missing documentTitle.');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string') {
    errors.push('Missing issuingAuthority.');
  }
  if (!safeHttpUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be a valid http(s) URL without embedded credentials.');
  }

  // Explicit presence check for required date fields (value may be null if genuinely unpublished)
  for (const field of ['effectiveDate', 'publicationDate', 'lastVerifiedDate']) {
    if (!(field in record)) {
      errors.push(`Explicit date field "${field}" is required (use null if unpublished).`);
    } else if (record[field] !== null && !parseIsoDate(record[field])) {
      errors.push(`Field "${field}" must be YYYY-MM-DD or null.`);
    }
  }

  if (!Object.values(VERIFICATION_STATUSES).includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${record.verificationStatus}`);
  }
  if (!Object.values(LINK_STATUSES).includes(record.linkStatus)) {
    errors.push(`Invalid linkStatus: ${record.linkStatus}`);
  }

  const privacyCheck = assertNoRestrictedLocationDisclosure(record);
  if (!privacyCheck.safe) {
    errors.push(...privacyCheck.violations);
  }

  const freshness = evaluateDateFreshness(record, asOfDate);
  if (freshness.isStale) {
    warnings.push(`Source freshness is "${freshness.label}".`);
  }
  warnings.push(...freshness.chronologyWarnings);

  const flags = flagContactAndLinkIssues(record);
  flags
    .filter((f) => f.severity === 'warning' || f.severity === 'error')
    .forEach((f) => warnings.push(f.message));

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    freshness,
    flags,
  };
}

/**
 * Validates a user-entered acknowledgement reference number.
 * Does NOT imply live server verification.
 */
export function isValidAcknowledgementRef(value) {
  if (typeof value !== 'string') {
    return { valid: false, reason: 'Enter the acknowledgement reference from your official receipt.' };
  }
  const trimmed = value.trim();
  if (trimmed.length < 4 || trimmed.length > 48) {
    return { valid: false, reason: 'Acknowledgement reference must be between 4 and 48 characters.' };
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9\-/_]*$/.test(trimmed)) {
    return {
      valid: false,
      reason: 'Use only letters, numbers, hyphens (-), slashes (/), or underscores (_).',
    };
  }
  if (/\d{10,12}/.test(trimmed.replace(/[-/_]/g, ''))) {
    return {
      valid: false,
      reason: 'Do not enter phone numbers or Aadhaar/ID numbers as an acknowledgement reference.',
    };
  }
  return { valid: true, value: trimmed.toUpperCase() };
}
