/**
 * @file privacy.js
 * @description Privacy-by-design guards, PII/secret redaction, credential-prompt
 * blocking, disallowed upload stripping, official URL safety, and CWE-1236 CSV
 * formula neutralization (#7507). Reuses shared repository helpers directly.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { isOfficialGovHttpsUrl } from './schema.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing, isOfficialGovHttpsUrl };

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'dataURL',
  'base64',
  'documentFile',
  'idProof',
  'rtiPdf',
  'appealPdf',
  'receiptPdf',
  'signature',
]);

const EXTRA_SENSITIVE_RULES = [
  ['otp_or_pin', /\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  ['bank_account', /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:|=)?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  ['ifsc_code', /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  ['upi_id', /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|ibl|axl|apl)\b/gi, '[REDACTED_UPI]'],
  ['card_number', /\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
  [
    'rti_reference_number',
    /\b(?:CIC|SIC|DOP&?T|RTI)(?:\/[A-Z0-9&-]+){1,4}\/\d{4}\/[A-Z0-9/-]+\b/gi,
    '[REDACTED_RTI_REF]',
  ],
  [
    'rti_reference_number',
    /\b(?:CIC|SIC|FA|SA|DA|DY|CP|COMP)[/-]\d{2,4}[/-][A-Z0-9/-]{3,}\b/gi,
    '[REDACTED_RTI_REF]',
  ],
  [
    'rti_reference_number',
    /\b(?:diary|appeal|file|registration|reg\.?|ack\.?)\s*(?:no\.?|number|id|#|:|=)\s*[A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_RTI_REF]',
  ],
  [
    'labeled_name',
    /\b(?:applicant|appellant|name|cpio|spio|apio|pio|faa|commissioner|officer)\s*[:=-]\s*[A-Za-z][A-Za-z .]{1,40}/gi,
    '[REDACTED_NAME]',
  ],
];

const CREDENTIAL_PROMPT_RE =
  /\b(?:enter|provide|share|submit|type|paste|upload)\s+(?:your\s+)?(?:password|passcode|otp|mpin|pin|cvv|api\s*key|secret\s*key|aadhaar\s*(?:card|number|pdf)|pan\s*(?:card|number|pdf)|login\s*credentials)\b/i;

export function hasDisallowedUpload(value) {
  if (!value || typeof value !== 'object') return false;
  if (typeof File !== 'undefined' && value instanceof File) return true;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true;

  const stack = [value];
  const seen = new WeakSet();
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') continue;
    if (seen.has(current)) continue;
    seen.add(current);

    if (Array.isArray(current)) {
      for (const item of current) {
        if (item && typeof item === 'object') stack.push(item);
      }
      continue;
    }

    for (const [key, val] of Object.entries(current)) {
      if (
        DISALLOWED_UPLOAD_KEYS.includes(key) &&
        val !== null &&
        val !== undefined &&
        val !== '' &&
        val !== false
      ) {
        return true;
      }
      if (typeof File !== 'undefined' && val instanceof File) return true;
      if (typeof Blob !== 'undefined' && val instanceof Blob) return true;
      if (typeof val === 'string' && /^data:[a-z0-9/+-]+;base64,/i.test(val.trim())) {
        return true;
      }
      if (val && typeof val === 'object') stack.push(val);
    }
  }
  return false;
}

export function containsCredentialPrompt(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return CREDENTIAL_PROMPT_RE.test(text);
}

export function detectSensitiveFindings(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = new Set();

  if (redactSecrets(text) !== text) findings.add('credential_or_token');
  if (redactPersonalData(text) !== text) findings.add('personal_identifier');
  if (containsCredentialPrompt(text)) findings.add('credential_prompt');

  for (const [category, pattern] of EXTRA_SENSITIVE_RULES) {
    const check = new RegExp(pattern.source, pattern.flags.replace('g', ''));
    if (check.test(text)) {
      findings.add(category);
    }
  }

  return Array.from(findings);
}

export function redactTimelineText(text, { max = 1200 } = {}) {
  let clean = sanitizePlainText(text ?? '', { max, multiline: true });
  clean = redactSecrets(clean);
  clean = redactPersonalData(clean);
  for (const [, pattern, replacement] of EXTRA_SENSITIVE_RULES) {
    clean = clean.replace(new RegExp(pattern.source, pattern.flags), replacement);
  }
  return clean;
}

export function safeOfficialLink(url) {
  const normalized = safeHttpUrl(url);
  if (!normalized) return '';
  return isOfficialGovHttpsUrl(normalized) ? normalized : '';
}

export function redactCalculatorDraft(rawDraft) {
  const input = rawDraft && typeof rawDraft === 'object' ? rawDraft : {};
  const redactedFields = [];
  const strippedUploadKeys = [];

  const draft = {};
  for (const [key, value] of Object.entries(input)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) {
      strippedUploadKeys.push(key);
      continue;
    }
    if (typeof value === 'string') {
      const cleaned = redactTimelineText(value, { max: 1200 });
      if (cleaned !== sanitizePlainText(value, { max: 1200, multiline: true })) {
        redactedFields.push(key);
      }
      draft[key] = cleaned;
    } else if (Array.isArray(value)) {
      draft[key] = value
        .filter((item) => typeof item === 'string')
        .map((item) => sanitizePlainText(item, { max: 160, multiline: false }));
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      draft[key] = value;
    }
  }

  return {
    draft,
    redactedFields,
    strippedUploadKeys,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function neutralizeCsvCell(value) {
  let text = sanitizePlainText(String(value ?? ''), { max: 1000, multiline: false });
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function maskRoleHandle(handle) {
  const clean = sanitizePlainText(String(handle || 'ANON'), { max: 32, multiline: false });
  if (/^[A-Z]{2,6}(?:-[A-Z]{2,6})?-\d{2}$/.test(clean)) return clean;
  return 'MASKED-ROLE';
}
