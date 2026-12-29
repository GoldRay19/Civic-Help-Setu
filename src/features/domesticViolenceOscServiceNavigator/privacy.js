/**
 * @file privacy.js
 * @description Privacy-by-design safeguards for Issue #7291:
 * - Blocks sensitive narrative, upload, credential, and identity keys.
 * - Reuses shared dataMinimization.js and safeContent.js helpers.
 * - Redacts PII before any optional local save or export.
 * - Enforces strict official HTTPS .gov.in / .nic.in allowlisting.
 * - Validates safe Quick-Exit redirect URLs.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

export const DEFAULT_QUICK_EXIT_URL = 'https://www.google.com/';

export const ALLOWED_QUICK_EXIT_HOSTS = Object.freeze([
  'www.google.com',
  'www.wikipedia.org',
  'mausam.imd.gov.in',
  'www.accuweather.com',
]);

export const DISALLOWED_SENSITIVE_KEYS = Object.freeze([
  'incidentnarrative',
  'casenarrative',
  'story',
  'abusername',
  'respondentname',
  'survivorname',
  'victimname',
  'fullname',
  'homeaddress',
  'shelteraddress',
  'streetaddress',
  'gps',
  'latitude',
  'longitude',
  'coordinates',
  'aadhaar',
  'pan',
  'passport',
  'epic',
  'voterid',
  'phone',
  'mobile',
  'email',
  'firnumber',
  'cnrnumber',
  'casenumber',
  'medicalrecord',
  'injuryphoto',
  'evidencefile',
  'upload',
  'file',
  'attachment',
  'password',
  'passcode',
  'otp',
  'pin',
  'token',
  'secret',
  'bankaccount',
  'ifsc',
  'upi',
]);

const EXTRA_PII_PATTERNS = [
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi, '[REDACTED_UPI]'],
  [/\b(?:acct|account|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  [/\b(?:FIR|CNR|CASE|DIR)\s*(?:no\.?|number|#|:|-)?\s*[A-Z0-9/-]{4,}\b/gi, '[REDACTED_CASE_REF]'],
  [/\b(?:otp|pin|passcode|password)\s*(?:is|:|=)\s*[A-Za-z0-9!@#$%^&*_-]{3,}\b/gi, '[REDACTED_SECRET]'],
  [/\b(?:name|survivor|respondent|abuser|address|location)\s*[:=]\s*[^\n,;]{2,}/gi, '[REDACTED_IDENTITY]'],
];

const NARRATIVE_RISK_PATTERNS = [
  /\b(?:he|she|husband|partner|in-laws?|father|brother)\s+(?:hit|beat|slapped|threatened|locked|pushed|hurt|choked|abused)\b/i,
  /\b(?:yesterday|last night|tonight)\s+(?:at|around)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/i,
];

/**
 * Redacts personal identifiers, financial handles, case references, and secrets.
 * @param {unknown} value
 * @param {{ max?: number }} [options]
 * @returns {string}
 */
