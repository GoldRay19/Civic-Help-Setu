/**
 * @file privacy.js
 * @description Privacy, URL allowlisting, unsafe-promise scanning, and CWE-1236-safe
 * CSV helpers for Issue #3306: Labour-Inspection Complaint Confidentiality and Follow-Up Guide.
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const SENSITIVE_PATTERNS = [
  {
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    label: 'Indian mobile number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|axl|paytm|upi)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    label: 'Bank account number (9–18 digits)',
    regex: /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-BANK-ACCOUNT]',
  },
  {
    label: 'OTP / Password / Credential token',
    regex: /\b(?:otp|password|passcode|pin|secret|token)\s*(?:is|:|=)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
];

const UNSAFE_PROMISE_PATTERNS = [
  /\b(?:100%|complete|total|absolute|guaranteed)\s+anonymity\b/i,
  /\bpromise(?:s|d)?\s+(?:of\s+)?anonymity\b/i,
  /\bemployer\s+(?:can\s+never|will\s+never|cannot\s+ever)\s+(?:know|find\s+out|identify)\b/i,
  /\bguarantee(?:s|d)?\s+(?:an?\s+)?(?:inspection|raid|penalty|prosecution|recovery|back[\s-]?wages?|outcome)\b/i,
  /\bwill\s+definitely\s+(?:inspect|fine|arrest|recover)\b/i,
  /\bcivic\s*help\s*setu\s+(?:files|submits|enforces|orders|verifies)\b/i,
];

/**
 * Verifies that a URL uses strict HTTPS and belongs to an allowlisted official authority host.
 * @param {string | null | undefined} url
 * @returns {boolean}
 */
export function isSafeAuthorityUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_AUTHORITY_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

/**
 * Redacts PII, bank identifiers, and secrets from user-supplied text.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let output = text;
  for (const { regex, replacement } of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    output = output.replace(regex, replacement);
  }
  return output;
}

/**
 * Scans text for accidental PII or secrets before local storage or brief generation.
 * @param {string | null | undefined} text
 * @returns {{ hasSensitiveData: boolean, matches: string[] }}
 */
export function scanSensitiveInput(text) {
  if (typeof text !== 'string' || !text) {
    return { hasSensitiveData: false, matches: [] };
  }
  const matches = [];
  for (const { label, regex } of SENSITIVE_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(text)) {
      matches.push(label);
    }
  }
  return { hasSensitiveData: matches.length > 0, matches };
}

/**
 * Rejects text that promises guaranteed anonymity or guaranteed enforcement outcomes.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_PROMISE_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Remove promises of guaranteed anonymity or guaranteed inspection/enforcement outcomes; state factual dates, workplace facts, and reference numbers only.',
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
