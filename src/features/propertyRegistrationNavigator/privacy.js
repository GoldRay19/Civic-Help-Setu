/**
 * @file privacy.js
 * @description Privacy minimization, redaction of property registration & personal
 * identifiers, HTTPS URL enforcement, and CSV formula neutralization (#6454).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN codes
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // SHCIL e-Stamp Certificate IDs (e.g. IN-DL12345678901234U, IN-MH99887766554433W)
  [/\bIN-[A-Z]{2}[A-Z0-9]{8,20}\b/gi, '[REDACTED_ESTAMP_ID]'],
  // SRO Token / Deed / Challan / Document / Mutation / Application numbers
  [/\b(?:SRO|DEED|DOC|REG|CHALLAN|GRN|PRN|NGDRS|IGRS|KAVERI|TNREG|MTR|EC|TKN|APP)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_DOC_REF]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers with prefix
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Specific flat / house / plot / survey / khasra numbers in free text
  [/\b(?:flat|house|door|plot|survey|sy|khata|khasra|khewat|cts|gat|h\.?no\.?|s\.?no\.?)\s*(?:(?:no\.?|number)\s*[:#-]?\s*[A-Za-z0-9/-]{1,14}|[:#-]\s*[A-Za-z0-9/-]{1,14}|[A-Za-z/-]{0,4}\d[A-Za-z0-9/-]{0,12})\b/gi, '[REDACTED_PARCEL_REF]'],
];

/**
 * Strips markup, credentials, personal identifiers, and registration reference IDs
 * from user-entered notes before local storage or export.
 */
export function redactRegistrationNote(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects which sensitive categories were triggered so the UI can show a clear privacy alert.
 */
export function detectSensitivePatterns(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('exact GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('application reference ID');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('token or credential');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('ID document number');
  }
  for (const [pattern, label] of EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').replace(/_/g, ' ').toLowerCase());
    }
    pattern.lastIndex = 0;
  }
  return Array.from(new Set(findings));
}

/**
 * Only allows HTTPS URLs with no embedded credentials or dangerous protocols.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query strings and fragments before displaying or exporting an external URL.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes CSV formula injection (`=`, `+`, `-`, `@`, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a local appointment preparation entry before persistence or export.
 */
export function sanitizePrepEntryForStorage(entry) {
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    shortLabel: redactRegistrationNote(entry.shortLabel || '', { max: 100, multiline: false }),
    sroJurisdictionHint: redactRegistrationNote(entry.sroJurisdictionHint || '', {
      max: 140,
      multiline: false,
    }),
    stateId: sanitizePlainText(String(entry.stateId || ''), { max: 40, multiline: false }),
    localityTier: sanitizePlainText(String(entry.localityTier || 'municipal_corporation'), {
      max: 40,
      multiline: false,
    }),
    deedType: sanitizePlainText(String(entry.deedType || 'sale_deed'), {
      max: 40,
      multiline: false,
    }),
    stage: sanitizePlainText(String(entry.stage || 'pre_draft_review'), {
      max: 50,
      multiline: false,
    }),
    executionDate: sanitizePlainText(String(entry.executionDate || ''), {
      max: 10,
      multiline: false,
    }),
    targetSlotDate: sanitizePlainText(String(entry.targetSlotDate || ''), {
      max: 10,
      multiline: false,
    }),
    notes: redactRegistrationNote(entry.notes || '', { max: 600, multiline: true }),
    noPersonalDataConfirmed: Boolean(entry.noPersonalDataConfirmed),
    dataKind: 'local_prep_draft_unverified',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 25, multiline: false }),
  };
}
