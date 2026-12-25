/**
 * @file privacy.js
 * @description Privacy-safe identifier masking, PII/credential detection, deterministic
 * redaction, and official portal URL verification for the Government Land Survey
 * Boundary Notice and Objection Preparation Workspace (#5472).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

/**
 * Scans text for sensitive PII or credential patterns without mutating it.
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
 * Deterministically redacts emails, phones, national IDs, UPI/IFSC, and credential strings.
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
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-4)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks an affected parcel reference (Survey/Gat/Khasra/Gata/TS No.) so full
 * identifying digits are not exposed by default while preserving structural context.
 * @param {string} rawParcelRef
 * @returns {string}
 */
export function maskParcelReference(rawParcelRef) {
  const { text: cleaned } = redactSensitiveText(String(rawParcelRef ?? '').trim());
  if (!cleaned) return 'PARCEL-UNSPECIFIED';
  if (/^\*+$/.test(cleaned) || cleaned.includes('***')) return cleaned;

  const prefixMatch = cleaned.match(
    /^(Survey(?:\s+No\.?)?|Gat(?:\s+No\.?)?|Khasra(?:\s+No\.?)?|Gata(?:\s+No\.?)?|T\.?S\.?(?:\s+No\.?)?|Plot(?:\s+No\.?)?|RS(?:\s+No\.?)?|Dag(?:\s+No\.?)?|Khata(?:\s+No\.?)?|Chak(?:\s+No\.?)?|Murabba(?:\s+No\.?)?)\s*/i,
  );
  const prefix = prefixMatch ? `${prefixMatch[1].trim()} ` : 'PARCEL-';
  const remainder = (prefixMatch ? cleaned.slice(prefixMatch[0].length) : cleaned).trim();

  if (!remainder) return `${prefix.trim()}-***`;
  if (remainder.length <= 2) return `${prefix}***`;

  const slashParts = remainder.split('/');
  if (slashParts.length > 1) {
    const tail = slashParts[slashParts.length - 1];
    const maskedTail = tail.length > 2 ? `*${tail.slice(-1)}` : tail;
    return `${prefix}***/${maskedTail}`;
  }

  return `${prefix}***${remainder.slice(-2)}`;
}

/**
 * Masks a notice or survey file reference while keeping issuer prefix and trailing digits.
 * @param {string} rawSurveyRef
 * @returns {string}
 */
export function maskSurveyReference(rawSurveyRef) {
  const { text: cleaned } = redactSensitiveText(String(rawSurveyRef ?? '').trim());
  if (!cleaned) return 'SURV-REF-UNSPECIFIED';
  if (cleaned.includes('***')) return cleaned;

  const segments = cleaned.split(/([/-])/);
  if (segments.length >= 3) {
    const lastIdx = segments.length - 1;
    return segments
      .map((seg, idx) => {
        if (seg === '/' || seg === '-') return seg;
        if (idx === 0 && /^[A-Za-z]{2,8}$/.test(seg)) return seg;
        if (idx === lastIdx && seg.length >= 2) return `***${seg.slice(-2)}`;
        return '***';
      })
      .join('');
  }

  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
}

/**
 * Normalizes a related party label into a privacy-safe role/alias label.
 * @param {string} rawLabel
 * @param {string} [fallbackAlias='Related Party']
 * @returns {{ label: string, piiDetected: boolean, categories: string[] }}
 */
export function sanitizePartyLabel(rawLabel, fallbackAlias = 'Related Party') {
  const raw = String(rawLabel ?? '').trim();
  const scan = scanSensitiveInput(raw);
  const redacted = redactSensitiveText(raw);

  if (!raw) {
    return { label: fallbackAlias, piiDetected: false, categories: [] };
  }

  if (scan.blocked) {
    return {
      label: `${fallbackAlias} (identifier redacted)`,
      piiDetected: true,
      categories: scan.categories,
    };
  }

  return {
    label: redacted.text.slice(0, 80),
    piiDetected: false,
    categories: [],
  };
}

/**
 * Validates that an external portal URL uses HTTPS on an official Indian government domain.
 * @param {string} url
 * @returns {boolean}
 */
export function isVerifiedOfficialUrl(url) {
  try {
    const parsed = new URL(String(url ?? ''));
    if (parsed.protocol !== 'https:') return false;
    return /\.(?:gov|nic)\.in$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}
