/**
 * @file privacy.js
 * @description Host allowlisting, HTTPS-only URL verification, PII/secret redaction,
 * control-character stripping, reference masking, and CWE-1236 CSV neutralization
 * for the Agricultural Input Subsidy Application and Grievance Dependency Planner (#7490).
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'agriwelfare.gov.in',
  'agricoop.gov.in',
  'agrimachinery.nic.in',
  'pmksy.gov.in',
  'fert.nic.in',
  'urvarak.nic.in',
  'seednet.gov.in',
  'soilhealth.dac.gov.in',
  'agristack.gov.in',
  'dbtbharat.gov.in',
  'pfms.nic.in',
  'pgportal.gov.in',
  'mkisan.gov.in',
  'nalsa.gov.in',
  'rtionline.gov.in',
  'mahadbt.maharashtra.gov.in',
  'bhulekh.mahabhumi.gov.in',
  'agriculture.up.gov.in',
  'upbhulekh.gov.in',
  'fruits.karnataka.gov.in',
  'landrecords.karnataka.gov.in',
  'tnagrisnet.tn.gov.in',
  'eservices.tn.gov.in',
  'krushak.odisha.gov.in',
  'bhulekh.ori.nic.in',
  'sugam.odisha.gov.in',
]);

/**
 * Strips ASCII control characters (except standard newlines/tabs when allowed).
 */
export function stripControlChars(value, { preserveNewlines = false } = {}) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const isLineBreak = code === 10 || code === 13 || code === 9;
    if ((code < 32 || code === 127) && !(preserveNewlines && isLineBreak)) {
      continue;
    }
    out += value[i];
  }
  return out;
}

/**
 * Validates that a source URL uses HTTPS and points to an allowlisted
 * official Indian government/statutory hostname.
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return { valid: false, reason: 'URL is missing.', normalizedUrl: '', hostname: '' };
  }
  const cleaned = stripControlChars(rawUrl).trim();
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return { valid: false, reason: 'URL is malformed.', normalizedUrl: '', hostname: '' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS official URLs are accepted.', normalizedUrl: '', hostname: parsed.hostname };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded credentials are not allowed in URLs.', normalizedUrl: '', hostname: parsed.hostname };
  }
  const hostname = parsed.hostname.toLowerCase();
  const isAllowed = ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`),
  );
  if (!isAllowed) {
    return {
      valid: false,
      reason: `Hostname "${hostname}" is not on the official allowlist.`,
      normalizedUrl: '',
      hostname,
    };
  }
  return {
    valid: true,
    reason: 'Allowlisted HTTPS official domain.',
    normalizedUrl: parsed.toString(),
    hostname,
  };
}

/**
 * Redacts personal data, financial identifiers, secrets, exact coordinates,
 * and labeled personal names from free-form text before storage or display.
 */
export function redactSensitiveText(input, { maxLength = 600 } = {}) {
  if (typeof input !== 'string') return { text: '', redactedFlags: [] };
  const flags = new Set();
  let text = stripControlChars(input, { preserveNewlines: true }).trim();

  const apply = (regex, replacement, flag) => {
    text = text.replace(regex, (match) => {
      if (match) flags.add(flag);
      return replacement;
    });
  };

  // OTPs, PINs, passwords, API tokens
  apply(
    /\b(?:otp|pin|pass(?:word)?|token|secret|cvv)\s*[:=-]?\s*[A-Za-z0-9@#._-]{4,32}/gi,
    '[REDACTED-SECRET]',
    'secret',
  );

  // Email addresses
  apply(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED-EMAIL]', 'email');

  // UPI handles (e.g., name@okaxis, farmer@ybl)
  apply(
    /\b[a-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|sbi|hdfc|icici)\b/gi,
    '[REDACTED-UPI]',
    'upi',
  );

  // PAN numbers
  apply(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[REDACTED-PAN]', 'pan');

  // IFSC codes
  apply(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED-IFSC]', 'ifsc');

  // Aadhaar-like 12-digit numbers (grouped or continuous)
  apply(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-AADHAAR]', 'aadhaar');

  // Kisan Credit Card / Bank account numbers (9 to 18 digits)
  apply(
    /\b(?:a\/c|acct|account|kcc|bank\s*no\.?)\s*[:#=-]?\s*\d{6,18}\b/gi,
    '[REDACTED-BANK]',
    'bank_account',
  );
  apply(/\b\d{11,18}\b/g, '[REDACTED-BANK]', 'bank_account');

  // Indian mobile / phone numbers (10 digits starting 6-9, optional +91)
  apply(/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, '[REDACTED-PHONE]', 'phone');

  // High-precision GPS coordinates (4+ decimal places)
  apply(
    /\b-?\d{1,2}\.\d{4,}\s*[,/]\s*-?\d{1,3}\.\d{4,}\b/g,
    '[REDACTED-GPS]',
    'gps',
  );

  // Labeled personal names
  apply(
    /\b(?:name|farmer\s*name|applicant|father'?s?\s*name|husband'?s?\s*name|beneficiary|owner)\s*[:=-]\s*[A-Za-z][A-Za-z.\s]{2,40}/gi,
    (match) => {
      const label = match.split(/[:=-]/)[0];
      return `${label}: [REDACTED-NAME]`;
    },
    'name',
  );

  // Truncate safely without breaking placeholder tokens
  if (text.length > maxLength) {
    text = `${text.slice(0, maxLength).trimEnd()}…`;
  }

  return { text, redactedFlags: Array.from(flags) };
}

/**
 * Masks any reference string so at most the trailing 3-4 characters remain visible
 * if it contains too many digits; otherwise returns the cleaned safe reference.
 */
export function maskReferenceCode(raw) {
  const cleaned = stripControlChars(typeof raw === 'string' ? raw : '').trim().toUpperCase();
  if (!cleaned) return '';
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length >= 9) {
    const tail = cleaned.slice(-4);
    return `****${tail}`;
  }
  return cleaned.slice(0, 32);
}

/**
 * CWE-1236 formula-injection safe CSV cell encoder.
 */
export function neutralizeCsvCell(value) {
  const str = stripControlChars(value == null ? '' : String(value), {
    preserveNewlines: true,
  });
  const trimmedStart = str.trimStart();
  const needsPrefix =
    /^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}
