/**
 * Privacy-safe input checks for the streetlight outage monitoring workflow (#5463).
 *
 * Rejects passwords, OTPs, full identity numbers, financial credentials, phone numbers,
 * personal emails, and overly precise doorstep GPS coordinates before text enters
 * observations, private notes summaries, or correction drafts.
 */

const FORBIDDEN_PATTERNS = Object.freeze([
  {
    code: 'password_or_otp',
    label: 'password, OTP, PIN, or secret token',
    regex: /\b(?:password|passwd|pwd|otp|one[- ]time[- ]pass(?:code|word)|mpin|cvv|bearer\s+[a-z0-9._-]+|api[_-]?key)\b\s*[:=]?\s*\S+/i,
  },
  {
    code: 'aadhaar_like',
    label: '12-digit identity number (Aadhaar-like)',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan_like',
    label: 'PAN-like identity number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  },
  {
    code: 'passport_like',
    label: 'passport-like identifier',
    regex: /\bpassport\s*(?:no|number|#)?\s*[:=-]?\s*[A-Z0-9]{6,9}\b/i,
  },
  {
    code: 'card_or_bank',
    label: 'bank account or card number',
    regex: /\b(?:\d[ -]*?){13,19}\b/,
  },
  {
    code: 'upi_or_ifsc',
    label: 'UPI handle or IFSC code',
    regex: /\b(?:[A-Z]{4}0[A-Z0-9]{6}|[a-z0-9._-]{3,}@(?:upi|ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|ibl))\b/i,
  },
  {
    code: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  },
  {
    code: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/,
  },
  {
    code: 'exact_gps',
    label: 'exact doorstep GPS coordinates (use ~100m sector/corridor instead)',
    regex: /\b-?\d{1,3}\.\d{5,}\s*[,/ ]\s*-?\d{1,3}\.\d{5,}\b/,
  },
]);

/**
 * Inspects free text and returns an array of violation objects. Empty array means safe.
 */
export function detectSensitiveContent(value) {
  const text = String(value ?? '');
  if (!text.trim()) return [];
  const findings = [];
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(text)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return findings;
}

/**
 * Validates a free-text field for requiredness, max length, and privacy safety.
 */
export function validateSafeText(value, { label = 'Input', required = false, maxLength = 400 } = {}) {
  const text = String(value ?? '').trim();
  if (required && !text) {
    return { ok: false, value: '', error: `${label} is required.`, findings: [] };
  }
  if (text.length > maxLength) {
    return {
      ok: false,
      value: text,
      error: `${label} must be ${maxLength} characters or fewer.`,
      findings: [],
    };
  }
  const findings = detectSensitiveContent(text);
  if (findings.length > 0) {
    return {
      ok: false,
      value: text,
      error: `Remove sensitive data before saving (${findings.map((f) => f.label).join(', ')}).`,
      findings,
    };
  }
  return { ok: true, value: text, error: null, findings: [] };
}

/**
 * Obfuscates numeric coordinates to ~100m precision (3 decimal places) for privacy-safe display.
 */
export function obfuscateCoordinate(num) {
  const parsed = Number(num);
  if (!Number.isFinite(parsed)) return null;
  return Number(parsed.toFixed(3));
}

/**
 * Validates an external official URL: only https: URLs without embedded credentials are accepted.
 */
export function isSafeOfficialUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}
