/**
 * @file privacy.js
 * @description Data-minimization, redaction, safe URL handling, and disallowed
 * upload guards for the Municipal Trade Waste and Bulk Waste Generator
 * Compliance Navigator (#7314). Reuses shared repository utilities.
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
  'inspectionPdf',
  'noticeScan',
  'receiptScan',
  'tradeLicencePdf',
  'idProof',
]);

const LABELED_SENSITIVE_PATTERNS = [
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  [
    /\b(?:gst|gstin|cin|trade\s*licen[cs]e|property\s*tax|challan|notice|memo|receipt|bwg)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[A-Z0-9/-]{3,32}\b/gi,
    '[REDACTED_LICENSE_OR_REF]',
  ],
  [
    /\b(?:owner|manager|occupier|inspector|contact|name|proprietor|secretary|chairman)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

const UNLABELED_SENSITIVE_PATTERNS = [
  // GSTIN (15-character Indian GST format)
  [/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi, '[REDACTED_GSTIN]'],
  // IFSC code
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // Card-like 13-19 digit strings
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

export function redactNavigatorText(text = '') {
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
  if (text === null || text === undefined) {
    return { hasSensitive: false, categories: [] };
  }
  const raw = String(text);
  if (!raw.trim()) return { hasSensitive: false, categories: [] };

  const redacted = redactNavigatorText(raw);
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
  if (redacted.includes('[REDACTED_GSTIN]')) categories.add('gstin');
  if (redacted.includes('[REDACTED_LICENSE_OR_REF]')) categories.add('license_or_notice_ref');
  if (redacted.includes('[REDACTED_NAME]')) categories.add('personal_name');
  if (redacted.includes('[REDACTED_LOCATION]')) categories.add('coordinates');
  if (redacted.includes('[REDACTED_REF]')) categories.add('service_ref');

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
    preview: redacted,
  };
}

export function stripDisallowedUploads(payload = {}) {
  if (!payload || typeof payload !== 'object') return {};
  const clean = {};
  for (const [key, value] of Object.entries(payload)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) continue;
    if (typeof File !== 'undefined' && value instanceof File) continue;
    if (typeof Blob !== 'undefined' && value instanceof Blob) continue;
    clean[key] = value;
  }
  return clean;
}

export function sanitizeExternalPortalUrl(url = '') {
  const safe = safeHttpUrl(url);
  if (!safe || !safe.startsWith('https://')) return '';
  return stripUrlForSharing(safe);
}

/**
 * Neutralizes spreadsheet formula injection in CSV exports (OWASP CSV Injection).
 */
export function neutralizeCsvCell(value = '') {
  const clean = redactNavigatorText(String(value ?? '')).replace(/\r?\n/g, ' ');
  const prefixed = /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
  return `"${prefixed.replaceAll('"', '""')}"`;
}

export function validateMaskedFacilityRef(value = '') {
  const trimmed = sanitizePlainText(String(value ?? ''), { max: 40, multiline: false });
  if (!trimmed) {
    return { valid: false, error: 'Enter a short masked facility label (e.g., BWG-SITE-A1).' };
  }
  if (trimmed.length < 3) {
    return { valid: false, error: 'Use at least 3 characters for the masked label.' };
  }
  const sensitive = detectSensitiveData(trimmed);
  if (sensitive.hasSensitive) {
    return {
      valid: false,
      error: `Remove sensitive details (${sensitive.categories.join(', ')}) before saving locally.`,
    };
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9 _-]{2,39}$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Use only letters, numbers, spaces, hyphens, or underscores.',
    };
  }
  return { valid: true, value: trimmed };
}
