/**
 * Privacy minimization, approximate-location enforcement, and safe URL helpers
 * for the Emergency Shelter Accessibility Barrier Audit workflow (#8052).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_PRIVACY_PATTERNS = [
  // Email / UPI handles (including partial/non-standard TLD)
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official employee, badge, ticket, notice, or docket IDs
  [/\b(?:DDMA|SDMA|SHL|BAR|CORR|NOTICE|REF|ACK|GRV|TKT|EMP|DOCKET|CASE)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Explicit disability/health/ration identifiers
  [/\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi, '[REDACTED_ID]'],
  // DMS coordinates like 20°29'31"N or 86°55'12"E
  [/\b\d{1,3}\s*°\s*\d{1,2}\s*'\s*(?:\d{1,2}(?:\.\d+)?\s*"?)?\s*[NSEW]\b/gi, '[REDACTED_LOCATION]'],
  // Decimal lat/lng pair even with 2+ decimal places or labelled lat/lon
  [/\b(?:lat(?:itude)?|lon(?:gitude)?|lng)\s*[:=]?\s*-?\d{1,3}\.\d+\b/gi, '[REDACTED_LOCATION]'],
  // Exact residential house/flat/door/apartment numbers
  [/\b(?:flat|apt|apartment|house|door|h\.?\s*no|room|plot)\s*(?:no\.?|#|:)?\s*[A-Z]?\d+[A-Z0-9/-]*\b/gi, '[REDACTED_ADDRESS]'],
  // 10-18 consecutive digits (landlines, bank accounts, unspaced IDs)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / PIN / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips HTML markup, control chars, PII, secrets, exact coordinates,
 * house/flat numbers, and official reference IDs from user-entered text.
 */
export function redactAuditText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_PRIVACY_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether privacy redaction modified the input text.
 */
export function detectRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactAuditText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Coarsens an entered location string to an approximate public-area label.
 * Always strips coordinates, exact house/flat numbers, and PII.
 */
export function applyApproximateLocation(rawLabel = '', precision = 'ward_zone') {
  const safePrecision = ['ward_zone', 'block_landmark', 'coarse_grid'].includes(precision)
    ? precision
    : 'ward_zone';
  const rawClean = sanitizePlainText(String(rawLabel ?? ''), { max: 160, multiline: false });
  const redacted = redactAuditText(rawClean, { max: 160, multiline: false });
  const wasCoarsened = redacted !== rawClean;

  return {
    precision: safePrecision,
    approximateArea: redacted,
    wasCoarsened,
  };
}

/**
 * Masks an external portal reference number so only the last 4 characters remain.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Validates an http(s) URL and removes query strings and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
