/**
 * @file privacy.js
 * @description Strict HTTPS official-host allowlisting, sensitive PII / credential scanning
 * and redaction, unsafe amount/outcome prediction blocking, and CWE-1236-safe CSV export
 * helpers for Issue #3303.
 */

import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi;
const CREDENTIAL_PATTERN = /\b(?:otp|password|passcode|pin|secret_?key|auth_?token)\b\s*(?:is|:|=)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi;

const SENSITIVE_DETECTORS = [
  { category: 'email', label: 'Email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'Indian mobile number', pattern: PHONE_PATTERN },
  { category: 'aadhaar', label: 'Aadhaar-like 12-digit number', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: '12-digit identity number', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', label: 'PAN identifier', pattern: PAN_PATTERN },
  { category: 'ifsc', label: 'IFSC code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI handle', pattern: UPI_PATTERN },
  { category: 'bank_account', label: 'Bank account number', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'credential', label: 'OTP / Password / PIN', pattern: CREDENTIAL_PATTERN },
];

const UNSAFE_PREDICTION_AND_CLAIM_PATTERNS = [
  /\b(?:guaranteed|will\s+definitely\s+(?:get|receive|win|award)|entitled\s+to\s+exactly)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*(?:\.\d+)?/i,
  /\b(?:guaranteed|fixed|mandatory)\s+\d{1,2}\s*%\s+(?:of\s+)?(?:salary|income|maintenance|alimony)\b/i,
  /\b(?:100%|guaranteed|certain)\s+(?:chance\s+of\s+)?(?:winning|maintenance|interim\s+order|eviction|revocation)\b/i,
  /\bcivic\s*help\s*setu\s+(?:calculates|predicts|grants|orders|files|submits)\b/i,
];

/**
 * Verifies that an authority link uses strict HTTPS without embedded credentials and
 * belongs to an allowlisted official `.gov.in` / `.nic.in` host.
 * @param {string | null | undefined} rawUrl
 * @param {{ allowedHosts?: readonly string[] }} [options]
 * @returns {{ valid: boolean, status: 'verified' | 'unlisted_host' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string, host: string }}
 */
export function isSafeAuthorityUrl(rawUrl, { allowedHosts = ALLOWED_OFFICIAL_HOSTS } = {}) {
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
 * Scans text for sensitive PII, bank details, or credentials.
 * @param {string | null | undefined} text
 * @returns {{ hasSensitive: boolean, categories: string[], labels: string[] }}
 */
export function scanSensitiveInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, categories: [], labels: [] };
  }
  const categories = [];
  const labels = [];
  for (const detector of SENSITIVE_DETECTORS) {
    detector.pattern.lastIndex = 0;
    if (detector.pattern.test(text)) {
      categories.push(detector.category);
      labels.push(detector.label);
    }
    detector.pattern.lastIndex = 0;
  }
  return { hasSensitive: categories.length > 0, categories, labels };
}

/**
 * Redacts PII, bank details, and credentials deterministically from text.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(CREDENTIAL_PATTERN, '[REDACTED-CREDENTIAL]')
    .replace(UPI_PATTERN, '[REDACTED-UPI]')
    .replace(EMAIL_PATTERN, '[REDACTED-EMAIL]')
    .replace(BANK_ACCOUNT_PATTERN, '[REDACTED-BANK-ACCOUNT]')
    .replace(AADHAAR_SPACED_PATTERN, '[REDACTED-ID]')
    .replace(AADHAAR_COMPACT_PATTERN, '[REDACTED-ID]')
    .replace(PAN_PATTERN, '[REDACTED-PAN]')
    .replace(IFSC_PATTERN, '[REDACTED-IFSC]')
    .replace(PHONE_PATTERN, '[REDACTED-PHONE]');
}

/**
 * Blocks notes asserting predicted maintenance amounts, percentage entitlements, or guaranteed outcomes.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_PREDICTION_AND_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Do not state predicted rupee amounts, fixed salary percentages, or guaranteed court/tribunal outcomes; record neutral factual questions and documents to ask counsel about.',
    );
  }
  return { hasUnsafeClaim: reasons.length > 0, reasons };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and redacts PII before quoting CSV cells.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const cleaned = redactSensitiveText(String(value ?? '')).replace(/\r\n|\r|\n/g, ' ');
  const trimmedLeading = cleaned.replace(/^[\s\uFEFF\xA0]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(cleaned) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safe = needsPrefix ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}
