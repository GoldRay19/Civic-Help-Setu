/**
 * Privacy-minimisation, redaction, credential-blocking, and URL safety helpers (#8047).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds donation/fraud-specific masking for
 * UPI handles, IFSC codes, OTP/PIN/CVV/passwords, bank account/card numbers,
 * and transaction/receipt references.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // UPI handles (e.g. name@okaxis, 9876543210@ybl)
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}(?=\b|$)/g, '[REDACTED_UPI_OR_EMAIL]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // OTP / PIN / CVV / MPIN / passcode mentions
  [/\b(?:otp|upi\s*pin|atm\s*pin|mpin|pin|cvv|cvc|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CREDENTIAL]'],
  // Card-like sequences (13-19 digits with optional spaces/dashes)
  [/\b(?:\d[ -]?){13,19}\b/g, '[REDACTED_CARD_OR_ACCOUNT]'],
  // Bank account numbers (9-18 consecutive digits)
  [/\b\d{9,18}\b/g, '[REDACTED_ACCOUNT]'],
  // Transaction / UTR / receipt / challan references
  [/\b(?:UTR|TXN|RCPT|CHL|CHALLAN|DON|REF|ACK)[-_: ]?[A-Z0-9-]{4,}\b/gi, '[REDACTED_TXN_REF]'],
];

const CREDENTIAL_DETECTION_PATTERNS = [
  { label: 'OTP / PIN / CVV', pattern: /\b(?:otp|upi\s*pin|atm\s*pin|mpin|pin|cvv|cvc|passcode)\s*[:=-]?\s*\d{3,8}\b/i },
  { label: 'password / secret token', pattern: /\b(?:password|passwd|netbanking\s*pin|secret)\s*[:=-]\s*\S+/i },
  { label: 'card-like number (13–19 digits)', pattern: /\b(?:\d[ -]?){13,19}\b/ },
  { label: 'bank account number (9–18 digits)', pattern: /\b\d{9,18}\b/ },
];

/**
 * Redacts personal data, secrets, financial identifiers, and transaction refs
 * from user-entered text before local storage or printable output.
 */
export function redactCitizenText(value = '', { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Returns whether redaction altered the input text so the UI can notify the resident transparently.
 */
export function detectSensitiveRedactions(value = '') {
  const raw = sanitizePlainText(String(value ?? ''), { max: 1000, multiline: true });
  const redacted = redactCitizenText(raw, { max: 1000, multiline: true });
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Detects whether a user accidentally pasted payment credentials (OTP/PIN/CVV/card/account/password).
 * Never stores or echoes the raw credential value back.
 */
export function detectCredentialRisk(value = '') {
  const raw = sanitizePlainText(String(value ?? ''), { max: 1000, multiline: true });
  const matchedTypes = [];
  for (const entry of CREDENTIAL_DETECTION_PATTERNS) {
    if (entry.pattern.test(raw)) {
      matchedTypes.push(entry.label);
    }
  }
  return {
    hasCredentialRisk: matchedTypes.length > 0,
    matchedTypes,
  };
}

/**
 * Masks payment detail / reference labels so raw handles or account numbers are never stored or exposed.
 */
export function maskPaymentReference(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 120, multiline: false });
  if (!clean) return '';
  if (detectCredentialRisk(clean).hasCredentialRisk) {
    return '[REDACTED_CREDENTIAL_DO_NOT_ENTER]';
  }
  const redacted = redactCitizenText(clean, { max: 120, multiline: false });
  if (redacted !== clean) return redacted;
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Validates and strips query/fragment parameters before displaying or linking official URLs.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
