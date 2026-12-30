/**
 * @file privacy.js
 * @description URL allowlisting, PII detection/redaction, unsafe-claim guards,
 * and CWE-1236-safe CSV neutralization for Issue #6457:
 * District Factory Safety Inspection Notice and Worker Complaint Escalation Guide.
 */

import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const SENSITIVE_PATTERNS = [
  {
    label: 'Indian mobile number',
    regex: /(?:\+91[\s-]?|\b)[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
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
    label: 'Bank account number',
    regex: /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-BANK]',
  },
  {
    label: 'OTP / Password / Credential',
    regex: /\b(?:otp|password|passcode|pin|secret|token)(?:\s*(?:is|:|=)\s*[A-Za-z0-9!@#$%^&*_-]{4,}|\s+(?=[A-Za-z0-9!@#$%^&*_-]*\d)[A-Za-z0-9!@#$%^&*_-]{4,})\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
];

const IDENTITY_LABEL_PATTERN = /\b(?:my name is|complainant\s*[:=-]|employee\s*id\s*[:=-]|emp\s*id\s*[:=-]|badge\s*no\.?\s*[:=-]|uan\s*[:=-]?\s*\d{12})\b/i;

const UNSAFE_CLAIM_PATTERNS = [
  /\b(?:100%|complete|total|absolute|guaranteed)\s+anonymity\b/i,
  /\bpromise(?:s|d)?\s+(?:of\s+)?anonymity\b/i,
  /\bguarantee(?:s|d)?\s+(?:an?\s+)?(?:inspection|raid|penalty|prosecution|recovery|closure|outcome)\b/i,
  /\bcivic\s*help\s*setu\s+(?:files|submits|enforces|orders|verifies|approves)\b/i,
  /\beligibility\s+(?:is\s+)?(?:confirmed|verified|guaranteed)\b/i,
];

/**
 * Checks whether a URL uses strict HTTPS on an allowlisted official government host.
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
 * Redacts PII, bank identifiers, and secrets from free text.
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
 * Detects personal identifiers or complainant-identity markers before local storage.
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
  if (IDENTITY_LABEL_PATTERN.test(text)) {
    matches.push('Complainant identity / employee ID / UAN marker');
  }
  return { hasSensitiveData: matches.length > 0, matches };
}

/**
 * Flags claims that promise anonymity, enforcement outcomes, or official submission/verification.
 * @param {string | null | undefined} text
 * @returns {{ hasUnsafeClaim: boolean, message: string }}
 */
export function scanUnsafeClaims(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasUnsafeClaim: false, message: '' };
  }
  if (UNSAFE_CLAIM_PATTERNS.some((re) => re.test(text))) {
    return {
      hasUnsafeClaim: true,
      message:
        'Remove promises of guaranteed anonymity, enforcement outcomes, or claims that this guide submits or verifies eligibility.',
    };
  }
  return { hasUnsafeClaim: false, message: '' };
}

/**
 * Neutralizes CSV cells against formula injection (CWE-1236) and strips PII.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const redacted = redactSensitiveText(raw).replace(/\r\n|\r|\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
