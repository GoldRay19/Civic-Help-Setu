/**
 * Privacy-conscious redaction and URL safety helpers (#8058).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds sanitation/waste review-queue masking
 * for official reference codes, card IDs, phone/email/UPI strings, OTPs, and
 * precise coordinates before local storage, preview, or plain-text export.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_SANITATION_PATTERNS = [
  // UPI or email-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official authority notice, ticket, ward memo, or review reference codes
  [/\b(?:DDMA|SDMA|ULB|SPCB|CPCB|BMW|HAZ|SAN|WST|REV|CORR|NOTICE|REF|ACK|GRV|TKT|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Ration / health / disability IDs when prefixed explicitly
  [/\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi, '[REDACTED_ID]'],
  // 10-18 consecutive digits (landline/account/ID strings missed by mobile pattern)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / PIN / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control chars, personal data, secrets, and reference numbers
 * from user-entered text before local storage, preview, or export.
 */
export function redactUserText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SANITATION_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic privacy redaction altered user-entered input.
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
 * Masks a user-entered reference code so only the last 4 characters appear.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Returns a validated http(s) URL stripped of query params and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
