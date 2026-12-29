/**
 * @file privacy.js
 * @description Privacy-by-design data-minimization, redaction, credential and
 * upload blocking, and safe URL handling for the Legal Aid Application Readiness
 * and Case Document Organiser (#7505). Reuses shared repository security helpers.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing };

export const DISALLOWED_UPLOAD_AND_CREDENTIAL_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'dataURL',
  'base64',
  'password',
  'passwd',
  'credential',
  'credentials',
  'otp',
  'pin',
  'mpin',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'secret',
  'idProof',
  'aadhaarCard',
  'incomeCertPdf',
  'affidavitPdf',
  'bankPassbook',
  'caseFile',
  'signature',
]);

const LABELED_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode / MPIN / CVV / password (never retain credentials)
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  [/\b(?:lsams\s*)?(?:password|passwd|login\s*id|username)\s*(?:is|:|=|-)\s*[^\s,;]+/gi, '[REDACTED_CREDENTIAL]'],
  // Bank account numbers (labeled — run before Aadhaar)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Case / FIR / Bail / Appeal / Affidavit / Application / Docket references
  [
    /\b(?:case|suit|fir|bail|appeal|rev|wp|cri|cr|affidavit|app|application|docket|cnr|udid|ref)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[A-Z0-9/-]{3,32}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
  [
    /\b(?:case|suit|fir|bail|appeal|affidavit|application|docket|udid)\s*(?:no\.?|number|id|#)\s+[A-Z0-9/-]{3,32}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
  // Labeled personal / party / advocate / judge names
  [
    /\b(?:name|applicant|party|petitioner|respondent|accused|complainant|victim|advocate|counsel|judge|magistrate)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,42}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const UNLABELED_SENSITIVE_PATTERNS = [
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // CNR numbers (4 letters + 12 digits)
  [/\b[A-Z]{4}\d{12}\b/gi, '[REDACTED_CNR]'],
  // Card-like 13-19 digit numbers
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

export function redactOrganiserText(text = '') {
  if (text === null || text === undefined) return '';
  let out = sanitizePlainText(String(text));
  for (const [pattern, replacement] of LABELED_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  out = redactSecrets(out);
  out = redactPersonalData(out);
  for (const [pattern, replacement] of UNLABELED_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function detectSensitiveData(text = '') {
  if (text === null || text === undefined) {
    return { hasSensitive: false, categories: [] };
  }
  const raw = String(text);
  if (!raw.trim()) {
    return { hasSensitive: false, categories: [] };
  }

  const redacted = redactOrganiserText(raw);
  const categories = new Set();

  if (redacted.includes('[REDACTED_AADHAAR]')) categories.add('aadhaar');
  if (redacted.includes('[REDACTED_PAN]')) categories.add('pan');
  if (redacted.includes('[REDACTED_ID]')) categories.add('government_id');
  if (redacted.includes('[REDACTED_PHONE]')) categories.add('phone');
  if (redacted.includes('[REDACTED_EMAIL]')) categories.add('email');
  if (redacted.includes('[REDACTED_SECRET]')) categories.add('secret_or_token');
  if (redacted.includes('[REDACTED_CREDENTIAL]')) categories.add('credential');
  if (redacted.includes('[REDACTED_OTP]')) categories.add('otp_or_pin');
  if (redacted.includes('[REDACTED_ACCOUNT]')) categories.add('bank_account');
  if (redacted.includes('[REDACTED_IFSC]')) categories.add('ifsc');
  if (redacted.includes('[REDACTED_UPI]')) categories.add('upi');
  if (redacted.includes('[REDACTED_CARD]')) categories.add('card_number');
  if (redacted.includes('[REDACTED_CNR]')) categories.add('cnr_number');
  if (redacted.includes('[REDACTED_CASE_REF]')) categories.add('case_or_application_ref');
  if (redacted.includes('[REDACTED_REF]')) categories.add('app_ref');
  if (redacted.includes('[REDACTED_NAME]')) categories.add('personal_name');
  if (redacted.includes('[REDACTED_LOCATION]')) categories.add('coordinates');

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

export function stripDisallowedKeys(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { cleaned: {}, strippedKeys: [] };
  }
  const cleaned = {};
  const strippedKeys = [];
  const disallowedSet = new Set(
    DISALLOWED_UPLOAD_AND_CREDENTIAL_KEYS.map((key) => key.toLowerCase())
  );

  for (const [key, value] of Object.entries(payload)) {
    if (disallowedSet.has(key.toLowerCase())) {
      strippedKeys.push(key);
      continue;
    }
    cleaned[key] = value;
  }

  return { cleaned, strippedKeys };
}

function redactRecursive(value, path, redactedFields) {
  if (typeof value === 'string') {
    const redacted = redactOrganiserText(value);
    if (redacted !== value) redactedFields.push(path);
    return redacted;
  }
  if (Array.isArray(value)) {
    return value.map((item, idx) =>
      redactRecursive(item, `${path}[${idx}]`, redactedFields)
    );
  }
  if (value && typeof value === 'object') {
    const { cleaned, strippedKeys } = stripDisallowedKeys(value);
    for (const sk of strippedKeys) {
      redactedFields.push(`${path}.${sk}:stripped`);
    }
    const next = {};
    for (const [k, v] of Object.entries(cleaned)) {
      next[k] = redactRecursive(v, path ? `${path}.${k}` : k, redactedFields);
    }
    return next;
  }
  return value;
}

export function redactDraftObject(draft = {}) {
  const { cleaned, strippedKeys } = stripDisallowedKeys(draft);
  const redactedFields = strippedKeys.map((key) => `${key}:stripped`);
  const sanitized = {};

  for (const [key, value] of Object.entries(cleaned)) {
    sanitized[key] = redactRecursive(value, key, redactedFields);
  }

  return {
    draft: sanitized,
    strippedKeys,
    redactedFields,
  };
}
