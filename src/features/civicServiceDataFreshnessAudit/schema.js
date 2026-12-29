import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = '1.0.0';
export const RULE_VERSION = 'freshness-audit-v1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-28';

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  freshMaxDays: 90,
  agingMaxDays: 180,
  staleAfterDays: 180,
});

export const AUDIT_STATUS = Object.freeze({
  VERIFIED_FRESH: 'verified_fresh',
  AGING: 'aging',
  STALE: 'stale',
  EXPIRED: 'expired',
  BROKEN_LINK: 'broken_link',
  CONFLICTING: 'conflicting',
  MISSING_SOURCE: 'missing_source',
  UNAVAILABLE: 'unavailable',
});

export const AUDIT_STATUS_ORDER = Object.freeze([
  AUDIT_STATUS.BROKEN_LINK,
  AUDIT_STATUS.CONFLICTING,
  AUDIT_STATUS.EXPIRED,
  AUDIT_STATUS.MISSING_SOURCE,
  AUDIT_STATUS.UNAVAILABLE,
  AUDIT_STATUS.STALE,
  AUDIT_STATUS.AGING,
  AUDIT_STATUS.VERIFIED_FRESH,
]);

export const AUDIT_STATUS_META = Object.freeze({
  verified_fresh: {
    label: 'Verified (fresh)',
    shortLabel: 'Fresh',
    tone: 'success',
    severityRank: 1,
    citizenWarningLevel: 'none',
    description: 'Verified against an official HTTPS source within the last 90 days.',
  },
  aging: {
    label: 'Aging (re-check soon)',
    shortLabel: 'Aging',
    tone: 'info',
    severityRank: 2,
    citizenWarningLevel: 'low',
    description: 'Last verified 91–180 days ago. Schedule a routine manual verification.',
  },
  stale: {
    label: 'Stale (>180 days)',
    shortLabel: 'Stale',
    tone: 'warning',
    severityRank: 4,
    citizenWarningLevel: 'medium',
    description: 'Last verification is older than 180 days. Rules, fees, or deadlines may have changed.',
  },
  unavailable: {
    label: 'Unavailable (last check)',
    shortLabel: 'Unavailable',
    tone: 'warning',
    severityRank: 5,
    citizenWarningLevel: 'medium',
    description: 'Official portal did not respond during the last recorded manual check. This is not a live outage indicator.',
  },
  missing_source: {
    label: 'Missing / incomplete source',
    shortLabel: 'Missing',
    tone: 'danger',
    severityRank: 6,
    citizenWarningLevel: 'high',
    description: 'Required official URL, jurisdiction, or rule value is missing. Do not publish invented values.',
  },
  expired: {
    label: 'Expired notification',
    shortLabel: 'Expired',
    tone: 'danger',
    severityRank: 7,
    citizenWarningLevel: 'high',
    description: 'The linked notification or circular has passed its stated validity end date.',
  },
  conflicting: {
    label: 'Conflicting official details',
    shortLabel: 'Conflicting',
    tone: 'danger',
    severityRank: 8,
    citizenWarningLevel: 'high',
    description: 'Two or more official sources disagree on eligibility, fee, deadline, or authority. Human review required.',
  },
  broken_link: {
    label: 'Broken link (recorded check)',
    shortLabel: 'Broken link',
    tone: 'danger',
    severityRank: 9,
    citizenWarningLevel: 'high',
    description: 'Last recorded check returned HTTP 404/410 or DNS failure. Not a live crawl result.',
  },
});

export const LINK_CHECK_OUTCOMES = Object.freeze([
  'ok_200',
  'redirect_301',
  'not_found_404',
  'gone_410',
  'server_error_5xx',
  'timeout',
  'dns_error',
  'not_checked',
]);

export const REVIEW_QUEUE_STATES = Object.freeze([
  'open',
  'in_review',
  'needs_source',
  'conflict_flagged',
  'verified_resolved',
  'deferred',
  'dismissed',
]);

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  open: ['in_review', 'needs_source', 'conflict_flagged', 'verified_resolved', 'deferred', 'dismissed'],
  in_review: ['needs_source', 'conflict_flagged', 'verified_resolved', 'deferred', 'dismissed'],
  needs_source: ['in_review', 'verified_resolved', 'deferred', 'dismissed'],
  conflict_flagged: ['in_review', 'needs_source', 'verified_resolved', 'deferred'],
  deferred: ['in_review', 'open', 'needs_source', 'conflict_flagged'],
  verified_resolved: ['in_review', 'conflict_flagged', 'needs_source'],
  dismissed: ['in_review', 'open'],
});

