/**
 * @file privacy.js
 * @description Official-URL allowlisting, victim-identity/casualty screening,
 * PII redaction, unsafe-entry detection, safe contact hrefs, and CWE-1236 CSV escaping
 * for Issue #8036.
 *
 * Reuses repository-shared `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  safeMailtoHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // National emergency, disaster management & statutory bodies
  '112.gov.in',
  'www.112.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'sachet.ndma.gov.in',
  'ndrf.gov.in',
  'www.ndrf.gov.in',
  'ndmindia.mha.gov.in',
  'www.ndmindia.mha.gov.in',
  'mha.gov.in',
  'www.mha.gov.in',
  'nidm.gov.in',
  'www.nidm.gov.in',
  'nidm.mha.gov.in',
  'www.india.gov.in',
  'india.gov.in',
  // Public health, blood bank, trauma & mental health support
  'mohfw.gov.in',
  'www.mohfw.gov.in',
  'telemanas.mohfw.gov.in',
  'eraktkosh.mohfw.gov.in',
  'ors.gov.in',
  'www.ors.gov.in',
  'nhp.gov.in',
  'www.nhp.gov.in',
  // Family assistance, child protection, senior citizens & legal aid
  'missionvatsalya.wcd.gov.in',
  'wcd.gov.in',
  'www.wcd.gov.in',
  'dosje.gov.in',
  'www.dosje.gov.in',
  'nalsa.gov.in',
  'www.nalsa.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  // Verified State / UT disaster management portals
  'osdma.org',
  'www.osdma.org',
  'sdma.kerala.gov.in',
  'asdma.assam.gov.in',
  'gsdma.org',
  'www.gsdma.org',
  'rahat.up.nic.in',
  'msdma.maharashtra.gov.in',
  'tnsmart.tn.gov.in',
  'dmrelief.rajasthan.gov.in',
  'wbdmd.gov.in',
  'ddma.delhi.gov.in',
  'apsdma.ap.gov.in',
  'usdma.uk.gov.in',
  'hpsdma.nic.in',
  'sdma.cg.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_PII_PATTERNS = Object.freeze([
  {
    regex: /\b(otp|pin|passcode|password|mpin|cvv|secret|bearer)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    regex: /\b[a-zA-Z0-9._-]{2,64}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|sbi|icici)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    regex: /\b\d{2}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_ABHA]',
  },
  {
    regex: /\b(?:\d{4}[\s-]){3}\d{4}\b|\b\d{16}\b|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    regex:
      /\b(abha|udid|pmjay|ration|mrn|uhid|fir|mlc|case|patient|ward-bed|claim|account|acct|a\/c)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[a-zA-Z0-9/-]{3,28}\b/gi,
    replacement: '$1: [REDACTED_REF]',
  },
  {
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
  {
    regex: /\b(name|applicant|contact person|reporter|relative|guardian|family of|patient|victim|deceased|missing|trapped|injured)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,40}(?=\s*(?:\[|,|;|\n|\d|$))/gi,
    replacement: '$1: [REDACTED_NAME]',
  },
]);

const VICTIM_OR_CASUALTY_PATTERNS = Object.freeze([
  /\b(victim|deceased|dead body|corpse|missing person|trapped person|injured person|survivor list|casualty list|patient name)\s*[:=-]/i,
  /\b\d+\s*(?:people|persons|workers|children|residents|victims|bodies|fatalities|casualties)?\s*(?:dead|killed|deceased|missing|trapped|injured|recovered from rubble)\b/i,
  /\b(death toll|casualty count|casualties|fatalities)\s*[:=-]?\s*\d+/i,
  /\bidentified as\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/,
  /\bbody\s+(?:of|found|recovered)\b/i,
]);

const UNSAFE_ENTRY_OR_INTERFERENCE_PATTERNS = Object.freeze([
  /\b(go inside|enter|re-?enter|walk into|climb on(?:to)?)\s+(?:the\s+)?(?:damaged|collapsed|cracked|leaning|unstable)\s+(?:building|structure|flat|house|rubble|debris)\b/i,
  /\b(pull|dig)\s+(?:people|survivors|victims)\s+out\s+(?:yourself|by hand)\b/i,
  /\b(crowd|gather)\s+(?:near|at|around)\s+(?:the\s+)?(?:collapse|rubble|site|ambulance)\b/i,
]);

/**
 * Strips disallowed ASCII control characters using character-code inspection.
 * @param {unknown} value
 * @param {{ preserveNewlines?: boolean }} [options]
 * @returns {string}
 */
export function stripControlChars(value, { preserveNewlines = false } = {}) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const keepLine = preserveNewlines && (code === 10 || code === 13 || code === 9);
    if (keepLine || (code >= 32 && code !== 127)) {
      out += value[i];
    }
  }
  return out;
}

