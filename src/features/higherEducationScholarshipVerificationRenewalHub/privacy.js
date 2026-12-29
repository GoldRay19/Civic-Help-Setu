/**
 * @file privacy.js
 * @description Data-minimization, redaction, HTTPS-only URL enforcement, and CSV formula-injection
 * protection for the Higher Education Scholarship Institute Verification and Renewal Hub (#7302).
 *
 * Reuses shared platform helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

const SCHOLARSHIP_SENSITIVE_PATTERNS = [
  // Explicit OTP / PIN / Password / CVV disclosures
  [
    /\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|mpin|password|passcode|pwd|cvv)\s*[:=#-]?\s*[A-Za-z0-9@!#$%^&*._-]{3,}/gi,
    '[REDACTED_CREDENTIAL]',
  ],
  // NSP / State scholarship application IDs (e.g., KA20262700123456, MH20260000123, NSP2026-12345)
  [
    /\b(?:[A-Z]{2}20\d{2}(?:2\d)?\d{6,12}|NSP[-_ ]?\d{4}[-_ ]?\d{4,10})\b/gi,
    '[REDACTED_APP_ID]',
  ],
  // Bank IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (name@bank) — note emails run via minimizeForExternal, this catches short UPI handles without TLD
  [/\b[A-Za-z0-9._-]{2,40}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|jio|kotak|sbi|hdfc|icici)\b/gi, '[REDACTED_UPI]'],
  // APAAR / ABC ID (12 digits with optional spaces/dashes, labeled)
  [
    /\b(?:apaar|abc|vid|virtual[\s-]?id|aadhaar|uid)\s*(?:no|number|id|#|:|-)?\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/gi,
    '[REDACTED_ID]',
  ],
  // Roll / Enrollment / Registration / PRN numbers when labeled
  [
    /\b(?:roll|enrol(?:l)?ment|registration|reg|prn|student[\s-]?id|admission|umis|challan|utr)\s*(?:no|number|id|#|:|=)\s*[A-Za-z0-9/-]{4,24}/gi,
    '[REDACTED_STUDENT_ID]',
  ],
  // Explicit labeled bank account numbers
  [
    /\b(?:account|acct|a\/c|acc)\s*(?:no|number|num|#|:|=)?\s*\d{6,18}\b/gi,
    '[REDACTED_BANK_ACCOUNT]',
  ],
  // Bare long numeric sequences (9 to 18 digits) likely to be bank accounts / IDs
  [/(?<!\d)\d{9,18}(?!\d)/g, '[REDACTED_NUMBER]'],
  // Explicit labeled student names / DOB
  [
    /\b(?:student\s*name|applicant\s*name|full\s*name|father(?:'s)?\s*name|mother(?:'s)?\s*name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,60}/gi,
    '[REDACTED_NAME]',
  ],
  [
    /\b(?:dob|date\s*of\s*birth)\s*[:=-]\s*\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}\b/gi,
    '[REDACTED_DOB]',
  ],
];

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Strips markup/control chars and redacts personal, financial, and credential patterns.
 * Safe for localStorage drafts, follow-up logs, gap reports, and exports.
 *
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function sanitizeAndRedactText(value, options = {}) {
  const plain = sanitizePlainText(value, { max: options.max ?? 2000, multiline: options.multiline ?? true });
  if (!plain) return '';
  let redacted = minimizeForExternal(plain);
  for (const [pattern, replacement] of SCHOLARSHIP_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted;
}

/**
 * Detects whether a text string contains patterns that look like sensitive personal data.
 * Does NOT return or echo the sensitive value itself — only category labels.
 *
 * @param {unknown} value
 * @returns {string[]}
 */
export function detectSensitiveCategories(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = new Set();
  const sample = value;

  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(sample)) findings.add('possible_aadhaar_or_12_digit_id');
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(sample)) findings.add('possible_pan');
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(sample)) findings.add('possible_ifsc');
  if (/\b(?:account|acct|a\/c|acc)\s*(?:no|number|num|#|:|=)?\s*\d{6,18}\b/i.test(sample) || /(?<!\d)\d{9,18}(?!\d)/.test(sample)) {
    findings.add('possible_bank_account_or_long_id');
  }
  if (/\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|mpin|password|passcode|pwd|cvv)\s*[:=#-]?\s*\S+/i.test(sample)) {
    findings.add('possible_credential');
  }
  if (/\b(?:[A-Z]{2}20\d{2}(?:2\d)?\d{6,12}|NSP[-_ ]?\d{4}[-_ ]?\d{4,10})\b/i.test(sample)) {
    findings.add('possible_application_id');
  }
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(sample)) findings.add('possible_email');
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(sample)) findings.add('possible_phone');
  if (/\b[A-Za-z0-9._-]{2,40}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b/i.test(sample)) {
    findings.add('possible_upi_id');
  }

  return Array.from(findings);
}

/**
 * Enforces HTTPS-only URLs without credentials. Rejects http:, javascript:, data:, etc.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function safeHttpsUrl(value) {
  const checked = safeHttpUrl(value);
  if (!checked) return '';
  try {
    const parsed = new URL(checked);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Strips query strings and fragments before displaying/sharing external links where desired.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function safeCleanShareUrl(value) {
  const httpsUrl = safeHttpsUrl(value);
  if (!httpsUrl) return '';
  return stripUrlForSharing(httpsUrl);
}

/**
 * OWASP formula-injection safe CSV cell escaping.
 * Prefixes cells starting with =, +, -, @, tab, or CR with a leading single quote.
 *
 * @param {unknown} rawValue
 * @returns {string}
 */
export function escapeCsvCell(rawValue) {
  const cleaned = sanitizeAndRedactText(rawValue === null || rawValue === undefined ? '' : String(rawValue), {
    max: 1000,
    multiline: false,
  });
  const neutralized = CSV_FORMULA_PREFIX.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
