/**
 * @file privacy.js
 * @description Strict HTTPS official-directory URL allowlisting, sensitive PII / credential
 * scanning and redaction, unsafe route/outcome claim detection, Quick-Exit URL validation,
 * and CWE-1236-safe CSV export helpers for Issue #3302.
 */

import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import { ALLOWED_OFFICIAL_HOSTS, SAFE_QUICK_EXIT_URL } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:otp|password|passcode|pin|secret_?key|auth_?token)\b\s*(?:is|:|=)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi;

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

const UNSAFE_CLAIM_PATTERNS = [
  /\b(?:guaranteed|100%\s*certain|will\s+definitely\s+(?:grant|pass|win|award))\s+(?:protection\s+order|residence\s+order|custody|compensation|maintenance|rs\.?|inr|₹)/i,
  /\b(?:guaranteed|fixed|mandatory)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*(?:\.\d+)?\s*(?:compensation|maintenance|monetary\s+relief)/i,
  /\bcivic\s*help\s*setu\s+(?:files|submits|notifies\s+police|sends\s+dir|alerts\s+protection\s+officer|grants\s+order)/i,
];

/**
 * Verifies that an official authority or directory URL uses strict HTTPS without
 * embedded credentials and belongs to an allowlisted official domain.
 * @param {string | null | undefined} rawUrl
 * @param {{ allowedHosts?: readonly string[] }} [options]
 * @returns {{ valid: boolean, status: 'verified' | 'unlisted_host' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string, host: string }}
 */
export function isOfficialDirectoryUrl(rawUrl, { allowedHosts = ALLOWED_OFFICIAL_HOSTS } = {}) {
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

  const safe = safeHttpUrl(rawUrl);
  if (!safe || parsed.protocol !== 'https:') {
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

  return { valid: true, status: 'verified', normalizedUrl: safe, host };
}

/**
 * Validates helpline tel: href values safely via shared safeContent helper.
 * @param {string | null | undefined} phoneNumber
 * @returns {string}
 */
export function safeHelplineHref(phoneNumber) {
  return safeTelHref(phoneNumber);
}

/**
 * Resolves a safe HTTPS destination for Quick Exit, rejecting javascript:/data:/http:.
 * @param {string | null | undefined} [candidateUrl]
 * @returns {string}
 */
export function resolveSafeQuickExitUrl(candidateUrl = SAFE_QUICK_EXIT_URL) {
  const safe = safeHttpUrl(candidateUrl);
  if (safe && safe.startsWith('https://')) {
    return safe;
  }
  return SAFE_QUICK_EXIT_URL;
}

/**
 * Scans local notes for raw PII, identity numbers, financial details, or credentials.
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
 * Deterministically redacts PII, financial identifiers, and credentials from text.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  const cleaned = sanitizePlainText(text ?? '', { max: 2000, multiline: true });
  if (!cleaned) return '';
  return cleaned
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
 * Detects unsafe assertions claiming guaranteed court outcomes, fixed monetary amounts,
 * or automatic official filing / notification by Civic Help Setu.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeRouteClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Do not record guaranteed court outcomes, fixed monetary award promises, or claims that this offline tool files official reports or notifies authorities automatically.',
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
  const trimmedLeading = cleaned.replace(/^[\s\uFEFF\u00A0]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(cleaned) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safe = needsPrefix ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}
