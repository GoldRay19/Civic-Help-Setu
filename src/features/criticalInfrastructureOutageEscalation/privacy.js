/**
 * Privacy-first redaction and URL safety helpers for the Critical Public
 * Infrastructure Emergency Outage Escalation Planner (#8048).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` so no
 * personal data, credentials, raw coordinates, or unmasked complaint reference
 * numbers are stored locally or copied into printable briefs.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_OUTAGE_PATTERNS = [
  // UPI or email-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official complaint / outage / ticket / badge / pole-notice refs
  [/\b(?:DDMA|SDMA|ULB|DISCOM|PWD|PHE|LSGD|CPGRAMS|PGP|OUT|INF|GRV|TKT|ACK|REF|CORR|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Explicit card / medical / benefit IDs
  [/\b(?:UDID|PMJAY|ABHA|RATION|METER|CONSUMER)\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi, '[REDACTED_ID]'],
  // Long digit strings (landlines, consumer numbers, account IDs)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode / PIN mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, secrets, personal data, and raw
 * complaint/consumer reference numbers before local storage or brief export.
 */
export function redactUserText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_OUTAGE_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic redaction altered the entered text.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Masks a reference ID so only its last 4 characters are kept in summaries.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Validates an http(s) URL and strips query parameters and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
