/**
 * Privacy-by-design helpers for the Public University Disability Accommodation
 * and Accessible Examination Compliance Tracker (#5799).
 *
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js to avoid duplicating sanitization logic.
 */

import { redactPersonalData, redactSecrets, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'password',
  'passcode',
  'otp',
  'pin',
  'mpin',
  'token',
  'accessToken',
  'refreshToken',
  'idToken',
  'sessionToken',
  'apiKey',
  'secret',
  'authorization',
  'credential',
  'credentials',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'passport',
  'passportNumber',
  'voterId',
  'epic',
  'udid',
  'udidNumber',
  'disabilityCertificateNumber',
  'certificateNumber',
  'diagnosis',
  'medicalHistory',
  'medicalRecord',
  'clinicalNotes',
  'healthCondition',
  'rollNumber',
  'enrollmentNumber',
  'registrationNumber',
  'studentId',
  'studentName',
  'applicantName',
  'fullName',
  'guardianName',
  'scribeName',
  'phone',
  'phoneNumber',
  'mobile',
  'email',
  'homeAddress',
  'residentialAddress',
  'gps',
  'coordinates',
  'latitude',
  'longitude',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'dataUrl',
  'base64',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_SENSITIVE_KEYS.map((key) => key.toLowerCase()));

const EXTRA_SECRET_PATTERNS = [
  /\b(?:otp|pin|mpin|passcode|password|cvv)\s*[:=-]\s*[A-Za-z0-9@#$_*!-]{3,}\b/gi,
  /\bpwd\s*[:=-]\s*[A-Za-z0-9@#$_*!-]{3,}\b/gi,
  /\b(?:secret|credential|auth[_-]?code)\s*[:=]\s*[^\s,;]+/gi,
];

const EXTRA_PERSONAL_PATTERNS = [
  [/\bUDID[-/\s]?[A-Z0-9]{6,20}\b/gi, '[REDACTED_UDID]'],
  [/\b(?:roll|reg(?:istration)?|enroll(?:ment)?)\s*(?:no\.?|number|id)?\s*[:=#-]\s*[A-Z0-9/-]{4,20}\b/gi, '[REDACTED_STUDENT_ID]'],
  [/\b(?:diagnosis|diagnosed\s+with|disability\s+cert(?:ificate)?\s*(?:no\.?|number)?)\s*[:=-]\s*[^\n.;]{2,80}/gi, '[REDACTED_HEALTH_INFO]'],
  [/\b(?:name|student|applicant|scribe|guardian)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi, '[REDACTED_NAME]'],
];

const SCAN_RULES = Object.freeze([
  {
    code: 'credential_or_otp',
    label: 'Credential, password, token, or OTP-like value detected',
    pattern:
      /\b(?:otp|pin|mpin|passcode|password|cvv|bearer|api[_-]?key|access[_-]?token|refresh[_-]?token|secret|credential)\s*[:=-]\s*[^\s,;]{3,}|\bpwd\s*[:=-]\s*[^\s,;]{3,}|\b(?:otp|pin|mpin|passcode|password)\s+\d{4,}\b|\bBearer\s+[A-Za-z0-9._~+/=-]+|\beyJ[A-Za-z0-9_-]{6,}|\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]+|\bAIza[0-9A-Za-z_-]{20,}/i,
  },
  {
    code: 'aadhaar_number',
    label: 'Aadhaar-like 12-digit identifier detected',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan_or_id_number',
    label: 'PAN, Voter ID, or Passport-like identifier detected',
    pattern: /\b(?:[A-Z]{5}[0-9]{4}[A-Z]|[A-Z]{3}[0-9]{7}|[A-PR-WY][0-9]{7})\b/i,
  },
  {
    code: 'udid_or_certificate',
    label: 'UDID or disability certificate number detected',
    pattern: /\bUDID[-/\s]?[A-Z0-9]{6,20}\b|\bdisability\s+cert(?:ificate)?\s*(?:no\.?|number)\s*[:=#-]?\s*[A-Z0-9/-]{4,20}\b/i,
  },
  {
    code: 'student_identifier',
    label: 'Roll, registration, or enrollment number detected',
    pattern: /\b(?:roll|reg(?:istration)?|enroll(?:ment)?)\s*(?:no\.?|number|id)\s*[:=#-]\s*[A-Z0-9/-]{4,20}\b/i,
  },
  {
    code: 'medical_details',
    label: 'Labeled diagnosis or medical history detected',
    pattern: /\b(?:diagnosis|diagnosed\s+with|medical\s+history|clinical\s+note)\s*[:=-]\s*\S+/i,
  },
  {
    code: 'phone_number',
    label: 'Phone or mobile number detected',
    pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
  },
  {
    code: 'email_address',
    label: 'Email address detected',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
  },
  {
    code: 'gps_coordinates',
    label: 'GPS coordinates or exact location pair detected',
    pattern: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
  },
  {
    code: 'personal_name_labeled',
    label: 'Labeled personal name detected',
    pattern: /\b(?:name|student|applicant|scribe|guardian)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/i,
  },
  {
    code: 'data_uri_or_upload',
    label: 'Embedded file or data URI payload detected',
    pattern: /data:(?:image|application|audio|video)\/[a-z0-9.+-]+;base64,/i,
  },
]);

export function isForbiddenSensitiveKey(key) {
  return typeof key === 'string' && FORBIDDEN_KEY_SET.has(key.trim().toLowerCase());
}

/**
 * Returns only forbidden key paths, never the values stored under them.
 */
export function findForbiddenKeys(value, pathPrefix = '', depth = 0) {
  if (!value || typeof value !== 'object' || depth > 8) return [];
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      found.push(...findForbiddenKeys(item, `${pathPrefix}[${index}]`, depth + 1));
    });
    return found;
  }
  for (const [key, item] of Object.entries(value)) {
    const fullPath = pathPrefix ? `${pathPrefix}.${key}` : key;
    if (isForbiddenSensitiveKey(key)) {
      found.push(fullPath);
    } else if (item && typeof item === 'object') {
      found.push(...findForbiddenKeys(item, fullPath, depth + 1));
    }
  }
  return found;
}

export function stripForbiddenKeys(value, depth = 0) {
  if (value === null || typeof value !== 'object' || depth > 8) return value;
  if (Array.isArray(value)) return value.map((item) => stripForbiddenKeys(item, depth + 1));
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    if (isForbiddenSensitiveKey(key)) continue;
    clean[key] = stripForbiddenKeys(item, depth + 1);
  }
  return clean;
}

/**
 * Non-echoing sensitive-content scan. Returns generic rule codes and labels
 * only — never echoes the matched substring back into UI alerts or logs.
 */
export function scanForSensitiveContent(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitiveData: false, issues: [] };
  }
  const issues = SCAN_RULES
    .filter((rule) => rule.pattern.test(text))
    .map((rule) => ({ code: rule.code, label: rule.label }));
  return { hasSensitiveData: issues.length > 0, issues };
}

