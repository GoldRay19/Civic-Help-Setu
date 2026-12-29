/**
 * @file privacy.js
 * @description Data-minimization, redaction, HTTPS URL guarding, and CSV formula
 * injection protection for the Rental Housing Deposit Dispute Guide (#7312).
 * Reuses repository helpers in src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / PIN mentions
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (e.g., name@okaxis, 9876543210@ybl)
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 digits standalone)
  [/(?<!\d)\d{9,18}(?!\d)/g, '[REDACTED_ACCOUNT]'],
  // House / flat / door / plot numbers to avoid storing residential street PII
  // Require an explicit label marker (no./#/:) or a token containing a digit so
  // ordinary phrases like "Door lock issue" or "Flat fee" remain readable.
  [
    /\b(?:flat|house|door|plot|unit|apt|apartment|h\.?\s*no\.?)\s*(?:(?:no\.?|#|:)\s*[A-Za-z0-9/-]{1,12}|(?=[A-Za-z0-9/-]*\d)[A-Za-z0-9/-]{1,12})\b/gi,
    '[REDACTED_UNIT]',
  ],
  // Case, agreement, rent-authority, RTI, or legal-aid reference IDs
  [
    /\b(?:RA|RC|RT|DLSA|SLSA|LAL|RTI|LEASE|AGR|LNL|CASE|CN)[-/\s]?[A-Z0-9]{2,}(?:[-/][A-Z0-9]{2,}){0,3}\b/gi,
    '[REDACTED_REF]',
  ],
];

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers, bank details,
 * unit numbers, and formal case/agreement reference IDs.
 *
 * @param {unknown} input
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function redactHousingText(input, { max = 2000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(input, { max, multiline });
  if (!cleaned) return '';
  let text = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

/**
 * Validates that a URL uses HTTPS strictly (rejects http:, javascript:, data:, etc.)
 * and has no embedded credentials.
 *
 * @param {unknown} url
 * @returns {string}
 */
export function safeHttpsUrl(url) {
  const normalized = safeHttpUrl(url);
  if (!normalized) return '';
  return /^https:\/\//i.test(normalized) ? normalized : '';
}

/**
 * Escapes a value for safe CSV export and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, carriage return).
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const safeStr = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeStr.replace(/"/g, '""')}"`;
}

/**
 * Checks whether a text string appears to contain personal identifiers that will be redacted.
 *
 * @param {unknown} input
 * @returns {boolean}
 */
export function containsSensitiveIdentifier(input) {
  const cleaned = sanitizePlainText(input);
  if (!cleaned) return false;
  return redactHousingText(cleaned) !== cleaned;
}
