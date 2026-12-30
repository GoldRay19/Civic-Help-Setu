/**
 * @file privacy.js
 * @description Input sanitization, malicious payload defense, personal/staff PII
 * detection and redaction, official HTTPS URL validation, CSV formula-injection
 * neutralization (CWE-1236), and public-view projection helpers for Issue #8100.
 *
 * Reuses repository helpers:
 * - src/utils/safeContent.js (sanitizePlainText, safeHttpUrl)
 * - src/utils/dataMinimization.js (minimizeForExternal, stripUrlForSharing)
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { isOfficialHostname } from './schema.js';

export const PRIVACY_NOTICE =
  'Do not enter names of staff or callers, personal phone numbers, email addresses, Aadhaar/PAN/Voter ID/Passport numbers, OTPs, passwords, call recordings, or exact GPS coordinates. Public listings remain unchanged until a reviewer checks an official source.';

export const FORBIDDEN_PERSONAL_KEYS = Object.freeze([
  'name',
  'fullName',
  'reporterName',
  'staffName',
  'officerName',
  'operatorName',
  'email',
  'reporterEmail',
  'personalPhone',
  'mobile',
  'phone',
  'aadhaar',
  'pan',
  'voterId',
  'passport',
  'otp',
  'pin',
  'password',
  'gps',
  'coordinates',
  'address',
  'callLog',
  'recording',
]);

// eslint-disable-next-line no-control-regex -- explicitly detecting control and BiDi override characters
const CONTROL_OR_BIDI_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;

const MALICIOUS_PATTERNS = Object.freeze([
  {
    id: 'script_or_html_tag',
    regex: /<\s*\/?\s*(?:script|iframe|object|embed|svg|math|img|style|link|meta|form|input|template|noscript)\b/i,
    reason: 'HTML or executable markup is not allowed.',
  },
  {
    id: 'inline_event_handler',
    regex: /\bon(?:error|load|click|mouseover|focus|blur|submit|input|change)\s*=/i,
    reason: 'Inline event handler markup is not allowed.',
  },
  {
    id: 'dangerous_protocol',
    regex: /\b(?:java|vb)\s*script\s*:|data\s*:\s*text\/html|file\s*:\/\//i,
    reason: 'Unsafe URL schemes are not allowed.',
  },
  {
    id: 'html_comment_or_declaration',
    regex: /<!--|<!doctype/i,
    reason: 'HTML declarations or comments are not allowed.',
  },
]);

const PERSONAL_OR_STAFF_PATTERNS = Object.freeze([
  {
    id: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
    warning: 'Remove email addresses before submitting.',
  },
  {
    id: 'indian_mobile',
    regex: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/,
    warning: 'Remove personal 10-digit mobile numbers from text fields. Use only the helpline number field for public service numbers.',
  },
  {
    id: 'aadhaar_like',
    regex: /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/,
    warning: 'Remove 12-digit identity numbers (such as Aadhaar).',
  },
  {
    id: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
    warning: 'Remove PAN or tax identity numbers.',
  },
  {
    id: 'voter_or_passport',
    regex: /\b(?:[A-Z]{3}\d{7}|[A-PR-WY]\d{7})\b/i,
    warning: 'Remove Voter ID or Passport-like document numbers.',
  },
  {
    id: 'coordinates',
    regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
    warning: 'Remove exact GPS coordinates.',
  },
  {
    id: 'secret_or_token',
    regex: /\b(?:otp|pin|password|passwd|api[_-]?key|access[_-]?token|bearer\s+\S+)\b/i,
    warning: 'Remove OTPs, PINs, passwords, or access tokens.',
  },
  {
    id: 'staff_identity_label',
    regex: /\b(?:staff|officer|operator|agent|caller|person|spoken to|answered by|contact person)\s*(?:name)?\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}/i,
    warning: 'Do not include personal staff, officer, or caller names.',
  },
  {
    id: 'honorific_person_name',
    regex: /\b(?:Mr|Mrs|Ms|Shri|Smt|Dr)\.?\s+[A-Z][a-z]{1,}(?:\s+[A-Z][a-z]{1,})?\b|\b(?:[Mm]r|[Mm]rs|[Mm]s|[Ss]hri|[Ss]mt|[Dd]r)\.\s+[A-Za-z]{2,}/,
    warning: 'Do not include personal names of staff members or residents.',
  },
]);

export function detectMaliciousContent(value) {
  if (typeof value !== 'string' || !value) {
    return { isMalicious: false, reasons: [] };
  }
  const reasons = [];
  if (CONTROL_OR_BIDI_RE.test(value)) {
    reasons.push('Hidden control or text-direction override characters are not allowed.');
  }
  for (const rule of MALICIOUS_PATTERNS) {
    if (rule.regex.test(value)) {
      reasons.push(rule.reason);
    }
  }
  return {
    isMalicious: reasons.length > 0,
    reasons: [...new Set(reasons)],
  };
}

export function detectPersonalOrStaffData(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasSensitiveData: false, warnings: [] };
  }
  const warnings = [];
  for (const rule of PERSONAL_OR_STAFF_PATTERNS) {
    if (rule.regex.test(value)) {
      warnings.push(rule.warning);
    }
  }
  return {
    hasSensitiveData: warnings.length > 0,
    warnings: [...new Set(warnings)],
  };
}

export function validateEvidenceUrl(rawUrl, { requireHttps = false, requireOfficial = false } = {}) {
  if (typeof rawUrl !== 'string') {
    return { ok: false, url: '', isOfficial: false, error: 'Enter a valid web address starting with https://.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: true, url: '', isOfficial: false, error: '' };
  }
  if (CONTROL_OR_BIDI_RE.test(trimmed)) {
    return { ok: false, url: '', isOfficial: false, error: 'URL contains disallowed control characters.', isMalicious: true };
  }
  if (/\b(?:java|vb)\s*script\s*:|data\s*:|file\s*:/i.test(trimmed)) {
    return { ok: false, url: '', isOfficial: false, error: 'Unsafe URL schemes are rejected.', isMalicious: true };
  }
  const normalized = safeHttpUrl(trimmed);
  if (!normalized) {
    return { ok: false, url: '', isOfficial: false, error: 'Enter a valid http(s) URL without embedded usernames or passwords.' };
  }
  const parsed = new URL(normalized);
  if (requireHttps && parsed.protocol !== 'https:') {
    return { ok: false, url: '', isOfficial: false, error: 'Authoritative verification sources must use HTTPS.' };
  }
  const official = parsed.protocol === 'https:' && isOfficialHostname(parsed.hostname);
  if (requireOfficial && !official) {
    return {
      ok: false,
      url: '',
      isOfficial: false,
      error: 'Reviewer verification requires an authoritative HTTPS .gov.in or .nic.in source URL.',
    };
  }
  return {
    ok: true,
    url: stripUrlForSharing(normalized) || normalized,
    isOfficial: official,
    error: '',
  };
}

export function sanitizeFieldText(value, maxLength = 300, { multiline = false } = {}) {
  const cleaned = sanitizePlainText(value, { max: maxLength, multiline });
  const minimized = minimizeForExternal(cleaned);
  return minimized
    .replace(
      /\b(?:staff|officer|operator|agent|caller|person|spoken to|answered by|contact person)\s*(?:name)?\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi,
      '[REDACTED_NAME]'
    )
    .slice(0, maxLength)
    .trim();
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in exported CSV cells,
 * including formulas preceded by whitespace.
 */
