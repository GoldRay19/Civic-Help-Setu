/**
 * @file privacy.js
 * @description Official URL allowlist enforcement, PII/secret redaction,
 * unverified-accusation detection, CWE-1236 CSV neutralization, and
 * public-vs-private record isolation for Issue #8130.
 *
 * Reuses repository helpers:
 *  - src/utils/dataMinimization.js (minimizeForExternal, stripUrlForSharing)
 *  - src/utils/safeContent.js (safeHttpUrl, sanitizePlainText, safeTelHref)
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import { SOURCE_CLASSES } from './schema.js';

/**
 * Strictly verified official government, statutory, regulator, and apex
 * cooperative hosts confirmed during this session.
 * Never add third-party news, social media, or unverified mirror domains.
 */
export const ALLOWED_OFFICIAL_HOSTS = new Set([
  // Central Consumer Affairs, Price Monitoring, Legal Metrology, Commissions
  'consumeraffairs.gov.in',
  'consumerhelpline.gov.in',
  'e-jagriti.gov.in',
  'fcainfoweb.nic.in',
  'emaap.gov.in',
  'lm.doca.gov.in',
  'www.indiacode.nic.in',
  'pgportal.gov.in',
  'nppaipdms.gov.in',

  // Food & Public Distribution / Essential Commodity Cooperatives / Mandis
  'dfpd.gov.in',
  'nfsa.gov.in',
  'impds.nic.in',
  'www.nccfindia.com',
  'www.nafed-india.com',
  'kendriyabhandar.org',
  'agmarknet.gov.in',
  'www.enam.gov.in',

  // Emergency & Disaster Alerts
  'sachet.ndma.gov.in',

  // State Legal Metrology & Civil Supplies / PDS Portals
  'www.vaidhmapan.maharashtra.gov.in',
  'mahafood.gov.in',
  'weightnmeasures.delhi.gov.in',
  'lmd.kerala.gov.in',
  'civilsupplieskerala.gov.in',
  'clm.goa.gov.in',
  'goacivilsupplies.gov.in',
  'fcs.up.gov.in',
  'www.tnpds.gov.in',
  'ahara.kar.nic.in',
  'food.wb.gov.in',
  'pds.telangana.gov.in',
  'food.rajasthan.gov.in',
  'pdsodisha.gov.in',
  'epds.bihar.gov.in',
  'fcsca.gujarat.gov.in',
]);

/**
 * Extra domain-specific redaction patterns complementing minimizeForExternal().
 */
const EXTRA_SENSITIVE_PATTERNS = [
  [/\b(?:otp|pin|passcode|password|cvv|secret|token)\s*[:=-]\s*[A-Za-z0-9@#._-]{3,}/gi, '[REDACTED_SECRET]'],
  [/\b(?:otp|pin|passcode|password|cvv)\s+(?:is\s+)?\d{3,8}\b/gi, '[REDACTED_SECRET]'],
  [/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, (match) => (match.includes('.') ? match : '[REDACTED_UPI]')],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]'],
  [/\b(?:ration|fps|bill|invoice|receipt|order|case|complaint|account|acct|card|gst|licence|license)\s*(?:(?:no\.?|number|id|#)\s*[:=-]?\s*|[:=-]\s*)[A-Za-z0-9/-]*\d[A-Za-z0-9/-]*/gi, '[REDACTED_REF]'],
  [/\b(?:[Oo]wner|[Pp]roprietor|[Ss]eller|[Vv]endor|[Nn]ame|[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Ss]hri|[Ss]mt\.?)\s*[:=-]?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g, '[REDACTED_NAME]'],
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
];

/**
 * Accusatory or defamatory terms flagged to prevent publishing unverified accusations.
 * These are flagged with coaching guidance (not silently accepted as verified facts).
 */
export const ACCUSATION_TERMS = Object.freeze([
  'scam',
  'scammer',
  'fraud',
  'fraudster',
  'cheat',
  'cheater',
  'cheating',
  'thief',
  'stealing',
  'loot',
  'looting',
  'extortion',
  'hoarder',
  'black market',
  'black marketeer',
  'blackmarketing',
  'crook',
  'mafia',
  'corrupt',
  'bribe',
  'criminal',
  'guilty',
  'illegal shop',
]);

const STOCK_PROMISE_PATTERNS = [
  /\bguaranteed?\s+stock\b/i,
  /\bstock\s+guaranteed\b/i,
  /\balways\s+in\s+stock\b/i,
  /\bconfirmed\s+available\s+right\s+now\b/i,
  /\b100%\s+available\b/i,
];

/**
 * Returns normalized HTTPS URL only if credential-free and strictly on ALLOWED_OFFICIAL_HOSTS.
 * Rejects http:, javascript:, data:, embedded user:pass, ports, and spoofed subdomains.
 */
export function safeOfficialUrl(value) {
  const checked = safeHttpUrl(value);
  if (!checked) return '';
  try {
    const parsed = new URL(checked);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password || parsed.port) return '';
    if (!ALLOWED_OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase())) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function safeHelplineHref(number) {
  return safeTelHref(number);
}

export function stripForExternalSharing(url) {
  const safe = safeOfficialUrl(url);
  return safe ? stripUrlForSharing(safe) : '';
}

/**
 * Sanitizes plain text, strips HTML/control chars, and redacts personal identifiers & secrets.
 */
export function redactFreeText(value, { max = 1200, multiline = true } = {}) {
  const plain = sanitizePlainText(value, { max, multiline });
  if (!plain) return '';
  let redacted = minimizeForExternal(plain);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim();
}

/**
 * Checks whether free text contains sensitive patterns (used for strict public-view rejection).
 */
export function containsSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const cleaned = sanitizePlainText(value, { max: 5000 });
  return redactFreeText(cleaned, { max: 5000 }) !== cleaned;
}

/**
 * Flags accusatory or defamatory language so resident drafts remain factual and neutral.
 */
export function detectAccusationLanguage(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasAccusationRisk: false, flaggedTerms: [], guidance: '' };
  }
  const lower = sanitizePlainText(value, { max: 5000 }).toLowerCase();
  const flaggedTerms = ACCUSATION_TERMS.filter((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lower);
  });

  if (flaggedTerms.length === 0) {
    return { hasAccusationRisk: false, flaggedTerms: [], guidance: '' };
  }

  return {
    hasAccusationRisk: true,
    flaggedTerms,
    guidance:
      'Avoid accusing a trader or individual of a crime or calling them a scammer/hoarder. State only verifiable facts: date, item, unit, price asked, printed MRP or official reference, receipt status, and general locality.',
  };
}

