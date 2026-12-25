/**
 * @file privacy.js
 * @description Privacy-first input scanning, deterministic redaction, safe URL validation,
 * and neutral-language guardrails for the Public Drainage Catchment Maintenance Plan and
 * Ward-Level Desilting Accountability Explorer (#5450).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const VOTER_ID_PATTERN = /\b[A-Z]{3}\d{7}\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)[A-Z0-9]{6}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|api_?key|auth_?token|bearer)\b\s*[:=]\s*\S+/gi;
const CARD_NUMBER_PATTERN = /\b(?:\d{4}[\s-]){3}\d{4}\b/g;

const SENSITIVE_DETECTORS = [
  { category: 'credential', label: 'password / OTP / token', pattern: CREDENTIAL_PATTERN },
  { category: 'card_number', label: 'card / account number', pattern: CARD_NUMBER_PATTERN },
  { category: 'aadhaar', label: 'Aadhaar-like number', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: '12-digit identity number', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', label: 'PAN-like identifier', pattern: PAN_PATTERN },
  { category: 'voter_id', label: 'voter ID-like identifier', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', label: 'bank IFSC code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI ID', pattern: UPI_PATTERN },
  { category: 'email', label: 'email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'phone number', pattern: PHONE_PATTERN },
];

const ALLEGATION_TERMS = [
  /\b(?:corrupt|corruption|bribe|bribery|scam|fraud|embezzle|embezzlement|stole|stolen|loot|kickback|guilty|criminal)\b/i,
  /\b(?:definitely cheated|fake bill|bogus contract|100%\s+scam)\b/i,
];

/**
 * Scans user-supplied text for sensitive identifiers or credentials without mutating it.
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
 * Deterministically redacts credentials, national IDs, financial identifiers, emails, and phones.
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
  applyMask(CARD_NUMBER_PATTERN, 'card_number', '[REDACTED-CARD]');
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
 * Checks whether a reference URL is safe (http/https only, blocks javascript:/data:/etc.).
 * Marks Indian official government domains (.gov.in / .nic.in) for provenance display.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, isOfficialDomain: boolean, normalizedUrl: string, reason: string }}
 */
export function validateSourceUrl(rawUrl) {
  const value = String(rawUrl ?? '').trim();
  if (!value) {
    return { valid: false, isOfficialDomain: false, normalizedUrl: '', reason: 'missing_url' };
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return { valid: false, isOfficialDomain: false, normalizedUrl: '', reason: 'malformed_url' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, isOfficialDomain: false, normalizedUrl: '', reason: 'unsafe_protocol' };
  }

  const host = parsed.hostname.toLowerCase();
  const isOfficialDomain = host.endsWith('.gov.in') || host.endsWith('.nic.in');

  return {
    valid: true,
    isOfficialDomain,
    normalizedUrl: parsed.href,
    reason: parsed.protocol === 'https:' ? 'ok' : 'insecure_http',
  };
}

/**
 * Flags language that states unproven allegations as established facts so residents
 * can reframe enquiries neutrally.
 * @param {string} input
 * @returns {{ hasAllegationFraming: boolean, guidance: string }}
 */
export function checkNeutralFraming(input) {
  const text = String(input ?? '');
  if (!text.trim()) return { hasAllegationFraming: false, guidance: '' };

  const matched = ALLEGATION_TERMS.some((pattern) => pattern.test(text));
  if (!matched) {
    return { hasAllegationFraming: false, guidance: '' };
  }

  return {
    hasAllegationFraming: true,
    guidance:
      'Tip: Rephrase accusatory terms into neutral factual questions (for example, ask for the latest dated schedule, inspection status, or clarification of conflicting records). Observations are not verified findings.',
  };
}

/**
 * Masks an acknowledgement/reference number while keeping the tail for personal tracking.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskReferenceCode(rawRef) {
  const cleaned = redactSensitiveText(String(rawRef ?? '').trim()).text;
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (cleaned.length <= 4) return '****';
  return `${'*'.repeat(Math.min(cleaned.length - 4, 8))}${cleaned.slice(-4)}`;
}

/**
 * Strips control characters and caps length for safe local storage / export rendering.
 * @param {string} input
 * @param {number} maxLength
 * @returns {string}
 */
export function sanitizePlainText(input, maxLength = 800) {
  const raw = String(input ?? '');
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      cleaned += raw[i];
    }
  }
  return cleaned.trim().slice(0, maxLength);
}
