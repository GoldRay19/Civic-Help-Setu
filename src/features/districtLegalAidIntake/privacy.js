/**
 * @file privacy.js
 * @description Privacy-safe input scanning, deterministic redaction for PII and
 * credentials, reference masking, allegation-neutrality guidance, and official
 * legal aid URL validation (#5449).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:acc(?:ount)?|a\/c)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const OTP_PATTERN = /\b(?:otp|one[\s-]?time[\s-]?password|passcode)\b(?:\s+is)?\s*[:=-]?\s*\S+/gi;
const CREDENTIAL_PATTERN = /\b(?:password|pin|cvv|secret_?key|auth_?token)\b\s*[:=-]?\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'otp', pattern: OTP_PATTERN },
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

const ABSOLUTE_ALLEGATION_PATTERNS = [
  { phrase: 'confirmed guilty', suggestion: 'alleged / reported (pending official determination)' },
  { phrase: 'proved fraud', suggestion: 'reported discrepancy / concern raised for verification' },
  { phrase: 'corrupt officer', suggestion: 'concern regarding official handling (request written record)' },
  { phrase: 'illegally rejected', suggestion: 'application marked refused — verify written reasons and rule cited' },
  { phrase: 'definitely eligible', suggestion: 'appears to relate to a published category — official authority determines eligibility' },
  { phrase: 'forged document', suggestion: 'document authenticity questioned — ask authority for verification' },
];

const OFFICIAL_EXACT_HOSTS = new Set([
  'tele-law.in',
  'www.tele-law.in',
  'dslsa.org',
  'www.dslsa.org',
]);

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
 * Deterministically redacts passwords, OTPs, bank/UPI/IFSC numbers, emails,
 * phones, Aadhaar, PAN, and Voter IDs from resident-entered text.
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

  applyMask(OTP_PATTERN, 'otp', '[REDACTED-OTP]');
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
 * Masks an intake or application reference while retaining issuer prefix and trailing digits.
 * @param {string} rawRef
 * @returns {string}
 */
export function maskCaseReference(rawRef) {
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
 * Checks whether resident observations accidentally state unproven allegations
 * or eligibility conclusions as confirmed findings.
 * @param {string} input
 * @returns {{ flagged: boolean, matches: Array<{ phrase: string, suggestion: string }> }}
 */
export function checkNeutralPhrasing(input) {
  const normalized = String(input ?? '').toLowerCase();
  if (!normalized.trim()) return { flagged: false, matches: [] };
  const matches = ABSOLUTE_ALLEGATION_PATTERNS.filter(({ phrase }) =>
    normalized.includes(phrase),
  );
  return { flagged: matches.length > 0, matches };
}

/**
 * Sanitizes a user-submitted text note before storage or export.
 * @param {string} rawText
 * @param {number} [maxLength=600]
 * @returns {{ text: string, piiDetected: boolean, categories: string[], redactionCount: number, neutrality: { flagged: boolean, matches: Array<{ phrase: string, suggestion: string }> } }}
 */
export function sanitizeResidentText(rawText, maxLength = 600) {
  const raw = String(rawText ?? '').trim();
  const scan = scanSensitiveInput(raw);
  const redacted = redactSensitiveText(raw);
  const neutrality = checkNeutralPhrasing(redacted.text);
  return {
    text: redacted.text.slice(0, maxLength),
    piiDetected: scan.blocked || redacted.redactionCount > 0,
    categories: scan.categories.length > 0 ? scan.categories : redacted.categories,
    redactionCount: redacted.redactionCount,
    neutrality,
  };
}

/**
 * Validates that an external URL uses HTTPS, carries no embedded credentials,
 * and targets an official Indian government or published legal services host.
 * @param {string} url
 * @returns {boolean}
 */
export function isVerifiedOfficialUrl(url) {
  try {
    const parsed = new URL(String(url ?? '').trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (/\.(?:gov|nic)\.in$/.test(host)) return true;
    return OFFICIAL_EXACT_HOSTS.has(host);
  } catch {
    return false;
  }
}
