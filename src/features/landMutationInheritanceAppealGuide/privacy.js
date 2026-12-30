/**
 * @file privacy.js
 * @description Data-minimization, real-time PII detection & redaction,
 * official HTTPS domain allowlisting, CWE-1236 CSV neutralization, and strict
 * public-projection isolation for Issue #6893.
 */

import {
  CORRECTION_CATEGORIES,
  MAX_DESCRIPTION_LENGTH,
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

/**
 * Strips ASCII control characters to prevent terminal/CSV/DOM smuggling.
 * @param {unknown} value
 * @param {boolean} allowNewlines
 * @returns {string}
 */
export function stripControlChars(value, allowNewlines = false) {
  const str = typeof value === 'string' ? value : String(value ?? '');
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (allowNewlines && (code === 10 || code === 13)) {
      out += '\n';
      continue;
    }
    if (code <= 31 || code === 127) {
      out += ' ';
      continue;
    }
    out += str[i];
  }
  return out;
}

/**
 * Strictly validates that an external source URL is credential-free HTTPS on an
 * exact allowlisted official Indian government domain.
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isAllowedOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) {
    return false;
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 32 || code === 127) {
      return false;
    }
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
  if (parsed.username || parsed.password || parsed.port) {
    return false;
  }
  return ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase());
}

/**
 * Detects likely sensitive personal data or credentials without mutating input.
 * @param {unknown} rawText
 * @returns {Array<{ code: string, label: string }>}
 */
export function detectSensitiveData(rawText) {
  const text = stripControlChars(rawText, true);
  if (!text.trim()) {
    return [];
  }
  const findings = [];
  const seen = new Set();
  for (const rule of SENSITIVE_PATTERNS) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    if (regex.test(text) && !seen.has(rule.code)) {
      seen.add(rule.code);
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return findings;
}

/**
 * Redacts sensitive personal identifiers, credentials, and control characters.
 * Preserves ordinary dates (YYYY-MM-DD) and short plot/khasra numbers (e.g., 142/3).
 * @param {unknown} rawText
 * @param {number} maxLength
 * @returns {{ redacted: string, findings: Array<{ code: string, label: string }>, wasRedacted: boolean }}
 */
export function redactSensitiveText(rawText, maxLength = MAX_NOTE_LENGTH) {
  let clean = stripControlChars(rawText, true).trim();
  const findings = [];
  const seen = new Set();

  for (const rule of SENSITIVE_PATTERNS) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    let matched = false;
    clean = clean.replace(regex, () => {
      matched = true;
      return `[REDACTED:${rule.code.toUpperCase()}]`;
    });
    if (matched && !seen.has(rule.code)) {
      seen.add(rule.code);
      findings.push({ code: rule.code, label: rule.label });
    }
  }

  const limit = Number.isFinite(maxLength) && maxLength > 0 ? Math.floor(maxLength) : MAX_NOTE_LENGTH;
  const truncated = clean.length > limit ? clean.slice(0, limit) : clean;
  return {
    redacted: truncated,
    findings,
    wasRedacted: findings.length > 0,
  };
}

/**
 * Masks an official case or acknowledgement reference to the last 4 alphanumeric characters.
 * Idempotent: already-masked values (`****1234` or `****`) are returned unchanged.
 * @param {unknown} rawReference
 * @returns {string}
 */
export function maskReferenceId(rawReference) {
  const trimmed = stripControlChars(rawReference, false).trim();
  if (/^\*{4}(?:[A-Z0-9]{4})?$/.test(trimmed)) {
    return trimmed;
  }
  const cleaned = trimmed
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, MAX_REF_LENGTH);
  if (!cleaned) {
    return '';
  }
  if (cleaned.length <= 4) {
    return '****';
  }
  return `****${cleaned.slice(-4).toUpperCase()}`;
}

/**
 * Sanitizes a user-created local note and enforces hard non-public isolation flags.
 * @param {Record<string, unknown>} raw
 * @returns {{ note: Record<string, unknown>, warnings: string[] }}
 */
