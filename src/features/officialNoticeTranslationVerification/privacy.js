/**
 * @file privacy.js
 * @description Privacy-first and link-safety safeguards for Issue #7337:
 * - Allowlisted HTTPS-only official URL validator (blocks credentials, localhost,
 *   IP literals, shorteners, spoofed suffix domains, and non-official hosts)
 * - Automatic PII / secret detection and redaction (Aadhaar-like, PAN, phone,
 *   email, UPI, OTP/password/token, bank/IFSC, and labeled personal names)
 * - Masked notice reference validator (rejects raw Aadhaar/PAN/phone/unmasked IDs)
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
  'egazette.gov.in',
  'egazette.nic.in',
  'www.indiacode.nic.in',
  'indiacode.nic.in',
  'legislative.gov.in',
  'rajbhasha.gov.in',
  'dopt.gov.in',
  'rtionline.gov.in',
  'rtionline.delhi.gov.in',
  'pgportal.gov.in',
  'nalsa.gov.in',
  'egramswaraj.gov.in',
  'maharashtra.gov.in',
  'egazette.mahaonline.gov.in',
  'delhi.gov.in',
  'karnataka.gov.in',
  'rdpr.karnataka.gov.in',
  'tn.gov.in',
  'up.gov.in',
  'kerala.nalsa.gov.in',
  'districts.ecourts.gov.in',
  'cic.gov.in',
  'sic.maharashtra.gov.in',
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
    key: 'personal_name',
    label: 'Labeled private individual name',
    pattern:
      /\b(?:applicant|addressee|recipient|complainant|petitioner|respondent|witness|citizen|resident|owner|signatory)(?:\s+name)?\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|must|shall|may|is|was|for|and|with|by|in|from|to|pending|under|per)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

export function sanitizePlainLine(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  let cleaned = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += value[i];
    } else {
      cleaned += ' ';
    }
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
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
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
      reason: `Host "${parsed.hostname}" is not on the verified official portal allowlist.`,
    };
  }
  return { valid: true, url: parsed.toString(), host: parsed.hostname.toLowerCase() };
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

const SAFE_MASKED_REF_PATTERN = /^[A-Z0-9][A-Z0-9/*-]{2,31}$/;

export function validateMaskedNoticeRef(rawRef) {
  const cleaned = sanitizePlainLine(rawRef, 40).toUpperCase();
  if (!cleaned) {
    return { valid: false, reason: 'Enter a masked reference such as GAZ-2026-XX01.' };
  }
  if (!SAFE_MASKED_REF_PATTERN.test(cleaned)) {
    return {
      valid: false,
      reason: 'Use only uppercase letters, digits, hyphens, slashes, or * (3–32 chars).',
    };
  }
  const piiCheck = redactSensitiveText(cleaned);
  if (piiCheck.redacted) {
    return {
      valid: false,
      reason: `Do not enter sensitive identifiers (${piiCheck.findings[0].label}). Mask the reference.`,
    };
  }
  if (/\d{9,}/.test(cleaned.replace(/[^0-9]/g, '')) && !cleaned.includes('*') && !cleaned.includes('X')) {
    return {
      valid: false,
      reason: 'Long unmasked numeric IDs are rejected. Mask digits with X or * (e.g. NOT-2026-XXXX).',
    };
  }
  return { valid: true, normalized: cleaned };
}

export function escapeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const needsNeutralization = /^[=+\-@\t\r]/.test(text);
  const neutralized = needsNeutralization ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
