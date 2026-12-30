/**
 * @file privacy.js
 * @description Official-URL allowlist validation, PII detection/redaction, reference masking,
 * CWE-1236 CSV formula neutralization, and public/private isolation for Issue #6890.
 * Reuses repository-shared dataMinimization.js and safeContent.js helpers.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // Central disaster management, early warning & emergency portals
  'ndmindia.mha.gov.in',
  'www.ndmindia.mha.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'sachet.ndma.gov.in',
  'ndrf.gov.in',
  'www.ndrf.gov.in',
  '112.gov.in',
  'www.112.gov.in',
  'cwc.gov.in',
  'www.cwc.gov.in',
  'mausam.imd.gov.in',
  'incois.gov.in',
  'www.incois.gov.in',
  // Multi-agency benefit, document, disbursement, grievance & legal aid portals
  'pmfby.gov.in',
  'www.pmfby.gov.in',
  'pmkisan.gov.in',
  'www.pmkisan.gov.in',
  'agricoop.gov.in',
  'www.agricoop.gov.in',
  'pmayg.nic.in',
  'pmay-urban.gov.in',
  'www.pmay-urban.gov.in',
  'nfsa.gov.in',
  'www.nfsa.gov.in',
  'pmjay.gov.in',
  'www.pmjay.gov.in',
  'eshram.gov.in',
  'www.eshram.gov.in',
  'digilocker.gov.in',
  'www.digilocker.gov.in',
  'pfms.nic.in',
  'pfms.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'cms.rbi.org.in',
  'nalsa.gov.in',
  'www.nalsa.gov.in',
  'csc.gov.in',
  'www.csc.gov.in',
  'www.india.gov.in',
  'india.gov.in',
  'bhuvan.nrsc.gov.in',
  // Verified State / UT disaster management & revenue relief portals
  'www.osdma.org',
  'osdma.org',
  'revenue.odisha.gov.in',
  'sdma.kerala.gov.in',
  'asdma.assam.gov.in',
  'www.gsdma.org',
  'gsdma.org',
  'rahat.up.nic.in',
  'bsdma.bihar.gov.in',
  'msdma.maharashtra.gov.in',
  'tnsmart.tn.gov.in',
  'dmrelief.rajasthan.gov.in',
  'wbdmd.gov.in',
  'ddma.delhi.gov.in',
  'ksndmc.org',
  'www.ksndmc.org',
  'apsdma.ap.gov.in',
  'usdma.uk.gov.in',
  'hpsdma.nic.in',
  'sdma.cg.gov.in',
  'revenue.punjab.gov.in',
  'fire.telangana.gov.in',
  'www.jharkhand.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const DOMAIN_SENSITIVE_PATTERNS = Object.freeze([
  {
    id: 'otp_secret',
    label: 'OTP / PIN / password / token',
    regex: /\b(otp|pin|passcode|password|mpin|cvv|secret|bearer)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    id: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,64}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|sbi|icici)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    id: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    id: 'vid_or_aadhaar',
    label: 'Aadhaar / VID-like number (12 or 16 digits)',
    regex: /\b(?:\d{4}[\s-]){3}\d{4}\b|\b\d{16}\b|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID-NUMBER]',
  },
  {
    id: 'abha_id',
    label: 'ABHA health ID',
    regex: /\b\d{2}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED-ABHA]',
  },
  {
    id: 'labeled_claim_id',
    label: 'Claim / policy / ration / medical / case ID',
    regex:
      /\b(pmfby|pmjay|abha|udid|ration|claim|policy|fir|mlc|case|khata|khasra|survey|sanction|ack|acknowledgement|mrn|uhid|ppo|account|acct|a\/c)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[a-zA-Z0-9/-]{4,28}\b/gi,
    replacement: '$1: [REDACTED-REF]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?<![\d])(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    id: 'bank_account',
    label: 'Long numeric bank/account number (9–18 digits)',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    id: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    id: 'coordinates',
    label: 'Exact GPS coordinates',
    regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g,
    replacement: '[REDACTED-LOCATION]',
  },
  {
    id: 'labeled_person',
    label: 'Personal name label',
    regex: /\b(name|applicant|beneficiary|deceased|victim|patient|guardian)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,40}(?=[,;\n]|$)/gi,
    replacement: '$1: [REDACTED-NAME]',
  },
]);

/**
 * Checks whether a string contains ASCII control characters.
 * @param {string} value
 * @returns {boolean}
 */
export function hasControlCharacters(value) {
  if (typeof value !== 'string') return false;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 0 && code <= 31) || code === 127) return true;
  }
  return false;
}

/**
 * Strips disallowed ASCII control characters while optionally preserving newlines/tabs.
 * @param {unknown} value
 * @param {{ preserveNewlines?: boolean }} [options]
 * @returns {string}
 */
export function stripControlChars(value, { preserveNewlines = false } = {}) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const isLine = preserveNewlines && (code === 10 || code === 13 || code === 9);
    if (isLine || (code >= 32 && code !== 127)) {
      out += value[i];
    }
  }
  return out;
}

/**
 * Validates that a URL is credential-free HTTPS pointing to an allowlisted official domain.
 * Returns normalized origin + path (query strings and fragments removed) or ''.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeOfficialUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || hasControlCharacters(trimmed)) return '';
  const httpSafe = safeHttpUrl(trimmed);
  if (!httpSafe) return '';
  try {
    const parsed = new URL(httpSafe);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(hostname)) return '';
    const stripped = stripUrlForSharing(parsed.href);
    return stripped || '';
  } catch {
    return '';
  }
}

/**
 * Identifies categories of sensitive personal or financial information present in free text.
 * @param {unknown} value
 * @returns {string[]}
 */
