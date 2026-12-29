/**
 * @file privacy.js
 * @description Data-minimization, sensitive-data detection, upload blocking,
 * URL safety, and pre-save/export redaction for the Government Service Delivery
 * Guarantee Deadline and Compensation Guide (#6949).
 *
 * Reuses repository-standard utilities:
 * - redactPersonalData, redactSecrets, stripUrlForSharing (src/utils/dataMinimization.js)
 * - safeHttpUrl, sanitizePlainText (src/utils/safeContent.js)
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const OTP_OR_PASSWORD_RE =
  /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|cvv|mpin|secret[\s-]?code)\b\s*[:=]?\s*[A-Za-z0-9@#$%!&*_-]{3,}/i;
const OTP_OR_PASSWORD_GLOBAL_RE =
  /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|cvv|mpin|secret[\s-]?code)\b\s*[:=]?\s*[A-Za-z0-9@#$%!&*_-]{3,}/gi;

const BANK_KEYWORD_RE =
  /\b(?:ifsc|bank[\s-]?account|account[\s-]?no|acct[\s-]?no|upi[\s-]?id|debit[\s-]?card|credit[\s-]?card)\b/i;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const IFSC_GLOBAL_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_RE =
  /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici|axisbank|kotak)\b/i;
const UPI_GLOBAL_RE =
  /\b[A-Za-z0-9._-]{2,}@(?:ok[a-z]+|ybl|ibl|axl|paytm|upi|sbi|hdfcbank|icici|axisbank|kotak)\b/gi;
const CARD_RE = /\b(?:\d{4}[\s-]?){3,4}\d{1,4}\b/;
const CARD_GLOBAL_RE = /\b(?:\d{4}[\s-]?){3,4}\d{1,4}\b/g;

const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
const APP_REF_RE =
  /\b(?:SRV|GRV|TKN|RTPS|RTS|ACK|APP|BRCCO|BICO|BRSCO)[-/]?[A-Z0-9]{4,}\b/i;
const APP_REF_GLOBAL_RE =
  /\b(?:SRV|GRV|TKN|RTPS|RTS|ACK|APP|BRCCO|BICO|BRSCO)[-/]?[A-Z0-9]{4,}\b/gi;
const LONG_DIGIT_SEQ_RE = /(?:\d[\s-]?){10,}/;
const LONG_DIGIT_SEQ_GLOBAL_RE = /(?:\d[\s-]?){10,}/g;
const NAME_LABEL_RE =
  /\b(?:applicant\s+name|my\s+name\s+is|officer\s+name|father'?s\s+name|mother'?s\s+name|spouse\s+name|address\s*[:=])\s*[A-Za-z][A-Za-z\s.,'-]{1,40}/i;
const NAME_LABEL_GLOBAL_RE =
  /\b(?:applicant\s+name|my\s+name\s+is|officer\s+name|father'?s\s+name|mother'?s\s+name|spouse\s+name|address\s*[:=])\s*[A-Za-z][A-Za-z\s.,'-]{1,40}/gi;

const UPLOAD_KEYS = Object.freeze([
  'files',
  'fileData',
  'attachments',
  'rawDocument',
  'idDocument',
  'receiptScan',
  'acknowledgementScan',
  'photos',
]);

export { safeHttpUrl, stripUrlForSharing };

export function cleanLine(value, max = 200) {
  return sanitizePlainText(value ?? '', { max, multiline: false });
}

export function cleanParagraph(value, max = 600) {
  return sanitizePlainText(value ?? '', { max, multiline: true });
}

export function hasDisallowedUpload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  return UPLOAD_KEYS.some((key) =>
    Object.prototype.hasOwnProperty.call(payload, key) && Boolean(Reflect.get(payload, key)),
  );
}

/**
 * Inspect user-entered text for personal, application-reference, credential,
 * or financial data. Never echoes back the raw sensitive substring.
 */
export function findSensitiveDataIssues(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const issues = [];

  if (OTP_OR_PASSWORD_RE.test(value)) {
    issues.push('Remove OTPs, passwords, PINs, or passcodes.');
  }
  if (
    BANK_KEYWORD_RE.test(value) ||
    IFSC_RE.test(value) ||
    UPI_RE.test(value) ||
    CARD_RE.test(value)
  ) {
    issues.push(
      'Remove bank account numbers, IFSC codes, UPI IDs, or payment card numbers.',
    );
  }
  if (AADHAAR_RE.test(value) || PAN_RE.test(value)) {
    issues.push('Remove Aadhaar, PAN, or government ID numbers.');
  }
  if (PHONE_RE.test(value) || EMAIL_RE.test(value)) {
    issues.push('Remove phone numbers and email addresses.');
  }
  if (APP_REF_RE.test(value)) {
    issues.push(
      'Remove live application, acknowledgement, RTPS/RTS, or grievance reference numbers.',
    );
  }
  if (NAME_LABEL_RE.test(value)) {
    issues.push(
      'Remove personal names (applicant, family, or individual officer) and home addresses.',
    );
  }
  if (LONG_DIGIT_SEQ_RE.test(value) && !AADHAAR_RE.test(value) && !PHONE_RE.test(value)) {
    issues.push('Remove long numeric ID, receipt, or tracking numbers.');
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
  out = out
    .replace(OTP_OR_PASSWORD_GLOBAL_RE, '[REDACTED_CREDENTIAL]')
    .replace(IFSC_GLOBAL_RE, '[REDACTED_IFSC]')
    .replace(UPI_GLOBAL_RE, '[REDACTED_UPI]')
    .replace(CARD_GLOBAL_RE, '[REDACTED_CARD]')
    .replace(APP_REF_GLOBAL_RE, '[REDACTED_APP_REF]')
    .replace(NAME_LABEL_GLOBAL_RE, '[REDACTED_PERSONAL_DETAIL]')
    .replace(LONG_DIGIT_SEQ_GLOBAL_RE, '[REDACTED_NUMBER]');
  return out.slice(0, max);
}

/**
 * Redact all fields in a shallow draft object and strip disallowed upload keys.
 */
export function redactDraftObject(draft) {
  if (!draft || typeof draft !== 'object') {
    return { draft: {}, redactedFields: [] };
  }
  const entries = [];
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
      entries.push([key, redacted]);
    } else if (Array.isArray(val)) {
      const cleanedList = val.map((item) =>
        typeof item === 'string' ? redactGuideText(item, 200) : item,
      );
      if (
        cleanedList.some((item, idx) => item !== val.at(idx))
      ) {
        redactedFields.push(key);
      }
      entries.push([key, cleanedList]);
    } else if (
      typeof val === 'number' ||
      typeof val === 'boolean' ||
      val === null
    ) {
      entries.push([key, val]);
    }
  }

  return {
    draft: Object.fromEntries(entries),
    redactedFields: Array.from(new Set(redactedFields)),
  };
}
