/**
 * Privacy-by-design guards, non-echoing PII scanning, GPS rounding,
 * safe official-link validation, and CSV formula-injection protection
 * for the District Child Nutrition Centre Coverage, Growth Monitoring
 * and Referral Follow-Up Dashboard (#5797).
 *
 * Reuses safeHttpUrl / sanitizePlainText from src/utils/safeContent.js
 * and sanitizeErrorMessage from src/services/asyncRetryPolicyService.js.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';

export const FORBIDDEN_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarnumber',
  'uid',
  'pan',
  'pannumber',
  'mobile',
  'phone',
  'phonenumber',
  'email',
  'emailaddress',
  'dob',
  'dateofbirth',
  'childname',
  'minorname',
  'babyname',
  'studentname',
  'mothername',
  'fathername',
  'guardianname',
  'parentname',
  'beneficiaryname',
  'beneficiaryid',
  'poshanid',
  'rchid',
  'rationcard',
  'rationcardnumber',
  'rationid',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'ifsccode',
  'password',
  'passcode',
  'otp',
  'secret',
  'token',
  'apikey',
  'latitude',
  'longitude',
  'lat',
  'lng',
  'exactaddress',
  'homeaddress',
  'streetaddress',
  'weightkg',
  'heightcm',
  'muacmm',
  'zscore',
  'clinicaldiagnosis',
  'medicalrecord',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_KEYS);

const SENSITIVE_RULES = Object.freeze([
  {
    code: 'aadhaar_number',
    label: 'Possible Aadhaar / 12-digit ID number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    code: 'pan_number',
    label: 'Possible PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    code: 'mobile_number',
    label: 'Possible personal phone/mobile number',
    pattern: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    code: 'email_address',
    label: 'Possible email address',
    pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    code: 'ifsc_code',
    label: 'Possible bank IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    code: 'bank_account',
    label: 'Possible bank account reference',
    pattern: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    code: 'beneficiary_registry_id',
    label: 'Possible ration card, RCH, or Poshan beneficiary ID',
    pattern: /\b(?:ration|rc|bpl|aay|phh|rch|poshan)\s*(?:card|id|no\.?|number|#|:)\s*[A-Z0-9/-]{5,20}\b/gi,
    replacement: '[REDACTED-REGISTRY-ID]',
  },
  {
    code: 'minor_or_family_name',
    label: 'Possible child, mother, or beneficiary name cue',
    pattern: /\b(?:child|minor|baby|infant|kid|beneficiary|mother|father|guardian|parent)\s*(?:name)?\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,35}/gi,
    replacement: '[REDACTED-PERSON-NAME]',
  },
  {
    code: 'date_of_birth',
    label: 'Possible date of birth',
    pattern: /\b(?:dob|date of birth|born)\s*[:=-]?\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi,
    replacement: '[REDACTED-DOB]',
  },
  {
    code: 'credential_or_otp',
    label: 'Possible OTP, password, or bearer token',
    pattern: /\b(?:otp|password|passwd|bearer\s+[A-Za-z0-9._-]+|api[_-]?key)\s*[:=-]?\s*[A-Za-z0-9._-]{3,}/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    code: 'clinical_measurement',
    label: 'Individual child clinical/growth measurement',
    pattern: /\b(?:weight|height|length|muac|z-?score)\s*[:=-]\s*-?\d+(?:\.\d+)?\s*(?:kg|g|cm|mm|sd)?\b/gi,
    replacement: '[REDACTED-CLINICAL-VALUE]',
  },
  {
    code: 'data_uri',
    label: 'Embedded data URI / file payload',
    pattern: /data:[a-z0-9/+.-]+;[a-z0-9=;,+-]*[A-Za-z0-9+/=]{12,}/gi,
    replacement: '[REDACTED-DATA-URI]',
  },
]);

const PRECISE_GPS_RE = /(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})/g;

function normalizeKeyName(key) {
  return String(key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function roundCoordinatePair(latStr, lonStr) {
  const lat = Number(latStr);
  const lon = Number(lonStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '[REDACTED-GPS]';
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return '[REDACTED-GPS]';
  return `${lat.toFixed(2)}, ${lon.toFixed(2)} (~1 km approx)`;
}

/**
 * Validates that a URL is an HTTPS official Indian government domain
 * (.gov.in or .nic.in), with no embedded credentials or control characters.
 */
