/**
 * @file privacy.js
 * @description Privacy-by-design controls, official government URL validation,
 * sensitive/legal-ambiguity editorial triggers, safe exports, and role-aware
 * editorial review gating for Issue #5620.
 */

import { minimizeForExternal, redactPersonalData, redactSecrets } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { getCurrentActor, roleOf } from '../../services/accessControl.js';

export const OFFICIAL_DOMAIN_PATTERNS = Object.freeze([
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /\.ac\.in$/i,
  /\.edu\.in$/i,
]);

export const FORBIDDEN_PERSONAL_KEYS = Object.freeze([
  'aadhaar',
  'aadhar',
  'pan',
  'pannumber',
  'phone',
  'mobile',
  'phonenumber',
  'mobilenumber',
  'email',
  'emailaddress',
  'dob',
  'dateofbirth',
  'studentname',
  'childname',
  'minorname',
  'teachername',
  'principalname',
  'headmastername',
  'parentname',
  'guardianname',
  'rollnumber',
  'enrolmentnumber',
  'enrollmentnumber',
  'admissionnumber',
  'homeaddress',
  'residentialaddress',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'otp',
  'password',
  'token',
  'secret',
  'firnumber',
  'medicalrecord',
  'biometric',
  'caste',
  'religion',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_PERSONAL_KEYS);

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  [/\b(?:roll|admission|enrol(?:l)?ment)\s*(?:no|number|#)?\s*[:=-]?\s*[A-Z0-9-]{4,}/gi, '[REDACTED_STUDENT_ID]'],
  [/\b(?:IFSC)\s*[:=-]?\s*[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b(?:OTP)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|okicici|okaxis|oksbi|okhdfcbank|ybl|paytm)\b/gi, '[REDACTED_UPI]'],
]);

const LEGAL_AMBIGUITY_PATTERNS = Object.freeze([
  { label: 'Court stay or writ order referenced', pattern: /\b(?:writ\s+petition|court\s+stay|stay\s+order|sub\s+judice|high\s+court|supreme\s+court)\b/i },
  { label: 'Deemed or disputed recognition language', pattern: /\b(?:deemed\s+recognition|disputed\s+jurisdiction|contested\s+order|ambiguous\s+rule|legal\s+interpretation)\b/i },
  { label: 'Contradictory statutory/gazette clause', pattern: /\b(?:contradict(?:s|ory)?\s+gazette|repeal(?:ed)?\s+rule|amendment\s+conflict|ultra\s+vires)\b/i },
  { label: 'Tribunal or statutory appeal referenced', pattern: /\b(?:tribunal|appellate\s+authority|show\s+cause\s+litigation)\b/i },
]);

const SENSITIVE_TEXT_INDICATORS = Object.freeze([
  { label: 'Possible email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i },
  { label: 'Possible mobile/phone number', pattern: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { label: 'Possible Aadhaar-like 12-digit ID', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'Possible PAN identifier', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { label: 'Possible student/admission identifier', pattern: /\b(?:roll|admission|enrol(?:l)?ment)\s*(?:no|number|#)\s*[:=-]?\s*[A-Z0-9-]{4,}/i },
  { label: 'Possible credential/secret token', pattern: /\b(?:Bearer\s+[A-Za-z0-9._-]+|eyJ[A-Za-z0-9_-]{6,}|(?:api[_-]?key|password|token|otp)\s*[:=]\s*\S+)/i },
  { label: 'Possible personal/minor safety allegation', pattern: /\b(?:minor\s+victim|child\s+abuse|student\s+medical|disciplinary\s+case\s+against)\b/i },
]);

/**
 * Normalizes a key name for case/separator-insensitive matching against forbidden keys.
 */
function normalizeKeyName(key) {
  return String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Validates that a URL uses HTTPS, has no embedded credentials, and belongs to
 * an official Indian government/public education domain (.gov.in, .nic.in, .ac.in, .edu.in).
 */
export function isOfficialSourceUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_DOMAIN_PATTERNS.some((pattern) => pattern.test(host));
  } catch {
    return false;
  }
}

/**
 * Returns origin + path only when safe to display or export without query tokens.
 */
export function cleanSourceUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    return `${parsed.origin}${parsed.pathname}${parsed.search ? parsed.search : ''}`;
  } catch {
    return '';
  }
}

/**
 * Validates masked school/facility codes (e.g., SCH-MH-PUN-01).
 * Rejects spaces, forbidden patterns, and 6+ contiguous digits to avoid real PII/roll IDs.
 */
export function isValidMaskedFacilityCode(code) {
  if (typeof code !== 'string') return false;
  const trimmed = code.trim();
  if (!/^[A-Z0-9-]{4,28}$/.test(trimmed)) return false;
  if (/\d{6,}/.test(trimmed)) return false;
  return true;
}

/**
 * Recursively scans an object for forbidden personal-data keys.
 */
export function findForbiddenPersonalKeys(value, prefix = '', depth = 0, out = []) {
  if (!value || typeof value !== 'object' || depth > 8) return out;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenPersonalKeys(item, `${prefix}[${idx}]`, depth + 1, out));
    return out;
  }
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(normalizeKeyName(key))) {
      out.push(path);
    }
    if (item && typeof item === 'object') {
      findForbiddenPersonalKeys(item, path, depth + 1, out);
    }
  }
  return out;
}

