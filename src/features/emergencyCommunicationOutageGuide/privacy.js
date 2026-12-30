/**
 * @file privacy.js
 * @description Data-minimization, redaction, official-URL validation, and CSV safety
 * helpers for the Emergency Communication Outage & Alternate Channel Guide (#8059).
 *
 * Reuses repository utilities without duplicating them:
 * - src/utils/dataMinimization.js (minimizeForExternal, stripUrlForSharing)
 * - src/utils/safeContent.js (safeHttpUrl, sanitizePlainText)
 * - src/services/civicServiceOutageDirectoryService.js (isValidOfficialUrl)
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { isValidOfficialUrl } from '../../services/civicServiceOutageDirectoryService.js';

/**
 * Additional statutory disaster-management domains already grounded in this
 * repository that do not end in .gov.in / .nic.in / .org.in.
 */
export const EXTRA_STATUTORY_HOSTS = Object.freeze(['osdma.org', 'www.osdma.org']);

const OTP_SECRET_RE =
  /\b(otp|one[\s-]?time[\s-]?password|password|passcode|mpin|cvv|pin|secret|token|bearer)\s*[:=\-#]?\s*[A-Za-z0-9@#$%!^&*._-]{4,}/gi;
const IFSC_RE = /\b[A-Za-z]{4}0[A-Za-z0-9]{6}\b/g;
const BANK_ACCOUNT_RE = /\b(?:account|acct|a\/c|bank\s*no\.?)\s*[:=\-#]?\s*\d{9,18}\b/gi;
const CASE_REF_RE = /\b(?:ACK|APP|REF|ARN|REQ|TRK|FIR|DDMA|SEOC|DEOC)[-/]?\d{4,16}\b/gi;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Za-z]{5}\d{4}[A-Za-z]\b/g;
const MOBILE_RE = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const COORDS_RE = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g;

export const FORBIDDEN_SENSITIVE_KEY_RE =
  /(password|passcode|otp|mpin|cvv|aadhaar|aadhar|pan_?no|pan_?number|bank_?account|account_?number|ifsc|biometric|credential|secret|access_?token|auth_?token|passport_?no|voter_?id|medical|home_?address|gps|latitude|longitude)/i;

export const PRIVACY_NOTICE =
  'Do not enter personal names, private phone numbers, home addresses, Aadhaar/PAN/ID numbers, bank details, medical info, OTPs, or credentials. Notes stay in your browser only and sensitive patterns are redacted automatically.';

/**
 * Redacts personal identifiers, credentials, coordinates, and reference numbers
 * from plain text after stripping HTML tags and control characters.
 *
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, redactionCount: number, redactions: string[] }}
 */
export function redactText(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return { text: '', redactionCount: 0, redactions: [] };

  let text = cleaned;
  const redactions = [];

  const apply = (regex, label, replacer) => {
    regex.lastIndex = 0;
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      for (let i = 0; i < matches.length; i += 1) redactions.push(label);
      text = text.replace(regex, replacer);
    }
  };

  apply(OTP_SECRET_RE, 'credential_or_otp', (_m, key) => `${key}: [REDACTED_CREDENTIAL]`);
  apply(BANK_ACCOUNT_RE, 'bank_account', '[REDACTED_BANK_ACCOUNT]');
  apply(IFSC_RE, 'ifsc', '[REDACTED_IFSC]');
  apply(CASE_REF_RE, 'reference_code', '[REDACTED_REF]');
  apply(EMAIL_RE, 'email', '[REDACTED_EMAIL]');
  apply(MOBILE_RE, 'phone', '[REDACTED_PHONE]');
  apply(AADHAAR_RE, 'aadhaar_like', '[REDACTED_ID]');
  apply(PAN_RE, 'pan_like', '[REDACTED_PAN]');
  apply(COORDS_RE, 'coordinates', '[REDACTED_LOCATION]');

  const minimized = minimizeForExternal(text);
  return {
    text: minimized.trim().slice(0, max),
    redactionCount: redactions.length,
    redactions: [...new Set(redactions)],
  };
}

/**
 * Checks an object tree for forbidden sensitive field names or unredacted PII patterns.
 */
export function detectSensitiveData(input, path = '') {
  const findings = [];

  const walk = (node, currentPath, depth) => {
    if (depth > 6 || node === null || node === undefined) return;
    if (typeof node === 'string') {
      const result = redactText(node, { max: 4000 });
      if (result.redactionCount > 0) {
        findings.push(
          `${currentPath || 'field'} contains potential personal or sensitive data (${result.redactions.join(', ')}).`
        );
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${currentPath}[${index}]`, depth + 1));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, val] of Object.entries(node)) {
        const nextPath = currentPath ? `${currentPath}.${key}` : key;
        if (
          FORBIDDEN_SENSITIVE_KEY_RE.test(key) &&
          val !== undefined &&
          val !== null &&
          String(val).trim() !== ''
        ) {
          findings.push(
            `Field "${nextPath}" is disallowed because it collects sensitive personal data or credentials.`
          );
          continue;
        }
        walk(val, nextPath, depth + 1);
      }
    }
  };

  walk(input, path, 0);
  return { hasViolation: findings.length > 0, findings: [...new Set(findings)] };
}

/**
 * Recursively redacts values prior to appending them to the local audit log.
 */
export function sanitizeForAuditLog(value, depth = 0) {
  if (depth > 5) return '[TRUNCATED]';
  if (typeof value === 'string') {
    return redactText(value, { max: 500, multiline: false }).text;
  }
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeForAuditLog(item, depth + 1));
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = FORBIDDEN_SENSITIVE_KEY_RE.test(key)
      ? '[REDACTED_FIELD]'
      : sanitizeForAuditLog(val, depth + 1);
  }
  return out;
}

/**
 * Returns true if the URL is an HTTPS link on an approved government/statutory host
 * with no embedded credentials, query string, or fragment.
 */
export function isCleanOfficialSourceUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.search || parsed.hash) return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'gov.in' || host === 'nic.in' || host === 'gov' || host === 'org.in') {
      return false;
    }
    return isValidOfficialUrl(safe) || EXTRA_STATUTORY_HOSTS.includes(host);
  } catch {
    return false;
  }
}

/**
 * Returns a normalized HTTPS official URL stripped of query/fragment tracking,
 * or empty string if unsafe or non-official.
 */
export function safeOfficialUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return '';
    const stripped = stripUrlForSharing(safe);
    return isCleanOfficialSourceUrl(stripped) ? stripped : '';
  } catch {
    return '';
  }
}

/**
 * Neutralizes spreadsheet formula injection (OWASP CSV injection) and redacts PII.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const redacted = redactText(raw, { max: 1000, multiline: false }).text;
  const neutralized = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export { safeHttpUrl, sanitizePlainText };
