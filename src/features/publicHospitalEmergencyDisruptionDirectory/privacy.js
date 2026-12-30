/**
 * Privacy minimization and safe link helpers (#8054).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` so
 * user-drafted notice flags redact personal/medical identifiers and links
 * never expose unsafe schemes or query-string tracking/tokens.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_HEALTH_PATTERNS = [
  // UPI or email-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Health / patient identifiers (require separator or a digit so prose words stay intact)
  [/\b(?:ABHA|PMJAY|UHID|MRN|IPD|OPD|EMR)(?:\s*[:#=-]\s*[A-Z0-9-]{4,}|-[A-Z0-9-]{4,}|\s+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,})\b/gi, '[REDACTED_ID]'],
  // Ticket / notice / grievance reference IDs (require explicit separator)
  [/\b(?:CASE|TKT|GRV|REF|ACK|NOTICE)\s*[:#=-]\s*[A-Z0-9-]{3,}\b/gi, '[REDACTED_ID]'],
  // Long numeric strings (phone/account/ID numbers)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, personal/medical data, secrets, and
 * identifiers from text before local preview or storage.
 */
export function redactUserText(value = '', { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_HEALTH_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Reports whether privacy redaction modified the supplied text.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1000,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Returns a validated http(s) URL stripped of query params and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Builds a safe `tel:` href for verified national emergency shortcodes/numbers.
 */
export function safeEmergencyTelHref(number = '') {
  return safeTelHref(String(number ?? ''));
}
