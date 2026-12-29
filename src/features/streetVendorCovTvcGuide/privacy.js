/**
 * @file privacy.js
 * @description Privacy-minimization, redaction, safe URL validation, and export
 * escaping helpers for Street Vendor CoV & TVC Guide (#7297).
 *
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js so nothing is re-invented insecurely.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_VENDOR_REDACTION_PATTERNS = [
  // Certificate of Vending / TVC survey / LoR / PM SVANidhi reference tokens (must include a digit or separator)
  [/\b(?:COV|TVC|SVD|SVAN|LOR|SURV|APP|CLM|OBJ|RTI|MCD|PMC|BBMP|BMC|GCC)(?:[-/][A-Z0-9-]{3,}|\s?(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,})\b/gi, '[REDACTED_VENDOR_REF]'],
  // One-time passwords
  [/\b(?:otp|one[\s-]?time[\s-]?password)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (word@bank)
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 digits)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Stall / Shop / House / Flat identifiers
  [/\b(?:stall|shop|house|flat|h\.no\.?|door)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // Indian vehicle registration plates (e.g., DL01AB1234, MH 12 AB 1234)
  [/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g, '[REDACTED_VEHICLE]'],
];

const OFFICIAL_GOV_SUFFIXES = ['.gov.in', '.nic.in'];

/**
 * Sanitizes text as plain text (stripping HTML/tags/control chars).
 */
export function sanitizePlainLine(value, max = 500) {
  return sanitizePlainText(value, { max, multiline: false });
}

/**
 * Sanitizes multiline notes safely.
 */
export function sanitizePlainBlock(value, max = 1600) {
  return sanitizePlainText(value, { max, multiline: true });
}

/**
 * Redacts personal data, secrets, OTPs, UPI/IFSC/bank info, and vendor reference IDs.
 */
export function redactSensitiveText(value, max = 1600) {
  const cleaned = sanitizePlainBlock(value, max);
  if (!cleaned) {
    return { sanitized: '', redactionCount: 0 };
  }
  const baseRedacted = minimizeForExternal(cleaned);
  let out = baseRedacted;
  let redactionCount = baseRedacted === cleaned ? 0 : 1;

  for (const [pattern, replacement] of EXTRA_VENDOR_REDACTION_PATTERNS) {
    const next = out.replace(pattern, () => {
      redactionCount += 1;
      return replacement;
    });
    out = next;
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
 * Checks whether a URL is HTTPS on an official Indian government domain (.gov.in or .nic.in).
 */
export function isOfficialGovUrl(value) {
  if (!isSafeHttpsUrl(value)) return false;
  try {
    const host = new URL(value.trim()).hostname.toLowerCase();
    return OFFICIAL_GOV_SUFFIXES.some((suffix) => host.endsWith(suffix));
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
 * Escapes a single cell for CSV export, neutralizing spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safeText = sanitizePlainText(raw, { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(safeText) ? `'${safeText}` : safeText;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Masks a reference label so only its trailing 4 characters stay visible.
 */
export function maskShortRef(value) {
  const clean = sanitizePlainLine(value, 64).replace(/\s+/g, '');
  if (!clean) return 'UNASSIGNED';
  if (clean.length <= 4) return `XXXX-${clean}`;
  return `XXXX-${clean.slice(-4).toUpperCase()}`;
}

/**
 * Safely sanitizes an anchor href; only returns official HTTPS URLs.
 */
export function safeOfficialLinkHref(value) {
  return isOfficialGovUrl(value) ? value.trim() : '';
}
