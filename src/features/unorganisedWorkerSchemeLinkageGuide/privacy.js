/**
 * @file privacy.js
 * @description Data-minimization and sensitive-content redaction layer (#6945).
 * Reuses shared helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js, adding domain-specific patterns for e-Shram UAN,
 * bank/IFSC/UPI/cards, OTP/PIN, board card numbers, and labeled worker names.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = [
  'file',
  'files',
  'attachment',
  'attachments',
  'document',
  'documents',
  'aadhaarCopy',
  'aadhaarNumber',
  'uanNumber',
  'passbook',
  'photo',
  'image',
  'biometric',
  'otp',
  'pin',
  'password',
  'cvv',
];

const EXTRA_SENSITIVE_RULES = [
  // UAN / Worker Board / Ration Card labeled numbers
  { label: 'UAN_OR_BOARD_ID', re: /\b(?:uan|eshram|e-shram|bocw|board\s*(?:id|no|number)|ration\s*(?:card|no))\s*[:#=-]?\s*[A-Z0-9-]{6,20}\b/gi, replacement: '[REDACTED_WORKER_ID]' },
  // Credit / Debit card-like sequences (13-19 digits, optionally grouped)
  { label: 'CARD_NUMBER', re: /\b(?:\d{4}[\s-]){3}\d{1,7}\b/g, replacement: '[REDACTED_CARD]' },
  // Bank account numbers (9-18 contiguous digits)
  { label: 'BANK_ACCOUNT', re: /\b\d{9,18}\b/g, replacement: '[REDACTED_ACCOUNT]' },
  // IFSC code (4 letters + 0 + 6 alnum)
  { label: 'IFSC', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, replacement: '[REDACTED_IFSC]' },
  // UPI handle (word@bank)
  { label: 'UPI', re: /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g, replacement: '[REDACTED_UPI]' },
  // OTP / PIN / CVV labeled codes
  { label: 'OTP_OR_PIN', re: /\b(?:otp|pin|cvv|mpin|passcode)\s*[:#=-]?\s*\d{4,8}\b/gi, replacement: '[REDACTED_OTP_PIN]' },
  // e-Shram / GMS / BOCW reference IDs
  { label: 'GRIEVANCE_REF', re: /\b(?:ESH|GMS|BOCW|CLM|REG)-[A-Z0-9-]{4,}\b/gi, replacement: '[REDACTED_REF]' },
  // Labeled personal names
  { label: 'PERSONAL_NAME', re: /\b(?:name|worker|applicant|father|mother|spouse|nominee)\s*[:=]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi, replacement: '[REDACTED_NAME]' },
];

export function sanitizeText(value, max = 1000) {
  return sanitizePlainText(value, { max, multiline: true });
}

export function sanitizeUrlForExport(url) {
  return stripUrlForSharing(url);
}

export function detectSensitiveData(input) {
  const clean = sanitizeText(input, 4000);
  if (!clean) return { hasSensitiveData: false, categories: [] };

  const categories = new Set();
  const baseMinimized = minimizeForExternal(clean);
  if (baseMinimized !== clean) {
    if (baseMinimized.includes('[REDACTED_AADHAAR]')) categories.add('AADHAAR');
    if (baseMinimized.includes('[REDACTED_PHONE]')) categories.add('PHONE');
    if (baseMinimized.includes('[REDACTED_EMAIL]')) categories.add('EMAIL');
    if (baseMinimized.includes('[REDACTED_PAN]')) categories.add('PAN');
    if (baseMinimized.includes('[REDACTED_ID]')) categories.add('GOV_ID');
    if (baseMinimized.includes('[REDACTED_SECRET]')) categories.add('SECRET_TOKEN');
    if (baseMinimized.includes('[REDACTED_LOCATION]')) categories.add('COORDINATES');
    if (baseMinimized.includes('[REDACTED_REF]')) categories.add('REF_ID');
  }

  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    if (rule.re.test(clean)) {
      categories.add(rule.label);
    }
  }

  return {
    hasSensitiveData: categories.size > 0,
    categories: Array.from(categories),
  };
}

export function redactSensitiveText(input) {
  const clean = sanitizeText(input, 4000);
  if (!clean) return { text: '', redacted: false, categories: [] };

  const detected = detectSensitiveData(clean);
  let out = clean;
  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    out = out.replace(rule.re, rule.replacement);
  }
  out = minimizeForExternal(out);

  return {
    text: out,
    redacted: out !== clean || detected.hasSensitiveData,
    categories: detected.categories,
  };
}

export function stripDisallowedUploadFields(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { clean: {}, strippedKeys: [] };
  }
  const clean = {};
  const strippedKeys = [];
  for (const [key, value] of Object.entries(payload)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) {
      strippedKeys.push(key);
    } else {
      clean[key] = value;
    }
  }
  return { clean, strippedKeys };
}

export function redactDraftObject(rawDraft) {
  const { clean, strippedKeys } = stripDisallowedUploadFields(rawDraft);
  const redactedFields = [...strippedKeys];
  const draft = { ...clean };

  for (const field of ['notes', 'followUpNote']) {
    if (typeof draft[field] === 'string') {
      const result = redactSensitiveText(draft[field]);
      draft[field] = result.text;
      if (result.redacted) redactedFields.push(field);
    }
  }

  return { draft, redactedFields };
}
