/**
 * @file privacy.js
 * @description Local-only PII detection, text scrubbing, complaint reference
 * masking, recursive forbidden-key stripping, and formula-safe CSV escaping
 * for the Public Tap Water Interruption Notice and Complaint Assistant (#7864).
 */

import { FORBIDDEN_SENSITIVE_KEYS } from './schema.js';

const FORBIDDEN_KEY_SET = new Set(
  FORBIDDEN_SENSITIVE_KEYS.map((k) => k.toLowerCase())
);

const REDACTION_PATTERNS = Object.freeze([
  {
    id: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    id: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    id: 'mobile',
    label: 'Mobile phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    id: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    id: 'upi',
    label: 'UPI ID',
    regex: /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okhdfcbank|okaxis|oksbi|okicici|paytm|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    id: 'secret',
    label: 'OTP / PIN / password value',
    regex: /\b(?:otp|pin|passcode|password)\s*[:=#-]?\s*\S+/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    id: 'consumer_id',
    label: 'Water consumer / meter / account ID',
    regex: /\b(?:k[\s-]?no|rr[\s-]?no|can|ccn|consumer[\s-]?(?:id|no|number)|meter[\s-]?(?:id|no|number)|account[\s-]?(?:id|no|number))\s*[:=#-]?\s*[A-Z0-9/-]{3,}/gi,
    replacement: '[REDACTED_CONSUMER_ID]',
  },
  {
    id: 'house_address',
    label: 'House / flat / door number',
    regex: /\b(?:flat|house|h\.?\s?no|door|d\.?\s?no|apt|apartment|plot)\s*(?:no\.?|number|#|:|-)?\s*[A-Z0-9/-]+/gi,
    replacement: '[REDACTED_DOOR_NO]',
  },
]);

function stripControlChars(input) {
  let out = '';
  const source = String(input ?? '');
  for (let i = 0; i < source.length; i += 1) {
    const code = source.charCodeAt(i);
    if (
      code === 0x7f ||
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f)
    ) {
      continue;
    }
    const ch = source[i];
    if (ch !== '<' && ch !== '>') {
      out += ch;
    }
  }
  return out;
}

/**
 * Removes angle brackets, control chars, and redacts sensitive patterns.
 * Returns both sanitized text and the list of pattern labels that triggered.
 */
export function scrubSensitiveText(input) {
  const raw = stripControlChars(input);
  let text = raw;
  const findings = [];

  for (const rule of REDACTION_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      findings.push(rule.label);
      rule.regex.lastIndex = 0;
      text = text.replace(rule.regex, rule.replacement);
    }
  }

  return {
    text: text.trim(),
    hasRedactions: findings.length > 0,
    findings,
  };
}

/**
 * Masks an official complaint acknowledgement/docket reference so only the
 * trailing 4 characters remain visible in exported or saved notes.
 */
export function maskReferenceId(rawRef) {
  const clean = String(rawRef ?? '').replace(/[^A-Za-z0-9/-]/g, '').trim();
  if (!clean) return '';
  if (clean.length <= 4) {
    return `[MASKED_REF:***${clean.slice(-2)}]`;
  }
  return `[MASKED_REF:***${clean.slice(-4)}]`;
}

/**
 * Recursively strips any forbidden sensitive keys from an object or array
 * before persisting locally or exporting.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const output = {};
  Object.keys(value).forEach((key) => {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      return;
    }
    output[key] = stripForbiddenKeys(value[key]);
  });
  return output;
}

/**
 * Escapes a single CSV field and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const safe = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Converts a safe filename slug.
 */
export function safeSlug(value) {
  return String(value ?? 'water-interruption')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'water-interruption';
}