/**
 * Returns true if the URL is credential-free HTTPS on our verified official host allowlist.
 * Returns normalized origin + path (query strings and fragments removed), or ''.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeOfficialUrl(value) {
  const valid = safeHttpUrl(value);
  if (!valid) return '';
  try {
    const parsed = new URL(valid);
    if (parsed.protocol !== 'https:') return '';
    if (!ALLOWED_HOST_SET.has(parsed.hostname.toLowerCase())) return '';
    return stripUrlForSharing(parsed.href) || '';
  } catch {
    return '';
  }
}

/**
 * Returns a credential-free HTTPS URL stripped of query/fragment for an unverified lead link,
 * or '' if unsafe/non-HTTPS. Never implies official verification.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeLeadUrl(value) {
  const valid = safeHttpUrl(value);
  if (!valid) return '';
  try {
    const parsed = new URL(valid);
    if (parsed.protocol !== 'https:') return '';
    return stripUrlForSharing(parsed.href) || '';
  } catch {
    return '';
  }
}

/**
 * Screens text for HTML/control chars, personal data, secrets, victim identities,
 * unverified casualty counts, and unsafe structural-entry wording.
 *
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{
 *   redacted: string,
 *   changed: boolean,
 *   hasCasualtyOrVictimRisk: boolean,
 *   hasUnsafeEntryAdvice: boolean
 * }}
 */
export function screenAndRedactText(value, { max = 600, multiline = true } = {}) {
  const rawString = stripControlChars(String(value ?? ''), { preserveNewlines: multiline });
  const plain = sanitizePlainText(rawString, { max, multiline });
  const hasCasualtyOrVictimRisk = VICTIM_OR_CASUALTY_PATTERNS.some((re) => re.test(plain));
  const hasUnsafeEntryAdvice = UNSAFE_ENTRY_OR_INTERFERENCE_PATTERNS.some((re) => re.test(plain));

  let redacted = minimizeForExternal(plain);
  for (const rule of EXTRA_PII_PATTERNS) {
    redacted = redacted.replace(rule.regex, rule.replacement);
  }
  redacted = redacted.trim();

  return {
    redacted,
    changed: redacted !== plain.trim(),
    hasCasualtyOrVictimRisk,
    hasUnsafeEntryAdvice,
  };
}

/**
 * Safe tel: href builder delegating to shared safeContent utility.
 * @param {string} number
 * @returns {string}
 */
export function buildSafeTelHref(number) {
  return safeTelHref(number);
}

/**
 * Safe mailto: href builder delegating to shared safeContent utility.
 * @param {string} email
 * @returns {string}
 */
export function buildSafeMailtoHref(email) {
  return safeMailtoHref(email);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats an RFC 4180 CSV cell.
 * Handles leading =, +, -, @, tab, and CR including after leading whitespace.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const text = stripControlChars(String(value ?? ''), { preserveNewlines: true });
  const neutralized = /^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Strips any sensitive fields and enforces public-catalog export guarantees.
 * Rejects community-submitted leads unless `allowCommunityLeads` is explicitly opted in,
 * and even then strictly prefixes them as unverified and drops notes containing PII.
 *
 * @param {object} record
 * @param {{ allowCommunityLeads?: boolean }} [options]
 * @returns {object|null}
 */
export function toSafeExportRecord(record, { allowCommunityLeads = false } = {}) {
  if (!record || typeof record !== 'object') return null;

  const isLead = record.tier === 'community_lead' || record.isUserSubmitted === true;
  if (isLead && !allowCommunityLeads) return null;

  const cleanSourceUrl = isLead
    ? sanitizeLeadUrl(record.sourceUrl || '') || null
    : sanitizeOfficialUrl(record.sourceUrl || '') || null;

  const descCheck = screenAndRedactText(record.serviceDescription || '', { max: 400, multiline: false });
  if (isLead && descCheck.hasCasualtyOrVictimRisk) {
    return null;
  }

  return {
    id: sanitizePlainText(record.id || '', { max: 80, multiline: false }),
    tier: isLead ? 'COMMUNITY_LEAD_UNVERIFIED' : record.tier === 'official_routing_guidance' ? 'OFFICIAL_ROUTING_GUIDANCE' : 'OFFICIAL_CONFIRMED',
    category: sanitizePlainText(record.category || '', { max: 40, multiline: false }),
    name: isLead
      ? `[UNVERIFIED LEAD] ${screenAndRedactText(record.name || '', { max: 140, multiline: false }).redacted}`
      : sanitizePlainText(record.name || '', { max: 180, multiline: false }),
    issuingAuthority: sanitizePlainText(record.issuingAuthority || '', { max: 160, multiline: false }),
    jurisdiction: sanitizePlainText(record.jurisdiction || '', { max: 160, multiline: false }),
    phones: Array.isArray(record.phones) ? record.phones.slice(0, 4).map((p) => sanitizePlainText(p, { max: 32, multiline: false })).filter(Boolean) : [],
    email: isLead ? '' : sanitizePlainText(record.email || '', { max: 120, multiline: false }),
    sourceUrl: cleanSourceUrl || 'Unavailable',
    lastVerifiedDate: sanitizePlainText(record.lastVerifiedDate || 'Not recorded', { max: 20, multiline: false }),
    freshnessStatus: sanitizePlainText(record.freshness?.status || 'unknown', { max: 32, multiline: false }),
    locationStatus: sanitizePlainText(record.locationStatus || 'unknown', { max: 40, multiline: false }),
    verificationStatus: sanitizePlainText(record.verificationStatus || 'unknown', { max: 40, multiline: false }),
    warning: sanitizePlainText(record.exportWarning || '', { max: 240, multiline: false }),
    serviceDescription: descCheck.redacted,
  };
}
