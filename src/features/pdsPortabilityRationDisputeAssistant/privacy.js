/**
 * @file privacy.js
 * @description Privacy minimization, official-domain HTTPS URL validation,
 * real-time PII/secret detection and redaction, control-character scrubbing,
 * masked reference formatting, public-view safety projection, and CWE-1236
 * CSV formula neutralization for Issue #6874.
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'nfsa.gov.in',
  'dfpd.gov.in',
  'impds.nic.in',
  'www.impds.nic.in',
  'pgportal.gov.in',
  'www.rtionline.gov.in',
  'consumerhelpline.gov.in',
  'mahafood.gov.in',
  'rcms.mahafood.gov.in',
  'mahaepos.gov.in',
  'controllerofrationing-mumbai.gov.in',
  'www.tnpds.gov.in',
  'ahara.karnataka.gov.in',
  'fcs.up.gov.in',
  'nfs.delhi.gov.in',
  'epos.delhi.gov.in',
  'epos.bihar.gov.in',
  'food.wb.gov.in',
  'food.rajasthan.gov.in',
  'sampark.rajasthan.gov.in',
  'civilsupplieskerala.gov.in',
  'pg.civilsupplieskerala.gov.in',
  'dcs-dof.gujarat.gov.in',
  'fcsca.gujarat.gov.in',
  'ipds.gujarat.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

/**
 * Allows only strictly HTTPS URLs targeting explicitly allowlisted official
 * `.gov.in` / `.nic.in` hosts with no embedded credentials.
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
 * Removes ASCII control characters (optionally preserving newlines/tabs).
 */
export function scrubControlChars(input, { allowNewlines = false } = {}) {
  if (input === null || input === undefined) return '';
  const str = String(input);
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 127) continue;
    if (code < 32) {
      if (allowNewlines && (code === 9 || code === 10 || code === 13)) {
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
    label: 'UPI ID',
    regex: /\b[a-z0-9._-]{2,}@[a-z]{2,15}\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    key: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    key: 'otp_or_pin',
    label: 'OTP / PIN / password',
    regex: /\b(?:otp|pin|passcode|password|mpin)\s*(?:is|=|:|-)?\s*[^\s,;]{4,16}/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    key: 'aadhaar',
    label: '12-digit Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    key: 'ration_card_id',
    label: 'ration card / beneficiary ID',
    regex:
      /\b(?:ration(?:\s*card)?|rc|nfsa|fps\s*card|card\s*(?:no|num|number|#)|bpl|aay|phh)\s*(?:no\.?|num\.?|number|id|#|:|-)?\s*[A-Z0-9/-]{7,20}\b/gi,
    replacement: '[REDACTED_CARD_ID]',
  },
  {
    key: 'bank_account',
    label: 'bank account / long ID number',
    regex: /\b\d{13,18}\b/g,
    replacement: '[REDACTED_ACCOUNT_ID]',
  },
  {
    key: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
]);

/**
 * Detects and redacts sensitive personal data and secrets from free-text input.
 */
export function redactSensitiveText(input, maxLength = 500) {
  const cleaned = scrubControlChars(input, { allowNewlines: true }).trim();
  const bounded = maxLength > 0 ? cleaned.slice(0, maxLength) : cleaned;
  let redacted = bounded;
  const detectedTypes = [];

  for (const rule of REDACTION_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(redacted)) {
      detectedTypes.push(rule.label);
      rule.regex.lastIndex = 0;
      redacted = redacted.replace(rule.regex, rule.replacement);
    }
  }

  return {
    sanitizedText: redacted,
    detectedTypes,
    hadSensitiveData: detectedTypes.length > 0,
  };
}

/**
 * Formats an official complaint/acknowledgement reference into a masked label
 * keeping only the last 4 alphanumeric characters to minimize exposure.
 */
export function maskReferenceCode(rawRef) {
  const cleaned = scrubControlChars(rawRef).replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return 'Not recorded';
  if (cleaned.length <= 4) return `****${cleaned.slice(-2)}`;
  return `****${cleaned.slice(-4).toUpperCase()}`;
}

/**
 * Neutralizes spreadsheet formula injection characters (CWE-1236) before
 * wrapping a cell value in RFC-4180 double quotes.
 */
export function escapeCsvCell(value) {
  const cleaned = scrubControlChars(value, { allowNewlines: false });
  const trimmedStart = cleaned.trimStart();
  const needsPrefix =
    trimmedStart.length > 0 && ['=', '+', '-', '@', '\t', '\r'].includes(trimmedStart[0]);
  const leadingRisk = cleaned.length > 0 && ['=', '+', '-', '@'].includes(cleaned[0]);
  const safeValue = needsPrefix || leadingRisk ? `'${cleaned}` : cleaned;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

/**
 * Strictly projects only verified/cataloged public metadata for public views.
 * Private drafts, user notes, and correction drafts are structurally impossible
 * to include in public view projections.
 */
export function projectPublicSourceRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView === false || record.submittedToGovernment === false) {
    return null;
  }
  const safeUrl = sanitizeOfficialUrl(record.url);
  return Object.freeze({
    id: String(record.id || ''),
    title: scrubControlChars(record.title || ''),
    authorityLevel: String(record.authorityLevel || ''),
    issuingAuthority: scrubControlChars(record.issuingAuthority || ''),
    geography: scrubControlChars(record.geography || ''),
    url: safeUrl,
    ruleOrNoticeVersion: scrubControlChars(record.ruleOrNoticeVersion || 'Version not pinned'),
    publicationDate: typeof record.publicationDate === 'string' ? record.publicationDate : null,
    lastVerifiedDate: typeof record.lastVerifiedDate === 'string' ? record.lastVerifiedDate : null,
    freshnessTier: String(record.freshnessTier || 'statutory_framework'),
    verificationStatus: String(record.verificationStatus || 'unavailable'),
    freshnessState: String(record.freshnessState || 'unavailable'),
    ageDays: typeof record.ageDays === 'number' ? record.ageDays : null,
    conflictOrGapNote: scrubControlChars(record.conflictOrGapNote || ''),
    limitationNotice: scrubControlChars(record.limitationNotice || ''),
  });
}
