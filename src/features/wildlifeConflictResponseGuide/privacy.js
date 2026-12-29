/**
 * Privacy minimization and safe-content helpers for #7320.
 * Reuses repository-shared helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */
import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN mentions
  [/\b(?:otp|pin|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (avoid double-matching already redacted tags)
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 contiguous digits)
  [/(?<!\d)\d{9,18}(?!\d)/g, '[REDACTED_ACCOUNT]'],
  // DMS GPS coordinates e.g. 19°04'33"N 72°52'39"E
  [/\b\d{1,3}\s*°\s*\d{1,2}\s*['′]\s*\d{1,2}(?:\.\d+)?\s*["″]?\s*[NS]\s*,?\s*\d{1,3}\s*°\s*\d{1,2}\s*['′]\s*\d{1,2}(?:\.\d+)?\s*["″]?\s*[EW]\b/gi, '[REDACTED_LOCATION]'],
  // FIR / Case / MLC reference numbers
  [/\b(?:FIR|MLC|CASE|DIARY)[\s#:/-]*[A-Z0-9-]{3,}\b/gi, '[REDACTED_CASE_REF]'],
  // Indian vehicle registration numbers e.g. MH12AB1234
  [/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // Explicit medical diagnosis note fragments
  [/\b(?:diagnosis|blood group|hiv|fracture|prescription)\s*[:=-]\s*[^\n.;,]{2,60}/gi, '[REDACTED_HEALTH]'],
];

const SENSITIVE_HINT_CHECKS = [
  { key: 'aadhaar', label: 'Aadhaar-like 12-digit number', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { key: 'pan', label: 'PAN-like identifier', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { key: 'phone', label: 'phone number', pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { key: 'email', label: 'email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { key: 'gps', label: 'GPS coordinates (avoid sharing den/nest/home locations)', pattern: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}|\b\d{1,3}\s*°\s*\d{1,2}\s*['′]/i },
  { key: 'bank', label: 'bank account / IFSC / UPI detail', pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b|(?<!\d)\d{9,18}(?!\d)|@[a-z]*upi\b/i },
  { key: 'health', label: 'medical diagnosis detail', pattern: /\b(?:diagnosis|blood group|prescription)\s*[:=-]/i },
  { key: 'case_ref', label: 'FIR / MLC / case reference number', pattern: /\b(?:FIR|MLC|CASE)[\s#:/-]*[A-Z0-9-]{3,}\b/i },
];

/**
 * Strips HTML/control characters, secrets, and sensitive personal/location identifiers.
 */
export function redactSensitiveText(input = '', options = {}) {
  const cleaned = sanitizePlainText(input, options);
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const [pattern, label] of EXTRA_REDACTION_PATTERNS) {
    out = out.replace(pattern, label);
  }
  return out.trim();
}

/**
 * Returns human-readable labels for sensitive data detected in raw text BEFORE redaction.
 */
export function detectSensitiveDataHints(input = '') {
  const text = typeof input === 'string' ? input : '';
  if (!text.trim()) return [];
  const matches = [];
  for (const check of SENSITIVE_HINT_CHECKS) {
    if (check.pattern.test(text)) matches.push(check.label);
  }
  return matches;
}

/**
 * Strict official-URL sanitizer: allows only https/http URLs without credentials or control chars.
 * Optionally enforces official Indian government domains (.gov.in / .nic.in).
 */
export function sanitizeOfficialUrl(rawUrl, { requireGovDomain = false } = {}) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  if (!requireGovDomain) return safe;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isGov =
      host === 'gov.in' ||
      host.endsWith('.gov.in') ||
      host === 'nic.in' ||
      host.endsWith('.nic.in');
    return isGov ? safe : '';
  } catch {
    return '';
  }
}
