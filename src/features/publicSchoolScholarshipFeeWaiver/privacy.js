/**
 * @file privacy.js
 * @description Privacy-by-default detection, redaction, and masking utilities for the
 * Public School Scholarship & Fee Waiver Rule Comparison workspace (#5456).
 *
 * Never stores, requests, or exposes credentials, OTPs, passwords, full identity numbers,
 * bank account numbers, phone numbers, or email addresses.
 */

const SENSITIVE_PATTERNS = [
  {
    id: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    id: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    id: 'ifsc',
    label: 'IFSC bank code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    id: 'bank_account',
    label: 'Long bank/account-like number',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-ACCOUNT-NO]',
  },
  {
    id: 'otp_or_pin',
    label: 'OTP / PIN / password value',
    regex: /\b(otp|pin|passcode|password|pwd|cvv)\s*[:=-]?\s*[A-Za-z0-9@#.$!%*?&_-]{3,24}\b/gi,
    replacement: '$1: [REDACTED-SECRET]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    id: 'roll_or_student_id',
    label: 'Student roll/registration number',
    regex: /\b(roll\s*(?:no|num|number)?|reg(?:istration)?\s*(?:no|num|number)?|apaar|udise\s*student)\s*[:=#-]?\s*[A-Za-z0-9/-]{4,24}\b/gi,
    replacement: '$1: [REDACTED-REF]',
  },
];

/**
 * Inspect text for sensitive personal identifiers or credentials.
 * @param {string} value
 * @returns {{ hasSensitive: boolean, findings: Array<{ id: string, label: string }>, redacted: string }}
 */
export function scanAndRedactSensitiveText(value) {
  const input = typeof value === 'string' ? value : '';
  if (!input) {
    return { hasSensitive: false, findings: [], redacted: '' };
  }

  const findings = [];
  let redacted = input;

  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(redacted)) {
      findings.push({ id: rule.id, label: rule.label });
      const replacer = new RegExp(rule.regex.source, rule.regex.flags);
      redacted = redacted.replace(replacer, rule.replacement);
    }
  }

  return {
    hasSensitive: findings.length > 0,
    findings,
    redacted,
  };
}

/**
 * Mask a user-entered acknowledgement or enquiry reference so exports keep only a short tail.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskReference(rawRef) {
  const trimmed = typeof rawRef === 'string' ? rawRef.trim() : '';
  if (!trimmed) return 'Not recorded';
  if (trimmed.length <= 4) return '****';
  const tail = trimmed.slice(-3);
  return `***${tail}`;
}

/**
 * Validate a user-supplied URL for optional citation fields.
 * Rejects non-HTTPS URLs, javascript: URIs, data: URIs, and malformed values.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, normalized: string, error: string | null }}
 */
export function validateSafeHttpsUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    return { valid: true, normalized: '', error: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: '',
        error: 'Only HTTPS official source URLs are accepted.',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        valid: false,
        normalized: '',
        error: 'Enter a complete HTTPS hostname (for example, https://scholarships.gov.in/).',
      };
    }
    return { valid: true, normalized: parsed.toString(), error: null };
  } catch {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a valid HTTPS URL without spaces.',
    };
  }
}

/**
 * Return true if the string matches credential-like input that should never be accepted raw.
 * @param {string} value
 * @returns {boolean}
 */
export function containsCredentialOrIdentityNumber(value) {
  const result = scanAndRedactSensitiveText(value);
  return result.findings.some((f) =>
    ['aadhaar', 'pan', 'bank_account', 'otp_or_pin', 'ifsc'].includes(f.id),
  );
}
