/**
 * Privacy, redaction, safe URL, and CSV-export safeguards for the
 * Integrated State Scholarship Lifecycle and Disbursement Reconciliation Navigator (#7270).
 *
 * Reuses repository-standard utilities (`dataMinimization.js` and `safeContent.js`)
 * and adds scholarship-specific redaction (bank account numbers, IFSC, UPI, OTPs,
 * NSP/state application IDs, PFMS/UTR transaction references, and roll/enrolment IDs).
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const SCHOLARSHIP_REDACTION_PATTERNS = [
  // OTP / verification codes
  [/\b(?:otp|one[-\s]?time\s*pass(?:word|code)?)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI VPAs
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, '[REDACTED_UPI]'],
  // Scholarship / PFMS / UTR / Token / Enrolment references
  [/\b(?:NSP|PFMS|DBT|UTR|SCH|APP|REF|TXN|TRN|ENROL(?:L)?)[-_/\s]?[A-Z0-9]{5,}\b/gi, '[REDACTED_APP_REF]'],
  // State portal application IDs starting with 2-letter state code + year + digits (e.g., MH20252600012345)
  [/\b(?:MH|KA|UP|WB|GJ|OD|BR|TS|RJ|TN|MP|DL|KL|AP)[0-9]{9,18}\b/gi, '[REDACTED_APP_REF]'],
  // Indian bank account numbers (9 to 18 digits)
  [/\b\d{9,18}\b/g, '[REDACTED_ACCOUNT]'],
  // Date of birth strings preceded by label
  [/\b(?:dob|date\s+of\s+birth)\s*[:=-]?\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi, '[REDACTED_DOB]'],
  // Address markers like H.No / Flat / House No
  [/\b(?:flat|house|h\.?\s*no\.?|plot)\s*(?:no\.?)?\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
];

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers,
 * and scholarship/bank reference numbers before storing locally or exporting.
 */
export function redactScholarshipText(input = '', options = {}) {
  const { max = 1000, multiline = true } = options;
  const plain = sanitizePlainText(input, { max, multiline });
  let out = minimizeForExternal(plain);
  for (const [pattern, replacement] of SCHOLARSHIP_REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Detects whether raw input likely contains sensitive personal or financial data
 * so the UI can warn the citizen before saving or copying text.
 */
export function detectSensitiveDataWarnings(input = '') {
  if (typeof input !== 'string' || !input.trim()) return [];
  const warnings = [];
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(input)) {
    warnings.push('Possible Aadhaar number detected — remove it before saving.');
  }
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(input)) {
    warnings.push('Possible PAN detected — remove it before saving.');
  }
  if (/\b\d{9,18}\b/.test(input) && !/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(input)) {
    warnings.push('Possible bank account or application ID number detected — will be redacted.');
  }
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(input)) {
    warnings.push('Possible IFSC code detected — will be redacted.');
  }
  if (/\b(?:otp|one[-\s]?time\s*pass)\s*[:=-]?\s*\d{4,8}\b/i.test(input)) {
    warnings.push('Possible OTP detected — never store or share OTPs.');
  }
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(input)) {
    warnings.push('Email address detected — will be redacted in exports.');
  }
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(input)) {
    warnings.push('Phone number detected — will be redacted in exports.');
  }
  return warnings;
}

/**
 * Returns a validated HTTPS URL string or '' (rejects http:, javascript:, data:, etc.).
 */
export function safeOfficialHttpsUrl(value) {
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
 * Escapes CSV cell values and neutralizes spreadsheet formula injection
 * (=, +, -, @, leading tab/CR) for safe citizen downloads.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}
