/**
 * Privacy minimization, redaction, HTTPS-only URL gating, and CSV-injection
 * protection for the Road Accident Victim Emergency Support and Compensation
 * Navigator (#7288).
 *
 * Reuses repository helpers in src/utils/dataMinimization.js and
 * src/utils/safeContent.js so redaction rules stay centralized.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // Driving Licence numbers (e.g., MH1220110012345 or DL-0420110149646)
  [/\b[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{7}\b/gi, '[REDACTED_DL]'],
  // Indian vehicle registration plates (e.g., MH 12 AB 1234, DL-01-CA-9999)
  [/\b[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{4}\b/gi, '[REDACTED_VEHICLE_NO]'],
  // IFSC codes (e.g., SBIN0001234)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (name@bank)
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, '[REDACTED_UPI]'],
  // Bank account / policy / FIR / MLC / TMS / eDAR numbers with labels
  [
    /\b(?:fir|mlc|edar|tms|dar|claim|policy|account|acct|a\/c|otp|pin|uhid|abha)\s*(?:no\.?|number|id|#|:)?\s*[:=-]?\s*[A-Z0-9/-]{4,24}\b/gi,
    '[REDACTED_CASE_ID]',
  ],
  // Standalone long numeric runs (9–18 digits: bank accounts, phone variants, IDs)
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
];

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers,
 * vehicle numbers, driving licences, bank/IFSC/UPI, and FIR/MLC/TMS/eDAR IDs.
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function redactSensitiveText(value, { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, label] of EXTRA_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, label);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Returns true if the input appears to contain sensitive personal, vehicle,
 * financial, or case-number identifiers that should not be entered here.
 * @param {unknown} value
 * @returns {boolean}
 */
export function containsSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  return redactSensitiveText(cleaned, { max: 2000, multiline: true }) !== cleaned;
}

/**
 * Strict HTTPS-only URL sanitizer for official source links.
 * Rejects http:, javascript:, data:, file:, embedded credentials, and control chars.
 * @param {unknown} value
 * @returns {string}
 */
export function safeOfficialHttpsUrl(value) {
  const checked = safeHttpUrl(value);
  if (!checked || !checked.startsWith('https://')) return '';
  return checked;
}

/**
 * Builds a validated tel: href for verified short emergency helplines.
 * @param {unknown} value
 * @returns {string}
 */
export function safeHelplineHref(value) {
  return safeTelHref(value);
}

/**
 * Prevents spreadsheet formula injection when exporting plain-text checklists.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const text = sanitizePlainText(value, { max: 1000, multiline: false });
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
