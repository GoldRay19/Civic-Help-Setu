/**
 * @file privacy.js
 * @description Data-minimization and redaction helpers for the Public Event
 * Crowd Safety Permission and Complaint Guide (#7325).
 * Reuses repository utilities (`dataMinimization.js` and `safeContent.js`).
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
  'documentBlob',
  'imageDataUrl',
  'aadhaarScan',
  'idProofFile',
  'cctvFootage',
  'videoBlob',
]);

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*[:=#-]?\s*\d{3,8}\b/gi, '[REDACTED_SECRET]'],
  // Bank account / card-like long digit sequences (13-19 digits)
  [/\b(?:\d[\s-]?){13,19}\b/g, '[REDACTED_ACCOUNT_OR_CARD]'],
  // IFSC code (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI ID
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|okicici|okhdfcbank|oksbi|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  // Live FIR / Permit / Complaint / Token / Docket reference numbers (must contain a digit)
  [/\b(?:FIR|NOC|PRM|PERMIT|CMP|COMP|CASE|ACK|REF|DOCKET)[-/:\s#]*(?=[A-Z0-9/-]*\d)[A-Z0-9]{4,}(?:[-/][A-Z0-9]+)*\b/gi, '[REDACTED_CASE_REF]'],
  // Labeled personal / organizer / complainant names
  [/\b(?:name|organizer|organiser|applicant|complainant|witness|officer|contact person)\s*[:=-]\s*[A-Za-z][A-Za-z.\s]{1,50}/gi, '[REDACTED_NAME]'],
];

export function redactGuideText(input = '') {
  if (input === null || input === undefined) return '';
  let text = sanitizePlainText(String(input), { max: 4000, multiline: true });
  text = redactSecrets(text);
  text = redactPersonalData(text);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

export function detectSensitiveData(input = '') {
  const raw = typeof input === 'string' ? input : '';
  if (!raw.trim()) return { hasSensitiveData: false, categories: [] };

  const categories = [];
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(raw)) categories.push('email');
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(raw)) categories.push('phone');
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(raw)) categories.push('aadhaar');
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(raw)) categories.push('pan');
  if (/\b[A-Z]{3}[0-9]{7}\b/i.test(raw)) categories.push('epic');
  if (/\b[A-PR-WY][0-9]{7}\b/i.test(raw)) categories.push('passport');
  if (/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(raw)) categories.push('coordinates');
  if (/\b(?:otp|pin|passcode|password|token|secret)\s*[:=#-]?\s*\S+/i.test(raw)) categories.push('credential');
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(raw)) categories.push('ifsc');
  if (/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|okicici|okhdfcbank|oksbi|paytm|ibl|axl)\b/i.test(raw)) {
    categories.push('upi');
  }
  if (/\b(?:FIR|NOC|PRM|PERMIT|CMP|COMP|CASE|ACK|REF|DOCKET)[-/:\s#]*(?=[A-Z0-9/-]*\d)[A-Z0-9]{4,}/i.test(raw)) {
    categories.push('case_or_permit_ref');
  }
  if (/\b(?:name|organizer|organiser|applicant|complainant|witness|officer|contact person)\s*[:=-]\s*[A-Za-z]/i.test(raw)) {
    categories.push('labeled_name');
  }
  if (/\b(?:\d[\s-]?){13,19}\b/.test(raw)) categories.push('account_or_card');

  return {
    hasSensitiveData: categories.length > 0,
    categories: [...new Set(categories)],
  };
}

export function stripDisallowedUploadKeys(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripDisallowedUploadKeys(item));
  const out = {};
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  for (const [key, entry] of Object.entries(value)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = stripDisallowedUploadKeys(entry);
  }
  return out;
}

export function redactDraftObject(draft) {
  const cleaned = stripDisallowedUploadKeys(draft);
  if (typeof cleaned === 'string') return redactGuideText(cleaned);
  if (!cleaned || typeof cleaned !== 'object') return cleaned;
  if (Array.isArray(cleaned)) return cleaned.map((item) => redactDraftObject(item));
  const out = {};
  for (const [key, value] of Object.entries(cleaned)) {
    out[key] = redactDraftObject(value);
  }
  return out;
}
