/**
 * @file privacy.js
 * @description Data-minimization and URL-safety helpers for the Railway
 * Disruption & Stranded Passenger Support Navigator (#8037).
 *
 * Reuses shared Civic Help Setu helpers (`dataMinimization.js` and
 * `safeContent.js`) and adds rail-specific reference masking (PNR, UTS/PRS
 * ticket numbers, TDR/RailMadad complaint IDs, and OTP/UPI patterns).
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const RAIL_REFERENCE_PATTERNS = [
  // 10-digit PNR number (standalone or labeled)
  [/\b(?:PNR\s*[:#-]?\s*)?\d{3}[-\s]?\d{7}\b/gi, '[REDACTED_PNR]'],
  [/\bPNR\s*[:#-]?\s*[A-Z0-9-]{6,14}\b/gi, '[REDACTED_PNR]'],
  // TDR / RailMadad / PRS / UTS / Refund reference IDs
  [
    /\b(?:TDR|RM|RAILMADAD|UTS|PRS|REFUND|GRV|CPGRAMS)[-_/\s]?[A-Z0-9]{4,18}\b/gi,
    '[REDACTED_REF]',
  ],
  // UPI handles and bank-like sequences
  [/\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g, '[REDACTED_HANDLE]'],
  // OTP values
  [/\b(?:OTP|PIN)\s*[:#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
];

const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1']);
const PRIVATE_IP_RE = /^(?:10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;

/**
 * Redacts personal data, secrets, and rail booking/reference IDs from text
 * before saving locally, copying, or exporting offline cards.
 * @param {unknown} raw
 * @param {{ max?: number }} [options]
 * @returns {string}
 */
export function redactPassengerText(raw, { max = 1200 } = {}) {
  const cleaned = sanitizePlainText(raw, { max, multiline: true });
  if (!cleaned) return '';
  let result = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of RAIL_REFERENCE_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Detects whether raw text appears to contain sensitive personal or rail IDs.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function hasSensitivePassengerData(raw) {
  const cleaned = sanitizePlainText(raw, { max: 2000, multiline: true });
  if (!cleaned) return false;
  return redactPassengerText(cleaned, { max: 2000 }) !== cleaned;
}

/**
 * Validates and returns a stripped HTTPS-only official URL (no query/hash,
 * no localhost/private IPs, no non-HTTPS schemes). Returns '' if unsafe.
 * @param {unknown} raw
 * @returns {string}
 */
export function safeOfficialUrl(raw) {
  const checked = safeHttpUrl(raw);
  if (!checked) return '';
  let parsed;
  try {
    parsed = new URL(checked);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'https:') return '';
  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTS.has(host) || PRIVATE_IP_RE.test(host) || host.endsWith('.local')) {
    return '';
  }
  return stripUrlForSharing(parsed.toString());
}

/**
 * Safe tel: link builder for verified numeric helplines only.
 * @param {unknown} value
 * @returns {string}
 */
export function safeHelplineHref(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!/^[0-9+\-\s]{3,16}$/.test(trimmed)) return '';
  return safeTelHref(trimmed);
}
