/**
 * @file privacy.js
 * @description Data-minimization, redaction, safe URL handling, and disallowed
 * upload guards for the Public Legal Aid Eligibility, Lawyer Assignment and
 * Follow-Up Tracker (#6946). Reuses shared repository utilities directly.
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
  'idProof',
  'casteCertificate',
  'incomeCertificate',
  'disabilityCertificate',
  'firCopy',
  'courtOrderPdf',
  'signature',
]);

const LABELED_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode / CVV / MPIN
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account numbers (labeled — before Aadhaar check)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Legal aid / LSAMS / Court case / FIR / UDID / Application references (labeled)
  [
    /\b(?:lsams|case|suit|fir|diary|token|udid|application|app|ref|docket)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[A-Z0-9/-]{3,32}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
  [
    /\b(?:lsams|case|suit|fir|diary|token|udid|application|app|ref|docket)\s*(?:no\.?|number|id|#)\s+[A-Z0-9/-]{3,32}\b/gi,
    '[REDACTED_CASE_REF]',
  ],
  // Labeled personal / party / lawyer / judge names
  [
    /\b(?:name|applicant|party|petitioner|respondent|client|advocate|lawyer|counsel|judge|complainant|accused)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const UNLABELED_SENSITIVE_PATTERNS = [
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // CNR numbers (4 letters + 12 digits)
  [/\b[A-Z]{4}\d{12}\b/gi, '[REDACTED_CNR]'],
  // Card-like 13-19 digit numbers
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

export function redactTrackerText(text = '') {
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
  if (text === null || text === undefined) return { hasSensitive: false, categories: [] };
  const raw = String(text);
  if (!raw.trim()) return { hasSensitive: false, categories: [] };

  const redacted = redactTrackerText(raw);
  const categories = new Set();

  if (redacted.includes('[REDACTED_AADHAAR]')) categories.add('aadhaar');
  if (redacted.includes('[REDACTED_PAN]')) categories.add('pan');
  if (redacted.includes('[REDACTED_ID]')) categories.add('government_id');
  if (redacted.includes('[REDACTED_PHONE]')) categories.add('phone');
  if (redacted.includes('[REDACTED_EMAIL]')) categories.add('email');
  if (redacted.includes('[REDACTED_SECRET]')) categories.add('secret_or_token');
  if (redacted.includes('[REDACTED_OTP]')) categories.add('otp_or_pin');
  if (redacted.includes('[REDACTED_ACCOUNT]')) categories.add('bank_account');
  if (redacted.includes('[REDACTED_IFSC]')) categories.add('ifsc');
  if (redacted.includes('[REDACTED_UPI]')) categories.add('upi');
  if (redacted.includes('[REDACTED_CARD]')) categories.add('card_number');
  if (redacted.includes('[REDACTED_CNR]')) categories.add('cnr_number');
  if (redacted.includes('[REDACTED_CASE_REF]')) categories.add('case_or_lsams_ref');
  if (redacted.includes('[REDACTED_REF]')) categories.add('app_ref');
  if (redacted.includes('[REDACTED_NAME]')) categories.add('personal_name');
  if (redacted.includes('[REDACTED_LOCATION]')) categories.add('coordinates');

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

export function stripDisallowedUploadKeys(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { cleaned: {}, strippedKeys: [] };
  }
  const cleaned = {};
  const strippedKeys = [];
  const disallowedSet = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));

  for (const [key, value] of Object.entries(payload)) {
    if (disallowedSet.has(key.toLowerCase())) {
      strippedKeys.push(key);
      continue;
    }
    cleaned[key] = value;
  }

  return { cleaned, strippedKeys };
}

export function redactDraftObject(draft = {}) {
  const { cleaned, strippedKeys } = stripDisallowedUploadKeys(draft);
  const redactedFields = [...strippedKeys];
  const result = {};

  for (const [key, value] of Object.entries(cleaned)) {
    if (typeof value === 'string') {
      const sanitized = sanitizePlainText(value);
      const redacted = redactTrackerText(sanitized);
      if (redacted !== sanitized) {
        redactedFields.push(key);
      }
      result[key] = redacted;
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        typeof item === 'string' ? sanitizePlainText(item, { max: 120, multiline: false }) : item
      );
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      result[key] = value;
    } else if (value && typeof value === 'object') {
      const nested = redactDraftObject(value);
      if (nested.redactedFields.length > 0) {
        redactedFields.push(...nested.redactedFields.map((f) => `${key}.${f}`));
      }
      result[key] = nested.draft;
    } else {
      result[key] = value;
    }
  }

  return { draft: result, redactedFields };
}
