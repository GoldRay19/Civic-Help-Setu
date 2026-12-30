/**
 * @file privacy.js
 * @description Data-minimization, real-time PII detection & redaction, strict
 * official HTTPS host allowlisting, CWE-1236 CSV neutralization, and public
 * source isolation for Issue #6913.
 */

import {
  CORRECTION_CATEGORIES,
  MAX_DESCRIPTION_LENGTH,
  MAX_DISTRICT_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_REF_LENGTH,
  PUBLIC_SOURCE_ALLOWLIST_KEYS,
} from './schema.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze(
  new Set([
    'anyror.gujarat.gov.in',
    'apnakhata.raj.nic.in',
    'apnakhata.rajasthan.gov.in',
    'banglarbhumi.gov.in',
    'bhubharati.telangana.gov.in',
    'bhulekh.mahabhumi.gov.in',
    'bhulekh.ori.nic.in',
    'biharbhumi.bihar.gov.in',
    'dilrmp.gov.in',
    'dlrc.delhi.gov.in',
    'dolr.gov.in',
    'ecourts.gov.in',
    'eferfar.maharashtra.gov.in',
    'entebhoomi.kerala.gov.in',
    'erekha.kerala.gov.in',
    'eservices.tn.gov.in',
    'eswathu.karnataka.gov.in',
    'igod.gov.in',
    'igrsup.gov.in',
    'jamabandi.punjab.gov.in',
    'landrecords.karnataka.gov.in',
    'landrecords.mp.gov.in',
    'mahabhumi.gov.in',
    'meebhoomi.ap.gov.in',
    'nalsa.gov.in',
    'pgportal.gov.in',
    'rcms.mp.gov.in',
    'revenuedepartment.gujarat.gov.in',
    'upbhulekh.gov.in',
    'vaad.up.nic.in',
    'webgis2.mpbhulekh.gov.in',
    'www.indiacode.nic.in',
    'www.sci.gov.in',
  ]),
);

const SENSITIVE_PATTERNS = Object.freeze([
  {
    code: 'credential_or_otp',
    label: 'OTP, PIN, or password',
    regex: /\b(?:otp|pin|password|passwd|passcode|mpin|cvv)\b(?:\s*(?:is|=|:|-)?\s*)\S{2,24}/gi,
  },
  {
    code: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    code: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|sbi|icici|hdfc)\b/gi,
  },
  {
    code: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    code: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
  },
  {
    code: 'aadhaar',
    label: '12-digit Aadhaar-like number',
    regex: /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g,
  },
  {
    code: 'phone',
    label: 'Phone number',
    regex: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
  },
  {
    code: 'bank_account',
    label: 'Bank account number',
    regex: /\b(?:a\/c|acct|account|ac)\b[\s:#.-]*\d{6,18}\b/gi,
  },
  {
    code: 'long_id',
    label: 'Long numeric ID (11-18 digits)',
    regex: /(?<!\d)\d{11,18}(?!\d)/g,
  },
]);

export function stripControlChars(value) {
  if (typeof value !== 'string') {
    return '';
  }
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      result += value[i];
    }
  }
  return result;
}

export function detectSensitiveData(text) {
  const input = stripControlChars(text);
  if (!input.trim()) {
    return [];
  }
  const found = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const clone = new RegExp(rule.regex.source, rule.regex.flags);
    if (clone.test(input)) {
      found.push({ code: rule.code, label: rule.label });
    }
  }
  return found;
}

/**
 * Redacts personal/financial identifiers while preserving ISO dates (YYYY-MM-DD)
 * and short survey/khasra/gat references (e.g. 142/3).
 */
export function redactSensitiveText(text, maxLength = MAX_NOTE_LENGTH) {
  let clean = stripControlChars(text).slice(0, maxLength);
  if (!clean) {
    return { text: '', warnings: [], wasRedacted: false };
  }
  const warnings = [];
  let wasRedacted = false;

  for (const rule of SENSITIVE_PATTERNS) {
    const clone = new RegExp(rule.regex.source, rule.regex.flags);
    if (clone.test(clean)) {
      warnings.push(rule.label);
      wasRedacted = true;
      clean = clean.replace(new RegExp(rule.regex.source, rule.regex.flags), `[REDACTED:${rule.code}]`);
    }
  }

  return { text: clean.trim(), warnings, wasRedacted };
}

export function sanitizeDistrictLabel(value) {
  const { text, warnings, wasRedacted } = redactSensitiveText(value, MAX_DISTRICT_LENGTH);
  return { text, warnings, wasRedacted };
}

/**
 * Masks application/case/receipt references to the last 4 alphanumeric characters
 * (e.g. "MUT-2026-987654" -> "****7654").
 */
