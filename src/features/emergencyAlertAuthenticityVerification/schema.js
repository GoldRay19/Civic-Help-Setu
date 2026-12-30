/**
 * @file schema.js
 * @description Domain constants, timezone-strict ISO-8601 parsing, forged-link
 * URL inspection, form/data validators, and dataset integrity checks for the
 * Emergency Public Alert Authenticity & Misinformation Verification Centre (#8031).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { defangUrlForDisplay } from './privacy.js';

export const STORAGE_KEY = 'chs_emergency_alert_authenticity_v1';
export const SCHEMA_VERSION = 1;
export const DEFAULT_STALE_WINDOW_DAYS = 7;
export const NEAR_DUPLICATE_THRESHOLD = 0.72;

export const AUTHORITY_TIERS = Object.freeze({
  NATIONAL: 'national',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL: 'local',
  UNVERIFIED: 'unverified',
});

export const AUTHORITY_TIER_RANK = Object.freeze({
  [AUTHORITY_TIERS.NATIONAL]: 4,
  [AUTHORITY_TIERS.STATE]: 3,
  [AUTHORITY_TIERS.DISTRICT]: 2,
  [AUTHORITY_TIERS.LOCAL]: 1,
  [AUTHORITY_TIERS.UNVERIFIED]: 0,
});

export const SOURCE_AVAILABILITY = Object.freeze({
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
  UNKNOWN: 'unknown',
});

export const ALERT_LIFECYCLE_STATES = Object.freeze({
  ACTIVE: 'active',
  EXPIRED: 'expired',
  WITHDRAWN: 'withdrawn',
  SUPERSEDED: 'superseded',
  UNVERIFIED: 'unverified',
});

export const VERIFICATION_VERDICTS = Object.freeze({
  MATCHES_OFFICIAL: 'matches_official',
  CANNOT_AUTHENTICATE_SCREENSHOT: 'cannot_authenticate_screenshot',
  FORGED_OR_UNTRUSTED_LINK: 'forged_or_untrusted_link',
  EXPIRED_WARNING: 'expired_warning',
  REVISED_OR_SUPERSEDED: 'revised_or_superseded',
  WITHDRAWN_NOTICE: 'withdrawn_notice',
  CONFLICTING_AUTHORITY: 'conflicting_authority',
  STALE_OR_UNAVAILABLE_SOURCE: 'stale_or_unavailable_source',
  UNVERIFIED_NO_MATCH: 'unverified_no_match',
});

export const SUBMISSION_CHANNELS = Object.freeze([
  { id: 'official_portal', label: 'Opened directly on an official portal' },
  { id: 'whatsapp_forward', label: 'Messaging app forward (text)' },
  { id: 'social_media', label: 'Social media post' },
  { id: 'sms_text', label: 'SMS or text message' },
  { id: 'email', label: 'Email' },
  { id: 'poster_flyer', label: 'Printed poster or flyer' },
  { id: 'screenshot_only', label: 'Forwarded screenshot only (no official link checked)' },
  { id: 'other', label: 'Other / unknown channel' },
]);

export const REPORT_FLAG_REASONS = Object.freeze([
  { id: 'forged_link', label: 'Suspicious or lookalike link' },
  { id: 'impersonated_authority', label: 'Claims an authority without official proof' },
  { id: 'expired_recirculated', label: 'Old or expired warning recirculated' },
  { id: 'altered_text', label: 'Changed dates, places, or instructions' },
  { id: 'conflicting_claim', label: 'Conflicts with another official statement' },
  { id: 'screenshot_only', label: 'Circulated only as a screenshot' },
  { id: 'panic_or_scam_request', label: 'Asks for money, OTP, or personal details' },
  { id: 'other', label: 'Other concern' },
]);

export const VALID_DATA_KINDS = Object.freeze(['official_reference', 'illustrative_demo']);

export const URL_SHORTENERS = Object.freeze([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'rb.gy',
  'is.gd',
  'cutt.ly',
  'shorturl.at',
  'ow.ly',
  'tiny.cc',
  'wa.me',
]);

const SUSPICIOUS_TLDS = Object.freeze([
  '.xyz',
  '.top',
  '.click',
  '.tk',
  '.ml',
  '.ga',
  '.cf',
  '.gq',
  '.zip',
  '.mov',
  '.shop',
  '.vip',
  '.live',
  '.buzz',
]);

const BRAND_TOKENS = Object.freeze([
  'ndma',
  'sachet',
  'sdma',
  'osdma',
  'ksdma',
  'asdma',
  'ndmindia',
  'mausam',
  'imd',
  'cwc',
  'incois',
  'mha',
]);

const ZONED_ISO_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/;

const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
// eslint-disable-next-line no-control-regex -- detecting control-character URL obfuscation is intentional
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const DANGEROUS_SCHEME_RE = /^\s*(javascript|data|vbscript|file|blob)\s*:/i;
const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const NON_ASCII_RE = /[^\x20-\x7e]/;

const VALID_CHANNEL_IDS = new Set(SUBMISSION_CHANNELS.map((c) => c.id));
const VALID_REASON_IDS = new Set(REPORT_FLAG_REASONS.map((r) => r.id));

/**
 * Validates a plain YYYY-MM-DD calendar date (rejects impossible dates such as 2026-02-30).
 */
