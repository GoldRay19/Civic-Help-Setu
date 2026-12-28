/**
 * @file privacy.js
 * @description Privacy-conscious sanitization and redaction helpers for user-entered
 * notes and references in the Solid Waste Plant & Legacy Waste Monitor (#6477).
 *
 * Reuses repository-wide helpers from dataMinimization.js and safeContent.js,
 * plus SWM-specific redaction for OTPs, bank/IFSC/UPI values, vehicle plates,
 * RTI/grievance/application references, and fine-grained GPS coordinates.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl as baseSafeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // RTI / complaint / municipal reference IDs beyond base SRV/GRV/TKN
  [/\b(?:RTI|SWM|CMP|APP|ACK|CPG|NGT|REF|ULB)[/-]?(?:20\d{2}[/-]?)?[A-Z0-9-]{4,}\b/gi, '[REDACTED_REF]'],
  // Indian vehicle registration numbers (e.g., MH12AB1234, DL-01-CA-1234)
  [/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // IFSC codes (e.g., SBIN0001234)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (e.g., name@upi, user@okicici)
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, '[REDACTED_UPI]'],
  // OTP mentions with 4-8 digits
  [/\b(?:otp|one[- ]?time[- ]?password|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account style 10-18 digit sequences
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
];

/**
 * Strips markup/control chars and redacts personal identifiers, secrets,
 * coordinates, vehicle plates, OTPs, bank/UPI values, and tracking reference IDs.
 *
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function redactSwmInput(value, { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: Math.max(max * 2, 2000), multiline });
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out.trim().slice(0, max);
}

/**
 * Returns true when redaction altered the sanitized user text (indicating
 * sensitive details or reference identifiers were stripped).
 *
 * @param {unknown} rawValue
 * @returns {boolean}
 */
export function containsSensitiveReference(rawValue) {
  const plain = sanitizePlainText(rawValue, { max: 2000, multiline: true });
  if (!plain) return false;
  return redactSwmInput(plain, { max: 2000, multiline: true }) !== plain;
}

/**
 * Allows only safe http/https URLs with no embedded credentials.
 * @param {unknown} value
 * @returns {string}
 */
export function safeHttpUrl(value) {
  return baseSafeHttpUrl(value);
}
