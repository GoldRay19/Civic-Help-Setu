/**
 * Privacy, URL safety, masked reference validation, and CSV formula neutralization
 * helpers for the Cremation Ground Environmental Compliance & Emission Monitoring
 * Disclosure explorer (#6475).
 */

import {
  ALLOWED_OFFICIAL_HOSTS,
  ILLUSTRATIVE_PLACEHOLDER_HOSTS,
} from './catalog.js';

const URL_SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'rb.gy',
  'cutt.ly',
  'is.gd',
  'tiny.cc',
]);

const IPV4_PATTERN = /^\d{1,3}(\.\d{1,3}){3}$/;

const PII_RULES = Object.freeze([
  {
    type: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    type: 'pan_like',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'email',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'phone',
    label: 'Phone number',
    pattern: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'upi',
    label: 'UPI handle',
    pattern: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|ibl|okhdfcbank|okicici|oksbi|okaxis|paytm|axl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    type: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    type: 'secret',
    label: 'OTP / PIN / password',
    pattern: /\b(?:otp|pin|password|passwd|passcode)\s*[:=#-]\s*\S+/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    type: 'gps_precise',
    label: 'High-precision GPS coordinate',
    pattern: /\b-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b/g,
    replacement: '[REDACTED-GPS]',
  },
  {
    type: 'labeled_person_name',
    label: 'Labeled personal name (deceased/family/complainant/applicant)',
    pattern:
      /\b(deceased|next of kin|family|relative|complainant|applicant|witness|owner|caretaker|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{0,38}?(?=\s+(?:phone|mobile|tel|email|mail|aadhaar|pan|upi|ifsc|otp|pin|password|gps|ref|id)\b|[,;.\n]|$)/gi,
    replacement: '$1: [REDACTED-NAME]',
  },
]);

/**
 * Validates that a URL is HTTPS, free of embedded credentials, IP literals, or
 * URL shorteners, and classifies whether it belongs to the allowlisted official
 * government hosts or the illustrative placeholder host.
 */
export function validateOfficialUrl(rawUrl, options = {}) {
  const { allowIllustrative = true } = options;

  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'missing', hostKind: 'none', safeUrl: null };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'missing', hostKind: 'none', safeUrl: null };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'invalid_url', hostKind: 'invalid', safeUrl: null };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'non_https', hostKind: 'unsafe', safeUrl: null };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'embedded_credentials', hostKind: 'unsafe', safeUrl: null };
  }

  const host = parsed.hostname.toLowerCase();

  if (IPV4_PATTERN.test(host) || host.includes(':') || host === 'localhost') {
    return { valid: false, reason: 'ip_or_local_host', hostKind: 'unsafe', safeUrl: null };
  }

  if (URL_SHORTENER_HOSTS.has(host)) {
    return { valid: false, reason: 'url_shortener', hostKind: 'unsafe', safeUrl: null };
  }

  if (ILLUSTRATIVE_PLACEHOLDER_HOSTS.includes(host)) {
    if (!allowIllustrative) {
      return { valid: false, reason: 'placeholder_disallowed', hostKind: 'illustrative_placeholder', safeUrl: null };
    }
    return {
      valid: true,
      reason: 'illustrative_placeholder',
      hostKind: 'illustrative_placeholder',
      hostname: host,
      safeUrl: parsed.href,
    };
  }

  if (ALLOWED_OFFICIAL_HOSTS.includes(host)) {
    return {
      valid: true,
      reason: 'allowlisted_official',
      hostKind: 'official_gov',
      hostname: host,
      safeUrl: parsed.href,
    };
  }

  return {
    valid: false,
    reason: 'unlisted_host',
    hostKind: 'unverified',
    hostname: host,
    safeUrl: null,
  };
}

/**
 * Detects and redacts personal identifiers and sensitive fields from user-entered text.
 */
export function inspectAndRedactText(rawText) {
  if (typeof rawText !== 'string' || !rawText) {
    return { sanitized: '', findings: [], hasRedactions: false };
  }

  let sanitized = rawText;
  const findings = [];

  for (const rule of PII_RULES) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (matcher.test(sanitized)) {
      findings.push({ type: rule.type, label: rule.label });
      sanitized = sanitized.replace(
        new RegExp(rule.pattern.source, rule.pattern.flags),
        rule.replacement
      );
    }
  }

  return {
    sanitized: sanitized.trim(),
    findings,
    hasRedactions: findings.length > 0,
  };
}

/**
 * Validates that a user-entered reference code is masked (e.g. `MPCB-****-402`)
 * and does not expose raw long digit runs or embedded PII.
 */
export function validateMaskedReference(rawRef) {
  if (typeof rawRef !== 'string' || !rawRef.trim()) {
    return { valid: false, error: 'Enter a masked reference code (for example, MPCB-****-402).' };
  }

  const trimmed = rawRef.trim();

  if (trimmed.length < 6 || trimmed.length > 40) {
    return {
      valid: false,
      error: 'Masked reference must be between 6 and 40 characters.',
    };
  }

  const piiCheck = inspectAndRedactText(trimmed);
  if (piiCheck.hasRedactions) {
    return {
      valid: false,
      error: 'Reference contains sensitive or personal data. Remove personal details and use asterisks (*).',
    };
  }

  if (/\d{6,}/.test(trimmed)) {
    return {
      valid: false,
      error: 'Mask long reference numbers before saving (use * in place of middle digits, e.g., MPCB-****-402).',
    };
  }

  if (!trimmed.includes('*')) {
    return {
      valid: false,
      error: 'Include masking characters (*) so raw official docket numbers are not stored in the browser.',
    };
  }

  if (!/^[A-Za-z0-9/*_-]+$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Use only letters, numbers, hyphens, underscores, slashes, and asterisks (*).',
    };
  }

  return { valid: true, normalized: trimmed.toUpperCase(), error: null };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and quotes CSV cells safely.
 */
export function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