export function maskReference(value) {
  const clean = stripControlChars(value).trim().slice(0, MAX_REF_LENGTH);
  if (!clean) {
    return '';
  }
  const alnum = clean.replace(/[^A-Za-z0-9]/g, '');
  if (!alnum) {
    return '';
  }
  if (alnum.length <= 4) {
    return `****${alnum}`;
  }
  return `****${alnum.slice(-4)}`;
}

/**
 * Validates that a URL is credential-free HTTPS and points to an exact
 * allowlisted official .gov.in or .nic.in hostname.
 */
export function isOfficialAllowedUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') {
    return false;
  }
  if (parsed.username || parsed.password) {
    return false;
  }
  if (parsed.port && parsed.port !== '443') {
    return false;
  }
  return ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase());
}

export function sanitizeOfficialUrl(rawUrl) {
  return isOfficialAllowedUrl(rawUrl) ? rawUrl.trim() : null;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and wraps the cell
 * in RFC 4180 double quotes.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : stripControlChars(String(value));
  const flattened = raw.replace(/\r?\n/g, ' ');
  const startsDangerous = /^[=+\-@\t\r]/.test(flattened) || /^\s+[=+\-@\t\r]/.test(flattened);
  const safe = startsDangerous ? `'${flattened}` : flattened;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Public-view isolation boundary: strips any record marked private,
 * citizen-submitted, or carrying a non-allowlisted URL, and copies only
 * explicitly allowlisted public catalog fields.
 */
export function projectPublicSource(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return null;
  }
  if (source.isPublicView === false || source.citizenSubmitted === true || source.isPrivate === true) {
    return null;
  }
  const hasUrl = source.sourceUrl !== null && source.sourceUrl !== undefined && source.sourceUrl !== '';
  if (hasUrl && !isOfficialAllowedUrl(source.sourceUrl)) {
    return null;
  }
  const out = {};
  for (const key of PUBLIC_SOURCE_ALLOWLIST_KEYS) {
    const val = source[key];
    if (Array.isArray(val)) {
      out[key] = [...val];
    } else if (val !== undefined) {
      out[key] = val;
    } else {
      out[key] = null;
    }
  }
  return out;
}

export function sanitizePrivateNote(raw) {
  const titleRedacted = redactSensitiveText(raw?.title || '', 100);
  const bodyRedacted = redactSensitiveText(raw?.body || '', MAX_NOTE_LENGTH);
  const maskedRef = maskReference(raw?.caseRef || '');
  const warnings = Array.from(new Set([...titleRedacted.warnings, ...bodyRedacted.warnings]));

  return {
    note: {
      id: typeof raw?.id === 'string' && raw.id ? raw.id.slice(0, 64) : `note-${Date.now()}`,
      createdAt:
        typeof raw?.createdAt === 'string' && raw.createdAt
          ? raw.createdAt.slice(0, 40)
          : new Date().toISOString(),
      title: titleRedacted.text || 'Local reminder',
      body: bodyRedacted.text,
      maskedRef,
      wasRedacted: titleRedacted.wasRedacted || bodyRedacted.wasRedacted,
      isPublicView: false,
      officiallyConfirmed: false,
      submittedToGovernment: false,
    },
    warnings,
  };
}

export function sanitizeCorrectionDraft(raw, allowedSourceIds = new Set()) {
  const category = CORRECTION_CATEGORIES.includes(raw?.category) ? raw.category : 'other';
  const sourceId =
    typeof raw?.sourceId === 'string' && allowedSourceIds.has(raw.sourceId)
      ? raw.sourceId
      : '';
  const descRedacted = redactSensitiveText(raw?.description || '', MAX_DESCRIPTION_LENGTH);
  const rawUrl = typeof raw?.suggestedOfficialUrl === 'string' ? raw.suggestedOfficialUrl.trim() : '';
  const urlValid = !rawUrl || isOfficialAllowedUrl(rawUrl);

  const errors = {};
  if (!descRedacted.text || descRedacted.text.length < 15) {
    errors.description = 'Describe the issue in at least 15 non-personal characters.';
  }
  if (rawUrl && !urlValid) {
    errors.suggestedOfficialUrl =
      'Provide a credential-free HTTPS URL on an allowlisted official .gov.in or .nic.in domain, or leave this blank.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings: descRedacted.warnings,
    draft: {
      id: typeof raw?.id === 'string' && raw.id ? raw.id.slice(0, 64) : `corr-${Date.now()}`,
      createdAt:
        typeof raw?.createdAt === 'string' && raw.createdAt
          ? raw.createdAt.slice(0, 40)
          : new Date().toISOString(),
      sourceId,
      category,
      description: descRedacted.text,
      suggestedOfficialUrl: rawUrl && urlValid ? rawUrl : '',
      wasRedacted: descRedacted.wasRedacted,
      isPublicView: false,
      submittedToServer: false,
      officiallyVerified: false,
    },
  };
}