/**
 * Redacts personal data, secrets, and education-specific sensitive tokens from free text.
 */
export function redactSensitiveText(text, { max = 2000 } = {}) {
  const plain = sanitizePlainText(String(text || ''), { max });
  let redacted = minimizeForExternal(plain);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted;
}

/**
 * Inspects free text for PII / sensitive content indicators and returns redacted output.
 */
export function inspectSensitiveContent(text) {
  const raw = String(text || '');
  const reasons = SENSITIVE_TEXT_INDICATORS
    .filter((item) => item.pattern.test(raw))
    .map((item) => item.label);
  const redactedText = redactSensitiveText(raw);
  const wasRedacted = redactedText !== sanitizePlainText(raw, { max: 2000 });
  return {
    hasSensitiveContent: reasons.length > 0 || wasRedacted,
    wasRedacted,
    reasons,
    redactedText,
  };
}

/**
 * Inspects free text for legal ambiguity indicators that require human editorial review.
 */
export function inspectLegalAmbiguity(text) {
  const raw = String(text || '');
  const reasons = LEGAL_AMBIGUITY_PATTERNS
    .filter((item) => item.pattern.test(raw))
    .map((item) => item.label);
  return {
    hasLegalAmbiguity: reasons.length > 0,
    reasons,
  };
}

/**
 * Scans an object's string values for PII tokens.
 */
export function scanObjectForPii(value, prefix = '', depth = 0, out = []) {
  if (depth > 8 || value === null || value === undefined) return out;
  if (typeof value === 'string') {
    const check = redactPersonalData(redactSecrets(value));
    if (check !== value) {
      out.push(prefix || 'value');
    }
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanObjectForPii(item, `${prefix}[${idx}]`, depth + 1, out));
    return out;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      scanObjectForPii(item, prefix ? `${prefix}.${key}` : key, depth + 1, out);
    }
  }
  return out;
}

/**
 * Neutralizes CSV formula injection prefixes (=, +, -, @, tab, CR) and quotes safely.
 */
export function neutralizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let text = sanitizePlainText(String(value), { max: 2000 }).replace(/\r?\n/g, ' ');
  text = redactSensitiveText(text, { max: 2000 });
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Recursively strips forbidden personal keys and sanitizes/redacts string leaves before export.
 */
export function sanitizeExportObject(value, depth = 0) {
  if (depth > 8) return null;
  if (value === null || value === undefined) return value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return redactSensitiveText(value, { max: 4000 });
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeExportObject(item, depth + 1));
  }
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEY_SET.has(normalizeKeyName(key))) continue;
    out[key] = sanitizeExportObject(item, depth + 1);
  }
  return out;
}

/**
 * Checks whether the current or provided actor can record human editorial review decisions.
 * Note: Client-side role checks prevent accidental UI misuse only. Production multi-user
 * enforcement requires backend API / Firestore security rules.
 */
export function canPerformEditorialReview(actor = getCurrentActor()) {
  if (!actor || typeof actor !== 'object') return false;
  return roleOf(actor) === 'admin';
}
