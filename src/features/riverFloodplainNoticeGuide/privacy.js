/**
 * @file privacy.js
 * @description Strict HTTPS .gov.in/.nic.in URL allowlist validation, personal data (PII)
 * scanning and redaction, unsafe flood-prediction / legal-determination guarding, and
 * CWE-1236 CSV neutralization for the River Floodplain Notice Guide (#3313).
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;

const PII_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

const UNSAFE_FLOOD_PREDICTION_PATTERNS = [
  /\b(?:will\s+never\s+flood|never\s+flood(?:s|ed)?|100%\s*flood[\s-]*(?:safe|free|proof)|guaranteed\s+flood[\s-]*(?:safe|free)|zero\s+flood\s+risk)\b/i,
  /\b(?:flood\s+depth\s+(?:is|will\s+be)\s+(?:guaranteed|exactly)|safe\s+to\s+build\s+without\s+(?:drainage|flood)\s+risk)\b/i,
];

const UNCONFIRMED_LEGAL_CLAIM_PATTERNS = [
  /\b(?:legally\s+restricted\s+without\s+notification|proves?\s+the\s+parcel\s+is\s+(?:legally\s+)?(?:restricted|unrestricted|clear|exempt)|guaranteed\s+construction\s+right)\b/i,
  /\b(?:confirmed\s+corrupt|bribe|kickback|criminal\s+conspiracy\s+by\s+officer)\b/i,
];

/**
 * Validates that an external link uses HTTPS without embedded credentials and resolves to
 * an allowlisted official authority host.
 * @param {string} rawUrl
 * @param {readonly string[]} [allowedHosts]
 * @returns {{ valid: boolean, status: 'verified' | 'unlisted_host' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string, host: string }}
 */
export function isSafeAuthorityUrl(rawUrl, allowedHosts = ALLOWED_AUTHORITY_HOSTS) {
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
    return {
      valid: false,
      status: 'insecure_http',
      normalizedUrl: '',
      host: parsed.hostname.toLowerCase(),
    };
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
 * Scans user-supplied text for personal contact/identity data (PII) that should stay out
 * of public-objection templates and local exports.
 * @param {string} text
 * @returns {{ hasSensitive: boolean, categories: string[] }}
 */
export function scanSensitiveInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, categories: [] };
  }
  const found = [];
  for (const detector of PII_DETECTORS) {
    detector.pattern.lastIndex = 0;
    if (detector.pattern.test(text)) {
      found.push(detector.category);
    }
    detector.pattern.lastIndex = 0;
  }
  return { hasSensitive: found.length > 0, categories: found };
}

/**
 * Redacts personal data (PII) from text before rendering or exporting notes.
 * @param {string} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(EMAIL_PATTERN, '[REDACTED-EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED-PHONE]')
    .replace(AADHAAR_SPACED_PATTERN, '[REDACTED-ID]')
    .replace(AADHAAR_COMPACT_PATTERN, '[REDACTED-ID]')
    .replace(PAN_PATTERN, '[REDACTED-PAN]')
    .replace(IFSC_PATTERN, '[REDACTED-IFSC]')
    .replace(UPI_PATTERN, '[REDACTED-UPI]')
    .replace(CREDENTIAL_PATTERN, '[REDACTED-CREDENTIAL]');
}

/**
 * Scans text for unsafe flood-safety predictions or unconfirmed legal determinations.
 * @param {string} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_FLOOD_PREDICTION_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Contains an unsafe flood prediction or flood-immunity claim (e.g., claiming a parcel will never flood or is 100% flood-safe). State observable survey/elevation facts instead.',
    );
  }
  if (UNCONFIRMED_LEGAL_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Contains an unconfirmed legal determination or unverified accusation. Limit text to factual map, survey, and notification references.',
    );
  }
  return { hasUnsafeClaim: reasons.length > 0, reasons };
}

/**
 * Neutralizes CSV cells against spreadsheet formula injection (CWE-1236).
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const cleaned = redactSensitiveText(str).replace(/\r\n|\r|\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
