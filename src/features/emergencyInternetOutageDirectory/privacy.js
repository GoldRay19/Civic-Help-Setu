/**
 * @file privacy.js
 * @description Data-minimization, credential/private-communication blocking,
 * official HTTPS host allowlisting, and CSV formula-injection neutralization
 * for Issue #8132.
 *
 * Reuses repository helpers:
 * - src/utils/dataMinimization.js (minimizeForExternal, stripUrlForSharing)
 * - src/utils/safeContent.js (safeHttpUrl, safeTelHref, sanitizePlainText)
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Only vetted Government of India, statutory regulator, public-broadcaster,
 * and State Disaster Management Authority domains verified in this repository
 * or via official government documentation.
 */
export const ALLOWED_OFFICIAL_HOSTS = new Set([
  'dot.gov.in',
  'www.dot.gov.in',
  'egazette.gov.in',
  'trai.gov.in',
  'www.trai.gov.in',
  'sachet.ndma.gov.in',
  'ndma.gov.in',
  'ndmindia.mha.gov.in',
  '112.gov.in',
  'pib.gov.in',
  'www.pib.gov.in',
  'prasarbharati.gov.in',
  'newsonair.gov.in',
  'akashvani.gov.in',
  'pmwani.gov.in',
  'pmwani.cdot.in',
  'csc.gov.in',
  'pgportal.gov.in',
  'india.gov.in',
  'www.india.gov.in',
  'www.osdma.org',
  'sdma.kerala.gov.in',
  'asdma.assam.gov.in',
  'www.gsdma.org',
  'rahat.up.nic.in',
  'msdma.maharashtra.gov.in',
  'ddma.delhi.gov.in',
  'dmrelief.rajasthan.gov.in',
  'wbdmd.gov.in',
  'apsdma.ap.gov.in',
  'usdma.uk.gov.in',
  'hpsdma.nic.in',
]);

/**
 * Returns normalized HTTPS URL only if it has no embedded credentials and its
 * hostname is on ALLOWED_OFFICIAL_HOSTS; otherwise returns ''.
 */
export function safeOfficialHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    if (!ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase())) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function safeShareableOfficialUrl(value) {
  const checked = safeOfficialHttpsUrl(value);
  if (!checked) return '';
  return stripUrlForSharing(checked);
}

export { safeHttpUrl, safeTelHref, sanitizePlainText };

const DOMAIN_SENSITIVE_PATTERNS = [
  {
    code: 'credential',
    label: 'Account password, Wi-Fi key, or login credential',
    regex:
      /\b(?:password|passcode|passwd|pwd|wpa2?|wep|wifi\s*key|wi-?fi\s*password|router\s*login|pppoe|admin\s*login|secret\s*key|access\s*token|refresh\s*token|api[_-]?key|bearer\s+[A-Za-z0-9._~+/=-]+)\s*(?:[:=]|is\b)\s*\S+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    code: 'otp_or_pin',
    label: 'OTP, SIM PIN, or PUK code',
    regex: /\b(?:otp|one[\s-]?time\s*password|sim\s*pin|sim\s*puk|puk|pin\s*code|mpin)\s*(?:[:=]|is\b)?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP_OR_PIN]',
  },
  {
    code: 'private_communication',
    label: 'Private message, SMS body, or call-detail record',
    regex:
      /\b(?:private\s*message|sms\s*text|sms\s*body|whatsapp\s*chat|chat\s*transcript|call\s*detail\s*record|cdr\s*log|my\s*message\s*was)\s*[:=]\s*[^\n]+/gi,
    replacement: '[REDACTED_PRIVATE_COMM]',
  },
  {
    code: 'upi_or_bank',
    label: 'UPI ID, IFSC, or bank/account identifier',
    regex:
      /\b(?:[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}|[A-Z]{4}0[A-Z0-9]{6}|(?:account|acct|a\/c|subscriber|broadband\s*id|imsi|imei)\s*(?:no\.?|number|id)?\s*[:=#]?\s*[A-Za-z0-9-]{6,20})\b/gi,
    replacement: '[REDACTED_ACCOUNT_OR_ID]',
  },
];

const REPO_ID_DETECTORS = [
  {
    code: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    code: 'phone',
    label: 'Personal phone number',
    regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g,
  },
  {
    code: 'aadhaar_or_vid',
    label: 'Aadhaar/VID-like 12 or 16 digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g,
  },
  {
    code: 'pan',
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
  },
  {
    code: 'location_coords',
    label: 'Exact GPS coordinates',
    regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g,
  },
  {
    code: 'secret_token',
    label: 'Session token or API key',
    regex: /\b(?:eyJ[A-Za-z0-9_-]{6,}|(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]+|sk-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|sess_[A-Za-z0-9]{3,})\b/g,
  },
];

function freshRegex(re) {
  return new RegExp(re.source, re.flags);
}

/**
 * Inspects plain text for account credentials, OTPs, SIM PIN/PUK, private
 * communications, tokens, or personal identifiers.
 */
export function detectSensitiveContent(value) {
  const text = sanitizePlainText(value, { max: 4000, multiline: true });
  if (!text) return { hasSensitive: false, findings: [] };

  const findings = [];
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    if (freshRegex(rule.regex).test(text)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  for (const rule of REPO_ID_DETECTORS) {
    if (freshRegex(rule.regex).test(text)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return {
    hasSensitive: findings.length > 0,
    findings,
  };
}

/**
 * Strips HTML/control chars, domain credentials/private communications, and
 * repository-defined secrets/personal identifiers.
 */
export function redactForLocalDraft(value, max = 1200) {
  let text = sanitizePlainText(value, { max, multiline: true });
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    text = text.replace(freshRegex(rule.regex), rule.replacement);
  }
  text = minimizeForExternal(text);
  return text.slice(0, max).trim();
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const raw = sanitizePlainText(value ?? '', { max: 2000, multiline: false });
  const neutralized = /^\s*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Structural gate preventing private/user-submitted/sensitive/unallowlisted
 * records from leaking into public exports.
 */
export function toPublicSourceRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('Invalid source record.');
  }
  if (record.isPublicView === false || record.isUserSubmitted === true) {
    throw new Error('Non-public or user-submitted records cannot be exported publicly.');
  }
  const url = record.sourceUrl ? safeOfficialHttpsUrl(record.sourceUrl) : null;
  if (record.sourceUrl && !url) {
    throw new Error('Source URL is not on the official HTTPS allowlist.');
  }
  const combinedText = [record.title, record.summary, record.jurisdiction, record.authority]
    .filter(Boolean)
    .join(' ');
  const check = detectSensitiveContent(combinedText);
  if (check.hasSensitive) {
    throw new Error('Record contains sensitive content and cannot be exported.');
  }
  return {
    id: sanitizePlainText(record.id, { max: 120, multiline: false }),
    title: sanitizePlainText(record.title, { max: 240, multiline: false }),
    authority: sanitizePlainText(record.authority, { max: 180, multiline: false }),
    jurisdiction: sanitizePlainText(record.jurisdiction, { max: 180, multiline: false }),
    sourceUrl: url || '',
    publishedAt: record.publishedAt ? sanitizePlainText(record.publishedAt, { max: 40, multiline: false }) : '',
    lastVerifiedAt: record.lastVerifiedAt ? sanitizePlainText(record.lastVerifiedAt, { max: 40, multiline: false }) : '',
    status: sanitizePlainText(record.status || '', { max: 60, multiline: false }),
    dataKind: sanitizePlainText(record.dataKind || 'official_reference', { max: 40, multiline: false }),
  };
}
