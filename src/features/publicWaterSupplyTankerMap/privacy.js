/**
 * @file privacy.js
 * @description Privacy-conscious PII scrubbing, complaint-reference masking,
 * non-reversible duplicate fingerprinting, small-count suppression, forbidden
 * field stripping, and CSV formula-injection neutralization (#6444).
 */

import {
  FORBIDDEN_TELEMETRY_KEYS,
  PRIVACY_SUPPRESSION_THRESHOLD,
} from './schema.js';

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

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_REGEX = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const SECRET_REGEX =
  /\b(?:otp|pin|password|passcode|cvv|token|bearer)\s*[:=-]?\s*[A-Za-z0-9._-]{3,24}\b/gi;
const UPI_REGEX = /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|ibl|axl)\b/gi;
const IFSC_REGEX = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const CONSUMER_ID_REGEX =
  /\b(?:k[-\s]?no|rr[-\s]?no|can|ccn|account\s*(?:no|number)|consumer\s*(?:id|no|number))\s*[:=#-]?\s*[A-Z0-9-]{6,18}\b/gi;
const HOUSE_NO_REGEX =
  /\b(?:house|h\.?\s*no|flat|apt|apartment|door|d\.?\s*no|plot)\s*[:.#-]?\s*[A-Z0-9/-]{1,12}\b/gi;

const EXTRA_PRIVATE_KEYS = Object.freeze([
  'phone',
  'mobile',
  'email',
  'email_personal',
  'phone_personal',
  'bankAccount',
  'cardNumber',
  'cvv',
  'upiPin',
  'consumerPin',
  'userId',
  'residentName',
  'reporterName',
  'applicantName',
  'token',
]);

/**
 * Detects which sensitive data categories appear in a text input.
 * Uses fresh RegExp objects to avoid shared lastIndex state.
 */
export function detectSensitiveCategories(rawText) {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) return [];
  const findings = [];
  const checks = [
    ['aadhaar', new RegExp(AADHAAR_REGEX.source, 'g')],
    ['pan', new RegExp(PAN_REGEX.source, 'gi')],
    ['email', new RegExp(EMAIL_REGEX.source, 'gi')],
    ['phone', new RegExp(PHONE_REGEX.source, 'g')],
    ['otp_or_secret', new RegExp(SECRET_REGEX.source, 'gi')],
    ['bank_or_upi', new RegExp(UPI_REGEX.source, 'gi')],
    ['bank_or_upi', new RegExp(IFSC_REGEX.source, 'g')],
    ['consumer_id', new RegExp(CONSUMER_ID_REGEX.source, 'gi')],
    ['house_number', new RegExp(HOUSE_NO_REGEX.source, 'gi')],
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

  text = text.replace(new RegExp(UPI_REGEX.source, 'gi'), REDACTION_MARKERS.bank);
  text = text.replace(new RegExp(EMAIL_REGEX.source, 'gi'), REDACTION_MARKERS.email);
  text = text.replace(new RegExp(AADHAAR_REGEX.source, 'g'), REDACTION_MARKERS.aadhaar);
  text = text.replace(new RegExp(PAN_REGEX.source, 'gi'), REDACTION_MARKERS.pan);
  text = text.replace(new RegExp(PHONE_REGEX.source, 'g'), REDACTION_MARKERS.phone);
  text = text.replace(new RegExp(IFSC_REGEX.source, 'g'), REDACTION_MARKERS.bank);
  text = text.replace(new RegExp(SECRET_REGEX.source, 'gi'), REDACTION_MARKERS.secret);
  text = text.replace(new RegExp(CONSUMER_ID_REGEX.source, 'gi'), REDACTION_MARKERS.consumerId);
  text = text.replace(new RegExp(HOUSE_NO_REGEX.source, 'gi'), REDACTION_MARKERS.houseNo);

  return { text: text.trim(), redactions };
}

/**
 * Masks a user-entered complaint or tanker booking reference so only the last
 * 4 alphanumeric characters stay visible (prevents exposing full ticket IDs).
 */
export function maskComplaintReference(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const trimmed = rawRef.trim();
  if (!trimmed) return '';
  const scrubbed = scrubPersonalInfo(trimmed);
  if (scrubbed.redactions.length > 0 && !/^[A-Za-z0-9/_-]+$/.test(trimmed)) {
    return '[MASKED_REF:***REDACTED]';
  }
  const clean = trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!clean) return '';
  if (clean.length <= 4) return '[MASKED_REF:***]';
  return `[MASKED_REF:***${clean.slice(-4)}]`;
}

/**
 * Computes a deterministic, non-reversible 32-bit FNV-1a hex fingerprint for
 * duplicate detection without storing the unmasked complaint reference.
 */
export function computeReferenceFingerprint(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const normalized = rawRef.trim().replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!normalized) return '';
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fp_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Suppresses small non-zero citizen report counts (< 5) in ward-level public
 * summaries to prevent re-identification in sparsely populated wards.
 */
export function suppressSmallCount(count, threshold = PRIVACY_SUPPRESSION_THRESHOLD) {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (safeCount === 0) {
    return { count: 0, display: '0', suppressed: false };
  }
  if (safeCount < threshold) {
    return {
      count: safeCount,
      display: `Fewer than ${threshold} (suppressed for privacy)`,
      suppressed: true,
    };
  }
  return { count: safeCount, display: String(safeCount), suppressed: false };
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and quotes
 * cells according to RFC-4180 CSV rules.
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value).replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Recursively strips forbidden telemetry and private-identifier keys from any
 * payload before saving to opt-in browser storage or exporting.
 */
export function stripPrivateAndTelemetryFields(input) {
  if (Array.isArray(input)) {
    return input.map((item) => stripPrivateAndTelemetryFields(item));
  }
  if (!input || typeof input !== 'object') return input;

  const blocked = new Set([...FORBIDDEN_TELEMETRY_KEYS, ...EXTRA_PRIVATE_KEYS]);
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (blocked.has(key)) continue;
    output[key] = stripPrivateAndTelemetryFields(value);
  }
  return output;
}
