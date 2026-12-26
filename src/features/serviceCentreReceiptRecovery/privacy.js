/**
 * @file privacy.js
 * @description Privacy-safe identifier masking, credential/PII detection,
 * deterministic redaction, and safe official URL helpers for Government Service
 * Centre Transaction Receipt and Failed Application Recovery (#6134).
 *
 * Reuses repository-wide helpers from src/utils/safeContent.js and
 * src/utils/dataMinimization.js.
 */

import {
  sanitizePlainText,
  safeHttpUrl,
  safeTelHref,
  safeMailtoHref,
} from '../../utils/safeContent.js';
import { minimizeForExternal } from '../../utils/dataMinimization.js';

export { sanitizePlainText, safeHttpUrl, safeTelHref, safeMailtoHref };

const PASSWORD_OR_OTP_PATTERN =
  /\b(?:password|passcode|passwd|pwd|otp|one[-\s]?time[-\s]?password|pin|mpin|cvv|secret(?:[_-\s]?key)?|auth(?:[_-\s]?token)?|session(?:[_-\s]?id)?)\s*[:=]\s*[^\s,;]+/gi;
const BARE_OTP_CONTEXT_PATTERN =
  /\b(?:otp|pin|mpin|cvv)\s+(?:is|was)?\s*\d{4,8}\b/gi;
const CARD_NUMBER_PATTERN = /\b(?:\d{4}[\s-]){3}\d{4}\b|\b\d{13,19}\b/g;
const BANK_ACCOUNT_CONTEXT_PATTERN =
  /\b(?:a\/c|acct|account(?:\s+no\.?|\s+number)?|bank\s+no\.?)\s*[:#-]?\s*\d{9,18}\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|fbl|kotak)\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const PASSPORT_PATTERN = /\b([A-PR-WY])(\d{7})\b/gi;

const SENSITIVE_DETECTORS = Object.freeze([
  { category: 'credential', label: 'password, OTP, PIN, or secret token', pattern: PASSWORD_OR_OTP_PATTERN },
  { category: 'otp_value', label: 'OTP, MPIN, or CVV digits', pattern: BARE_OTP_CONTEXT_PATTERN },
  { category: 'bank_card', label: 'payment card or long account number', pattern: CARD_NUMBER_PATTERN },
  { category: 'bank_account', label: 'bank account number', pattern: BANK_ACCOUNT_CONTEXT_PATTERN },
  { category: 'ifsc', label: 'IFSC bank branch code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI ID', pattern: UPI_PATTERN },
  { category: 'aadhaar', label: '12-digit identity / Aadhaar number', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: '12-digit identity number', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', label: 'PAN number', pattern: PAN_PATTERN },
  { category: 'voter_id', label: 'Voter ID (EPIC) number', pattern: VOTER_ID_PATTERN },
  { category: 'passport', label: 'Passport number', pattern: PASSPORT_PATTERN },
  { category: 'email', label: 'email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'phone number', pattern: PHONE_PATTERN },
]);

/**
 * Scans untrusted user input for prohibited personal data, identity numbers,
 * bank credentials, passwords, or OTPs without mutating it.
 *
 * @param {unknown} input
 * @returns {{ blocked: boolean, categories: string[], labels: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) {
    return { blocked: false, categories: [], labels: [] };
  }
  const categories = [];
  const labels = [];
  for (const { category, label, pattern } of SENSITIVE_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
      labels.push(label);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories, labels };
}

/**
 * Deterministically redacts credentials, bank details, identity numbers, emails,
 * and phone numbers from free text, logs, exports, or drafts.
 *
 * @param {unknown} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  const sanitized = sanitizePlainText(input, { max: 4000, multiline: true });
  if (!sanitized) {
    return { text: '', redactionCount: 0, categories: [] };
  }

  let text = sanitized;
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

  applyMask(PASSWORD_OR_OTP_PATTERN, 'credential', '[REDACTED_CREDENTIAL]');
  applyMask(BARE_OTP_CONTEXT_PATTERN, 'otp_value', '[REDACTED_OTP]');
  applyMask(BANK_ACCOUNT_CONTEXT_PATTERN, 'bank_account', '[REDACTED_BANK_ACCOUNT]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED_UPI]');
  applyMask(EMAIL_PATTERN, 'email', '[REDACTED_EMAIL]');
  applyMask(CARD_NUMBER_PATTERN, 'bank_card', '[REDACTED_CARD_OR_ACCOUNT]');
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED_PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED_ID]');
  applyMask(PASSPORT_PATTERN, 'passport', '[REDACTED_PASSPORT]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks a transaction reference / token / acknowledgement number so the full
 * identifier is never displayed or exported by default while remaining usable
 * for duplicate checks and counter follow-up.
 *
 * @param {unknown} rawRef
 * @returns {string}
 */
export function maskTransactionRef(rawRef) {
  const { text: cleaned } = redactSensitiveText(String(rawRef ?? '').trim());
  const singleLine = cleaned.replace(/\s+/g, ' ').trim();
  if (!singleLine) return 'REF-UNSPECIFIED';
  if (singleLine.includes('[REDACTED')) return singleLine;
  if (singleLine.length <= 4) return '****';
  const tail = singleLine.slice(-4);
  const head = singleLine.includes('/') || singleLine.includes('-')
    ? singleLine.split(/[/-]/)[0].slice(0, 4)
    : '';
  return head && head !== tail ? `${head}***${tail}` : `***${tail}`;
}

/**
 * Sanitizes and minimizes log payloads before storing them in audit history or
 * diagnostic views so no real credentials or PII leak into logs.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function redactForLog(value) {
  const firstPass = redactSensitiveText(value).text;
  return minimizeForExternal(firstPass);
}

/**
 * Validates that a URL is safe http(s) and indicates whether it belongs to an
 * official Indian government domain (.gov.in / .nic.in).
 *
 * @param {unknown} url
 * @returns {{ safeUrl: string, isOfficialDomain: boolean, host: string }}
 */
export function inspectSourceUrl(url) {
  const safeUrl = safeHttpUrl(url);
  if (!safeUrl) {
    return { safeUrl: '', isOfficialDomain: false, host: '' };
  }
  try {
    const host = new URL(safeUrl).hostname.toLowerCase();
    const isOfficialDomain =
      host.endsWith('.gov.in') ||
      host === 'gov.in' ||
      host.endsWith('.nic.in') ||
      host === 'nic.in';
    return { safeUrl, isOfficialDomain, host };
  } catch {
    return { safeUrl: '', isOfficialDomain: false, host: '' };
  }
}
