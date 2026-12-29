/**
 * @file privacy.js
 * @description Privacy-by-design helpers for Public Authority Records Request
 * and Disclosure Catalogue (#7508). Reuses repository data-minimization and
 * content-safety utilities, blocks credential prompts, validates allowlisted
 * official HTTPS URLs, strips disallowed upload keys, enforces masked role
 * handles, and neutralizes CSV formulas (CWE-1236).
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const OFFICIAL_HOST_RE = /(?:^|\.)(?:gov|nic)\.in$/i;

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode values
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_SECRET]'],
  // Indian bank IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,64}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|paytm|axl)\b/gi, '[REDACTED_UPI]'],
  // Card-like 13-19 digit strings
  [/\b(?:\d[ -]?){13,19}\b/g, '[REDACTED_CARD]'],
  // Live RTI / appeal / diary / file / application reference numbers
  [/\b(?:CIC|SIC|RTI|FAA|PIO|FILE|DIARY)[/-][A-Z0-9/-]{4,}\b/gi, '[REDACTED_CASE_REF]'],
  // Labeled personal / officer names
  [
    /\b(?:name|applicant|appellant|officer|pio|faa|citizen|complainant|resident)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi,
    '[REDACTED_NAME]',
  ],
];

const CREDENTIAL_PROMPT_RE =
  /\b(?:enter|provide|share|submit|type|paste|upload|send)\s+(?:your\s+)?(?:password|passcode|otp|one[- ]time[- ]password|pin|mpin|api[- ]?key|login\s+credentials?|session\s+token|aadhaar\s+number|pan\s+number|bank\s+password|cvv)\b/i;

const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'document',
  'documents',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'base64',
  'password',
  'otp',
  'token',
  'apiKey',
  'credential',
  'credentials',
]);

const MASKED_HANDLE_RE = /^[A-Z][A-Z0-9-]{2,18}-\d{2,4}$/;

/**
 * Validates that a URL uses HTTPS, has no credentials or control characters,
 * and targets an allowlisted Indian official `.gov.in` or `.nic.in` host.
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isOfficialGovUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe || !safe.startsWith('https://')) return false;
  try {
    const parsed = new URL(safe);
    return OFFICIAL_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Normalizes a safe official HTTPS URL or returns empty string.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function normalizeOfficialUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe || !safe.startsWith('https://')) return '';
  try {
    const parsed = new URL(safe);
    if (!OFFICIAL_HOST_RE.test(parsed.hostname)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Strips query parameters and fragments before sharing/exporting official links.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function safeShareUrl(rawUrl) {
  if (!isOfficialGovUrl(rawUrl)) return '';
  return stripUrlForSharing(String(rawUrl).trim());
}

/**
 * Returns true if text attempts to instruct a user to provide credentials/OTPs/IDs.
 * @param {unknown} value
 * @returns {boolean}
 */
export function containsCredentialRequestPrompt(value) {
  if (typeof value !== 'string') return false;
  return CREDENTIAL_PROMPT_RE.test(value);
}

/**
 * Redacts personal identifiers, secrets, OTPs, bank/UPI details, live case IDs,
 * and labeled personal names from plain text.
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function redactSensitiveText(value, options = {}) {
  const cleaned = sanitizePlainText(value, {
    max: options.max ?? 4000,
    multiline: options.multiline ?? true,
  });
  let out = redactPersonalData(redactSecrets(cleaned));
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Detects whether raw text appears to contain sensitive personal/secret data
 * or credential prompts, returning non-echoing finding labels only.
 * @param {unknown} value
 * @returns {{ clean: boolean, findings: string[] }}
 */
export function inspectPrivacyRisks(value) {
  const text = typeof value === 'string' ? value : '';
  const findings = [];
  if (containsCredentialRequestPrompt(text)) {
    findings.push('Credential or sensitive-ID prompt detected (do not ask users for passwords, OTPs, or ID numbers).');
  }
  const redacted = redactSensitiveText(text);
  const sanitized = sanitizePlainText(text, { max: 4000, multiline: true });
  if (redacted !== sanitized) {
    const markerChecks = [
      ['[REDACTED_SECRET]', 'Secret, token, OTP, or password-like value'],
      ['[REDACTED_AADHAAR]', '12-digit Aadhaar-like identifier'],
      ['[REDACTED_PAN]', 'PAN-like identifier'],
      ['[REDACTED_PHONE]', 'Phone number'],
      ['[REDACTED_EMAIL]', 'Email address'],
      ['[REDACTED_UPI]', 'UPI payment handle'],
      ['[REDACTED_IFSC]', 'Bank IFSC code'],
      ['[REDACTED_CARD]', 'Card-like digit sequence'],
      ['[REDACTED_CASE_REF]', 'Live RTI/appeal/file/diary reference'],
      ['[REDACTED_LOCATION]', 'GPS coordinate pair'],
      ['[REDACTED_ID]', 'Voter/Passport-like ID number'],
      ['[REDACTED_NAME]', 'Labeled personal or officer name'],
    ];
    for (const [marker, label] of markerChecks) {
      if (redacted.includes(marker)) findings.push(`${label} detected and will be redacted.`);
    }
  }
  return { clean: findings.length === 0, findings };
}

/**
 * Recursively strips disallowed file/credential keys and redacts string values.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function redactDraftObject(value, depth = 0) {
  if (depth > 6) return null;
  if (typeof value === 'string') return redactSensitiveText(value);
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactDraftObject(item, depth + 1));
  }
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) continue;
    out[key] = redactDraftObject(item, depth + 1);
  }
  return out;
}

/**
 * Checks whether an actor identifier follows the anonymized masked role handle format.
 * @param {unknown} handle
 * @returns {boolean}
 */
export function isValidMaskedHandle(handle) {
  return typeof handle === 'string' && MASKED_HANDLE_RE.test(handle.trim());
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely quotes CSV cells.
 * @param {unknown} cell
 * @returns {string}
 */
export function sanitizeCsvCell(cell) {
  const safeText = redactSensitiveText(cell === null || cell === undefined ? '' : String(cell), {
    max: 1000,
    multiline: false,
  });
  const neutralized = /^[=+\-@\t\r]/.test(safeText) ? `'${safeText}` : safeText;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
