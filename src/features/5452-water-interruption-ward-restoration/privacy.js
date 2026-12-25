/**
 * @file privacy.js
 * @description Privacy-by-default sensitive input scanning, deterministic redaction,
 * reference identifier masking, and official HTTPS government URL validation for
 * Issue #5452: Public Water Supply Interruption Notice and Ward Restoration Accountability Dashboard.
 */

const CREDENTIAL_PATTERNS = [
  {
    code: 'credential',
    label: 'password, passcode, or auth token',
    pattern: /\b(?:password|passcode|secret[\s_-]?key|auth[\s_-]?token|api[\s_-]?key)\b\s*[:=]?\s*\S+/gi,
  },
  {
    code: 'otp',
    label: 'OTP, PIN, MPIN, or CVV',
    pattern: /\b(?:otp|one[\s-]?time[\s-]?password|upi[\s-]?pin|mpin|cvv|pin)\b\s*(?:is|code|:|=|#)?\s*\d{3,8}/gi,
  },
  {
    code: 'aadhaar_spaced',
    label: '12-digit Aadhaar-like identity number',
    pattern: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
  },
  {
    code: 'aadhaar_compact',
    label: '12-digit identity number',
    pattern: /\b\d{12}\b/g,
  },
  {
    code: 'pan',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    code: 'voter_id',
    label: 'Voter ID-like number',
    pattern: /\b[A-Z]{3}\d{7}\b/gi,
  },
  {
    code: 'card',
    label: 'payment card number',
    pattern: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g,
  },
  {
    code: 'bank_account',
    label: 'bank account number',
    pattern: /\b(?:bank\s*account|account\s*no\.?|acct\.?\s*no\.?|a\/c\s*no\.?)\s*[:=#-]?\s*[A-Z0-9]{6,20}\b/gi,
  },
  {
    code: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
  },
  {
    code: 'upi',
    label: 'UPI ID',
    pattern: /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|kotak)\b/gi,
  },
];

const CONTACT_PATTERNS = [
  {
    code: 'email',
    label: 'email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    code: 'phone',
    label: 'personal phone number',
    pattern: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
  },
  {
    code: 'door_number',
    label: 'exact house, flat, or door number',
    pattern: /\b(?:flat|house|door|plot|apt|apartment)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi,
  },
];

/** Codes that MUST be blocked from being accepted or persisted in forms. */
export const BLOCKED_SECRET_CODES = Object.freeze([
  'credential',
  'otp',
  'aadhaar_spaced',
  'aadhaar_compact',
  'pan',
  'voter_id',
  'card',
  'bank_account',
  'ifsc',
  'upi',
]);

/**
 * Scans text for credentials, full identity numbers, financial identifiers,
 * contact info, and household door numbers without mutating the input.
 *
 * @param {string} input
 * @returns {{
 *   blocked: boolean,
 *   hasSensitiveData: boolean,
 *   blockedCategories: string[],
 *   categories: string[],
 *   labels: string[],
 * }}
 */
export function scanSensitiveInput(input) {
  const text = String(input ?? '');
  if (!text.trim()) {
    return {
      blocked: false,
      hasSensitiveData: false,
      blockedCategories: [],
      categories: [],
      labels: [],
    };
  }

  const blockedSet = new Set();
  const categorySet = new Set();
  const labelSet = new Set();

  for (const item of CREDENTIAL_PATTERNS) {
    item.pattern.lastIndex = 0;
    if (item.pattern.test(text)) {
      blockedSet.add(item.code);
      categorySet.add(item.code);
      labelSet.add(item.label);
    }
    item.pattern.lastIndex = 0;
  }

  for (const item of CONTACT_PATTERNS) {
    item.pattern.lastIndex = 0;
    if (item.pattern.test(text)) {
      categorySet.add(item.code);
      labelSet.add(item.label);
    }
    item.pattern.lastIndex = 0;
  }

  return {
    blocked: blockedSet.size > 0,
    hasSensitiveData: categorySet.size > 0,
    blockedCategories: [...blockedSet],
    categories: [...categorySet],
    labels: [...labelSet],
  };
}

/**
 * Deterministically redacts credentials, full IDs, financial strings, personal
 * contacts, and exact door/flat numbers from free-text entries or exports.
 *
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) {
    return { text: '', redactionCount: 0, categories: [] };
  }

  let redactionCount = 0;
  const categories = new Set();

  const replaceWith = (regex, code, replacement) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(code);
      return typeof replacement === 'function' ? replacement(...args) : replacement;
    });
    regex.lastIndex = 0;
  };

  replaceWith(CREDENTIAL_PATTERNS[0].pattern, 'credential', '[REDACTED-CREDENTIAL]');
  replaceWith(CREDENTIAL_PATTERNS[1].pattern, 'otp', '[REDACTED-OTP-PIN]');
  replaceWith(CREDENTIAL_PATTERNS[6].pattern, 'card', '[REDACTED-CARD]');
  replaceWith(CREDENTIAL_PATTERNS[7].pattern, 'bank_account', '[REDACTED-ACCOUNT]');
  replaceWith(CREDENTIAL_PATTERNS[2].pattern, 'aadhaar_spaced', '[REDACTED-ID]');
  replaceWith(CREDENTIAL_PATTERNS[3].pattern, 'aadhaar_compact', '[REDACTED-ID]');
  replaceWith(CREDENTIAL_PATTERNS[4].pattern, 'pan', '[REDACTED-PAN]');
  replaceWith(CREDENTIAL_PATTERNS[5].pattern, 'voter_id', '[REDACTED-ID]');
  replaceWith(CREDENTIAL_PATTERNS[8].pattern, 'ifsc', '[REDACTED-IFSC]');
  replaceWith(CREDENTIAL_PATTERNS[9].pattern, 'upi', '[REDACTED-UPI]');
  replaceWith(CONTACT_PATTERNS[0].pattern, 'email', '[REDACTED-EMAIL]');
  replaceWith(CONTACT_PATTERNS[1].pattern, 'phone', '[REDACTED-PHONE]');
  replaceWith(CONTACT_PATTERNS[2].pattern, 'door_number', '[REDACTED-ADDRESS]');

  return {
    text,
    redactionCount,
    categories: [...categories],
  };
}

/**
 * Masks complaint/notice/consumer references by default so full identifiers
 * are not displayed or exported unless the user intentionally reviews them locally.
 *
 * @param {string} rawRef
 * @param {{ keepLast?: number }} [options]
 * @returns {string}
 */
export function maskReference(rawRef, { keepLast = 3 } = {}) {
  const cleaned = redactSensitiveText(String(rawRef ?? '').trim()).text;
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (cleaned.includes('[REDACTED-')) return cleaned;

  const segments = cleaned.split('/');
  if (segments.length > 1) {
    return segments
      .map((seg, idx) => {
        if (idx === 0 && seg.length <= 5) return seg;
        if (idx === segments.length - 1 && seg.length > keepLast) {
          return `${'*'.repeat(Math.max(3, seg.length - keepLast))}${seg.slice(-keepLast)}`;
        }
        return seg.length <= 2 ? seg : '***';
      })
      .join('/');
  }

  if (cleaned.length <= keepLast) return '***';
  return `${'*'.repeat(Math.max(3, Math.min(6, cleaned.length - keepLast)))}${cleaned.slice(-keepLast)}`;
}

/**
 * Validates that a URL uses HTTPS and points to an authentic Indian government
 * domain (`.gov.in` or `.nic.in`), rejecting lookalike subdomains such as
 * `water.gov.in.evil.example`, HTTP links, and script/data URIs.
 *
 * @param {string} rawUrl
 * @returns {{ valid: boolean, normalizedUrl: string, hostname: string, reason: string }}
 */
export function validateOfficialGovernmentUrl(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: '', hostname: '', reason: 'Source URL is missing.' };
  }

  if (/^(?:javascript|data|vbscript):/i.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: '',
      reason: 'Unsafe URL protocol is not allowed.',
    };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: '',
      reason: 'Source URL is not a valid absolute URL.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: parsed.hostname.toLowerCase(),
      reason: 'Official source URL must use HTTPS.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: parsed.hostname.toLowerCase(),
      reason: 'Official source URL must not contain embedded credentials.',
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const isOfficialHost =
    hostname === 'gov.in' ||
    hostname === 'nic.in' ||
    hostname.endsWith('.gov.in') ||
    hostname.endsWith('.nic.in');

  if (!isOfficialHost) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname,
      reason: 'URL hostname must end with .gov.in or .nic.in.',
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.href,
    hostname,
    reason: 'Valid HTTPS official government domain.',
  };
}
