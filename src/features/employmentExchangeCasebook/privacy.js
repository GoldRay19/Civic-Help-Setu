/**
 * Privacy, data-minimization, redaction, and safe-URL helpers for the
 * Employment Exchange Registration Renewal & Profile Correction Casebook (#6100).
 *
 * Reuses shared platform helpers from src/utils/dataMinimization.js and adds
 * employment-exchange-specific checks (OTP, bank/IFSC/UPI, full ID patterns,
 * formula-safe CSV cells, and strict authoritative HTTPS URL validation).
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';

export const PRIVACY_NOTICE =
  'Do not enter Aadhaar numbers, OTPs, passwords, bank credentials, full account numbers, or copies of identity documents.';

const EXTRA_SENSITIVE_PATTERNS = [
  {
    code: 'otp',
    label: 'One-time password (OTP)',
    regex: /\b(?:otp|one[\s-]?time[\s-]?password)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    code: 'password',
    label: 'Password or PIN',
    regex: /\b(?:pass(?:word|code)?|pin)\s*[:=]\s*["']?[^\s"',;]+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    code: 'ifsc',
    label: 'Bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    code: 'upi',
    label: 'UPI ID',
    regex: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    code: 'bank_account',
    label: 'Possible bank account or full numeric ID',
    regex: /\b\d{11,18}\b/g,
    replacement: '[REDACTED_ACCOUNT_OR_ID]',
  },
  {
    code: 'aadhaar_grouped',
    label: 'Possible Aadhaar number',
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    code: 'pan',
    label: 'Possible PAN number',
    regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    code: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    code: 'phone',
    label: 'Mobile number',
    regex: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    code: 'epic',
    label: 'Possible Voter ID (EPIC)',
    regex: /\b[A-Z]{3}[0-9]{7}\b/gi,
    replacement: '[REDACTED_ID]',
  },
];

const OFFICIAL_DOMAIN_SUFFIXES = [
  '.gov.in',
  '.nic.in',
  '.gov',
  '.ac.in',
  '.edu.in',
];

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Strip angle brackets and collapse excessive whitespace for safe plain text.
 */
export function sanitizePlainText(value, maxLength = 500) {
  const cleaned = String(value ?? '')
    .replace(/[<>]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
  return maxLength > 0 ? cleaned.slice(0, maxLength) : cleaned;
}

/**
 * Detect potential sensitive personal data or credentials without storing
 * or echoing the matched secret value.
 */
export function detectSensitiveData(text) {
  const input = String(text ?? '');
  if (!input) return [];

  const findings = [];
  const seen = new Set();

  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(input) && !seen.has(rule.code)) {
      seen.add(rule.code);
      findings.push({
        code: rule.code,
        label: rule.label,
      });
    }
  }

  return findings;
}

/**
 * Redact secrets, personal identifiers, OTPs, bank credentials, and full IDs
 * from text destined for logs, localStorage drafts, or exports.
 */
export function redactCasebookText(text) {
  if (text === null || text === undefined) return '';
  let out = String(text);

  // Redact employment-exchange-specific patterns first so OTP/IFSC/UPI labels are clear.
  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    out = out.replace(matcher, rule.replacement);
  }

  // Run shared repository data-minimization redactors as a second layer.
  out = minimizeForExternal(out);
  return out;
}

/**
 * Mask a registration or acknowledgement reference so only its trailing
 * characters remain visible in logs and exports.
 */
export function maskReference(value) {
  const cleaned = sanitizePlainText(value, 60).replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return 'XXXX';
  const tail = cleaned.slice(-4);
  return `XXXX-${tail}`;
}

/**
 * Deeply redact string values in a plain object or array (used for audit logs
 * and exports so sensitive entries never leak into persisted or copied data).
 */
export function redactStructuredData(value) {
  if (typeof value === 'string') return redactCasebookText(value);
  if (Array.isArray(value)) return value.map(redactStructuredData);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = redactStructuredData(entry);
    }
    return out;
  }
  return value;
}

/**
 * Validate whether a URL is a safe HTTPS URL on an official government domain.
 */
export function validateSourceUrl(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { valid: false, isOfficialDomain: false, normalizedUrl: '', reason: 'Source URL is required.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, isOfficialDomain: false, normalizedUrl: '', reason: 'Source URL must be a valid URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      isOfficialDomain: false,
      normalizedUrl: '',
      reason: 'Source URL must use HTTPS.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isOfficialDomain = OFFICIAL_DOMAIN_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) || host === suffix.slice(1),
  );

  return {
    valid: true,
    isOfficialDomain,
    hostname: host,
    normalizedUrl: stripUrlForSharing(parsed.href) || parsed.href,
    reason: isOfficialDomain
      ? ''
      : 'URL is valid HTTPS, but not on a recognized .gov.in / .nic.in domain. Verify authority independently.',
  };
}

/**
 * Prevent spreadsheet formula injection when exporting CSV cells.
 */
export function safeCsvCell(value) {
  const redacted = redactCasebookText(value).replace(/\r?\n/g, ' ');
  const neutralized = CSV_FORMULA_PREFIX.test(redacted) ? `'${redacted}` : redacted;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export { redactPersonalData, redactSecrets, minimizeForExternal, stripUrlForSharing };
