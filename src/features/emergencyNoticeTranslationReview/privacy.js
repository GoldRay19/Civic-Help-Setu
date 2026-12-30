/**
 * @file privacy.js
 * @description Privacy, link-safety, and export safeguards for the Emergency Notice
 * Translation & Plain-Language Review Workspace (Issue #8050).
 */

const BLOCKED_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'shorturl.at',
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'ndma.gov.in',
  'mausam.imd.gov.in',
  'cwc.gov.in',
  'incois.gov.in',
  'ndrf.gov.in',
  'asdma.assam.gov.in',
  'asdma.gov.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const REDACTION_PATTERNS = Object.freeze([
  {
    key: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b(?:\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'email',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    pattern:
      /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'secret_or_otp',
    label: 'OTP / Password / Token',
    pattern: /\b(?:otp|pin|password|passcode|token|secret)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    key: 'bank_or_ifsc',
    label: 'Bank account or IFSC code',
    pattern: /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED-BANK]',
  },
  {
    key: 'personal_name',
    label: 'Labeled private individual name',
    pattern:
      /\b(?:caller|victim|patient|applicant|complainant|resident|citizen|evacuee|reviewer\s+name|contact\s+person)\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|must|shall|may|is|was|for|and|with|by|in|from|to|pending|under|per)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

export function sanitizePlainLine(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  let cleaned = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    cleaned += code >= 32 && code !== 127 ? value[i] : ' ';
  }
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function isAllowedOfficialHost(hostname) {
  if (!hostname || typeof hostname !== 'string') return false;
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || host.endsWith('.local')) return false;
  if (IPV4_PATTERN.test(host) || host.includes(':')) return false;
  if (BLOCKED_SHORTENERS.has(host)) return false;
  return ALLOWED_OFFICIAL_HOSTS.includes(host);
}

export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'Official source URL is missing.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Malformed URL format.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS official portal URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URLs with embedded credentials are blocked.' };
  }
  if (!isAllowedOfficialHost(parsed.hostname)) {
    return {
      valid: false,
      reason: `Host "${parsed.hostname}" is not on the verified official emergency host allowlist.`,
    };
  }
  return { valid: true, url: parsed.toString(), host: parsed.hostname.toLowerCase() };
}

export function safeOfficialUrl(rawUrl) {
  const result = validateOfficialUrl(rawUrl);
  return result.valid ? result.url : null;
}

export function redactSensitiveText(input) {
  const source = typeof input === 'string' ? input : '';
  let sanitized = source;
  const findings = [];

  REDACTION_PATTERNS.forEach(({ key, label, pattern, replacement }) => {
    const regex = new RegExp(pattern.source, pattern.flags);
    let matches = 0;
    sanitized = sanitized.replace(regex, () => {
      matches += 1;
      return replacement;
    });
    if (matches > 0) {
      findings.push({ key, label, count: matches });
    }
  });

  return {
    sanitized,
    redacted: findings.length > 0,
    findings,
  };
}

export function escapeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const needsNeutralization = /^[=+\-@\t\r]/.test(text);
  const neutralized = needsNeutralization ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
