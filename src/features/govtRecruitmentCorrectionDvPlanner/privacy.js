/**
 * @file privacy.js
 * @description Data-minimization, redaction, disallowed-key stripping, URL
 * sanitization, and CSV formula-injection neutralization helpers for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 *
 * Reuses repository-standard helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js so nothing sensitive ever reaches storage or exports.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

export const DISALLOWED_KEYS = new Set([
  'aadhaar',
  'aadhaarnumber',
  'pan',
  'pannumber',
  'phone',
  'mobile',
  'mobilenumber',
  'email',
  'otp',
  'pin',
  'cvv',
  'password',
  'passcode',
  'token',
  'secret',
  'authorization',
  'cookie',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'rollnumber',
  'rollno',
  'registrationnumber',
  'regno',
  'applicationnumber',
  'applicationid',
  'otrid',
  'otrnumber',
  'hallticket',
  'admitcardnumber',
  'dob',
  'dateofbirth',
  'biometric',
  'fingerprint',
  'photo',
  'signature',
  'file',
  'files',
  'upload',
  'attachment',
  'attachments',
  'fathername',
  'mothername',
  'candidatename',
  'fullname',
  'homeaddress',
  'coordinates',
]);

const EXTRA_SENSITIVE_PATTERNS = [
  // Recruitment roll / registration / OTR / acknowledgement / CPGRAMS / RTI refs
  // Requires at least one digit so plain prose like "DV checklist" or "app portal" is never falsely redacted.
  [
    /\b(?:OTR|ROLL|REG|APP|ADV|DV|CPGRAMS|PGPORTAL|RTI|ACK|CAND)[-/_\s#:]?(?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{3,}\b/gi,
    '[REDACTED_APP_REF]',
  ],
  // Bank IFSC: 4 letters + 0 + 6 alphanumeric
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI IDs (e.g., name@okaxis)
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, '[REDACTED_UPI]'],
  // Bank account numbers (9-18 consecutive digits)
  [/(?<![\d])\d{9,18}(?![\d])/g, '[REDACTED_ACCOUNT]'],
  // Labeled OTP / PIN / CVV / password values
  [/\b(?:otp|pin|cvv|passcode|password|pwd)\s*[:=-]?\s*["']?[A-Za-z0-9@#$%^&*_-]{3,16}["']?/gi, '[REDACTED_CREDENTIAL]'],
  // Labeled Dates of Birth
  [
    /\b(?:dob|date\s+of\s+birth|d\.o\.b\.?)\s*[:=-]\s*(?:\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})/gi,
    '[REDACTED_DOB]',
  ],
  // Labeled personal names (candidate / applicant / father / mother)
  [
    /\b(?:candidate|applicant|father|mother|guardian|name)\s*(?:name)?\s*[:=-]\s*[A-Za-z][A-Za-z.\s]{1,50}(?=[,.;\n]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const DETECTION_PATTERNS = [
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
  /\b[A-Z]{3}[0-9]{7}\b/i,
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  /(?<![\d])\d{9,18}(?![\d])/,
  /\b(?:OTR|ROLL|REG|APP|ADV|DV|CPGRAMS|PGPORTAL|RTI|ACK|CAND)[-/_\s#:]?(?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{3,}\b/i,
  /\b(?:otp|pin|cvv|passcode|password|pwd)\s*[:=-]?\s*["']?[A-Za-z0-9@#$%^&*_-]{3,16}/i,
  /\b(?:dob|date\s+of\s+birth|d\.o\.b\.?)\s*[:=-]\s*(?:\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})/i,
  /\b(?:candidate|applicant|father|mother|guardian|name)\s*(?:name)?\s*[:=-]\s*[A-Za-z]/i,
  /\beyJ[A-Za-z0-9_-]{6,}/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/i,
  /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
];

export function redactSensitiveText(input = '') {
  if (input === null || input === undefined) return '';
  let text = sanitizePlainText(String(input), { max: 4000, multiline: true });
  text = minimizeForExternal(text);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

export function containsSensitiveData(input = '') {
  if (typeof input !== 'string' || !input.trim()) return false;
  return DETECTION_PATTERNS.some((pattern) => pattern.test(input));
}

export function stripDisallowedKeys(value, depth = 0) {
  if (depth > 6) return Array.isArray(value) ? [] : {};
  if (typeof value === 'string') return redactSensitiveText(value);
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (DISALLOWED_KEYS.has(normalizedKey)) continue;
    clean[key] = stripDisallowedKeys(item, depth + 1);
  }
  return clean;
}

export function sanitizeExportUrl(url = '') {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and quotes CSV cells.
 */
export function csvSafeCell(value = '') {
  const raw = redactSensitiveText(String(value ?? '')).replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
