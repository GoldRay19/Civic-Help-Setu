/**
 * @file privacy.js
 * @description Privacy-first PII/credential detection, deterministic redaction,
 * reference masking, official URL verification, and source-provenance validation
 * for the Public Community Asset Lease Renewal & Fee Disclosure Register (#5459).
 */

export const MAX_SOURCE_AGE_DAYS = 90;

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const PASSPORT_PATTERN = /\b([A-PR-WY][1-9]\d{6})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|pin|secret_?key|auth_?token|bearer)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'passport', pattern: PASSPORT_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
];

const PROHIBITED_FIELD_KEYS = Object.freeze([
  'password',
  'passcode',
  'otp',
  'pin',
  'aadhaar',
  'pan',
  'voterid',
  'passport',
  'bankaccount',
  'ifsc',
  'biometric',
  'token',
]);

/**
 * Checks whether text contains sensitive PII or credential patterns without mutating it.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [] };

  const categories = [];
  for (const { category, pattern } of SENSITIVE_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories };
}

/**
 * Strips prohibited sensitive keys from arbitrary form/record objects before storage or export.
 * @param {Record<string, unknown>} payload
 * @returns {{ sanitized: Record<string, unknown>, removedKeys: string[] }}
 */
export function stripProhibitedFields(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { sanitized: {}, removedKeys: [] };
  }

  const sanitized = {};
  const removedKeys = [];

  for (const [key, value] of Object.entries(payload)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    const isProhibited = PROHIBITED_FIELD_KEYS.some((field) => normalizedKey.includes(field));
    if (isProhibited) {
      removedKeys.push(key);
    } else {
      sanitized[key] = value;
    }
  }

  return { sanitized, removedKeys };
}

/**
 * Deterministically redacts emails, phone numbers, national IDs, IFSC/UPI,
 * and credential-like key-value pairs from free text.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const applyMask = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  applyMask(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  applyMask(PASSPORT_PATTERN, 'passport', '[REDACTED-PASSPORT]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks an asset lease or notice reference while keeping structural prefix and trailing digits.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskLeaseReference(rawRef) {
  const { text: cleaned } = redactSensitiveText(String(rawRef ?? '').trim());
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (cleaned.includes('***')) return cleaned;

  const segments = cleaned.split(/([/-])/);
  if (segments.length >= 3) {
    const lastIdx = segments.length - 1;
    return segments
      .map((seg, idx) => {
        if (seg === '/' || seg === '-') return seg;
        if (idx === 0 && /^[A-Za-z]{2,10}$/.test(seg)) return seg;
        if (idx === lastIdx && seg.length >= 2) return `***${seg.slice(-2)}`;
        return '***';
      })
      .join('');
  }

  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
}

/**
 * Masks an acknowledgement reference number for safe public/local display.
 * @param {string} rawAck
 * @returns {string}
 */
export function maskAcknowledgementRef(rawAck) {
  const { text: cleaned } = redactSensitiveText(String(rawAck ?? '').trim());
  if (!cleaned) return 'ACK-UNSPECIFIED';
  if (cleaned.includes('***')) return cleaned;

  if (cleaned.length <= 5) return `***${cleaned.slice(-2)}`;
  const prefix = cleaned.match(/^[A-Za-z]{2,8}[-/]?/)?.[0] || cleaned.slice(0, 2);
  return `${prefix}***${cleaned.slice(-3)}`;
}

/**
 * Normalizes a submitted contributor or role label to a privacy-safe alias.
 * @param {string} rawLabel
 * @param {string} [fallback='Anonymous Resident']
 * @returns {{ label: string, piiDetected: boolean, categories: string[] }}
 */
export function sanitizeRoleAlias(rawLabel, fallback = 'Anonymous Resident') {
  const raw = String(rawLabel ?? '').trim();
  if (!raw) return { label: fallback, piiDetected: false, categories: [] };

  const scan = scanSensitiveInput(raw);
  if (scan.blocked) {
    return {
      label: `${fallback} (identifier redacted)`,
      piiDetected: true,
      categories: scan.categories,
    };
  }

  return {
    label: raw.slice(0, 60),
    piiDetected: false,
    categories: [],
  };
}

