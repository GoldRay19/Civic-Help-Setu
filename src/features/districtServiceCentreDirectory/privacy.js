/**
 * @file privacy.js
 * @description Privacy-first safeguards for Issue #7335:
 * - Allowlisted HTTPS-only official government URL validation (blocks http,
 *   credentials, localhost, IP literals, URL shorteners, and unapproved hosts)
 * - Automatic detection & redaction of Aadhaar-like IDs, PAN, email, UPI, phone,
 *   OTP/password/PIN/token, bank/IFSC, high-precision GPS (5+ decimals), and
 *   labeled private/staff names
 * - Masked visit reference validation (rejects unmasked sensitive identifiers)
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

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'csc.gov.in',
  'digitalseva.csc.gov.in',
  'india.gov.in',
  'services.india.gov.in',
  'umang.gov.in',
  'serviceonline.gov.in',
  'pgportal.gov.in',
  'darpg.gov.in',
  'rtionline.gov.in',
  'meity.gov.in',
  'accessibleindia.gov.in',
  'disabilityaffairs.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'sevasindhu.karnataka.gov.in',
  'sewa.punjab.gov.in',
  'connect.punjab.gov.in',
  'meeseva.telangana.gov.in',
  'akshaya.kerala.gov.in',
  'bsk.wb.gov.in',
  'emitra.rajasthan.gov.in',
  'tnesevai.tn.gov.in',
  'edistrict.up.gov.in',
  'edistrict.delhigovt.nic.in',
  'sewasetu.assam.gov.in',
  'rtps.assam.gov.in',
  'serviceonline.bihar.gov.in',
  'digitalgujarat.gov.in',
  'lokseva.mp.gov.in',
  'edistrict.odisha.gov.in',
  'jharbhoomi.jharkhand.gov.in',
  'jharsewa.jharkhand.gov.in',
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
    key: 'person_name',
    label: 'Labeled private or staff person name',
    pattern:
      /\b(?:applicant|citizen|operator|clerk|officer|vle|complainant|witness|staff|person|name)\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|phone|mobile|email|asked|said|for|and|with|by|in|from|to|pending|reported|submitted|noted|near|is|was|has)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

export function sanitizePlainLine(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  let cleaned = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 0 && code <= 8) || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127) {
      cleaned += ' ';
    } else {
      cleaned += value[i];
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function validateOfficialUrl(rawUrl, options = {}) {
  const { allowUnlistedGov = false } = options;
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'URL is empty.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'URL is malformed.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS official URLs are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Embedded credentials in URLs are not permitted.' };
  }
  if (parsed.port) {
    return { valid: false, reason: 'Custom ports are not permitted in official links.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) {
    return { valid: false, reason: 'Localhost or private hosts are blocked.' };
  }
  if (IPV4_PATTERN.test(hostname) || hostname.includes(':')) {
    return { valid: false, reason: 'IP literal URLs are blocked.' };
  }
  if (BLOCKED_SHORTENERS.has(hostname)) {
    return { valid: false, reason: 'URL shorteners are blocked for security and provenance.' };
  }
  const isAllowlisted = ALLOWED_OFFICIAL_HOSTS.includes(hostname);
  const isOfficialSuffix = hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in');
  if (!isAllowlisted && !(allowUnlistedGov && isOfficialSuffix)) {
    return {
      valid: false,
      reason: `Host "${hostname}" is not in the allowlisted official directory.`,
    };
  }
  return { valid: true, normalizedUrl: parsed.toString(), hostname };
}

export function redactSensitiveText(input) {
  const raw = typeof input === 'string' ? input : '';
  let sanitized = raw;
  const findings = [];
  for (const rule of REDACTION_PATTERNS) {
    const matches = sanitized.match(rule.pattern);
    if (matches && matches.length > 0) {
      findings.push({ key: rule.key, label: rule.label, count: matches.length });
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
  }
  return {
    sanitized,
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

export function validateMaskedReference(rawRef) {
  const cleaned = sanitizePlainLine(rawRef, 40).toUpperCase();
  if (!cleaned) {
    return { valid: false, reason: 'Enter a short masked visit reference (e.g. DSC-KA-2026-X1).' };
  }
  if (/\b\d{10,}\b/.test(cleaned) || /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(cleaned)) {
    return {
      valid: false,
      reason: 'Do not enter phone numbers, Aadhaar, or long unmasked numeric IDs. Use a masked code.',
    };
  }
  if (/[A-Z]{5}\d{4}[A-Z]/i.test(cleaned)) {
    return {
      valid: false,
      reason: 'PAN-like identifiers are not allowed in the reference field.',
    };
  }
  if (/@/.test(cleaned)) {
    return {
      valid: false,
      reason: 'Email addresses and UPI IDs are not allowed in the reference field.',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9-]{2,29}$/.test(cleaned)) {
    return {
      valid: false,
      reason: 'Use 3–30 uppercase letters, digits, or hyphens only (e.g. DSC-MH-XX4).',
    };
  }
  return { valid: true, normalized: cleaned };
}

export function neutralizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildSafeCsvContent(headers, rows) {
  const headerLine = headers.map(neutralizeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(neutralizeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}
