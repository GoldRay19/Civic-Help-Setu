/**
 * @file privacy.js
 * @description Privacy, data-minimization, XSS-safe rendering, HTTPS official URL
 * sanitization, and OWASP CWE-1236 formula-safe CSV escaping helpers for the
 * Informal Worker e-Shram Profile Correction and Benefit Discovery hub (#7298).
 *
 * Reuses shared helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { isValidOfficialUrl } from './schema.js';

const DISALLOWED_KEYS = new Set([
  'aadhaar',
  'aadhar',
  'vid',
  'uan',
  'eshramuan',
  'pan',
  'epic',
  'voterid',
  'passport',
  'password',
  'passcode',
  'otp',
  'pin',
  'mpin',
  'cvv',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'rationcardnumber',
  'biometric',
  'fingerprint',
  'iris',
  'fileupload',
  'filedata',
  'attachment',
  'documentblob',
  'token',
  'secret',
  'authorization',
]);

const SENSITIVE_PATTERNS = [
  ['OTP / PIN / password', /\b(?:otp|pin|mpin|passcode|password|cvv)\s*[:=-]?\s*[A-Za-z0-9]{3,16}\b/gi],
  ['UPI ID', /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi],
  ['IFSC code', /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi],
  ['Bank account number', /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi],
  ['e-Shram UAN / Aadhaar / VID digits', /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g],
  ['Long numeric ID / bank digits', /\b\d{9,18}\b/g],
  ['PAN number', /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi],
  ['Voter ID (EPIC)', /\b[A-Z]{3}[0-9]{7}\b/gi],
  ['Portal / grievance reference ID', /\b(?:SRV|GRV|TKN|ESH|GMS|BOCW|CPGRAMS|RTI|UTR|CLM|REG|APP|UAN)[-/#: ]+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,20}\b/gi],
  ['Indian mobile number', /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g],
  ['Email address', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
  ['GPS coordinates', /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g],
  ['Personal name or DOB label', /\b(?:name|my name is|dob|date of birth|father'?s? name|mother'?s? name|husband'?s? name)\s*[:=-]\s*[^\n,;]{2,40}/gi],
];

/**
 * Detects sensitive pattern categories present in text WITHOUT echoing the matched values.
 */
export function detectSensitiveCategories(input = '') {
  const text = typeof input === 'string' ? input : '';
  if (!text) return [];
  const found = [];
  for (const [label, regex] of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(text)) {
      found.push(label);
    }
  }
  return found;
}

/**
 * Redacts personal identifiers, secrets, e-Shram UAN/Aadhaar, bank/UPI details,
 * and portal reference numbers. Always safe to display or store locally.
 */
export function redactForCitizenHub(input = '', { max = 1200, multiline = true } = {}) {
  const sanitized = sanitizePlainText(input, { max, multiline });
  let out = minimizeForExternal(sanitized);
  for (const [label, regex] of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    out = out.replace(regex, `[REDACTED_${label.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}]`);
  }
  return out;
}

/**
 * Recursively strips disallowed sensitive or file-upload keys and redacts string values.
 */
export function stripDisallowedFields(value, depth = 0) {
  if (depth > 6) return null;
  if (typeof value === 'string') return redactForCitizenHub(value);
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDisallowedFields(item, depth + 1));
  }
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (DISALLOWED_KEYS.has(normalizedKey)) continue;
    clean[key] = stripDisallowedFields(item, depth + 1);
  }
  return clean;
}

/**
 * Validates and normalizes an official HTTPS authority URL for anchor hrefs.
 * Returns '' if not allowlisted, non-HTTPS, or malformed.
 */
export function safeOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return '';
  const basic = safeHttpUrl(url);
  if (!basic || !basic.startsWith('https://')) return '';
  if (!isValidOfficialUrl(basic)) return '';
  return stripUrlForSharing(basic) || basic;
}

/**
 * Escapes a single CSV cell per OWASP CWE-1236 to prevent spreadsheet formula injection.
 * Neutralizes cells starting with =, +, -, @, tab, or carriage return.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : redactForCitizenHub(String(value), { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = neutralized.replaceAll('"', '""');
  return `"${escaped}"`;
}

/**
 * Builds a complete formula-safe CSV string from header keys and row objects.
 */
export function buildSafeCsv(columns, rows) {
  const header = columns.map((col) => escapeCsvCell(col.label)).join(',');
  const body = (Array.isArray(rows) ? rows : []).map((row) =>
    columns.map((col) => escapeCsvCell(row[col.key])).join(',')
  );
  return [header, ...body].join('\n');
}
