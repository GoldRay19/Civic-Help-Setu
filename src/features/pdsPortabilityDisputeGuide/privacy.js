/**
 * @file privacy.js
 * @description Data-minimization, sensitive-data detection/redaction, HTTPS URL
 * safety, and CSV formula-injection protection for the PDS Portability and
 * Ration Entitlement Dispute Assistant (#6894). Reuses shared repo helpers
 * from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { MAX_NOTE_LENGTH } from './schema.js';

const PDS_EXTRA_PATTERNS = [
  // OTP, PIN, passcode, biometric/rdservice tokens
  {
    re: /\b(?:otp|pin|passcode|mpin|auth\s*code)\s*[:=-]?\s*\d{4,8}\b/gi,
    token: '[REDACTED_OTP]',
    label: 'OTP / verification PIN',
  },
  // Explicitly labelled Ration Card / Card / RC / FPS / Member / Token / Grievance numbers (must contain a digit)
  {
    re: /\b(?:ration\s*(?:card)?|card|rc|nfsa\s*card|hhid|src)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{6,22}\b/gi,
    token: '[REDACTED_RATION_CARD]',
    label: 'ration card number',
  },
  // ePoS transaction / receipt / complaint / RTI / grievance IDs (must contain a digit)
  {
    re: /\b(?:tx(?:n)?|rcpt|receipt|epos|comp(?:laint)?|griev(?:ance)?|dgro|sfsc|cpgrams|rti|docket|ticket)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{5,24}\b/gi,
    token: '[REDACTED_REF]',
    label: 'complaint or transaction reference ID',
  },
  // Long standalone numeric IDs (10-18 digits, e.g. ration card, bank account, Aadhaar without spaces)
  {
    re: /(?<![\dA-Za-z])\d{10,18}(?![\dA-Za-z])/g,
    token: '[REDACTED_NUMBER]',
    label: 'long numeric identifier',
  },
  // IFSC code
  {
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    token: '[REDACTED_IFSC]',
    label: 'IFSC code',
  },
  // UPI handle
  {
    re: /\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm|apl)\b/gi,
    token: '[REDACTED_UPI]',
    label: 'UPI handle',
  },
  // Bank account phrases
  {
    re: /\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi,
    token: '[REDACTED_ACCOUNT]',
    label: 'bank account number',
  },
  // House / flat / door / plot address clues (must contain a digit)
  {
    re: /\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|ward\s*house)\s*[:#-]?\s*(?=[A-Za-z0-9/-]*\d)[A-Za-z0-9/-]{1,12}\b/gi,
    token: '[REDACTED_ADDRESS]',
    label: 'house or flat number',
  },
  // Labelled personal names ("my name is ...") — best-effort heuristic nudge
  {
    re: /\b(?:my\s+name\s+is|beneficiary\s+name\s*[:=-])\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    token: '[REDACTED_NAME]',
    label: 'personal name',
  },
];

/**
 * Detects sensitive identifiers in free text so the UI can warn residents
 * and keep personal data out of drafts, local storage, and correction reports.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = new Set();
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const baseRedacted = minimizeForExternal(cleaned);

  if (baseRedacted !== cleaned) {
    if (baseRedacted.includes('[REDACTED_EMAIL]')) findings.add('email address');
    if (baseRedacted.includes('[REDACTED_PHONE]')) findings.add('phone number');
    if (baseRedacted.includes('[REDACTED_AADHAAR]')) findings.add('Aadhaar-like number');
    if (baseRedacted.includes('[REDACTED_PAN]')) findings.add('PAN-like identifier');
    if (baseRedacted.includes('[REDACTED_ID]')) findings.add('identity document number');
    if (baseRedacted.includes('[REDACTED_REF]')) findings.add('reference ID');
    if (baseRedacted.includes('[REDACTED_LOCATION]')) findings.add('exact GPS coordinates');
    if (baseRedacted.includes('[REDACTED_SECRET]')) findings.add('token or credential');
  }

  for (const { re, label } of PDS_EXTRA_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(cleaned)) {
      findings.add(label);
    }
    re.lastIndex = 0;
  }

  return Array.from(findings);
}

/**
 * Strips HTML/control characters and redacts personal identifiers, ration card
 * numbers, OTPs, bank details, and grievance IDs from free text.
 */
export function redactPdsText(value, { max = MAX_NOTE_LENGTH, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let text = minimizeForExternal(cleaned);
  for (const { re, token } of PDS_EXTRA_PATTERNS) {
    re.lastIndex = 0;
    text = text.replace(re, token);
    re.lastIndex = 0;
  }
  return text.trim().slice(0, max);
}

/**
 * Returns a redacted version plus metadata on whether anything was removed.
 */
export function redactWithAudit(value, options = {}) {
  const findings = detectSensitiveData(value);
  const text = redactPdsText(value, options);
  return {
    text,
    findings,
    wasRedacted: findings.length > 0,
  };
}

/**
 * Validates that a URL uses strict HTTPS with no embedded credentials or
 * dangerous protocols. Returns '' otherwise.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query parameters and fragments from HTTPS URLs before display or
 * sharing so tokens or IDs in links are never exposed.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * before quoting CSV cells.
 */
export function escapeCsvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a follow-up entry strictly before local storage persistence or export.
 */
export function sanitizeFollowUpRecord(entry) {
  return {
    id: sanitizePlainText(String(entry?.id || ''), { max: 80, multiline: false }),
    shortLabel: redactPdsText(entry?.shortLabel || '', { max: 100, multiline: false }),
    stage: sanitizePlainText(String(entry?.stage || 'prepared_locally'), { max: 40, multiline: false }),
    eventDate: sanitizePlainText(String(entry?.eventDate || ''), { max: 10, multiline: false }),
    nextCheckDate: sanitizePlainText(String(entry?.nextCheckDate || ''), { max: 10, multiline: false }),
    jurisdictionTier: sanitizePlainText(String(entry?.jurisdictionTier || 'local_body'), { max: 24, multiline: false }),
    note: redactPdsText(entry?.note || '', { max: MAX_NOTE_LENGTH, multiline: true }),
    hasRedactions: Boolean(entry?.hasRedactions),
    dataKind: 'local_draft_unverified',
    updatedAt: sanitizePlainText(String(entry?.updatedAt || ''), { max: 25, multiline: false }),
  };
}
