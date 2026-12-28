/**
 * @file privacy.js
 * @description Child-safeguarding privacy controls aligned with Section 74 of the
 * Juvenile Justice (Care and Protection of Children) Act, 2015, which prohibits
 * disclosing the name, address, school, photograph, or any identifying detail of
 * a child in need of care and protection, in conflict with law, or a victim.
 */

import { FORBIDDEN_PII_KEYS, FORBIDDEN_RATING_KEYS } from './schema.js';

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_PII_KEYS.map((k) => k.toLowerCase()),
  ...FORBIDDEN_RATING_KEYS.map((k) => k.toLowerCase()),
]);

const REDACTION_PATTERNS = [
  {
    type: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    type: 'email',
    regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'phone',
    regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'labeled_identity',
    regex:
      /\b(child|resident|minor|victim|survivor|ward|complainant|guardian|boy|girl|name|student|inmate)\s*[:=-]\s*([^\n,;]{2,40})/gi,
    replacement: (_match, label) => `${label}: [REDACTED-IDENTITY]`,
  },
  {
    type: 'honorific_name',
    regex: /\b(Master|Baby|Kumari|Ms\.|Mrs\.|Mr\.|Shri|Smt\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED-NAME]',
  },
  {
    type: 'long_numeric_id',
    regex: /\b\d{9,}\b/g,
    replacement: '[REDACTED-ID]',
  },
];

/**
 * Redacts personal and child-identifying information from free-text input.
 * Returns sanitized text along with the list of detected redaction categories.
 */
export function redactChildSensitiveText(input) {
  if (typeof input !== 'string') {
    return { sanitized: '', redactions: [], hadRedactions: false };
  }
  let sanitized = input;
  const redactions = new Set();

  for (const rule of REDACTION_PATTERNS) {
    const next = sanitized.replace(rule.regex, (...args) => {
      redactions.add(rule.type);
      return typeof rule.replacement === 'function' ? rule.replacement(...args) : rule.replacement;
    });
    sanitized = next;
  }

  return {
    sanitized: sanitized.trim(),
    redactions: Array.from(redactions),
    hadRedactions: redactions.size > 0,
  };
}

/**
 * Validates a user-entered masked reference label intended to remain strictly
 * on-device (e.g., "REF-MH-2026-XX12"). Rejects empty values, emails, phone
 * numbers, Aadhaar-like numbers, and child-identifying labels.
 */
export function validateMaskedReference(rawValue) {
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!value) {
    return {
      valid: false,
      value: '',
      error: 'Enter a short masked reference (for example, REF-MH-2026-XX12).',
    };
  }
  if (value.length < 4 || value.length > 32) {
    return {
      valid: false,
      value,
      error: 'Masked reference must be between 4 and 32 characters.',
    };
  }
  if (!/^[A-Za-z0-9/_-]+$/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Use only letters, numbers, hyphens, underscores, or slashes. Do not enter names or spaces.',
    };
  }
  const check = redactChildSensitiveText(value);
  if (check.hadRedactions) {
    return {
      valid: false,
      value: '',
      error: `Reference appears to contain sensitive personal details (${check.redactions.join(', ')}). Mask digits and remove personal identifiers.`,
    };
  }
  if (/\d{6,}/.test(value)) {
    return {
      valid: false,
      value: '',
      error: 'Replace long digit sequences with masked characters such as XX (e.g., REF-2026-XX42).',
    };
  }
  return { valid: true, value: value.toUpperCase(), error: '' };
}

/**
 * Recursively finds any forbidden PII or unsupported rating/certification keys
 * inside an object or array. Used by tests and safe export builders.
 */
export function findForbiddenKeys(payload, path = '$') {
  const findings = [];
  if (!payload || typeof payload !== 'object') return findings;

  if (Array.isArray(payload)) {
    payload.forEach((item, index) => {
      findings.push(...findForbiddenKeys(item, `${path}[${index}]`));
    });
    return findings;
  }

  for (const [key, val] of Object.entries(payload)) {
    const keyPath = `${path}.${key}`;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      findings.push(keyPath);
    }
    if (val && typeof val === 'object') {
      findings.push(...findForbiddenKeys(val, keyPath));
    }
  }

  return findings;
}

/**
 * Recursively strips forbidden PII or unsupported rating/certification keys
 * prior to exporting JSON summaries.
 */
export function stripForbiddenKeys(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  if (Array.isArray(payload)) return payload.map(stripForbiddenKeys);

  const output = {};
  for (const [key, val] of Object.entries(payload)) {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) continue;
    output[key] = stripForbiddenKeys(val);
  }
  return output;
}

/**
 * Escapes leading spreadsheet formula-injection characters for CSV-safe text.
 */
export function neutralizeCsvCell(value) {
  const text = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
