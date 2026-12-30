/**
 * @file privacy.js
 * @description Privacy-by-design helpers reusing Civic Help Setu shared
 * safeContent, asyncRetryPolicyService, and stormwaterAccountability patterns.
 * Prevents sensitive identifier storage, enforces allowlisted official HTTPS
 * links, redacts PII before local persistence, and neutralizes CSV formulas.
 */

import { PROHIBITED_PII_PATTERNS } from '../../constants/stormwaterAccountability.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_GPS_PATTERN = /\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g;
const EXTRA_LABELED_NAME_PATTERN =
  /\b(name|resident|complainant|owner|contractor|engineer|applicant|contact|person)\s*[:=-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/gi;

const OFFICIAL_DOMAIN_RE = /\.(?:gov|nic)\.in$/i;

export function sanitizeText(value, max = 300, multiline = false) {
  return sanitizePlainText(value, { max, multiline });
}

export function sanitizePublicError(err, fallback = 'Operation could not be completed safely.') {
  return sanitizeErrorMessage(err, fallback);
}

export function sanitizeAssetCode(value, max = 36) {
  return sanitizePlainText(value, { max, multiline: false })
    .toUpperCase()
    .replace(/[^A-Z0-9/_-]/g, '');
}

/**
 * Checks whether a structured code or identifier field contains forbidden PII
 * or sensitive credentials, reusing shared PROHIBITED_PII_PATTERNS.
 */
export function containsSensitiveIdentifier(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const text = value.trim();
  if (PROHIBITED_PII_PATTERNS.some((entry) => entry.regex.test(text))) {
    return true;
  }
  if (EXTRA_GPS_PATTERN.test(text)) {
    EXTRA_GPS_PATTERN.lastIndex = 0;
    return true;
  }
  return /\b(?:aadhaar|pan|otp|password|biometric|fingerprint|bearer)\b/i.test(text);
}

/**
 * Redacts Aadhaar, PAN, phones, emails, credentials/OTPs, IFSC, UPI, cards,
 * exact house/flat addresses, vehicle plates, GPS coordinates, and labeled names.
 */
export function redactSensitiveText(input, max = 600) {
  const original = typeof input === 'string' ? input : '';
  const redactions = [];
  let text = sanitizePlainText(original, { max: Math.max(max * 2, 1200), multiline: false });

  for (const entry of PROHIBITED_PII_PATTERNS) {
    const globalRegex = new RegExp(entry.regex.source, entry.regex.flags.includes('g') ? entry.regex.flags : `${entry.regex.flags}g`);
    text = text.replace(globalRegex, () => {
      redactions.push(entry.id);
      return `[REDACTED-${entry.id.toUpperCase()}]`;
    });
  }

  text = text.replace(EXTRA_GPS_PATTERN, () => {
    redactions.push('gps');
    return '[REDACTED-GPS]';
  });

  text = text.replace(EXTRA_LABELED_NAME_PATTERN, (_match, label) => {
    redactions.push('name');
    return `${label}: [REDACTED-NAME]`;
  });

  return {
    sanitized: sanitizePlainText(text, { max, multiline: false }),
    redactions: [...new Set(redactions)],
  };
}

/**
 * Allows strictly credential-free HTTPS URLs.
 * When `officialOnly` is true, requires `.gov.in` or `.nic.in` hostname.
 */
export function getSafeHttpsUrl(value, { officialOnly = false } = {}) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  if (!officialOnly) return normalized;
  try {
    const parsed = new URL(normalized);
    return OFFICIAL_DOMAIN_RE.test(parsed.hostname) ? normalized : '';
  } catch {
    return '';
  }
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
