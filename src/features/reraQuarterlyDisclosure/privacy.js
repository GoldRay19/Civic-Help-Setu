/**
 * @file privacy.js
 * @description Privacy minimization, PII/credential detection, deterministic redaction,
 * registration reference masking, and official RERA portal URL verification for the
 * RERA Project Quarterly Disclosure Completeness and Buyer Query Workbench (#6129).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const BANK_ACCOUNT_PATTERN = /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token|api_?key|cvv)\b\s*[:=]?\s*\S+/gi;

const SENSITIVE_DETECTORS = Object.freeze([
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
]);

/**
 * Allowlisted authoritative hosts for RERA & supporting statutory records.
 * Includes `.gov.in` / `.nic.in` suffixes plus official non-`.gov.in` state RERA domain `up-rera.in`.
 */
const OFFICIAL_EXACT_HOSTS = new Set([
  'www.up-rera.in',
  'up-rera.in',
]);

/**
 * Scans user-provided text for PII or credentials without mutating it.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [] };
  const categories = [];
  for (const { category, pattern } of SENSITIVE_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories };
}

/**
 * Deterministically redacts emails, phone numbers, Aadhaar/PAN/Voter IDs,
 * bank account numbers, IFSC, UPI IDs, and passwords/OTPs/tokens.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const applyMask = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  applyMask(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  applyMask(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-BANK-ACCOUNT]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks a project registration reference for safer exports/logs while preserving
 * the jurisdiction prefix and trailing digits for identification.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskProjectRef(rawRef) {
  const { text: cleaned } = redactSensitiveText(String(rawRef ?? '').trim());
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (cleaned.length <= 6) return `${cleaned.slice(0, 2)}****`;
  const parts = cleaned.split('/');
  if (parts.length >= 3) {
    return parts
      .map((part, idx) => {
        if (idx === 0) return part;
        if (idx === parts.length - 1) return part.length > 3 ? `***${part.slice(-3)}` : '***';
        return '***';
      })
      .join('/');
  }
  return `${cleaned.slice(0, 4)}****${cleaned.slice(-3)}`;
}

/**
 * Validates that a source URL uses HTTPS and points to an authoritative government
 * or officially notified state RERA portal domain.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, normalizedUrl: string, hostname: string, reason: string }}
 */
export function verifyOfficialSourceUrl(rawUrl) {
  const candidate = String(rawUrl ?? '').trim();
  if (!candidate) {
    return { valid: false, normalizedUrl: '', hostname: '', reason: 'Source URL is missing.' };
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, normalizedUrl: '', hostname: '', reason: 'Source URL is not a valid URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, normalizedUrl: '', hostname: parsed.hostname, reason: 'Source URL must use HTTPS.' };
  }
  const host = parsed.hostname.toLowerCase();
  const isOfficialSuffix = host.endsWith('.gov.in') || host.endsWith('.nic.in');
  const isOfficialExact = OFFICIAL_EXACT_HOSTS.has(host);
  if (!isOfficialSuffix && !isOfficialExact) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: host,
      reason: 'Source URL must point to an official .gov.in, .nic.in, or notified state RERA domain.',
    };
  }
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostname: host,
    reason: 'Authoritative HTTPS domain verified.',
  };
}

/**
 * Deeply sanitizes free-text fields in a record before logging or exporting.
 * @param {Record<string, unknown>} payload
 * @returns {Record<string, unknown>}
 */
export function sanitizeForLog(payload) {
  if (payload == null) return payload;
  if (typeof payload === 'string') return redactSensitiveText(payload).text;
  if (Array.isArray(payload)) return payload.map(sanitizeForLog);
  if (typeof payload === 'object') {
    const out = {};
    for (const [key, value] of Object.entries(payload)) {
      if (/(password|otp|token|secret|aadhaar|pan|bank|ifsc|upi|phone|email)/i.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeForLog(value);
      }
    }
    return out;
  }
  return payload;
}
