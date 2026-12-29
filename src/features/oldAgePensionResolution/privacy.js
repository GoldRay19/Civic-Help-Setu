/**
 * @file privacy.js
 * @description Privacy-minimization, redaction, HTTPS URL validation, and safe
 * export helpers for the Old Age Pension Life Certificate and Payment Failure
 * Resolution guide (#7293). Reuses shared repo utilities.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / PIN / MPIN / CVV / password mentions
  [/\b(?:otp|pin|mpin|cvv|passcode|password)\s*(?:is|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  // VID (16 digits, optional grouping)
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_VID]'],
  // Bank account numbers (9 to 18 contiguous digits)
  [/\b\d{9,18}\b/g, '[REDACTED_ACCOUNT]'],
  // IFSC codes (e.g., SBIN0001234)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (name@bank)
  [/\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g, '[REDACTED_UPI]'],
  // Pension / PPO / PRAN / DLC / grievance acknowledgement references
  [/\b(?:PPO|PRAN|DLC|SPARSH|PFMS|CPENGRAMS|CPGRAMS|EPFIGMS|RBI|CMS|ACK)[-/:\s#]*[A-Z0-9-]{4,}\b/gi, '[REDACTED_REF]'],
  // Explicit biometric claim snippets
  [/\b(?:fingerprint|iris|face\s*scan|biometric\s*(?:template|hash|image))\s*(?:data|file|id|code)?\s*[:=]?\s*[A-Za-z0-9+/=_-]{6,}/gi, '[REDACTED_BIOMETRIC]'],
];

const SENSITIVE_FIELD_LABELS = [
  { pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, label: 'Aadhaar VID' },
  { pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, label: 'Aadhaar number' },
  { pattern: /\b(?:otp|pin|mpin|passcode|password)\s*(?:is|:|=|-)?\s*\d{3,8}\b/i, label: 'OTP/PIN/password' },
  { pattern: /\b\d{9,18}\b/, label: 'bank account number' },
  { pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i, label: 'IFSC code' },
  { pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, label: 'email address' },
  { pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/, label: 'phone number' },
  { pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i, label: 'PAN' },
];

/**
 * Detects whether text likely contains sensitive personal or financial data.
 *
 * @param {unknown} text
 * @returns {string[]} human-readable category labels detected
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const hits = [];
  for (const { pattern, label } of SENSITIVE_FIELD_LABELS) {
    if (pattern.test(text)) hits.push(label);
  }
  return Array.from(new Set(hits));
}

/**
 * Sanitizes and redacts free text before storing locally or exporting.
 *
 * @param {unknown} text
 * @param {object} [options]
 * @param {number} [options.max=1000]
 * @param {boolean} [options.multiline=true]
 * @returns {string}
 */
export function redactSafeText(text, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(text, { max, multiline });
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const [regex, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    out = out.replace(regex, replacement);
  }
  return out;
}

/**
 * Validates that a link is an absolute HTTPS URL without embedded credentials.
 *
 * @param {unknown} value
 * @returns {string} normalized HTTPS URL or ''
 */
export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes safely.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const raw = redactSafeText(value, { max: 1000, multiline: false });
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}
