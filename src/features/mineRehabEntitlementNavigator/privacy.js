/**
 * @file privacy.js
 * @description Data-minimization, PII/identity-document detection, deterministic redaction,
 * masked reference helpers, and strict official HTTPS URL validation for the
 * Public Mine Rehabilitation & Resettlement Entitlement Document Navigator (#6211).
 *
 * This module ensures communities never accidentally store or print Aadhaar numbers,
 * PAN, Voter ID, passport numbers, bank account numbers, IFSC codes, UPI handles,
 * emails, phone numbers, passwords/OTPs, or personal case file identifiers.
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi;
const VOTER_ID_PATTERN = /\b[A-Z]{3}\d{4}\d{3}\b/gi;
const PASSPORT_PATTERN = /\b[A-Z]\d{7}\b/gi;
const IFSC_PATTERN = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const BANK_ACCOUNT_PATTERN = /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi;
const RATION_CARD_PATTERN = /\b(?:ration|bpl|apl)\s*(?:card|no\.?|number|#|:)?\s*[A-Z0-9-]{6,20}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|cvv|secret_?key|auth_?token|api_?key)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'ration_card', pattern: RATION_CARD_PATTERN },
  { category: 'bank_account', pattern: BANK_ACCOUNT_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'passport', pattern: PASSPORT_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
];

const OFFICIAL_HOST_SUFFIXES = ['.gov.in', '.nic.in'];
const OFFICIAL_EXACT_HOSTS = new Set(['gov.in', 'nic.in']);

const SENSITIVE_KEY_PATTERN =
  /^(password|passcode|otp|pin|cvv|secret|token|aadhaar|pan|voterid|passport|bankaccount|ifsc|upi|email|phone|rationcard|beneficiaryid|casefile)$/i;

/**
 * Scans arbitrary text for sensitive PII, identity document numbers, or credentials.
 * Does not mutate the input.
 *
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
 * Deterministically redacts emails, phones, identity numbers, bank details,
 * ration card numbers, UPI handles, and credentials.
 *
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
  applyMask(RATION_CARD_PATTERN, 'ration_card', '[REDACTED-RATION-CARD]');
  applyMask(BANK_ACCOUNT_PATTERN, 'bank_account', '[REDACTED-ACCOUNT]');
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-VOTER-ID]');
  applyMask(PASSPORT_PATTERN, 'passport', '[REDACTED-PASSPORT]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-2)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Masks an acknowledgement or notice reference while preserving only the issuing prefix
 * and final two characters for safe local tracking.
 *
 * @param {string} rawRef
 * @returns {string}
 */
export function maskReferenceCode(rawRef) {
  const cleaned = redactSensitiveText(String(rawRef ?? '').trim()).text;
  if (!cleaned) return 'REF-UNSPECIFIED';
  const segments = cleaned.split('/');
  if (segments.length <= 1) {
    if (cleaned.length <= 4) return '****';
    return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
  }
  const head = segments[0];
  const last = segments[segments.length - 1];
  const tailMasked = last.length <= 2 ? '**' : `***${last.slice(-2)}`;
  return `${head}/…/${tailMasked}`;
}

/**
 * Validates that a source URL uses HTTPS, contains no embedded credentials,
 * and checks whether it resolves to an official `.gov.in` or `.nic.in` domain.
 *
 * @param {string} rawUrl
 * @returns {{
 *   valid: boolean,
 *   isOfficialDomain: boolean,
 *   status: 'verified_official_domain' | 'non_official_domain' | 'insecure_http' | 'invalid_url' | 'missing',
 *   normalizedUrl: string
 * }}
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, isOfficialDomain: false, status: 'missing', normalizedUrl: '' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) {
      return { valid: false, isOfficialDomain: false, status: 'invalid_url', normalizedUrl: '' };
    }
    if (parsed.protocol === 'http:') {
      return { valid: false, isOfficialDomain: false, status: 'insecure_http', normalizedUrl: '' };
    }
    if (parsed.protocol !== 'https:') {
      return { valid: false, isOfficialDomain: false, status: 'invalid_url', normalizedUrl: '' };
    }
    const host = parsed.hostname.toLowerCase();
    const isOfficialDomain =
      OFFICIAL_EXACT_HOSTS.has(host) ||
      OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
    return {
      valid: isOfficialDomain,
      isOfficialDomain,
      status: isOfficialDomain ? 'verified_official_domain' : 'non_official_domain',
      normalizedUrl: parsed.toString(),
    };
  } catch {
    return { valid: false, isOfficialDomain: false, status: 'invalid_url', normalizedUrl: '' };
  }
}

/**
 * Recursively sanitizes an object for safe local persistence, export, or logging.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
export function sanitizeForStorage(value) {
  if (typeof value === 'string') {
    return redactSensitiveText(value).text;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForStorage(item));
  }
  if (value && typeof value === 'object') {
    const safe = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        safe[key] = '[REDACTED-FIELD]';
      } else {
        safe[key] = sanitizeForStorage(val);
      }
    }
    return safe;
  }
  return value;
}

/**
 * Rejects file attachments that resemble identity documents or personal case files.
 *
 * @param {string} filename
 * @returns {{ allowed: boolean, reason: string }}
 */
export function checkDisallowedAttachmentName(filename) {
  const name = String(filename ?? '').toLowerCase();
  if (!name.trim()) return { allowed: false, reason: 'Empty filename.' };
  const blockedKeywords = [
    'aadhaar',
    'aadhar',
    'pan',
    'passport',
    'voter',
    'epic',
    'ration',
    'bank',
    'passbook',
    'cheque',
    'beneficiary',
    'casefile',
    'case_file',
    'case-file',
    'signature',
    'thumbprint',
  ];
  const hit = blockedKeywords.find((word) => name.includes(word));
  if (hit) {
    return {
      allowed: false,
      reason: `Do not upload or record personal identity or case files (matched "${hit}"). Keep only public notice dates and masked acknowledgement references.`,
    };
  }
  return { allowed: true, reason: 'Filename does not match blocked identity-document keywords.' };
}
