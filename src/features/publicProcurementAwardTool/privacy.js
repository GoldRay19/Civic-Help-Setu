/**
 * Client-side privacy, URL safety, masked reference validation, and CSV
 * neutralization helpers for the Public Procurement Contract Award
 * Transparency and Citizen Query Tool (#6950).
 *
 * All validation and redaction happen strictly in the browser. Zero data is
 * transmitted to any server or third-party service.
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'eprocure.gov.in',
  'etenders.gov.in',
  'gem.gov.in',
  'doe.gov.in',
  'cvc.gov.in',
  'cag.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'egramswaraj.gov.in',
  'echhawani.gov.in',
  'dgde.gov.in',
  'mahatenders.gov.in',
  'eproc.karnataka.gov.in',
  'kppp.karnataka.gov.in',
  'tntenders.gov.in',
  'govtprocurement.delhi.gov.in',
  'etender.up.nic.in',
  'eproc.rajasthan.gov.in',
  'etenders.kerala.gov.in',
  'wbtenders.gov.in',
  'nprocure.com',
  'tendersodisha.gov.in',
  'assamtenders.gov.in',
  'india.gov.in',
]);

// Explicit official subdomain/host allowlist suffix check plus exact allowlist
// to avoid URL shorteners, lookalike domains, credentials, localhost, or IP literals.
const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', 'bit.ly', 'tinyurl.com', 't.co']);
const IP_LITERAL_RE = /^(?:\d{1,3}\.){3}\d{1,3}$|^\[[0-9a-fA-F:]+\]$/;

export function safeHttpsUrl(rawUrl) {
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

  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTS.has(host) || IP_LITERAL_RE.test(host)) return null;

  const exactAllowed = ALLOWED_OFFICIAL_HOSTS.includes(host);
  const subAllowed = ALLOWED_OFFICIAL_HOSTS.some((base) =>
    host.endsWith(`.${base}`),
  );
  if (!exactAllowed && !subAllowed) return null;

  return parsed.toString();
}

export function isOfficialReplacementUrlValid(rawUrl) {
  if (!rawUrl || !String(rawUrl).trim()) return true;
  const safe = safeHttpsUrl(rawUrl);
  if (!safe) return false;
  const host = new URL(safe).hostname.toLowerCase();
  return (
    host.endsWith('.gov.in') ||
    host.endsWith('.nic.in') ||
    host === 'nprocure.com' ||
    host.endsWith('.nprocure.com')
  );
}

const SENSITIVE_PATTERNS = Object.freeze([
  {
    key: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    key: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    key: 'upi',
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{3,}@(?:ybl|okaxis|okhdfcbank|okicici|oksbi|upi|paytm|ibl|axl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    key: 'ifsc',
    label: 'IFSC bank code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    key: 'bank_account',
    label: 'long bank/account number',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT_NO]',
  },
  {
    key: 'credential',
    label: 'credential/OTP/password value',
    regex: /\b(otp|password|passwd|pin|secret|token)\s*[:=]\s*\S+/gi,
    replacement: '$1: [REDACTED_SECRET]',
  },
  {
    key: 'gps',
    label: 'precise GPS coordinates (5+ decimals)',
    regex: /-?\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/g,
    replacement: '[REDACTED_GPS]',
  },
  {
    key: 'labeled_person',
    label: 'labeled personal name',
    regex: /\b(name|complainant|witness|officer|contractor|proprietor|bidder\s+contact|applicant)\s*:\s*[^,\n;]{2,60}/gi,
    replacement: '$1: [REDACTED_NAME]',
  },
]);

export function scanSensitiveText(input) {
  if (typeof input !== 'string' || !input) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    const matches = input.match(matcher);
    if (matches && matches.length > 0) {
      findings.push({
        key: rule.key,
        label: rule.label,
        count: matches.length,
      });
    }
  }
  return findings;
}

export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  let result = input;
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    result = result.replace(matcher, rule.replacement);
  }
  return result;
}

export function validateMaskedAwardReference(rawRef) {
  const value = typeof rawRef === 'string' ? rawRef.trim() : '';
  if (value.length < 3) {
    return {
      valid: false,
      error: 'Enter a short masked tender/award reference (at least 3 characters, e.g., AOC-WARD12-XXXX).',
    };
  }
  if (value.length > 48) {
    return {
      valid: false,
      error: 'Keep the masked reference under 48 characters and omit full tender strings containing personal names.',
    };
  }
  if (/\b\d{10,}\b/.test(value)) {
    return {
      valid: false,
      error: 'Do not enter raw 10+ digit phone, Aadhaar, or account numbers in the reference field. Mask digits with X.',
    };
  }
  const findings = scanSensitiveText(value);
  if (findings.length > 0) {
    return {
      valid: false,
      error: `Remove sensitive data from the reference field (${findings.map((f) => f.label).join(', ')}).`,
    };
  }
  if (!/^[A-Za-z0-9/_ -]+$/.test(value)) {
    return {
      valid: false,
      error: 'Use only letters, numbers, spaces, hyphens (-), slashes (/), or underscores (_).',
    };
  }
  return { valid: true, sanitized: value.replace(/\s+/g, ' ') };
}

export function neutralizeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(text);
  const safe = needsPrefix ? `'${text}` : text;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}
