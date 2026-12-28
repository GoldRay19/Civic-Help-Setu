/**
 * @file privacy.js
 * @description Privacy-conscious safeguards for Issue #6474 protecting spouse,
 * applicant, and witness personal data:
 * - HTTPS-only allowlisted URL validator (no credentials, IP literals, localhost, shorteners)
 * - Automatic detection & redaction of PII, credentials, and labeled party names
 * - Masked reference validator (accepts masked tokens like MAR-****-204, blocks raw IDs)
 * - CWE-1236 CSV formula neutralization
 */

const BLOCKED_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'shorturl.at',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const REDACTION_PATTERNS = Object.freeze([
  {
    key: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b(?:\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'passport_like',
    label: 'Passport-like identifier',
    pattern: /\b[A-PR-WY][1-9]\d{6}\b/gi,
    replacement: '[REDACTED-PASSPORT]',
  },
  {
    key: 'email',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    pattern: /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'secret_or_otp',
    label: 'OTP / Password / PIN / Token',
    pattern: /\b(?:otp|pin|password|passcode|token|secret)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    key: 'bank_or_ifsc',
    label: 'Bank account or IFSC code',
    pattern: /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED-BANK]',
  },
  {
    key: 'party_name',
    label: 'Labeled spouse / applicant / witness name',
    pattern:
      /\b(?:bride|groom|spouse|applicant|husband|wife|witness|petitioner)(?:\s+name)?\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}(?=[,;\n.]|$)/gi,
    replacement: '[REDACTED-PARTY-NAME]',
  },
]);

export function safeHttpsUrl(rawUrl, allowedHosts = null) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local')) return null;
  if (IPV4_PATTERN.test(host) || host.startsWith('[')) return null;
  if (BLOCKED_SHORTENERS.has(host)) return null;

  if (Array.isArray(allowedHosts) && allowedHosts.length > 0) {
    const normalized = allowedHosts.map((h) => h.toLowerCase());
    const allowed = normalized.some((h) => host === h || host.endsWith(`.${h}`));
    if (!allowed) return null;
  }

  return parsed.toString();
}

export function scanSensitiveText(input = '') {
  const text = typeof input === 'string' ? input : String(input ?? '');
  const flags = [];

  for (const rule of REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (regex.test(text)) {
      flags.push({ key: rule.key, label: rule.label });
    }
  }

  return flags;
}

export function redactSensitiveText(input = '') {
  const original = typeof input === 'string' ? input : String(input ?? '');
  let sanitized = original;
  const redactedCategories = [];

  for (const rule of REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (regex.test(sanitized)) {
      redactedCategories.push(rule.label);
      const replaceRegex = new RegExp(rule.pattern.source, rule.pattern.flags);
      sanitized = sanitized.replace(replaceRegex, rule.replacement);
    }
  }

  return {
    sanitized,
    wasRedacted: redactedCategories.length > 0,
    redactedCategories,
  };
}

export function validateMaskedReference(rawRef = '') {
  if (typeof rawRef !== 'string') {
    return { valid: false, value: '', error: 'Enter a masked reference such as MAR-****-204.' };
  }

  const trimmed = rawRef.trim().toUpperCase();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Masked reference is required.' };
  }

  if (trimmed.length < 6 || trimmed.length > 32) {
    return {
      valid: false,
      value: '',
      error: 'Masked reference must be between 6 and 32 characters.',
    };
  }

  if (!/^[A-Z0-9*-]+$/.test(trimmed)) {
    return {
      valid: false,
      value: '',
      error: 'Use only letters, numbers, hyphens (-), and asterisks (*) for masking.',
    };
  }

  if (!trimmed.includes('*')) {
    return {
      valid: false,
      value: '',
      error: 'Mask the middle portion with * (for example, DL-****-412) so full official numbers are not stored.',
    };
  }

  if (/\d{6,}/.test(trimmed)) {
    return {
      valid: false,
      value: '',
      error: 'Do not store 6 or more consecutive digits. Replace middle digits with ****.',
    };
  }

  return { valid: true, value: trimmed, error: '' };
}

export function neutralizeCsvCell(value = '') {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const prefixed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${prefixed.replaceAll('"', '""')}"`;
}