/**
 * Checks whether catalog copy accidentally promises live stock availability.
 */
export function containsStockPromise(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  return STOCK_PROMISE_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const sanitized = sanitizePlainText(str, { max: 2000, multiline: false });
  const neutralized = /^[\s]*[=+\-@\t\r]/.test(sanitized) ? `'${sanitized}` : sanitized;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Structural gate guaranteeing ONLY verified official catalog records enter public views/exports.
 * Resident-reported prices, private drafts, non-public flags, sensitive text, and non-allowlisted
 * URLs are strictly rejected.
 */
export function toPublicDirectoryRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.sourceClass !== SOURCE_CLASSES.OFFICIAL_VERIFIED) return null;
  if (record.isPublicView === false) return null;
  if (record.isUserSubmitted === true) return null;
  if (record.publishedToDirectory === false) return null;

  const safeUrl = record.sourceUrl ? safeOfficialUrl(record.sourceUrl) : null;
  if (record.sourceUrl && !safeUrl) return null;

  const title = sanitizePlainText(record.title || '', { max: 240, multiline: false });
  const summary = sanitizePlainText(record.summary || '', { max: 600, multiline: false });
  const issuingAuthority = sanitizePlainText(record.issuingAuthority || '', {
    max: 240,
    multiline: false,
  });

  if (!title || !issuingAuthority) return null;
  if (containsStockPromise(title) || containsStockPromise(summary)) return null;
  if (containsSensitiveData(summary)) return null;

  return Object.freeze({
    id: sanitizePlainText(record.id || '', { max: 120, multiline: false }),
    category: sanitizePlainText(record.category || '', { max: 80, multiline: false }),
    sourceClass: SOURCE_CLASSES.OFFICIAL_VERIFIED,
    title,
    issuingAuthority,
    authorityLevel: sanitizePlainText(record.authorityLevel || '', { max: 60, multiline: false }),
    jurisdiction: sanitizePlainText(record.jurisdiction || '', { max: 40, multiline: false }),
    sourceLabel: sanitizePlainText(record.sourceLabel || '', { max: 180, multiline: false }),
    sourceUrl: safeUrl,
    publishedAt: record.publishedAt || null,
    lastCheckedAt: record.lastCheckedAt || null,
    verificationStatus: sanitizePlainText(record.verificationStatus || '', {
      max: 40,
      multiline: false,
    }),
    summary,
    stockDisclaimer: sanitizePlainText(record.stockDisclaimer || '', {
      max: 300,
      multiline: false,
    }),
  });
}
