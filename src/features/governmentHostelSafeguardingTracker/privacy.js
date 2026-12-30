/**
 * @file privacy.js
 * @description Privacy-by-design controls, sensitive identifier scrubbing,
 * official HTTPS URL enforcement, CSV formula neutralization, and safe error
 * sanitization for the Government Hostel Safeguarding Tracker (#5795).
 *
 * Reuses shared repository helpers without duplicating core sanitizers.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';

const OFFICIAL_DOMAIN_PATTERNS = [
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /\.ac\.in$/i,
  /^antiragging\.in$/i,
  /\.antiragging\.in$/i,
  /\.mahait\.org$/i,
];

export const FORBIDDEN_EXPORT_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'mobile',
  'mobileNumber',
  'phone',
  'phoneNumber',
  'email',
  'personalEmail',
  'residentName',
  'residentNames',
  'studentName',
  'minorName',
  'childName',
  'survivorName',
  'victimName',
  'complainantName',
  'wardenMobile',
  'wardenPersonalEmail',
  'roomNumber',
  'bedNumber',
  'rollNumber',
  'enrolmentNumber',
  'password',
  'otp',
  'pin',
  'cvv',
  'biometric',
  'bankAccount',
  'ifsc',
  'upiId',
  'firNumber',
  'caseNumber',
  'safetyScore',
  'starRating',
]);

const HOSTEL_SENSITIVE_PATTERNS = [
  // Bank IFSC & UPI handles
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|okhdfcbank|okaxis|okicici|oksbi|ybl|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  // OTP / PIN / CVV labels
  [/\b(?:otp|pin|cvv|password|passcode)\s*[:=#-]?\s*\d{3,8}\b/gi, '[REDACTED_SECRET]'],
  // Room / Bed / Roll / Enrolment / FIR / Case / Student ID references
  [/\b(?:room|bed|roll|enrol(?:l)?ment|reg(?:istration)?|student|mess|fir|case|complaint|ticket)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*[A-Z0-9][A-Z0-9/-]{1,20}\b/gi, '[REDACTED_REF]'],
  // Labeled personal identities (strict minor/resident safeguarding)
  [/\b(?:resident|student|minor|child|survivor|victim|ward|complainant|warden|parent|guardian|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}/gi, '[REDACTED_NAME]'],
  // Honorific-prefixed personal names
  [/\b(?:Mr\.?|Mrs\.?|Ms\.?|Shri|Smt\.?|Km\.?|Dr\.?|Master|Baby)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g, '[REDACTED_NAME]'],
  // Long raw numeric identifiers (8+ digits)
  [/\b\d{8,16}\b/g, '[REDACTED_NUMBER]'],
];

const SENSITIVE_CHECK_RE = new RegExp(
  [
    '\\[REDACTED_',
    '\\b\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}\\b',
    '\\b[A-Z]{5}[0-9]{4}[A-Z]\\b',
    '(?<![\\d])(?:\\+?91[\\s-]?|0)?[6-9]\\d{4}[\\s-]?\\d{5}(?![\\d])',
    '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b',
    '\\b(?:room|bed|roll|student|fir|case|aadhaar|pan|otp|pin)\\s*(?:no\\.?|number|id|#)?\\s*[:=-]',
    '\\b(?:resident|student|minor|child|survivor|victim|complainant|warden|guardian)\\s*[:=-]',
  ].join('|'),
  'i',
);

/**
 * Redacts personal data, secrets, and hostel/minor-identifying details from free text.
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, redacted: boolean }}
 */
export function redactHostelText(value, options = { max: 2000, multiline: true }) {
  const plain = sanitizePlainText(value, options);
  if (!plain) return { text: '', redacted: false };
  let scrubbed = minimizeForExternal(plain);
  for (const [pattern, replacement] of HOSTEL_SENSITIVE_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, replacement);
  }
  return {
    text: scrubbed,
    redacted: scrubbed !== plain,
  };
}

/**
 * Detects whether raw text appears to contain sensitive identifiers or PII.
 * Never echoes the matched sensitive text back to callers.
 */
export function containsSensitiveData(value) {
  if (value === null || value === undefined) return false;
  const text = String(value);
  if (!text.trim()) return false;
  if (SENSITIVE_CHECK_RE.test(text)) return true;
  return redactHostelText(text).redacted;
}

/**
 * Validates a masked facility or follow-up reference code (e.g., "HST-MH-PUN-01" or "REF-KA-26X").
 * Rejects spaces, sensitive identifiers, emails, phones, and 6+ contiguous digits.
 */
export function validateMaskedReferenceCode(code, { required = false } = {}) {
  const raw = String(code || '').trim();
  if (!raw) {
    return required
      ? { valid: false, error: 'Enter a masked reference code (for example, HST-MH-PUN-01).' }
      : { valid: true, value: '' };
  }
  if (/\s/.test(raw)) {
    return { valid: false, error: 'Reference code must not contain spaces.' };
  }
  if (/\d{6,}/.test(raw) || containsSensitiveData(raw)) {
    return {
      valid: false,
      error: 'Do not enter personal IDs, phone numbers, room/roll numbers, or 6+ consecutive digits. Use a masked code like REF-MH-26X.',
    };
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,29}$/.test(raw)) {
    return {
      valid: false,
      error: 'Use 3 to 30 letters, numbers, hyphens, underscores, or dots only.',
    };
  }
  return { valid: true, value: raw.toUpperCase() };
}

/**
 * Checks whether a URL uses HTTPS strictly and points to an official Indian
 * government, statutory, or public academic portal domain.
 */
export function isOfficialGovHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_DOMAIN_PATTERNS.some((pattern) => pattern.test(host));
  } catch {
    return false;
  }
}

/**
 * Returns a safe HTTPS URL for rendering official external links, or ''.
 */
export function getSafeOfficialHref(value) {
  return isOfficialGovHttpsUrl(value) ? safeHttpUrl(value) : '';
}

/**
 * Recursively strips forbidden PII/rating keys before local persistence or export.
 */
export function stripForbiddenKeys(value, depth = 0) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (depth >= 8) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item, depth + 1));
  }
  const forbidden = new Set(FORBIDDEN_EXPORT_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (forbidden.has(key.toLowerCase())) continue;
    out[key] = stripForbiddenKeys(item, depth + 1);
  }
  return out;
}

/**
 * Scans an object graph for forbidden keys before export; returns key names only (no values).
 */
export function findForbiddenKeys(value, pathPrefix = '', depth = 0) {
  if (value === null || value === undefined || typeof value !== 'object' || depth >= 8) {
    return [];
  }
  const forbidden = new Set(FORBIDDEN_EXPORT_KEYS.map((k) => k.toLowerCase()));
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      found.push(...findForbiddenKeys(item, `${pathPrefix}[${idx}]`, depth + 1));
    });
    return found;
  }
  for (const [key, item] of Object.entries(value)) {
    const nextPath = pathPrefix ? `${pathPrefix}.${key}` : key;
    if (forbidden.has(key.toLowerCase())) {
      found.push(nextPath);
      continue;
    }
    found.push(...findForbiddenKeys(item, nextPath, depth + 1));
  }
  return found;
}

/**
 * Neutralizes spreadsheet formula injection prefixes (=, +, -, @, tab, CR).
 */
export function neutralizeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value).replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Sanitizes errors so sensitive identifiers or tokens never surface in UI banners.
 */
export function sanitizePublicError(err) {
  return sanitizeErrorMessage(err, 'Unable to load records right now. Please try again.');
}
