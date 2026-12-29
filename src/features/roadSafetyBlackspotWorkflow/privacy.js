/**
 * @file privacy.js
 * @description Privacy minimization, coordinate generalization, PII redaction,
 * safe URL checks, and CSV formula-injection protection for the Road Safety
 * Blackspot Reporting and Engineering Review Workflow (#7289).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN codes
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian vehicle registration plates (e.g., MH 12 AB 1234, DL-01-CA-9999)
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // House / flat / door / plot numbers
  [/\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|s\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // FIR, GD, e-Challan, insurance, RTI, or police/agency case IDs
  [/\b(?:FIR|GD|CHALLAN|IRAD|EDAR|RTI|NHAI|PWD|CMP|COMP|CLAIM|POL)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
  // Driving licence patterns (e.g. MH1420110012345)
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?\d{11}\b/gi, '[REDACTED_DL]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
];

/**
 * Strips markup, secrets, personal identifiers, vehicle plates, and FIR/case
 * IDs from free-text notes before saving locally or exporting.
 */
export function redactSafetyNote(value, { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects whether text contains sensitive patterns so the UI can warn citizens
 * transparently before saving or copying a draft.
 */
export function detectSensitivePatterns(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2400, multiline: true });
  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('exact GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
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
 * Rounds coordinates to reduce precision when citizens opt for privacy
 * generalization (default 3 decimals ≈ ~110m corridor grid, suitable for
 * engineering blackspot zones without pinpointing a private residence).
 */
export function generalizeCoordinate(value, decimals = 3) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const safeDecimals = Math.min(Math.max(Number(decimals) || 3, 2), 4);
  const factor = 10 ** safeDecimals;
  return Math.round(num * factor) / factor;
}

/**
 * Allows only HTTPS URLs without embedded credentials or unsafe schemes.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Returns origin + path only for display/export so query tokens are stripped.
 */
export function cleanDisplayUrl(value) {
  const safe = safeHttpsUrl(value);
  if (!safe) return '';
  return stripUrlForSharing(safe) || safe;
}

/**
 * Escapes a single CSV cell and neutralizes spreadsheet formula injection
 * (=, +, -, @, tab, CR).
 */
export function csvEscapeCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const trimmed = text.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export const PHOTO_PRIVACY_CHECKLIST = [
  'Strip camera EXIF/GPS metadata on your device before sharing publicly if photos were taken near your home.',
  'Blur or crop faces, minors, bystanders, and readable vehicle number plates.',
  'Never photograph or upload crash victims, medical records, FIR copies, or Aadhaar/licence documents.',
  'Frame road geometry, markings, signage, lighting poles, drainage, and sightline obstructions instead.',
];
