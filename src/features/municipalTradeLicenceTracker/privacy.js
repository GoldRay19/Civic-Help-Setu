import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';
import { isOfficialGovUrl } from './schema.js';

const EXTRA_TRADE_PATTERNS = [
  // GSTIN (15-character alphanumeric Indian GST tax ID)
  [/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi, '[REDACTED_GSTIN]'],
  // CIN (Corporate Identification Number, 21 chars)
  [/\b[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}\b/gi, '[REDACTED_CIN]'],
  // IFSC bank routing code
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Bank account numbers (9 to 18 digits standalone)
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
  // Trade licence / assessment / property ID references with explicit prefixes
  [/\b(?:TL|TRD|CE|PROP|ASSESS|UPIC|PID|MCD|BBMP|BMC|GCC|GHMC)[-_/ ]?[A-Z0-9-]{4,}\b/gi, '[REDACTED_LICENCE_REF]'],
  // FSSAI 14-digit registration/licence number (already caught by 9-18 digit rule; label when prefixed)
  [/\bFSSAI[-_:\s#]*\d{6,14}\b/gi, '[REDACTED_FSSAI_REF]'],
  // Udyam registration ID
  [/\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/gi, '[REDACTED_UDYAM_REF]'],
];

const FORBIDDEN_STORAGE_KEYS = new Set([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'blob',
  'dataurl',
  'documentbinary',
  'aadhaarfile',
  'panfile',
  'leasedeed',
  'signature',
]);

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers, GSTIN, CIN, IFSC,
 * bank/account numbers, and trade licence/assessment references.
 */
export function sanitizeAndRedactText(value, { max = 1200, multiline = true } = {}) {
  const plain = sanitizePlainText(value, { max, multiline });
  if (!plain) return '';
  let out = redactSecrets(plain);
  out = redactPersonalData(out);
  for (const [pattern, replacement] of EXTRA_TRADE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Detects whether a user-entered string appears to contain sensitive personal, tax, bank,
 * or full licence reference data that should not be saved or pasted in full.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(value)) findings.push('email address');
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(value)) findings.push('phone number');
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(value)) findings.push('Aadhaar-like 12-digit number');
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(value)) findings.push('PAN');
  if (/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/i.test(value)) findings.push('GSTIN');
  if (/\b[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}\b/i.test(value)) findings.push('CIN');
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(value)) findings.push('IFSC code');
  if (/\b\d{9,18}\b/.test(value) && !/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(value)) {
    findings.push('long account or licence number');
  }
  if (/\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/i.test(value)) findings.push('Udyam registration ID');
  return [...new Set(findings)];
}

/**
 * Masks a user-entered reference ID (licence, docket, notice, or grievance token) down to
 * at most its last 4 alphanumeric characters so full identifiers are never persisted or exported.
 */
export function maskReferenceLast4(raw) {
  const plain = sanitizePlainText(raw, { max: 60, multiline: false });
  if (!plain) return '';
  const compact = plain.replace(/[^A-Za-z0-9]/g, '');
  if (!compact) return '';
  if (compact.length <= 4) return `****${compact.toUpperCase()}`;
  return `****${compact.slice(-4).toUpperCase()}`;
}

/**
 * Safe link builder for official government links: must be HTTPS on .gov.in or .nic.in,
 * with query strings and fragments stripped for privacy.
 */
export function sanitizeOfficialUrl(rawUrl) {
  const httpSafe = safeHttpUrl(rawUrl);
  if (!httpSafe || !isOfficialGovUrl(httpSafe)) return '';
  return stripUrlForSharing(httpSafe);
}

/**
 * Recursively strips binary/upload-like keys from an object before persisting to browser storage.
 */
export function stripUploadKeys(value, depth = 0) {
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 6) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) return value.map((item) => stripUploadKeys(item, depth + 1));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_STORAGE_KEYS.has(key.toLowerCase())) continue;
    out[key] = stripUploadKeys(item, depth + 1);
  }
  return out;
}

/**
 * Neutralizes spreadsheet CSV formula injection (=, +, -, @, tab, CR) and safely quotes fields.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
