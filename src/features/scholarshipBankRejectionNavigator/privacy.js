/**
 * @file privacy.js
 * @description Privacy-by-default PII detection, redaction, safe URL checking,
 * masked reference validation, and CSV formula neutralization for Issue #6098.
 */

const REDACTION_PATTERNS = [
  {
    type: 'password_or_credential',
    label: 'Password / credential / secret',
    regex:
      /\b(?:password|passwd|pwd|passcode|login\s*pin|mpin|tpin|upi\s*pin|atm\s*pin|cvv|cvc)\s*[:=-]?\s*\S+/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    type: 'otp_or_pin',
    label: 'OTP / verification code',
    regex: /\b(?:otp|one[\s-]*time[\s-]*password|verification\s*code)\s*[:=-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED-OTP]',
  },
  {
    type: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'upi_id',
    label: 'UPI ID',
    regex:
      /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl|sbi|hdfcbank|icici|kotak|apl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    type: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'bank_account_labeled',
    label: 'Bank account number',
    regex:
      /\b(?:a\/c|acct|account(?:\s*(?:no|num|number))?)\s*[:#=-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    type: 'card_number',
    label: 'Card number',
    regex: /\b(?:\d[ -]?){13,19}\b/g,
    replacement: '[REDACTED-CARD]',
  },
  {
    type: 'aadhaar_number',
    label: '12-digit ID / Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    type: 'long_account_digits',
    label: 'Long numeric bank/ID identifier',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    type: 'phone_number',
    label: 'Mobile / phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'identity_doc',
    label: 'Identity document identifier',
    regex: /\b(?:epic|passport|dl|ration|voter)\s*(?:no|num|number|#|:)?\s*[A-Z0-9/-]{6,20}\b/gi,
    replacement: '[REDACTED-DOC-ID]',
  },
];

/**
 * Scans free-form user text and redacts sensitive personal identifiers and credentials.
 */
export function scanAndRedactSensitiveText(input) {
  const original = String(input ?? '');
  let redactedText = original;
  const findings = [];

  for (const rule of REDACTION_PATTERNS) {
    const matches = redactedText.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        count: matches.length,
      });
      redactedText = redactedText.replace(rule.regex, rule.replacement);
    }
  }

  return {
    redactedText,
    hadSensitiveData: findings.length > 0,
    findings,
    redactedCount: findings.reduce((sum, item) => sum + item.count, 0),
  };
}

/**
 * Validates that a user-supplied reference alias is masked and contains no raw PII.
 */
export function validateMaskedReference(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return { valid: true, sanitized: '', reason: '' };
  }
  const scan = scanAndRedactSensitiveText(trimmed);
  if (scan.hadSensitiveData) {
    return {
      valid: false,
      sanitized: scan.redactedText,
      reason:
        'Use only a short masked label (e.g. APP-****42 or BANK-TKT-01). Raw account, ID, phone, email, OTP, or password values are not allowed.',
    };
  }
  if (trimmed.length > 40) {
    return {
      valid: false,
      sanitized: trimmed.slice(0, 40),
      reason: 'Keep the reference label short (40 characters or fewer).',
    };
  }
  if (!/^[A-Za-z0-9*_\-\s/]+$/.test(trimmed)) {
    return {
      valid: false,
      sanitized: trimmed.replace(/[^A-Za-z0-9*_\-\s/]/g, ''),
      reason: 'Use only letters, digits, *, -, _, /, or spaces in a masked reference label.',
    };
  }
  return { valid: true, sanitized: trimmed, reason: '' };
}

/**
 * Allows only valid HTTPS URLs to prevent javascript:, data:, or insecure links.
 */
export function isSafeHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Neutralizes spreadsheet formula injection characters before CSV quoting.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Strips prohibited raw PII fields from an object before logging or persisting.
 */
export function redactRecordForLog(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const prohibitedKeys = [
    'password',
    'otp',
    'pin',
    'mpin',
    'aadhaar',
    'pan',
    'bankaccount',
    'accountnumber',
    'cvv',
    'cardnumber',
    'token',
    'secret',
    'credential',
  ];
  const output = Array.isArray(obj) ? [] : {};
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase().replace(/[^a-z]/g, '');
    if (prohibitedKeys.some((k) => lowerKey.includes(k))) {
      output[key] = '[REDACTED]';
    } else if (typeof value === 'string') {
      output[key] = scanAndRedactSensitiveText(value).redactedText;
    } else if (value && typeof value === 'object') {
      output[key] = redactRecordForLog(value);
    } else {
      output[key] = value;
    }
  }
  return output;
}
