import { redactPersonalData, redactSecrets, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Keys blocked anywhere inside state, exports, local storage, or drafts.
 * Protects privacy for probation, rehabilitation, aftercare, and counselling seekers.
 */
export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'password',
  'passcode',
  'credential',
  'credentials',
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
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'passport',
  'passportNumber',
  'epic',
  'voterId',
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'base64',
  'documentScan',
  'idProof',
  'caseFile',
  'fullName',
  'personName',
  'applicantName',
  'clientName',
  'probationerName',
  'juvenileName',
  'childName',
  'prisonerName',
  'inmateName',
  'officerName',
  'homeAddress',
  'shelterAddress',
  'residentialAddress',
  'exactLocation',
  'gps',
  'coordinates',
  'latitude',
  'longitude',
  'phone',
  'phoneNumber',
  'mobile',
  'email',
  'firNumber',
  'cnrNumber',
  'caseNumber',
  'prisonerId',
  'inmateId',
  'convictNumber',
  'probationOrderNumber',
  'offenceDetails',
  'offenseDetails',
  'medicalHistory',
  'diagnosis',
  'substanceHistory',
  'therapyNotes',
  'incidentNarrative',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_SENSITIVE_KEYS.map((key) => key.toLowerCase()));

const EXTRA_SECRET_PATTERNS = [
  /\b(?:otp|pin|mpin|passcode|password|pwd|cvv)\s*[:=-]?\s*[A-Za-z0-9@#$_*!-]{3,}\b/gi,
  /\b(?:secret|credential|auth[_-]?code)\s*[:=]\s*[^\s,;]+/gi,
];

const EXTRA_PERSONAL_PATTERNS = [
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm)\b/gi, '[REDACTED_UPI]'],
  [/(?<![\d/:-])\d{9,18}(?![\d/:-])/g, '[REDACTED_NUMBER]'],
  // Court, police, prison, or probation reference identifiers (must include digits to avoid matching prose)
  [/\b(?:FIR|CNR|GD|DD|NCR|WP|CRIM|SC|CC|ST|JJB|CWC|UT|PRN|INM|PROB)(?:[/:#-]|\s+)(?=[A-Z0-9/:-]*\d)[A-Z0-9]{2,}(?:[/:#-][A-Z0-9]+)*\b/g, '[REDACTED_CASE_REF]'],
  [/\b(?:name|client|probationer|juvenile|prisoner|inmate|applicant|officer|guardian)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi, '[REDACTED_NAME]'],
  [/\b(?:address|house\s*no\.?|flat\s*no\.?|shelter\s*location|street)\s*[:=-]\s*[^\n;]{4,80}/gi, '[REDACTED_ADDRESS]'],
];

const SCAN_RULES = Object.freeze([
  {
    code: 'credential_or_otp',
    label: 'Credential, password, token, or OTP-like value detected',
    pattern: /\b(?:otp|pin|mpin|passcode|password|pwd|cvv|bearer|api[_-]?key|access[_-]?token|refresh[_-]?token|secret|credential)\s*[:=-]?\s*[^\s,;]{3,}|\beyJ[A-Za-z0-9_-]{6,}|\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]+|\bAIza[0-9A-Za-z_-]{20,}/i,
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
    code: 'case_or_custody_reference',
    label: 'FIR, CNR, JJB/CWC, prison, or probation case reference detected',
    pattern: /\b(?:FIR|CNR|GD|DD|NCR|WP|CRIM|JJB|CWC|PRN|INM|PROB)(?:[/:#-]|\s+)(?=[A-Z0-9/:-]*\d)[A-Z0-9]{2,}(?:[/:#-][A-Z0-9]+)*\b/i,
  },
  {
    code: 'financial_identifier',
    label: 'IFSC or UPI financial identifier detected',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b|\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm)\b/i,
  },
  {
    code: 'gps_coordinates',
    label: 'GPS coordinates or exact location pair detected',
    pattern: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
  },
  {
    code: 'personal_name_or_address',
    label: 'Labeled personal name or physical/shelter address detected',
    pattern: /\b(?:name|client|probationer|juvenile|prisoner|inmate|applicant|guardian)\s*[:=-]\s*[A-Z][a-z]+|\b(?:address|house\s*no\.?|flat\s*no\.?|shelter\s*location)\s*[:=-]\s*[^\n;]{4,}/i,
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
 * Recursively finds forbidden keys (returns key paths only, never values).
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
 * Non-echoing scanner: returns generic codes and labels only, never the matched text.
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

export function sanitizeAndRedactText(value, { max = 1000, multiline = true } = {}) {
  const plain = sanitizePlainText(value ?? '', { max: Math.max(max * 2, 1800), multiline });
  if (!plain) return '';
  let out = redactSecrets(plain);
  out = EXTRA_SECRET_PATTERNS.reduce((acc, pattern) => acc.replace(pattern, '[REDACTED_SECRET]'), out);
  out = redactPersonalData(out);
  out = EXTRA_PERSONAL_PATTERNS.reduce((acc, [pattern, label]) => acc.replace(pattern, label), out);
  out = out.replace(/data:(?:image|application|audio|video)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/gi, '[REMOVED_EMBEDDED_FILE]');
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

export function safeHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function isOfficialGovHttpsUrl(value) {
  const safe = safeHttpsUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
    return host === 'gov.in' || host === 'nic.in' || host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function safeShareableOfficialUrl(value) {
  if (!isOfficialGovHttpsUrl(value)) return '';
  return stripUrlForSharing(value);
}