export function isValidCalendarDate(value) {
  if (typeof value !== 'string') return false;
  const match = CALENDAR_DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Parses an ISO-8601 timestamp ONLY when an explicit timezone offset (`Z` or `±HH:MM`)
 * is provided and the date/clock time are valid. Naive timestamps are rejected.
 */
export function parseZonedIsoTimestamp(value) {
  if (value === null || value === undefined || value === '') {
    return { valid: false, ms: NaN, offset: '', isoNormalized: '', reason: 'missing' };
  }
  if (typeof value !== 'string') {
    return { valid: false, ms: NaN, offset: '', isoNormalized: '', reason: 'invalid_type' };
  }

  const trimmed = value.trim();
  const match = ZONED_ISO_RE.exec(trimmed);
  if (!match) {
    const looksLikeIsoWithoutTz = /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2})?)?$/.test(trimmed);
    return {
      valid: false,
      ms: NaN,
      offset: '',
      isoNormalized: '',
      reason: looksLikeIsoWithoutTz ? 'timezone_missing' : 'invalid_format',
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const msPart = match[7] ? Number(match[7].padEnd(3, '0')) : 0;
  const offset = match[8];

  if (!isValidCalendarDate(`${match[1]}-${match[2]}-${match[3]}`)) {
    return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'invalid_date' };
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'invalid_time' };
  }

  let offsetMinutes = 0;
  if (offset !== 'Z') {
    const sign = offset[0] === '+' ? 1 : -1;
    const offH = Number(offset.slice(1, 3));
    const offM = Number(offset.slice(4, 6));
    if (offH > 14 || offM > 59 || (offH === 14 && offM > 0)) {
      return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'invalid_offset' };
    }
    offsetMinutes = sign * (offH * 60 + offM);
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, msPart) - offsetMinutes * 60000;
  if (!Number.isFinite(utcMs)) {
    return { valid: false, ms: NaN, offset, isoNormalized: '', reason: 'out_of_range' };
  }

  return {
    valid: true,
    ms: utcMs,
    offset,
    isoNormalized: new Date(utcMs).toISOString(),
    reason: 'ok',
  };
}

function normalizeHost(hostname = '') {
  return String(hostname).trim().toLowerCase().replace(/\.+$/, '');
}

function findMatchingOfficialSourceByHost(host, officialSources = []) {
  const norm = normalizeHost(host);
  if (!norm) return null;
  for (const source of officialSources) {
    const allowedHosts = Array.isArray(source.allowedHosts) ? source.allowedHosts : [];
    for (const allowed of allowedHosts) {
      const a = normalizeHost(allowed);
      if (!a) continue;
      if (norm === a || norm.endsWith(`.${a}`)) {
        return source;
      }
    }
  }
  return null;
}

