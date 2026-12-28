/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-data detection, upload blocking,
 * URL safety, and pre-save/export redaction for the Municipal Cremation Ground
 * and Burial Service Records Access Guide (#6967).
 *
 * Reuses repository-standard utilities:
 * - detectCemeteryPII & redactCemeterySensitiveText (src/services/cemeteryNavigatorService.js)
 * - redactPersonalData & redactSecrets (src/utils/dataMinimization.js)
 * - safeHttpUrl & sanitizePlainText (src/utils/safeContent.js)
 */

import {
  detectCemeteryPII,
  redactCemeterySensitiveText,
} from '../../services/cemeteryNavigatorService.js';
import {
  redactPersonalData,
  redactSecrets,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const OTP_OR_PASSWORD_RE =
  /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|cvv|mpin|secret[\s-]?code)\b\s*[:=]?\s*[A-Za-z0-9@#$%!&*_-]{3,}/i;
const BANK_OR_PAYMENT_RE =
  /\b(?:ifsc|bank[\s-]?account|account[\s-]?no|acct[\s-]?no|upi[\s-]?id|debit[\s-]?card|credit[\s-]?card)\b/i;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const UPI_RE =
  /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici)\b/i;
const CARD_RE = /\b(?:\d{4}[\s-]?){3,4}\d{1,4}\b/;
const LONG_DIGIT_SEQ_RE = /(?:\d[\s-]?){10,}/;

const UPLOAD_KEYS = Object.freeze([
  'files',
  'fileData',
  'attachments',
  'rawDocument',
  'idDocument',
  'photos',
  'deathCertificateScan',
]);

export { safeHttpUrl };

export function cleanLine(value, max = 200) {
  return sanitizePlainText(value ?? '', { max, multiline: false });
}

export function cleanParagraph(value, max = 600) {
  return sanitizePlainText(value ?? '', { max, multiline: true });
}

export function hasDisallowedUpload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return UPLOAD_KEYS.some((key) => Boolean(payload[key]));
}

/**
 * Inspect user-entered text for personal, deceased-person, family, credential,
 * or financial data. Never echoes back the raw sensitive substring.
 */
export function findSensitiveDataIssues(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const issues = [];

  if (OTP_OR_PASSWORD_RE.test(value)) {
    issues.push('Remove OTPs, passwords, PINs, or passcodes.');
  }
  if (
    BANK_OR_PAYMENT_RE.test(value) ||
    IFSC_RE.test(value) ||
    UPI_RE.test(value) ||
    CARD_RE.test(value)
  ) {
    issues.push(
      'Remove bank account numbers, IFSC codes, UPI IDs, or payment card numbers.',
    );
  }

  const piiResult = detectCemeteryPII({ notes: value });
  if (piiResult.hasSensitiveData) {
    issues.push(
      'Remove personal, deceased-person, or family details (names, cause of death, phone, email, Aadhaar/PAN, death-certificate numbers, or exact GPS coordinates).',
    );
  } else if (LONG_DIGIT_SEQ_RE.test(value)) {
    issues.push('Remove long numeric ID, phone, or certificate numbers.');
  }

  return Array.from(new Set(issues));
}

/**
 * Redact sensitive strings before saving locally, exporting, or printing.
 */
export function redactGuideText(value, max = 500) {
  if (value === null || value === undefined) return '';
  let out = sanitizePlainText(String(value), { max: max * 2, multiline: true });
  out = redactSecrets(out);
  out = redactPersonalData(out);
  out = redactCemeterySensitiveText(out, max * 2);
  out = out
    .replace(OTP_OR_PASSWORD_RE, '[REDACTED_CREDENTIAL]')
    .replace(IFSC_RE, '[REDACTED_IFSC]')
    .replace(UPI_RE, '[REDACTED_UPI]')
    .replace(CARD_RE, '[REDACTED_CARD]')
    .replace(LONG_DIGIT_SEQ_RE, '[REDACTED_NUMBER]');
  return out.slice(0, max);
}

/**
 * Redact all fields in a shallow draft object and strip disallowed upload keys.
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
      const sanitized = cleanParagraph(val, 600);
      const redacted = redactGuideText(sanitized, 600);
      if (redacted !== sanitized) {
        redactedFields.push(key);
      }
      cleanDraft[key] = redacted;
    } else if (Array.isArray(val)) {
      cleanDraft[key] = val.map((item) =>
        typeof item === 'string' ? redactGuideText(item, 200) : item,
      );
    } else if (
      typeof val === 'number' ||
      typeof val === 'boolean' ||
      val === null
    ) {
      cleanDraft[key] = val;
    }
  }

  return {
    draft: cleanDraft,
    redactedFields: Array.from(new Set(redactedFields)),
  };
}
