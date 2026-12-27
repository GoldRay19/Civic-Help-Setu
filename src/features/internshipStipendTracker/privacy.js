/**
 * Privacy detection, sensitive-data blocking/redaction, official URL validation,
 * and CSV formula-injection protection for the Internship Stipend Evidence Tracker (#6095).
 *
 * Reuses repository-level PII inspection and URL/text sanitization helpers.
 */

import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent';

const CREDENTIAL_PATTERNS = [
  {
    key: 'secret_kv',
    label: 'password/OTP/PIN/token',
    regex: /\b(?:otp|one[- ]time[- ]pass(?:word)?|pass(?:word|code)|m?pin|cvv|secret|api[-_ ]?key|auth[-_ ]?token)\b\s*[:=-]\s*\S+/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    key: 'credential_term',
    label: 'credential or ID keyword',
    regex: /\b(?:otp|one[- ]time[- ]pass(?:word)?|password|passcode|mpin|cvv)\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
];

const IDENTIFIER_PATTERNS = [
  {
    key: 'aadhaar_spaced',
    label: 'Aadhaar-like number',
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'aadhaar_compact',
    label: '12-digit identity-like number',
    regex: /\b\d{12}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'ifsc',
    label: 'bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'upi',
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|icici|hdfc)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'bank_account',
    label: 'long account/number sequence',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'labeled_bank',
    label: 'labeled bank/account reference',
    regex: /\b(?:account|a\/c|bank\s+no\.?|iban|routing)\s*(?:number|no\.?)?\s*[:=#-]\s*[A-Z0-9-]{4,24}/gi,
    replacement: '[REDACTED-BANK-REF]',
  },
];

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in', '.ac.in'];

const SENSITIVE_FIELD_NAMES = new Set([
  'password',
  'otp',
  'pin',
  'mpin',
  'cvv',
  'aadhaar',
  'aadhar',
  'pan',
  'ifsc',
  'upi',
  'bankaccount',
  'accountnumber',
  'phone',
  'mobile',
  'email',
]);

/**
 * Checks whether a URL is HTTPS and free of embedded credentials or control chars.
 */
export function isSafeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  try {
    return new URL(normalized).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL belongs to an authoritative Indian public/academic domain
 * (.gov.in, .nic.in, or .ac.in).
 */
export function isAuthoritativePublicUrl(value) {
  if (!isSafeHttpsUrl(value)) return false;
  try {
    const hostname = new URL(String(value).trim()).hostname.toLowerCase();
    return OFFICIAL_DOMAIN_SUFFIXES.some(
      (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

/**
 * Inspects user-entered text for credentials, bank details, and personal identifiers.
 * Never echoes back the offending raw value.
 */
export function detectSensitiveData(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return { hasSensitiveData: false, findings: [] };
  }

  const findings = new Set();

  for (const rule of [...CREDENTIAL_PATTERNS, ...IDENTIFIER_PATTERNS]) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(raw)) {
      findings.add(rule.label);
    }
    rule.regex.lastIndex = 0;
  }

  const piiCheck = inspectStringForPII(raw);
  if (!piiCheck.clean) {
    findings.add('potential personal identifier or high-entropy secret');
  }

  return {
    hasSensitiveData: findings.size > 0,
    findings: [...findings],
  };
}

/**
 * Redacts detected sensitive tokens before export, logging, or preview.
 */
export function redactSensitiveText(value, { max = 1200, multiline = true } = {}) {
  let clean = sanitizePlainText(value, { max, multiline });
  for (const rule of [...CREDENTIAL_PATTERNS, ...IDENTIFIER_PATTERNS]) {
    rule.regex.lastIndex = 0;
    clean = clean.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }
  return clean;
}

/**
 * Deep-redacts plain objects so logs, exports, and audit snapshots never retain
 * credentials or sensitive keys.
 */
export function redactObjectForLog(value, depth = 0) {
  if (typeof value === 'string') return redactSensitiveText(value, { max: 500 });
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 5) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => redactObjectForLog(item, depth + 1));
  }
  const output = {};
  for (const [key, item] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (SENSITIVE_FIELD_NAMES.has(normalizedKey)) {
      output[key] = '[REDACTED]';
    } else {
      output[key] = redactObjectForLog(item, depth + 1);
    }
  }
  return output;
}

/**
 * Formula-injection-safe CSV cell escaping (RFC 4180 + spreadsheet prefix guard).
 */
export function escapeCsvCell(value) {
  let text = redactSensitiveText(String(value ?? ''), { max: 1000, multiline: false });
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}
