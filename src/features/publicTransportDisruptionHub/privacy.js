/**
 * @file privacy.js
 * @description Strict official HTTPS URL allowlisting, PII redaction, masked
 * reference validation, CWE-1236 CSV formula neutralization, and storage
 * sanitization for the Public Transport Disruption and Passenger Rights Hub
 * (#7484).
 */

import { MAX_NOTE_LENGTH, MAX_SUMMARY_LENGTH } from './schema.js';

/**
 * Only HTTPS destinations whose exact hostnames are already verified inside
 * this repository are allowed as outbound official reference links.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'indianrailways.gov.in',
  'railmadad.indianrailways.gov.in',
  'new.delhimetrorail.com',
  'dtc.delhi.gov.in',
  'pmpml.gov.in',
  'mybmtc.karnataka.gov.in',
  'mtcbus.tn.gov.in',
  'msrtc.maharashtra.gov.in',
  'ksrtc.in',
  'bestundertaking.com',
  'customercare.bestundertaking.com',
  'mohua.gov.in',
  'morth.nic.in',
  'depwd.gov.in',
  'consumerhelpline.gov.in',
  'e-jagriti.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'rtionline.maharashtra.gov.in',
  'rtionline.delhi.gov.in',
  'rtionline.karnataka.gov.in',
  'rtionline.tn.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);
const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'cutt.ly',
  'rb.gy',
]);

const IPV4_LITERAL_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;

export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) return false;
  if (IPV4_LITERAL_RE.test(hostname) || hostname.includes(':')) return false;
  if (SHORTENER_HOSTS.has(hostname)) return false;
  return ALLOWED_HOST_SET.has(hostname);
}

export function sanitizeOfficialUrl(rawUrl) {
  if (!isAllowedOfficialUrl(rawUrl)) return null;
  const parsed = new URL(rawUrl.trim());
  parsed.hash = '';
  return parsed.toString();
}

const REDACTION_RULES = Object.freeze([
  {
    name: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'aadhaar_like',
    regex: /\b(?:\d{4}[\s-]){2}\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    name: 'pan_like',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    name: 'ifsc_like',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    name: 'indian_mobile',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'long_digit_identifier',
    regex: /\b\d{10,19}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
  {
    name: 'high_precision_gps',
    regex: /(?<!\d)-?\d{1,3}\.\d{5,}(?:\s*,\s*-?\d{1,3}\.\d{5,})/g,
    replacement: '[REDACTED_COORDS]',
  },
  {
    name: 'labeled_personal_name',
    regex: /\b(?:name|passenger|complainant|contact person)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,40}(?=[,;.\n]|$)/gi,
    replacement: '[REDACTED_NAME]',
  },
  {
    name: 'labeled_address',
    regex: /\b(?:address|residence|flat|house no\.?)\s*[:=-]\s*[^\n;]{4,80}/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
]);

function stripControlChars(str) {
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      out += str[i];
    }
  }
  return out;
}

export function redactSensitiveText(input, maxLength = MAX_NOTE_LENGTH) {
  if (typeof input !== 'string') {
    return { text: '', redactedCount: 0, matchedTypes: [] };
  }
  let output = stripControlChars(input).trim();
  let redactedCount = 0;
  const matchedTypes = [];

  for (const rule of REDACTION_RULES) {
    let ruleMatched = false;
    output = output.replace(rule.regex, () => {
      ruleMatched = true;
      redactedCount += 1;
      return rule.replacement;
    });
    if (ruleMatched) matchedTypes.push(rule.name);
  }

  if (output.length > maxLength) {
    output = `${output.slice(0, maxLength - 1).trimEnd()}…`;
  }

  return { text: output, redactedCount, matchedTypes };
}

/**
 * Masked references must be short alphanumeric codes with at least one masking
 * indicator (`X` or `*`) or a prefix-bucket form, and must never contain raw
 * 8+ consecutive digits (e.g., full PNR, phone, Aadhaar, or account numbers).
 */
export function validateMaskedReference(rawRef) {
  if (typeof rawRef !== 'string' || !rawRef.trim()) {
    return { valid: true, value: '', error: null };
  }
  const value = rawRef.trim().toUpperCase();
  if (value.length > 24) {
    return { valid: false, value, error: 'Reference must be 24 characters or fewer.' };
  }
  if (!/^[A-Z0-9*-]+$/.test(value)) {
    return { valid: false, value, error: 'Use only letters, digits, hyphens, or "*" for masking.' };
  }
  if (/\d{8,}/.test(value.replace(/-/g, ''))) {
    return {
      valid: false,
      value,
      error: 'Raw long numbers (PNR, mobile, Aadhaar, account) are blocked. Mask digits (e.g. RT-42-XX09).',
    };
  }
  if (/\d{6,}/.test(value) && !/[X*]/.test(value)) {
    return {
      valid: false,
      value,
      error: 'Please mask part of the reference with X or * (e.g. BUS-W4-XX19).',
    };
  }
  return { valid: true, value, error: null };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function neutralizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const cleaned = str.replace(/\r?\n/g, ' ').replace(/\t/g, ' ');
  const startsDangerous = /^[=+\-@\t\r]/.test(cleaned) || /^\s+[=+\-@]/.test(cleaned);
  const safe = startsDangerous ? `'${cleaned}` : cleaned;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function sanitizeReportForStorage(rawReport) {
  if (!rawReport || typeof rawReport !== 'object') return null;
  const redactedSummary = redactSensitiveText(String(rawReport.summary || ''), MAX_SUMMARY_LENGTH);
  const redactedCorridor = redactSensitiveText(String(rawReport.corridorLabel || ''), 120);
  const refCheck = validateMaskedReference(String(rawReport.maskedRef || ''));

  return {
    id: String(rawReport.id || '').slice(0, 64),
    jurisdictionId: String(rawReport.jurisdictionId || 'maharashtra').slice(0, 40),
    mode: String(rawReport.mode || 'city_bus').slice(0, 32),
    disruptionType: String(rawReport.disruptionType || 'route_diversion').slice(0, 40),
    corridorLabel: redactedCorridor.text,
    observedDate: String(rawReport.observedDate || '').slice(0, 10),
    accessibilityImpact: Boolean(rawReport.accessibilityImpact),
    maskedRef: refCheck.valid ? refCheck.value : '',
    summary: redactedSummary.text,
    redactedCount: redactedSummary.redactedCount + redactedCorridor.redactedCount,
    // Always enforce origin and verification boundaries regardless of stored payload.
    dataOrigin: 'user_submitted_unverified',
    verificationStatus: 'unverified',
    createdAt: String(rawReport.createdAt || '').slice(0, 30),
  };
}
