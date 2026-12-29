import { ALLOWED_OFFICIAL_HOSTS, PUBLIC_VIEW_FORBIDDEN_FIELDS } from './catalog.js';

// All quantifiers are explicitly bounded to prevent catastrophic regex backtracking.
const SENSITIVE_RULES = Object.freeze([
  {
    category: 'credential-or-otp',
    label: 'OTP / Password / PIN / Token',
    pattern:
      /\b(?:otp|one[- ]time password|password|passwd|pwd|mpin|atm pin|cvv|secret key|auth token|bearer)\s*[:=#-]?\s*\S{1,64}/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    category: 'email',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,120}\.[A-Z]{2,24}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    category: 'upi',
    label: 'UPI ID',
    pattern:
      /\b[a-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|kotak|fbl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    category: 'pan',
    label: 'PAN number',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    category: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    category: 'aadhaar',
    label: 'Aadhaar-like 12-digit ID',
    pattern: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    category: 'passport',
    label: 'Passport-like number',
    pattern: /\bpassport(?:\s*(?:no|number|id|#))?\s*[:=#-]?\s*[A-Z]\d{7}\b/gi,
    replacement: '[REDACTED-PASSPORT]',
  },
  {
    category: 'case-or-docket-id',
    label: 'Case / Filing / Diary / Docket / Account reference',
    pattern:
      /\b(?:(?:case|diary|filing|docket|complaint|bank\s*a\/c|bank\s*account|account)\s*(?:no|number|id|#)?\s*[:=#/-]?\s*[A-Z0-9/-]{3,32}|(?:cc|fa|rp|ea)\s*[/#:= -]\s*(?=[A-Z0-9/-]{0,31}\d)[A-Z0-9/-]{2,32})\b/gi,
    replacement: '[REDACTED-CASE-OR-ACCOUNT-REF]',
  },
  {
    category: 'party-or-address',
    label: 'Named party or street address label',
    pattern:
      /\b(?:complainant|petitioner|appellant|opposite party|respondent|address)\s*[:=-]\s*[^\n,;]{2,80}/gi,
    replacement: '[REDACTED-PARTY-OR-ADDRESS]',
  },
  {
    category: 'card-or-bank-number',
    label: 'Bank account / card-like digit sequence',
    pattern: /\b(?:\d[ -]?){13,19}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    category: 'phone',
    label: 'Phone / mobile number',
    pattern: /(?:\+91[ -]?)?(?<![\dA-Za-z])[6-9]\d{9}(?![\dA-Za-z])/g,
    replacement: '[REDACTED-PHONE]',
  },
]);

const SHAREABLE_QUERY_KEYS = new Set(['lang', 'Lang']);

export function detectSensitiveData(value) {
  const text = String(value ?? '');
  if (!text) {
    return { hasSensitiveData: false, categories: [], labels: [] };
  }
  const categories = [];
  const labels = [];
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (matcher.test(text)) {
      categories.push(rule.category);
      labels.push(rule.label);
    }
  }
  return {
    hasSensitiveData: categories.length > 0,
    categories,
    labels,
  };
}

export function redactSensitiveText(value) {
  let text = String(value ?? '');
  if (!text) return '';
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    text = text.replace(matcher, rule.replacement);
  }
  return text;
}

export function safeOfficialHttpsUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  const normalizedHost = parsed.hostname.toLowerCase();
  const allowedSet = new Set(allowedHosts.map((host) => String(host).toLowerCase()));
  if (!allowedSet.has(normalizedHost)) return null;
  return parsed.href;
}

export function safeShareableOfficialUrl(rawUrl, allowedHosts = ALLOWED_OFFICIAL_HOSTS) {
  const safe = safeOfficialHttpsUrl(rawUrl, allowedHosts);
  if (!safe) return null;
  const parsed = new URL(safe);
  const kept = new URLSearchParams();
  for (const [key, val] of parsed.searchParams.entries()) {
    if (SHAREABLE_QUERY_KEYS.has(key)) {
      kept.set(key, val);
    }
  }
  parsed.search = kept.toString();
  parsed.hash = '';
  return parsed.href;
}

export function sanitizePublicRecord(record = {}) {
  const safe = {};
  const forbidden = new Set(PUBLIC_VIEW_FORBIDDEN_FIELDS);
  for (const [key, value] of Object.entries(record)) {
    if (forbidden.has(key)) continue;
    if (typeof value === 'string') {
      safe[key] = redactSensitiveText(value).trim();
    } else if (typeof value === 'number' || typeof value === 'boolean' || value === null) {
      safe[key] = value;
    } else if (Array.isArray(value)) {
      safe[key] = value
        .filter((item) => typeof item === 'string')
        .map((item) => redactSensitiveText(item).trim());
    }
  }
  return safe;
}
