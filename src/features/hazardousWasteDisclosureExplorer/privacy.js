/**
 * @file privacy.js
 * @description Safe HTTPS regulatory URL validation, personal data (PII) and restricted
 * facility-security scanning/redaction, public record sanitization, and CSV formula-injection
 * protection (CWE-1236) for the Industrial Hazardous-Waste Disclosure Explorer (#3315).
 */

import { ALLOWED_REGULATORY_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_PII_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

const RESTRICTED_FACILITY_DETECTORS = [
  {
    category: 'security_layout',
    pattern: /\b(?:security\s+layout|guard\s+post\s+map|cctv\s+(?:map|blind\s*spot)|gate\s+passcode|access\s+keycard)\b/i,
  },
  {
    category: 'proprietary_formula',
    pattern: /\b(?:proprietary\s+batch\s+formula|trade\s+secret\s+recipe|plant\s+control\s+password)\b/i,
  },
];

const FORBIDDEN_PUBLIC_RECORD_KEYS = new Set([
  'ownerPhone',
  'ownerEmail',
  'personalPhone',
  'personalEmail',
  'aadhaar',
  'panNumber',
  'staffHomeAddress',
  'securityLayout',
  'cctvLocations',
  'gatePasscode',
  'rawManifestPersonalInfo',
  'proprietaryFormula',
]);

/**
 * Validates that a link uses HTTPS without embedded credentials and belongs to an allowlisted
 * official regulatory host when an allowlist is provided.
 * @param {string} rawUrl
 * @param {readonly string[]} [allowedHosts]
 * @returns {{ valid: boolean, status: 'verified' | 'unlisted_host' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string, host: string }}
 */
export function isSafeRegulatoryUrl(rawUrl, allowedHosts = ALLOWED_REGULATORY_HOSTS) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, status: 'unavailable', normalizedUrl: '', host: '' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, status: 'invalid_url', normalizedUrl: '', host: '' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, status: 'invalid_url', normalizedUrl: '', host: '' };
  }
  if (parsed.protocol === 'http:') {
    return { valid: false, status: 'insecure_http', normalizedUrl: '', host: parsed.hostname.toLowerCase() };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, status: 'invalid_url', normalizedUrl: '', host: '' };
  }

  const host = parsed.hostname.toLowerCase();
  if (Array.isArray(allowedHosts) && allowedHosts.length > 0) {
    const allowed = allowedHosts.some((entry) => {
      const normalized = String(entry).toLowerCase();
      return host === normalized || host.endsWith(`.${normalized}`);
    });
    if (!allowed) {
      return { valid: false, status: 'unlisted_host', normalizedUrl: '', host };
    }
  }

  return { valid: true, status: 'verified', normalizedUrl: parsed.toString(), host };
}

/**
 * Scans user-provided text for personal data (PII), credentials, or restricted facility security details.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [] };

  const categories = [];
  for (const { category, pattern } of [...SENSITIVE_PII_DETECTORS, ...RESTRICTED_FACILITY_DETECTORS]) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
    }
    pattern.lastIndex = 0;
  }

  return { blocked: categories.length > 0, categories };
}

/**
 * Deterministically redacts emails, phone numbers, ID numbers, financial codes, and credential strings.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const applyMask = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  applyMask(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-2)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Strips restricted personal/security fields and redacts inline PII from a record before display.
 * @param {object} record
 * @returns {{ sanitized: object | null, strippedFields: string[] }}
 */
export function sanitizePublicRecord(record) {
  if (!record || typeof record !== 'object') {
    return { sanitized: null, strippedFields: [] };
  }

  const strippedFields = [];
  const sanitized = {};
  for (const [key, value] of Object.entries(record)) {
    if (FORBIDDEN_PUBLIC_RECORD_KEYS.has(key)) {
      strippedFields.push(key);
      continue;
    }
    if (typeof value === 'string') {
      sanitized[key] = redactSensitiveText(value).text;
    } else {
      sanitized[key] = value;
    }
  }
  return { sanitized, strippedFields };
}

/**
 * Neutralizes spreadsheet formula injection characters (CWE-1236) and escapes CSV quotes.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\s]+/, '');
  const guarded =
    /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}
