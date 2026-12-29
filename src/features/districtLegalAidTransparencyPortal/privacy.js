/**
 * @file privacy.js
 * @description Privacy-conscious handling, domain-specific PII redaction,
 * disallowed upload-key stripping, masked local reference formatting, safe URL
 * handling, and CSV formula-injection neutralization (#6437).
 *
 * Reuses Civic Help Setu shared helpers (`dataMinimization.js`, `safeContent.js`).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { DISALLOWED_UPLOAD_KEYS, isOfficialGovUrl } from './schemas.js';

const DOMAIN_PII_PATTERNS = [
  // OTP / PIN / passcode / login tokens
  [/\b(?:otp|pin|passcode|password|pwd)\s*[:=-]?\s*[A-Za-z0-9@#$_-]{4,}/gi, '[REDACTED_SECRET]'],
  // Indian bank IFSC code: 4 letters + 0 + 6 alphanumeric
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handle (must run carefully on remaining tokens)
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|okaxis|okhdfcbank|okicici|oksbi|paytm|axl|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 digits)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCT]'],
  // Indian court CNR number (16 chars: 4 letters + 12 digits/letters)
  [/\b[A-Z]{4}\d{6,12}[A-Z0-9]{0,2}\b/g, '[REDACTED_CNR]'],
  // FIR numbers (e.g. FIR 123/2026 or FIR No. 45/2025)
  [/\bFIR\s*(?:No\.?|#)?\s*[:=-]?\s*\d{1,6}\s*\/\s*\d{2,4}\b/gi, '[REDACTED_FIR]'],
  // Prisoner / undertrial / UTP IDs
  [/\b(?:UTP|PRIS|JAIL|INMATE)[-/:\s#]*[A-Z0-9-]{3,16}\b/gi, '[REDACTED_CUSTODY_ID]'],
  // Legal aid LSAMS / DLSA / Case reference numbers when entered unmasked
  [/\b(?:LSAMS|DLSA|SLSA|TLSC|CNR|CASE)[-/:\s#]+\d{2,}[A-Z0-9/-]*\b/gi, '[REDACTED_CASE_REF]'],
  // Labeled personal names (Applicant:, Name:, Lawyer:, Advocate:, Witness:, Survivor:)
  [
    /\b(?:applicant|petitioner|complainant|name|lawyer|advocate|counsel|witness|survivor|prisoner|accused)\s*[:=-]\s*[A-Za-z][A-Za-z.\s]{1,50}(?=[,;.\n]|$)/gi,
    '[REDACTED_PERSON]',
  ],
  //VID (16-digit Aadhaar Virtual ID)
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_VID]'],
];

const DISALLOWED_KEY_SET = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));

/**
 * Scrubs HTML/control chars, generic personal data/secrets, and legal-aid PII.
 */
export function scrubSensitiveText(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  let result = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of DOMAIN_PII_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result.trim();
}

/**
 * Returns true if the raw text appears to contain sensitive PII or official
 * unmasked identifiers that should trigger a privacy warning in the UI.
 */
export function detectSensitiveInput(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasSensitive: false, categories: [] };
  }
  const text = value.trim();
  const categories = [];
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/.test(text)) categories.push('Aadhaar/VID-like number');
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(text)) categories.push('PAN-like identifier');
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(text)) categories.push('phone number');
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(text)) categories.push('email address');
  if (/\b[A-Z]{4}\d{6,12}[A-Z0-9]{0,2}\b/.test(text)) categories.push('CNR-like court number');
  if (/\bFIR\s*(?:No\.?|#)?\s*[:=-]?\s*\d{1,6}\s*\/\s*\d{2,4}\b/i.test(text)) categories.push('FIR number');
  if (/\b(?:UTP|PRIS|JAIL|INMATE)[-/:\s#]*[A-Z0-9-]{3,16}\b/i.test(text)) categories.push('custody/prisoner ID');
  if (/\b(?:LSAMS|DLSA|SLSA|TLSC|CASE)[-/:\s#]+\d{2,}[A-Z0-9/-]*\b/i.test(text)) categories.push('unmasked reference number');
  if (/\b(?:otp|pin|passcode|password|pwd)\s*[:=-]?\s*[A-Za-z0-9@#$_-]{4,}/i.test(text)) categories.push('OTP/password');
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(text)) categories.push('IFSC code');
  if (/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|okaxis|okhdfcbank|okicici|oksbi|paytm|axl|apl)\b/i.test(text)) categories.push('UPI ID');
  if (/\b(?:applicant|petitioner|complainant|name|lawyer|advocate|counsel|witness|survivor|prisoner|accused)\s*[:=-]\s*[A-Za-z]/i.test(text)) {
    categories.push('personal name');
  }
  return { hasSensitive: categories.length > 0, categories };
}

/**
 * Converts any user-supplied reference into a safe masked local marker.
 * Never keeps raw long digit runs, PII, or unmasked official references.
 */
export function formatMaskedLocalRef(rawRef) {
  const raw = sanitizePlainText(rawRef, { max: 40, multiline: false });
  if (!raw) return '';
  if (detectSensitiveInput(raw).hasSensitive) {
    const tail = raw.replace(/[^A-Za-z0-9]/g, '').slice(-2).toUpperCase() || 'XX';
    return `MASKED-***${tail}`;
  }
  const scrubbed = scrubSensitiveText(raw, { max: 32, multiline: false })
    .replace(/[^A-Za-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!scrubbed) return '';
  // Mask any digit run of 4+ digits so accidental ID fragments are obscured
  return scrubbed.replace(/\d{4,}/g, (match) => `***${match.slice(-2)}`);
}

/**
 * Strips disallowed upload/file keys recursively before saving or exporting.
 */
export function stripDisallowedUploadKeys(value, depth = 0) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  if (depth > 5) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => stripDisallowedUploadKeys(item, depth + 1));
  }
  const out = {};
  for (const [key, nested] of Object.entries(value)) {
    if (DISALLOWED_KEY_SET.has(key.toLowerCase())) continue;
    out[key] = stripDisallowedUploadKeys(nested, depth + 1);
  }
  return out;
}

/**
 * Returns a clean official HTTPS .gov.in / .nic.in URL stripped of query/fragment,
 * or '' if invalid / non-official.
 */
export function safeOfficialLink(url) {
  if (!isOfficialGovUrl(url)) return '';
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV export.
 */
export function sanitizeCsvCell(value) {
  const text = scrubSensitiveText(String(value ?? ''), { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Scans an arbitrary object tree (such as catalog fixtures) for obvious PII strings
 * to guarantee zero real personal information ships in sample data.
 */
export function scanObjectForPii(value, path = 'root') {
  const findings = [];
  if (typeof value === 'string') {
    const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
    const phoneRe = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/;
    const aadhaarRe = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
    const panRe = /\b[A-Z]{5}\d{4}[A-Z]\b/;
    if (emailRe.test(value)) findings.push(`${path}: email-like string`);
    if (phoneRe.test(value)) findings.push(`${path}: phone-like string`);
    if (aadhaarRe.test(value)) findings.push(`${path}: Aadhaar-like 12-digit string`);
    if (panRe.test(value)) findings.push(`${path}: PAN-like string`);
    return findings;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findings.push(...scanObjectForPii(item, `${path}[${idx}]`)));
    return findings;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      findings.push(...scanObjectForPii(v, `${path}.${k}`));
    }
  }
  return findings;
}
