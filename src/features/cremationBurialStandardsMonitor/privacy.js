/**
 * @file privacy.js
 * @description Privacy guardrails, sensitive-pattern detection, deterministic redaction,
 * and official portal URL safety checks for the District Public Cremation and Burial
 * Facility Service Standards Disclosure Monitor (#5455).
 *
 * The workspace never requests credentials, OTPs, full identity numbers, phone numbers,
 * email addresses, bank/UPI details, or sensitive personal certificates.
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b\d{8}(\d{4})\b/g;
const PAN_PATTERN = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi;
const VOTER_ID_PATTERN = /\b[A-Z]{3}\d{7}\b/gi;
const PASSPORT_PATTERN = /\b[A-PR-WY][1-9]\d{6}\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)[A-Z0-9]{6}\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|one[\s-]?time[\s-]?password|pin|secret[\s_]?key|auth[\s_]?token|bearer)\b\s*[:=]\s*\S+/gi;
const OTP_CODE_PATTERN = /\b(?:otp|pin)\s+(?:is\s+)?\d{4,8}\b/gi;
const DEATH_CERT_NO_PATTERN =
  /\b(?:death\s*cert(?:ificate)?|reg(?:istration)?)\s*(?:no\.?|number|#)\s*[:=-]?\s*[A-Z0-9/-]{5,}\b/gi;

const SENSITIVE_DETECTORS = [
  { category: 'credential', label: 'password, OTP, PIN, or token', pattern: CREDENTIAL_PATTERN },
  { category: 'otp_code', label: 'OTP or PIN code', pattern: OTP_CODE_PATTERN },
  { category: 'aadhaar', label: '12-digit ID pattern (Aadhaar-like)', pattern: AADHAAR_SPACED_PATTERN },
  {
    category: 'aadhaar_compact',
    label: '12-digit ID number',
    pattern: AADHAAR_COMPACT_PATTERN,
  },
  { category: 'pan', label: 'PAN-like identifier', pattern: PAN_PATTERN },
  { category: 'voter_id', label: 'voter ID-like identifier', pattern: VOTER_ID_PATTERN },
  { category: 'passport', label: 'passport-like identifier', pattern: PASSPORT_PATTERN },
  { category: 'email', label: 'email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'phone number', pattern: PHONE_PATTERN },
  { category: 'ifsc', label: 'bank IFSC code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI handle', pattern: UPI_PATTERN },
  {
    category: 'certificate_number',
    label: 'registration or death certificate number',
    pattern: DEATH_CERT_NO_PATTERN,
  },
];

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in'];

/**
 * Checks whether free text contains sensitive identity, contact, financial, or credential data.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[], labels: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [], labels: [] };

  const categories = [];
  const labels = [];

  for (const detector of SENSITIVE_DETECTORS) {
    detector.pattern.lastIndex = 0;
    if (detector.pattern.test(raw)) {
      categories.push(detector.category);
      labels.push(detector.label);
    }
    detector.pattern.lastIndex = 0;
  }

  return {
    blocked: categories.length > 0,
    categories,
    labels,
  };
}

/**
 * Deterministically redacts sensitive PII and credential patterns from free text.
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
  applyMask(OTP_CODE_PATTERN, 'otp_code', '[REDACTED-OTP]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  applyMask(PASSPORT_PATTERN, 'passport', '[REDACTED-ID]');
  applyMask(IFSC_PATTERN, 'ifsc', (_, prefix) => `${prefix}XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });
  applyMask(DEATH_CERT_NO_PATTERN, 'certificate_number', '[REDACTED-CERT-REF]');

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Validates that a source URL is a syntactically valid HTTPS URL and indicates
 * whether its hostname matches standard Indian public-sector suffixes (.gov.in / .nic.in).
 * Rejects javascript:, data:, http:, and malformed URLs.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, isHttps: boolean, isOfficialDomain: boolean, hostname: string, reason: string }}
 */
export function validateOfficialUrl(rawUrl) {
  const value = String(rawUrl ?? '').trim();
  if (!value) {
    return {
      valid: false,
      isHttps: false,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Source URL is missing.',
    };
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return {
      valid: false,
      isHttps: false,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Source URL is not a valid absolute URL.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      isHttps: false,
      isOfficialDomain: false,
      hostname: parsed.hostname.toLowerCase(),
      reason:
        parsed.protocol === 'http:'
          ? 'Source URL must use HTTPS rather than insecure HTTP.'
          : `Source URL protocol "${parsed.protocol}" is not permitted.`,
    };
  }

  if (!parsed.hostname || /\s/.test(parsed.hostname)) {
    return {
      valid: false,
      isHttps: true,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Source URL hostname is invalid.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const isOfficialDomain = OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => hostname.endsWith(suffix) && hostname.length > suffix.length,
  );

  return {
    valid: true,
    isHttps: true,
    isOfficialDomain,
    hostname,
    reason: isOfficialDomain
      ? 'Valid HTTPS official domain.'
      : 'Valid HTTPS URL, but domain does not end in .gov.in or .nic.in — verify authenticity manually.',
  };
}

/**
 * Convenience guard for safe external anchor href rendering.
 * @param {string} rawUrl
 * @returns {boolean}
 */
export function isSafeExternalHttpsUrl(rawUrl) {
  return validateOfficialUrl(rawUrl).valid;
}
