/**
 * @file privacy.js
 * @description Privacy-by-design helpers for Issue #7500 — Apprenticeship
 * workplace safety complaint and authority navigator.
 *
 * Reuses repository utilities in `src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`. Never requests credentials, IDs, or file uploads,
 * and strips/redacts unnecessary sensitive case details before local storage
 * or summary export.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Keys that must never be stored, exported, or echoed by this feature.
 */
export const DISALLOWED_KEYS = new Set([
  'aadhaar',
  'aadhar',
  'pan',
  'mobile',
  'phone',
  'phonenumber',
  'email',
  'otp',
  'pin',
  'mpin',
  'cvv',
  'password',
  'passcode',
  'token',
  'accesstoken',
  'refreshtoken',
  'apikey',
  'secret',
  'authorization',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'upiid',
  'uan',
  'esicnumber',
  'esicid',
  'contractid',
  'contractnumber',
  'registrationnumber',
  'candidatecode',
  'napsid',
  'natsid',
  'rollnumber',
  'establishmentcode',
  'grievanceid',
  'complaintid',
  'acknowledgementnumber',
  'biometric',
  'fingerprint',
  'photo',
  'video',
  'audio',
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'medicalreport',
  'prescription',
  'idcard',
  'certificate',
  'resume',
  'gps',
  'latitude',
  'longitude',
  'streetaddress',
  'homeaddress',
  'fullname',
  'candidatename',
  'apprenticename',
  'supervisorname',
  'accusedname',
  'employername',
  'witnessname',
]);

const EXTRA_SENSITIVE_PATTERNS = [
  // Bank account numbers (11-18 digits)
  { re: /\b\d{11,18}\b/g, label: '[REDACTED_NUMBER]' },
  // IFSC code (e.g., SBIN0001234)
  { re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, label: '[REDACTED_IFSC]' },
  // UPI IDs
  { re: /\b[A-Za-z0-9._-]{3,}@(?:ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi)\b/gi, label: '[REDACTED_UPI]' },
  // Apprenticeship contract/candidate code style (CN..., NAPS-..., NATS-..., APPR-..., ESIC..., UAN...) requiring at least one digit
  { re: /\b(?:CN|NAPS|NATS|APPR|ESIC|UAN)[-_/]?(?=[A-Z0-9]*\d)[A-Z0-9]{6,}\b/gi, label: '[REDACTED_APPR_ID]' },
  // Credentials / OTP / PIN mentions
  { re: /\b(?:otp|pin|mpin|cvv|passcode|password|pwd)\s*[:=#-]?\s*[A-Za-z0-9!@#$%^&*_-]{3,20}\b/gi, label: '[REDACTED_CREDENTIAL]' },
  // Labeled personal names
  {
    re: /\b(?:my\s+name\s+is|name|supervisor|manager|accused|witness|employer|reported\s+by)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    label: '[REDACTED_NAME]',
  },
];

/**
 * Normalizes a key name for disallowed-key matching.
 */
function normalizeKey(key) {
  return String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Recursively strips disallowed sensitive, credential, and upload keys.
 */
export function stripDisallowedKeys(input, depth = 0) {
  if (depth > 6) return null;
  if (Array.isArray(input)) {
    return input.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  if (!input || typeof input !== 'object') {
    return input;
  }
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (DISALLOWED_KEYS.has(normalizeKey(key))) {
      continue;
    }
    out[key] = stripDisallowedKeys(value, depth + 1);
  }
  return out;
}

/**
 * Checks whether free text contains patterns that look like sensitive personal data,
 * credentials, or case-identifying numbers.
 */
export function detectSensitivePatterns(text = '') {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, findings: [] };
  }
  const findings = [];
  const checks = [
    { type: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
    { type: 'phone', re: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
    { type: 'aadhaar_or_long_id', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
    { type: 'pan', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
    { type: 'ifsc', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
    { type: 'upi', re: /\b[A-Za-z0-9._-]{3,}@(?:ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi)\b/i },
    { type: 'bank_account', re: /\b\d{11,18}\b/ },
    { type: 'apprenticeship_id', re: /\b(?:CN|NAPS|NATS|APPR|ESIC|UAN)[-_/]?(?=[A-Z0-9]*\d)[A-Z0-9]{6,}\b/i },
    { type: 'credential_or_otp', re: /\b(?:otp|pin|mpin|cvv|passcode|password|pwd)\s*[:=#-]?\s*[A-Za-z0-9!@#$%^&*_-]{3,20}\b/i },
    { type: 'secret_token', re: /\b(?:eyJ[A-Za-z0-9_-]{6,}|Bearer\s+\S+|sk_[A-Za-z0-9_-]+)\b/ },
    { type: 'coordinates', re: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/ },
    { type: 'reference_id', re: /\b(?:SRV|GRV|TKN)-[A-Z0-9-]{4,}\b/i },
    {
      type: 'personal_name',
      re: /\b(?:my\s+name\s+is|name|supervisor|manager|accused|witness|employer|reported\s+by)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/,
    },
  ];

  for (const { type, re } of checks) {
    if (re.test(text)) findings.push(type);
  }
  return {
    hasSensitive: findings.length > 0,
    findings,
  };
}

/**
 * Redacts PII, secrets, credentials, and case-identifying numbers from free text,
 * and removes HTML/control characters as defence-in-depth.
 */
export function redactSensitiveText(input = '', { max = 800, multiline = true } = {}) {
  const plain = sanitizePlainText(input, { max: Math.max(max * 2, 1600), multiline });
  if (!plain) return '';
  let out = minimizeForExternal(plain);
  for (const { re, label } of EXTRA_SENSITIVE_PATTERNS) {
    out = out.replace(re, label);
  }
  return out.slice(0, max).trim();
}

/**
 * Validates and normalizes an official HTTPS URL; strips query strings and fragments.
 * Rejects http:, javascript:, data:, embedded credentials, and non-URLs.
 */
export function safeOfficialHttpsUrl(rawUrl) {
  const checked = safeHttpUrl(rawUrl);
  if (!checked) return '';
  if (!checked.startsWith('https://')) return '';
  return stripUrlForSharing(checked);
}

/**
 * Protects CSV cell values against spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const text = redactSensitiveText(String(value ?? ''), { max: 500, multiline: false });
  const formulaPrefixed = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${formulaPrefixed.replace(/"/g, '""')}"`;
}

/**
 * Scans an object serialized as JSON to confirm zero sensitive patterns remain.
 */
export function auditExportSafety(payload) {
  const stripped = stripDisallowedKeys(payload);
  let serialized = '';
  try {
    serialized = JSON.stringify(stripped);
  } catch {
    return { safe: false, findings: ['serialization_error'], removedDisallowedKeys: false };
  }
  const { hasSensitive, findings } = detectSensitivePatterns(serialized);
  const originalLen = (() => {
    try {
      return JSON.stringify(payload).length;
    } catch {
      return serialized.length;
    }
  })();

  return {
    safe: !hasSensitive && originalLen === serialized.length,
    findings,
    removedDisallowedKeys: originalLen !== serialized.length,
  };
}
