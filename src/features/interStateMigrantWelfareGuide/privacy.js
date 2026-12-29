/**
 * @file privacy.js
 * @description Data-minimization, upload/ID stripping, sensitive-content redaction,
 * HTTPS URL enforcement, and CSV formula-injection protection (#7272).
 *
 * Reuses src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'document',
  'documents',
  'scan',
  'scans',
  'aadhaar',
  'aadhaarNumber',
  'aadhaarCopy',
  'uanNumber',
  'eshramNumber',
  'rationCardNumber',
  'bocwId',
  'panNumber',
  'bankAccount',
  'ifsc',
  'passbook',
  'photo',
  'image',
  'selfie',
  'biometric',
  'fingerprint',
  'iris',
  'otp',
  'pin',
  'password',
  'cvv',
]);

const EXTRA_SENSITIVE_RULES = Object.freeze([
  {
    label: 'BENEFIT_ID',
    re: /\b(?:uan|e-?shram|epfo|esic|bocw|upbocw|mbocwwb|dbocwwb|kbocwwb|bbocwwb|ration\s*(?:card|no|number)|nfsa\s*(?:id|no)|pm-?jay\s*(?:id|card)|abha|hhid)\s*[:#=-]?\s*[A-Z0-9/-]{5,24}\b/gi,
    replacement: '[REDACTED_BENEFIT_ID]',
  },
  {
    label: 'CASE_REF',
    re: /\b(?:CLM|REG|APP|BEN|ESH|PDS|ONORC|CPG|PGP|FIR|GDR|BOCW|MBOCW|UPBOCW|DBOCW|DLSA)-[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  {
    label: 'CARD_NUMBER',
    re: /\b(?:\d{4}[\s-]){3}\d{1,7}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    label: 'BANK_ACCOUNT',
    re: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    label: 'IFSC',
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    label: 'UPI_ID',
    re: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl|fbl|kotak|sbi)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    label: 'OTP_PIN',
    re: /\b(?:otp|pin|cvv|passcode|mpin|security\s*code)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    label: 'LABELED_NAME',
    re: /\b(?:full\s*name|worker\s*name|applicant\s*name|father(?:'s)?\s*name|mother(?:'s)?\s*name|spouse\s*name|employer\s*name)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,50}/gi,
    replacement: '[REDACTED_NAME]',
  },
  {
    label: 'LABELED_AADHAAR',
    re: /\b(?:aadhaar|aadhar|uid)\s*(?:no|number|id)?\s*[:#=-]?\s*\d[\d\s-]{8,14}\d\b/gi,
    replacement: '[REDACTED_AADHAAR]',
  },
]);

/**
 * Redacts personal data, secrets, IDs, financial identifiers, and labeled names.
 */
export function redactSensitiveText(value = '', { max = 1500, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const rule of EXTRA_SENSITIVE_RULES) {
    out = out.replace(rule.re, rule.replacement);
  }
  return out;
}

/**
 * Detects whether text appears to contain sensitive personal data without echoing it.
 */
export function detectSensitiveData(value = '') {
  const cleaned = sanitizePlainText(value, { max: 3000, multiline: true });
  if (!cleaned) return { hasSensitive: false, categories: [] };

  const categories = new Set();
  const baseOut = minimizeForExternal(cleaned);
  if (baseOut !== cleaned) {
    if (baseOut.includes('[REDACTED_AADHAAR]')) categories.add('AADHAAR');
    if (baseOut.includes('[REDACTED_PAN]')) categories.add('PAN');
    if (baseOut.includes('[REDACTED_PHONE]')) categories.add('PHONE');
    if (baseOut.includes('[REDACTED_EMAIL]')) categories.add('EMAIL');
    if (baseOut.includes('[REDACTED_ID]')) categories.add('IDENTITY_DOC');
    if (baseOut.includes('[REDACTED_SECRET]')) categories.add('SECRET');
    if (baseOut.includes('[REDACTED_REF]')) categories.add('REFERENCE_ID');
  }
  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    if (rule.re.test(cleaned)) categories.add(rule.label);
    rule.re.lastIndex = 0;
  }

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

/**
 * Recursively removes disallowed file-upload, credential, and ID keys.
 */
export function stripDisallowedKeys(payload, depth = 0) {
  if (depth >= 6 || payload === null || typeof payload !== 'object') {
    return payload;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, value] of Object.entries(payload)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = stripDisallowedKeys(value, depth + 1);
  }
  return out;
}

/**
 * Validates that an external URL uses HTTPS only and strips query/hash for sharing.
 */
export function safeOfficialHttpsUrl(url = '') {
  const checked = safeHttpUrl(url);
  if (!checked || !checked.startsWith('https://')) return '';
  return stripUrlForSharing(checked) || checked;
}

/**
 * Escapes a single CSV cell and guards against spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}
