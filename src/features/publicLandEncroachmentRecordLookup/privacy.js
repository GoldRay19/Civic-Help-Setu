/**
 * @file privacy.js
 * @description Privacy-first safeguards for Issue #6953:
 * - Allowlisted HTTPS-only URL validator (blocks credentials, localhost, IP literals, shorteners)
 * - Automatic detection & redaction of PII, credentials, high-precision GPS (5+ decimals),
 *   and labeled private party names (owner, landholder, complainant, occupant, witness, accused)
 * - Masked reference validation (blocks raw Aadhaar/PAN/phone/long unmasked docket numbers)
 * - CWE-1236 CSV formula neutralization
 * - Plain-text control-character scrubbing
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
    key: 'high_precision_gps',
    label: 'High-precision GPS coordinates (5+ decimals)',
    pattern: /[-+]?\d{1,2}\.\d{5,}\s*[,/]\s*[-+]?\d{1,3}\.\d{5,}/g,
    replacement: '[REDACTED-COORDS]',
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
    label: 'Labeled private party name',
    pattern:
      /\b(?:landholder|landowner|owner(?:\s+name)?|complainant(?:\s+name)?|petitioner|respondent|occupant|witness|accused|encroacher(?:\s+name)?|pattadar|khatedar)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}(?=[,;\n.]|$)/gi,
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

  return {
    hasSensitiveData: flags.length > 0,
    flags,
  };
}

export function redactSensitiveText(input = '') {
  let output = typeof input === 'string' ? input : String(input ?? '');
  const redactedKeys = [];

  for (const rule of REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (regex.test(output)) {
      redactedKeys.push(rule.key);
      output = output.replace(
        new RegExp(rule.pattern.source, rule.pattern.flags),
        rule.replacement,
      );
    }
  }

  return {
    sanitized: output.trim(),
    redacted: redactedKeys.length > 0,
    redactedKeys,
  };
}

export function validateMaskedReference(rawRef = '') {
  const value = typeof rawRef === 'string' ? rawRef.trim() : '';
  if (!value) {
    return {
      valid: false,
      value: '',
      error: 'Enter a masked reference code (for example, REV-****-401).',
      flags: [],
    };
  }

  if (value.length > 40) {
    return {
      valid: false,
      value: '',
      error: 'Keep the reference code to 40 characters or fewer.',
      flags: [],
    };
  }

  const scan = scanSensitiveText(value);
  if (scan.hasSensitiveData) {
    return {
      valid: false,
      value: '',
      error: `Remove sensitive details before saving: ${scan.flags.map((f) => f.label).join(', ')}.`,
      flags: scan.flags,
    };
  }

  if (/\d{7,}/.test(value.replace(/[\s-]/g, ''))) {
    return {
      valid: false,
      value: '',
      error: 'Mask long docket or ID numbers (use **** for middle digits, e.g., REV-****-401).',
      flags: [{ key: 'unmasked_digits', label: 'Long unmasked digit sequence' }],
    };
  }

  if (!/^[A-Za-z0-9*_./-]+$/.test(value)) {
    return {
      valid: false,
      value: '',
      error: 'Use only letters, numbers, *, -, _, /, or . in a masked reference.',
      flags: [],
    };
  }

  return {
    valid: true,
    value,
    error: '',
    flags: [],
  };
}

export function neutralizeCsvCell(value) {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function sanitizePlainLine(value, maxLength = 240) {
  const text = typeof value === 'string' ? value : String(value ?? '');
  let cleaned = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    cleaned += code < 32 || code === 127 ? ' ' : text[i];
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
