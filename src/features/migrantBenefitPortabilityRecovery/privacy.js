/**
 * @file privacy.js
 * @description Data-minimization, upload-field stripping, and sensitive-content
 * redaction layer for Migrant Worker Inter-State Benefit Portability and
 * Document Recovery (#6943).
 *
 * Reuses shared helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'document',
  'documents',
  'scan',
  'scans',
  'aadhaarCopy',
  'aadhaarNumber',
  'uanNumber',
  'esicNumber',
  'rationCardNumber',
  'voterIdNumber',
  'panNumber',
  'passportNumber',
  'dlNumber',
  'passbook',
  'bankPassbook',
  'photo',
  'image',
  'selfie',
  'biometric',
  'thumbprint',
  'fingerprint',
  'iris',
  'otp',
  'pin',
  'password',
  'cvv',
  'firCopy',
  'certificateScan',
]);

const EXTRA_SENSITIVE_RULES = Object.freeze([
  // Worker / ration / social-security labeled IDs (e-Shram UAN, EPFO UAN, ESIC IP, BOCW, Ration)
  {
    label: 'BENEFIT_ID',
    re: /\b(?:uan|eshram|e-shram|epfo|epf|pf\s*(?:no|number|id)|esic|ip\s*(?:no|number)|bocw|upbocw|mbocwwb|dbocwwb|kbocwwb|tnuwwb|labour\s*card|ration\s*(?:card|no|number)|nfsa\s*(?:id|no)|pm-?jay\s*(?:id|card)|ab-?pmjay|hhid|abha)\s*[:#=-]?\s*[A-Z0-9/-]{5,24}\b/gi,
    replacement: '[REDACTED_BENEFIT_ID]',
  },
  // Case / claim / grievance / FIR / GDR / certificate references
  {
    label: 'CASE_REF',
    re: /\b(?:CLM|REG|APP|BEN|ESH|EPF|ESI|PDS|ONORC|GMS|CPG|PGP|FIR|GDR|DDR|UID|DL|RC|BOCW|MBOCW|UPBOCW|DBOCW|DLSA)-[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  // 13-19 digit payment card-like sequences (optionally grouped)
  {
    label: 'CARD_NUMBER',
    re: /\b(?:\d{4}[\s-]){3}\d{1,7}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  // Bank account numbers (9-18 contiguous digits)
  {
    label: 'BANK_ACCOUNT',
    re: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  // IFSC code (4 letters + 0 + 6 alphanumeric)
  {
    label: 'IFSC',
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  // UPI IDs (skip known .gov.in/.nic.in email-like domains handled earlier)
  {
    label: 'UPI_ID',
    re: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl|fbl|kotak|sbi)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  // OTP / PIN / CVV / passcode values
  {
    label: 'OTP_PIN',
    re: /\b(?:otp|pin|cvv|passcode|mpin|security\s*code)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  // Driving licence pattern (e.g. MH1220200012345 / DL-0120190012345)
  {
    label: 'DRIVING_LICENCE',
    re: /\b[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{7}\b/gi,
    replacement: '[REDACTED_DL]',
  },
  // Labeled personal names (only redacted when preceded by explicit labels)
  {
    label: 'LABELED_NAME',
    re: /\b(?:full\s*name|worker\s*name|applicant\s*name|father(?:'s)?\s*name|mother(?:'s)?\s*name|spouse\s*name|guardian\s*name|child\s*name)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,50}/gi,
    replacement: '[REDACTED_NAME]',
  },
  // Bare labeled Aadhaar / phone / email hints
  {
    label: 'LABELED_AADHAAR',
    re: /\b(?:aadhaar|aadhar|uid)\s*(?:no|number|id)?\s*[:#=-]?\s*\d[\d\s-]{8,14}\d\b/gi,
    replacement: '[REDACTED_AADHAAR]',
  },
]);

/**
 * Redacts personal data, secrets, financial identifiers, benefit IDs,
 * document numbers, and case references from free-text input.
 */
export function redactSensitiveText(value = '', { max = 2000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const rule of EXTRA_SENSITIVE_RULES) {
    out = out.replace(rule.re, rule.replacement);
  }
  return out;
}

/**
 * Detects whether a text string contains likely sensitive data without ever
 * returning or echoing the matched secret value.
 */
export function detectSensitiveData(value = '') {
  const cleaned = sanitizePlainText(value, { max: 4000, multiline: true });
  if (!cleaned) return { hasSensitive: false, categories: [] };

  const categories = new Set();
  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_AADHAAR]')) categories.add('AADHAAR');
    if (afterBase.includes('[REDACTED_PAN]')) categories.add('PAN');
    if (afterBase.includes('[REDACTED_PHONE]')) categories.add('PHONE');
    if (afterBase.includes('[REDACTED_EMAIL]')) categories.add('EMAIL');
    if (afterBase.includes('[REDACTED_ID]')) categories.add('IDENTITY_DOC');
    if (afterBase.includes('[REDACTED_SECRET]')) categories.add('SECRET_OR_TOKEN');
    if (afterBase.includes('[REDACTED_REF]')) categories.add('REFERENCE_ID');
    if (afterBase.includes('[REDACTED_LOCATION]')) categories.add('COORDINATES');
  }

  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    if (rule.re.test(cleaned)) {
      categories.add(rule.label);
    }
    rule.re.lastIndex = 0;
  }

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

/**
 * Recursively strips disallowed upload/credential keys from an object payload
 * so no file blobs, scans, biometrics, OTPs, or raw ID numbers enter state.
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
 * Normalizes a URL for safe sharing/export by keeping origin + path only.
 */
export function sanitizeExportUrl(url = '') {
  return stripUrlForSharing(url);
}
