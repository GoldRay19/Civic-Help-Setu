/**
 * @file privacy.js
 * @description Privacy-minimization helpers for the Urban Slum Rehabilitation
 * Survey, Objection and Allotment Record Navigator (#6439).
 *
 * Guarantees:
 * - Detects and redacts Aadhaar, PAN, Voter ID/EPIC, Ration/BPL card refs,
 *   passport/DL refs, bank accounts, IFSC, UPI IDs, phones, emails, OTPs/passwords,
 *   personal name prefixes/kinship labels, and Indian GPS coordinate pairs.
 * - Masks user-entered reference codes before display or export.
 * - Restricts clickable official source links to HTTPS .gov.in / .nic.in domains.
 * - Neutralizes CSV spreadsheet formula injection characters.
 */

export const OFFICIAL_GOV_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

const AADHAAR_RE = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g;
const PAN_RE = /(?<![A-Za-z])[A-Z]{3}[PCHABGJLFT][A-Z]\d{4}[A-Z](?![A-Za-z0-9])/g;
const IFSC_RE = /(?<![A-Za-z])[A-Z]{4}0[A-Z0-9]{6}(?![A-Za-z0-9])/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const UPI_RE = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}(?![A-Za-z0-9.])/g;
const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;
const BANK_ACCOUNT_LABEL_RE =
  /\b(?:bank\s*(?:a\/?c|account)|account\s*(?:no|number|#)|a\/?c\s*(?:no|number|#)?)\s*[:=-]?\s*\d[\d\s-]{7,19}\d/gi;
const LONG_DIGIT_RUN_RE = /(?<!\d)\d{13,18}(?!\d)/g;
const SECRET_RE =
  /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|mpin|cvv)\s*[:=-]?\s*[A-Za-z0-9@#$%!._-]{3,24}/gi;
const DOC_LABEL_RE =
  /(?<!\[)\b(?:aadhaar|uidai|ration\s*card|bpl\s*(?:card|no|number|#)|secc\s*id|voter\s*id|epic|passport|driving\s*licen[cs]e|biometric\s*id)(?!-REDACTED)\s*[:#-]?\s*(?!\[)[A-Za-z0-9/-]{3,28}/gi;
const DOC_TOKEN_RE = /\b(?:EPIC|RATION|BPL|UID)[-\s]?[A-Z0-9]{5,14}\b/gi;
const TITLE_NAME_RE =
  /\b(?:Shri|Smt\.?|Mr\.|Mrs\.|Ms\.)\s*[A-Z][A-Za-z.'-]*(?:\s+[A-Z][A-Za-z.'-]+){0,2}/g;
const KINSHIP_NAME_RE =
  /\b(?:S\/o|D\/o|W\/o|C\/o|Beneficiary\s*Name|Head\s*of\s*Household|Father(?:'s)?\s*Name|Husband(?:'s)?\s*Name|Mother(?:'s)?\s*Name)\s*[:.-]?\s*[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z.'-]+){0,3}/gi;
const COORD_PAIR_RE = /(-?\d{1,2}\.\d{4,})\s*[,;\s]\s*(-?\d{1,3}\.\d{4,})/g;

const INDIA_LAT_RANGE = [6.0, 38.0];
const INDIA_LON_RANGE = [68.0, 98.0];

const SENSITIVE_KEY_RE =
  /(aadhaar|pan|phone|mobile|email|bank|account|ifsc|upi|otp|password|passcode|pin|token|secret|beneficiaryname|fullname|address)/i;

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/; // eslint-disable-line no-control-regex

function isIndianCoordinatePair(a, b) {
  const normal =
    a >= INDIA_LAT_RANGE[0] &&
    a <= INDIA_LAT_RANGE[1] &&
    b >= INDIA_LON_RANGE[0] &&
    b <= INDIA_LON_RANGE[1];
  const swapped =
    b >= INDIA_LAT_RANGE[0] &&
    b <= INDIA_LAT_RANGE[1] &&
    a >= INDIA_LON_RANGE[0] &&
    a <= INDIA_LON_RANGE[1];
  return normal || swapped;
}

/**
 * Validate that a URL is a strict HTTPS official Indian government portal
 * (.gov.in or .nic.in), with no embedded credentials or control characters.
 *
 * @param {string} raw
 * @returns {{ valid: boolean, url: string, hostname: string, reason: string }}
 */
export function isOfficialGovUrl(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, url: '', hostname: '', reason: 'URL must be a string.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, url: '', hostname: '', reason: 'URL is empty.' };
  }
  if (CONTROL_CHARS_RE.test(trimmed) || /\s/.test(trimmed)) {
    return { valid: false, url: '', hostname: '', reason: 'URL contains whitespace or control characters.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, url: '', hostname: '', reason: 'URL syntax is invalid.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, url: '', hostname: parsed.hostname.toLowerCase(), reason: 'Only HTTPS URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, url: '', hostname: parsed.hostname.toLowerCase(), reason: 'URL must not contain credentials.' };
  }
  const host = parsed.hostname.toLowerCase();
  const isAllowedSuffix = OFFICIAL_GOV_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length,
  );
  if (!isAllowedSuffix) {
    return {
      valid: false,
      url: '',
      hostname: host,
      reason: 'Only official .gov.in or .nic.in government domains are accepted.',
    };
  }
  return { valid: true, url: parsed.toString(), hostname: host, reason: '' };
}

/**
 * Detect categories of sensitive personal information inside arbitrary text.
 * Never returns the raw matched values so warnings stay privacy-safe.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function detectSensitiveInfo(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = new Set();

  if (new RegExp(SECRET_RE.source, 'i').test(text)) findings.add('credential_or_otp');
  if (new RegExp(EMAIL_RE.source).test(text)) findings.add('email');
  if (new RegExp(UPI_RE.source).test(text.replace(EMAIL_RE, ''))) findings.add('upi_id');
  if (new RegExp(PAN_RE.source).test(text)) findings.add('pan');
  if (new RegExp(IFSC_RE.source).test(text)) findings.add('ifsc');
  if (new RegExp(BANK_ACCOUNT_LABEL_RE.source, 'i').test(text) || new RegExp(LONG_DIGIT_RUN_RE.source).test(text)) {
    findings.add('bank_account');
  }
  if (new RegExp(AADHAAR_RE.source).test(text)) findings.add('aadhaar_or_12digit_id');
  if (new RegExp(PHONE_RE.source).test(text)) findings.add('phone');
  if (new RegExp(DOC_LABEL_RE.source, 'i').test(text) || new RegExp(DOC_TOKEN_RE.source, 'i').test(text)) {
    findings.add('identity_document_ref');
  }
  if (new RegExp(TITLE_NAME_RE.source).test(text) || new RegExp(KINSHIP_NAME_RE.source, 'i').test(text)) {
    findings.add('personal_name');
  }
  for (const match of text.matchAll(COORD_PAIR_RE)) {
    if (isIndianCoordinatePair(Number(match[1]), Number(match[2]))) {
      findings.add('home_geolocation');
    }
  }
  return [...findings];
}

/**
 * Redact personal identifiers, credentials, names, and home coordinates from text.
 * Safe and idempotent when applied repeatedly.
 *
 * @param {string} text
 * @returns {string}
 */
export function redactSensitiveInfo(text) {
  if (typeof text !== 'string') return '';
  let out = text;
  out = out.replace(SECRET_RE, '[SECRET-REDACTED]');
  out = out.replace(EMAIL_RE, '[EMAIL-REDACTED]');
  out = out.replace(UPI_RE, '[UPI-REDACTED]');
  out = out.replace(PAN_RE, '[PAN-REDACTED]');
  out = out.replace(IFSC_RE, '[IFSC-REDACTED]');
  out = out.replace(BANK_ACCOUNT_LABEL_RE, '[BANK-REDACTED]');
  out = out.replace(LONG_DIGIT_RUN_RE, '[BANK-REDACTED]');
  out = out.replace(AADHAAR_RE, '[AADHAAR-REDACTED]');
  out = out.replace(PHONE_RE, '[PHONE-REDACTED]');
  out = out.replace(DOC_LABEL_RE, '[DOC-ID-REDACTED]');
  out = out.replace(DOC_TOKEN_RE, '[DOC-ID-REDACTED]');
  out = out.replace(TITLE_NAME_RE, '[NAME-REDACTED]');
  out = out.replace(KINSHIP_NAME_RE, '[NAME-REDACTED]');
  out = out.replace(COORD_PAIR_RE, (full, aStr, bStr) =>
    isIndianCoordinatePair(Number(aStr), Number(bStr)) ? '[LOCATION-REDACTED]' : full,
  );
  return out;
}

/**
 * Mask a user-entered survey, objection, or allotment reference code so middle
 * characters are hidden during display and export.
 *
 * @param {string} raw
 * @returns {string}
 */
export function maskReferenceCode(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  if (!cleaned) return '';

  // If a user accidentally pasted a PII value as a reference, fully redact it first.
  const sensitive = detectSensitiveInfo(cleaned);
  if (sensitive.length > 0) {
    return redactSensitiveInfo(cleaned);
  }

  if (cleaned.length <= 2) return '*'.repeat(cleaned.length);
  if (cleaned.length <= 5) return `${'*'.repeat(cleaned.length - 1)}${cleaned.slice(-1)}`;

  const parts = cleaned.split(/([-_/])/);
  if (parts.length >= 5) {
    const prefix = parts[0];
    const sep1 = parts[1];
    const tail = parts[parts.length - 1];
    const sepLast = parts[parts.length - 2];
    const shownTail = tail.length > 3 ? `${'*'.repeat(tail.length - 3)}${tail.slice(-3)}` : tail;
    return `${prefix}${sep1}****${sepLast}${shownTail}`;
  }

  const head = cleaned.slice(0, 3);
  const tail = cleaned.slice(-3);
  return `${head}****${tail}`;
}

/**
 * Escape a CSV cell and neutralize spreadsheet formula injection vectors
 * (=, +, -, @, tab, carriage return).
 *
 * @param {unknown} value
 * @returns {string}
 */
export function neutralizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Sanitize structured objects before logging or exporting diagnostic details.
 *
 * @param {unknown} value
 * @param {number} depth
 * @returns {unknown}
 */
export function sanitizeForLog(value, depth = 0) {
  if (depth > 6) return '[TRUNCATED]';
  if (typeof value === 'string') return redactSensitiveInfo(value);
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item, depth + 1));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeForLog(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export const SENSITIVE_CATEGORY_LABELS = Object.freeze({
  credential_or_otp: 'OTP / password / PIN',
  email: 'email address',
  upi_id: 'UPI ID',
  pan: 'PAN number',
  ifsc: 'IFSC code',
  bank_account: 'bank account number',
  aadhaar_or_12digit_id: '12-digit / Aadhaar-like number',
  phone: 'phone number',
  identity_document_ref: 'identity/ration/voter document number',
  personal_name: 'personal name / kinship label',
  home_geolocation: 'GPS coordinates',
});
