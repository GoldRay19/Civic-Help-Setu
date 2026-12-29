/**
 * @file privacy.js
 * @description Privacy-by-design safeguards for Issue #7499:
 * - Never requests credentials (passwords, OTPs, portal tokens, session cookies).
 * - Detects and redacts medical diagnoses, disability certificates, UDID/Aadhaar/PAN,
 *   phone/email/address, bank/IFSC, and named individual details from free text.
 * - Enforces allowlisted HTTPS-only official government source URL validation.
 * - Validates masked case reference handles (rejecting unmasked IDs/PII).
 * - Neutralizes CSV formulas (CWE-1236) and scrubs control characters.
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
  'rebrand.ly',
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'indiacode.nic.in',
  'disabilityaffairs.gov.in',
  'depwd.gov.in',
  'swavlambancard.gov.in',
  'ccdisabilities.nic.in',
  'dopt.gov.in',
  'persmin.gov.in',
  'upsc.gov.in',
  'ssc.gov.in',
  'ssc.nic.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'mpsc.gov.in',
  'tnpsc.gov.in',
  'kpsc.kar.nic.in',
  'uppsc.up.nic.in',
  'rpsc.rajasthan.gov.in',
  'wbpsc.gov.in',
  'gpsc.gujarat.gov.in',
  'keralapsc.gov.in',
  'ibps.in',
  'nta.ac.in',
  'socialjustice.gov.in',
  'ncs.gov.in',
]);

const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const REDACTION_PATTERNS = Object.freeze([
  {
    key: 'credential_secret',
    label: 'Password, OTP, PIN, or portal token',
    pattern:
      /\b(?:password|passcode|passwd|pwd|otp|pin|token|api[_-]?key|secret|bearer|login\s+id)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    key: 'udid_number',
    label: 'UDID / disability card number',
    pattern: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,16}\b/gi,
    replacement: '[REDACTED-UDID]',
  },
  {
    key: 'aadhaar_like',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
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
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'bank_or_ifsc',
    label: 'Bank account or IFSC detail',
    pattern:
      /\b(?:ifsc|a\/c|acct|account(?:\s+no\.?)?)\s*[:=#]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED-BANK]',
  },
  {
    key: 'roll_or_application_id',
    label: 'Labeled roll, registration, or certificate number',
    pattern:
      /\b(?:roll(?:\s+no\.?)?|reg(?:istration)?(?:\s+no\.?)?|app(?:lication)?(?:\s+id|\s+no\.?)?|cert(?:ificate)?(?:\s+no\.?)?)\s*[:=#]\s*[A-Z0-9/-]{5,24}\b/gi,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'medical_or_diagnosis',
    label: 'Medical diagnosis, disability percentage, or clinical detail',
    pattern:
      /\b(?:diagnos(?:ed|is)|clinical|syndrome|disorder|impairment|epilepsy|autism|schizophrenia|bipolar|depression|cancer|asthma|diabetes|wheelchair\s+bound|blind(?:ness)?|deaf(?:ness)?|cerebral\s+palsy|muscular\s+dystrophy|hemophilia|thalassemia|locomotor|mental\s+illness|benchmark\s+disability\s+of\s+\d{1,3}%?|\d{1,3}%\s+(?:disability|disabled|benchmark)|medical\s+certificate\s+attached)\b/gi,
    replacement: '[REDACTED-HEALTH-DETAIL]',
  },
  {
    key: 'named_individual',
    label: 'Labeled candidate, scribe, or official name',
    pattern:
      /\b(?:candidate|applicant|scribe|reader|invigilator|superintendent|doctor|physician|guardian|parent|witness|official)(?:\s+name)?\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z.'-]*(?:\s+(?!(?:at|on|via|for|and|with|by|in|from|to|pending|approved|needed|is|was|has|not)\b)[A-Za-z][A-Za-z.'-]*){0,3}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

const CREDENTIAL_REQUEST_PATTERN =
  /\b(?:enter|share|paste|provide|upload)\s+(?:your\s+)?(?:password|otp|pin|passcode|api\s*key|login\s*credentials|portal\s*password|medical\s*certificate|udid\s*card|aadhaar\s*scan)\b/i;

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

export function scanSensitiveContent(text) {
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

export function redactSensitiveContent(text) {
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

export function containsCredentialOrCertificatePrompt(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return CREDENTIAL_REQUEST_PATTERN.test(text);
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

export function safeHttpsOfficialUrl(rawUrl, options = {}) {
  const { allowAnyGovNic = false } = options;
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
    allowAnyGovNic &&
    (host.endsWith('.gov.in') || host.endsWith('.nic.in'))
  ) {
    return parsed.href;
  }
  return null;
}

export function validateMaskedCaseRef(value) {
  const cleaned = sanitizePlainLine(value, 48).toUpperCase();
  if (!cleaned) {
    return {
      valid: false,
      value: '',
      error: 'Enter a short masked case reference (for example, EXA-UPSC-2026-01).',
    };
  }
  if (!/^[A-Z0-9][A-Z0-9/_-]{2,31}$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Use only letters, digits, hyphens, slashes, or underscores (3–32 characters).',
    };
  }
  if (/\d{10,}/.test(cleaned) || /\d{4}[\s-]?\d{4}[\s-]?\d{4}/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not use Aadhaar-like numbers, phone numbers, or long unmasked IDs.',
    };
  }
  if (/^[A-Z]{5}\d{4}[A-Z]$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not enter a PAN identifier as a case reference.',
    };
  }
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{10,16}$/.test(cleaned)) {
    return {
      valid: false,
      value: cleaned,
      error: 'Do not enter a UDID card number as a case reference.',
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