/**
 * Validates that an official source URL uses HTTPS on an authoritative government domain.
 * @param {string} url
 * @returns {boolean}
 */
export function isVerifiedOfficialUrl(url) {
  try {
    const parsed = new URL(String(url ?? '').trim());
    if (parsed.protocol !== 'https:') return false;
    return /\.(?:gov|nic)\.in$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Parses an ISO date string (YYYY-MM-DD or full ISO timestamp) safely into UTC midnight ms.
 * @param {string} value
 * @returns {number | null}
 */
export function parseIsoDateMs(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(trimmed)) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00Z` : trimmed;
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Evaluates source freshness and detects stale or unavailable sources.
 * @param {object} source
 * @param {string | Date} [referenceDate]
 * @param {number} [maxAgeDays]
 * @returns {{ freshness: 'fresh' | 'stale' | 'unavailable' | 'unknown', ageDays: number | null, warning: string | null }}
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = new Date().toISOString().slice(0, 10),
  maxAgeDays = MAX_SOURCE_AGE_DAYS,
) {
  if (!source || source.availabilityStatus === 'unavailable') {
    return {
      freshness: 'unavailable',
      ageDays: null,
      warning:
        'Official source feed is currently unavailable. Do not rely on cached placeholders; verify directly with the issuing authority or file a formal enquiry.',
    };
  }

  const refMs =
    referenceDate instanceof Date ? referenceDate.getTime() : parseIsoDateMs(String(referenceDate));
  const verifiedMs = parseIsoDateMs(source.lastVerifiedDate);

  if (verifiedMs === null || refMs === null) {
    return {
      freshness: 'unknown',
      ageDays: null,
      warning:
        'Verification date is missing or invalid. Treat this source as unconfirmed until verified directly on the official portal.',
    };
  }

  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / (1000 * 60 * 60 * 24)));
  if (ageDays > maxAgeDays) {
    return {
      freshness: 'stale',
      ageDays,
      warning: `Stale source warning: last verified ${ageDays} days ago (exceeds the ${maxAgeDays}-day verification window). Re-check the official portal before citing fees, deadlines, or status.`,
    };
  }

  return {
    freshness: 'fresh',
    ageDays,
    warning: null,
  };
}

/**
 * Validates required official source provenance fields for issue #5459.
 * @param {object} source
 * @param {string | Date} [referenceDate]
 * @returns {{ valid: boolean, errors: string[], warnings: string[], freshness: string, ageDays: number | null }}
 */
export function validateSourceRecord(source, referenceDate) {
  const errors = [];
  const warnings = [];

  if (!source || typeof source !== 'object') {
    return {
      valid: false,
      errors: ['Source record must be a non-null object.'],
      warnings: [],
      freshness: 'unknown',
      ageDays: null,
    };
  }

  if (!String(source.title ?? '').trim()) {
    errors.push('Source title is required.');
  }
  if (!String(source.jurisdiction ?? '').trim()) {
    errors.push('Source jurisdiction is required.');
  }
  if (!isVerifiedOfficialUrl(source.officialUrl)) {
    errors.push('Official URL must use https:// on a verified .gov.in or .nic.in domain.');
  }
  if (parseIsoDateMs(source.publicationOrEffectiveDate) === null) {
    errors.push('Publication or effective date must be a valid ISO-8601 date.');
  }
  if (
    source.availabilityStatus !== 'unavailable' &&
    parseIsoDateMs(source.lastVerifiedDate) === null
  ) {
    errors.push('Last-verified date must be a valid ISO-8601 date when source is available.');
  }

  const freshnessInfo = evaluateSourceFreshness(source, referenceDate);
  if (freshnessInfo.warning) {
    warnings.push(freshnessInfo.warning);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    freshness: freshnessInfo.freshness,
    ageDays: freshnessInfo.ageDays,
  };
}
