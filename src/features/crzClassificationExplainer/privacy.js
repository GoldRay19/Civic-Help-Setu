/**
 * @file privacy.js
 * @description Strict HTTPS official-host allowlisting, personal data (PII) scanning and
 * redaction, parcel-level legal-determination / unsafe-claim blocking, and CWE-1236 CSV
 * formula-injection sanitization for Issue #3312.
 */

import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;
const PRECISE_COORDS_PATTERN = /-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/g;

const PII_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'precise_gps', pattern: PRECISE_COORDS_PATTERN },
];

const UNSAFE_PARCEL_CLAIM_PATTERNS = [
  /\b(?:parcel|plot|survey\s*(?:no|number)?)\s+(?:is\s+)?(?:legally\s+)?(?:exempt|clear\s+of\s+crz|outside\s+all\s+crz|approved\s+for\s+construction\s+without\s+clearance)\b/i,
  /\b(?:guaranteed\s+(?:crz\s+)?clearance|guaranteed\s+building\s+permission|legally\s+certified\s+non[\s-]*crz)\b/i,
  /\b(?:proves?\s+the\s+plot\s+is\s+(?:legally\s+)?(?:exempt|permitted|unrestricted))\b/i,
  /\b(?:confirmed\s+corrupt|bribe|kickback|criminal\s+conspiracy\s+by\s+officer)\b/i,
];

/**
 * Validates that an external link uses HTTPS without embedded credentials and belongs to
 * an allowlisted official authority host (or `.example` only for explicit illustrative demos).
 * @param {string} rawUrl
 * @param {{ allowedHosts?: readonly string[], allowIllustrativeExample?: boolean }} [options]
 * @returns {{ valid: boolean, status: 'verified' | 'illustrative_demo' | 'unlisted_host' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string, host: string }}
 */
export function isSafeAuthorityUrl(
  rawUrl,
  { allowedHosts = ALLOWED_OFFICIAL_HOSTS, allowIllustrativeExample = false } = {},
) {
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
  if (allowIllustrativeExample && host.endsWith('.example')) {
    return { valid: true, status: 'illustrative_demo', normalizedUrl: parsed.toString(), host };
  }

  const allowed = Array.isArray(allowedHosts)
    ? allowedHosts.some((entry) => {
        const normalized = String(entry).toLowerCase();
        return host === normalized || host.endsWith(`.${normalized}`);
      })
    : false;

  if (!allowed) {
    return { valid: false, status: 'unlisted_host', normalizedUrl: '', host };
  }

  return { valid: true, status: 'verified', normalizedUrl: parsed.toString(), host };
}

/**
 * Scans text for sensitive personal/identity patterns.
 * @param {string} text
 * @returns {{ hasSensitive: boolean, categories: string[] }}
 */
export function scanSensitiveInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, categories: [] };
  }
  const categories = [];
  for (const detector of PII_DETECTORS) {
    detector.pattern.lastIndex = 0;
    if (detector.pattern.test(text)) {
      categories.push(detector.category);
    }
    detector.pattern.lastIndex = 0;
  }
  return { hasSensitive: categories.length > 0, categories };
}

/**
 * Deterministically redacts personal data, credentials, and 5+ decimal GPS coordinates.
 * @param {string} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(CREDENTIAL_PATTERN, '[REDACTED-CREDENTIAL]')
    .replace(UPI_PATTERN, '[REDACTED-UPI]')
    .replace(EMAIL_PATTERN, '[REDACTED-EMAIL]')
    .replace(AADHAAR_SPACED_PATTERN, '[REDACTED-ID]')
    .replace(AADHAAR_COMPACT_PATTERN, '[REDACTED-ID]')
    .replace(PAN_PATTERN, '[REDACTED-PAN]')
    .replace(VOTER_ID_PATTERN, '[REDACTED-VOTER-ID]')
    .replace(IFSC_PATTERN, '[REDACTED-IFSC]')
    .replace(PHONE_PATTERN, '[REDACTED-PHONE]')
    .replace(PRECISE_COORDS_PATTERN, '[REDACTED-GPS]');
}

/**
 * Detects unsafe parcel-level legal certainty claims or defamatory assertions.
 * @param {string} text
 * @returns {{ hasUnsafeClaim: boolean, matchedReasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, matchedReasons: [] };
  }
  const matchedReasons = [];
  for (const pattern of UNSAFE_PARCEL_CLAIM_PATTERNS) {
    if (pattern.test(text)) {
      matchedReasons.push(
        'Do not assert parcel-level legal determinations, guaranteed CRZ exemptions, or unverified accusations; stick to factual map/notice observations and authority verification requests.',
      );
      break;
    }
  }
  return { hasUnsafeClaim: matchedReasons.length > 0, matchedReasons };
}

/**
 * Neutralizes CWE-1236 spreadsheet formula injection before quoting CSV cells.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const raw = String(value ?? '');
  const trimmedLeading = raw.replace(/^[\s\uFEFF\xA0]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
