/**
 * @file privacy.js
 * @description Privacy minimisation, allowlisted HTTPS .gov.in/.nic.in URL enforcement,
 * local PII/credential/vessel-ID redaction, control-character scrubbing, and
 * CWE-1236 CSV formula neutralization for the Fisheries Harbour Planner (#7493).
 */

export const ALLOWLISTED_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

export const ALLOWLISTED_EXACT_HOSTS = Object.freeze([
  'dof.gov.in',
  'nfdp.dof.gov.in',
  'pmmsy.dof.gov.in',
  'fishcraft.nic.in',
  'pgportal.gov.in',
  'indiancoastguard.gov.in',
  'fisheries.maharashtra.gov.in',
  'fisheries.tn.gov.in',
  'fisheries.kerala.gov.in',
  'dof.gujarat.gov.in',
  'fisheries.odisha.gov.in',
  'fisheries.ap.gov.in',
  'matsyafed.kerala.gov.in',
  'rtionline.gov.in',
]);

/**
 * Strips ASCII control characters while preserving optional newlines for multiline copy.
 */
export function stripControlChars(input, { keepNewlines = false } = {}) {
  if (typeof input !== 'string') return '';
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 127) continue;
    if (code < 32) {
      if (keepNewlines && (code === 10 || code === 13)) out += input[i];
      else if (code === 9) out += ' ';
      continue;
    }
    out += input[i];
  }
  return out;
}

/**
 * Returns true only for clean HTTPS URLs hosted on official Indian .gov.in / .nic.in domains.
 */
export function isAllowlistedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = stripControlChars(rawUrl).trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host === 'localhost') return false;
    if (ALLOWLISTED_EXACT_HOSTS.includes(host)) return true;
    return ALLOWLISTED_HOST_SUFFIXES.some(
      (suffix) => host.endsWith(suffix) && host.length > suffix.length
    );
  } catch {
    return false;
  }
}

/**
 * Returns a safe HTTPS href for rendering official links, or empty string if rejected.
 */
export function getSafeSourceHref(rawUrl) {
  return isAllowlistedOfficialUrl(rawUrl) ? stripControlChars(rawUrl).trim() : '';
}

/**
 * Allows only numeric emergency/helpline telephone URIs (e.g., 1554, 112, 1800-...).
 */
export function getSafeTelHref(rawPhone) {
  if (typeof rawPhone !== 'string') return '';
  const digits = rawPhone.replace(/[^\d+]/g, '');
  if (!/^\+?\d{3,15}$/.test(digits)) return '';
  return `tel:${digits}`;
}

const REDACTION_RULES = [
  {
    key: 'email',
    token: '[REDACTED-EMAIL]',
    pattern: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  },
  {
    key: 'upi',
    token: '[REDACTED-UPI]',
    pattern: /\b[a-z0-9._-]{2,}@(?:upi|okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm)\b/gi,
  },
  {
    key: 'pan',
    token: '[REDACTED-PAN]',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
  },
  {
    key: 'ifsc',
    token: '[REDACTED-IFSC]',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    key: 'aadhaar',
    token: '[REDACTED-AADHAAR]',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    key: 'vessel_reg',
    token: '[REDACTED-VESSEL-ID]',
    pattern: /\bIND-[A-Z]{2}-\d{1,2}-[A-Z]{2,3}-\d{1,6}\b/gi,
  },
  {
    key: 'phone',
    token: '[REDACTED-PHONE]',
    pattern: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
  },
  {
    key: 'bank_account',
    token: '[REDACTED-ACCOUNT]',
    pattern: /\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{6,18}\b/gi,
  },
  {
    key: 'gps',
    token: '[REDACTED-GPS]',
    pattern: /-?\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/g,
  },
  {
    key: 'credential',
    token: '[REDACTED-SECRET]',
    pattern: /\b(?:otp|pin|password|passcode|token|bearer)\s*[:=#]?\s*[A-Za-z0-9._-]{4,}\b/gi,
  },
  {
    key: 'labeled_name',
    token: '$1 [REDACTED-NAME]',
    pattern:
      /\b(name|owner|skipper|crew|vendor|worker|beneficiary|officer|contact)\s*:\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
  },
];

/**
 * Redacts personal data, credentials, GPS coordinates, and full vessel IDs locally.
 */
export function redactSensitiveText(input, { keepNewlines = true } = {}) {
  let text = stripControlChars(typeof input === 'string' ? input : '', { keepNewlines });
  const redactions = [];

  for (const rule of REDACTION_RULES) {
    let matched = false;
    text = text.replace(rule.pattern, (...args) => {
      matched = true;
      if (rule.key === 'labeled_name') {
        return `${args[1]}: [REDACTED-NAME]`;
      }
      return rule.token;
    });
    if (matched) redactions.push(rule.key);
  }

  return { text: text.trim(), redactions };
}

/**
 * Neutralizes CSV spreadsheet formula injection prefixes (CWE-1236) and quotes safely.
 */
export function escapeCsvCell(value) {
  let str = stripControlChars(value === null || value === undefined ? '' : String(value));
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}

/**
 * Masks any unexpected long digit sequence in a reference code before display/export.
 */
export function maskReferenceCode(rawRef) {
  const cleaned = stripControlChars(typeof rawRef === 'string' ? rawRef : '').trim().toUpperCase();
  if (!cleaned) return '';
  return cleaned.replace(/\d{4,}/g, (match) => `***${match.slice(-2)}`);
}
