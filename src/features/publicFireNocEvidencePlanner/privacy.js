/**
 * Privacy, data minimization, and content-safety helpers for the Public Fire NOC
 * Application, Renewal and Building Compliance Evidence Planner (#6456).
 *
 * Reuses shared platform utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and layers Fire NOC reference, property ID,
 * financial ID, upload-key stripping, and CSV formula-injection neutralization.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const DOMAIN_REDACTION_PATTERNS = [
  // Plot, flat, door, unit, survey, CTS, khasra identifiers
  [
    /\b(?:flat|apt|apartment|unit|door|house|plot|shop|office|khasra|survey|sy\.?|cts|gat|khata|holding)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9][A-Za-z0-9/-]{0,18}\b/gi,
    '[REDACTED_PROPERTY_ID]',
  ],
  // Fire NOC / FSC / Form B / Memo / Application / Inspection / OBPS references
  [
    /\b(?:FSC|NOC|FCC|OC|CC|BP|OBPS|DFS|MFB|KSFES|TNFRS|TSDRFSD|UPFS|MEMO|INSP|APP|REF|FILE|FORM[-_\s]?B)[-/:\s#]*[A-Z0-9]{2,}[A-Z0-9/-]{2,}\b/gi,
    '[REDACTED_DOC_REF]',
  ],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,64}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  // Long numeric identifiers (account/challan numbers, 9-18 digits)
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode mentions
  [/\b(?:otp|pin|passcode)\s*(?:is|:|=)?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
];

const UPLOAD_KEY_RE =
  /^(file|files|blob|dataUrl|base64|attachment|attachments|photo|photos|image|images|rawPdf|documentBytes|upload)$/i;

/**
 * Strips HTML/control characters, secrets, personal contact/ID data, and
 * building/Fire-NOC reference numbers before saving locally or exporting.
 */
export function redactFirePlannerText(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  const withoutSecrets = redactSecrets(cleaned);
  const withoutPii = redactPersonalData(withoutSecrets);
  return DOMAIN_REDACTION_PATTERNS.reduce(
    (acc, [re, token]) => acc.replace(re, token),
    withoutPii
  );
}

/**
 * Produces a privacy-safe masked display of an optional user-entered tracking
 * reference (retains only the last 4 alphanumeric characters; stored in memory
 * unless user clears it, and never sent anywhere).
 */
export function maskTrackingReference(rawRef) {
  const cleaned = sanitizePlainText(rawRef, { max: 80, multiline: false });
  if (!cleaned) return '';
  const compact = cleaned.replace(/[^A-Za-z0-9]/g, '');
  if (compact.length <= 4) return '••••';
  return `••••-${compact.slice(-4).toUpperCase()}`;
}

/**
 * Detects whether text contains PII, credentials, property IDs, or document
 * reference numbers that will be auto-redacted.
 */
export function detectSensitiveData(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text.trim()) return { hasSensitive: false, categories: [] };
  const categories = [];
  if (redactSecrets(text) !== text) categories.push('secret_or_token');
  if (redactPersonalData(text) !== text) categories.push('personal_contact_or_id');

  const testPattern = (idx) => {
    const re = DOMAIN_REDACTION_PATTERNS[idx][0];
    re.lastIndex = 0;
    const hit = re.test(text);
    re.lastIndex = 0;
    return hit;
  };

  if (testPattern(0)) categories.push('property_identifier');
  if (testPattern(1)) categories.push('document_reference');
  if (testPattern(2) || testPattern(3) || testPattern(4)) {
    categories.push('financial_or_numeric_id');
  }
  if (testPattern(5)) categories.push('otp_or_passcode');

  return { hasSensitive: categories.length > 0, categories };
}

/**
 * Normalizes an HTTPS URL to origin+pathname without query strings or fragments.
 */
export function sanitizeOfficialUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe || !safe.startsWith('https://')) return '';
  return stripUrlForSharing(safe);
}

/**
 * Recursively drops binary/file-upload keys so documents are never stored in browser state.
 */
export function stripUploadKeys(value, depth = 0) {
  if (value === null || typeof value !== 'object' || depth > 8) return value;
  if (Array.isArray(value)) return value.map((item) => stripUploadKeys(item, depth + 1));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (UPLOAD_KEY_RE.test(key)) continue;
    out[key] = stripUploadKeys(item, depth + 1);
  }
  return out;
}

/**
 * Neutralizes spreadsheet formula injection in exported CSV cells after redaction.
 */
export function escapeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = redactFirePlannerText(text, { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
