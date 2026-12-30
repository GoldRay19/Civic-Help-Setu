/**
 * @file privacy.js
 * @description Data-minimization, sensitive-data detection/redaction, exact-GPS
 * blocking, allowlisted official HTTPS URL verification, masked reference
 * handling, disallowed upload stripping, and CSV formula-injection protection
 * for Issue #8122 (Emergency Public Lighting Failure & Evacuation Access
 * Complaint Tracker).
 *
 * Reuses repository-standard utilities from src/utils/dataMinimization.js and
 * src/utils/safeContent.js directly.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing };

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
  'ndmindia.mha.gov.in',
  'mohua.gov.in',
  'powermin.gov.in',
  'cea.nic.in',
  'cercind.gov.in',
  'www.indiacode.nic.in',
  'nhai.gov.in',
  'morth.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'railmadad.indianrailways.gov.in',
  'www.india.gov.in',
  'www.chennaicorporation.gov.in',
  'erp.chennaicorporation.gov.in',
  'portal.mcgm.gov.in',
  'mcdonline.nic.in',
  'bbmp.gov.in',
  'www.kmcgov.in',
  'jansunwai.up.nic.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS.map((h) => h.toLowerCase()));

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'photo',
  'photos',
  'image',
  'images',
  'video',
  'videos',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'dataURL',
  'base64',
  'exif',
  'gps',
  'gpsTrack',
  'exactCoordinates',
  'latitude',
  'longitude',
  'lat',
  'lng',
  'idProof',
]);

// Extra domain-specific patterns layered onto src/utils/dataMinimization.js.
const DOMAIN_SENSITIVE_PATTERNS = [
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  [/\b(?:aadhaar|vid)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*(?:\d[\s-]?){12,16}\b/gi, '[REDACTED_AADHAAR]'],
  [
    /\b(?:ticket|docket|complaint|grievance|ref|receipt|consumer|meter|bill|fir|case|abha|ration)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[A-Z0-9/-]{4,28}\b/gi,
    '[REDACTED_REF]',
  ],
  [
    /\b(?:name|resident|complainant|caller|owner|applicant|patient|guardian|house|flat|apt|apartment|door|plot)\s*(?:no\.?|number)?\s*[:=-]\s*[A-Za-z0-9][A-Za-z0-9 .'-]{1,40}(?=[,\n;]|$)/gi,
    '[REDACTED_PERSONAL]',
  ],
  // Decimal coordinate pairs including 2-decimal precision ("28.61, 77.20") or degree notation.
  [/-?\d{1,3}\.\d{2,}\s*[,;\s]\s*-?\d{1,3}\.\d{2,}/g, '[REDACTED_LOCATION]'],
  [/\d{1,3}°\s*\d{1,2}['′]?\s*[NSns][,\s]+\d{1,3}°\s*\d{1,2}['′]?\s*[EWew]/g, '[REDACTED_LOCATION]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
];

const COORDINATE_RE =
  /(?:-?\d{1,3}\.\d{2,}\s*[,;\s]\s*-?\d{1,3}\.\d{2,}|\d{1,3}°\s*\d{1,2}['′]?\s*[NSns][,\s]+\d{1,3}°\s*\d{1,2}['′]?\s*[EWew])/;

export function containsExactCoordinates(value = '') {
  if (typeof value !== 'string') return false;
  return COORDINATE_RE.test(value);
}

/**
 * Checks that a URL is credential-free HTTPS and points to an allowlisted
 * official government/municipal/statutory host.
 */
export function isAllowlistedOfficialUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_HOST_SET.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function getSafeOfficialHref(value) {
  return isAllowlistedOfficialUrl(value) ? safeHttpUrl(value) : '';
}

/**
 * Redacts secrets, personal data, exact coordinates, and domain-specific IDs
 * from plain text while stripping HTML tags and control characters.
 */