function doesClaimedAuthorityConflictWithSource(claimedAuthority, source, allSources = []) {
  if (!claimedAuthority || !source) return false;
  const claim = claimedAuthority.toLowerCase().trim();
  if (!claim) return false;

  const sourceTokens = [
    source.shortName,
    source.name,
    ...(Array.isArray(source.aliases) ? source.aliases : []),
  ]
    .filter(Boolean)
    .map((t) => String(t).toLowerCase());

  if (sourceTokens.some((t) => claim.includes(t) || t.includes(claim))) {
    return false;
  }

  for (const other of allSources) {
    if (!other || other.id === source.id) continue;
    const otherTokens = [
      other.shortName,
      other.name,
      ...(Array.isArray(other.aliases) ? other.aliases : []),
    ]
      .filter(Boolean)
      .map((t) => String(t).toLowerCase());
    if (otherTokens.some((t) => t.length >= 3 && claim.includes(t))) {
      return true;
    }
  }

  // Fallback check if the claimed text names a known brand token belonging to another authority.
  for (const token of BRAND_TOKENS) {
    const pattern = new RegExp(`\\b${token}\\b`, 'i');
    if (pattern.test(claim) && !sourceTokens.some((st) => pattern.test(st))) {
      return true;
    }
  }
  return false;
}

function hasBrandSpoof(host, matchedSource) {
  if (matchedSource) return false;
  const lower = normalizeHost(host);
  // Lookalike patterns such as sachet.ndma.gov.in.evil.example or ndma-gov-in.xyz
  if (lower.includes('.gov.in.') || lower.includes('.nic.in.') || lower.includes('gov-in') || lower.includes('nic-in')) {
    return true;
  }
  const labels = lower.split(/[.-]+/).filter(Boolean);
  for (const token of BRAND_TOKENS) {
    if (labels.includes(token) && !lower.endsWith('.gov.in') && !lower.endsWith('.nic.in')) {
      return true;
    }
  }
  return false;
}

/**
 * Inspects a URL from a circulating notice for forged/spoofed link patterns,
 * unsafe schemes, shorteners, authority mismatches, and official source matches.
 *
 * Returns one of:
 *   status: 'none' | 'official' | 'unverified_gov' | 'suspicious' | 'forged'
 */
