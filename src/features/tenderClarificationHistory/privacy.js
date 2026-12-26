/**
 * @file privacy.js
 * @description Privacy-first PII/credential detection, deterministic redaction,
 * identifier masking, and official URL validation for the Public Procurement
 * Tender Clarification and Bid Amendment Change History Viewer (#5454).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|pin|dsc[_\s-]?pin|secret[_\s-]?key|auth[_\s-]?token|bearer)\b\s*[:=]?\s*\S+/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi;

const SENSITIVE_DETECTORS = Object.freeze([
  { category: 'credential', label: 'Password / OTP / Token / DSC PIN', pattern: CREDENTIAL_PATTERN },
  { category: 'aadhaar', label: '12-digit ID (Aadhaar-like)', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: 'Compact 12-digit ID', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', label: 'PAN-like tax ID', pattern: PAN_PATTERN },
  { category: 'voter_id', label: 'Voter/EPIC-like ID', pattern: VOTER_ID_PATTERN },
  { category: 'bank_account', label: 'Bank account number', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'ifsc', label: 'IFSC code', pattern: IFSC_PATTERN },
  { category: 'upi', label: 'UPI handle', pattern: UPI_PATTERN },
  { category: 'email', label: 'Email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'Phone number', pattern: PHONE_PATTERN },
]);

/**
 * Scans user text for sensitive personal identifiers, credentials, or OTPs.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[], labels: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [], labels: [] };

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
 * Deterministically redacts sensitive PII, credentials, OTPs, and account numbers.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = sanitizePlainText(String(input ?? ''), { max: 4000, multiline: true });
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
  applyMask(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-ACCOUNT]');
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
 * Masks an internal or reference code for safer public/export summaries while keeping
 * its public suffix identifiable.
 * @param {string} ref
 * @returns {string}
 */
export function maskReferenceForExport(ref) {
  const clean = sanitizePlainText(String(ref ?? ''), { max: 120, multiline: false });
  if (!clean) return 'Not specified';
  const parts = clean.split(/([/-])/);
  if (parts.length <= 2) return clean;
  return parts
    .map((part, idx) => {
      if (part === '/' || part === '-' || idx === 0 || idx === parts.length - 1) return part;
      return part.length > 2 ? `${part.slice(0, 1)}***` : '***';
    })
    .join('');
}

/**
 * Validates that an official source URL is strictly http or https with no credentials.
 * Returns normalized URL string or '' when invalid/unsafe.
 * @param {string} value
 * @returns {string}
 */
export function validateOfficialUrl(value) {
  return safeHttpUrl(value);
}

/**
 * Checks whether a URL belongs to a commonly recognized public government domain suffix.
 * Does NOT imply endorsement or guarantee current uptime — purely an informational badge.
 * @param {string} value
 * @returns {boolean}
 */
export function isOfficialGovDomain(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  try {
    const host = new URL(normalized).hostname.toLowerCase();
    return (
      host.endsWith('.gov.in') ||
      host.endsWith('.nic.in') ||
      host === 'gem.gov.in' ||
      host.endsWith('.gov') ||
      host.endsWith('.org.in')
    );
  } catch {
    return false;
  }
}

export { safeHttpUrl, sanitizePlainText };
