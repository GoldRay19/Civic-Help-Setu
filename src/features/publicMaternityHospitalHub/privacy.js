/**
 * @file privacy.js
 * @description URL allowlisting, phone link sanitization, sensitive-identifier
 * detection/redaction, and unsupported-guarantee checks for Issue #7862.
 */

import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';

const SENSITIVE_RULES = Object.freeze([
  {
    label: 'ABHA-like 14-digit health ID',
    regex: /\b\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ABHA]',
  },
  {
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    label: 'Indian mobile number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    label: 'Hospital / patient record identifier (UHID / MRN / RCH / IP No)',
    regex: /\b(?:uhid|mrn|rch(?:\s*id)?|ip\s*no\.?|patient\s*id|picme(?:\s*id)?)\s*(?::|#|=)?\s*[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED-HEALTH-ID]',
  },
  {
    label: 'OTP / password / credential token',
    regex: /\b(?:otp|password|passcode|pin|secret|token)\s*(?:is|:|=)?\s*[A-Za-z0-9!@#$%^&*_-]{4,}\b/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
]);

const UNSUPPORTED_GUARANTEE_RULES = Object.freeze([
  {
    reason:
      'Avoid claiming guaranteed beds, slots, or admissions; public hospitals confirm availability directly.',
    regex:
      /\b(?:guarantee(?:d|s)?\s+(?:a\s+)?(?:maternity\s+)?(?:bed|slot|appointment|admission|c[\s-]?section|blood|ambulance)|100%\s+(?:guaranteed|confirmed)\s+(?:bed|slot|appointment|admission))\b/i,
  },
  {
    reason:
      'Avoid claiming Civic Help Setu books appointments, verifies live beds, or provides medical clearance.',
    regex:
      /\bcivic\s*help\s*setu\s+(?:books|reserves|confirms|guarantees|diagnoses|approves)\b/i,
  },
  {
    reason:
      'Avoid claiming universal free/24x7 availability at every facility without confirming locally.',
    regex:
      /\bevery\s+(?:hospital|phc|chc|clinic)\s+(?:always\s+)?has\s+(?:24\/7|free)\s+(?:blood|c[\s-]?section|icu|beds?)\b/i,
  },
]);

/**
 * Ensures links use HTTPS, contain no embedded credentials, and resolve to an
 * allowlisted official host (or subdomain of one).
 * @param {string | null | undefined} url
 * @returns {boolean}
 */
export function isSafeOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_OFFICIAL_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

/**
 * Sanitizes a helpline number into a safe `tel:` href containing digits/plus only.
 * @param {string | null | undefined} number
 * @returns {string}
 */
export function sanitizeTelHref(number) {
  if (typeof number !== 'string') return '';
  const cleaned = number.replace(/[^\d+]/g, '');
  if (!cleaned || !/^\+?\d{3,15}$/.test(cleaned)) return '';
  return `tel:${cleaned}`;
}

/**
 * Detects potentially sensitive personal or clinical identifiers in free-text notes.
 * Returns matched rule labels without echoing raw values.
 * @param {string | null | undefined} text
 * @returns {string[]}
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(text)) {
      findings.push(rule.label);
    }
  }
  return findings;
}

/**
 * Redacts potentially sensitive personal/clinical identifiers from free-text notes.
 * @param {string | null | undefined} text
 * @returns {string}
 */
export function redactSensitiveData(text) {
  if (typeof text !== 'string' || !text) return '';
  let scrubbed = text;
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    scrubbed = scrubbed.replace(matcher, rule.replacement);
  }
  return scrubbed;
}

/**
 * Detects phrasing that makes unsupported guarantees about beds, slots, or app authority.
 * @param {string | null | undefined} text
 * @returns {string[]}
 */
export function detectUnsupportedGuarantees(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  return UNSUPPORTED_GUARANTEE_RULES.filter((rule) => rule.regex.test(text)).map(
    (rule) => rule.reason,
  );
}
