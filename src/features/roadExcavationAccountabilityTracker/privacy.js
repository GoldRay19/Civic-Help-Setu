/**
 * @file privacy.js
 * @description Privacy-first guards for Issue #7485:
 * - Allowlisted HTTPS-only official `.gov.in` / `.nic.in` URL validation
 *   (blocks credentials, IP literals, localhost, non-HTTPS, and URL shorteners)
 * - Automatic PII & sensitive pattern detection and redaction (Aadhaar, PAN,
 *   mobile numbers, emails, bank/IFSC, 5+ decimal GPS, labeled personal names)
 * - Masked reference validation (blocks raw 10-12 digit personal IDs)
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
  'morth.nic.in',
  'mohua.gov.in',
  'cpwd.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'www.mcgm.gov.in',
  'portal.mcgm.gov.in',
  'mcgm.gov.in',
  'chennaicorporation.gov.in',
  'erp.chennaicorporation.gov.in',
  'mcdonline.nic.in',
  'bbmp.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'cmcell.tn.gov.in',
  'pgms.delhi.gov.in',
  'ipgrs.karnataka.gov.in',
  'jansunwai.up.nic.in',
  'wb.gov.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const REDACTION_PATTERNS = Object.freeze([
  {
    key: 'email',
    label: 'Email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'pan_like',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'ifsc_like',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'indian_mobile',
    label: 'Phone / mobile number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'bank_account',
    label: 'Long numeric account / ID sequence',
    pattern: /\b\d{11,18}\b/g,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'precise_gps',
    label: 'High-precision GPS coordinate',
    pattern: /-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/g,
    replacement: '[REDACTED-GPS]',
  },
  {
    key: 'labeled_name',
    label: 'Labeled personal name (contractor/engineer/resident)',
    pattern:
      /\b(contractor|engineer|officer|complainant|resident|supervisor|foreman)\s*:\s*[A-Za-z][A-Za-z.\s]{1,40}(?=[,;\n]|$)/gi,
    replacement: '$1: [REDACTED-NAME]',
  },
]);

/**
 * Strips ASCII control characters, collapses excessive whitespace, and bounds length.
 */
export function sanitizePlainLine(value, maxLength = 200) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += value[i];
    } else {
      out += ' ';
    }
  }
  return out.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Validates that an external URL is an allowlisted HTTPS official destination.
 * Blocks http:, javascript:, credentials, localhost, IP literals, and shorteners.
 */
export function validateOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') {
    return { valid: true, normalizedUrl: null, reason: 'No URL published (explicitly unavailable).' };
  }
  if (typeof rawUrl !== 'string') {
    return { valid: false, normalizedUrl: null, reason: 'URL must be a string or null.' };
  }
  const trimmed = rawUrl.trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, normalizedUrl: null, reason: 'Malformed URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, normalizedUrl: null, reason: 'Only HTTPS URLs are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, normalizedUrl: null, reason: 'Embedded credentials in URL are blocked.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || IPV4_PATTERN.test(host) || host.includes(':')) {
    return { valid: false, normalizedUrl: null, reason: 'Localhost and IP literal URLs are blocked.' };
  }
  if (BLOCKED_SHORTENERS.has(host)) {
    return { valid: false, normalizedUrl: null, reason: 'URL shorteners are blocked.' };
  }
  if (!ALLOWED_OFFICIAL_HOSTS.includes(host)) {
    return {
      valid: false,
      normalizedUrl: null,
      reason: `Host "${host}" is not on the verified official allowlist.`,
    };
  }
  return { valid: true, normalizedUrl: parsed.href, reason: 'Allowlisted HTTPS official domain.' };
}

/**
 * Scans free text for personal/sensitive information and replaces matches with redaction tokens.
 */
export function redactSensitiveText(input) {
  const original = typeof input === 'string' ? input : '';
  let sanitized = original;
  const findings = [];

  for (const rule of REDACTION_PATTERNS) {
    rule.pattern.lastIndex = 0;
    const matches = sanitized.match(rule.pattern);
    if (matches && matches.length > 0) {
      findings.push({
        key: rule.key,
        label: rule.label,
        count: matches.length,
      });
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
  }

  return {
    sanitized,
    redacted: findings.length > 0,
    findings,
  };
}

/**
 * Validates a masked citizen reference label (e.g., "RD-W12-XXXX" or "BMC-TR-2026-XX41").
 * Blocks raw unmasked 10+ digit sequences, emails, or PAN patterns.
 */
export function validateMaskedRef(value) {
  const cleaned = sanitizePlainLine(value, 40).toUpperCase();
  if (cleaned.length < 4) {
    return {
      valid: false,
      normalized: cleaned,
      reason: 'Use at least 4 characters (e.g., RD-WARD12-XX41).',
    };
  }
  if (/\d{10,}/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      reason: 'Do not enter raw phone, Aadhaar, or long unmasked account numbers.',
    };
  }
  if (/@/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      reason: 'Do not put email addresses in the reference label.',
    };
  }
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      reason: 'Do not put PAN numbers in the reference label.',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9/-]*$/.test(cleaned)) {
    return {
      valid: false,
      normalized: cleaned,
      reason: 'Use only letters, digits, hyphens (-), or slashes (/).',
    };
  }
  return { valid: true, normalized: cleaned, reason: '' };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV export.
 */
export function sanitizeCsvCell(value) {
  const safe = redactSensitiveText(sanitizePlainLine(String(value ?? ''), 500)).sanitized;
  const formulaStarters = ['=', '+', '-', '@', '\t', '\r'];
  const neutralized =
    safe.length > 0 && formulaStarters.includes(safe[0]) ? `'${safe}` : safe;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
