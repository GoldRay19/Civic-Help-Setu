/**
 * Privacy, URL allowlisting, PII redaction, and CSV neutralization utilities
 * for the Municipal Budget, Ward Works and Expenditure Tracking Explorer (#6951).
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'mohua.gov.in',
  'fincomindia.nic.in',
  'cag.gov.in',
  'egramswaraj.gov.in',
  'eprocure.gov.in',
  'gem.gov.in',
  'rtionline.gov.in',
  'pgportal.gov.in',
  'cantt.gov.in',
  'nalsa.gov.in',
  'urban.maharashtra.gov.in',
  'mahatenders.gov.in',
  'eproc.karnataka.gov.in',
  'municipaladministration.tn.gov.in',
  'tntenders.gov.in',
  'mcdonline.nic.in',
  'wbmunicipalaffairs.gov.in',
  'lsgkerala.gov.in',
  'udd.gujarat.gov.in',
  'urbandevelopment.up.gov.in',
  'lsg.urban.rajasthan.gov.in',
  'emunicipal.telangana.gov.in',
  'urban.odisha.gov.in',
  'udd.assam.gov.in',
]);

const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'rb.gy',
  'is.gd',
  'shorturl.at',
]);

const IP_LITERAL_RE = /^(?:\d{1,3}\.){3}\d{1,3}$|^\[[0-9a-f:]+\]$/i;

const SENSITIVE_PATTERNS = Object.freeze([
  { label: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-AADHAAR]' },
  { label: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-PAN]' },
  { label: 'email', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED-EMAIL]' },
  { label: 'upi', regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl|apl)\b/gi, replacement: '[REDACTED-UPI]' },
  { label: 'phone', regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED-PHONE]' },
  { label: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED-IFSC]' },
  { label: 'bank_account', regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, replacement: '[REDACTED-ACCOUNT]' },
  { label: 'secret', regex: /\b(?:otp|password|passcode|pin|token)\s*[:=-]\s*\S+/gi, replacement: '[REDACTED-SECRET]' },
  { label: 'gps_exact', regex: /\b-?\d{1,2}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}\b/g, replacement: '[REDACTED-GPS]' },
  {
    label: 'named_individual',
    regex: /\b(?:contractor\s+name|engineer\s+name|complainant|whistleblower|resident\s+name|proprietor)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{2,40}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

const RAW_PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/;
const RAW_AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const RAW_PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/i;
const MASKED_REF_ALLOWED_RE = /^[A-Za-z0-9/*#-]{4,24}$/;

/**
 * Checks if a hostname is in the allowlist (exact match or valid subdomain).
 * @param {string} hostname
 * @returns {boolean}
 */
export function isAllowedOfficialHost(hostname) {
  if (!hostname || typeof hostname !== 'string') return false;
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'localhost' || host.endsWith('.local') || IP_LITERAL_RE.test(host)) return false;
  if (SHORTENER_HOSTS.has(host)) return false;
  return ALLOWED_OFFICIAL_HOSTS.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

/**
 * Validates and normalizes an official HTTPS URL against the allowlist.
 * Returns null for non-HTTPS, credentialed, IP, shortener, or unapproved hosts.
 * @param {unknown} rawUrl
 * @returns {string | null}
 */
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
  if (!isAllowedOfficialHost(parsed.hostname)) return null;
  return parsed.toString();
}

/**
 * Scans free text for sensitive personal/financial/credential patterns.
 * @param {unknown} text
 * @returns {{ hasSensitiveData: boolean, findings: string[] }}
 */
export function scanSensitiveText(text) {
  const input = typeof text === 'string' ? text : '';
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(input)) {
      findings.push(rule.label);
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Redacts sensitive personal, financial, GPS, and secret patterns from text.
 * @param {unknown} text
 * @returns {{ redacted: string, redactionCount: number, findings: string[] }}
 */
export function redactSensitiveText(text) {
  const original = typeof text === 'string' ? text : '';
  let redacted = original;
  let redactionCount = 0;
  const findings = [];

  for (const rule of SENSITIVE_PATTERNS) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    const matches = redacted.match(matcher);
    if (matches && matches.length > 0) {
      redactionCount += matches.length;
      findings.push(rule.label);
      redacted = redacted.replace(matcher, rule.replacement);
    }
  }

  return { redacted: redacted.trim(), redactionCount, findings };
}

/**
 * Validates a short masked work-order or tender reference (e.g. "W14-RD-**08").
 * Rejects raw phone numbers, Aadhaar-like 12-digit IDs, PANs, and long unmasked codes.
 * @param {unknown} value
 * @returns {{ valid: boolean, normalized: string, reason: string }}
 */
export function validateMaskedWorkRef(value) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) {
    return { valid: false, normalized: '', reason: 'Enter a short masked work or tender reference (e.g. W14-RD-**08).' };
  }
  if (RAW_AADHAAR_RE.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Do not enter a 12-digit Aadhaar-like number as a work reference.' };
  }
  if (RAW_PAN_RE.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Do not enter a PAN identifier as a work reference.' };
  }
  if (RAW_PHONE_RE.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Do not enter a phone number as a work reference.' };
  }
  if (/\d{9,}/.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Mask long numeric sequences (keep at most the last 3–4 digits, e.g. **08).' };
  }
  if (!MASKED_REF_ALLOWED_RE.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Use 4–24 characters with letters, digits, /, -, *, or # only.' };
  }
  return { valid: true, normalized: trimmed.toUpperCase(), reason: '' };
}

/**
 * Neutralizes CSV formula injection prefixes (CWE-1236) and safely quotes cells.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
