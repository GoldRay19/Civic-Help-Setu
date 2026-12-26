/**
 * @file privacy.js
 * @description Data-minimization, PII/credential scanning, deterministic redaction,
 * masked reference helpers, and strict official HTTPS URL validation for the
 * Slum Rehabilitation Transit Rent Payment & Notice Tracker (#6132).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const PASSPORT_PATTERN = /\b([A-Z])(\d{7})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|cvv|secret_?key|auth_?token|api_?key)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'passport', pattern: PASSPORT_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
];

const OFFICIAL_HOST_SUFFIXES = ['.gov.in', '.nic.in'];
const OFFICIAL_EXACT_HOSTS = new Set(['gov.in', 'nic.in']);

/**
 * Scans arbitrary text for sensitive PII or credential patterns without mutating it.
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
 * Deterministically redacts emails, phones, government IDs, bank details, UPI, IFSC, and credentials.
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
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-ACCOUNT]');
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-VOTER-ID]');
  applyMask(PASSPORT_PATTERN, 'passport', '[REDACTED-PASSPORT]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-2)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks a tenement, hutment, or unit reference so full unit identifiers are not exposed by default.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskUnitReference(rawRef) {
  const cleaned = redactSensitiveText(String(rawRef ?? '').trim()).text;
  if (!cleaned) return 'UNIT-UNSPECIFIED';
  const parts = cleaned.split(/([/\-\s]+)/);
  let masked = false;
  return parts
    .map((part) => {
      if (!part || /^[/\-\s]+$/.test(part)) return part;
      if (!masked && /\d/.test(part)) {
        masked = true;
        if (part.length <= 2) return '**';
        return `***${part.slice(-2)}`;
      }
      return part;
    })
    .join('');
}

/**
 * Masks an official notice or order reference while retaining the issuing prefix and last 2 chars.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskNoticeReference(rawRef) {
  const cleaned = redactSensitiveText(String(rawRef ?? '').trim()).text;
  if (!cleaned) return 'NOTICE-UNSPECIFIED';
  const segments = cleaned.split('/');
  if (segments.length <= 1) {
    if (cleaned.length <= 4) return '****';
    return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
  }
  const head = segments[0];
  const last = segments[segments.length - 1];
  const tailMasked = last.length <= 2 ? '**' : `***${last.slice(-2)}`;
  return `${head}/…/${tailMasked}`;
}

/**
 * Validates that a source URL uses HTTPS, has no embedded credentials,
 * and checks whether it resolves to an official `.gov.in` or `.nic.in` domain.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, isOfficialDomain: boolean, status: 'verified_official_domain' | 'non_official_domain' | 'insecure_http' | 'invalid_url' | 'missing', normalizedUrl: string }}
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, isOfficialDomain: false, status: 'missing', normalizedUrl: '' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) {
      return { valid: false, isOfficialDomain: false, status: 'invalid_url', normalizedUrl: '' };
    }
    if (parsed.protocol === 'http:') {
      return { valid: false, isOfficialDomain: false, status: 'insecure_http', normalizedUrl: '' };
    }
    if (parsed.protocol !== 'https:') {
      return { valid: false, isOfficialDomain: false, status: 'invalid_url', normalizedUrl: '' };
    }
    const host = parsed.hostname.toLowerCase();
    const isOfficialDomain =
      OFFICIAL_EXACT_HOSTS.has(host) ||
      OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
    return {
      valid: isOfficialDomain,
      isOfficialDomain,
      status: isOfficialDomain ? 'verified_official_domain' : 'non_official_domain',
      normalizedUrl: parsed.toString(),
    };
  } catch {
    return { valid: false, isOfficialDomain: false, status: 'invalid_url', normalizedUrl: '' };
  }
}

/**
 * Sanitizes an object recursively for safe logging or export, redacting all string values.
 * @param {unknown} value
 * @returns {unknown}
 */
export function sanitizeForLog(value) {
  if (typeof value === 'string') {
    return redactSensitiveText(value).text;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForLog(item));
  }
  if (value && typeof value === 'object') {
    const safe = {};
    for (const [key, val] of Object.entries(value)) {
      if (/^(password|passcode|otp|pin|cvv|secret|token|aadhaar|pan|voterid|passport|bankaccount|ifsc|upi|email|phone)$/i.test(key)) {
        safe[key] = '[REDACTED-FIELD]';
      } else {
        safe[key] = sanitizeForLog(val);
      }
    }
    return safe;
  }
  return value;
}

/**
 * Produces a privacy-safe label for grievance owners or contributors.
 * @param {string} rawLabel
 * @param {string} fallback
 * @returns {{ label: string, piiDetected: boolean, categories: string[] }}
 */
export function sanitizeSafeLabel(rawLabel, fallback = 'Protected Resident Reference') {
  const trimmed = String(rawLabel ?? '').trim();
  if (!trimmed) {
    return { label: fallback, piiDetected: false, categories: [] };
  }
  const scan = scanSensitiveInput(trimmed);
  if (scan.blocked) {
    return {
      label: `${fallback} (sensitive text redacted)`,
      piiDetected: true,
      categories: scan.categories,
    };
  }
  return { label: trimmed, piiDetected: false, categories: [] };
}
