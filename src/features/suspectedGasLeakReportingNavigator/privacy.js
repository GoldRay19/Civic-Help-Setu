/**
 * @file privacy.js
 * @description Data minimization, official host allowlisting, safe link/dialer
 * sanitization, reference masking, and formula-injection guards for Issue #8034.
 * Reuses shared utilities from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = new Set([
  '112.gov.in',
  'www.pmuy.gov.in',
  'pmuy.gov.in',
  'iocl.com',
  'www.iocl.com',
  'www.pngrb.gov.in',
  'pngrb.gov.in',
  'peso.gov.in',
  'www.peso.gov.in',
  'www.ndma.gov.in',
  'ndma.gov.in',
  'dgfscdhg.gov.in',
  'www.dgfscdhg.gov.in',
  'cbud.gov.in',
  'www.cbud.gov.in',
  'consumerhelpline.gov.in',
  'www.consumerhelpline.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'www.iglonline.net',
  'iglonline.net',
  'www.mahanagargas.com',
  'mahanagargas.com',
  'www.mngl.in',
  'mngl.in',
  'www.gujaratgas.com',
  'gujaratgas.com',
  'www.adanitotalgas.in',
  'adanitotalgas.in',
]);

/**
 * Trusted public helpline numbers that must remain readable inside redacted
 * drafts and summaries instead of being masked as personal phone numbers.
 */
export const TRUSTED_PUBLIC_HELPLINES = Object.freeze([
  '1800-266-9944',
  '1800 266 2696',
  '1800-102-5109',
  '1800-123-6000',
  '1800-103-5001',
  '079-47545252',
  '079-69221100',
  '9011 676767',
  '155216',
  '1906',
  '1915',
  '112',
  '101',
  '108',
]);

const DOMAIN_SENSITIVE_PATTERNS = Object.freeze([
  // OTP / PIN / verification codes
  [/\b(?:otp|pin|passcode|cvv|mpin)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_SECRET]'],
  // UPI handles (name@bank)
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi, '[REDACTED_UPI]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // 16-digit Aadhaar VID-like numbers
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_VID]'],
  // Labeled LPG/PNG consumer, BP, CA, meter, docket, FIR, policy, or account IDs
  [
    /\b(?:consumer\s*(?:id|no|number)|lpg\s*id|bp\s*(?:no|number)|ca\s*(?:no|number)|meter\s*(?:no|number)|docket\s*(?:no|number)|complaint\s*(?:id|no|number)|account\s*(?:no|number)|fir\s*(?:no|number)|policy\s*(?:no|number))\s*[:=#-]?\s*[A-Z0-9/-]{4,24}\b/gi,
    '[REDACTED_REF]',
  ],
  // Labeled personal names
  [/\b(?:name|caller|complainant|owner|tenant|resident)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,45}(?=[,;\n]|$)/gi, '[REDACTED_NAME]'],
  // Street/flat/house address hints
  [/\b(?:flat|house|plot|apt|apartment|door|ward|h\.?no\.?)\s*(?:no\.?|#|:)?\s*[A-Za-z0-9/-]{1,18}(?:\s*,\s*[A-Za-z0-9 .'-]{2,35})?/gi, '[REDACTED_ADDRESS]'],
  // Remaining 9–18 digit numbers (account / landline / customer IDs)
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
]);

/**
 * Validates that a URL uses credential-free HTTPS and points to an allowlisted
 * official government, regulator, or authorized CGD utility host.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function safeOfficialUrl(rawUrl) {
  const clean = safeHttpUrl(rawUrl);
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    if (!ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase())) return '';
    return stripUrlForSharing(parsed.href);
  } catch {
    return '';
  }
}

/**
 * Returns a safe `tel:` href ONLY for verified/active, explicitly dialable entries.
 * Superseded, outdated, misattributed, or unavailable contacts return ''.
 * @param {{ number?: string, isDialable?: boolean, verificationStatus?: string } | null | undefined} entry
 * @returns {string}
 */
export function safeDialableTelHref(entry) {
  if (!entry || entry.isDialable !== true) return '';
  if (entry.verificationStatus === 'outdated' || entry.verificationStatus === 'unavailable') {
    return '';
  }
  return safeTelHref(entry.number || '');
}

/**
 * Scrubs personal data, credentials, addresses, and utility account IDs from free
 * text while keeping trusted public emergency/consumer helpline numbers intact.
 * @param {unknown} text
 * @param {{ max?: number }} [options]
 * @returns {{ sanitized: string, redactedCount: number }}
 */
export function redactGasLeakText(text, { max = 1200 } = {}) {
  const plain = sanitizePlainText(text, { max, multiline: true });
  if (!plain) return { sanitized: '', redactedCount: 0 };

  const tokens = [];
  let shielded = plain;
  for (const num of TRUSTED_PUBLIC_HELPLINES) {
    const escaped = num.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]?');
    const regex = new RegExp(`(?<!\\d)${escaped}(?!\\d)`, 'g');
    shielded = shielded.replace(regex, (match) => {
      const token = `__CHS_HELP_${tokens.length}__`;
      tokens.push({ token, value: match });
      return token;
    });
  }

  let out = minimizeForExternal(shielded);
  for (const [pattern, replacement] of DOMAIN_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }

  const redactedCount = (out.match(/\[REDACTED_[A-Z_]+\]/g) || []).length;

  for (const { token, value } of tokens) {
    out = out.split(token).join(value);
  }

  return { sanitized: out, redactedCount };
}

/**
 * Masks an optional complaint or emergency docket reference to its last 4
 * alphanumeric characters so full IDs are never shown in summaries or exports.
 * @param {unknown} raw
 * @returns {string}
 */
export function maskReferenceId(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[^A-Za-z0-9]/g, '');
  if (cleaned.length < 4) return cleaned ? '****' : '';
  return `****${cleaned.slice(-4).toUpperCase()}`;
}

/**
 * Neutralizes CSV formula-injection characters (CWE-1236) including after leading whitespace.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^\s*[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Checks whether a catalog record is safe to include in a public export.
 * Rejects user-submitted records, notes, sensitive patterns, and unallowlisted URLs.
 * @param {Record<string, unknown> | null | undefined} record
 * @returns {Record<string, unknown> | null}
 */
export function toPublicSourceExportRow(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView === false || record.userSubmitted === true) return null;
  if ('userNote' in record || 'referenceHint' in record) return null;

  const url = record.sourceUrl ? safeOfficialUrl(record.sourceUrl) : '';
  if (record.sourceUrl && !url) return null;

  const titleCheck = redactGasLeakText(record.title || '', { max: 200 });
  if (titleCheck.redactedCount > 0) return null;

  return {
    id: sanitizePlainText(record.id || '', { max: 80, multiline: false }),
    title: titleCheck.sanitized,
    authority: sanitizePlainText(record.authority || '', { max: 140, multiline: false }),
    jurisdiction: sanitizePlainText(record.jurisdiction || '', { max: 120, multiline: false }),
    sourceUrl: url || 'Unavailable',
    lastVerifiedDate: sanitizePlainText(record.lastVerifiedDate || '', { max: 20, multiline: false }),
    verificationStatus: sanitizePlainText(record.verificationStatus || '', { max: 40, multiline: false }),
  };
}
