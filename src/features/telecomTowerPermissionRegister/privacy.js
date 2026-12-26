/**
 * Privacy & data-minimization helpers for the Telecom Tower Permission Register.
 *
 * Reuses repository-wide redaction utilities in `src/utils/dataMinimization.js`
 * and adds credential/OTP/bank-number checks specifically requested by Issue #6127.
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';

const EXTRA_SENSITIVE_RULES = [
  {
    code: 'otp_or_pin',
    label: 'OTP / verification PIN',
    pattern: /\b(?:otp|one[- ]?time[- ]?password|mpin|cvv)\s*[:=#-]?\s*\d{3,8}\b/i,
    replacement: '[REDACTED_OTP]',
  },
  {
    code: 'bank_account',
    label: 'Bank account / card-like digit sequence',
    pattern: /\b(?:account|acct|a\/c|ifsc|bank)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9-]{8,18}\b/i,
    replacement: '[REDACTED_BANK_INFO]',
  },
  {
    code: 'ifsc_code',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/,
    replacement: '[REDACTED_IFSC]',
  },
  {
    code: 'aadhaar_number',
    label: '12-digit identity number (Aadhaar-like)',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    code: 'pan_number',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i,
    replacement: '[REDACTED_PAN]',
  },
  {
    code: 'phone_number',
    label: 'Phone number',
    pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
    replacement: '[REDACTED_PHONE]',
  },
  {
    code: 'email_address',
    label: 'Email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    code: 'password_or_secret',
    label: 'Password or credential',
    pattern: /\b(?:password|passwd|passcode|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"',;&]+/i,
    replacement: '[REDACTED_SECRET]',
  },
];

/**
 * Inspects user-entered text for sensitive personal or credential values.
 * Returns warning codes/labels without echoing the raw secret back to the UI.
 */
export function scanSensitiveText(input = '') {
  const text = String(input ?? '');
  if (!text.trim()) return { hasSensitiveData: false, findings: [] };

  const findings = [];
  for (const rule of EXTRA_SENSITIVE_RULES) {
    if (rule.pattern.test(text)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Redacts personal data, OTPs, bank references, credentials, and tokens.
 * Safe for logs, audit history entries, fixtures, and printable exports.
 */
export function sanitizeForRegisterLog(input = '') {
  let output = minimizeForExternal(String(input ?? ''));
  for (const rule of EXTRA_SENSITIVE_RULES) {
    const globalRe = new RegExp(rule.pattern.source, rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`);
    output = output.replace(globalRe, rule.replacement);
  }
  return output;
}

/**
 * Normalizes a notice URL and strips query/hash fragments for safe sharing/logging.
 * Accepts ONLY https:// URLs with a valid hostname.
 */
export function sanitizeSourceUrl(rawUrl = '') {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return { valid: false, url: '', reason: 'Source URL is missing.' };

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, url: '', reason: 'Unsafe URL protocol is not allowed.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, url: '', reason: 'Source URL must be a valid HTTPS address.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, url: '', reason: 'Official source URLs must use HTTPS.' };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { valid: false, url: '', reason: 'Source URL must include a valid domain name.' };
  }

  const stripped = stripUrlForSharing(parsed.href);
  return { valid: true, url: stripped || `${parsed.origin}${parsed.pathname}`, reason: '' };
}

/**
 * Masks any potentially identifying reference string, keeping only a short trailing hint.
 */
export function maskReference(value = '') {
  const clean = String(value ?? '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.min(clean.length - 4, 8))}${clean.slice(-4)}`;
}

export { redactPersonalData, redactSecrets };
