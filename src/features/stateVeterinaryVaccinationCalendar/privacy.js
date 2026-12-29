/**
 * @file privacy.js
 * @description Privacy-conscious PII/credential detection, deterministic redaction,
 * reference-code masking, official HTTPS .gov.in/.nic.in URL enforcement, and CSV
 * formula-injection neutralization (#6450).
 */

const OFFICIAL_HOST_SUFFIXES = ['.gov.in', '.nic.in'];

const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|pin|mpin|secret_?key|auth_?token)\b\s*[:=]?\s*\S+/gi;
const BANK_ACCOUNT_PATTERN =
  /\b(?:a\/c|acct|account)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{9,18}\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi;
const VOTER_ID_PATTERN = /\b[A-Z]{3}\d{4}\d{3}\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;

const DETECTORS = [
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
];

/**
 * Detects whether free-text contains sensitive personal, financial, or credential data.
 * @param {string} input
 * @returns {{ detected: boolean, categories: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { detected: false, categories: [] };
  const categories = [];
  for (const { category, pattern } of DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) categories.push(category);
    pattern.lastIndex = 0;
  }
  return { detected: categories.length > 0, categories };
}

/**
 * Deterministically redacts personal, identity, financial, and credential patterns.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const maskWith = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  maskWith(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  maskWith(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-ACCOUNT]');
  maskWith(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  maskWith(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  maskWith(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  maskWith(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  maskWith(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  maskWith(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  maskWith(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  maskWith(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks a user-entered enquiry/ear-tag/receipt reference code so only a short tail stays visible.
 * @param {string} rawReference
 * @returns {{ masked: string, redactionCount: number, categories: string[] }}
 */
export function maskReferenceCode(rawReference) {
  const trimmed = String(rawReference ?? '').trim();
  if (!trimmed) return { masked: 'REF-UNSPECIFIED', redactionCount: 0, categories: [] };

  const redacted = redactSensitiveText(trimmed);
  const cleaned = redacted.text;
  if (redacted.redactionCount > 0) {
    return {
      masked: cleaned,
      redactionCount: redacted.redactionCount,
      categories: redacted.categories,
    };
  }

  const segments = cleaned.split('/');
  if (segments.length >= 2) {
    const maskedSegments = segments.map((segment, index) => {
      if (index === 0) return segment.slice(0, 6);
      if (index === segments.length - 1) {
        const tail = segment.slice(-3);
        return segment.length > 3 ? `***${tail}` : '***';
      }
      return '***';
    });
    return { masked: maskedSegments.join('/'), redactionCount: 0, categories: [] };
  }

  if (cleaned.length <= 4) {
    return { masked: `${cleaned.slice(0, 1)}***`, redactionCount: 0, categories: [] };
  }
  return { masked: `***${cleaned.slice(-4)}`, redactionCount: 0, categories: [] };
}

/**
 * Checks whether a URL uses HTTPS and points to an Indian government domain (.gov.in / .nic.in).
 * @param {string} urlString
 * @returns {{ valid: boolean, isOfficialDomain: boolean, hostname: string, reason: string }}
 */
export function validateOfficialSourceUrl(urlString) {
  const raw = String(urlString ?? '').trim();
  if (!raw) {
    return { valid: false, isOfficialDomain: false, hostname: '', reason: 'Missing source URL.' };
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      valid: false,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Source URL is not a valid absolute URL.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      isOfficialDomain: false,
      hostname,
      reason: 'Only HTTPS source URLs are accepted.',
    };
  }

  const isOfficialDomain = OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
  );

  return {
    valid: true,
    isOfficialDomain,
    hostname,
    reason: isOfficialDomain ? '' : 'Hostname is not an official .gov.in or .nic.in domain.',
  };
}

/**
 * Returns a safe HTTPS URL for href attributes, or an empty string if invalid/unsafe.
 * @param {string} urlString
 * @returns {string}
 */
export function safeExternalUrl(urlString) {
  const check = validateOfficialSourceUrl(urlString);
  return check.valid ? String(urlString).trim() : '';
}

/**
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR) and quotes CSV cells safely.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
