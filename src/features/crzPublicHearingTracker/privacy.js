/**
 * @file privacy.js
 * @description URL validation, PII/sensitive-data detection, export sanitization,
 * and CSV formula-injection protection for the CRZ Public Hearing Document and
 * Objection Tracker (#6206).
 */

export const ALLOWED_AUTHORITY_HOSTS = Object.freeze([
  'egazette.gov.in',
  'mczma.gov.in',
  'mpcb.gov.in',
  'envt.kerala.gov.in',
  'www.keralaczma.gov.in',
  'keralaczma.gov.in',
  'tnsczma.tn.gov.in',
  'parivesh.nic.in',
  'moef.gov.in',
]);

export const DEMO_EXAMPLE_HOST_SUFFIX = '.example';

export const PRIVACY_NOTICE_VERSION = '2026-12-v1';

export const PRIVACY_NOTICE = Object.freeze({
  version: PRIVACY_NOTICE_VERSION,
  title: 'Privacy notice before adding contact details',
  summary:
    'Notes saved in this workspace stay only in your current browser storage (or temporary memory if storage is blocked). They are unencrypted, never submitted to any government authority, and are not legal filings.',
  recommendations: Object.freeze([
    'Do not enter Aadhaar numbers, PAN numbers, bank details, or private identity documents.',
    'Only add a name, phone number, or email if you genuinely want it inside your own local printed preparation copy.',
    'If you are using a shared, library, or cyber-cafe device, skip contact details and use the "Clear local note" button when done.',
    'You can exclude personal notes and contact details whenever exporting or printing a hearing preparation pack.',
  ]),
});

export const RESTRICTED_EXPORT_KEYS = Object.freeze([
  'personalPhone',
  'personalEmail',
  'privateContact',
  'contactEmail',
  'contactPhone',
  'aadhaar',
  'panNumber',
  'exactGps',
  'rawCoordinates',
  'privateLatLng',
  'submitterHomeAddress',
]);

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_PATTERN = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/;
const HIGH_PRECISION_GPS_PATTERN = /-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/;

/**
 * Checks whether a hostname matches an allowlisted official authority domain
 * (or, when explicitly permitted, a clearly fictional `.example` demo host).
 */
export function isAllowedHost(hostname, { allowDemoExample = false } = {}) {
  const normalized = String(hostname || '').trim().toLowerCase();
  if (!normalized) return false;
  if (ALLOWED_AUTHORITY_HOSTS.includes(normalized)) return true;
  if (allowDemoExample && normalized.endsWith(DEMO_EXAMPLE_HOST_SUFFIX)) {
    return true;
  }
  return false;
}

/**
 * Validates that a source URL uses HTTPS, embeds no credentials, and targets an
 * allowlisted authority host (or `.example` host for illustrative workflow fixtures).
 */
export function validateOfficialSourceUrl(url, { allowDemoExample = false } = {}) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, reason: 'URL is missing or empty.', normalizedUrl: null, isDemoHost: false };
  }

  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return { valid: false, reason: 'URL syntax is invalid.', normalizedUrl: null, isDemoHost: false };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      reason: 'Only HTTPS official URLs are permitted.',
      normalizedUrl: null,
      isDemoHost: false,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      reason: 'URLs containing embedded credentials are rejected.',
      normalizedUrl: null,
      isDemoHost: false,
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isDemoHost = host.endsWith(DEMO_EXAMPLE_HOST_SUFFIX);

  if (!isAllowedHost(host, { allowDemoExample })) {
    return {
      valid: false,
      reason: `Host "${host}" is not in the reviewed authority host allowlist.`,
      normalizedUrl: null,
      isDemoHost,
    };
  }

  return {
    valid: true,
    reason: null,
    normalizedUrl: parsed.toString(),
    isDemoHost,
  };
}

/**
 * Scans free-text personal notes for accidental sensitive contact details,
 * government ID numbers, or high-precision GPS coordinates.
 */
export function scanPersonalNoteForSensitiveData(text) {
  const input = typeof text === 'string' ? text : '';
  const findings = [];

  if (EMAIL_PATTERN.test(input)) {
    findings.push({
      type: 'email',
      severity: 'warning',
      message: 'Looks like an email address. Confirm you intend to keep it in unencrypted local browser notes.',
    });
  }
  if (PHONE_PATTERN.test(input)) {
    findings.push({
      type: 'phone',
      severity: 'warning',
      message: 'Looks like a phone number. Avoid keeping phone numbers on shared or public computers.',
    });
  }
  if (AADHAAR_PATTERN.test(input)) {
    findings.push({
      type: 'aadhaar_like',
      severity: 'high',
      message: 'Looks like a 12-digit ID pattern (such as Aadhaar). Remove government ID numbers from local notes.',
    });
  }
  if (PAN_PATTERN.test(input)) {
    findings.push({
      type: 'pan_like',
      severity: 'high',
      message: 'Looks like a PAN-format identifier. Remove personal tax identifiers from local notes.',
    });
  }
  if (HIGH_PRECISION_GPS_PATTERN.test(input)) {
    findings.push({
      type: 'precise_gps',
      severity: 'warning',
      message: 'High-precision coordinates detected (5+ decimals). Avoid recording private homes or sensitive ecological sites.',
    });
  }

  return {
    hasSensitiveData: findings.length > 0,
    hasHighRiskData: findings.some((item) => item.severity === 'high'),
    findings,
  };
}

/**
 * Recursively removes restricted personal/sensitive keys before rendering or exporting.
 */
export function sanitizeRecordForExport(record) {
  if (Array.isArray(record)) {
    return record.map((item) => sanitizeRecordForExport(item));
  }
  if (!record || typeof record !== 'object') {
    return record;
  }

  const restricted = new Set(RESTRICTED_EXPORT_KEYS);
  const cleaned = {};
  for (const [key, value] of Object.entries(record)) {
    if (restricted.has(key)) continue;
    cleaned[key] = sanitizeRecordForExport(value);
  }
  return cleaned;
}

/**
 * Escapes a single CSV cell and neutralizes spreadsheet formula-injection prefixes.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}
