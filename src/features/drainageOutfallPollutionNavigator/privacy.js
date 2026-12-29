/**
 * @file privacy.js
 * @description Privacy, URL-safety, and export-safety safeguards for Issue #6446:
 * - Allowlisted HTTPS-only official portal & status URL validator (blocks HTTP,
 *   javascript:, embedded credentials, localhost, IPs, URL shorteners, unknown hosts)
 * - Automatic detection & redaction of Aadhaar-like IDs, PAN, email, UPI, phone,
 *   high-precision GPS (4+ decimals), secrets/OTPs, bank/IFSC, and labeled private names
 * - Masked external docket reference validation (rejects unmasked personal IDs & long raw tokens)
 * - Control-character scrubbing without regex control ranges
 * - CWE-1236 spreadsheet formula neutralization for CSV exports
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

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'cpcb.gov.in',
  'cpcb.nic.in',
  'moef.gov.in',
  'indiacode.nic.in',
  'egazette.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'greentribunal.gov.in',
  'sbmurban.org',
  'swachh.city',
  'nmcg.nic.in',
  'jalshakti-dowr.gov.in',
  'indiawris.gov.in',
  'nhai.gov.in',
  'railmadad.indianrailways.gov.in',
  'indianrailways.gov.in',
  'mpcb.gov.in',
  'grievances.maharashtra.gov.in',
  'portal.mcgm.gov.in',
  'dpcc.delhigovt.nic.in',
  'dpcc.delhi.gov.in',
  'kspcb.karnataka.gov.in',
  'tnpcb.gov.in',
  'jansunwai.up.nic.in',
  'uppcb.in',
  'gpcb.gujarat.gov.in',
  'wbpcb.gov.in',
  'wbocmms.nic.in',
  'environment.rajasthan.gov.in',
  'hppcb.in',
  'esamadhan.nic.in',
  'kspcb.kerala.gov.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const SAFE_MASKED_REF_PATTERN = /^[A-Z0-9][A-Z0-9*#/-]{2,31}$/i;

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
    pattern:
      /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'precise_gps',
    label: 'High-precision GPS coordinates (4+ decimals)',
    pattern: /[-+]?\d{1,2}\.\d{4,}\s*[,/]\s*[-+]?\d{1,3}\.\d{4,}/g,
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
    key: 'private_party_name',
    label: 'Labeled private individual / complainant name',
    pattern:
      /\b(?:complainant|petitioner|resident|owner|landowner|tenant|accused|manager|operator|witness)(?:\s+name)?\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}(?=[,;\n.]|$)/gi,
    replacement: '[REDACTED-PARTY]',
  },
]);

const FORBIDDEN_EXPORT_KEYS = new Set([
  'phone',
  'mobile',
  'email',
  'aadhaar',
  'pan',
  'password',
  'otp',
  'token',
  'secret',
  'bankaccount',
  'ifsc',
  'exactcoords',
  'scadaendpoint',
  'overridecode',
]);

/**
 * Strips disallowed ASCII control characters and collapses whitespace.
 */
export function sanitizePlainLine(value, maxLength = 300) {
  const input = String(value ?? '');
  let stripped = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isDisallowed =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    stripped += isDisallowed ? ' ' : input[i];
  }
  return stripped.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Validates that a URL uses HTTPS, has no embedded credentials, is not localhost/IP/shortener,
 * and belongs to an allowlisted official government or statutory domain.
 */
export function safeOfficialHttpsUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local')) return null;
    if (IPV4_PATTERN.test(host) || host.includes(':')) return null;
    if (BLOCKED_SHORTENERS.has(host)) return null;
    const isAllowed = allowedHosts.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    if (!isAllowed) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Detects and redacts sensitive personal data and high-precision GPS pins.
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  const redactions = [];
  for (const rule of REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let matches = 0;
    text = text.replace(regex, () => {
      matches += 1;
      return rule.replacement;
    });
    if (matches > 0) {
      redactions.push({ key: rule.key, label: rule.label, count: matches });
    }
  }
  return {
    text,
    redactions,
    hadRedactions: redactions.length > 0,
  };
}

/**
 * Validates an optional user-entered external docket/complaint reference.
 * Encourages masked references (e.g., ULB-2026-***42) and rejects raw PII or unmasked IDs.
 */
export function validateMaskedReference(rawValue) {
  const cleaned = sanitizePlainLine(rawValue, 48);
  if (!cleaned) {
    return { valid: true, value: '', warning: null, error: null };
  }
  const piiCheck = redactSensitiveText(cleaned);
  if (piiCheck.hadRedactions) {
    return {
      valid: false,
      value: '',
      warning: null,
      error:
        'Do not store phone numbers, emails, Aadhaar, PAN, OTPs, bank details, or precise GPS inside the reference field.',
    };
  }
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length >= 9 && !cleaned.includes('*')) {
    return {
      valid: false,
      value: '',
      warning: null,
      error:
        'Mask long docket/tracking numbers before saving locally (for example, SPCB-***4821 instead of the full 9+ digit number).',
    };
  }
  if (!SAFE_MASKED_REF_PATTERN.test(cleaned)) {
    return {
      valid: false,
      value: '',
      warning: null,
      error:
        'Use only letters, digits, hyphens, slashes, # or * (3 to 32 characters) for your masked reference.',
    };
  }
  const warning =
    !cleaned.includes('*') && digitsOnly.length >= 5
      ? 'Tip: Replace middle digits with * (for example, MCGM-***78) if this reference could identify your personal account.'
      : null;
  return {
    valid: true,
    value: cleaned,
    warning,
    error: null,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  const firstChar = text.charAt(0);
  const neutralized =
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '-' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r'
      ? `'${text}`
      : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Recursively strips forbidden sensitive keys from objects/arrays prior to JSON export.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_EXPORT_KEYS.has(k.toLowerCase())) continue;
      out[k] = stripForbiddenKeys(v);
    }
    return out;
  }
  return value;
}
