/**
 * @file privacy.js
 * @description Privacy minimization, official-host allowlisting, redaction, and safe export helpers
 * for the Municipal Building Permit and Completion Certificate Navigator (#7278).
 *
 * Reuses repository-wide helpers from dataMinimization.js and safeContent.js.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'mohua.gov.in',
  'www.tcpo.gov.in',
  'www.bis.gov.in',
  'www.coa.gov.in',
  'rera.mohua.gov.in',
  'rerait.telangana.gov.in',
  'mcdonline.nic.in',
  'dda.gov.in',
  'www.ndmc.gov.in',
  'portal.mcgm.gov.in',
  'autodcr.mcgm.gov.in',
  'mahavastu.maharashtra.gov.in',
  'pmc.gov.in',
  'mbmc.gov.in',
  'tgbpass.telangana.gov.in',
  'www.ghmc.gov.in',
  'bpas.bbmp.gov.in',
  'bbmp.gov.in',
  'ksmart.lsgkerala.gov.in',
  'onlineppa.tn.gov.in',
  'www.cmdachennai.gov.in',
  'enagar.gujarat.gov.in',
  'www.ahmedabadcity.gov.in',
  'www.kmcgov.in',
  'echhawani.gov.in',
  'asi.nic.in',
  'nmanoc.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'jansunwai.up.nic.in',
  'www.indiacode.nic.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_PII_PATTERNS = [
  // UPI handles (e.g. name@okaxis)
  [/\b[a-z0-9._-]{2,}@[a-z]{2,}\b/gi, '[REDACTED_UPI]'],
  // Indian IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // Payment card-like 13-19 digit runs (spaced/dashed or contiguous)
  [/(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g, '[REDACTED_CARD]'],
  // OTP / PIN labels
  [/\b(?:otp|pin|passcode|cvv)\s*[:=#-]?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  // Building permit / sanction / BP / CC / OC / docket / application numbers
  [
    /\b(?:BP|BPA|CC|OC|BCC|BUP|IOD|NOC|APP|DOCKET|FILE|REF|SANCTION|PERMIT)[/-][A-Z0-9][A-Z0-9/-]{3,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Plot / flat / door / survey / khata identifiers when labeled
  [
    /\b(?:plot|flat|unit|door|house|survey|khasra|khata|e-khata|pid|property\s*id|cts)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9][A-Z0-9/-]{1,18}\b/gi,
    '[REDACTED_PROPERTY_ID]',
  ],
  // Labeled private individual names
  [
    /\b(?:owner|applicant|neighbour|neighbor|architect|engineer|builder|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,;\n]|$)/gi,
    '[REDACTED_NAME]',
  ],
  // High-precision GPS coordinates (4+ decimal places)
  [/-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g, '[REDACTED_LOCATION]'],
];

const UPLOAD_KEY_NAMES = new Set([
  'file',
  'files',
  'blob',
  'buffer',
  'base64',
  'dataUrl',
  'dataurl',
  'attachment',
  'attachments',
  'drawingFile',
  'photo',
  'photos',
  'upload',
  'uploads',
  'documentBytes',
]);

const RISKY_PROMISE_PATTERNS = [
  /\bguaranteed?\s+approval\b/i,
  /\bauto(?:matically)?\s+approved\b/i,
  /\bdeemed\s+approved\s+already\b/i,
  /\b100%\s+(?:compliant|safe|approved)\b/i,
  /\bsubmit(?:ted)?\s+on\s+your\s+behalf\b/i,
];

/**
 * Checks whether a hostname matches the strict official government/statutory allowlist.
 * @param {string} hostname
 * @returns {boolean}
 */
export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string') return false;
  return ALLOWED_HOST_SET.has(hostname.trim().toLowerCase());
}

/**
 * Returns a clean, stripped HTTPS URL only if it matches an allowlisted official host
 * and has no credentials, query string, or fragment. Otherwise returns ''.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function safeOfficialUrl(rawUrl) {
  const checked = safeHttpUrl(rawUrl);
  if (!checked) return '';
  try {
    const parsed = new URL(checked);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    if (parsed.search || parsed.hash) return '';
    if (!isAllowedOfficialHost(parsed.hostname)) return '';
    return stripUrlForSharing(parsed.href);
  } catch {
    return '';
  }
}

/**
 * Applies plain-text sanitization plus personal data, secret, and domain-specific redaction.
 * @param {unknown} input
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function redactPermitText(input, { max = 2000, multiline = true } = {}) {
  const clean = sanitizePlainText(input, { max, multiline });
  if (!clean) return '';
  let text = redactSecrets(clean);
  text = redactPersonalData(text);
  for (const [pattern, replacement] of EXTRA_PII_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text.trim().slice(0, max);
}

/**
 * Detects whether text contains unredacted personal identifiers or secrets.
 * @param {unknown} input
 * @returns {boolean}
 */
export function containsSensitiveIdentifier(input) {
  const raw = sanitizePlainText(input, { max: 4000, multiline: true });
  if (!raw) return false;
  return redactPermitText(raw, { max: 4000, multiline: true }) !== raw;
}

/**
 * Flags wording that implies guaranteed approval, deemed approval, or government submission.
 * @param {unknown} input
 * @returns {string[]}
 */
export function findRiskyOutcomePhrases(input) {
  const text = sanitizePlainText(input, { max: 4000, multiline: true });
  if (!text) return [];
  const hits = [];
  for (const pattern of RISKY_PROMISE_PATTERNS) {
    const match = text.match(pattern);
    if (match) hits.push(match[0]);
  }
  return hits;
}

/**
 * Recursively strips any file/upload/binary-bearing keys from objects before persistence/export.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function stripUploadKeys(value, depth = 0) {
  if (depth >= 6 || value === null || value === undefined) {
    return depth >= 6 ? null : value;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUploadKeys(item, depth + 1));
  }
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (UPLOAD_KEY_NAMES.has(key)) continue;
    out[key] = stripUploadKeys(item, depth + 1);
  }
  return out;
}

/**
 * Masks a local reference code so emails, phone numbers, or long numeric IDs are rejected.
 * @param {unknown} input
 * @returns {{ valid: boolean, value: string, reason: string }}
 */
export function validateMaskedReference(input) {
  const raw = sanitizePlainText(input, { max: 48, multiline: false });
  if (!raw) return { valid: true, value: '', reason: '' };
  if (raw.includes('@')) {
    return { valid: false, value: '', reason: 'Do not enter an email address as a local reference.' };
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    return {
      valid: false,
      value: '',
      reason: 'Do not enter full phone, Aadhaar, or 10+ digit official numbers. Use a masked alias like PLAN-2026-XX.',
    };
  }
  if (!/^[A-Za-z0-9 _./*-]{2,32}$/.test(raw)) {
    return {
      valid: false,
      value: '',
      reason: 'Use 2–32 simple letters, digits, hyphens, slashes, or asterisks only.',
    };
  }
  return { valid: true, value: raw.toUpperCase(), reason: '' };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats one CSV cell.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const redacted = redactPermitText(value, { max: 1000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
