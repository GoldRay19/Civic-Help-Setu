/**
 * Privacy-conscious redaction and URL safety helpers (#8045).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds help-desk correction masking for
 * ticket/control-room reference IDs, card IDs, emails/UPI handles, phone
 * numbers, and OTPs before saving drafts locally or exporting.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_DESK_PATTERNS = [
  // Email or UPI-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Control room / grievance / notice / ticket reference codes
  [/\b(?:ERSS|SEOC|DEOC|DDMA|SDMA|HELP|DESK|CORR|NOTICE|REF|ACK|GRV|TKT|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Health / disability / ration card IDs prefixed explicitly
  [/\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi, '[REDACTED_ID]'],
  // 10-18 consecutive digits (landline/account/ID strings)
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
  for (const [pattern, replacement] of EXTRA_DESK_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic privacy redaction altered user input.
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
 * Masks a user-entered reference code so only the last 4 characters stay visible.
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
