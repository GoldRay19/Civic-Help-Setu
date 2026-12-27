/**
 * @file privacy.js
 * @description Authority URL allowlist checks, PII detection & redaction, unsafe/binding
 * claim guardrails, and CWE-1236-safe CSV neutralization for Issue #3307.
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?[6-9]\d{9}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}\s\d{4}\s\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(?:aadhaar|uidai|aadhar)[\s:#-]*\d{12}\b/gi;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const BANK_ACCOUNT_PATTERN =
  /\b(?:acct|account|a\/c|acc)(?:\s+(?:no\.?|number))?[\s.:#-]*\d{9,18}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:okicici|oksbi|okhdfcbank|okaxis|ybl|ibl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:otp|pin|password|passcode|secret|uan[\s_-]*password|epfo[\s_-]*password)[\s:=#-]*[a-z0-9@#$_-]{3,}/gi;

const PII_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

const UNSAFE_BINDING_CLAIM_PATTERNS = [
  /\b(?:civic\s+help\s+setu|this\s+(?:tool|calculator|planner))\s+(?:legally\s+)?(?:awards?|orders?|guarantees?|certifies?|proves?|adjudicates?)\s+(?:gratuity|payout|interest|eligibility|back\s+pay|compensation)\b/i,
  /\b(?:employer\s+is\s+(?:criminally\s+)?guilty|proves?\s+criminal\s+fraud|corrupt\s+authority|bribe|kickback)\b/i,
  /\b(?:every\s+employee|all\s+workers?)\s+(?:automatically\s+)?(?:gets?|qualif(?:y|ies)\s+for)\s+gratuity\s+regardless\s+of\s+(?:tenure|coverage|10\s+employees)\b/i,
];

/**
 * Validates that an external link uses HTTPS without embedded credentials and resolves
 * to an allowlisted official authority domain.
 * @param {string | null | undefined} rawUrl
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
 * Scans user-supplied text for personal, banking, or credential identifiers (PII).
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
    if (detector.pattern.test(text) && !found.includes(detector.category)) {
      found.push(detector.category);
    }
    detector.pattern.lastIndex = 0;
  }
  return { hasSensitive: found.length > 0, categories: found };
}

/**
 * Redacts personal data (PII) and financial/credential strings from text.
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
    .replace(BANK_ACCOUNT_PATTERN, '[REDACTED-BANK-ACCOUNT]')
    .replace(UPI_PATTERN, '[REDACTED-UPI]')
    .replace(CREDENTIAL_PATTERN, '[REDACTED-CREDENTIAL]');
}

/**
 * Rejects unsupported binding-adjudication claims or blanket eligibility assertions.
 * @param {string} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_BINDING_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Frame your claim with factual service dates, payslip figures, and delivery proof without asserting binding adjudication from this tool or unsupported blanket eligibility/criminal claims.',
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