export function escapeCsvCell(value) {
  let str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Projects a directory listing for public display, stripping any internal or
 * unverified report data so residents only see baseline or reviewer-verified
 * fields plus aggregate review counts.
 */
export function toPublicListingProjection(listing) {
  return Object.freeze({
    id: String(listing.id || ''),
    name: String(listing.name || ''),
    number: String(listing.number || ''),
    category: String(listing.category || ''),
    description: String(listing.description || ''),
    timing: String(listing.timing || ''),
    tollFree: Boolean(listing.tollFree),
    jurisdictionScope: String(listing.jurisdictionScope || 'Jurisdiction not yet verified'),
    jurisdictionType: String(listing.jurisdictionType || 'unknown'),
    sourceUrl: listing.sourceUrl ? safeHttpUrl(listing.sourceUrl) || null : null,
    sourceLabel: String(listing.sourceLabel || 'No official source recorded'),
    sourceOwner: String(listing.sourceOwner || 'Unassigned'),
    lastVerifiedDate: listing.lastVerifiedDate || null,
    verificationBasis: String(listing.verificationBasis || 'Not verified'),
    sourceStatus: String(listing.sourceStatus || 'unavailable'),
    freshness: String(listing.freshness || 'unavailable'),
    uncertaintyNote: String(listing.uncertaintyNote || ''),
    generalFallbackUrl: listing.generalFallbackUrl ? safeHttpUrl(listing.generalFallbackUrl) || null : null,
    openReportCount: Number.isFinite(listing.openReportCount) ? listing.openReportCount : 0,
    hasPendingReview: Boolean(listing.hasPendingReview),
    hasVerifiedCorrection: Boolean(listing.hasVerifiedCorrection),
    lastReviewedAt: listing.lastReviewedAt || null,
  });
}
