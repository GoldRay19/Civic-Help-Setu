/**
 * @file privacy.js
 * @description Strict official-URL validation, PII detection/redaction, reference masking,
 * CWE-1236 CSV neutralization, and public-view isolation for Issue #6872.
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'cpao.nic.in',
  'doppw.gov.in',
  'pgportal.gov.in',
  'sparsh.defencepension.gov.in',
  'www.epfindia.gov.in',
  'epfindia.gov.in',
  'epfigms.gov.in',
  'jeevanpramaan.gov.in',
  'nsap.nic.in',
  'pfms.nic.in',
  'pfms.gov.in',
  'cms.rbi.org.in',
  'www.rbi.org.in',
  'nalsa.gov.in',
  'www.csc.gov.in',
  'sjsa.maharashtra.gov.in',
  'sevaarth.mahakosh.gov.in',
  'mahakosh.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'sspy-up.gov.in',
  'jansunwai.up.nic.in',
  'ssp.rajasthan.gov.in',
  'www.sspmis.bihar.gov.in',
  'sspmis.bihar.gov.in',
  'sevasindhu.karnataka.gov.in',
  'khajane2.karnataka.gov.in',
  'ipgrs.karnataka.gov.in',
  'cag.gov.in',
  'agae.tn.nic.in',
  'cmcell.tn.gov.in',
  'jaibangla.wb.gov.in',
  'socialwelfare.delhi.gov.in',
  'wcd.delhi.gov.in',
  'pgms.delhi.gov.in',
  'online.ndmc.gov.in',
  'www.india.gov.in',
]);

function hasDisallowedControlChar(value) {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 0 && code <= 31) || code === 127) {
      return true;
    }
  }
  return false;
}

const PII_PATTERNS = Object.freeze([
  {
    id: 'otp_secret',
    label: 'OTP / PIN / password',
    regex: /\b(otp|pin|passcode|password|mpin|cvv)\s*[:=-]?\s*[a-zA-Z0-9@#_*-]{3,20}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    id: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,64}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    id: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    id: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    id: 'aadhaar_like',
    label: '12-digit Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-12DIGIT-ID]',
  },
  {
    id: 'bank_account',
    label: 'Long numeric bank/account ID (11–18 digits)',
    regex: /\b\d{11,18}\b/g,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
]);

/**
 * Strips ASCII control characters while preserving normal newlines/tabs where needed.
 */
export function stripControlChars(value) {
  if (typeof value !== 'string') return '';
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const keep = code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
    if (keep) result += value[i];
  }
  return result;
}

/**
 * Validates that a URL is strictly HTTPS, credential-free, and on the allowlisted
 * official government/regulator domains.
 */
export function isSafeOfficialUrl(rawUrl, allowlist = ALLOWED_OFFICIAL_HOSTS) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed) || hasDisallowedControlChar(trimmed)) return false;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (parsed.port && parsed.port !== '443') return false;

  const hostname = parsed.hostname.toLowerCase();
  if (allowlist.includes(hostname)) return true;

  // Permit subdomains of explicitly allowlisted *.gov.in / *.nic.in / *.rbi.org.in hosts
  // only when the parent itself is in the allowlist.
  return allowlist.some(
    (allowed) =>
      allowed.startsWith('www.') === false &&
      (hostname === allowed || hostname.endsWith(`.${allowed}`)),
  );
}

/**
 * Detects likely PII / credential categories in user-entered text.
 * Returns an array of `{ id, label }` matches without echoing the raw secret.
 */
export function detectSensitiveData(text) {
  const cleaned = stripControlChars(text);
  if (!cleaned) return [];
  const findings = [];
  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(cleaned)) {
      findings.push({ id: pattern.id, label: pattern.label });
    }
    pattern.regex.lastIndex = 0;
  }
  return findings;
}

/**
 * Redacts detected sensitive tokens before local persistence, draft copying, or export.
 */
export function redactSensitiveText(text) {
  let output = stripControlChars(text);
  if (!output) return '';
  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    output = output.replace(pattern.regex, pattern.replacement);
    pattern.regex.lastIndex = 0;
  }
  return output.trim();
}

/**
 * Masks an official PPO, ticket, or payment reference down to its last 4 alphanumeric characters.
 * Never retains the leading digits/prefix in local notes or exports.
 */
export function maskReference(value) {
  const cleaned = stripControlChars(value).replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) {
    return `****${cleaned.slice(-2)}`;
  }
  return `****${cleaned.slice(-4)}`;
}

/**
 * Neutralizes spreadsheet formula injection prefixes (CWE-1236) before CSV quoting.
 */
export function neutralizeCsvCell(value) {
  const raw = stripControlChars(value === null || value === undefined ? '' : String(value));
  const safe = /^[=+\-@\t\r]/.test(raw) || /^\s+[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Public-view isolation barrier: structurally removes any record marked private,
 * citizen-submitted, unverified user input, or missing an allowlisted official HTTPS URL.
 */
export function projectPublicSourceRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView !== true) return null;
  if (record.isCitizenSubmission === true || record.submittedToGovernment === true) return null;
  if (record.privateNote || record.userNotes || record.referenceHint) return null;
  if (!isSafeOfficialUrl(record.url)) return null;

  return Object.freeze({
    id: String(record.id),
    title: String(record.title),
    authority: String(record.authority),
    jurisdictionLevel: String(record.jurisdictionLevel),
    applicableGeography: String(record.applicableGeography),
    sourceKind: String(record.sourceKind),
    url: String(record.url),
    lastVerifiedDate: String(record.lastVerifiedDate),
    publicationDate: record.publicationDate ? String(record.publicationDate) : null,
    ruleOrNoticeVersion: String(record.ruleOrNoticeVersion),
    verificationStatus: String(record.verificationStatus),
    conflictOrGapNote: record.conflictOrGapNote ? String(record.conflictOrGapNote) : '',
    whatItCovers: String(record.whatItCovers),
    limitations: String(record.limitations),
    isPublicView: true,
  });
}