export function analyzeNoticeUrl(rawUrl = '', officialSources = [], claimedAuthority = '') {
  const original = typeof rawUrl === 'string' ? rawUrl : '';
  const trimmed = original.trim();
  if (!trimmed) {
    return {
      status: 'none',
      isOfficialMatch: false,
      isRisky: false,
      reasonCodes: [],
      host: '',
      normalizedUrl: '',
      defangedUrl: '',
      matchedSource: null,
      explanation: 'No URL was supplied.',
    };
  }

  const defangedUrl = defangUrlForDisplay(trimmed);
  const reasonCodes = [];

  if (CONTROL_CHAR_RE.test(original)) {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['control_char_obfuscation'],
      host: '',
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation: 'Link contains hidden control characters often used to disguise malicious schemes.',
    };
  }

  if (DANGEROUS_SCHEME_RE.test(trimmed)) {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['dangerous_scheme'],
      host: '',
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation: 'Link uses a dangerous non-web scheme (such as javascript: or data:). Do not open it.',
    };
  }

  // Handle scheme-less domains such as "bit.ly/abc" or "www.example.com" for inspection only.
  const candidateForParsing = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed;
  try {
    parsed = new URL(candidateForParsing);
  } catch {
    return {
      status: 'suspicious',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['malformed_url'],
      host: '',
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation: 'Link format is invalid or malformed and cannot be matched to an official source.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['non_http_scheme'],
      host: normalizeHost(parsed.hostname),
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation: `Link uses unsupported protocol "${parsed.protocol}" instead of https://.`,
    };
  }

  const schemeSep = candidateForParsing.indexOf('://');
  const authorityPart =
    schemeSep >= 0
      ? candidateForParsing.slice(schemeSep + 3).split(/[/?#]/)[0]
      : '';
  if (parsed.username || parsed.password || authorityPart.includes('@')) {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['userinfo_spoofing'],
      host: normalizeHost(parsed.hostname),
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation:
        'Link contains "@" before the destination host, a common spoofing trick that hides the real website.',
    };
  }

  const host = normalizeHost(parsed.hostname);
  const isIpLiteral = IPV4_RE.test(host) || host.startsWith('[') || host.includes(':');
  if (isIpLiteral) {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['ip_literal_host'],
      host,
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation: 'Link points directly to a numeric IP address rather than an official authority domain.',
    };
  }

  if (host.includes('xn--') || NON_ASCII_RE.test(host)) {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['idn_homograph_risk'],
      host,
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation:
        'Link uses punycode or non-ASCII characters in its domain name, which can imitate an official website visually.',
    };
  }

  const isShortener = URL_SHORTENERS.some((s) => host === s || host.endsWith(`.${s}`));
  if (isShortener) {
    return {
      status: 'suspicious',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes: ['shortened_url'],
      host,
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation:
        'Shortened links hide their final destination. Do not treat them as proof of an official emergency alert.',
    };
  }

  const matchedSource = findMatchingOfficialSourceByHost(host, officialSources);

  if (matchedSource) {
    if (parsed.protocol === 'http:') {
      reasonCodes.push('insecure_http_scheme');
    }
    if (doesClaimedAuthorityConflictWithSource(claimedAuthority, matchedSource, officialSources)) {
      reasonCodes.push('authority_host_mismatch');
    }

    if (reasonCodes.length > 0) {
      return {
        status: 'suspicious',
        isOfficialMatch: false,
        isRisky: true,
        reasonCodes,
        host,
        normalizedUrl: safeHttpUrl(parsed.href),
        defangedUrl,
        matchedSource,
        explanation: reasonCodes.includes('authority_host_mismatch')
          ? `Domain belongs to ${matchedSource.name}, which does not match the claimed authority.`
          : `Domain matches ${matchedSource.name}, but uses insecure http:// instead of https://.`,
      };
    }

    return {
      status: 'official',
      isOfficialMatch: true,
      isRisky: false,
      reasonCodes: ['allowlisted_official_domain'],
      host,
      normalizedUrl: safeHttpUrl(parsed.href),
      defangedUrl,
      matchedSource,
      explanation: `Domain matches registered official portal: ${matchedSource.name}.`,
    };
  }

  const brandSpoof = hasBrandSpoof(host, null);
  const badTld = SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld));

  if (brandSpoof) reasonCodes.push('brand_or_domain_spoofing');
  if (badTld) reasonCodes.push('suspicious_tld');

  if (brandSpoof || badTld) {
    return {
      status: 'forged',
      isOfficialMatch: false,
      isRisky: true,
      reasonCodes,
      host,
      normalizedUrl: '',
      defangedUrl,
      matchedSource: null,
      explanation:
        'Link imitates an official disaster-authority domain or uses a high-risk domain ending not belonging to the official portal.',
    };
  }

  if (host.endsWith('.gov.in') || host.endsWith('.nic.in')) {
    return {
      status: 'unverified_gov',
      isOfficialMatch: false,
      isRisky: false,
      reasonCodes: ['unlisted_government_domain'],
      host,
      normalizedUrl: safeHttpUrl(parsed.href),
      defangedUrl,
      matchedSource: null,
      explanation:
        'Link ends in .gov.in or .nic.in, but is not listed in this local registry. Open it cautiously and confirm ownership directly.',
    };
  }

  return {
    status: 'suspicious',
    isOfficialMatch: false,
    isRisky: true,
    reasonCodes: ['unofficial_domain'],
    host,
    normalizedUrl: '',
    defangedUrl,
    matchedSource: null,
    explanation:
      'Link does not match any registered official emergency alert domain. Verify directly on the official authority portal.',
  };
}

