/**
 * @file privacy.js
 * @description Strict HTTPS official-portal allowlisting, child-identity & PII
 * scanning/redaction (supporting JJ Act Sec. 74 privacy-by-default), unsafe
 * guarantee/submission claim checks, and CWE-1236-safe CSV neutralization for
 * Issue #3299.
 */

import { safeHttpUrl, safeTelHref } from '../../utils/safeContent.js';
import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const SPACED_12_DIGIT_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const COMPACT_12_DIGIT_PATTERN = /\b\d{12}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:otp|password|passcode|pin|secret_?key|auth_?token)\b\s*(?:is|:|=)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi;
const CHILD_IDENTITY_LABEL_PATTERN =
  /\b(?:child(?:'s)?\s*name|student\s*name|father(?:'s)?\s*name|mother(?:'s)?\s*name|guardian\s*name|date\s*of\s*birth|dob|roll\s*(?:no|number)|admission\s*(?:no|number)|udise\s*pen|apaar\s*(?:id|no|number)|school\s*name|home\s*address)\b\s*(?:is|:|=)\s*[^\n,;]{2,}/gi;

const SENSITIVE_DETECTORS = [
  { category: 'child_identity', label: 'Explicit child/family identifying field (name, DOB, roll/admission no., PEN/APAAR, or school/address)', pattern: CHILD_IDENTITY_LABEL_PATTERN },
  { category: 'email', label: 'Email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'Indian mobile number', pattern: PHONE_PATTERN },
  { category: 'twelve_digit_spaced', label: '12-digit Aadhaar/PEN-like identifier', pattern: SPACED_12_DIGIT_PATTERN },
  { category: 'twelve_digit_compact', label: '12-digit Aadhaar/PEN-like number', pattern: COMPACT_12_DIGIT_PATTERN },
  { category: 'pan', label: 'PAN identifier', pattern: PAN_PATTERN },
  { category: 'ifsc', label: 'IFSC code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI handle', pattern: UPI_PATTERN },
  { category: 'bank_account', label: 'Bank account number', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'credential', label: 'OTP / Password / PIN', pattern: CREDENTIAL_PATTERN },
];

const UNSAFE_CLAIM_PATTERNS = [
  /\b(?:guaranteed|100%\s*certain|automatic|definitely\s+(?:approved|sanctioned|admitted|granted))\s+(?:sponsorship|foster\s+care|after\s*care|school\s+admission|transfer\s+certificate|rs\.?|inr|₹)/i,
  /\b(?:guaranteed|assured)\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*(?:\.\d+)?\s*(?:per\s*month|monthly|sponsorship|grant)/i,
  /\bcivic\s*help\s*setu\s+(?:submits|files|approves|sanctions|enrols|enrolls|grants|transfers\s+udise)/i,
];

/**
 * Validates that an official portal URL uses strict HTTPS, has no embedded
 * credentials, and belongs to an allowlisted official domain (exact or subdomain).
 * @param {string | null | undefined} rawUrl
 * @param {{ allowedHosts?: readonly string[] }} [options]
 * @returns {{ valid: boolean, status: 'verified' | 'unlisted_host' | 'insecure_http' | 'invalid_url' | 'unavailable', normalizedUrl: string, host: string }}
 */
export function isOfficialPortalUrl(rawUrl, { allowedHosts = ALLOWED_OFFICIAL_HOSTS } = {}) {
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
 * Validates helpline tel: href safely via shared safeContent helper.
 * @param {string | null | undefined} phoneNumber
 * @returns {string}
 */
export function safeHelplineHref(phoneNumber) {
  return safeTelHref(phoneNumber);
}

/**
 * Scans text for child-identifying data, 12-digit Aadhaar/PEN IDs, contact details,
 * bank details, and credentials.
 * @param {string | null | undefined} text
 * @returns {{ hasSensitive: boolean, findings: Array<{ category: string, label: string }> }}
 */
export function scanSensitiveChildInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, findings: [] };
  }
  const findings = [];
  for (const detector of SENSITIVE_DETECTORS) {
    detector.pattern.lastIndex = 0;
    if (detector.pattern.test(text)) {
      findings.push({ category: detector.category, label: detector.label });
    }
    detector.pattern.lastIndex = 0;
  }
  return { hasSensitive: findings.length > 0, findings };
}

/**
 * Redacts detected child-identifying data, PII, bank details, and credentials.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function redactSensitiveChildText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(CHILD_IDENTITY_LABEL_PATTERN, '[REDACTED-CHILD-DETAIL]')
    .replace(CREDENTIAL_PATTERN, '[REDACTED-CREDENTIAL]')
    .replace(UPI_PATTERN, '[REDACTED-UPI]')
    .replace(EMAIL_PATTERN, '[REDACTED-EMAIL]')
    .replace(BANK_ACCOUNT_PATTERN, '[REDACTED-BANK-ACCOUNT]')
    .replace(SPACED_12_DIGIT_PATTERN, '[REDACTED-ID]')
    .replace(COMPACT_12_DIGIT_PATTERN, '[REDACTED-ID]')
    .replace(PAN_PATTERN, '[REDACTED-PAN]')
    .replace(IFSC_PATTERN, '[REDACTED-IFSC]')
    .replace(PHONE_PATTERN, '[REDACTED-PHONE]');
}

/**
 * Blocks unsafe statements asserting guaranteed sponsorship/admission outcomes or
 * official submissions by Civic Help Setu.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeSponsorshipClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Do not record guaranteed sponsorship approval, guaranteed monthly disbursal, guaranteed school admission, or claims that this offline navigator submits official applications.',
    );
  }
  return { hasUnsafeClaim: reasons.length > 0, reasons };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and redacts child/family PII
 * before quoting CSV cells.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const cleaned = redactSensitiveChildText(String(value ?? '')).replace(/\r\n|\r|\n/g, ' ');
  const trimmedLeading = cleaned.replace(/^[\s\uFEFF\u00A0]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(cleaned) || /^[=+\-@\t\r]/.test(trimmedLeading);
  const safe = needsPrefix ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}
