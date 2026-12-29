/**
 * Privacy, data minimization, and content-safety helpers for Building Occupancy
 * and Fire Compliance Public-Record Navigator (#7486).
 *
 * Reuses shared platform utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and layers domain-specific redaction for
 * building/land/certificate identifiers and non-defamatory observation checks.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const DOMAIN_REDACTION_PATTERNS = [
  // Plot, flat, door, unit, khasra, survey, CTS, gat identifiers
  [
    /\b(?:flat|apt|apartment|unit|door|house|plot|shop|office|khasra|survey|sy\.?|cts|gat|khata|holding)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9][A-Za-z0-9/-]{0,18}\b/gi,
    '[REDACTED_PROPERTY_ID]',
  ],
  // Certificate, permit, RERA, RTI, grievance, and FIR reference IDs
  [
    /\b(?:FSC|NOC|OC|CC|BCC|BP|OBPS|DCR|DFS|RERA|MahaRERA|RTI|GRV|CPGRAMS|PG|TKN|FIR|APP|REF)[-/:\s#]*[A-Z0-9]{2,}[A-Z0-9/-]{2,}\b/gi,
    '[REDACTED_RECORD_REF]',
  ],
  // Indian vehicle registration numbers (e.g. MH12AB1234)
  [/\b[A-Z]{2}\s?\d{2}\s?[A-Z]{1,3}\s?\d{4}\b/g, '[REDACTED_VEHICLE]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,64}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  // Bank account / long digit sequences (9-18 digits)
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP mentions
  [/\b(?:otp|pin|passcode)\s*(?:is|:|=)?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
];

const UPLOAD_KEY_RE = /^(file|files|blob|dataUrl|base64|attachment|attachments|photo|photos|image|images|documentBytes|rawPdf|upload)$/i;

const DEFAMATORY_CLAIM_PATTERNS = [
  /\b(?:corrupt|bribe|bribery|scam|fraud|crook|criminal|mafia|extortion|illegal builder|death trap|guaranteed unsafe|definitely unsafe)\b/gi,
  /\b(?:paid off|took money|forged certificate)\b/gi,
];

/**
 * Strips HTML/control chars, redacts secrets, personal data, and building-record
 * identifiers before text is persisted locally or included in an exported draft.
 */
export function redactBuildingComplianceText(value, { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  const withoutSecrets = redactSecrets(cleaned);
  const withoutPii = redactPersonalData(withoutSecrets);
  return DOMAIN_REDACTION_PATTERNS.reduce(
    (acc, [re, token]) => acc.replace(re, token),
    withoutPii
  );
}

/**
 * Detects whether the raw text contained any sensitive PII or record identifier
 * that should be flagged to the user.
 */
export function detectSensitivePatterns(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  if (!text.trim()) return { hasSensitive: false, categories: [] };
  const categories = [];
  if (redactSecrets(text) !== text) categories.push('secret_or_token');
  if (redactPersonalData(text) !== text) categories.push('personal_contact_or_id');
  if (DOMAIN_REDACTION_PATTERNS[0][0].test(text)) categories.push('property_or_unit_identifier');
  DOMAIN_REDACTION_PATTERNS[0][0].lastIndex = 0;
  if (DOMAIN_REDACTION_PATTERNS[1][0].test(text)) categories.push('certificate_or_ticket_reference');
  DOMAIN_REDACTION_PATTERNS[1][0].lastIndex = 0;
  if (DOMAIN_REDACTION_PATTERNS[3][0].test(text) || DOMAIN_REDACTION_PATTERNS[4][0].test(text) || DOMAIN_REDACTION_PATTERNS[5][0].test(text)) {
    categories.push('financial_identifier');
  }
  DOMAIN_REDACTION_PATTERNS[3][0].lastIndex = 0;
  DOMAIN_REDACTION_PATTERNS[4][0].lastIndex = 0;
  DOMAIN_REDACTION_PATTERNS[5][0].lastIndex = 0;
  return {
    hasSensitive: categories.length > 0,
    categories,
  };
}

/**
 * Flags absolute or potentially defamatory wording so citizens keep notes
 * factual, observable, and tied to official verification requests.
 */
export function detectDefamatoryClaim(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const matches = [];
  for (const re of DEFAMATORY_CLAIM_PATTERNS) {
    re.lastIndex = 0;
    const found = text.match(re);
    if (found) matches.push(...found.map((m) => m.toLowerCase()));
  }
  const unique = Array.from(new Set(matches));
  return {
    flagged: unique.length > 0,
    terms: unique,
    guidance:
      unique.length > 0
        ? 'Avoid naming accusations or declaring a building unsafe. Describe only observable facts (e.g., "staircase landing obstructed", "no displayed renewal date") and request official verification.'
        : '',
  };
}

/**
 * Safely normalizes an external URL to HTTPS origin+pathname without query/hash.
 */
export function sanitizeOfficialShareUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe || !safe.startsWith('https://')) return '';
  return stripUrlForSharing(safe);
}

/**
 * Recursively removes keys that look like uploaded binary files or attachments.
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
 * Neutralizes spreadsheet formula injection in exported CSV cells.
 */
export function escapeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = redactBuildingComplianceText(text, { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
