/**
 * @file privacy.js
 * @description Allowlisted official URL validation, safe tel: validation, PII &
 * parcel-identifier redaction, control-character scrubbing, and CWE-1236 CSV
 * formula neutralization for the Irrigation Canal Schedule Verification Hub (#7492).
 */

const OFFICIAL_DOMAIN_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.maharashtra.gov.in',
  '.karnataka.gov.in',
  '.punjab.gov.in',
  '.up.gov.in',
  '.tn.gov.in',
  '.rajasthan.gov.in',
]);

const REDACTION_RULES = Object.freeze([
  {
    key: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    regex: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'bank_account',
    regex: /\b\d{11,18}\b/g,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'gps_coords',
    regex: /\b-?(?:[1-8]?\d(?:\.\d{3,})|90\.0{3,})\s*,\s*-?(?:1[0-7]\d(?:\.\d{3,})|[1-9]?\d(?:\.\d{3,})|180\.0{3,})\b/g,
    replacement: '[REDACTED-GPS]',
  },
  {
    key: 'parcel_id',
    regex: /\b(?:survey|khasra|gat|khata|khatauni|patta)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9/-]{2,18}\b/gi,
    replacement: '[REDACTED-PARCEL]',
  },
  {
    key: 'labeled_person',
    regex: /\b(?:farmer|owner|name|officer|applicant|sarpanch|witness)\s*[:=-]\s*[A-Za-z][A-Za-z .]{1,36}/gi,
    replacement: '[REDACTED-NAME]',
  },
]);

export function scrubControlChars(value) {
  if (value === null || value === undefined) return '';
  let out = '';
  const str = String(value);
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9 || (code >= 32 && code !== 127)) {
      out += str[i];
    }
  }
  return out.trim();
}

export function isAllowlistedOfficialUrl(urlString) {
  if (typeof urlString !== 'string' || !urlString.trim()) return false;
  try {
    const parsed = new URL(urlString.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local')) return false;
    return OFFICIAL_DOMAIN_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

export function isSafeEmergencyTel(telHref) {
  if (typeof telHref !== 'string') return false;
  return /^tel:[+\d-]{3,15}$/.test(telHref.trim());
}

export function redactSensitiveText(input) {
  const cleaned = scrubControlChars(input);
  if (!cleaned) {
    return { text: '', redactedCategories: [], hadRedactions: false };
  }
  let text = cleaned;
  const redactedSet = new Set();

  for (const rule of REDACTION_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      redactedSet.add(rule.key);
      rule.regex.lastIndex = 0;
      text = text.replace(rule.regex, rule.replacement);
    }
  }

  return {
    text,
    redactedCategories: Array.from(redactedSet),
    hadRedactions: redactedSet.size > 0,
  };
}

export function hasPotentialPii(input) {
  return redactSensitiveText(input).hadRedactions;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely RFC-4180 quotes CSV cells.
 */
export function sanitizeCsvCell(value) {
  const raw = scrubControlChars(value).replace(/\r\n|\r|\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function sanitizePlainExportText(value) {
  return redactSensitiveText(value).text;
}
