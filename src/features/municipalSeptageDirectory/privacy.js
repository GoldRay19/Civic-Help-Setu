/**
 * @file privacy.js
 * @description Privacy, data-minimization, URL safety, and redaction helpers
 * for the Municipal Septage Treatment Facility Directory (#6476).
 *
 * Reuses repository-standard utilities from src/utils/ and src/services/.
 */

import { containsSensitivePII } from '../../services/septicDesludgingSafetyService.js';
import { redactPersonalData, redactSecrets } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const OTP_OR_PASSWORD_RE =
  /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|cvv|mpin|secret[\s-]?code)\b\s*[:=]?\s*[A-Za-z0-9@#$%!&*_-]{3,}/i;
const BANK_KEYWORD_RE =
  /\b(?:ifsc|bank[\s-]?account|account[\s-]?no|acct[\s-]?no|upi[\s-]?id|debit[\s-]?card|credit[\s-]?card)\b/i;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const UPI_RE = /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici)\b/i;
const CARD_NUMBER_RE = /\b(?:\d{4}[\s-]?){3,4}\d{1,4}\b/;
const ID_LABEL_RE = /\b(?:aadhaar|pan(?:\s*card)?|passport|voter[\s-]?id|driving[\s-]?licen[cs]e)\b/i;
const LONG_DIGIT_SEQ_RE = /(?:\d[\s-]?){9,}/;
const REF_TOKEN_RE = /\b(?:RCPT|ACK|SRV|GRV|TKN|FSTP|DISP|TRIP)-[A-Z0-9-]{4,}\b/gi;
const COORDS_RE = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g;

const UPLOAD_KEYS = ['files', 'fileData', 'attachments', 'rawDocument', 'idDocument', 'photos'];

export { safeHttpUrl };

export function cleanLine(value, max = 200) {
  return sanitizePlainText(value ?? '', { max, multiline: false });
}

export function cleanParagraph(value, max = 700) {
  return sanitizePlainText(value ?? '', { max, multiline: true });
}

export function hasDisallowedUpload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return UPLOAD_KEYS.some((key) => Boolean(payload[key]));
}

/**
 * Inspect user-entered text for sensitive personal identifiers, credentials,
 * banking info, raw coordinates, or receipt/complaint tokens without echoing
 * the raw sensitive value back.
 */
export function findSensitiveDataIssues(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const issues = [];

  if (OTP_OR_PASSWORD_RE.test(value)) {
    issues.push('Remove OTPs, passwords, PINs, or secret codes.');
  }
  if (
    BANK_KEYWORD_RE.test(value) ||
    IFSC_RE.test(value) ||
    UPI_RE.test(value) ||
    CARD_NUMBER_RE.test(value)
  ) {
    issues.push('Remove bank account numbers, IFSC codes, UPI IDs, or card numbers.');
  }
  if (containsSensitivePII(value) || LONG_DIGIT_SEQ_RE.test(value)) {
    issues.push('Remove phone numbers, email addresses, Aadhaar/PAN, or long ID/account numbers.');
  } else if (ID_LABEL_RE.test(value)) {
    issues.push('Avoid entering personal identity-document labels or numbers.');
  }
  if (COORDS_RE.test(value)) {
    COORDS_RE.lastIndex = 0;
    issues.push('Avoid exact GPS coordinates of private properties; use a general ward or public landmark.');
  }
  if (REF_TOKEN_RE.test(value)) {
    REF_TOKEN_RE.lastIndex = 0;
    issues.push('Avoid storing raw receipt, trip, or grievance reference tokens; they will be masked in saved drafts.');
  }

  return Array.from(new Set(issues));
}

/**
 * Redact sensitive values before saving local drafts, exporting, copying, or printing.
 */
export function redactText(value, max = 500) {
  if (value === null || value === undefined) return '';
  let out = sanitizePlainText(String(value), { max: max * 2, multiline: true });
  out = redactSecrets(out);
  out = redactPersonalData(out);
  out = out
    .replace(OTP_OR_PASSWORD_RE, '[REDACTED_CREDENTIAL]')
    .replace(IFSC_RE, '[REDACTED_IFSC]')
    .replace(UPI_RE, '[REDACTED_UPI]')
    .replace(CARD_NUMBER_RE, '[REDACTED_CARD]')
    .replace(LONG_DIGIT_SEQ_RE, '[REDACTED_NUMBER]')
    .replace(REF_TOKEN_RE, '[REDACTED_REF]')
    .replace(COORDS_RE, '[REDACTED_LOCATION]');
  return out.slice(0, max);
}

/**
 * Redact every string field of a shallow draft object and report which fields changed.
 */
export function redactDraftObject(draft) {
  if (!draft || typeof draft !== 'object') {
    return { draft: {}, redactedFields: [] };
  }
  const cleanDraft = {};
  const redactedFields = [];

  for (const [key, val] of Object.entries(draft)) {
    if (UPLOAD_KEYS.includes(key)) {
      redactedFields.push(key);
      continue;
    }
    if (typeof val === 'string') {
      const sanitized = cleanParagraph(val, 700);
      const redacted = redactText(sanitized, 700);
      if (redacted !== sanitized) {
        redactedFields.push(key);
      }
      cleanDraft[key] = redacted;
    } else if (Array.isArray(val)) {
      cleanDraft[key] = val.map((item) => (typeof item === 'string' ? redactText(item, 200) : item));
    } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
      cleanDraft[key] = val;
    }
  }

  return { draft: cleanDraft, redactedFields: Array.from(new Set(redactedFields)) };
}
