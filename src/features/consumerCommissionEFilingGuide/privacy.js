import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { isOfficialHttpsUrl } from './schema.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'invoicePdf',
  'receiptImage',
  'affidavit',
  'photo',
  'image',
  'dataUrl',
  'base64',
  'blob',
]);

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  ['financial', /\b(?:upi|ifsc|account\s*no|a\/c|card\s*no|order\s*id|txn|transaction\s*id)\s*[:=-]?\s*[A-Za-z0-9@._-]{4,}/gi, '[REDACTED_FINANCIAL]'],
  ['financial', /\b[A-Za-z0-9._-]+@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|paytm|upi)\b/gi, '[REDACTED_UPI]'],
  ['secret', /\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_SECRET]'],
  ['case_ref', /\b(?:CC|FA|RP|EA|MA|DC|SC|NC|ED|EJ|NCH|DOCKET|CASE|CMP|ACK)[-#/\s]*[A-Z0-9-]{4,}\b/gi, '[REDACTED_CASE_REF]'],
  ['labeled_name', /\b(?:complainant|opposite\s*party|respondent|appellant|advocate|counsel|seller|dealer|officer|name|witness)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,60}/gi, '[REDACTED_NAME]'],
]);

const SIGNAL_CHECKERS = Object.freeze([
  ['email', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
  ['phone', /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/],
  ['aadhaar', /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/],
  ['pan', /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i],
  ['epic', /\b[A-Z]{3}[0-9]{7}\b/i],
  ['passport', /\b[A-PR-WY][0-9]{7}\b/i],
  ['coordinates', /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/],
  ['case_ref', /\b(?:SRV|GRV|TKN|NCH|CC|FA|RP|EA|MA|DOCKET|CASE|CMP|ACK)-[A-Z0-9-]{4,}\b/i],
  ['case_ref', /\b(?:CASE|DOCKET|COMPLAINT|NCH|ACK)\s*(?:no|number|#)?\s*[:=-]\s*[A-Z0-9/-]{4,}/i],
  ['secret', /\b(?:eyJ[A-Za-z0-9_-]{6,}|Bearer\s+[A-Za-z0-9._~+/=-]+|AIza[0-9A-Za-z_-]{20,}|(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]+)\b/i],
  ['secret', /\b(?:api[_-]?key|access[_-]?token|password|otp|pin|passcode|cvv)\s*[:=-]\s*[^\s"',;&]+/i],
  ['financial', /\b(?:upi|ifsc|account\s*no|a\/c|card\s*no|order\s*id|transaction\s*id)\s*[:=-]?\s*[A-Za-z0-9@._-]{4,}/i],
  ['financial', /\b[A-Za-z0-9._-]+@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|paytm|upi)\b/i],
  ['labeled_name', /\b(?:complainant|opposite\s*party|respondent|appellant|advocate|counsel|seller|dealer|officer|name|witness)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,60}/i],
]);

export function detectSensitiveSignals(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const found = new Set();
  for (const [category, pattern] of SIGNAL_CHECKERS) {
    if (pattern.test(text)) found.add(category);
  }
  return [...found];
}

export function hasSensitiveContent(text = '') {
  return detectSensitiveSignals(text).length > 0;
}

export function redactGuideText(value = '', { max = 1000, multiline = true } = {}) {
  let text = sanitizePlainText(value, { max, multiline });
  if (!text) return '';
  text = redactSecrets(text);
  text = redactPersonalData(text);
  for (const [, pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text.trim().slice(0, max);
}

export function redactDraftObject(input, depth = 0) {
  if (typeof input === 'string') return redactGuideText(input);
  if (input === null || typeof input !== 'object') return input;
  if (depth >= 6) return Array.isArray(input) ? [] : {};
  if (Array.isArray(input)) {
    return input.map((item) => redactDraftObject(item, depth + 1));
  }
  const out = {};
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((key) => key.toLowerCase()));
  for (const [key, value] of Object.entries(input)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = redactDraftObject(value, depth + 1);
  }
  return out;
}

export function safeOfficialLink(url) {
  const safe = safeHttpUrl(url);
  if (!safe || !isOfficialHttpsUrl(safe)) return '';
  return stripUrlForSharing(safe) || safe;
}