/**
 * Validates an official source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') return ['Source entry must be an object.'];
  if (!sanitizePlainText(source.id || '', { max: 80, multiline: false })) {
    errors.push('Missing source id.');
  }
  if (!sanitizePlainText(source.name || '', { max: 180, multiline: false })) {
    errors.push(`Source ${source.id || '?'}: missing name.`);
  }
  if (!sanitizePlainText(source.owner || '', { max: 180, multiline: false })) {
    errors.push(`Source ${source.id || '?'}: missing owner.`);
  }
  if (!safeHttpUrl(source.url)) {
    errors.push(`Source ${source.id || '?'}: invalid source URL.`);
  }
  if (!isValidCalendarDate(source.lastVerifiedDate)) {
    errors.push(`Source ${source.id || '?'}: invalid lastVerifiedDate.`);
  }
  if (!VALID_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Source ${source.id || '?'}: invalid dataKind.`);
  }
  if (!Object.values(AUTHORITY_TIERS).includes(source.tier)) {
    errors.push(`Source ${source.id || '?'}: invalid authority tier.`);
  }
  if (!Object.values(SOURCE_AVAILABILITY).includes(source.availability)) {
    errors.push(`Source ${source.id || '?'}: invalid availability.`);
  }
  if (!Array.isArray(source.allowedHosts) || source.allowedHosts.length === 0) {
    errors.push(`Source ${source.id || '?'}: missing allowedHosts.`);
  }
  return errors;
}

/**
 * Validates an official alert record.
 */
export function validateOfficialAlert(alert) {
  const errors = [];
  if (!alert || typeof alert !== 'object') return ['Alert record must be an object.'];
  const id = sanitizePlainText(alert.id || '', { max: 100, multiline: false });
  if (!id) errors.push('Missing alert id.');
  if (!sanitizePlainText(alert.title || '', { max: 200, multiline: false })) {
    errors.push(`Alert ${id || '?'}: missing title.`);
  }
  if (!sanitizePlainText(alert.issuingAuthority || '', { max: 200, multiline: false })) {
    errors.push(`Alert ${id || '?'}: missing issuingAuthority.`);
  }
  if (!safeHttpUrl(alert.sourceUrl)) {
    errors.push(`Alert ${id || '?'}: invalid sourceUrl.`);
  }
  if (!isValidCalendarDate(alert.lastVerifiedDate)) {
    errors.push(`Alert ${id || '?'}: invalid lastVerifiedDate.`);
  }
  if (!VALID_DATA_KINDS.includes(alert.dataKind)) {
    errors.push(`Alert ${id || '?'}: invalid dataKind.`);
  }
  if (!Object.values(AUTHORITY_TIERS).includes(alert.authorityTier)) {
    errors.push(`Alert ${id || '?'}: invalid authorityTier.`);
  }
  return errors;
}

/**
 * Validates the user's authenticity verification submission.
 */