export function sanitizePrivateNote(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const titleRes = redactSensitiveText(input.title || '', 100);
  const textRes = redactSensitiveText(input.noteText || '', MAX_NOTE_LENGTH);
  const maskedRef = maskReferenceId(input.referenceId || '');

  const uniqueLabels = Array.from(
    new Set([...titleRes.findings, ...textRes.findings].map((item) => item.label)),
  );
  const warnings = uniqueLabels.map(
    (label) => `Removed potential sensitive data (${label}) before saving locally.`,
  );

  const safeId = stripControlChars(input.id || '', false)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);

  const note = {
    id: safeId || `note-${Date.now()}`,
    title: titleRes.redacted || 'Untitled private note',
    referenceId: maskedRef,
    noteText: textRes.redacted,
    createdAt: typeof input.createdAt === 'string' && input.createdAt.length <= 40
      ? stripControlChars(input.createdAt, false)
      : '',
    // Hard isolation invariants: caller cannot flip a private note into a public view.
    isPublicView: false,
    officiallyConfirmed: false,
    submittedToGovernment: false,
  };

  return { note, warnings };
}

/**
 * Sanitizes a local incorrect-information report draft.
 * Never auto-transmits and drops disallowed non-government URLs.
 * @param {Record<string, unknown>} raw
 * @returns {{ draft: Record<string, unknown>, warnings: string[], urlRejected: boolean }}
 */
export function sanitizeCorrectionDraft(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const sourceId = stripControlChars(input.sourceId || '', false)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  const category = CORRECTION_CATEGORIES.includes(input.category)
    ? input.category
    : 'other';

  const descRes = redactSensitiveText(input.description || '', MAX_DESCRIPTION_LENGTH);
  const corrRes = redactSensitiveText(input.proposedCorrection || '', MAX_DESCRIPTION_LENGTH);
  const rawUrl = stripControlChars(input.officialSourceUrl || '', false).trim();
  const urlRejected = Boolean(rawUrl && !isAllowedOfficialUrl(rawUrl));
  const safeUrl = rawUrl && !urlRejected ? rawUrl : '';

  const warnings = Array.from(
    new Set([...descRes.findings, ...corrRes.findings].map((item) => item.label)),
  ).map((label) => `Redacted sensitive item (${label}) from the local correction draft.`);

  if (urlRejected) {
    warnings.push(
      'Dropped suggested URL because only credential-free HTTPS links on allowlisted .gov.in or .nic.in domains are accepted.',
    );
  }

  return {
    draft: {
      sourceId,
      category,
      description: descRes.redacted,
      proposedCorrection: corrRes.redacted,
      officialSourceUrl: safeUrl,
      // Hard isolation invariants: drafts remain local and unverified.
      isPublicView: false,
      submittedToServer: false,
      officiallyVerified: false,
    },
    warnings,
    urlRejected,
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats an RFC-4180 CSV cell.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  let text = stripControlChars(value ?? '', false);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replaceAll('"', '""');
  return `"${escaped}"`;
}

/**
 * Strictly projects a catalog source record for public display, JSON export, or CSV export.
 * Drops any private, citizen-submitted, or disallowed-URL record structurally.
 * @param {Record<string, unknown>} record
 * @returns {Record<string, unknown>|null}
 */
export function projectPublicSource(record) {
  if (!record || typeof record !== 'object') {
    return null;
  }
  if (
    record.isPublicView === false ||
    record.isCitizenSubmission === true ||
    record.submittedByUser === true ||
    record.submittedToGovernment === true ||
    record.submittedToServer === true
  ) {
    return null;
  }
  const hasUrl = record.sourceUrl !== null && record.sourceUrl !== undefined && record.sourceUrl !== '';
  if (hasUrl && !isAllowedOfficialUrl(record.sourceUrl)) {
    return null;
  }
  if (!hasUrl && record.verificationStatus !== 'unavailable') {
    return null;
  }

  const projected = {};
  for (const key of PUBLIC_SOURCE_ALLOWLIST_KEYS) {
    if (key === 'stateCodes') {
      projected.stateCodes = Array.isArray(record.stateCodes)
        ? record.stateCodes.filter((code) => typeof code === 'string')
        : [];
    } else if (key === 'sourceUrl') {
      projected.sourceUrl = hasUrl ? String(record.sourceUrl).trim() : null;
    } else {
      projected[key] = record[key] ?? null;
    }
  }
  return projected;
}
