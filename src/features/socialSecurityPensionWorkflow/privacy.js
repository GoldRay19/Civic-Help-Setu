/**
 * @file privacy.js
 * @description Data minimization, credential/PII redaction, disallowed upload
 * stripping, OWASP CWE-1236 formula-safe CSV escaping, and safe URL handling
 * for the Social Security Pension Duplicate Beneficiary and Data Correction
 * Workflow (#7295). Reuses shared repository helpers for consistency.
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
  'aadhaarPdf',
  'aadhaarCopy',
  'ppoCopy',
  'passbookScan',
  'cancelledCheque',
  'lifeCertificatePdf',
  'deathCertificatePdf',
  'disabilityCertificate',
  'incomeCertificate',
  'otp',
  'mpin',
  'pin',
  'cvv',
  'password',
  'netbankingPassword',
]);

const LABELED_SENSITIVE_PATTERNS = [
  // OTP / PIN / MPIN / CVV / password / passcode
  [
    /\b(?:otp|pin|mpin|cvv|passcode|password|pwd|upi\s*pin)\s*(?:is|code|no\.?|:|=|-)?\s*[^\s,;]{3,24}/gi,
    '[REDACTED_CREDENTIAL]',
  ],
  // Bank account numbers (labeled — run before generic Aadhaar check)
  [
    /\b(?:a\/c|acct|account|bank\s*account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi,
    '[REDACTED_ACCOUNT]',
  ],
  // Date of birth strings (labeled)
  [
    /\b(?:dob|d\.o\.b\.?|date\s*of\s*birth|born)\s*[:=-]?\s*\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b/gi,
    '[REDACTED_DOB]',
  ],
  // Pension / PPO / UAN / Pramaan / NSAP / Beneficiary / Grievance IDs
  [
    /\b(?:ppo|uan|pramaan|nsap|sspy|sanction|beneficiary|pensioner|pension\s*id|ration\s*card|application|acknowledgement|ack|cpgrams|epfigms)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*[A-Z0-9/-]{5,30}\b/gi,
    '[REDACTED_PENSION_REF]',
  ],
  // Labeled personal names
  [
    /\b(?:name|pensioner\s*name|beneficiary\s*name|holder|father|mother|spouse|husband|wife|applicant|deceased)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const UNLABELED_SENSITIVE_PATTERNS = [
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [
    /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi,
    '[REDACTED_UPI]',
  ],
  // Card-like 13-19 digit numbers
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

export function redactWorkflowText(text = '') {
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

  const redacted = redactWorkflowText(raw);
  const categories = new Set();

  if (redacted.includes('[REDACTED_AADHAAR]')) categories.add('aadhaar');
  if (redacted.includes('[REDACTED_PAN]')) categories.add('pan');
  if (redacted.includes('[REDACTED_ID]')) categories.add('government_id');
  if (redacted.includes('[REDACTED_PHONE]')) categories.add('phone');
  if (redacted.includes('[REDACTED_EMAIL]')) categories.add('email');
  if (redacted.includes('[REDACTED_SECRET]')) categories.add('secret_or_token');
  if (redacted.includes('[REDACTED_CREDENTIAL]')) categories.add('otp_or_credential');
  if (redacted.includes('[REDACTED_ACCOUNT]')) categories.add('bank_account');
  if (redacted.includes('[REDACTED_IFSC]')) categories.add('ifsc');
  if (redacted.includes('[REDACTED_UPI]')) categories.add('upi');
  if (redacted.includes('[REDACTED_CARD]')) categories.add('card_number');
  if (redacted.includes('[REDACTED_DOB]')) categories.add('date_of_birth');
  if (redacted.includes('[REDACTED_PENSION_REF]')) categories.add('pension_reference_id');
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
      const redacted = redactWorkflowText(sanitized);
      if (redacted !== sanitized) {
        redactedFields.push(key);
      }
      result[key] = redacted;
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        typeof item === 'string'
          ? redactWorkflowText(sanitizePlainText(item, { max: 200, multiline: false }))
          : item
      );
    } else {
      result[key] = value;
    }
  }

  return { draft: result, redactedFields };
}

/**
 * Neutralize spreadsheet formula injection (OWASP CWE-1236) before CSV export.
 */
export function escapeCsvCell(value = '') {
  const cleaned = redactWorkflowText(value === null || value === undefined ? '' : String(value))
    .replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
