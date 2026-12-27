/**
 * Privacy, redaction, and safe-input utilities for the Migrant Worker Ration
 * Portability Exception Resolution Guide (#6101).
 *
 * Reuses `sanitizePlainText` and `safeHttpUrl` from `src/utils/safeContent.js`.
 * Never requests, persists, or logs passwords, OTPs, full identity numbers,
 * full ration card numbers, bank credentials, or raw document payloads.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const PRIVACY_NOTICE =
  'Do not enter passwords, OTPs, Aadhaar numbers, full ration card numbers, bank account numbers, IFSC codes, UPI IDs, PAN, phone numbers, email addresses, or copies of identity documents. This guide never submits applications or accesses live government records.';

export const SENSITIVE_PATTERNS = Object.freeze([
  {
    code: 'JWT_OR_BEARER',
    label: 'authentication token',
    regex: /(?:bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+(?:\.[A-Za-z0-9\-_=]+)?|eyJ[A-Za-z0-9\-_=]{8,}\.[A-Za-z0-9\-_=]+)/gi,
    replacement: '[REDACTED_TOKEN]',
  },
  {
    code: 'RAW_BASE64_FILE',
    label: 'embedded file payload',
    regex: /data:(?:image|application)\/[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]{32,}/gi,
    replacement: '[REDACTED_FILE_PAYLOAD]',
  },
  {
    code: 'PASSWORD_OR_SECRET',
    label: 'password or secret',
    regex: /\b(?:password|passcode|pwd|secret[\s_-]*key|portal[\s_-]*pin|mpin)\b(?:\s*(?:is|was|:|=|-))?\s*\S+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    code: 'OTP_OR_PIN',
    label: 'OTP or PIN',
    regex: /\b(?:otp|one[\s_-]*time[\s_-]*password|verification[\s_-]*code|pin[\s_-]*code)\b(?:\s*(?:is|was|:|=|-))?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    code: 'AADHAAR',
    label: '12-digit Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_ID_NUMBER]',
  },
  {
    code: 'RATION_CARD_NUMBER',
    label: 'full ration card number',
    regex: /\b(?:ration\s*card(?:\s*(?:no|num|number|#))?|rc\s*(?:no|num|number|#|:))[\s:#=-]*[A-Z0-9-]{8,20}\b/gi,
    replacement: '[REDACTED_RATION_CARD]',
  },
  {
    code: 'BANK_ACCOUNT_NUMBER',
    label: 'bank account number',
    regex: /\b(?:bank|account|acct|a\/c)\b[^0-9]{0,20}\d{9,18}\b/gi,
    replacement: '[REDACTED_BANK_ACCOUNT]',
  },
  {
    code: 'IFSC_CODE',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    code: 'UPI_ID',
    label: 'UPI ID',
    regex: /\b[a-z0-9._-]{3,}@(?:oksbi|okaxis|okicici|okhdfcbank|ybl|ibl|axl|paytm|upi|apl|sbi|icici)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    code: 'PAN',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    code: 'PHONE_NUMBER',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    code: 'EMAIL_ADDRESS',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
]);

export const PROHIBITED_FIELD_NAMES = new Set([
  'aadhaar',
  'aadhar',
  'aadhaarnumber',
  'rationcardnumber',
  'fullrationcard',
  'password',
  'passcode',
  'otp',
  'pin',
  'mpin',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'ifsccode',
  'upi',
  'upiid',
  'pan',
  'phone',
  'mobile',
  'email',
  'token',
  'filebytes',
  'base64',
]);

const OFFICIAL_GOV_SUFFIXES = ['.gov.in', '.nic.in'];

/**
 * Validates that a URL uses HTTPS (or strict http/https via safeHttpUrl) and
 * points only to an official government domain when `requireOfficialDomain` is true.
 */
export function safeOfficialUrl(rawUrl, { requireOfficialDomain = true } = {}) {
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (!requireOfficialDomain) return parsed.href;
    const isGov = OFFICIAL_GOV_SUFFIXES.some((suffix) => host.endsWith(suffix));
    return isGov ? parsed.href : '';
  } catch {
    return '';
  }
}

/**
 * Sanitizes free-text input while keeping safe plain text formatting.
 */
export function cleanText(value, { max = 500, multiline = false } = {}) {
  return sanitizePlainText(value, { max, multiline });
}

/**
 * Detects prohibited sensitive values or disallowed field keys in any string/object/array.
 */
export function detectSensitiveData(payload) {
  const findings = new Set();

  function walk(value, depth = 0) {
    if (depth > 8 || value === null || value === undefined) return;
    if (typeof value === 'string') {
      if (!value.trim()) return;
      for (const rule of SENSITIVE_PATTERNS) {
        rule.regex.lastIndex = 0;
        if (rule.regex.test(value)) {
          findings.add(rule.code);
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
      return;
    }
    if (typeof value === 'object') {
      for (const [key, val] of Object.entries(value)) {
        const normalizedKey = String(key).toLowerCase().replace(/[^a-z]/g, '');
        if (PROHIBITED_FIELD_NAMES.has(normalizedKey) && val !== undefined && val !== null && val !== '') {
          findings.add(`PROHIBITED_FIELD:${key}`);
        }
        walk(val, depth + 1);
      }
    }
  }

  walk(payload);
  const codes = Array.from(findings);
  return {
    safe: codes.length === 0,
    codes,
    labels: codes.map((code) => {
      if (code.startsWith('PROHIBITED_FIELD:')) return `prohibited field (${code.slice(17)})`;
      return SENSITIVE_PATTERNS.find((rule) => rule.code === code)?.label || code;
    }),
  };
}

/**
 * Redacts detected sensitive tokens from text before logging, export, or fixture display.
 */
export function redactSensitiveText(input, { max = 2000, multiline = true } = {}) {
  let text = sanitizePlainText(input, { max, multiline });
  const redactedCodes = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      redactedCodes.push(rule.code);
      rule.regex.lastIndex = 0;
      text = text.replace(rule.regex, rule.replacement);
    }
  }
  return {
    text,
    redacted: redactedCodes.length > 0,
    redactedCodes,
  };
}
