/**
 * @file privacy.js
 * @description Privacy-safe identifier masking, PII/credential detection, deterministic
 * redaction, allegation-language caution check, and official URL validation for the
 * District Public Veterinary Service Coverage and Mobile Camp Notice Hub (#5457).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN =
  /\b(?:password|passcode|otp|pin|mpin|secret_?key|auth_?token)\b\s*[:=]?\s*\S+/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:a\/c|acct|account)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{9,18}\b/gi;

const SENSITIVE_DETECTORS = [
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
];

const OFFICIAL_HOST_SUFFIXES = ['.gov.in', '.nic.in'];

/**
 * Checks whether free text contains sensitive identity, contact, financial, or credential data.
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
 * Deterministically redacts emails, phones, national IDs, bank/IFSC/UPI details, and credentials.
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
  applyMask(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-ACCOUNT]');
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
 * Masks an acknowledgement or enquiry reference code so only a short structural tail remains visible.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskReferenceCode(rawRef) {
  const { text: cleaned } = redactSensitiveText(String(rawRef ?? '').trim());
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (cleaned.includes('***')) return cleaned;

  const segments = cleaned.split('/');
  if (segments.length >= 2) {
    return segments
      .map((segment, index) => {
        if (index === 0) return segment.slice(0, 8);
        if (index === segments.length - 1) {
          const tail = segment.slice(-3);
          return segment.length > 3 ? `***${tail}` : '***';
        }
        return '***';
      })
      .join('/');
  }

  if (cleaned.length <= 4) return `${cleaned.slice(0, 1)}***`;
  return `***${cleaned.slice(-4)}`;
}

/**
 * Validates that a source URL uses HTTPS and checks whether its hostname belongs to
 * an official Indian government domain (.gov.in or .nic.in).
 * @param {string} urlString
 * @returns {{ valid: boolean, isOfficialDomain: boolean, hostname: string, reason: string }}
 */
export function validateOfficialSourceUrl(urlString) {
  const raw = String(urlString ?? '').trim();
  if (!raw) {
    return {
      valid: false,
      isOfficialDomain: false,
      hostname: '',
      reason: 'Missing source URL.',
    };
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

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      isOfficialDomain: false,
      hostname: parsed.hostname.toLowerCase(),
      reason: 'Only HTTPS source URLs are accepted.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const isOfficialDomain = OFFICIAL_HOST_SUFFIXES.some(
    (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
  );

  return {
    valid: true,
    isOfficialDomain,
    hostname,
    reason: isOfficialDomain
      ? 'Official government HTTPS domain verified syntactically.'
      : 'HTTPS URL is valid, but hostname is outside .gov.in / .nic.in — verify authority manually.',
  };
}

/**
 * Detects phrasing that may state unverified allegations or definitive legal/medical findings,
 * so the UI can warn users that community observations are not official findings.
 * @param {string} text
 * @returns {{ flagged: boolean, guidance: string }}
 */
export function checkObservationCaution(text) {
  const raw = String(text ?? '');
  const allegationPattern =
    /\b(corrupt|bribe|fraud|scam|guilty|negligent|criminal|outbreak confirmed|confirmed epidemic|illegal)\b/i;
  if (!allegationPattern.test(raw)) {
    return { flagged: false, guidance: '' };
  }
  return {
    flagged: true,
    guidance:
      'Describe observable service facts (date, area, published notice gap) instead of allegations or unverified findings. Route suspected cruelty or emergencies directly to official authorities.',
  };
}

/**
 * Sanitizes a user-supplied community observation or private note before local storage/export.
 * @param {string} rawText
 * @param {number} maxLength
 * @returns {{ text: string, redactionCount: number, categories: string[], caution: { flagged: boolean, guidance: string } }}
 */
export function sanitizeUserNote(rawText, maxLength = 600) {
  const clipped = String(rawText ?? '').slice(0, maxLength).trim();
  const redacted = redactSensitiveText(clipped);
  const caution = checkObservationCaution(redacted.text);
  return {
    ...redacted,
    caution,
  };
}
