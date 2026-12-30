/**
 * @file privacy.js
 * @description Privacy-safe identifier masking, sensitive PII/credential detection,
 * deterministic redaction, and official HTTPS URL validation for the Public Housing
 * Allotment Waiting List, Draw Result and Refund Reconciliation Explorer (#6458).
 *
 * This module provides the same privacy-safe capabilities as the statePublicHousingTracker
 * but adapted for the drawing result and refund reconciliation domain.
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const PASSPORT_PATTERN = /\b([A-PR-WY][1-9]\d{6})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:account|acct|a\/c)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|one[- ]time[- ]password|pin|mpin|secret_?key|auth_?token|cvv)\b\s*[:=-]?\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'credential', label: 'password/OTP/PIN or token', pattern: CREDENTIAL_PATTERN },
  { category: 'aadhaar', label: 'full 12-digit ID (possible Aadhaar)', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: 'compact 12-digit ID', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', label: 'PAN number', pattern: PAN_PATTERN },
  { category: 'voter_id', label: 'voter ID pattern', pattern: VOTER_ID_PATTERN },
  { category: 'passport', label: 'passport number pattern', pattern: PASSPORT_PATTERN },
  { category: 'bank_account', label: 'bank account number', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'ifsc', label: 'IFSC code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI ID', pattern: UPI_PATTERN },
  { category: 'email', label: 'email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'phone number', pattern: PHONE_PATTERN },
];

const OFFICIAL_DOMAIN_SUFFIXES = [
  '.gov.in',
  '.nic.in',
  '.org.in',
  '.tnega.org',
  '.dda.org.in',
];

/**
 * Checks whether input text contains sensitive personal identifiers or credentials.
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
 * Deterministically redacts sensitive PII, financial IDs, and credential strings.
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
  applyMask(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-ACCOUNT]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_match, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  applyMask(PASSPORT_PATTERN, 'passport', '[REDACTED-PASSPORT]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks an acknowledgement or waiting-list/reference so only non-sensitive prefix
 * and trailing characters remain visible by default.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskReferenceId(rawRef) {
  const { text: cleaned, redactionCount } = redactSensitiveText(String(rawRef ?? '').trim());
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (redactionCount > 0) return cleaned;

  const segments = cleaned.split(/([/-])/);
  const masked = segments.map((part, idx) => {
    if (part === '/' || part === '-') return part;
    if (idx === 0 && /^[A-Za-z]{2,8}$/.test(part)) return part.toUpperCase();
    if (part.length <= 2) return '*'.repeat(part.length);
    const keepTail = part.length >= 6 ? 2 : 1;
    return `${'*'.repeat(Math.max(2, part.length - keepTail))}${part.slice(-keepTail)}`;
  });

  return masked.join('');
}

/**
 * Validates that a source URL uses HTTPS and checks whether its hostname belongs
 * to a recognised official public-portal domain suffix.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, isHttps: boolean, isOfficialDomain: boolean, hostname: string, reason: string }}
 */
export function validateOfficialUrl(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      isHttps: false,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Missing official URL.',
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      isHttps: false,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Malformed URL format.',
    };
  }

  const isHttps = parsed.protocol === 'https:';
  const hostname = parsed.hostname.toLowerCase();
  const isOfficialDomain = OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
  );

  if (!isHttps) {
    return {
      valid: false,
      isHttps: false,
      isOfficialDomain,
      hostname,
      reason: 'URL must use HTTPS.',
    };
  }

  if (!isOfficialDomain) {
    return {
      valid: true,
      isHttps: true,
      isOfficialDomain: false,
      hostname,
      reason: 'Domain is not a recognised .gov.in / .nic.in / .org.in portal suffix — verify authenticity before relying on it.',
    };
  }

  return {
    valid: true,
    isHttps: true,
    isOfficialDomain: true,
    hostname,
    reason: 'HTTPS official domain format verified.',
  };
}

/**
 * Safely returns an HTTPS href for anchor tags, or empty string if unsafe.
 * @param {string} rawUrl
 * @returns {string}
 */
export function safeExternalHref(rawUrl) {
  const check = validateOfficialUrl(rawUrl);
  return check.valid && check.isHttps ? String(rawUrl).trim() : '';
}

/**
 * Neutralizes spreadsheet formula prefixes so exported CSV cells cannot execute formulas.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}