export function redactTrackerText(text = '', { max = 600, multiline = true } = {}) {
  if (text === null || text === undefined) return '';
  let out = sanitizePlainText(String(text), { max: Math.max(max, 2000), multiline });
  out = redactSecrets(out);
  for (const [pattern, replacement] of DOMAIN_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  out = redactPersonalData(out);
  if (!multiline) out = out.replace(/\s+/g, ' ');
  return out.trim().slice(0, max);
}

export function detectSensitiveData(text = '') {
  if (text === null || text === undefined) {
    return { hasSensitive: false, categories: [] };
  }
  const raw = String(text);
  if (!raw.trim()) {
    return { hasSensitive: false, categories: [] };
  }

  const redacted = redactTrackerText(raw, { max: 5000, multiline: true });
  const categories = new Set();

  if (redacted.includes('[REDACTED_AADHAAR]')) categories.add('aadhaar_or_vid');
  if (redacted.includes('[REDACTED_PAN]')) categories.add('pan');
  if (redacted.includes('[REDACTED_ID]')) categories.add('government_id');
  if (redacted.includes('[REDACTED_PHONE]')) categories.add('phone');
  if (redacted.includes('[REDACTED_EMAIL]')) categories.add('email');
  if (redacted.includes('[REDACTED_SECRET]')) categories.add('secret_or_token');
  if (redacted.includes('[REDACTED_OTP]')) categories.add('otp_or_pin');
  if (redacted.includes('[REDACTED_ACCOUNT]')) categories.add('bank_account');
  if (redacted.includes('[REDACTED_IFSC]')) categories.add('ifsc');
  if (redacted.includes('[REDACTED_UPI]')) categories.add('upi');
  if (redacted.includes('[REDACTED_CARD]')) categories.add('card_number');
  if (redacted.includes('[REDACTED_REF]')) categories.add('reference_id');
  if (redacted.includes('[REDACTED_PERSONAL]')) categories.add('personal_or_home_detail');
  if (redacted.includes('[REDACTED_LOCATION]')) categories.add('exact_coordinates');

  return {
    hasSensitive: categories.size > 0,
    categories: Array.from(categories),
  };
}

/**
 * Masks a user-supplied official docket/receipt hint so only the last 4
 * alphanumeric characters remain visible (e.g., "****4821").
 */
export function maskReferenceHint(raw = '') {
  const cleaned = sanitizePlainText(String(raw || ''), { max: 40, multiline: false })
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '*'.repeat(cleaned.length);
  return `****${cleaned.slice(-4)}`;
}

/**
 * Strips disallowed upload / exact-GPS keys from untrusted payload objects.
 */
export function stripDisallowedKeys(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { cleaned: {}, strippedKeys: [] };
  }
  const disallowed = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const cleaned = {};
  const strippedKeys = [];
  for (const [key, value] of Object.entries(payload)) {
    if (disallowed.has(key.toLowerCase())) {
      strippedKeys.push(key);
      continue;
    }
    cleaned[key] = value;
  }
  return { cleaned, strippedKeys };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const raw = sanitizePlainText(value === null || value === undefined ? '' : String(value), {
    max: 1000,
    multiline: false,
  });
  const formulaPrefixRe = /^[\s]*[=+\-@\t\r]/;
  const neutralized = formulaPrefixRe.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Ensures only safe, non-sensitive public source metadata leaves via public
 * catalog exports. Rejects private/user-submitted items and unverified hosts.
 */
export function toPublicSourceRecord(source) {
  if (!source || typeof source !== 'object') return null;
  if (source.isPublicView !== true) return null;
  if (source.dataKind === 'user_local_draft') return null;
  if (source.sourceUrl !== null && !isAllowlistedOfficialUrl(source.sourceUrl)) return null;

  const checkFields = [source.title, source.issuingAuthority, source.jurisdictionLabel, source.scopeNote];
  for (const field of checkFields) {
    if (detectSensitiveData(field || '').hasSensitive) return null;
  }

  return {
    id: sanitizePlainText(source.id || '', { max: 80, multiline: false }),
    title: sanitizePlainText(source.title || '', { max: 200, multiline: false }),
    issuingAuthority: sanitizePlainText(source.issuingAuthority || '', { max: 160, multiline: false }),
    tier: sanitizePlainText(source.tier || '', { max: 40, multiline: false }),
    jurisdictionLabel: sanitizePlainText(source.jurisdictionLabel || '', { max: 160, multiline: false }),
    sourceUrl: source.sourceUrl ? stripUrlForSharing(source.sourceUrl) : '',
    ruleVersion: sanitizePlainText(source.ruleVersion || '', { max: 120, multiline: false }),
    publicationDate: source.publicationDate || null,
    lastVerifiedDate: source.lastVerifiedDate || '',
    verificationStatus: sanitizePlainText(source.verificationStatus || '', { max: 40, multiline: false }),
    dataKind: sanitizePlainText(source.dataKind || '', { max: 40, multiline: false }),
    deadlineClaim: source.publishedRepairDeadline || 'Not published / unverified',
    scopeNote: sanitizePlainText(source.scopeNote || '', { max: 400, multiline: false }),
    isPublicView: true,
  };
}
