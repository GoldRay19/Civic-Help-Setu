/**
 * @file privacy.js
 * @description Privacy-first safeguards for Issue #6952:
 * - Allowlisted HTTPS-only official URL validation (blocks credentials, localhost,
 *   IP literals, shorteners, and non-.gov.in/.nic.in unapproved hosts)
 * - Automatic detection & redaction of PII, credentials, bank/IFSC, job-card/muster IDs,
 *   high-precision GPS (5+ decimals), and labeled private party/beneficiary/official names
 * - Masked finding reference validation (rejects raw Aadhaar/PAN/phone/long unmasked IDs)
 * - CWE-1236 CSV formula neutralization
 * - Plain-text control-character scrubbing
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
  'mnregaweb4.nic.in',
  'nrega.nic.in',
  'dord.gov.in',
  'rural.nic.in',
  'auditonline.gov.in',
  'egramswaraj.gov.in',
  'panchayat.gov.in',
  'cag.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'mohua.gov.in',
  'pmposhan.education.gov.in',
  'www.socialaudit.kerala.gov.in',
  'socialaudit.kerala.gov.in',
  'mssat.nic.in',
  'pr.odisha.gov.in',
  'rdpr.karnataka.gov.in',
  'jharkhand.gov.in',
  'maharashtra.gov.in',
  'tn.gov.in',
  'ap.gov.in',
  'telangana.gov.in',
  'rajasthan.gov.in',
  'up.gov.in',
  'nalsa.gov.in',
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
    key: 'high_precision_gps',
    label: 'High-precision GPS coordinates (5+ decimals)',
    pattern: /[-+]?\d{1,2}\.\d{5,}\s*[,/]\s*[-+]?\d{1,3}\.\d{5,}/g,
    replacement: '[REDACTED-COORDS]',
  },
  {
    key: 'secret_or_otp',
    label: 'OTP / Password / PIN / Token',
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
    key: 'job_card_id',
    label: 'Unmasked MGNREGA job card or beneficiary ID',
    pattern: /\b[A-Z]{2}-\d{2}-\d{3}-\d{3}-\d{3}\/\d+(?:-[A-Z0-9]+)?\b/gi,
    replacement: '[REDACTED-JOB-CARD]',
  },
  {
    key: 'party_name',
    label: 'Labeled private name or witness identity',
    pattern:
      /\b(?:beneficiary|worker|mate|sarpanch|secretary|contractor|complainant|petitioner|respondent|witness|accused|whistleblower|informant|vendor|child|student)(?:\s+name)?\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|phone|mobile|email|awaiting|for|and|with|by|in|from|to|pending|reported|submitted|noted|near|is|was|has)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

export function sanitizePlainLine(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9) {
      out += ' ';
    } else if (code >= 32 && code !== 127) {
      out += value[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function scanSensitiveText(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const rule of REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (regex.test(text)) {
      findings.push({ key: rule.key, label: rule.label });
    }
  }
  return findings;
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string' || !text) {
    return { sanitized: '', redactedCount: 0, findings: [] };
  }
  const findings = [];
  let sanitized = text;
  let redactedCount = 0;

  for (const rule of REDACTION_PATTERNS) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let matched = false;
    sanitized = sanitized.replace(regex, () => {
      matched = true;
      redactedCount += 1;
      return rule.replacement;
    });
    if (matched) {
      findings.push({ key: rule.key, label: rule.label });
    }
  }

  return { sanitized, redactedCount, findings };
}

export function isAllowedOfficialHost(hostname) {
  if (typeof hostname !== 'string' || !hostname) return false;
  const host = hostname.toLowerCase();
  if (host === 'localhost' || IPV4_PATTERN.test(host) || host.includes(':')) {
    return false;
  }
  if (BLOCKED_SHORTENERS.has(host)) return false;
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

export function safeHttpsUrl(rawUrl, options = {}) {
  const { allowAnyOfficialGov = false } = options;
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || IPV4_PATTERN.test(host) || host.includes(':')) {
    return null;
  }
  if (BLOCKED_SHORTENERS.has(host)) return null;

  if (isAllowedOfficialHost(host)) {
    return parsed.href;
  }
  if (
    allowAnyOfficialGov &&
    (host.endsWith('.gov.in') || host.endsWith('.nic.in'))
  ) {
    return parsed.href;
  }
  return null;
}

export function validateMaskedFindingRef(value) {
  const cleaned = sanitizePlainLine(value, 48).toUpperCase();
  if (!cleaned) {
    return {
      valid: false,
      value: '',
      error: 'Enter a short masked finding reference (for example, SA-TN-2026-014).',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9/_-]{2,31}$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Use only letters, digits, hyphens, slashes, or underscores (3–32 characters).',
    };
  }
  if (/\b\d{10,}\b/.test(cleaned) || /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not enter phone numbers, Aadhaar-like numbers, or long unmasked IDs.',
    };
  }
  if (/^[A-Z]{5}\d{4}[A-Z]$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not enter a PAN identifier as a finding reference.',
    };
  }
  return { valid: true, value: cleaned, error: '' };
}

export function neutralizeCsvCell(value) {
  const raw = sanitizePlainLine(String(value ?? ''), 500);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}
