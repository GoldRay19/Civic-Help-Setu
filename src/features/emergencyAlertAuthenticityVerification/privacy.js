/**
 * @file privacy.js
 * @description Data-minimization, redaction, URL safety, defanging, and
 * deterministic fingerprinting helpers for the Emergency Public Alert
 * Authenticity & Misinformation Verification Centre (#8031).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  [/\b(?:DDMA|SDMA|NDMA|CAP|NTC|ALT|CORR|REF|ACK|GRV|TKT|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  [/(?<![A-Za-z0-9-])\d{10,18}(?![A-Za-z0-9-])/g, '[REDACTED_NUMBER]'],
];

const URL_IN_TEXT_RE =
  /(?:(?:https?|javascript|data|vbscript|file|ftp):[^\s<>"')]+|www\.[^\s<>"')]+|\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|is\.gd|cutt\.ly|shorturl\.at|ow\.ly|tiny\.cc|wa\.me)\/[^\s<>"')]*)/gi;

/**
 * Strips HTML markup, control characters, credentials, personal identifiers,
 * OTP/PIN codes, coordinates, and reference IDs from user-entered text before
 * storing locally, displaying in summaries, or exporting plain-text briefs.
 */
export function redactUserText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Reports whether redaction changed user input so the UI can clearly tell the
 * person that sensitive data was stripped before local storage.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  const tokens = redacted.match(/\[REDACTED_[A-Z_]+\]/g) || [];
  return {
    changed: redacted !== raw,
    redacted,
    redactionCount: tokens.length,
  };
}

/**
 * Returns a validated http(s) URL stripped of query string and fragment, or ''.
 */
export function safeOfficialSourceUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Defangs a raw URL string so suspicious or forged links cannot be clicked or
 * auto-linked by chat/email clients or plain-text viewers.
 */
export function defangUrlForDisplay(rawUrl = '') {
  const cleaned = sanitizePlainText(String(rawUrl ?? ''), { max: 500, multiline: false });
  if (!cleaned) return '';
  return cleaned
    .replace(/^https:\/\//i, 'hxxps[://]')
    .replace(/^http:\/\//i, 'hxxp[://]')
    .replace(/^(javascript|data|vbscript|file|ftp):/i, '$1[:]')
    .replace(/@/g, '[at]')
    .replace(/\./g, '[.]');
}

/**
 * Extracts URL-like tokens from pasted message text so the verifier can inspect
 * embedded links even when the user leaves the dedicated URL field blank.
 */
export function extractUrlsFromText(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const matches = text.slice(0, 4000).match(URL_IN_TEXT_RE) || [];
  const unique = [];
  const seen = new Set();
  for (const match of matches) {
    const trimmed = match.replace(/[.,;:!?]+$/, '');
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      unique.push(trimmed);
    }
    if (unique.length >= 10) break;
  }
  return unique;
}

/**
 * Computes a deterministic 8-hex-character non-cryptographic FNV-1a fingerprint
 * for local report IDs, checksums, and exact-match deduplication keys.
 */
export function computeFingerprint(payload = '') {
  const text = String(payload ?? '');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