export function sanitizeAndRedactText(value, { max = 1200, multiline = true } = {}) {
  const plain = sanitizePlainText(value ?? '', { max: Math.max(max * 2, 2000), multiline });
  if (!plain) return '';
  let out = redactSecrets(plain);
  out = EXTRA_SECRET_PATTERNS.reduce((acc, pattern) => acc.replace(pattern, '[REDACTED_SECRET]'), out);
  out = redactPersonalData(out);
  out = EXTRA_PERSONAL_PATTERNS.reduce((acc, [pattern, label]) => acc.replace(pattern, label), out);
  out = out.replace(
    /data:(?:image|application|audio|video)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi,
    '[REMOVED_EMBEDDED_FILE]',
  );
  return sanitizePlainText(out, { max, multiline });
}

export function sanitizeExportPayload(value, depth = 0) {
  if (typeof value === 'string') return sanitizeAndRedactText(value, { max: 2000 });
  if (value === null || typeof value !== 'object') return value;
  if (depth > 8) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) return value.map((item) => sanitizeExportPayload(item, depth + 1));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (isForbiddenSensitiveKey(key)) continue;
    out[key] = sanitizeExportPayload(item, depth + 1);
  }
  return out;
}

const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze(['.gov.in', '.nic.in', '.ac.in', '.edu.in']);
const OFFICIAL_EXACT_HOSTS = Object.freeze(['gov.in', 'nic.in', 'ac.in', 'edu.in']);

export function isAllowedOfficialHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
    if (OFFICIAL_EXACT_HOSTS.includes(host)) return true;
    return OFFICIAL_DOMAIN_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function safeShareableOfficialUrl(value) {
  if (!isAllowedOfficialHttpsUrl(value)) return '';
  return stripUrlForSharing(value);
}
