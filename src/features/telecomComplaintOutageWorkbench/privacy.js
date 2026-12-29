/**
 * Privacy, data-minimization, redaction, and export-safety helpers for the
 * Telecom Complaint Escalation & Network Outage Evidence Workbench (#6078).
 *
 * Reuses repository-wide helpers from `src/utils/dataMinimization.js` and adds
 * telecom-specific patterns (OTPs, SIM PIN/PUK, passwords, bank/UPI/card/IFSC,
 * Aadhaar, PAN, phone, email, and full CDR warnings).
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';

const SENSITIVE_RULES = [
  {
    code: 'otp_or_pin',
    label: 'OTP / verification PIN / SIM PIN or PUK',
    pattern: /\b(?:otp|one[- ]?time[- ]?password|sim\s*pin|puk|mpin|cvv)\s*(?:is|code)?\s*[:=#-]?\s*(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{3,12}\b/i,
    replacement: '[REDACTED_OTP_OR_PIN]',
  },
  {
    code: 'password_or_secret',
    label: 'Password or account secret',
    pattern: /\b(?:password|passwd|passcode|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"',;&]+/i,
    replacement: '[REDACTED_SECRET]',
  },
  {
    code: 'upi_id',
    label: 'UPI handle / payment ID',
    pattern: /\b[A-Za-z0-9._-]{2,256}@(?:upi|okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|apl)\b/i,
    replacement: '[REDACTED_UPI]',
  },
  {
    code: 'email_address',
    label: 'Email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    // Match phone numbers BEFORE Aadhaar and card patterns so "+91 98..." is
    // accurately redacted as a phone number instead of a 12-digit ID.
    code: 'phone_number',
    label: 'Phone number',
    pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
    replacement: '[REDACTED_PHONE]',
  },
  {
    code: 'card_number',
    label: 'Payment card-like digit sequence',
    pattern: /\b(?:\d[ -]*?){13,19}\b/,
    replacement: '[REDACTED_CARD_OR_ACCOUNT]',
  },
  {
    code: 'bank_account',
    label: 'Bank account reference',
    pattern: /\b(?:account|acct|a\/c|bank)\s*(?:no\.?|number|#|:)?\s*(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,18}\b/i,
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
];

/**
 * Inspects user-entered text for sensitive credentials or personal data.
 * Returns only finding codes and labels — never echoes raw secrets.
 */
export function scanSensitiveText(input = '') {
  const text = String(input ?? '');
  if (!text.trim()) return { hasSensitiveData: false, findings: [] };

  const findings = [];
  for (const rule of SENSITIVE_RULES) {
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
 * Redacts personal data, OTPs, SIM PIN/PUK, passwords, bank/UPI/card values,
 * Aadhaar/PAN, phone numbers, emails, and bearer/token strings.
 */
export function sanitizeForWorkbenchLog(input = '') {
  let output = String(input ?? '');
  // Apply telecom-specific rules BEFORE generic minimizeForExternal so phone numbers
  // and UPI/card/PIN patterns get precise labels without partial stripping.
  for (const rule of SENSITIVE_RULES) {
    const flags = rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`;
    output = output.replace(new RegExp(rule.pattern.source, flags), rule.replacement);
  }
  return minimizeForExternal(output);
}

/**
 * Validates and normalizes an official HTTPS URL.
 * Rejects non-HTTPS and dangerous schemes (`javascript:`, `data:`, `vbscript:`, `file:`).
 * Strips query strings and fragments for safe logging/export via `stripUrlForSharing`.
 */
export function sanitizeSourceUrl(rawUrl = '') {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { valid: false, url: '', displayUrl: '', reason: 'Source URL is missing.' };
  }
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, url: '', displayUrl: '', reason: 'Unsafe URL protocol is not allowed.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, url: '', displayUrl: '', reason: 'Source URL must be a valid HTTPS address.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, url: '', displayUrl: '', reason: 'Official source URLs must use HTTPS.' };
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return { valid: false, url: '', displayUrl: '', reason: 'Source URL must include a valid domain name.' };
  }

  const clean = stripUrlForSharing(parsed.href) || `${parsed.origin}${parsed.pathname}`;
  return { valid: true, url: clean, displayUrl: parsed.href, reason: '' };
}

/**
 * Keeps only up to the last 4 alphanumeric characters of a docket reference.
 */
export function maskDocketRef(value = '') {
  const clean = String(value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!clean) return '';
  return clean.slice(-4);
}

/**
 * Neutralizes CSV formula-injection payloads (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * and wraps the redacted value in properly escaped double quotes.
 */
export function neutralizeCsvCell(value = '') {
  const redacted = sanitizeForWorkbenchLog(String(value ?? ''));
  const safe = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${safe.replace(/"/g, '""')}"`;
}

export { redactPersonalData, redactSecrets };
