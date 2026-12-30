/**
 * Privacy-minimisation and URL-safety helpers for the Homeless and Displaced
 * Resident Emergency Support Navigator (#8044).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` and
 * adds extra redaction for shelter/document IDs, UPI/email handles, OTP codes,
 * and precise coordinates so reports never expose vulnerable residents.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // Email / UPI handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official notice, shelter, grievance, or ticket references
  [/\b(?:DDMA|SDMA|SUH|NULM|SHL|SVC|ACK|GRV|TKT|REF|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Document / welfare card prefixes
  [/\b(?:UDID|PMJAY|ABHA|RATION|AADHAAR|EPIC|PAN)\s*[:#=-]?\s*[A-Z0-9-]{4,}\b/gi, '[REDACTED_ID]'],
  // Long digit sequences (landlines, accounts, enrolments)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode / PIN mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, credentials, contact info, IDs, reference
 * codes, and coordinates from user-entered report text.
 */
export function redactReportText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Checks whether automatic redaction altered the sanitized user text.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactReportText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Masks a notice/memo reference so only the trailing 4 characters remain.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Returns a validated http(s) URL with query strings and fragments removed.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
