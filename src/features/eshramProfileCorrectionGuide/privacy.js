/**
 * @file privacy.js
 * @description Record-safety, PII/OTP/full-ID detection, URL allowlisting, false benefit-claim
 * rejection, and CWE-1236-safe CSV sanitization for Issue #3304.
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const SENSITIVE_PATTERNS = [
  {
    label: '16-digit Aadhaar Virtual ID (VID)',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-16-DIGIT-ID]',
  },
  {
    label: '12-digit Aadhaar or full e-Shram UAN number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-12-DIGIT-ID]',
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
    label: 'Labeled bank account number (9–18 digits)',
    regex: /\b(?:acct|account|a\/c|passbook|bank)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-BANK-ACCOUNT]',
  },
  {
    label: 'Unmasked 11 or 13–18 digit account/identity number',
    regex: /\b(?:\d{11}|\d{13,18})\b/g,
    replacement: '[REDACTED-LONG-NUMBER]',
  },
  {
    label: 'OTP, PIN, password, or credential token',
    regex:
      /\b(?:otp|one[\s-]?time[\s-]?password|passcode|password|mpin|pin|cvv|secret|token)\s*(?:is|:|=|-)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
];

const UNSAFE_CLAIM_PATTERNS = [
  /\bguarantee(?:s|d)?\s+(?:a\s+|an\s+)?(?:monthly\s+)?(?:cash|payout|money|pension|insurance|benefit|scheme|job|approval)\b/i,
  /\bautomatic(?:ally)?\s+(?:deposits?|pays?|transfers?|grants?|enrols?|enrolls?)\s+(?:cash|money|pension|benefits?|welfare\s+board)\b/i,
  /\be-?shram\s+(?:card|registration|uan)\s+(?:alone\s+)?(?:guarantees?|gives?\s+monthly\s+cash|replaces?\s+state\s+welfare\s+board)\b/i,
  /\bcivic\s*help\s*setu\s+(?:submits?|updates?|modifies?|verifies?|approves?)\s+(?:official|e-?shram|uidai|government)\b/i,
];

/**
 * Verifies that a URL uses strict HTTPS and belongs to an allowlisted official domain.
 * @param {string | null | undefined} url
 * @returns {boolean}
 */
export function isSafeAuthorityUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_AUTHORITY_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

/**
 * Redacts PII, full identity numbers, bank identifiers, and OTP/credential tokens.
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
 * Scans user-entered text for accidental OTPs, full 12-digit Aadhaar/UAN numbers,
 * bank account numbers, IFSC, PAN, phone, or email before saving locally.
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
 * Rejects false claims promising guaranteed scheme benefits or automated official edits.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, reasons: string[] }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, reasons: [] };
  }
  const reasons = [];
  if (UNSAFE_CLAIM_PATTERNS.some((re) => re.test(text))) {
    reasons.push(
      'Remove claims that e-Shram registration alone guarantees a specific benefit, monthly payout, or automatic State welfare-board enrolment, or that Civic Help Setu submits official updates.',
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