export function detectSensitiveKinds(value) {
  if (typeof value !== 'string' || !value) return [];
  const clean = stripControlChars(value, { preserveNewlines: true });
  const hits = [];
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    if (re.test(clean)) {
      hits.push(rule.label);
    }
  }
  return hits;
}

/**
 * Convenience predicate for sensitive data detection.
 * @param {unknown} value
 * @returns {boolean}
 */
export function hasSensitiveData(value) {
  return detectSensitiveKinds(value).length > 0;
}

/**
 * Sanitizes and redacts disaster-relief free text for local notes, packets, or issue drafts.
 * Strips HTML tags, control chars, credentials, personal identifiers, and exact GPS coords.
 * @param {unknown} value
 * @param {{ maxLength?: number }} [options]
 * @returns {{ text: string, redactedKinds: string[], wasRedacted: boolean }}
 */
export function redactDisasterReliefText(value, { maxLength = 1500 } = {}) {
  if (typeof value !== 'string') {
    return { text: '', redactedKinds: [], wasRedacted: false };
  }
  const withoutTags = sanitizePlainText(stripControlChars(value, { preserveNewlines: true }), {
    max: maxLength * 2,
    multiline: true,
  });
  const redactedKinds = detectSensitiveKinds(withoutTags);
  let redacted = withoutTags;
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    redacted = redacted.replace(re, rule.replacement);
  }
  const sharedClean = minimizeForExternal(redacted).slice(0, maxLength).trim();
  const wasRedacted = redactedKinds.length > 0 || sharedClean !== withoutTags.slice(0, maxLength).trim();
  return {
    text: sharedClean,
    redactedKinds,
    wasRedacted,
  };
}

/**
 * Masks an optional user-entered tracking reference to the last 4 alphanumeric characters.
 * Returns '' if no alphanumeric characters exist.
 * @param {unknown} value
 * @returns {string}
 */
export function maskReference(value) {
  if (typeof value !== 'string') return '';
  const cleaned = stripControlChars(value).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '****';
  return `****${cleaned.slice(-4)}`;
}

/**
 * Escapes a single CSV cell and neutralizes spreadsheet formula injection (CWE-1236),
 * including formulas preceded by whitespace, tabs, or carriage returns.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const sanitized = stripControlChars(raw, { preserveNewlines: true }).replace(/\r?\n/g, ' ');
  const trimmedStart = sanitized.replace(/^[ \t]+/, '');
  const startsFormula =
    trimmedStart.startsWith('=') ||
    trimmedStart.startsWith('+') ||
    trimmedStart.startsWith('-') ||
    trimmedStart.startsWith('@') ||
    sanitized.startsWith('\t') ||
    sanitized.startsWith('\r');
  const safe = startsFormula ? `'${sanitized}` : sanitized;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Projects a catalog record into a strict public-safe view.
 * Structurally rejects private records, user-submitted entries, records containing user notes
 * or reference hints, sensitive patterns, or non-allowlisted URLs.
 * @param {Record<string, unknown>} record
 * @returns {Record<string, unknown> | null}
 */
export function toPublicSourceRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView !== true) return null;
  if (record.userSubmitted === true || record.isPrivate === true) return null;
  if ('userNotes' in record || 'referenceHint' in record || 'maskedReference' in record) {
    return null;
  }

  const rawUrl = record.sourceUrl;
  let safeUrl = null;
  if (rawUrl !== null && rawUrl !== undefined && rawUrl !== '') {
    safeUrl = sanitizeOfficialUrl(rawUrl);
    if (!safeUrl) return null;
  }

  const title = sanitizePlainText(record.title || '', { max: 240, multiline: false });
  const issuingAuthority = sanitizePlainText(record.issuingAuthority || '', {
    max: 240,
    multiline: false,
  });
  const applicableGeography = sanitizePlainText(record.applicableGeography || '', {
    max: 200,
    multiline: false,
  });
  const ruleOrNoticeVersion = sanitizePlainText(record.ruleOrNoticeVersion || '', {
    max: 200,
    multiline: false,
  });
  const conflictOrGapNote = sanitizePlainText(record.conflictOrGapNote || '', {
    max: 600,
    multiline: false,
  });

  const combinedText = [title, issuingAuthority, applicableGeography, ruleOrNoticeVersion, conflictOrGapNote].join(' ');
  if (hasSensitiveData(combinedText)) return null;

  return {
    id: sanitizePlainText(record.id || '', { max: 120, multiline: false }),
    title,
    issuingAuthority,
    tier: sanitizePlainText(record.tier || '', { max: 40, multiline: false }),
    applicableGeography,
    sourceType: sanitizePlainText(record.sourceType || '', { max: 60, multiline: false }),
    sourceUrl: safeUrl,
    ruleOrNoticeVersion,
    publicationDate: record.publicationDate || null,
    lastVerifiedDate: record.lastVerifiedDate || null,
    verificationStatus: sanitizePlainText(record.verificationStatus || 'unverified', {
      max: 40,
      multiline: false,
    }),
    conflictOrGapNote,
    isPublicView: true,
  };
}