export function redactSensitiveText(value, { max = 500 } = {}) {
  let clean = sanitizePlainText(value, { max, multiline: true });
  if (!clean) return '';
  clean = redactSecrets(clean);
  clean = redactPersonalData(clean);
  for (const [pattern, replacement] of EXTRA_PII_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean.slice(0, max);
}

/**
 * Detects sensitive identifiers or narrative disclosures WITHOUT echoing raw text.
 * @param {unknown} value
 * @returns {{ flagged: boolean, categories: string[] }}
 */
export function detectSensitiveContent(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { flagged: false, categories: [] };
  }
  const text = value.trim();
  const categories = [];

  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(text)) categories.push('email');
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(text)) categories.push('phone');
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) categories.push('aadhaar_like');
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(text)) categories.push('pan_like');
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(text)) categories.push('ifsc');
  if (/\b(?:FIR|CNR|CASE|DIR)\s*(?:no\.?|number|#|:|-)?\s*[A-Z0-9/-]{4,}\b/i.test(text)) categories.push('case_ref');
  if (/\b(?:otp|pin|passcode|password)\s*(?:is|:|=)\s*[A-Za-z0-9!@#$%^&*_-]{3,}\b/i.test(text)) categories.push('credential');
  if (/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(text)) categories.push('coordinates');
  if (NARRATIVE_RISK_PATTERNS.some((re) => re.test(text))) categories.push('possible_narrative');
  if (/\b(?:name|survivor|respondent|abuser|address)\s*[:=]\s*[^\n,;]{2,}/i.test(text)) categories.push('identity_label');

  return { flagged: categories.length > 0, categories };
}

/**
 * Strips disallowed sensitive keys recursively from any plain object before save/export.
 * @param {unknown} input
 * @param {number} [depth]
 * @returns {unknown}
 */
export function stripDisallowedKeys(input, depth = 0) {
  if (depth > 5) return null;
  if (Array.isArray(input)) {
    return input.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  if (input === null || typeof input !== 'object') {
    return typeof input === 'string' ? redactSensitiveText(input) : input;
  }
  const blockedSet = new Set(DISALLOWED_SENSITIVE_KEYS);
  const out = {};
  for (const [key, val] of Object.entries(input)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (blockedSet.has(normalizedKey)) continue;
    out[key] = stripDisallowedKeys(val, depth + 1);
  }
  return out;
}

/**
 * Verifies an official government/statutory portal URL uses strict HTTPS and
 * belongs to a `.gov.in` or `.nic.in` domain (with zero embedded credentials).
 * @param {unknown} rawUrl
 * @returns {{ valid: boolean, status: 'verified' | 'insecure_http' | 'unlisted_host' | 'invalid_url' | 'unavailable', url: string, host: string }}
 */
export function validateOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, status: 'unavailable', url: '', host: '' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, status: 'invalid_url', url: '', host: '' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, status: 'invalid_url', url: '', host: '' };
  }

  if (parsed.protocol === 'http:') {
    return { valid: false, status: 'insecure_http', url: '', host: parsed.hostname.toLowerCase() };
  }

  const safe = safeHttpUrl(rawUrl);
  if (!safe || parsed.protocol !== 'https:') {
    return { valid: false, status: 'invalid_url', url: '', host: '' };
  }

  const host = parsed.hostname.toLowerCase();
  const isOfficialDomain = host.endsWith('.gov.in') || host.endsWith('.nic.in');
  if (!isOfficialDomain) {
    return { valid: false, status: 'unlisted_host', url: '', host };
  }

  return { valid: true, status: 'verified', url: safe, host };
}

/**
 * Returns a clean HTTPS official link URL (stripping tracking query/hash params) or ''.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function safeOfficialHref(rawUrl) {
  const result = validateOfficialGovUrl(rawUrl);
  if (!result.valid) return '';
  return stripUrlForSharing(result.url) || result.url;
}

/**
 * Returns a safe `tel:` href for numeric emergency helplines, or ''.
 * @param {unknown} number
 * @returns {string}
 */
export function safeHelplineHref(number) {
  return safeTelHref(typeof number === 'number' ? String(number) : number);
}

/**
 * Resolves a safe Quick-Exit destination URL restricted to neutral HTTPS hosts.
 * @param {unknown} candidate
 * @returns {string}
 */
export function getSafeQuickExitUrl(candidate) {
  const safe = safeHttpUrl(candidate);
  if (!safe) return DEFAULT_QUICK_EXIT_URL;
  try {
    const parsed = new URL(safe);
    if (
      parsed.protocol === 'https:' &&
      ALLOWED_QUICK_EXIT_HOSTS.includes(parsed.hostname.toLowerCase())
    ) {
      return `${parsed.origin}/`;
    }
  } catch {
    return DEFAULT_QUICK_EXIT_URL;
  }
  return DEFAULT_QUICK_EXIT_URL;
}
