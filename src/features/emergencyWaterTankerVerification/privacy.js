/**
 * @file privacy.js
 * @description PII detection & scrubbing, complaint-reference masking,
 * forbidden-key stripping (anti-telemetry & anti-certification), deterministic
 * non-reversible duplicate fingerprinting, and CSV formula neutralization
 * for the Emergency Domestic Water Tanker Verification Directory (#8101).
 */

import { FORBIDDEN_KEYS } from './schema.js';

export const REDACTION_MARKERS = Object.freeze({
  aadhaar: '[REDACTED_AADHAAR]',
  pan: '[REDACTED_PAN]',
  email: '[REDACTED_EMAIL]',
  phone: '[REDACTED_PHONE]',
  secret: '[REDACTED_SECRET]',
  bank: '[REDACTED_BANK_OR_UPI]',
  consumerId: '[REDACTED_CONSUMER_ID]',
  houseNo: '[REDACTED_HOUSE_NO]',
});

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const SECRET_PATTERN =
  /\b(?:otp|pin|password|passcode|cvv|token|bearer)\s*[:=-]?\s*[A-Za-z0-9._-]{3,24}\b/gi;
const UPI_PATTERN =
  /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|ibl|axl)\b/gi;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const CONSUMER_ID_PATTERN =
  /\b(?:k[-\s]?no|rr[-\s]?no|can|ccn|account\s*(?:no|number)|consumer\s*(?:id|no|number))\s*[:=#-]?\s*[A-Z0-9-]{6,18}\b/gi;
const HOUSE_NO_PATTERN =
  /\b(?:house|h\.?\s*no|flat|apt|apartment|door|d\.?\s*no|plot)\s*[:.#-]?\s*[A-Z0-9/-]{1,12}\b/gi;

const EXTRA_PRIVATE_KEYS = Object.freeze([
  'phone',
  'mobile',
  'email',
  'email_personal',
  'phone_personal',
  'cardNumber',
  'cvv',
  'upiPin',
  'consumerPin',
  'residentName',
  'reporterName',
  'applicantName',
  'userId',
  'token',
]);

const FORBIDDEN_KEY_SET = new Set([...FORBIDDEN_KEYS, ...EXTRA_PRIVATE_KEYS]);

/**
 * Detects sensitive personal-data categories in user-entered text.
 * Always allocates fresh RegExp instances to avoid shared lastIndex state.
 */
export function detectSensitiveCategories(rawText) {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) return [];
  const findings = [];
  const checks = [
    ['aadhaar', new RegExp(AADHAAR_PATTERN.source, 'g')],
    ['pan', new RegExp(PAN_PATTERN.source, 'gi')],
    ['email', new RegExp(EMAIL_PATTERN.source, 'gi')],
    ['phone', new RegExp(PHONE_PATTERN.source, 'g')],
    ['otp_or_secret', new RegExp(SECRET_PATTERN.source, 'gi')],
    ['bank_or_upi', new RegExp(UPI_PATTERN.source, 'gi')],
    ['bank_or_upi', new RegExp(IFSC_PATTERN.source, 'g')],
    ['consumer_id', new RegExp(CONSUMER_ID_PATTERN.source, 'gi')],
    ['house_number', new RegExp(HOUSE_NO_PATTERN.source, 'gi')],
  ];
  for (const [label, regex] of checks) {
    if (regex.test(rawText) && !findings.includes(label)) {
      findings.push(label);
    }
  }
  return findings;
}

/**
 * Scrubs personal identifiers, secrets, consumer IDs, and door numbers from
 * user-entered free text before preview, storage, or export.
 */
export function scrubPersonalInfo(rawText) {
  if (typeof rawText !== 'string') return { text: '', redactions: [] };
  const redactions = detectSensitiveCategories(rawText);
  let text = rawText;

  text = text.replace(new RegExp(UPI_PATTERN.source, 'gi'), REDACTION_MARKERS.bank);
  text = text.replace(new RegExp(EMAIL_PATTERN.source, 'gi'), REDACTION_MARKERS.email);
  text = text.replace(new RegExp(AADHAAR_PATTERN.source, 'g'), REDACTION_MARKERS.aadhaar);
  text = text.replace(new RegExp(PAN_PATTERN.source, 'gi'), REDACTION_MARKERS.pan);
  text = text.replace(new RegExp(PHONE_PATTERN.source, 'g'), REDACTION_MARKERS.phone);
  text = text.replace(new RegExp(IFSC_PATTERN.source, 'g'), REDACTION_MARKERS.bank);
  text = text.replace(new RegExp(SECRET_PATTERN.source, 'gi'), REDACTION_MARKERS.secret);
  text = text.replace(new RegExp(CONSUMER_ID_PATTERN.source, 'gi'), REDACTION_MARKERS.consumerId);
  text = text.replace(new RegExp(HOUSE_NO_PATTERN.source, 'gi'), REDACTION_MARKERS.houseNo);

  return { text: text.trim(), redactions };
}

/**
 * Masks an official complaint/docket reference so full numbers are never
 * stored or exported in clear text. Already-masked refs are preserved cleanly.
 */
export function maskComplaintReference(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const trimmed = rawRef.trim();
  if (!trimmed) return '';
  if (/^\[MASKED_REF:\*{3}[A-Z0-9]{2,4}\]$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  const alnum = trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (alnum.length < 3) return '';
  const tail = alnum.slice(-4);
  return `[MASKED_REF:***${tail}]`;
}

/**
 * Recursively strips forbidden telemetry, fake safety-certification flags,
 * fake lab-verification flags, and personal identifier keys from any object.
 */
export function stripForbiddenAndPrivateFields(input) {
  if (Array.isArray(input)) {
    return input.map((item) => stripForbiddenAndPrivateFields(item));
  }
  if (!input || typeof input !== 'object') {
    return input;
  }
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (FORBIDDEN_KEY_SET.has(key)) continue;
    output[key] = stripForbiddenAndPrivateFields(value);
  }
  return output;
}

/**
 * Computes a deterministic, non-reversible FNV-1a-style 32-bit hex digest
 * suitable for client-side duplicate detection without exposing raw inputs.
 */
function hashStringHex(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Computes a non-reversible duplicate fingerprint over jurisdiction, service
 * zone, optional supply point / schedule target, category, and observed date.
 * Never hashes raw resident text or PII.
 */
export function computeDuplicateFingerprint({
  stateCode = '',
  serviceZone = '',
  targetId = '',
  category = '',
  observedDate = '',
}) {
  const canonical = [
    normalizeToken(stateCode),
    normalizeToken(serviceZone),
    normalizeToken(targetId || 'general'),
    normalizeToken(category),
    normalizeToken(observedDate),
  ].join('|');
  return `dup_${hashStringHex(canonical)}`;
}

/**
 * Neutralizes CSV formula-injection characters (=, +, -, @, tab, CR) so
 * exported CSV files stay safe when opened in spreadsheet software.
 */
export function neutralizeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}
