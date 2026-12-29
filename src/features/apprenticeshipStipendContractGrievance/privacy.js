/**
 * @file privacy.js
 * @description Data-minimization, sensitive-key stripping, PII/secret redaction,
 * URL query/fragment stripping, and CSV formula-injection protection for:
 * Issue #6941 — Apprenticeship Stipend Non-Payment and Contract Grievance Workflow.
 *
 * Reuses repository helpers in `src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_KEYS = new Set([
  'aadhaar',
  'aadhar',
  'pan',
  'mobile',
  'phone',
  'email',
  'otp',
  'pin',
  'cvv',
  'password',
  'passcode',
  'token',
  'secret',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'upiid',
  'contractid',
  'contractnumber',
  'registrationnumber',
  'rollnumber',
  'enrolmentnumber',
  'establishmentid',
  'uan',
  'esic',
  'biometric',
  'fingerprint',
  'photo',
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'resume',
  'certificate',
  'idcard',
  'address',
  'fullname',
  'candidatename',
  'studentname',
  'employername',
  'mentorname',
  'complaintid',
  'grievanceid',
  'cpgramsid',
  'firnumber',
  'latitude',
  'longitude',
  'coordinates',
]);

const DOMAIN_REDACTION_PATTERNS = [
  // OTP / PIN / CVV labeled values
  [/\b(?:otp|pin|cvv|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_SECRET]'],
  // IFSC codes (e.g. SBIN0001234)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // Bank account numbers labeled explicitly
  [/\b(?:a\/c|acct|account|bank)\s*(?:no\.?|number|#|:|-)?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCOUNT]'],
  // UPI handles (e.g. name@okaxis)
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl)\b/gi, '[REDACTED_UPI]'],
  // Apprenticeship contract / NAPS / NATS / CPGRAMS / FIR reference strings
  [/\b(?:CN|NAPS|NATS|CPG|CPGRAMS|DOEMP|MSDE|DGT|BOAT|BOPT|DVET|FIR)[-/]?[A-Z0-9]{4,}(?:[-/][A-Z0-9]{2,})*\b/gi, '[REDACTED_APP_REF]'],
  // Establishment code patterns like E01234567890
  [/\bE\d{10,14}\b/g, '[REDACTED_EST_ID]'],
  // Labeled personal names
  [/\b(?:my name is|name|candidate|apprentice|student|complainant|mentor|hr contact|supervisor)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\b/gi, '[REDACTED_NAME]'],
];

const SENSITIVE_DETECTION_PATTERNS = [
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/,
  /\b(?:otp|pin|cvv|passcode)\s*[:=#-]?\s*\d{4,8}\b/i,
  /\b(?:a\/c|acct|account|bank)\s*(?:no\.?|number|#|:|-)?\s*\d{9,18}\b/i,
  /\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl)\b/i,
  /\b(?:CN|NAPS|NATS|CPG|CPGRAMS|DOEMP|MSDE|DGT|BOAT|BOPT|DVET|FIR)[-/]?[A-Z0-9]{4,}(?:[-/][A-Z0-9]{2,})*\b/i,
  /\b(?:SRV|GRV|TKN)-[A-Z0-9-]{4,}\b/i,
  /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/i,
  /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/,
  /\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|secret|password)\s*[:=]\s*["']?[^\s"',;&]+/i,
  /\b(?:my name is|name|candidate|apprentice|student|complainant|mentor|hr contact|supervisor)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\b/i,
];

function normalizeKey(key) {
  return String(key).toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Recursively strips disallowed upload/credential/biometric/ID keys.
 */
export function stripDisallowedKeys(value, depth = 0) {
  if (depth >= 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  if (typeof value !== 'object') return value;
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    if (DISALLOWED_KEYS.has(normalizeKey(key))) continue;
    clean[key] = stripDisallowedKeys(item, depth + 1);
  }
  return clean;
}

/**
 * Sanitizes plain text and redacts secrets + general/domain PII.
 */
export function redactSensitiveText(text = '', { max = 2000 } = {}) {
  if (text === null || text === undefined) return '';
  let out = sanitizePlainText(String(text), { max });
  out = minimizeForExternal(out);
  for (const [pattern, replacement] of DOMAIN_REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Returns true if input appears to contain personal data, credentials,
 * financial details, or case/contract identifiers. Never echoes matched values.
 */
export function containsSensitiveData(text = '') {
  if (typeof text !== 'string' || !text.trim()) return false;
  return SENSITIVE_DETECTION_PATTERNS.some((re) => re.test(text));
}

/**
 * Returns a clean origin+pathname URL without query string or fragment.
 */
export function stripSensitiveUrlParts(url = '') {
  return stripUrlForSharing(url);
}

/**
 * Defends spreadsheet exports against CSV formula injection (CWE-1236).
 */
export function neutralizeCsvCell(value = '') {
  const str = sanitizePlainText(String(value ?? ''), { multiline: false, max: 500 });
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
