/**
 * @file privacy.js
 * @description Privacy and URL-safety safeguards for Issue #7276:
 * - Allowlisted HTTPS-only official portal & statutory-source URL validator
 * - Automatic detection & redaction of Aadhaar-like IDs, PAN, email, UPI, phone,
 *   high-precision GPS (4+ decimals), secrets/OTPs, bank/IFSC, and labeled private names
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
  'dolr.gov.in',
  'svamitva.nic.in',
  'igod.gov.in',
  'services.india.gov.in',
  'indiacode.nic.in',
  'nalsa.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'upbhulekh.gov.in',
  'upbhunaksha.gov.in',
  'vaad.up.nic.in',
  'mahabhumi.gov.in',
  'mahabhunakasha.mahabhumi.gov.in',
  'emojni2.mahabhumi.gov.in',
  'landrecords.karnataka.gov.in',
  'eservices.tn.gov.in',
  'mpbhulekh.gov.in',
  'rcms.mp.gov.in',
  'apnakhata.rajasthan.gov.in',
  'www.bhunaksha.rajasthan.gov.in',
  'bhunaksha.rajasthan.gov.in',
  'anyror.gujarat.gov.in',
  'indiankanoon.org',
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
    label: 'Labeled private party / neighbor / owner name',
    pattern:
      /\b(?:landholder|landowner|owner(?:\s+name)?|neighbour|neighbor|co-?sharer|applicant|respondent|objector|pattadar|khatedar|encroacher|witness)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}(?=[,;\n.]|$)/gi,
    replacement: '[REDACTED-PARTY]',
  },
]);

/**
 * Strips ASCII control characters and collapses excessive whitespace.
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
 * Strict allowlisted HTTPS official source URL validator.
 * Blocks HTTP, javascript:, credentials, localhost, IP literals, shorteners, and unknown hosts.
 */
export function validateOfficialUrl(rawUrl, extraAllowedHosts = []) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { valid: false, reason: 'missing_url', url: null };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'malformed_url', url: null };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'https_required', url: null };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'credentials_disallowed', url: null };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost')) {
    return { valid: false, reason: 'localhost_disallowed', url: null };
  }
  if (IPV4_PATTERN.test(host) || host.includes(':')) {
    return { valid: false, reason: 'ip_literal_disallowed', url: null };
  }
  if (BLOCKED_SHORTENERS.has(host)) {
    return { valid: false, reason: 'shortener_disallowed', url: null };
  }
  const allowlist = new Set([...ALLOWED_OFFICIAL_HOSTS, ...extraAllowedHosts]);
  if (!allowlist.has(host)) {
    return { valid: false, reason: 'host_not_allowlisted', url: null };
  }
  return { valid: true, reason: null, host, url: parsed.toString() };
}

/**
 * Redacts personal/sensitive patterns before local persistence or export.
 */
export function redactSensitiveText(rawText) {
  let sanitized = String(rawText ?? '');
  const detected = [];

  for (const rule of REDACTION_PATTERNS) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (matcher.test(sanitized)) {
      detected.push(rule.key);
      sanitized = sanitized.replace(
        new RegExp(rule.pattern.source, rule.pattern.flags),
        rule.replacement,
      );
    }
  }

  return {
    sanitized,
    hadRedactions: detected.length > 0,
    detected,
  };
}

/**
 * Masks an optional local survey/case reference (e.g. "142/2A" -> "***2A")
 * so raw parcel identifiers do not leak into exports.
 */
export function maskReference(rawRef) {
  const cleaned = sanitizePlainLine(rawRef, 60);
  if (!cleaned) return '';
  const visible = cleaned.slice(-Math.min(3, Math.max(1, cleaned.length - 1)));
  return cleaned.length <= 2 ? '**' : `***${visible}`;
}

/**
 * Validates an optional user-entered masked case/application reference.
 * Rejects Aadhaar-like numbers, phone numbers, emails, PAN, or unmasked long digit runs.
 */
export function validateMaskedReference(rawRef) {
  const cleaned = sanitizePlainLine(rawRef, 40);
  if (!cleaned) return { valid: true, value: '' };
  const check = redactSensitiveText(cleaned);
  if (check.hadRedactions) {
    return {
      valid: false,
      error:
        'Do not enter full Aadhaar, phone, PAN, email, OTP, or bank numbers. Use a masked reference like DEM-***24.',
    };
  }
  if (/\d{7,}/.test(cleaned)) {
    return {
      valid: false,
      error:
        'Mask long application numbers (keep only the last 2–3 digits, e.g. CASE-***18).',
    };
  }
  if (!/^[A-Za-z0-9*/._ -]{2,40}$/.test(cleaned)) {
    return {
      valid: false,
      error: 'Use only letters, digits, spaces, and / . _ - * characters.',
    };
  }
  return { valid: true, value: cleaned };
}

/**
 * Neutralizes CSV spreadsheet formula injection (CWE-1236) and wraps safely in quotes.
 */
export function escapeCsvCell(value) {
  const clean = sanitizePlainLine(value, 600);
  const neutralized = /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
  return `"${neutralized.replaceAll('"', '""')}"`;
}
