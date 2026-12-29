/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-identifier redaction, HTTPS URL
 * checks, plain-text sanitization, and CSV formula-injection neutralization for
 * the Construction Worker Welfare Board Benefit Application Tracker (#7273).
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // BOCW / worker registration / application / claim reference IDs
  [
    /\b(?:BOCW|MBOCW|DBOCW|KBOCW|TNCWWB|TNUWWB|UPBOCW|WBBOCW|GBOCW|REG|CLM|APP|UAN|ESHRAM)[-/_\s]?[A-Z0-9]{4,}(?:[-/][A-Z0-9]{2,})*\b/gi,
    '[REDACTED_REF]',
  ],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (avoid matching regular email already handled by minimizeForExternal)
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|ibl|axl|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 digits standalone)
  [/\b\d{9,18}\b/g, '[REDACTED_ACCOUNT]'],
  // OTP mentions (4-8 digits near OTP/PIN/code keywords)
  [/\b(?:otp|pin|passcode|verification\s*code)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // House / flat / ward / plot address identifiers
  [/\b(?:flat|house|h\.?\s*no\.?|plot|door|room)\s*(?:no\.?|#)?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
];

/**
 * Redacts personal identifiers, government/welfare reference IDs, bank details,
 * UPI/IFSC codes, OTPs, and secrets from free-text citizen input.
 */
export function redactSensitiveText(input, { maxLength = 500, multiline = true } = {}) {
  const cleaned = sanitizePlainText(input, { max: maxLength, multiline });
  if (!cleaned) return '';
  let result = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result.trim();
}

/**
 * Detects whether raw text contained patterns likely to be sensitive personal data
 * so the UI can transparently notify the citizen that values were redacted.
 */
export function containsSensitivePatterns(input) {
  if (typeof input !== 'string' || !input.trim()) return false;
  return redactSensitiveText(input, { maxLength: 2000 }) !== sanitizePlainText(input, { max: 2000 });
}

/**
 * Accepts only strictly `https://` official URLs without embedded credentials
 * or query/fragment leakage. Returns empty string otherwise.
 */
export function safeOfficialHttpsUrl(rawUrl) {
  const checked = safeHttpUrl(rawUrl);
  if (!checked) return '';
  try {
    const parsed = new URL(checked);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    // Keep only origin + pathname to avoid leaking tracking params or tokens.
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '';
  }
}

/**
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * and wraps the cell safely for RFC 4180 CSV export.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const formulaNeutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = formulaNeutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
