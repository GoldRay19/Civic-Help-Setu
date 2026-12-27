/**
 * @file privacy.js
 * @description Privacy-by-design helpers for Unorganised Worker Scheme
 * Enrollment and Duplicate Profile Resolution (#6103).
 *
 * Reuses repository-wide sanitization and redaction utilities from
 * src/utils/safeContent.js and src/utils/dataMinimization.js.
 *
 * Never requests, accepts, or persists passwords, OTPs, full Aadhaar/UAN/PAN
 * numbers, bank credentials, IFSC, UPI IDs, or personal contact details.
 */

import {
  sanitizePlainText,
  safeHttpUrl,
  safeTelHref,
  safeMailtoHref,
} from '../../utils/safeContent.js';
import { minimizeForExternal } from '../../utils/dataMinimization.js';

export { sanitizePlainText, safeHttpUrl, safeTelHref, safeMailtoHref };

const PASSWORD_OR_OTP_PATTERN =
  /\b(?:password|passcode|passwd|pwd|otp|one[-\s]?time[-\s]?password|pin|mpin|cvv|secret(?:[_-\s]?key)?|auth(?:[_-\s]?token)?|session(?:[_-\s]?id)?)\s*[:=]\s*[^\s,;]+/gi;
const BARE_OTP_PATTERN =
  /\b(?:otp|pin|mpin|cvv)\s+(?:is|was)?\s*\d{4,8}\b/gi;
const UAN_LABELLED_PATTERN =
  /\b(?:uan|e[-\s]?shram(?:\s*(?:id|no\.?|number|card))?)\s*[:#-]?\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/gi;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const BANK_ACCOUNT_LABELLED_PATTERN =
  /\b(?:a\/c|acct|account(?:\s*no\.?|\s*number)?|bank(?:\s*no\.?|\s*number)?)\s*[:#-]?\s*\d{9,18}\b/gi;
const CARD_OR_LONG_NUM_PATTERN = /\b(?:\d{4}[\s-]){3}\d{4}\b|\b\d{13,19}\b/g;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|fbl|kotak)\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const VOTER_ID_PATTERN = /\b[A-Z]{3}\d{7}\b/gi;
const PASSPORT_PATTERN = /\b[A-PR-WY]\d{7}\b/gi;

const SENSITIVE_DETECTORS = Object.freeze([
  { category: 'credential', label: 'password, OTP, PIN, or secret token', pattern: PASSWORD_OR_OTP_PATTERN },
  { category: 'otp_value', label: 'OTP, MPIN, or CVV code', pattern: BARE_OTP_PATTERN },
  { category: 'uan', label: 'full 12-digit UAN / e-Shram number', pattern: UAN_LABELLED_PATTERN },
  { category: 'aadhaar', label: '12-digit identity / Aadhaar number', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: '12-digit identity or UAN number', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'bank_account', label: 'bank account number', pattern: BANK_ACCOUNT_LABELLED_PATTERN },
  { category: 'bank_card', label: 'payment card or long account number', pattern: CARD_OR_LONG_NUM_PATTERN },
  { category: 'ifsc', label: 'IFSC bank branch code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI ID', pattern: UPI_PATTERN },
  { category: 'pan', label: 'PAN number', pattern: PAN_PATTERN },
  { category: 'voter_id', label: 'Voter ID (EPIC) number', pattern: VOTER_ID_PATTERN },
  { category: 'passport', label: 'Passport number', pattern: PASSPORT_PATTERN },
  { category: 'email', label: 'email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'mobile / phone number', pattern: PHONE_PATTERN },
]);

/**
 * Checks whether free text contains prohibited credentials, full identity
 * numbers, bank details, or personal contact information.
 *
 * @param {unknown} input
 * @returns {{ blocked: boolean, categories: string[], labels: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) {
    return { blocked: false, categories: [], labels: [] };
  }
  const categories = [];
  const labels = [];
  for (const { category, label, pattern } of SENSITIVE_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
      labels.push(label);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories, labels };
}

/**
 * Deterministically redacts sensitive values from user-entered notes,
 * exports, drafts, and audit entries.
 *
 * @param {unknown} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  const sanitized = sanitizePlainText(input, { max: 3000, multiline: true });
  if (!sanitized) {
    return { text: '', redactionCount: 0, categories: [] };
  }

  let text = sanitized;
  let redactionCount = 0;
  const categories = new Set();

  const apply = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  apply(PASSWORD_OR_OTP_PATTERN, 'credential', '[REDACTED_CREDENTIAL]');
  apply(BARE_OTP_PATTERN, 'otp_value', '[REDACTED_OTP]');
  apply(UAN_LABELLED_PATTERN, 'uan', '[REDACTED_UAN]');
  apply(BANK_ACCOUNT_LABELLED_PATTERN, 'bank_account', '[REDACTED_BANK_ACCOUNT]');
  apply(IFSC_PATTERN, 'ifsc', '[REDACTED_IFSC]');
  apply(UPI_PATTERN, 'upi', '[REDACTED_UPI]');
  apply(EMAIL_PATTERN, 'email', '[REDACTED_EMAIL]');
  apply(CARD_OR_LONG_NUM_PATTERN, 'bank_card', '[REDACTED_CARD_OR_ACCOUNT]');
  apply(PHONE_PATTERN, 'phone', '[REDACTED_PHONE]');
  apply(AADHAAR_SPACED_PATTERN, 'aadhaar', '[REDACTED_ID]');
  apply(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', '[REDACTED_ID]');
  apply(PAN_PATTERN, 'pan', '[REDACTED_PAN]');
  apply(VOTER_ID_PATTERN, 'voter_id', '[REDACTED_ID]');
  apply(PASSPORT_PATTERN, 'passport', '[REDACTED_ID]');

  return {
    text: text.trim(),
    redactionCount,
    categories: Array.from(categories),
  };
}

/**
 * Strips any accidental full identifier down to at most the final 4
 * alphanumeric characters so users can compare entries safely.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeMaskedLastFour(value) {
  const raw = String(value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!raw) return '';
  return raw.slice(-4);
}

/**
 * Redacts arbitrary text before writing to logs, exports, or audit history.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function redactForLog(value) {
  const minimized = minimizeForExternal(String(value ?? ''));
  return redactSensitiveText(minimized).text;
}
