/**
 * @file privacy.js
 * @description Strict HTTPS authority URL validation, PII detection & redaction,
 * anti-illegality-inference guardrails (forbidding legal conclusions from map overlays
 * or unverified citizen reports), and CWE-1236 CSV neutralization for Issue #3311.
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

const OVERLAY_ILLEGALITY_PATTERNS = [
  /\b(?:map\s+overlay|gis\s+overlay|satellite\s+(?:image|overlay|map)|atlas\s+(?:layer|polygon|map)|citizen\s+(?:report|photo|observation)|unverified\s+(?:report|overlay))\s+(?:proves?|confirms?|establishes?)\s+(?:an?\s+)?(?:illegal|unlawful|encroachment|violation|crime)\b/i,
  /\b(?:definitely|undoubtedly|conclusively|confirmed)\s+(?:illegal|unlawful)\s+(?:encroachment|construction|filling|reclamation|activity)\b/i,
  /\b(?:proves?\s+illegality|legally\s+proves?\s+(?:a\s+)?violation|guilty\s+of\s+(?:encroachment|criminal)|corrupt\s+officer|bribe|kickback)\b/i,
];

const UNCONFIRMED_STATUS_PATTERNS = [
  /\b(?:legally\s+notified\s+solely\s+by\s+(?:nwia|vedas|atlas|satellite|overlay)|atlas\s+polygon\s+is\s+(?:a\s+)?legally\s+notified\s+boundary)\b/i,
  /\b(?:guaranteed\s+exempt|definitely\s+not\s+a\s+wetland|proves?\s+(?:the\s+)?(?:land|plot|parcel)\s+is\s+(?:legally\s+)?(?:exempt|unrestricted|clear)\s+without)\b/i,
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
 * of representation drafts and local exports.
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
 * Scans text for illegality assertions inferred from map overlays or unverified citizen
 * reports, as well as unconfirmed legal status / exemption claims.
 * @param {string} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (OVERLAY_ILLEGALITY_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Do not infer or assert illegality, encroachment, or misconduct solely from map overlays or unverified citizen reports. Frame your text as a factual request for the competent authority to verify Gazette boundaries and permission records.',
    );
  }
  if (UNCONFIRMED_STATUS_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Do not treat an atlas polygon as a legally notified boundary or claim statutory exemption without official Rule 7 Gazette and cadastral verification.',
    );
  }
  return { hasUnsafeClaim: reasons.length > 0, reasons };
}

/**
 * Neutralizes CSV cells against spreadsheet formula injection (CWE-1236) and redacts PII.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const cleaned = redactSensitiveText(str).replace(/\r\n|\r|\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
