/**
 * @file privacy.js
 * @description Privacy-by-design safeguards for Issue #7509:
 * - Allowlisted HTTPS-only official URL validation (blocks credentials, http:,
 *   javascript:, localhost, IP literals, URL shorteners, and unapproved domains)
 * - Automatic detection & redaction of PII, passwords/OTPs/tokens, Aadhaar/PAN,
 *   phone, email, UPI, bank/IFSC, 5+ decimal GPS, and labeled personal names
 * - Masked role-handle validation (avoids collecting raw reviewer/citizen names)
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
  'pgportal.gov.in',
  'darpg.gov.in',
  'india.gov.in',
  'services.india.gov.in',
  'rtionline.gov.in',
  'digilocker.gov.in',
  'umang.gov.in',
  'nfsa.gov.in',
  'crsorgi.gov.in',
  'nalsa.gov.in',
  'egramswaraj.gov.in',
  'panchayat.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'maharashtra.gov.in',
  'sevasindhu.karnataka.gov.in',
  'tnesevai.tn.gov.in',
  'tn.gov.in',
  'kerala.gov.in',
  'rajasthan.gov.in',
  'up.gov.in',
  'edistrict.delhigovt.nic.in',
  'mcgm.gov.in',
  'bbmp.gov.in',
  'chennaicorporation.gov.in',
  'passportindia.gov.in',
  'epfindia.gov.in',
  'uidai.gov.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const MASKED_HANDLE_PATTERN = /^[A-Z]{2,6}(?:-[A-Z0-9]{2,6}){1,3}$/;

const REDACTION_PATTERNS = Object.freeze([
  Object.freeze({
    key: 'case_or_application_id',
    label: 'Raw personal application / case number',
    pattern: /\b(?:case|application|app|grievance|ticket|ref)\s*(?:id|no\.?|number)?\s*[:=#]\s*[A-Z0-9/-]{10,28}\b/gi,
    replacement: '[REDACTED-CASE-ID]',
  }),
  Object.freeze({
    key: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b(?:\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/g,
    replacement: '[REDACTED-AADHAAR]',
  }),
  Object.freeze({
    key: 'pan',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  }),
  Object.freeze({
    key: 'email',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  }),
  Object.freeze({
    key: 'upi',
    label: 'UPI ID',
    pattern:
      /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm)\b/gi,
    replacement: '[REDACTED-UPI]',
  }),
  Object.freeze({
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  }),
  Object.freeze({
    key: 'high_precision_gps',
    label: 'High-precision GPS coordinates (5+ decimals)',
    pattern: /[-+]?\d{1,2}\.\d{5,}\s*[,/]\s*[-+]?\d{1,3}\.\d{5,}/g,
    replacement: '[REDACTED-COORDS]',
  }),
  Object.freeze({
    key: 'credential_or_secret',
    label: 'Credential / Password / OTP / Token / API key',
    pattern: /\b(?:otp|pin|password|passwd|passcode|token|secret|api[_-]?key|bearer|cookie|session[_-]?id)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  }),
  Object.freeze({
    key: 'bank_or_ifsc',
    label: 'Bank account or IFSC code',
    pattern: /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED-BANK]',
  }),
  Object.freeze({
    key: 'labeled_person_name',
    label: 'Labeled personal name (citizen, reviewer, or official)',
    pattern:
      /\b(?:applicant|citizen|beneficiary|reviewer|author|owner|officer|complainant|petitioner|respondent|witness|name)(?:\s+name)?\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|for|and|with|by|in|from|to|pending|reported|submitted|noted|approved|rejected|flagged|needs|unit|team|desk|cell|section|branch|department)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  }),
]);

export function sanitizePlainLine(value, maxLength = 320) {
  if (typeof value !== 'string') return '';
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      result += value[i];
    } else if (code === 0x09 || code === 0x0a || code === 0x0d) {
      result += ' ';
    }
  }
  return result.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function scanSensitiveText(input) {
  const text = typeof input === 'string' ? input : '';
  const findings = [];
  if (!text) return findings;
  REDACTION_PATTERNS.forEach(({ key, label, pattern }) => {
    const matcher = new RegExp(pattern.source, pattern.flags);
    const matches = text.match(matcher);
    if (matches && matches.length > 0) {
      findings.push({ key, label, count: matches.length });
    }
  });
  return findings;
}

export function redactSensitiveText(input) {
  const original = typeof input === 'string' ? input : '';
  if (!original) {
    return { sanitized: '', findings: [], changed: false };
  }
  const findings = scanSensitiveText(original);
  let sanitized = original;
  REDACTION_PATTERNS.forEach(({ pattern, replacement }) => {
    const matcher = new RegExp(pattern.source, pattern.flags);
    sanitized = sanitized.replace(matcher, replacement);
  });
  return {
    sanitized,
    findings,
    changed: sanitized !== original,
  };
}

export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'URL is required.', normalized: null };
  }
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'URL format is invalid.', normalized: null };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS official URLs are permitted.', normalized: null };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URLs must not embed credentials.', normalized: null };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local')) {
    return { valid: false, reason: 'Localhost or private hosts are blocked.', normalized: null };
  }
  if (IPV4_PATTERN.test(host) || host.startsWith('[') || host.includes(':')) {
    return { valid: false, reason: 'IP-literal URLs are blocked.', normalized: null };
  }
  if (BLOCKED_SHORTENERS.has(host)) {
    return { valid: false, reason: 'URL shorteners are not allowed for official provenance.', normalized: null };
  }
  const isAllowlisted = ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
  if (!isAllowlisted) {
    return {
      valid: false,
      reason: `Host "${host}" is not in ALLOWED_OFFICIAL_HOSTS.`,
      normalized: null,
    };
  }
  return { valid: true, reason: '', normalized: parsed.toString() };
}

export function safeHttpsUrl(rawUrl) {
  const result = validateOfficialUrl(rawUrl);
  return result.valid ? result.normalized : null;
}

export function validateMaskedHandle(rawHandle) {
  const cleaned = sanitizePlainLine(rawHandle, 32).toUpperCase();
  if (!cleaned) {
    return { valid: false, reason: 'Provide a masked role handle (e.g. REV-SRC-03).' };
  }
  if (scanSensitiveText(cleaned).length > 0) {
    return { valid: false, reason: 'Do not enter personal IDs, emails, phone numbers, or credentials as handles.' };
  }
  if (!MASKED_HANDLE_PATTERN.test(cleaned)) {
    return { valid: false, reason: 'Use role-handle format such as OWN-02, REV-DOM-04, or PUB-06.' };
  }
  return { valid: true, value: cleaned, reason: '' };
}

export function neutralizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const cleaned = raw.replace(/\r?\n/g, ' ').trim();
  const needsPrefix = /^[=+\-@\t\r]/.test(cleaned);
  const safe = needsPrefix ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function containsCredentialRequestPrompt(text) {
  const normalized = sanitizePlainLine(text, 800).toLowerCase();
  if (!normalized) return false;
  const matcher = /(enter|provide|share|submit|type)\s+(your\s+)?(passwords?|otps?|pins?|aadhaar|cvv|passcode|login credentials|api key)/g;
  let match = matcher.exec(normalized);
  while (match !== null) {
    const prefix = normalized.slice(Math.max(0, match.index - 18), match.index);
    const isNegated = /\b(?:never|do\s+not|don't|must\s+not|cannot|avoid)\s+$/.test(prefix);
    if (!isNegated) {
      return true;
    }
    match = matcher.exec(normalized);
  }
  return false;
}
