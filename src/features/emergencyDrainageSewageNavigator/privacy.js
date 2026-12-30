/**
 * @file privacy.js
 * @description Privacy, location-minimization, URL-safety, and export-safety helpers for Issue #8120.
 *
 * Reuses Civic Help Setu's shared `minimizeForExternal` from `src/utils/dataMinimization.js`
 * and layers domain-specific checks:
 * - Strict HTTPS allowlist for official government & public-health guidance URLs
 * - High-precision coordinate rounding (2dp ~1.1 km / 3dp ~110 m, or omitted)
 * - Additional redaction for UPI, bank/IFSC, house/flat numbers, and labeled private names
 * - Masked external docket/complaint reference validation
 * - Control-character stripping without regex control ranges
 * - CWE-1236 spreadsheet formula neutralization for CSV exports
 * - Recursive stripping of forbidden keys before JSON export
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';

const BLOCKED_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'shorturl.at',
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'ndma.gov.in',
  'ndmindia.mha.gov.in',
  'mausam.imd.gov.in',
  'mohua.gov.in',
  'sbmurban.org',
  'swachh.city',
  'cpcb.gov.in',
  'cpcb.nic.in',
  'indiacode.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'greentribunal.gov.in',
  'cdc.gov',
  'nhai.gov.in',
  'railmadad.indianrailways.gov.in',
  'indianrailways.gov.in',
  'delhijalboard.delhi.gov.in',
  'pgms.delhi.gov.in',
  'dpcc.delhigovt.nic.in',
  'dpcc.delhi.gov.in',
  'portal.mcgm.gov.in',
  'grievances.maharashtra.gov.in',
  'mpcb.gov.in',
  'cms.bwssb.gov.in',
  'bwssb.gov.in',
  'ipgrs.karnataka.gov.in',
  'kspcb.karnataka.gov.in',
  'chennaimetrowater.tn.gov.in',
  'cms-cmwssb.tn.gov.in',
  'tnpcb.gov.in',
  'hmwssb.gov.in',
  'kwa.kerala.gov.in',
  'kspcb.kerala.gov.in',
  'jansunwai.up.nic.in',
  'uppcb.in',
  'gpcb.gujarat.gov.in',
  'wbpcb.gov.in',
  'environment.rajasthan.gov.in',
  'hppcb.in',
  'esamadhan.nic.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const SAFE_MASKED_REF_PATTERN = /^[A-Z0-9][A-Z0-9*#/-]{2,31}$/i;

const EXTRA_REDACTION_PATTERNS = Object.freeze([
  {
    key: 'upi',
    label: 'UPI handle',
    pattern:
      /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'bank_ifsc',
    label: 'Bank account or IFSC code',
    pattern: /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED_BANK]',
  },
  {
    key: 'labeled_person',
    label: 'Labeled private individual name',
    pattern:
      /\b(?:complainant|caller|reporter|resident|owner|landowner|tenant|witness|child|patient)(?:\s+name)?\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}(?=[,;\n.]|$)/gi,
    replacement: '[REDACTED_PERSON]',
  },
  {
    key: 'house_number',
    label: 'Private house / flat number',
    pattern: /\b(?:flat|house|door|plot|apt|apartment|room)(?:\s*(?:no|number|#)\.?)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_UNIT]',
  },
  {
    key: 'precise_gps_4dp',
    label: 'High-precision GPS coordinate (4+ decimals)',
    pattern: /[-+]?\d{1,2}\.\d{4,}\s*[,/]\s*[-+]?\d{1,3}\.\d{4,}/g,
    replacement: '[REDACTED_COORDS]',
  },
  {
    key: 'generic_secret',
    label: 'OTP / PIN / passcode',
    pattern: /\b(?:otp|pin|passcode|password|token|secret)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED_SECRET]',
  },
]);

const FORBIDDEN_EXPORT_KEYS = new Set([
  'phone',
  'mobile',
  'email',
  'aadhaar',
  'pan',
  'password',
  'otp',
  'pin',
  'token',
  'secret',
  'bankaccount',
  'ifsc',
  'exactcoords',
  'rawcoords',
  'originalfilename',
  'complainantname',
  'privatenote',
  'privatenotes',
  'houseaddress',
]);

// Bounding box covering India (including islands) for sanity-checking optional coordinates.
const INDIA_BOUNDS = Object.freeze({
  minLat: 6.0,
  maxLat: 37.5,
  minLng: 68.0,
  maxLng: 97.6,
});

export function sanitizePlainLine(value, maxLength = 300) {
  const input = String(value ?? '');
  let stripped = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    stripped += isControl ? ' ' : input[i];
  }
  return stripped.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Validates that an external URL is HTTPS, has no embedded credentials,
 * is not localhost/IP/shortener, and matches the official allowlist.
 */
export function safeOfficialHttpsUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local')) return null;
    if (IPV4_PATTERN.test(host) || host.includes(':')) return null;
    if (BLOCKED_SHORTENERS.has(host)) return null;
    const allowed = allowedHosts.some(
      (entry) => host === entry || host.endsWith(`.${entry}`),
    );
    return allowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Redacts personal identifiers, secrets, private unit numbers, and high-precision GPS.
 * Builds directly on Civic Help Setu's `minimizeForExternal`.
 */