export function validateVerifySubmission(input = {}) {
  const errors = {};
  const noticeText = sanitizePlainText(input.noticeText || '', { max: 2000, multiline: true });
  const sourceUrl = sanitizePlainText(input.sourceUrl || '', { max: 500, multiline: false });
  const channel = sanitizePlainText(input.channel || 'whatsapp_forward', { max: 40, multiline: false });
  const claimedIssueTime = sanitizePlainText(input.claimedIssueTime || '', { max: 60, multiline: false });

  if (!noticeText && !sourceUrl) {
    errors.noticeText = 'Paste the notice text/headline or enter a link to check.';
  }
  if (noticeText && noticeText.length < 6 && !sourceUrl) {
    errors.noticeText = 'Enter at least 6 characters of notice text, or provide a link.';
  }
  if (!VALID_CHANNEL_IDS.has(channel)) {
    errors.channel = 'Choose how you received this notice.';
  }
  if (claimedIssueTime && !parseZonedIsoTimestamp(claimedIssueTime).valid && !isValidCalendarDate(claimedIssueTime)) {
    errors.claimedIssueTime =
      'Use a full ISO timestamp with timezone (e.g. 2026-12-30T10:00:00+05:30) or YYYY-MM-DD date.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a suspicious-message report draft before redaction and local persistence.
 */
export function validateSuspiciousReportDraft(input = {}) {
  const errors = {};
  const summary = sanitizePlainText(input.summary || '', { max: 1000, multiline: true });
  const claimedAuthority = sanitizePlainText(input.claimedAuthority || '', { max: 160, multiline: false });
  const jurisdiction = sanitizePlainText(input.jurisdiction || '', { max: 120, multiline: false });
  const suspiciousUrl = sanitizePlainText(input.suspiciousUrl || '', { max: 500, multiline: false });
  const channel = sanitizePlainText(input.channel || 'whatsapp_forward', { max: 40, multiline: false });
  const observedDate = sanitizePlainText(input.observedDate || '', { max: 20, multiline: false });
  const reasons = Array.isArray(input.reasons)
    ? input.reasons.filter((r) => VALID_REASON_IDS.has(r))
    : [];

  if (!summary || summary.length < 12) {
    errors.summary = 'Describe the circulating message in at least 12 characters (do not include personal details).';
  }
  if (!jurisdiction || jurisdiction.length < 2) {
    errors.jurisdiction = 'Specify the affected state, district, or area (or enter India / National).';
  }
  if (!VALID_CHANNEL_IDS.has(channel)) {
    errors.channel = 'Select a valid channel.';
  }
  if (!isValidCalendarDate(observedDate)) {
    errors.observedDate = 'Enter a valid observed date (YYYY-MM-DD).';
  }
  if (reasons.length === 0) {
    errors.reasons = 'Select at least one reason this notice looks suspicious.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      summary,
      claimedAuthority,
      jurisdiction,
      suspiciousUrl,
      channel,
      observedDate,
      reasons,
    },
  };
}

/**
 * Validates dataset-wide integrity: unique IDs, known source references,
 * supersession link references, and cycle detection.
 */
export function validateDatasetIntegrity(sources = [], alerts = []) {
  const issues = [];
  const sourceIds = new Set();

  for (const source of sources) {
    issues.push(...validateOfficialSource(source));
    if (source?.id) {
      if (sourceIds.has(source.id)) {
        issues.push(`Duplicate source id: ${source.id}`);
      }
      sourceIds.add(source.id);
    }
  }

  const alertMap = new Map();
  for (const alert of alerts) {
    issues.push(...validateOfficialAlert(alert));
    if (alert?.id) {
      if (alertMap.has(alert.id)) {
        issues.push(`Duplicate alert id: ${alert.id}`);
      }
      alertMap.set(alert.id, alert);
    }
    if (alert?.sourceId && !sourceIds.has(alert.sourceId)) {
      issues.push(`Alert ${alert.id}: unknown sourceId "${alert.sourceId}".`);
    }
  }

  for (const alert of alerts) {
    if (alert.supersedesId && !alertMap.has(alert.supersedesId)) {
      issues.push(`Alert ${alert.id}: missing supersedesId "${alert.supersedesId}".`);
    }
    if (alert.supersededById && !alertMap.has(alert.supersededById)) {
      issues.push(`Alert ${alert.id}: missing supersededById "${alert.supersededById}".`);
    }
  }

  // Detect cycles in supersededById chain.
  for (const alert of alerts) {
    const visited = new Set();
    let cursor = alert;
    while (cursor?.supersededById) {
      if (visited.has(cursor.id)) {
        issues.push(`Supersession cycle detected involving alert "${cursor.id}".`);
        break;
      }
      visited.add(cursor.id);
      cursor = alertMap.get(cursor.supersededById);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
