/**
 * @file privacy.js
 * @description Personal-data minimization, redaction, HTTPS allowlist URL
 * validation, and spreadsheet-safe text export helpers (#8094).
 *
 * Reuses repo-standard helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'standards.bis.gov.in',
  'services.bis.gov.in',
  'ejalshakti.gov.in',
  'jaljeevanmission.gov.in',
  'www.pib.gov.in',
  'nabl-india.org',
  'mohua.gov.in',
  'cpcb.gov.in',
  'ncdc.mohfw.gov.in',
  'ihip.mohfw.gov.in',
  'pgportal.gov.in',
  'www.india.gov.in',
  'greentribunal.gov.in',
  'www.who.int',
  'www.cdc.gov',
  'delhijalboard.delhi.gov.in',
  'portal.mcgm.gov.in',
  'mjp.maharashtra.gov.in',
  'www.bwssb.gov.in',
  'chennaimetrowater.tn.gov.in',
  'www.twadboard.tn.gov.in',
  'www.hyderabadwater.gov.in',
  'phedwater.rajasthan.gov.in',
  'upjn.co.in',
  'kwa.kerala.gov.in',
  'gwssb.gujarat.gov.in',
  'wbphed.gov.in',
  'www.watcoodisha.in',
  'mpphed.nic.in',
]);

const ALLOWED_QUERY_KEYS = Object.freeze([
  'PRID',
  'lang',
  'reg',
  'NavigationTarget',
  'page',
]);

const EXTRA_SENSITIVE_RULES = [
  {
    key: 'credentials_or_otp',
    label: 'OTP, PIN, or password',
    regex: /\b(?:otp|pin|passcode|password)\s*[:=#-]?\s*[A-Za-z0-9]{4,}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    key: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    key: 'upi',
    label: 'UPI handle',
    regex: /\b[A-Za-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'utility_or_sample_id',
    label: 'complaint, sample, or consumer ID',
    regex:
      /\b(?:CMP|WTR|SMP|LAB|DJB|BMC|BWSSB|KWA|CAN|KNO|CONS)[-/#: ]?[A-Z0-9]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  {
    key: 'street_or_flat',
    label: 'house, flat, or door number',
    regex:
      /\b(?:house|flat|apt|apartment|door|plot|unit|h\.?\s*no\.?)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
  {
    key: 'bank_or_consumer_number',
    label: 'long account or consumer number',
    regex: /(?<!\d)\d{9,18}(?!\d)/g,
    replacement: '[REDACTED_NUMBER]',
  },
  {
    key: 'vehicle_plate',
    label: 'vehicle registration number',
    regex: /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_VEHICLE]',
  },
];

const DETECTION_RULES = [
  { key: 'email', label: 'email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { key: 'phone', label: 'phone number', regex: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { key: 'aadhaar', label: 'Aadhaar-shaped number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { key: 'pan', label: 'PAN-shaped identifier', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { key: 'voter_or_passport', label: 'voter or passport ID', regex: /\b(?:[A-Z]{3}[0-9]{7}|[A-PR-WY][0-9]{7})\b/i },
  { key: 'app_ref', label: 'application or grievance reference', regex: /\b(?:SRV|GRV|TKN)-[A-Z0-9-]{4,}\b/i },
  { key: 'coordinates', label: 'precise GPS coordinates', regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/ },
  { key: 'secret', label: 'access token or API key', regex: /\b(?:eyJ[A-Za-z0-9_-]{6,}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._~+/=-]+)/i },
  ...EXTRA_SENSITIVE_RULES.map(({ key, label, regex }) => ({
    key,
    label,
    regex: new RegExp(regex.source, regex.flags.replace('g', '')),
  })),
];

/**
 * Returns labels for any sensitive patterns detected without echoing the raw value.
 */
export function detectSensitivePatterns(input) {
  const text = sanitizePlainText(input, { max: 4000 });
  if (!text) return [];
  const matches = [];
  for (const rule of DETECTION_RULES) {
    if (rule.regex.test(text)) {
      matches.push(rule.label);
    }
  }
  return Array.from(new Set(matches));
}

/**
 * Sanitizes text as plain text and redacts personal identifiers, secrets,
 * water-utility/sample IDs, and house/flat numbers.
 */
export function redactWaterAdvisoryText(input, { max = 2000, multiline = true } = {}) {
  const clean = sanitizePlainText(input, { max, multiline });
  if (!clean) return '';
  let output = minimizeForExternal(clean);
  for (const rule of EXTRA_SENSITIVE_RULES) {
    output = output.replace(rule.regex, rule.replacement);
  }
  return output.trim();
}

/**
 * Permits only HTTPS URLs without embedded credentials whose hostname exactly
 * matches ALLOWED_OFFICIAL_HOSTS (or a caller-provided allowlist).
 */
export function safeOfficialHttpsUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  // Reject control characters and whitespace tricks before parsing.
  // eslint-disable-next-line no-control-regex -- rejecting control characters is required for URL safety
  if (/[\u0000-\u001f\u007f-\u009f]/.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    const host = parsed.hostname.toLowerCase();
    if (!host || host.endsWith('.')) return '';
    if (!allowedHosts.includes(host)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Strips URL fragments and non-canonical query parameters for safer sharing.
 */
export function safeShareableOfficialUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  const safeHref = safeOfficialHttpsUrl(rawUrl, allowedHosts);
  if (!safeHref) return '';
  try {
    const parsed = new URL(safeHref);
    const kept = new URLSearchParams();
    for (const key of ALLOWED_QUERY_KEYS) {
      if (parsed.searchParams.has(key)) {
        kept.set(key, parsed.searchParams.get(key));
      }
    }
    const base = stripUrlForSharing(safeHref);
    if (!base) return '';
    const query = kept.toString();
    return query ? `${base}?${query}` : base;
  } catch {
    return '';
  }
}

/**
 * Neutralizes spreadsheet formula injection in CSV cell exports.
 */
export function neutralizeCsvCell(value) {
  const safe = sanitizePlainText(value ?? '', { max: 2000, multiline: false });
  const needsPrefix = /^[\s]*[=+\-@\t\r]/.test(safe);
  const neutralized = needsPrefix ? `'${safe}` : safe;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

/**
 * Cleans a single plain-text field for copy/export bundles.
 */
export function cleanLine(value, max = 300) {
  return redactWaterAdvisoryText(value, { max, multiline: false });
}
