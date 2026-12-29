/**
 * @file privacy.js
 * @description Privacy-minimization, redaction, safe URL validation, and CSV
 * export escaping helpers for Women SHG Credit Linkage & Subsidy Navigator (#7296).
 *
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js so nothing is re-invented insecurely.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SHG_REDACTION_PATTERNS = [
  // SHG / VO / CLF / Loan / Grievance / PMFME / NRLM reference codes with digits or separators
  [/\b(?:SHG|VO|CLF|BMMU|DMMU|SMMU|SRLM|NRLM|PMFME|LOAN|KCC|APP|CMP|OBM|CMS|RTI|GRV|REF)(?:[-/][A-Z0-9-]{3,}|\s?(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,})\b/gi, '[REDACTED_SHG_REF]'],
  // One-time passwords / PINs
  [/\b(?:otp|one[\s-]?time[\s-]?password|pin|mpin)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 digits)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // House / Plot / Door addresses
  [/\b(?:house|flat|plot|h\.no\.?|door|ward)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // Bare 9-18 digit numbers that may be savings/loan account numbers
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
];

const OFFICIAL_GOV_SUFFIXES = ['.gov.in', '.nic.in', '.rbi.org.in'];

/**
 * Sanitizes single-line text as plain text (stripping HTML/tags/control chars).
 */
export function sanitizePlainLine(value, max = 500) {
  return sanitizePlainText(value, { max, multiline: false });
}

/**
 * Sanitizes multiline notes safely.
 */
export function sanitizePlainBlock(value, max = 1800) {
  return sanitizePlainText(value, { max, multiline: true });
}

/**
 * Redacts personal data, secrets, OTPs/PINs, UPI/IFSC/bank account numbers, and SHG/loan reference IDs.
 */
export function redactSensitiveText(value, max = 1800) {
  const cleaned = sanitizePlainBlock(value, max);
  if (!cleaned) {
    return { sanitized: '', redactionCount: 0 };
  }
  const baseRedacted = minimizeForExternal(cleaned);
  let out = baseRedacted;
  let redactionCount = baseRedacted === cleaned ? 0 : 1;

  for (const [pattern, replacement] of EXTRA_SHG_REDACTION_PATTERNS) {
    out = out.replace(pattern, () => {
      redactionCount += 1;
      return replacement;
    });
  }

  return { sanitized: out, redactionCount };
}

/**
 * Checks whether a URL is a valid HTTPS URL (no credentials, no script protocols).
 */
export function isSafeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL is HTTPS on an official Indian government or RBI domain.
 */
export function isOfficialAuthorityUrl(value) {
  if (!isSafeHttpsUrl(value)) return false;
  try {
    const host = new URL(value.trim()).hostname.toLowerCase();
    return OFFICIAL_GOV_SUFFIXES.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
  } catch {
    return false;
  }
}

/**
 * Returns a clean HTTPS URL stripped of query/fragment for safe external sharing.
 */
export function cleanPortalUrlForShare(value) {
  if (!isSafeHttpsUrl(value)) return '';
  return stripUrlForSharing(value.trim());
}

/**
 * Escapes a value for safe CSV export and neutralizes spreadsheet formula injection.
 */
export function csvEscapeCell(value) {
  const str = sanitizePlainLine(value === null || value === undefined ? '' : String(value), 2000);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}
