/**
 * @file privacy.js
 * @description Data-minimization, redaction, HTTPS-only URL checks, and OWASP formula-safe CSV
 * escaping for the University Examination Result Revaluation and Grievance Workflow (#7301).
 *
 * Reuses shared platform helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

const EXAM_SENSITIVE_PATTERNS = [
  // OTP / PIN / Password / CVV disclosures
  [
    /\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|mpin|password|passcode|pwd|cvv|portal[\s-]?login)\s*[:=#-]?\s*[A-Za-z0-9@!#$%^&*._-]{3,}/gi,
    '[REDACTED_CREDENTIAL]',
  ],
  // Labeled student / examination identifiers (roll, seat, hall ticket, PRN, enrollment, reg, APAAR, ABC)
  [
    /\b(?:roll|seat|hall[\s-]?ticket|admit[\s-]?card|prn|enrol(?:l)?ment|registration|reg|exam[\s-]?id|student[\s-]?id|apaar|abc|receipt|challan|utr|txn|transaction|order)\s*(?:no\.?|number|id|code)?\s*(?:#|:|=|-)?\s*[A-Za-z0-9/-]{4,28}/gi,
    '[REDACTED_EXAM_ID]',
  ],
  // Aadhaar / VID (labeled 12-16 digits)
  [
    /\b(?:aadhaar|uid|vid|virtual[\s-]?id)\s*(?:no|number|id|#|:|-)?\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/gi,
    '[REDACTED_ID]',
  ],
  // Bank IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles without TLD
  [
    /\b[A-Za-z0-9._-]{2,40}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|jio|kotak|sbi|hdfc|icici)\b/gi,
    '[REDACTED_UPI]',
  ],
  // Labeled bank account numbers (9–18 digits)
  [
    /\b(?:account|acct|a\/c|bank[\s-]?ac)\s*(?:no|number|#|:|=)?\s*\d{9,18}\b/gi,
    '[REDACTED_BANK_ACCOUNT]',
  ],
  // Labeled student names / DOB
  [
    /\b(?:student[\s-]?name|candidate[\s-]?name|father'?s?[\s-]?name|mother'?s?[\s-]?name|dob|date[\s-]?of[\s-]?birth)\s*[:=-]\s*[^\n,;]{2,60}/gi,
    '[REDACTED_PERSONAL_DETAIL]',
  ],
];

/**
 * Strips markup/control chars and redacts personal, credential, payment, and exam identifiers.
 */
export function redactExamText(value = '', options = {}) {
  const max = typeof options.max === 'number' ? options.max : 1000;
  const multiline = options.multiline !== false;
  let cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  cleaned = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXAM_SENSITIVE_PATTERNS) {
    cleaned = cleaned.replace(pattern, replacement);
  }
  return cleaned.trim().slice(0, max);
}

/**
 * Returns a normalized https:// URL or '' (blocks http:, javascript:, data:, credentials).
 */
export function safeHttpsUrl(value) {
  const checked = safeHttpUrl(value);
  if (!checked) return '';
  try {
    const parsed = new URL(checked);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Returns origin + pathname for safer external sharing/logging (HTTPS only).
 */
export function safeShareableHttpsUrl(value) {
  const safe = safeHttpsUrl(value);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

/**
 * OWASP formula-injection safe CSV cell escaping.
 * Prefixes values starting with =, +, -, @, tab, or carriage return with a single quote.
 */
export function csvSafeCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const cleaned = redactExamText(raw, { max: 1200, multiline: true }).replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

/**
 * Masks an arbitrary reference label for local display (keeps last 3 chars max).
 */
export function maskReference(value) {
  const clean = sanitizePlainText(value, { max: 40, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(clean.length - 3, 8))}${clean.slice(-3)}`;
}
