/**
 * Privacy, data-minimization, and redaction utilities for the
 * E-Waste Collection Centre Authorization & Handover Receipt Directory (#6112).
 *
 * Strictly forbids passwords, OTPs, full identity numbers, bank credentials,
 * device serials/IMEIs, personal contact details, and file/document uploads.
 */

import { containsSensitiveIdentifier } from '../../services/ewasteCollectionService.js';
import { redactPersonalData, redactSecrets } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const OTP_OR_PASSWORD_RE = /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|cvv|mpin|secret[\s-]?code)\b\s*[:=]?\s*[A-Za-z0-9@#$%!&*_-]{3,}/i;
const BANK_KEYWORD_RE = /\b(?:ifsc|bank[\s-]?account|account[\s-]?no|acct[\s-]?no|upi[\s-]?id|routing[\s-]?no|debit[\s-]?card|credit[\s-]?card)\b/i;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const UPI_RE = /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici)\b/i;
const SERIAL_OR_IMEI_LABEL_RE = /\b(?:imei|serial(?:\s*(?:no|number|#))?|aadhaar|pan(?:\s*card)?|passport|voter[\s-]?id)\b/i;
const LONG_DIGIT_SEQ_RE = /(?:\d[\s-]?){9,}/;
const CARD_NUMBER_RE = /\b(?:\d{4}[\s-]?){3,4}\d{1,4}\b/;
const LOG_REDACTED_RE = [
  [OTP_OR_PASSWORD_RE, '[REDACTED_CREDENTIAL]'],
  [IFSC_RE, '[REDACTED_IFSC]'],
  [UPI_RE, '[REDACTED_UPI]'],
  [CARD_NUMBER_RE, '[REDACTED_CARD]'],
  [LONG_DIGIT_SEQ_RE, '[REDACTED_NUMBER]'],
];

const UPLOAD_KEYS = ['files', 'fileData', 'deviceContents', 'attachments', 'rawDocument', 'idDocument'];

/**
 * Clean single-line text safely using repository sanitization rules.
 */
export function cleanLine(value, max = 200) {
  return sanitizePlainText(value ?? '', { max, multiline: false });
}

/**
 * Clean multi-line text safely using repository sanitization rules.
 */
export function cleanParagraph(value, max = 600) {
  return sanitizePlainText(value ?? '', { max, multiline: true });
}

/**
 * Normalize external URLs to safe http/https only (never javascript:, data:, etc.).
 */
export function cleanUrl(value) {
  return safeHttpUrl(value);
}

/**
 * Detect whether a payload attempts to attach files or personal identity documents.
 */
export function hasDisallowedUpload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return UPLOAD_KEYS.some((key) => Boolean(payload[key]));
}

/**
 * Detect sensitive personal data, credentials, OTPs, bank details, or full IDs.
 * Returns structured reasons so forms can give plain-language guidance without
 * echoing back the sensitive value itself.
 */
export function findSensitiveDataIssues(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const issues = [];

  if (OTP_OR_PASSWORD_RE.test(value)) {
    issues.push('Remove passwords, OTPs, PINs, or security codes.');
  }
  if (BANK_KEYWORD_RE.test(value) || IFSC_RE.test(value) || UPI_RE.test(value) || CARD_NUMBER_RE.test(value)) {
    issues.push('Remove bank account numbers, IFSC codes, UPI IDs, or card numbers.');
  }
  if (containsSensitiveIdentifier(value) || LONG_DIGIT_SEQ_RE.test(value)) {
    issues.push('Remove phone numbers, emails, Aadhaar/PAN, or long ID/serial/IMEI numbers.');
  } else if (SERIAL_OR_IMEI_LABEL_RE.test(value)) {
    issues.push('Avoid mentioning identity documents, IMEI, or full serial numbers.');
  }

  return Array.from(new Set(issues));
}

/**
 * Redact sensitive values before writing to audit logs, error reports, or exports.
 * Never returns raw secrets, OTPs, Aadhaar/PAN, bank credentials, emails, or phones.
 */
export function redactForLogs(value, max = 400) {
  if (value === null || value === undefined) return '';
  let out = sanitizePlainText(String(value), { max: max * 2, multiline: true });
  out = redactSecrets(out);
  out = redactPersonalData(out);
  for (const [pattern, replacement] of LOG_REDACTED_RE) {
    out = out.replace(pattern, replacement);
  }
  return out.slice(0, max);
}

/**
 * Redact all string fields of a flat/shallow object for safe logging/audit persistence.
 */
export function redactRecordForAudit(entry) {
  if (!entry || typeof entry !== 'object') return {};
  const result = {};
  for (const [key, val] of Object.entries(entry)) {
    if (UPLOAD_KEYS.includes(key)) continue;
    if (typeof val === 'string') {
      result[key] = redactForLogs(val, 300);
    } else if (Array.isArray(val)) {
      result[key] = val.map((item) => (typeof item === 'string' ? redactForLogs(item, 200) : item));
    } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
      result[key] = val;
    }
  }
  return result;
}
