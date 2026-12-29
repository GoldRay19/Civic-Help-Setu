/**
 * Privacy-by-design, URL allowlisting, PII redaction, and safe export helpers
 * for the Higher Education Fee Refund & Institutional Grievance Pathway (#7497).
 */

export const OFFICIAL_ALLOWED_HOSTS = Object.freeze([
  'www.ugc.gov.in',
  'ugc.gov.in',
  'samadhaan.ugc.ac.in',
  'www.aicte-india.org',
  'aicte-india.org',
  'pgportal.gov.in',
  'scholarships.gov.in',
  'www.education.gov.in',
  'education.gov.in',
  'mahacet.org',
  'www.mahacet.org',
  'mahadbt.maharashtra.gov.in',
  'sssmaharashtra.gov.in',
  'dte.tn.gov.in',
  'www.tn.gov.in',
  'kea.kar.nic.in',
  'hed.karnataka.gov.in',
  'www.nmc.org.in',
  'www.pci.nic.in',
  'www.nabh.co',
]);

const BLOCKED_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const CREDENTIAL_OR_UPLOAD_PATTERNS = Object.freeze([
  { label: 'password/passcode', pattern: /\b(?:password|passcode|netbanking\s+pin|login\s+pin|atm\s+pin|upi\s+pin|mpin)\b/i },
  { label: 'OTP/verification code', pattern: /\b(?:otp|one[\s-]?time\s+password|cvv|cvc)\b/i },
  { label: 'full card/banking secret', pattern: /\b(?:card\s+number|debit\s+card|credit\s+card|bank\s+password|secret\s+key|bearer\s+token|api[\s-]?key)\b/i },
  { label: 'identity/document upload prompt', pattern: /\b(?:upload\s+(?:aadhaar|pan|passport|marksheet|bank\s+statement|passbook|cancelled\s+cheque)|attach\s+(?:aadhaar|passport|bank\s+statement))\b/i },
]);

const PII_RULES = Object.freeze([
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    pattern: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    type: 'pan',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'email',
    label: 'Email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'phone',
    label: 'Indian phone number',
    pattern: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'ifsc',
    label: 'Bank IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    type: 'bank_account',
    label: 'Bank account / transaction reference',
    pattern: /\b(?:acct?|account|a\/c|utr|rrn)\s*(?:(?:no\.?|number|#)\s*:?|:)?\s*[A-Z0-9-]{8,22}\b/gi,
    replacement: '[REDACTED-BANK-REF]',
  },
  {
    type: 'enrollment',
    label: 'Student roll / enrollment number',
    pattern: /\b(?:roll|enrol(?:l)?ment|reg(?:istration)?|hall\s*ticket|prn)\s*(?:(?:no\.?|number|#)\s*:?|:)?\s*[A-Z0-9/-]{5,20}\b/gi,
    replacement: '[REDACTED-STUDENT-ID]',
  },
  {
    type: 'dob',
    label: 'Date of birth',
    pattern: /\b(?:dob|date\s+of\s+birth)\s*(?::|-)?\s*\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/gi,
    replacement: '[REDACTED-DOB]',
  },
]);

export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { allowed: false, reason: 'URL is empty.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { allowed: false, reason: 'Malformed URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { allowed: false, reason: 'Only HTTPS official links are permitted.' };
  }
  if (parsed.username || parsed.password) {
    return { allowed: false, reason: 'Embedded URL credentials are not permitted.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!OFFICIAL_ALLOWED_HOSTS.includes(hostname)) {
    return { allowed: false, reason: `Host "${hostname}" is not in the official domain allowlist.` };
  }
  return { allowed: true, normalizedUrl: parsed.toString(), hostname };
}

export function detectBlockedCredentialOrUpload(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { blocked: false, matches: [] };
  }
  const matches = [];
  for (const rule of CREDENTIAL_OR_UPLOAD_PATTERNS) {
    if (rule.pattern.test(text)) {
      matches.push(rule.label);
    }
  }
  return { blocked: matches.length > 0, matches };
}

export function redactPii(text) {
  if (typeof text !== 'string') {
    return { sanitized: '', redactedTypes: [], hadRedaction: false };
  }
  let sanitized = text;
  const redactedTypes = [];
  for (const rule of PII_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(sanitized)) {
      redactedTypes.push(rule.type);
      rule.pattern.lastIndex = 0;
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
  }
  return {
    sanitized: sanitized.trim(),
    redactedTypes,
    hadRedaction: redactedTypes.length > 0,
  };
}

export function validateMaskedCaseRef(ref) {
  if (typeof ref !== 'string') {
    return { valid: false, reason: 'Reference code must be text.' };
  }
  const trimmed = ref.trim().toUpperCase();
  if (!/^[A-Z]{2,5}-[A-Z0-9]{2,6}-\d{4}-\d{2}$/.test(trimmed)) {
    return {
      valid: false,
      reason: 'Use a masked reference like HFR-UGC-2026-01 (do not enter real roll numbers or application IDs).',
    };
  }
  return { valid: true, normalized: trimmed };
}

export function stripPrototypeKeys(value, depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripPrototypeKeys(item, depth + 1));
  }
  const clean = {};
  for (const key of Object.keys(value)) {
    if (BLOCKED_PROTO_KEYS.has(key)) continue;
    clean[key] = stripPrototypeKeys(value[key], depth + 1);
  }
  return clean;
}

export function safeJsonParse(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Empty JSON input.', value: null };
  }
  try {
    const parsed = JSON.parse(rawText);
    return { ok: true, error: '', value: stripPrototypeKeys(parsed) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON.', value: null };
  }
}

/**
 * Neutralize CSV formula injection (CWE-1236) and safely quote cell values.
 */
export function neutralizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  // Strip CR/LF control noise inside formula detection while preserving safe escaping
  const trimmedLeading = str.replace(/^[\s]+/, '');
  if (
    /^[=+\-@\t\r]/.test(str) ||
    /^[=+\-@]/.test(trimmedLeading)
  ) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function sanitizeFreeTextInput(text, maxLength = 600) {
  if (typeof text !== 'string') return { ok: true, value: '', redactedTypes: [] };
  const clipped = text.slice(0, maxLength);
  const blocked = detectBlockedCredentialOrUpload(clipped);
  if (blocked.blocked) {
    return {
      ok: false,
      error: `Blocked sensitive content (${blocked.matches.join(', ')}). Never enter passwords, OTPs, bank secrets, or upload prompts.`,
      matches: blocked.matches,
      value: '',
      redactedTypes: [],
    };
  }
  const redacted = redactPii(clipped);
  return {
    ok: true,
    value: redacted.sanitized,
    redactedTypes: redacted.redactedTypes,
    hadRedaction: redacted.hadRedaction,
  };
}
