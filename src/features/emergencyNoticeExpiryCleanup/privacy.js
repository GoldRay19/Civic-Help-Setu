/**
 * Privacy minimization and URL validation helpers for the Emergency Public Notice
 * Expiry & Superseded Alert Cleanup Service (#8051).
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

const EXTRA_NOTICE_PATTERNS = [
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  [/\b(?:DDMA|SDMA|NDMA|CAP|NTC|ALT|CORR|REF|ACK|GRV|TKT|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, credentials, personal data, and reference
 * codes from maintainer-entered text prior to local storage or export.
 */
export function redactMaintainerText(value = '', { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_NOTICE_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Checks whether redaction altered maintainer input so the UI can notify clearly.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1000,
    multiline: options.multiline ?? true,
  });
  const redacted = redactMaintainerText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Validates that a URL is http(s) without credentials and strips query/fragment
 * strings before storing or displaying shared links.
 */
export function safeOfficialSourceUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Computes a short deterministic non-cryptographic checksum for local audit rows.
 */
export function computeShortChecksum(payload = '') {
  const text = String(payload ?? '');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
