/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-data detection/redaction, official-host allowlist,
 * CSV formula-injection protection (CWE-1236), and public-view isolation for Issue #6892.
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze(
  new Set([
    'pensionersportal.gov.in',
    'bhavishya.nic.in',
    'cpao.nic.in',
    'doppw.gov.in',
    'pgportal.gov.in',
    'sparsh.defencepension.gov.in',
    'www.epfindia.gov.in',
    'epfigms.gov.in',
    'pensionsahayak.pfrda.org.in',
    'npstrust.org.in',
    'www.npscra.proteantech.in',
    'npscra.nsdl.co.in',
    'indianrailways.gov.in',
    'jeevanpramaan.gov.in',
    'nsap.dord.gov.in',
    'nsap.nic.in',
    'pfms.gov.in',
    'pfms.nic.in',
    'cms.rbi.org.in',
    'nalsa.gov.in',
    'www.csc.gov.in',
    'sjsa.maharashtra.gov.in',
    'sevaarth.mahakosh.gov.in',
    'aaplesarkar.mahaonline.gov.in',
    'sspy-up.gov.in',
    'jansunwai.up.nic.in',
    'ssp.rajasthan.gov.in',
    'www.sspmis.bihar.gov.in',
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
    'welfarepension.lsgkerala.gov.in',
    'ssepd.gov.in',
    'www.odishatreasury.gov.in',
    'socialsecurity.mp.gov.in',
    'pension.mp.gov.in',
    'sje.gujarat.gov.in',
    'online.ndmc.gov.in',
  ]),
);

function stripControlChars(input) {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 10 || code === 13 || code === 9 || (code >= 32 && code !== 127)) {
      out += input[i];
    }
  }
  return out;
}

const SENSITIVE_RULES = Object.freeze([
  Object.freeze({
    id: 'secret_credential',
    label: 'OTP / PIN / password / CVV',
    pattern: /\b(?:otp|pin|password|passwd|cvv|mpin|tpin)\s*[:=\-#]?\s*[A-Za-z0-9@#$%!._*-]{3,}/gi,
    replacement: '[REDACTED-SECRET]',
  }),
  Object.freeze({
    id: 'email',
    label: 'email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  }),
  Object.freeze({
    id: 'upi_id',
    label: 'UPI handle',
    pattern: /\b[A-Za-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|postbank|pingpay|waaxis)\b/gi,
    replacement: '[REDACTED-UPI]',
  }),
  Object.freeze({
    id: 'pan',
    label: 'PAN number',
    pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  }),
  Object.freeze({
    id: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  }),
  Object.freeze({
    id: 'aadhaar_like',
    label: '12–16 digit Aadhaar / VID-like number',
    pattern: /\b(?:\d{4}[\s-]?){2,3}\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  }),
  Object.freeze({
    id: 'bank_account',
    label: 'bank account / long numeric ID',
    pattern: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  }),
  Object.freeze({
    id: 'phone_in',
    label: 'Indian phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  }),
]);

export function sanitizeOfficialUrl(rawUrl) {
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
  if (!ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase())) return null;
  return parsed.toString();
}

export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (matcher.test(text)) {
      findings.push({ id: rule.id, label: rule.label });
    }
  }
  return findings;
}

export function redactSensitiveText(text, maxLength = 500) {
  if (typeof text !== 'string') return '';
  let result = stripControlChars(text).replace(/\r\n?/g, '\n');
  for (const rule of SENSITIVE_RULES) {
    const replacer = new RegExp(rule.pattern.source, rule.pattern.flags);
    result = result.replace(replacer, rule.replacement);
  }
  const normalized = result.trim();
  return normalized.length > maxLength ? normalized.slice(0, maxLength) : normalized;
}

export function maskReferenceLast4(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const alnum = stripControlChars(rawRef).replace(/[^A-Za-z0-9]/g, '');
  if (!alnum) return '';
  if (alnum.length <= 4) return `****${alnum.toUpperCase()}`;
  return `****${alnum.slice(-4).toUpperCase()}`;
}

export function neutralizeCsvCell(value) {
  const str = stripControlChars(String(value ?? ''));
  const needsPrefix = /^[\s]*[=+\-@\t\r]/.test(str);
  const safe = needsPrefix ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toPublicCatalogRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView !== true) return null;
  if (record.userSubmitted === true || record.containsPersonalData === true) return null;
  if (typeof record.privateNotes === 'string' && record.privateNotes.trim() !== '') return null;
  if (typeof record.referenceHint === 'string' && record.referenceHint.trim() !== '') return null;

  const safeUrl = record.url ? sanitizeOfficialUrl(record.url) : null;
  if (record.url && !safeUrl) return null;

  return Object.freeze({
    id: String(record.id || ''),
    title: redactSensitiveText(String(record.title || ''), 160),
    issuingAuthority: redactSensitiveText(String(record.issuingAuthority || ''), 200),
    jurisdictionLevel: String(record.jurisdictionLevel || ''),
    applicableGeography: redactSensitiveText(String(record.applicableGeography || ''), 200),
    sourceKind: String(record.sourceKind || ''),
    url: safeUrl,
    lastVerifiedDate: record.lastVerifiedDate || null,
    publicationDate: record.publicationDate || null,
    ruleOrNoticeVersion: redactSensitiveText(String(record.ruleOrNoticeVersion || ''), 200),
    verificationStatus: String(record.verificationStatus || 'unavailable'),
    conflictOrGapNote: redactSensitiveText(String(record.conflictOrGapNote || ''), 360),
    whatItCovers: redactSensitiveText(String(record.whatItCovers || ''), 300),
    limitations: redactSensitiveText(String(record.limitations || ''), 300),
    isPublicView: true,
  });
}
