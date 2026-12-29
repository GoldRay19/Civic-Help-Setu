/**
 * @file privacy.js
 * @description Privacy-by-design detection, redaction, official-URL validation, and
 * CSV formula-injection neutralization for #7308.
 *
 * Reuses repository utilities:
 * - `src/utils/dataMinimization.js`: minimizeForExternal, stripUrlForSharing
 * - `src/utils/safeContent.js`: sanitizePlainText, safeHttpUrl
 * - `src/services/civicServiceOutageDirectoryService.js`: isValidOfficialUrl
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { isValidOfficialUrl } from '../../services/civicServiceOutageDirectoryService.js';

const OTP_SECRET_RE = /\b(otp|one[\s-]?time[\s-]?password|password|passcode|mpin|cvv|pin|secret|token)\s*[:=\-#]?\s*[A-Za-z0-9@#$%!^&*_-]{4,}/gi;
const IFSC_RE = /\b[A-Za-z]{4}0[A-Za-z0-9]{6}\b/g;
const BANK_ACCOUNT_RE = /\b(?:account|acct|a\/c|bank\s*no\.?)\s*[:=\-#]?\s*\d{9,18}\b/gi;
const APP_REF_RE = /\b(?:ACK|APP|REF|ARN|REQ|TRK|CSC)[-/]?\d{4,16}\b/gi;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Za-z]{5}\d{4}[A-Za-z]\b/g;
const MOBILE_RE = /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

export const FORBIDDEN_SENSITIVE_KEY_RE =
  /(password|passcode|otp|mpin|cvv|pin_?code_?secret|aadhaar|aadhar|pan_?no|pan_?number|bank_?account|account_?number|ifsc|biometric|credential|secret|access_?token|auth_?token|passport_?no|voter_?id_?no|uploaded_?file)/i;

export const PRIVACY_WARNING =
  'Do not enter passwords, OTPs, Aadhaar/PAN/passport numbers, bank details, full phone numbers, emails, or personal ID scans. Civic Help Setu stores notes only in your browser and redacts sensitive patterns automatically.';

/**
 * Redacts personal data, credentials, and application/receipt reference IDs from plain text.
 *
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, redactionCount: number, redactions: string[] }}
 */
export function redactText(value, { max = 1200, multiline = true } = {}) {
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
  apply(APP_REF_RE, 'application_ref', '[REDACTED_REF]');
  apply(AADHAAR_RE, 'aadhaar_like', '[REDACTED_ID]');
  apply(PAN_RE, 'pan_like', '[REDACTED_PAN]');
  apply(EMAIL_RE, 'email', '[REDACTED_EMAIL]');
  apply(MOBILE_RE, 'phone', '[REDACTED_PHONE]');

  const minimized = minimizeForExternal(text);
  return {
    text: minimized.trim().slice(0, max),
    redactionCount: redactions.length,
    redactions: [...new Set(redactions)],
  };
}

/**
 * Scans an object tree for forbidden sensitive keys or unredacted sensitive patterns.
 */
export function detectSensitiveData(input, path = '') {
  const findings = [];

  const walk = (node, currentPath, depth) => {
    if (depth > 6 || node === null || node === undefined) return;
    if (typeof node === 'string') {
      const res = redactText(node, { max: 4000 });
      if (res.redactionCount > 0) {
        findings.push(
          `${currentPath || 'field'} contains potential sensitive data (${res.redactions.join(', ')}).`
        );
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${currentPath}[${idx}]`, depth + 1));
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
          findings.push(`Field "${nextPath}" is not permitted because it collects sensitive personal data or credentials.`);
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
 * Sanitizes values recursively for audit logs or exported payloads.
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
 * Returns a safe, official HTTPS government URL stripped of query/fragment tracking,
 * or `''` if unsafe or non-official.
 */
export function safeOfficialUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe || !isValidOfficialUrl(safe)) return '';
  return stripUrlForSharing(safe) || safe;
}

/**
 * Neutralizes spreadsheet formula injection (OWASP CSV injection) and wraps cell safely.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const redacted = redactText(raw, { max: 1000, multiline: false }).text;
  const neutralized = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export { isValidOfficialUrl, safeHttpUrl };
