/**
 * @file privacy.js
 * @description Strict HTTPS authority URL validation, PII detection & redaction,
 * anti-blanket-apprentice-status and anti-legal-adjudication claim guardrails, and
 * CWE-1236 CSV formula neutralization for Issue #3308.
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=]?\s*\d{9,18}\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|pin|mpin|cvv|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;

const PII_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

const BLANKET_TRAINEE_CLAIM_PATTERNS = [
  /\b(?:every|all)\s+(?:workplace\s+)?(?:trainee|trainees|intern|interns|probationer|probationers)\s+(?:is|are)\s+(?:automatically|legally)\s+(?:an?\s+)?apprentice/i,
  /\b(?:unregistered|verbal)\s+(?:trainee|intern|apprenticeship)\s+(?:automatically\s+)?(?:grants|gives|proves)\s+(?:statutory\s+)?(?:apprentice\s+status|section\s*18|naps|nats)\b/i,
  /\b(?:offer\s+letter\s+alone|company\s+trainee\s+letter\s+alone)\s+(?:creates|establishes|proves)\s+(?:a\s+)?registered\s+apprenticeship\s+contract\b/i,
];

const UNSAFE_ADJUDICATION_PATTERNS = [
  /\b(?:civic[\s-]?help[\s-]?setu|this\s+(?:tool|navigator|report))\s+(?:legally\s+)?(?:rules|adjudicates|certifies|proves|guarantees)\s+(?:back\s+pay|compensation|guilt|violation|apprentice\s+status)\b/i,
  /\b(?:employer\s+is\s+(?:criminally\s+)?guilty|proves?\s+criminal\s+fraud|corrupt\s+adviser|bribe|kickback)\b/i,
];

/**
 * Validates that an external link uses HTTPS without embedded credentials and resolves
 * to an allowlisted official authority domain.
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
 * Scans user-supplied text for personal/financial/credential identifiers (PII) that must
 * stay out of grievance drafts and local exports.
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
 * Rejects blanket assumptions that every workplace trainee is legally an apprentice, as well
 * as unsupported adjudication or criminal accusation claims.
 * @param {string} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (BLANKET_TRAINEE_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Do not assert that every workplace trainee or unregistered intern is legally an apprentice under the Apprentices Act, 1961. State your actual contract registration status (NAPS/NATS ID or unregistered offer letter) and ask the competent authority to clarify.',
    );
  }
  if (UNSAFE_ADJUDICATION_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Frame your note with observable contract, attendance, and stipend facts without claiming binding legal adjudication or criminal guilt from this guide.',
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
