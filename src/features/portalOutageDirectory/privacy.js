/**
 * Privacy-by-design helpers for the Official Portal Outage Notice and Alternate
 * Service Channel Directory (#6135).
 *
 * Strictly minimizes personal data:
 * - Never requests passwords, OTPs, full identity numbers, bank credentials, or document uploads.
 * - Detects forbidden sensitive keys/patterns in records and citizen notes.
 * - Redacts sensitive values before storing drafts, writing audit logs, or building print summaries.
 */

import { sanitizePlainText } from '../../utils/safeContent.js';

const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Za-z]{5}\d{4}[A-Za-z]\b/g;
const IFSC_RE = /\b[A-Za-z]{4}0[A-Za-z0-9]{6}\b/g;
const INDIAN_MOBILE_RE = /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const OTP_OR_SECRET_VALUE_RE = /\b(otp|one[\s-]?time[\s-]?password|password|passcode|pin|cvv|mpin|secret)\s*[:=\-#]?\s*[A-Za-z0-9@#$%!^&*_-]{4,}/gi;
const BANK_ACCOUNT_RE = /\b(?:account|acct|a\/c|bank\s+no\.?)\s*[:=\-#]?\s*\d{9,18}\b/gi;
const LONG_DIGIT_RUN_RE = /\b\d{13,18}\b/g;

export const FORBIDDEN_SENSITIVE_KEY_RE =
  /(password|passcode|otp|pin|cvv|mpin|aadhaar|aadhar|pan_?no|pan_?number|bank_?account|account_?number|ifsc|credential|secret|token|biometric|passport_?no|voter_?id_?no)/i;

export const PRIVACY_NOTICE =
  'Do not enter passwords, OTPs, full Aadhaar/PAN/identity numbers, bank credentials, or unnecessary personal documents. Any matching patterns are redacted locally before saving or printing.';

/**
 * Redacts common personal/credential patterns from plain text.
 *
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, redactionCount: number, redactions: string[] }}
 */
export function redactSensitiveText(value, { max = 2000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return { text: '', redactionCount: 0, redactions: [] };

  let text = cleaned;
  const redactions = [];

  const apply = (regex, label, replacer) => {
    regex.lastIndex = 0;
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      redactions.push(...matches.map(() => label));
      text = text.replace(regex, replacer);
    }
  };

  apply(OTP_OR_SECRET_VALUE_RE, 'secret_or_otp', (_m, key) => `${key}: [REDACTED_CREDENTIAL]`);
  apply(BANK_ACCOUNT_RE, 'bank_account', '[REDACTED_BANK_ACCOUNT]');
  apply(IFSC_RE, 'ifsc', '[REDACTED_IFSC]');
  apply(AADHAAR_RE, 'aadhaar_like', '[REDACTED_ID_NUMBER]');
  apply(PAN_RE, 'pan_like', '[REDACTED_TAX_ID]');
  apply(LONG_DIGIT_RUN_RE, 'long_number', '[REDACTED_NUMBER]');
  apply(EMAIL_RE, 'email', '[REDACTED_EMAIL]');
  apply(INDIAN_MOBILE_RE, 'phone', '[REDACTED_PHONE]');

  return {
    text,
    redactionCount: redactions.length,
    redactions: [...new Set(redactions)],
  };
}

/**
 * Checks whether an object payload includes forbidden credential/ID keys or
 * unredacted sensitive patterns.
 *
 * @param {unknown} input
 * @param {string} [path]
 * @returns {{ hasViolation: boolean, findings: string[] }}
 */
export function detectSensitiveData(input, path = '') {
  const findings = [];

  const walk = (node, currentPath, depth) => {
    if (depth > 6 || node === null || node === undefined) return;
    if (typeof node === 'string') {
      const result = redactSensitiveText(node, { max: 5000 });
      if (result.redactionCount > 0) {
        findings.push(
          `${currentPath || 'text'} contains potential sensitive data (${result.redactions.join(', ')})`
        );
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${currentPath}[${idx}]`, depth + 1));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, val] of Object.entries(node)) {
        const nextPath = currentPath ? `${currentPath}.${key}` : key;
        if (
          FORBIDDEN_SENSITIVE_KEY_RE.test(key) &&
          val !== undefined &&
          val !== null &&
          String(val).trim() !== ''
        ) {
          findings.push(`Field "${nextPath}" is not permitted because it requests sensitive credentials or full ID numbers.`);
          continue;
        }
        walk(val, nextPath, depth + 1);
      }
    }
  };

  walk(input, path, 0);
  return { hasViolation: findings.length > 0, findings: [...new Set(findings)] };
}

/**
 * Returns a copy of an audit/log payload with string leaves redacted.
 */
export function sanitizeForLog(value, depth = 0) {
  if (depth > 5) return '[TRUNCATED]';
  if (typeof value === 'string') return redactSensitiveText(value, { max: 500, multiline: false }).text;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item, depth + 1));
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (FORBIDDEN_SENSITIVE_KEY_RE.test(key)) {
      out[key] = '[REDACTED_FIELD]';
    } else {
      out[key] = sanitizeForLog(val, depth + 1);
    }
  }
  return out;
}
