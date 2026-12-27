/**
 * Privacy, PII detection, redaction, and safe export helpers for the
 * Road Excavation Permission & Utility Restoration Coordination Explorer (#6109).
 *
 * Reuses inspectStringForPII from the shared piiLeakageGuardService.
 * Never requests passwords, OTPs, full identity numbers, bank credentials,
 * or unnecessary personal documents.
 */

import { inspectStringForPII } from '../../services/piiLeakageGuardService.js';

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'password',
  'passcode',
  'otp',
  'pin',
  'aadhaar',
  'aadhar',
  'pan',
  'passport',
  'voterId',
  'drivingLicence',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'cvv',
  'cardNumber',
  'phone',
  'mobile',
  'email',
  'homeAddress',
  'personalDocument',
  'secret',
  'token',
  'authorization',
]);

const EXTRA_PATTERNS = [
  {
    type: 'AADHAAR_REDACTED',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    type: 'PAN_REDACTED',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'IFSC_REDACTED',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    type: 'UPI_REDACTED',
    regex: /\b[a-zA-Z0-9._-]{2,}@(okicici|okaxis|okhdfcbank|oksbi|ybl|ibl|paytm|upi|apl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    type: 'EMAIL_REDACTED',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'PHONE_REDACTED',
    regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'CREDENTIAL_KEYWORD_REDACTED',
    regex: /\b(?:otp|password|passcode|pin|cvv|bearer)\s*[:=#]?\s*[^\s,;]{3,}/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    type: 'LONG_NUMERIC_ID_REDACTED',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    type: 'LABELED_NAME_REDACTED',
    regex: /\b(?:resident|citizen|applicant|engineer|contractor\s+contact|je|ae|caller|complainant)\s*:\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '[REDACTED-PERSON]',
  },
];

/**
 * Redacts sensitive personal identifiers, credentials, emails, phone numbers,
 * and financial strings from free-text user notes or logs.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') {
    return { text: '', redacted: false, findings: [] };
  }
  let text = input;
  const findings = [];

  for (const rule of EXTRA_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      findings.push(rule.type);
      rule.regex.lastIndex = 0;
      text = text.replace(rule.regex, rule.replacement);
    }
  }

  // Secondary check using shared repository PII guard
  const guardResult = inspectStringForPII(text);
  const redacted = findings.length > 0;
  return {
    text,
    redacted,
    findings: [...new Set(findings)],
    remainingViolations: guardResult.clean ? [] : guardResult.violations.map((v) => v.type),
  };
}

/**
 * Checks an object recursively for forbidden sensitive credential / identity keys.
 */
export function findForbiddenKeys(value, path = '') {
  const hits = [];
  if (!value || typeof value !== 'object') return hits;
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenKeys(item, `${path}[${index}]`));
    });
    return hits;
  }
  const forbiddenLower = new Set(FORBIDDEN_SENSITIVE_KEYS.map((k) => k.toLowerCase()));
  for (const key of Object.keys(value)) {
    const currentPath = path ? `${path}.${key}` : key;
    if (forbiddenLower.has(key.toLowerCase())) {
      hits.push(currentPath);
    } else if (value[key] && typeof value[key] === 'object') {
      hits.push(...findForbiddenKeys(value[key], currentPath));
    }
  }
  return hits;
}

/**
 * Recursively strips forbidden sensitive keys and redacts string values before
 * logging or exporting.
 */
export function sanitizeForLogOrExport(value) {
  if (typeof value === 'string') return redactSensitiveText(value).text;
  if (Array.isArray(value)) return value.map((item) => sanitizeForLogOrExport(item));
  if (!value || typeof value !== 'object') return value;

  const forbiddenLower = new Set(FORBIDDEN_SENSITIVE_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (forbiddenLower.has(key.toLowerCase())) continue;
    out[key] = sanitizeForLogOrExport(val);
  }
  return out;
}

/**
 * Neutralizes spreadsheet formula injection prefixes for safe CSV downloads.
 */
export function csvSafeCell(value) {
  const str = redactSensitiveText(String(value ?? '')).text.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSafeCsv(headers, rows) {
  const headerLine = headers.map((h) => csvSafeCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => csvSafeCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\n');
}

/**
 * Checks whether a URL is a safe HTTPS URL without embedded credentials.
 */
export function isSafeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL points to an official Indian government domain (.gov.in / .nic.in).
 */
export function isOfficialGovDomain(rawUrl) {
  if (!isSafeHttpsUrl(rawUrl)) return false;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}
