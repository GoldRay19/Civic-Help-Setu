/**
 * @file privacy.js
 * @description Privacy, redaction, public-view exclusion, and official-URL allowlist
 * controls for Child Protection Service Referral and Case-Safe Follow-Up Directory
 * (Issues #6859 & #6879), aligned with Section 74 of the JJ Act, 2015.
 */

import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';

export const FORBIDDEN_PUBLIC_KEYS = Object.freeze([
  'childName',
  'minorName',
  'victimName',
  'survivorName',
  'childPhoto',
  'photoUrl',
  'schoolName',
  'homeAddress',
  'address',
  'parentName',
  'guardianName',
  'complainantName',
  'dob',
  'dateOfBirth',
  'aadhaar',
  'pan',
  'passport',
  'phone',
  'mobile',
  'email',
  'otp',
  'password',
  'bankAccount',
  'upiId',
  'ifsc',
  'caseNarrative',
  'privateNotes',
  'summaryNotes',
  'nonIdentifyingSummary',
  'incidentDetails',
  'medicalNotes',
  'caseReference',
  'referenceId',
  'maskedReference',
  'localDistrictNote',
  'rawInput',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_PUBLIC_KEYS.map((key) => key.toLowerCase()));

const REDACTION_RULES = [
  {
    type: 'credential',
    regex: /\b(otp|password|passcode|pin|secret|api[_ -]?key|bearer)\s*[:=-]\s*([^\s,;]{3,})/gi,
    replacement: (_m, label) => `${label}: [REDACTED-CREDENTIAL]`,
  },
  {
    type: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'passport',
    regex: /\b[A-PR-WY][1-9]\d{6}\b/g,
    replacement: '[REDACTED-PASSPORT]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    type: 'email',
    regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'upi',
    regex: /\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-UPI]',
  },
  {
    type: 'phone',
    regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'landline',
    regex: /\b0\d{2,4}[\s-]\d{6,8}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'labeled_identity',
    regex:
      /\b(child|minor|victim|survivor|student|resident|ward|boy|girl|parent|guardian|complainant|name|school|address|house|flat|dob|born|age|fir|cwc\s*ref|docket|case\s*id|case\s*no|account)\s*[:=-]\s*([^\n,;]{1,60})/gi,
    replacement: (_m, label) => `${label}: [REDACTED-IDENTITY]`,
  },
  {
    type: 'honorific_name',
    regex: /\b(Master|Baby|Kumari|Ms\.|Mrs\.|Mr\.|Shri|Smt\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED-NAME]',
  },
  {
    type: 'long_numeric_id',
    regex: /\b\d{9,}\b/g,
    replacement: '[REDACTED-ID]',
  },
];

/**
 * Inspects free text for personal, financial, credential, or child-identifying patterns.
 * Returns structured detection flags without storing the sensitive text externally.
 */
export function detectSensitiveData(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { hasSensitive: false, types: [] };
  }
  const types = new Set();
  for (const rule of REDACTION_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(input)) {
      types.add(rule.type);
    }
  }
  return {
    hasSensitive: types.size > 0,
    types: Array.from(types),
  };
}

/**
 * Redacts detected sensitive or child-identifying information from free text.
 * Safe for both personal session-only summaries and redacted issue report templates.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  let output = input;
  for (const rule of REDACTION_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    output = output.replace(matcher, (...args) =>
      typeof rule.replacement === 'function' ? rule.replacement(...args) : rule.replacement,
    );
  }
  return output.trim();
}

/**
 * Validates an optional short, non-identifying local-only reference label
 * (e.g., "REF-MH-2026-XX04"). Rejects emails, phone numbers, Aadhaar-like numbers,
 * and labeled/honorific personal identifiers.
 */
export function validateMaskedReference(rawValue) {
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!value) {
    return { valid: true, value: '', error: '' };
  }
  if (value.length < 4 || value.length > 32) {
    return {
      valid: false,
      value,
      error: 'Use 4 to 32 characters for a masked local label (e.g., REF-MH-2026-XX04), or leave blank.',
    };
  }
  if (detectSensitiveData(value).hasSensitive) {
    return {
      valid: false,
      value,
      error: 'Remove phone numbers, Aadhaar/ID digits, emails, or names from the local reference label.',
    };
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9/_-]{3,31}$/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Use only letters, numbers, hyphens, underscores, or slashes (no spaces or personal names).',
    };
  }
  if (/\d{7,}/.test(value.replace(/[^\d]/g, ''))) {
    return {
      valid: false,
      value,
      error: 'Avoid full official case numbers or long digit strings — mask trailing digits (e.g., XX04).',
    };
  }
  return { valid: true, value, error: '' };
}

/**
 * Removes forbidden child-identifying and private keys recursively and redacts
 * any remaining string fields before displaying data in a public-safe preview.
 */
export function sanitizePublicRecord(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactSensitiveText(value);
  if (Array.isArray(value)) return value.map((item) => sanitizePublicRecord(item));
  if (typeof value !== 'object') return value;

  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      continue;
    }
    clean[key] = sanitizePublicRecord(entry);
  }
  return clean;
}

/**
 * Validates that an external link uses HTTPS, contains no embedded credentials,
 * and matches the exact allowed official government hostname list.
 */
export function safeOfficialHttpsUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const hostname = parsed.hostname.toLowerCase();
    const allowSet = new Set(allowedHosts.map((host) => host.toLowerCase()));
    if (!allowSet.has(hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}