export const REVIEWER_ROLES = Object.freeze([
  'auditor',
  'content_reviewer',
  'jurisdiction_maintainer',
  'policy_editor',
]);

export const RULE_CATEGORIES = Object.freeze([
  'eligibility',
  'fee',
  'deadline',
  'authority',
  'document_requirement',
]);

const OFFICIAL_DOMAIN_PATTERN =
  /(?:^|\.)(?:gov\.in|nic\.in|ac\.in|edu\.in|res\.in|india\.gov\.in|org\.in)$/i;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIsoDates(fromDate, toDate) {
  const fromMs = parseIsoDateUtc(fromDate);
  const toMs = parseIsoDateUtc(toDate);
  if (fromMs === null || toMs === null) return null;
  return Math.floor((toMs - fromMs) / 86400000);
}

export function isOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return { ok: false, normalizedUrl: '', reason: 'URL must be a valid HTTP/HTTPS URL without embedded credentials.' };
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') {
      return { ok: false, normalizedUrl: safe, reason: 'Official sources must use HTTPS.' };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (!OFFICIAL_DOMAIN_PATTERN.test(hostname)) {
      return {
        ok: false,
        normalizedUrl: safe,
        reason: `Domain "${hostname}" is not a recognized Indian official domain (.gov.in, .nic.in, etc.).`,
      };
    }
    return { ok: true, normalizedUrl: parsed.href, hostname, reason: '' };
  } catch {
    return { ok: false, normalizedUrl: '', reason: 'Unable to parse URL.' };
  }
}

export function isValidReviewState(value) {
  return REVIEW_QUEUE_STATES.includes(value);
}

export function isValidReviewerRole(value) {
  return REVIEWER_ROLES.includes(value);
}

export function validateAuditSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { ok: false, errors: ['Source record must be an object.'] };
  }

  const id = sanitizePlainText(record.id, { max: 80, multiline: false });
  if (!id) errors.push('Missing source id.');

  const jurisdictionCode = sanitizePlainText(record.jurisdictionCode, { max: 20, multiline: false });
  if (!jurisdictionCode) errors.push('Missing jurisdiction code.');

  const title = sanitizePlainText(record.title, { max: 200, multiline: false });
  if (!title) errors.push('Missing source title.');

  const publisher = sanitizePlainText(record.publisher, { max: 200, multiline: false });
  if (!publisher) errors.push('Missing issuing publisher / authority.');

  if (record.url) {
    const urlCheck = isOfficialHttpsUrl(record.url);
    if (!urlCheck.ok) {
      errors.push(urlCheck.reason);
    }
  } else {
    errors.push('Official source URL is required (or explicitly mark record as missing_source).');
  }

  if (record.lastVerifiedDate && !isValidIsoDate(record.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }

  if (record.validUntil && !isValidIsoDate(record.validUntil)) {
    errors.push('validUntil must be a valid YYYY-MM-DD date.');
  }

  if (record.lastCheckedDate && !isValidIsoDate(record.lastCheckedDate)) {
    errors.push('lastCheckedDate must be a valid YYYY-MM-DD date.');
  }

  if (record.lastCheckOutcome && !LINK_CHECK_OUTCOMES.includes(record.lastCheckOutcome)) {
    errors.push(`Unsupported lastCheckOutcome: ${String(record.lastCheckOutcome)}.`);
  }

  return { ok: errors.length === 0, errors };
}

export function validateChecksumNote(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return { ok: true, normalized: '' };
  }
  const clean = sanitizePlainText(String(value), { max: 120, multiline: false });
  if (!/^[A-Za-z0-9:_-]{8,120}$/.test(clean)) {
    return {
      ok: false,
      normalized: '',
      error: 'Checksum/reference digest must be 8–120 characters (letters, digits, :, _, or -).',
    };
  }
  return { ok: true, normalized: clean };
}

export function safeExternalOfficialUrl(value) {
  const check = isOfficialHttpsUrl(value);
  return check.ok ? check.normalizedUrl : '';
}
