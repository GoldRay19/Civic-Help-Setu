/**
 * @file privacy.js
 * @description Privacy-first safeguards for Issue #7494:
 * - Allowlisted HTTPS-only official URL validation (.gov.in / .nic.in allowlist)
 * - Automatic detection & redaction of PII, credentials, bank/IFSC, job-card numbers,
 *   high-precision GPS (5+ decimals), and labeled private names
 * - Masked work/document reference validation (rejects raw Aadhaar/PAN/phone/long IDs)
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
  'pmgsy.nic.in',
  'omms.nic.in',
  'auditonline.gov.in',
  'egramswaraj.gov.in',
  'panchayat.gov.in',
  'swachhbharatmission.ddws.gov.in',
  'jaljeevanmission.gov.in',
  'cag.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'nalsa.gov.in',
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
  'mp.gov.in',
  'bihar.gov.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const REDACTION_PATTERNS = Object.freeze([
  {
    key: 'bank_account',
    label: 'Bank account number',
    pattern: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-BANK-ACCOUNT]',
  },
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
    key: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'job_card_id',
    label: 'Raw MGNREGA job card number',
    pattern: /\b[A-Z]{2}-\d{2}-\d{3}-\d{3}-\d{3}(?:\/\d{1,6})?\b/gi,
    replacement: '[REDACTED-JOB-CARD]',
  },
  {
    key: 'labeled_person_name',
    label: 'Labeled private or official name',
    pattern:
      /\b(beneficiary|complainant|worker|contractor|vendor|sarpanch|secretary|mate|officer|official)\s*(?:name)?\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,;.\n]|$)/gi,
    replacement: '$1: [REDACTED-NAME]',
  },
]);

export function sanitizePlainText(value, maxLength = 800) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      out += value[i];
    }
  }
  return out.trim().slice(0, maxLength);
}

export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.localhost')) {
    return false;
  }
  if (IPV4_PATTERN.test(host) || host.includes(':')) return false;
  if (isBlockedShortener(host)) return false;

  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

function isBlockedShortener(host) {
  return BLOCKED_SHORTENERS.has(host);
}

export function validateOfficialUrlField(rawUrl) {
  if (rawUrl === null || rawUrl === '') {
    return { valid: true, normalized: null, reason: 'No official URL recorded yet.' };
  }
  if (!isAllowedOfficialUrl(rawUrl)) {
    return {
      valid: false,
      normalized: null,
      reason: 'URL must use HTTPS on an allowlisted official .gov.in / .nic.in portal host.',
    };
  }
  return { valid: true, normalized: rawUrl.trim(), reason: 'Verified HTTPS official host.' };
}

export function redactSensitiveText(rawText, maxLength = 600) {
  const cleaned = sanitizePlainText(rawText, maxLength);
  let redacted = cleaned;
  const detected = [];

  for (const rule of REDACTION_PATTERNS) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (matcher.test(redacted)) {
      detected.push(rule.label);
      redacted = redacted.replace(
        new RegExp(rule.pattern.source, rule.pattern.flags),
        rule.replacement,
      );
    }
  }

  return {
    sanitized: redacted,
    hadRedactions: detected.length > 0,
    detectedTypes: detected,
  };
}

const MASKED_REF_PATTERN = /^[A-Z0-9][A-Z0-9/_-]{2,28}$/i;
const RAW_DIGIT_SEQ_PATTERN = /\d{9,}/;

export function validateMaskedWorkRef(rawRef) {
  const value = sanitizePlainText(rawRef, 40);
  if (!value) {
    return { valid: true, value: '', error: '' };
  }
  const redaction = redactSensitiveText(value, 40);
  if (redaction.hadRedactions || RAW_DIGIT_SEQ_PATTERN.test(value)) {
    return {
      valid: false,
      value: '',
      error:
        'Use a masked reference only (e.g. WORK-XX-2026-***42). Do not enter Aadhaar, PAN, phone, job card, or long unmasked IDs.',
    };
  }
  if (!MASKED_REF_PATTERN.test(value.replace(/\*/g, 'X'))) {
    return {
      valid: false,
      value: '',
      error:
        'Masked reference may only contain letters, digits, hyphens, slashes, underscores, and asterisks (*).',
    };
  }
  return { valid: true, value: value.toUpperCase(), error: '' };
}

export function neutralizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : sanitizePlainText(String(value), 2000);
  const formulaRisk = /^[=+\-@\t\r]/.test(str);
  const safe = formulaRisk ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
