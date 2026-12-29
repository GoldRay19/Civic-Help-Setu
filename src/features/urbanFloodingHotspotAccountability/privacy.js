/**
 * @file privacy.js
 * @description Privacy minimization, official-domain HTTPS URL validation, PII
 * detection/redaction, control-character scrubbing, masked ticket references,
 * and CWE-1236 CSV formula neutralization for Issue #6875.
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'ndma.gov.in',
  'mausam.imd.gov.in',
  'mohua.gov.in',
  'cpheeo.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'ndmindia.mha.gov.in',
  'www.mha.gov.in',
  'ndrf.gov.in',
  'www.india.gov.in',
  'indiawris.gov.in',
  'bhuvan.nrsc.gov.in',
  'cpcb.nic.in',
  'greentribunal.gov.in',
  'ddma.delhi.gov.in',
  'revenue.delhi.gov.in',
  'mcdonline.nic.in',
  'dda.gov.in',
  'www.mcgm.gov.in',
  'portal.mcgm.gov.in',
  'grievances.maharashtra.gov.in',
  'www.pmc.gov.in',
  'chennaicorporation.gov.in',
  'www.tn.gov.in',
  'bbmp.gov.in',
  'rahat.up.gov.in',
  'nhai.gov.in',
  'indianrailways.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

/**
 * Allows only strictly HTTPS URLs pointing to vetted canonical official hosts
 * (or their exact subdomains only where explicitly listed).
 */
export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_HOST_SET.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function sanitizeOfficialUrl(rawUrl) {
  return isAllowedOfficialUrl(rawUrl) ? rawUrl.trim() : null;
}

/**
 * Strips ASCII control characters (keeping tab/newline optional).
 */
export function scrubControlChars(input, { allowNewlines = false } = {}) {
  if (input === null || input === undefined) return '';
  const str = String(input);
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 127) continue;
    if (code < 32) {
      if (allowNewlines && (code === 10 || code === 13 || code === 9)) {
        out += str[i];
      }
      continue;
    }
    out += str[i];
  }
  return out;
}

const REDACTION_RULES = Object.freeze([
  {
    key: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    key: 'upi',
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,64}@(?:ybl|ibl|axl|okhdfcbank|okaxis|okicici|oksbi|paytm|upi|apl|fbl|jupiteraxis)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b(?:\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/g,
    replacement: '[REDACTED_ID_12DIGIT]',
  },
  {
    key: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    key: 'ifsc',
    label: 'bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    key: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    key: 'long_numeric',
    label: 'long numeric account/card sequence',
    regex: /\b\d{13,19}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
  {
    key: 'secret_token',
    label: 'OTP/PIN/password literal',
    regex: /\b(?:otp|pin|password|passcode)\s*[:=-]?\s*[A-Za-z0-9@#$%!*-]{4,20}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    key: 'vehicle_plate',
    label: 'vehicle registration plate',
    regex: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_VEHICLE]',
  },
  {
    key: 'exact_gps',
    label: 'high-precision GPS coordinate (4+ decimals)',
    regex: /\b\d{1,2}\.\d{4,}\s*[,/ ]\s*\d{2,3}\.\d{4,}\b/g,
    replacement: '[REDACTED_EXACT_GPS]',
  },
  {
    key: 'exact_address',
    label: 'exact flat/house/door number',
    regex: /\b(?:flat|house|door|plot|shop|apt|apartment|h\.?\s*no\.?)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_EXACT_ADDRESS]',
  },
  {
    key: 'private_name',
    label: 'labeled personal name',
    regex: /\b(?:name|resident|owner|caller|complainant)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,.;\n]|$)/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

/**
 * Scans text for sensitive PII patterns without altering it.
 */
export function detectSensitivePatterns(rawText) {
  const cleaned = scrubControlChars(rawText, { allowNewlines: true });
  const hits = [];
  for (const rule of REDACTION_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(cleaned)) {
      hits.push({ key: rule.key, label: rule.label });
    }
  }
  return hits;
}

/**
 * Redacts sensitive patterns and returns both sanitized text and matched flags.
 */
export function redactSensitiveText(rawText, { allowNewlines = true } = {}) {
  let text = scrubControlChars(rawText, { allowNewlines });
  const redactedFlags = [];

  for (const rule of REDACTION_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    if (matcher.test(text)) {
      redactedFlags.push(rule.key);
      text = text.replace(new RegExp(rule.regex.source, rule.regex.flags), rule.replacement);
    }
  }

  return {
    text: text.replace(/[ \t]{2,}/g, ' ').trim(),
    redactedFlags,
  };
}

/**
 * Keeps only a short masked reference suffix (e.g., "XXXX-4821") so full
 * portal ticket numbers or citizen IDs are never stored locally.
 */
export function maskReferenceCode(rawCode) {
  const cleaned = scrubControlChars(rawCode).replace(/[^A-Za-z0-9-]/g, '').trim();
  if (!cleaned) return '';
  if (/^X+-[A-Za-z0-9]{1,6}$/i.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  const alnum = cleaned.replace(/-/g, '').toUpperCase();
  if (alnum.length <= 4) {
    return `XXXX-${alnum}`;
  }
  return `XXXX-${alnum.slice(-4)}`;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and properly quotes CSV cells.
 */
export function escapeCsvCell(rawValue) {
  let str = scrubControlChars(rawValue === null || rawValue === undefined ? '' : String(rawValue));
  const trimmedStart = str.replace(/^[\s]+/, '');
  if (
    trimmedStart.startsWith('=') ||
    trimmedStart.startsWith('+') ||
    trimmedStart.startsWith('-') ||
    trimmedStart.startsWith('@') ||
    str.startsWith('\t') ||
    str.startsWith('\r')
  ) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Guarantees a safe plain-text download filename.
 */
export function sanitizeFilename(name, fallback = 'urban-flood-export.txt') {
  const cleaned = scrubControlChars(name).replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 80);
  return cleaned || fallback;
}
