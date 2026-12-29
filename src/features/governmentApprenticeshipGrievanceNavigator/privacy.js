/**
 * @file privacy.js
 * @description Privacy, data-minimization, XSS-safe text handling, and
 * OWASP CWE-1236 formula-safe CSV escaping helpers for Issue #7300.
 * Reuses src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const DISALLOWED_KEYS = new Set([
  'aadhaar',
  'aadhar',
  'vid',
  'pan',
  'password',
  'otp',
  'pin',
  'cvv',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'biometric',
  'fingerprint',
  'fileupload',
  'attachment',
  'filedata',
  'contractnumber',
  'token',
  'secret',
  'authorization',
]);

const EXTRA_SENSITIVE_PATTERNS = [
  ['UPI ID', /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi],
  ['IFSC code', /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi],
  ['Bank account number', /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi],
  ['OTP / PIN / password', /\b(?:otp|pin|passcode|password|mpin)\s*[:=-]?\s*\d{3,10}\b/gi],
  ['Apprenticeship / portal reference ID', /\b(?:NAPS|NATS|CPGRAMS|RTI|PRN|ENR|CNTR|DBT|UTR|CHALLAN|FIR|APP)[-/#: ]+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,20}\b/gi],
  ['Aadhaar / VID digits', /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g],
  ['PAN number', /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi],
  ['Phone number', /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g],
  ['Email address', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
  ['Personal name or DOB label', /\b(?:name|my name is|dob|date of birth|father'?s? name|mother'?s? name)\s*[:=-]\s*[^\n,;]{2,40}/gi],
];

const EXTRA_REDACTION_RULES = [
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCOUNT]'],
  [/\b(?:otp|pin|passcode|password|mpin)\s*[:=-]?\s*[^\s,;]{3,20}/gi, '[REDACTED_CREDENTIAL]'],
  [/\b(?:NAPS|NATS|CPGRAMS|RTI|PRN|ENR|CNTR|DBT|UTR|CHALLAN|FIR|APP)[-/#: ]+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,20}\b/gi, '[REDACTED_REF]'],
  [/\b(?:name|my name is|dob|date of birth|father'?s? name|mother'?s? name)\s*[:=-]\s*[^\n,;]{2,40}/gi, '[REDACTED_IDENTITY]'],
];

/**
 * Returns detected sensitive-data category labels WITHOUT echoing the raw input.
 */
export function detectSensitiveInput(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const found = [];
  for (const [label, pattern] of EXTRA_SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    if (regex.test(text)) {
      found.push(label);
    }
  }
  return found;
}

/**
 * Strips HTML/script markup and redacts personal identifiers and secrets.
 */
export function redactFreeText(text, { max = 1200, multiline = true } = {}) {
  let clean = sanitizePlainText(text ?? '', { max, multiline });
  clean = minimizeForExternal(clean);
  for (const [regex, replacement] of EXTRA_REDACTION_RULES) {
    clean = clean.replace(new RegExp(regex.source, regex.flags), replacement);
  }
  return clean.trim().slice(0, max);
}

/**
 * Recursively strips disallowed keys (uploads, credentials, biometric IDs)
 * and redacts string values before local persistence or export.
 */
export function sanitizePayload(value, depth = 0) {
  if (typeof value === 'string') return redactFreeText(value, { max: 2000 });
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 6) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) return value.map((item) => sanitizePayload(item, depth + 1));
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
    if (DISALLOWED_KEYS.has(normalizedKey)) continue;
    out[key] = sanitizePayload(val, depth + 1);
  }
  return out;
}

/**
 * Ensures an external link is safe HTTPS and strips query/fragment strings.
 */
export function sanitizeExportUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe || !safe.startsWith('https://')) return '';
  return stripUrlForSharing(safe);
}

/**
 * OWASP CWE-1236 formula-safe CSV cell escaping.
 */
export function escapeCsvCell(value) {
  const raw = sanitizePlainText(value === null || value === undefined ? '' : String(value), {
    max: 1500,
    multiline: false,
  });
  const redacted = redactFreeText(raw, { max: 1500, multiline: false });
  const trimmedLeading = redacted.replace(/^\s+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(redacted) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safeText = needsPrefix ? `'${redacted}` : redacted;
  return `"${safeText.replace(/"/g, '""')}"`;
}