export function isOfficialGovHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'gov.in' ||
      host.endsWith('.gov.in') ||
      host === 'nic.in' ||
      host.endsWith('.nic.in')
    );
  } catch {
    return false;
  }
}

export function safeOfficialUrl(value) {
  return isOfficialGovHttpsUrl(value) ? safeHttpUrl(value) : '';
}

/**
 * Recursively finds any disallowed PII/credential/clinical keys in an object.
 */
export function findForbiddenKeys(value, prefix = '', depth = 0) {
  if (!value || typeof value !== 'object' || depth > 6) return [];
  const hits = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, `${prefix}[${index}]`, depth + 1));
    });
    return hits;
  }
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(normalizeKeyName(key))) {
      hits.push(path);
    }
    if (item && typeof item === 'object') {
      hits.push(...findForbiddenKeys(item, path, depth + 1));
    }
  }
  return hits;
}

/**
 * Recursively strips forbidden keys without mutating the source object.
 */
export function stripForbiddenKeys(value, depth = 0) {
  if (depth > 6) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item, depth + 1));
  }
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEY_SET.has(normalizeKeyName(key))) continue;
    out[key] = stripForbiddenKeys(item, depth + 1);
  }
  return out;
}

/**
 * Non-echoing scan for sensitive identifiers, minor cues, credentials,
 * individual clinical measurements, embedded data URIs, and precise GPS.
 * Never returns the raw matched value.
 */
export function scanForSensitiveContent(input) {
  const text = typeof input === 'string' ? input : '';
  if (!text.trim()) return { hasSensitiveData: false, issues: [] };

  const issues = [];
  for (const rule of SENSITIVE_RULES) {
    const rx = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (rx.test(text)) {
      issues.push({ code: rule.code, label: rule.label });
    }
  }

  const gpsRx = new RegExp(PRECISE_GPS_RE.source, PRECISE_GPS_RE.flags);
  if (gpsRx.test(text)) {
    issues.push({
      code: 'precise_gps',
      label: 'Precise GPS coordinates (rounded to ~1 km for privacy)',
    });
  }

  return {
    hasSensitiveData: issues.length > 0,
    issues,
  };
}

/**
 * Sanitizes free text, strips HTML/control chars, redacts sensitive data,
 * and rounds high-precision GPS coordinates to ~1 km.
 */
export function redactSensitiveText(input, { max = 500, multiline = true } = {}) {
  if (typeof input !== 'string') {
    return { text: '', redactions: [], hadSensitiveData: false };
  }
  let text = sanitizePlainText(input, { max: Math.max(max, 2000), multiline });
  const redactions = [];

  for (const rule of SENSITIVE_RULES) {
    const rx = new RegExp(rule.pattern.source, rule.pattern.flags);
    let matched = false;
    text = text.replace(rx, () => {
      matched = true;
      return rule.replacement;
    });
    if (matched) redactions.push(rule.code);
  }

  const gpsRx = new RegExp(PRECISE_GPS_RE.source, PRECISE_GPS_RE.flags);
  let gpsMatched = false;
  text = text.replace(gpsRx, (_, lat, lon) => {
    gpsMatched = true;
    return roundCoordinatePair(lat, lon);
  });
  if (gpsMatched) redactions.push('precise_gps_rounded');

  return {
    text: text.trim().slice(0, max),
    redactions,
    hadSensitiveData: redactions.length > 0,
  };
}

/**
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR)
 * and redacts sensitive text before CSV quoting.
 */
export function sanitizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const redacted = redactSensitiveText(raw, { max: 500, multiline: false }).text;
  const formulaSafe = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes error messages using the shared retry policy sanitizer plus
 * local child-nutrition sensitive-content redaction.
 */
export function safeSanitizeError(error, fallback = 'An unexpected local error occurred. Please retry.') {
  const base = sanitizeErrorMessage(error, fallback);
  return redactSensitiveText(base, { max: 240, multiline: false }).text || fallback;
}
