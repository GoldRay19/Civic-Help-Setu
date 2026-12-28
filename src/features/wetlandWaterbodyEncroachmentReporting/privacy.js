/**
 * @file privacy.js
 * @description Privacy and URL-safety safeguards for Issue #7318:
 * - Allowlisted HTTPS-only official portal & map URL validator (blocks HTTP,
 *   javascript:, credentials, localhost, IP literals, shorteners, unapproved hosts)
 * - Automatic detection & redaction of Aadhaar-like IDs, PAN, email, UPI, phone,
 *   high-precision GPS (4+ decimals), secrets/OTPs, bank/IFSC, and labeled private
 *   landholder/complainant/accused names
 * - Masked local reference validation (rejects raw PII / unmasked IDs)
 * - Plain-text control-character scrubbing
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

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'indianwetlands.in',
  'wetlandsofindia.org',
  'moef.gov.in',
  'egazette.gov.in',
  'vedas.sac.gov.in',
  'www.sac.gov.in',
  'bhuvan.nrsc.gov.in',
  'indiawris.gov.in',
  'jalshakti-dowr.gov.in',
  'parivesh.nic.in',
  'greentribunal.gov.in',
  'cpcb.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'indiacode.nic.in',
  'www.swak.kerala.gov.in',
  'swak.kerala.gov.in',
  'www.tnswa.tn.gov.in',
  'tnswa.tn.gov.in',
  'swa.delhi.gov.in',
  'epco.mp.gov.in',
  'upwetlands.in',
  'wildlife.odisha.gov.in',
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
    label: 'Labeled private party / complainant name',
    pattern:
      /\b(?:landholder|landowner|owner(?:\s+name)?|complainant(?:\s+name)?|petitioner|accused|encroacher(?:\s+name)?|pattadar|builder(?:\s+name)?|resident(?:\s+name)?)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}(?=[,;\n.]|$)/gi,
    replacement: '[REDACTED-PARTY]',
  },
]);

/**
 * Strips ASCII control characters and collapses whitespace.
 */
export function sanitizePlainLine(value, maxLength = 300) {
  const input = String(value ?? '');
  let stripped = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isDisallowedControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    stripped += isDisallowedControl ? ' ' : input[i];
  }
  return stripped.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Validates that a URL is HTTPS, free of embedded credentials, non-local,
 * non-IP, non-shortener, and hosted on an allowlisted official domain.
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
 * Detects and redacts sensitive personal data or precise private GPS coords.
 */
export function redactSensitiveText(input) {
  let sanitized = String(input ?? '');
  const detected = [];
  for (const rule of REDACTION_PATTERNS) {
    const matches = sanitized.match(rule.pattern);
    if (matches && matches.length > 0) {
      detected.push({ key: rule.key, label: rule.label, count: matches.length });
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
  }
  return {
    sanitized,
    detected,
    hasSensitiveData: detected.length > 0,
  };
}

/**
 * Validates a short masked local reference token (e.g., WB-KA-2026-01).
 * Rejects raw phone numbers, Aadhaar-like 12-digit numbers, emails, and long numeric IDs.
 */
export function validateMaskedReference(rawRef) {
  const value = sanitizePlainLine(rawRef, 40).toUpperCase();
  if (!value) {
    return {
      valid: false,
      value: '',
      error: 'Enter a short masked reference (e.g., WB-KL-2026-01).',
    };
  }
  if (/@/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Do not use an email address as a reference token.',
    };
  }
  const digitsOnly = value.replace(/\D/g, '');
  if (digitsOnly.length >= 10) {
    return {
      valid: false,
      value,
      error: 'Reference contains 10+ digits. Mask phone, Aadhaar, or long docket numbers first.',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Use 3–32 characters: uppercase letters, digits, and hyphens only (e.g., WB-TN-2026-04).',
    };
  }
  return { valid: true, value, error: null };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function csvEscapeCell(value) {
  let str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
