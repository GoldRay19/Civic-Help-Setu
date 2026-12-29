/**
 * @file privacy.js
 * @description Data-minimization, redaction, safe URL handling, and disallowed
 * upload guards for the Rabies Post-Exposure Public Health Referral and Vaccine
 * Availability Guide (#7329). Reuses shared repository utilities directly.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing };

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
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
  'woundPhoto',
  'prescriptionScan',
  'arvCardScan',
  'idProof',
  'signature',
]);

const LABELED_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode / CVV / MPIN
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account numbers (labeled — run before Aadhaar so 12-digit accounts get labeled accurately)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Medical / hospital IDs (ABHA, UHID, OPD, MLC, Rx / prescription, MRN)
  [
    /\b(?:abha|uhid|opd|mlc|mrn|rx|prescription|ipd|case|ticket|ref)\s*(?:(?:no\.?|number|id)\b|#)?\s*[:=-]\s*[A-Z0-9/-]{3,28}\b/gi,
    '[REDACTED_MEDICAL_ID]',
  ],
  [
    /\b(?:abha|uhid|opd|mlc|mrn|rx|prescription|ipd|case|ticket|ref)\s*(?:(?:no\.?|number|id)\b|#)\s+[A-Z0-9/-]{3,28}\b/gi,
    '[REDACTED_MEDICAL_ID]',
  ],
  // Labeled personal / patient / doctor / guardian names
  [
    /\b(?:name|patient|guardian|parent|doctor|dr|physician|nurse|attendant|complainant)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const UNLABELED_SENSITIVE_PATTERNS = [
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (word@bank)
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // ABHA 14-digit hyphenated format (XX-XXXX-XXXX-XXXX)
  [/\b\d{2}-\d{4}-\d{4}-\d{4}\b/g, '[REDACTED_ABHA]'],
  // Card-like 13-19 digit numbers
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

const DETECTION_RULES = [
  ['aadhaar', /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/],
  ['abha', /\b\d{2}-\d{4}-\d{4}-\d{4}\b/],
  ['pan', /\b[A-Z]{5}\d{4}[A-Z]\b/i],
  ['phone', /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/],
  ['email', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
  ['otp_or_pin', /\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/i],
  ['ifsc', /\b[A-Z]{4}0[A-Z0-9]{6}\b/i],
  ['upi', /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/i],
  ['bank_account', /\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/i],
  ['medical_id', /\b(?:abha|uhid|opd|mlc|mrn|rx|prescription|ipd|case|ticket|ref)(?:\s*(?:(?:no\.?|number|id)\b|#)\s*[:=-]?\s*|\s*[:=-]\s*)[A-Z0-9/-]{3,28}\b/i],
  ['labeled_name', /\b(?:name|patient|guardian|parent|doctor|dr|physician|nurse|attendant|complainant)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}/i],
  ['secret_token', /\b(?:bearer|token|password|passwd|secret|api[_-]?key)\s*[:=]\s*\S+/i],
];

export function redactGuideText(text = '') {
  if (text === null || text === undefined) return '';
  let out = sanitizePlainText(String(text));
  out = redactSecrets(out);
  for (const [pattern, replacement] of LABELED_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  out = redactPersonalData(out);
  for (const [pattern, replacement] of UNLABELED_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function detectSensitiveData(text = '') {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, categories: [] };
  }
  const categories = [];
  for (const [category, regex] of DETECTION_RULES) {
    if (regex.test(text)) {
      categories.push(category);
    }
  }
  const redacted = redactGuideText(text);
  if (categories.length === 0 && redacted !== sanitizePlainText(text)) {
    categories.push('personal_identifier');
  }
  return { hasSensitive: categories.length > 0, categories };
}

export function stripDisallowedUploadKeys(input) {
  if (!input || typeof input !== 'object') return { clean: {}, strippedKeys: [] };
  const disallowed = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const clean = {};
  const strippedKeys = [];
  for (const [key, value] of Object.entries(input)) {
    if (disallowed.has(key.toLowerCase())) {
      strippedKeys.push(key);
      continue;
    }
    clean[key] = value;
  }
  return { clean, strippedKeys };
}

export function redactDraftObject(draft = {}) {
  const { clean, strippedKeys } = stripDisallowedUploadKeys(draft);
  const redactedFields = [...strippedKeys];
  const out = {};

  for (const [key, value] of Object.entries(clean)) {
    if (typeof value === 'string') {
      const cleaned = redactGuideText(value);
      if (cleaned !== sanitizePlainText(value)) {
        redactedFields.push(key);
      }
      out[key] = cleaned;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) =>
        typeof item === 'string' ? redactGuideText(item) : item
      );
    } else {
      out[key] = value;
    }
  }

  return { draft: out, redactedFields };
}
