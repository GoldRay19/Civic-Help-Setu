/**
 * @file privacy.js
 * @description Privacy-safe PII, private household information, unsafe infrastructure detail
 * detection/redaction, and official host allowlist verification (#6230).
 */

import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;
const HOUSEHOLD_PATTERN =
  /\b(?:flat|apt|apartment|house|door|bungalow|villa|room)\s*(?:no\.?|number|#)?\s*[a-z0-9/-]+\b/gi;
const PRECISE_GPS_PATTERN = /[-+]?\d{1,2}\.\d{5,}\s*,\s*[-+]?\d{1,3}\.\d{5,}/g;
const UNSAFE_INFRA_PATTERN =
  /\b(?:padlock|lock\s+code|panel\s+key|bypass\s+breaker|exposed\s+substation\s+key|master\s+key|feeder\s+password|control\s+box\s+pin|unlocked\s+transformer\s+door)\b/gi;

const DETECTORS = [
  { category: 'email', label: 'email address', pattern: EMAIL_PATTERN },
  { category: 'phone', label: 'phone number', pattern: PHONE_PATTERN },
  { category: 'aadhaar', label: 'ID number', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', label: 'ID number', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', label: 'PAN identifier', pattern: PAN_PATTERN },
  { category: 'credential', label: 'credential or token', pattern: CREDENTIAL_PATTERN },
  { category: 'household_address', label: 'private household address/flat number', pattern: HOUSEHOLD_PATTERN },
  { category: 'precise_gps', label: 'high-precision GPS coordinates', pattern: PRECISE_GPS_PATTERN },
  { category: 'unsafe_infrastructure', label: 'unsafe infrastructure access detail', pattern: UNSAFE_INFRA_PATTERN },
];

/**
 * Inspect text for personal household information, PII, credentials, high-precision GPS,
 * or unsafe infrastructure access details.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[], labels: string[] }}
 */
export function scanPublicReportText(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [], labels: [] };

  const categories = [];
  const labels = [];

  for (const { category, label, pattern } of DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
      if (!labels.includes(label)) labels.push(label);
    }
    pattern.lastIndex = 0;
  }

  return {
    blocked: categories.length > 0,
    categories,
    labels,
  };
}

/**
 * Redact detected sensitive/household/unsafe patterns deterministically for safe preview/export.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactPublicReportText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const applyMask = (regex, category, replacement) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacement === 'function' ? replacement(...args) : replacement;
    });
    regex.lastIndex = 0;
  };

  applyMask(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  applyMask(UNSAFE_INFRA_PATTERN, 'unsafe_infrastructure', '[REDACTED-SAFETY-DETAIL]');
  applyMask(EMAIL_PATTERN, 'email', '[REDACTED-EMAIL]');
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', '[REDACTED-ID]');
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', '[REDACTED-ID]');
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(HOUSEHOLD_PATTERN, 'household_address', '[REDACTED-HOUSEHOLD]');
  applyMask(PRECISE_GPS_PATTERN, 'precise_gps', '[REDACTED-GPS]');
  applyMask(PHONE_PATTERN, 'phone', '[REDACTED-PHONE]');

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Validate that a URL is HTTPS, has no embedded credentials, and belongs to an allowlisted
 * official host for the given local body.
 * @param {string | null | undefined} urlString
 * @param {string} localBodyId
 * @returns {{ valid: boolean, reason: string }}
 */
export function isOfficialSourceUrl(urlString, localBodyId) {
  if (!urlString || typeof urlString !== 'string') {
    return { valid: false, reason: 'No official source URL provided.' };
  }

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return { valid: false, reason: 'Source URL is malformed.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Source URL must use HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'Source URL must not contain embedded credentials.' };
  }

  const allowed = ALLOWED_OFFICIAL_HOSTS[localBodyId];
  if (!allowed || !allowed.includes(parsed.host)) {
    return {
      valid: false,
      reason: `Host "${parsed.host}" is not on the verified official list for "${localBodyId}".`,
    };
  }

  return { valid: true, reason: 'Verified official host.' };
}