export function redactSensitiveText(input) {
  const original = String(input ?? '');
  const redactions = [];
  let text = original;

  // Apply extra domain-specific patterns first (e.g., UPI before email matcher catches handle,
  // house number, labeled private person names, 4+ decimal coords).
  for (const rule of EXTRA_REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let matches = 0;
    text = text.replace(regex, () => {
      matches += 1;
      return rule.replacement;
    });
    if (matches > 0) {
      redactions.push({ key: rule.key, label: rule.label, count: matches });
    }
  }

  const afterShared = minimizeForExternal(text);
  if (afterShared !== text) {
    const markerMatches = afterShared.match(/\[REDACTED_[A-Z]+\]/g) || [];
    const priorMatches = text.match(/\[REDACTED_[A-Z]+\]/g) || [];
    const added = Math.max(1, markerMatches.length - priorMatches.length);
    redactions.push({
      key: 'shared_pii_or_secret',
      label: 'Personal identifier, contact, reference ID, or secret',
      count: added,
    });
    text = afterShared;
  }

  return {
    text,
    redactions,
    hadRedactions: redactions.length > 0,
  };
}

/**
 * Rounds optional coordinates strictly to coarse_2dp (~1.1 km) or approx_3dp (~110 m).
 * Returns null if precision is 'omit' or values are out of India bounds.
 */
export function roundCoordinatesForPrivacy(lat, lng, precision = 'coarse_2dp') {
  if (precision === 'omit') return null;
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return null;
  if (
    numLat < INDIA_BOUNDS.minLat ||
    numLat > INDIA_BOUNDS.maxLat ||
    numLng < INDIA_BOUNDS.minLng ||
    numLng > INDIA_BOUNDS.maxLng
  ) {
    return null;
  }
  const decimals = precision === 'approx_3dp' ? 3 : 2;
  const factor = 10 ** decimals;
  return {
    lat: Math.round(numLat * factor) / factor,
    lng: Math.round(numLng * factor) / factor,
    precision: precision === 'approx_3dp' ? 'approx_3dp' : 'coarse_2dp',
  };
}

/**
 * Validates an optional masked external docket/reference number.
 */
export function validateMaskedReference(rawValue) {
  const cleaned = sanitizePlainLine(rawValue, 48);
  if (!cleaned) {
    return { valid: true, value: '', warning: null, error: null };
  }
  const check = redactSensitiveText(cleaned);
  if (check.hadRedactions) {
    return {
      valid: false,
      value: '',
      warning: null,
      error:
        'Remove phone numbers, emails, Aadhaar, PAN, OTPs, unit numbers, or GPS coordinates from the reference field.',
    };
  }
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length >= 9 && !cleaned.includes('*')) {
    return {
      valid: false,
      value: '',
      warning: null,
      error:
        'Mask long docket numbers before saving locally (for example, DJB-***4821 instead of the full 9+ digit number).',
    };
  }
  if (!SAFE_MASKED_REF_PATTERN.test(cleaned)) {
    return {
      valid: false,
      value: '',
      warning: null,
      error:
        'Use only letters, digits, hyphens, slashes, # or * (3 to 32 characters).',
    };
  }
  const warning =
    !cleaned.includes('*') && digitsOnly.length >= 5
      ? 'Tip: Replace middle digits with * if the tracking number could link back to your personal account.'
      : null;
  return { valid: true, value: cleaned, warning, error: null };
}

/**
 * Validates filename safety before passing a photo to the shared imageMetadataStripper.
 * Blocks double extensions like `photo.jpg.exe` and SVG/HTML names.
 */
export function checkAttachmentNameSafety(fileName) {
  const cleaned = sanitizePlainLine(fileName, 160);
  if (!cleaned) return { ok: false, reason: 'Empty file name.' };
  const lower = cleaned.toLowerCase();
  if (/\.(svg|svgz|html|htm|js|mjs|exe|bat|sh|php|zip)$/i.test(lower)) {
    return { ok: false, reason: 'Executable, archive, HTML, and SVG files are blocked.' };
  }
  const parts = lower.split('.').filter(Boolean);
  if (parts.length > 2) {
    const suspiciousInner = parts.slice(1, -1).some((ext) =>
      ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'exe', 'js', 'html', 'svg', 'php'].includes(ext),
    );
    if (suspiciousInner) {
      return { ok: false, reason: 'Double-extension filenames are blocked for safety.' };
    }
  }
  return { ok: true, safeDisplayLabel: 'local-photo-check' };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  const first = text.charAt(0);
  const neutralized =
    first === '=' ||
    first === '+' ||
    first === '-' ||
    first === '@' ||
    first === '\t' ||
    first === '\r'
      ? `'${text}`
      : text;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Recursively strips forbidden sensitive keys prior to JSON export.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_EXPORT_KEYS.has(k.toLowerCase())) continue;
      out[k] = stripForbiddenKeys(v);
    }
    return out;
  }
  return value;
}
