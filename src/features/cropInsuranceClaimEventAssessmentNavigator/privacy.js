/**
 * @file privacy.js
 * @description Privacy, URL-safety, and export-safety safeguards for Issue #7491:
 * - Allowlisted HTTPS-only official portal URL validation
 * - Automatic detection & redaction of Aadhaar-like IDs, PAN, email, UPI, phone,
 *   bank/IFSC, KCC/loan IDs, OTP/password/PIN/token, high-precision GPS (4+ decimals),
 *   and labeled private farmer/official names
 * - Control-character scrubbing and truncation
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
  'pmfby.gov.in',
  'www.pmfby.gov.in',
  'agriwelfare.gov.in',
  'www.agriwelfare.gov.in',
  'agristack.gov.in',
  'pib.gov.in',
  'krishi.maharashtra.gov.in',
  'rnr.maharashtra.gov.in',
  'jrfry.jharkhand.gov.in',
  'www.jrfry.jharkhand.gov.in',
  'dmrelief.rajasthan.gov.in',
  'odisha.gov.in',
  'agri.odisha.gov.in',
  'mausam.imd.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'egazette.gov.in',
  'indiacode.nic.in',
  'irdai.gov.in',
  'nalsa.gov.in',
  'bsb.wb.gov.in',
]);

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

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
    pattern: /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?|kcc|loan(?:\s+id|\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{5,24}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'ifsc_standalone',
    label: 'Standalone IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'labeled_person',
    label: 'Labeled private individual name',
    pattern:
      /\b(?:farmer|applicant|claimant|surveyor|owner|complainant|agent|name)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

/**
 * Validates that a URL is an HTTPS link on the allowlisted official host list.
 * Blocks http:, javascript:, data:, credentials, localhost, IP literals, and shorteners.
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'missing_url', host: null, url: null };
  }
  const trimmed = rawUrl.trim();
  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, reason: 'unsafe_scheme', host: null, url: null };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'malformed_url', host: null, url: null };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'non_https', host: parsed.hostname, url: null };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'embedded_credentials', host: parsed.hostname, url: null };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || IPV4_RE.test(host) || host.startsWith('[')) {
    return { valid: false, reason: 'disallowed_host', host, url: null };
  }
  if (BLOCKED_SHORTENERS.has(host)) {
    return { valid: false, reason: 'url_shortener', host, url: null };
  }
  if (!ALLOWED_OFFICIAL_HOSTS.includes(host)) {
    return { valid: false, reason: 'unallowlisted_host', host, url: null };
  }
  return { valid: true, reason: 'ok', host, url: parsed.toString() };
}

/**
 * Strips ASCII control characters (except spaces) and trims length.
 */
export function sanitizePlainLine(value, maxLength = 400) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      out += value[i];
    } else if (code === 0x09 || code === 0x0a || code === 0x0d) {
      out += ' ';
    }
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Automatically detects and redacts sensitive identifiers from free text.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string' || !input) {
    return { sanitized: '', redactions: [], hadRedactions: false };
  }
  let working = input;
  const redactions = [];
  for (const rule of REDACTION_PATTERNS) {
    rule.pattern.lastIndex = 0;
    const matches = working.match(rule.pattern);
    if (matches && matches.length > 0) {
      redactions.push({ key: rule.key, label: rule.label, count: matches.length });
      working = working.replace(rule.pattern, rule.replacement);
    }
  }
  return {
    sanitized: working,
    redactions,
    hadRedactions: redactions.length > 0,
  };
}

/**
 * CWE-1236 CSV formula neutralization: prefixes cells starting with
 * =, +, -, @, tab, or carriage return with a single quote.
 */
export function neutralizeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}
