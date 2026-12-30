import { ALLOWED_OFFICIAL_HOSTS, PUBLIC_VIEW_FORBIDDEN_FIELDS } from './catalog.js';

const SENSITIVE_RULES = Object.freeze([
  {
    category: 'credential-or-otp',
    label: 'OTP / Password / PIN / Secret',
    // Bounded quantifiers only to avoid catastrophic backtracking.
    pattern: /\b(?:(?:otp|one[- ]time password|password|passwd|pwd|mpin|atm pin|cvv|secret key|auth token|access token|api[ _-]?key)\s*(?:[:=#-]|\bis\b)\s*\S{1,64}|otp\s+\d{4,8}\b|bearer\s+[A-Za-z0-9._~+/-]{8,128}={0,2})/gi,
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
    pattern: /\b[a-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|kotak|fbl|ptsbi|ptaxis|pthdfc|ptyes|barodampay|federal|pnb|boi|cnrb|indianbank|unionbank|freecharge|airtel|jio)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    category: 'pan',
    label: 'PAN number',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    category: 'pan',
    label: 'PAN number',
    pattern: /\bpan(?:\s*(?:no|number|id|#))?\.?\s*(?:[:=#-]|\bis\b)\s*[a-z]{5}\d{4}[a-z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    category: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    category: 'card-or-bank-number',
    label: 'Bank account / card-like digit sequence',
    // Run before 12-digit Aadhaar rule so 16-digit card numbers never leak trailing digits.
    pattern: /\b\d(?:[ -]?\d){12,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    category: 'passport',
    label: 'Passport-like number',
    pattern: /\bpassport(?:\s*(?:no|number|id|#))?\.?\s*(?:[:=#-]|\bis\b)?\s*[A-Z]\d{7}\b/gi,
    replacement: '[REDACTED-PASSPORT]',
  },
  {
    category: 'account-or-meter-id',
    label: 'Consumer / Account / Meter ID',
    // Require at least one digit in the captured identifier to avoid false positives on prose.
    pattern: /\b(?:consumer(?:\s+(?:no|number|id))?|ca(?:\s+(?:no|number|id))?|account(?:\s+(?:no|number|id))?|acct(?:\s+(?:no|number|id))?|acc(?:\s+(?:no|number|id))?|a\/c(?:\s+(?:no|number|id))?|k(?:\s+(?:no|number))|service\s+(?:connection\s+)?(?:no|number|id)|meter\s+(?:serial(?:\s+(?:no|number|id))?|no|number|id)|ivrs(?:\s+(?:no|number|id))?|usc(?:\s+(?:no|number))?|rr(?:\s+(?:no|number))?|bp(?:\s+(?:no|number))?|bank\s+(?:a\/c|account)(?:\s+(?:no|number))?)\.?(?:\s*(?:[:=#-]|\bis\b)\s*|\s+)(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,24}/gi,
    replacement: '[REDACTED-ID]',
  },
  {
    category: 'aadhaar',
    label: 'Aadhaar-like 12-digit ID',
    pattern: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    category: 'phone',
    label: 'Phone / mobile number',
    pattern: /(?<![\dA-Za-z])(?:\+91[ -]?|0)?[6-9](?:\d{4}[ -]?\d{5}|\d{2}[ -]\d{3}[ -]\d{4}|\d{3}[ -]\d{3}[ -]\d{3})(?![\dA-Za-z])/g,
    replacement: '[REDACTED-PHONE]',
  },
]);

const SHAREABLE_QUERY_KEYS = new Set(['Lang', 'lang', 'uiActionName']);
const SAFE_QUERY_VALUE_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function hasEmbeddedUrlCredentials(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.username || parsed.password);
  } catch {
    return /^[a-z][a-z0-9+.-]*:\/\/[^/\s?#]+:[^/\s?#]+@/i.test(trimmed);
  }
}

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
      if (!categories.includes(rule.category)) {
        categories.push(rule.category);
      }
      if (!labels.includes(rule.label)) {
        labels.push(rule.label);
      }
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
  if (parsed.port) return null;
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
    if (SHAREABLE_QUERY_KEYS.has(key) && SAFE_QUERY_VALUE_PATTERN.test(val)) {
      kept.set(key, val);
    }
  }
  parsed.search = kept.toString();
  parsed.hash = '';
  return parsed.href;
}

const PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizePublicRecord(record = {}) {
  const safe = {};
  const forbidden = new Set(PUBLIC_VIEW_FORBIDDEN_FIELDS);
  for (const [key, value] of Object.entries(record)) {
    if (forbidden.has(key) || PROTOTYPE_KEYS.has(key)) continue;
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
