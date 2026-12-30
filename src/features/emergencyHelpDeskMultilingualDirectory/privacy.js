/**
 * Privacy-conscious redaction and URL safety helpers (#8045).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds help-desk/interpretation-specific
 * masking for reference codes, phone/email/UPI strings, card IDs, and OTPs
 * before storing drafts locally or preparing printable summaries.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_HELP_DESK_PATTERNS = [
  // UPI or email-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Emergency control-room / grievance / memo / ticket reference codes
  [
    /\b(?:ERSS|DEOC|SEOC|SDMA|DDMA|CORR|NOTICE|REF|ACK|GRV|TKT|EMP|CALL|CASE|ID)-[A-Z0-9-]{3,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Disability / health / ration card IDs prefixed explicitly
  [/\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi, '[REDACTED_ID]'],
  // 10-18 consecutive digits (landline/account/ID strings missed by mobile pattern)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // Formatted Indian landline / toll-free numbers (e.g. 0674-2534177, 1800-123-4567)
  [/\b(?:0\d{2,4}|1800)[\s-]\d{3,4}[\s-]?\d{3,5}\b/g, '[REDACTED_PHONE]'],
  // OTP / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control chars, personal data, secrets, and reference numbers
 * from user-entered text before local storage, preview, or export.
 */
export function redactUserText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_HELP_DESK_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic privacy redaction changed user input.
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
 * Masks a user-entered reference code so only the last 4 characters remain visible.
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
