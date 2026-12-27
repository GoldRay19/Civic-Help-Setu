/**
 * Privacy minimization, credential blocking, URL safety, and log redaction guards
 * for the Pedestrian Crossing Signal Fault & Accessible Detour Reporting Hub (#6110).
 *
 * Civic Help Setu never requests passwords, OTPs, full identity numbers, bank
 * credentials, or unnecessary personal documents. All user-entered drafts,
 * reviewer notes, and log entries pass through these guards.
 */

export const SAFE_TEXT_MAX_LENGTH = 600;

const SECRET_PATTERNS = [
  {
    id: 'password_field',
    label: 'password or passcode',
    pattern: /\b(?:password|passwd|pwd|passcode|pin\s*(?:code|number)?)\s*[:=]\s*[^\s,;]{3,}/gi,
    replacement: '[password redacted]',
  },
  {
    id: 'otp_value',
    label: 'OTP / one-time code',
    pattern: /\b(?:otp|one[\s-]?time[\s-]?password|verification\s+code|auth\s+code)\s*(?:is|[:=#-])?\s*\d{4,8}\b/gi,
    replacement: '[OTP redacted]',
  },
  {
    id: 'aadhaar_number',
    label: 'full Aadhaar / 12-digit ID number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[ID number redacted]',
  },
  {
    id: 'pan_number',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[PAN redacted]',
  },
  {
    id: 'passport_or_dl',
    label: 'passport or licence number',
    pattern: /\b(?:passport|dl|driving\s+licen[cs]e|voter\s+id|epic)\s*(?:no\.?|number|#|:|=)\s*[A-Z0-9-]{6,18}\b/gi,
    replacement: '[document number redacted]',
  },
  {
    id: 'card_number',
    label: 'payment card number',
    pattern: /\b(?:\d{4}[\s-]){3}\d{4}\b/g,
    replacement: '[card number redacted]',
  },
  {
    id: 'bank_account_ifsc',
    label: 'bank account / IFSC',
    pattern: /\b(?:a\/c|acct|account\s*(?:no\.?|number)?|bank\s*(?:no\.?|number)?)\s*[:=#-]?\s*\d{9,18}\b|\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[bank detail redacted]',
  },
  {
    id: 'upi_id',
    label: 'UPI ID',
    pattern: /\b[a-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b/gi,
    replacement: '[UPI redacted]',
  },
  {
    id: 'email_address',
    label: 'email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[email redacted]',
  },
  {
    id: 'phone_number',
    label: 'phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[phone redacted]',
  },
  {
    id: 'vehicle_plate',
    label: 'vehicle registration number',
    pattern: /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi,
    replacement: '[vehicle plate redacted]',
  },
];

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in'];

/**
 * Strips non-printable control characters except normal whitespace.
 */
function stripControlChars(value) {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      out += value[i];
    }
  }
  return out;
}

/**
 * Detects and redacts sensitive personal data, identity numbers, bank
 * credentials, OTPs, passwords, contact info, and vehicle plates.
 */
export function redactSensitiveText(input, maxLength = SAFE_TEXT_MAX_LENGTH) {
  if (typeof input !== 'string') {
    return { text: '', redactedTypes: [], wasRedacted: false };
  }

  let text = stripControlChars(input).trim();
  const redactedTypes = [];

  for (const rule of SECRET_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(text)) {
      redactedTypes.push(rule.id);
      rule.pattern.lastIndex = 0;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }

  if (Number.isFinite(maxLength) && maxLength > 0 && text.length > maxLength) {
    text = text.slice(0, maxLength);
  }

  return {
    text,
    redactedTypes,
    wasRedacted: redactedTypes.length > 0,
  };
}

/**
 * Returns human-readable descriptions of any sensitive patterns detected
 * without echoing back the raw secret value.
 */
export function detectSensitiveKinds(input) {
  if (typeof input !== 'string' || !input.trim()) return [];
  const found = [];
  for (const rule of SECRET_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(input)) {
      found.push({ id: rule.id, label: rule.label });
    }
  }
  return found;
}

/**
 * Validates that a URL uses http/https and classifies whether it belongs to
 * an official Indian government domain (.gov.in / .nic.in).
 */
export function evaluateSourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, isOfficialGovDomain: false, safeUrl: null, reason: 'missing_url' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, isOfficialGovDomain: false, safeUrl: null, reason: 'invalid_url' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, isOfficialGovDomain: false, safeUrl: null, reason: 'unsafe_protocol' };
  }

  const host = parsed.hostname.toLowerCase();
  const isOfficialGovDomain = OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );

  return {
    valid: true,
    isOfficialGovDomain,
    safeUrl: parsed.toString(),
    reason: isOfficialGovDomain ? 'ok' : 'non_government_domain',
  };
}

/**
 * Recursively redacts sensitive string values inside objects/arrays for safe
 * logging, fixtures, or exported diagnostic summaries.
 */
export function redactForLog(value, depth = 0) {
  if (depth > 6) return '[depth limit]';
  if (typeof value === 'string') return redactSensitiveText(value, 1000).text;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redactForLog(item, depth + 1));

  const redacted = {};
  const forbiddenKeys = /password|passwd|otp|aadhaar|pan|token|secret|bank|account|ifsc|cvv|card|cookie|authorization/i;
  for (const [key, val] of Object.entries(value)) {
    if (forbiddenKeys.test(key)) {
      redacted[key] = '[sensitive field redacted]';
    } else {
      redacted[key] = redactForLog(val, depth + 1);
    }
  }
  return redacted;
}
