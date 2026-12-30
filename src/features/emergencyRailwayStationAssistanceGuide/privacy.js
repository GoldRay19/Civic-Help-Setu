import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import { isPublicHttpsUrl } from './schema.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'documentBase64',
  'certificateFile',
  'medicalReport',
  'photo',
  'image',
  'dataUrl',
  'base64',
  'blob',
]);

export const DISALLOWED_PII_KEYS = Object.freeze([
  'pnr',
  'pnrNumber',
  'ticketNumber',
  'utsNumber',
  'udidNumber',
  'disabilityCertificateNumber',
  'divyangjanIdNumber',
  'irctcPassword',
  'irctcUsername',
  'otp',
  'pin',
  'cvv',
  'cardNumber',
  'upiId',
  'bankAccount',
  'ifsc',
  'aadhaar',
  'pan',
  'medicalDiagnosis',
  'diagnosis',
  'passengerName',
  'childName',
  'elderName',
  'companionName',
  'phone',
  'mobile',
  'email',
]);

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  [/\bPNR\s*(?:no|number|#|:|=)?\s*[-\s]*\d{3}[-\s]?\d{7}\b/gi, '[REDACTED_PNR]'],
  [/\bPNR\s*(?:no|number|#|:|=)?\s*[-\s]*[A-Z0-9]{8,12}\b/gi, '[REDACTED_PNR]'],
  [/\b(?:UTS|ticket)\s*(?:no|number|#|:|=)\s*[A-Z0-9-]{5,20}\b/gi, '[REDACTED_TICKET]'],
  [/\b(?:UDID|disability\s*cert(?:ificate)?|divyangjan\s*(?:id|card)|concession\s*id)\s*(?:no|number|#|:|=)?\s*[A-Z0-9/-]{5,24}\b/gi, '[REDACTED_DISABILITY_ID]'],
  [/\b[A-Za-z0-9._-]+@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|paytm|upi|apl|axl)\b/gi, '[REDACTED_UPI]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  [/\b(?:upi|ifsc|account\s*no|a\/c|card\s*no|cvv)\s*[:=-]?\s*[A-Za-z0-9@._-]{3,}/gi, '[REDACTED_FINANCIAL]'],
  [/\b(?:otp|pin|passcode|cvv|irctc\s*(?:password|user(?:name)?|login))\s*[:=-]?\s*[^\s"',;&]{3,}/gi, '[REDACTED_SECRET]'],
  [/\b(?:TDR|RAILMADAD|RM|CMP|ACK|COMPLAINT|DOCKET|CASE|GRV|CPGRAMS|DARPG|CCPD)[-#/\s]*[A-Z0-9-]{4,}\b/gi, '[REDACTED_REF]'],
  [/\b(?:diagnosis|medical\s*condition|icd[-\s]?10|blood\s*group|prescription)\s*[:=-]\s*[^;\n]{2,80}/gi, '[REDACTED_MEDICAL]'],
  [/\b(?:passenger|child|elder|senior|guardian|escort|companion|complainant|doctor|officer|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,60}/gi, '[REDACTED_NAME]'],
]);

const SIGNAL_CHECKERS = Object.freeze([
  ['email', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
  ['phone', /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/],
  ['aadhaar', /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/],
  ['pan', /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i],
  ['epic', /\b[A-Z]{3}[0-9]{7}\b/i],
  ['passport', /\b[A-PR-WY][0-9]{7}\b/i],
  ['pnr', /\bPNR\s*(?:no|number|#|:|=)?\s*[-\s]*\d{3}[-\s]?\d{7}\b/i],
  ['ticket', /\b(?:UTS|ticket)\s*(?:no|number|#|:|=)\s*[A-Z0-9-]{5,20}\b/i],
  ['disability_id', /\b(?:UDID|disability\s*cert(?:ificate)?|divyangjan\s*(?:id|card)|concession\s*id)\s*(?:no|number|#|:|=)?\s*[A-Z0-9/-]{5,24}\b/i],
  ['medical', /\b(?:diagnosis|medical\s*condition|icd[-\s]?10|blood\s*group|prescription)\s*[:=-]\s*[^;\n]{2,80}/i],
  ['financial', /\b[A-Za-z0-9._-]+@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|paytm|upi|apl|axl)\b/i],
  ['financial', /\b(?:upi|ifsc|account\s*no|a\/c|card\s*no|cvv)\s*[:=-]?\s*[A-Za-z0-9@._-]{3,}/i],
  ['financial', /\b[A-Z]{4}0[A-Z0-9]{6}\b/],
  ['secret', /\b(?:eyJ[A-Za-z0-9_-]{6,}|Bearer\s+[A-Za-z0-9._~+/=-]+|AIza[0-9A-Za-z_-]{20,}|(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]+)\b/i],
  ['secret', /\b(?:api[_-]?key|access[_-]?token|password|otp|pin|passcode|cvv|irctc\s*(?:password|user(?:name)?|login))\s*[:=-]?\s*[^\s"',;&]{3,}/i],
  ['reference_id', /\b(?:TDR|RAILMADAD|RM|CMP|ACK|COMPLAINT|DOCKET|CASE|GRV|CPGRAMS|DARPG|CCPD)[-#/\s]*[A-Z0-9-]{4,}\b/i],
  ['labeled_name', /\b(?:passenger|child|elder|senior|guardian|escort|companion|complainant|doctor|officer|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,60}/i],
]);

export function detectSensitiveSignals(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const detected = new Set();
  for (const [category, pattern] of SIGNAL_CHECKERS) {
    if (pattern.test(text)) detected.add(category);
  }
  return [...detected];
}

export function hasSensitiveContent(text = '') {
  return detectSensitiveSignals(text).length > 0;
}

export function redactGuideText(value = '', { max = 600, multiline = true } = {}) {
  let text = sanitizePlainText(value, { max, multiline });
  if (!text) return '';
  text = redactSecrets(text);
  text = redactPersonalData(text);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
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
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key) || DISALLOWED_PII_KEYS.includes(key)) {
      continue;
    }
    output[key] = redactDraftObject(value, depth + 1);
  }
  return output;
}

export function sanitizeOfficialUrl(value = '') {
  if (!isPublicHttpsUrl(value)) return '';
  return stripUrlForSharing(value);
}

export function sanitizePublicHelplineHref(value = '') {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  const withoutScheme = /^tel:/i.test(trimmed) ? trimmed.slice(4).trim() : trimmed;
  return safeTelHref(withoutScheme);
}

/**
 * Escapes CSV cells and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function neutralizeCsvCell(value = '') {
  const cleaned = redactGuideText(String(value ?? ''), { max: 500, multiline: false });
  const formulaSafe = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}
