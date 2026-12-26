/**
 * Domain logic for Prison Legal Aid, Visit Rules & Family Information Navigator (#6239).
 * Pure functions covering parsing, validation, privacy guards, freshness checks,
 * jurisdiction transitions, temporary suspensions, conflict flags, and printable summaries.
 */

import {
  DISALLOWED_PUBLIC_FIELDS,
  STALE_AFTER_DAYS,
  CATALOG_LAST_REVIEWED,
  NON_DISCLOSABLE_ITEMS,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return null;
  }
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function daysBetween(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return null;
  return Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY);
}

export function isValidHttpsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function evaluateFreshness(record, asOfDate = CATALOG_LAST_REVIEWED, thresholdDays = STALE_AFTER_DAYS) {
  if (!record || typeof record !== 'object') {
    return { status: 'unknown', ageDays: null };
  }
  const ageDays = daysBetween(record.lastVerifiedDate, asOfDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unknown', ageDays };
  }
  if (ageDays > thresholdDays) {
    return { status: 'stale', ageDays };
  }
  return { status: 'current', ageDays };
}

export function evaluateNoticeStatus(amendment, asOfDate = CATALOG_LAST_REVIEWED) {
  if (!amendment || typeof amendment !== 'object') return 'unknown';
  if (amendment.supersededBy) return 'superseded';

  const asOf = parseIsoDate(asOfDate);
  const effective = parseIsoDate(amendment.effectiveDate);
  if (!asOf || !effective) return 'unknown';

  if (asOf.getTime() < effective.getTime()) {
    return 'upcoming';
  }
  if (amendment.expiresOn) {
    const expiry = parseIsoDate(amendment.expiresOn);
    if (!expiry) return 'unknown';
    if (asOf.getTime() > expiry.getTime()) {
      return 'expired';
    }
  }
  return 'active';
}

export function sanitizePublicRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const disallowedLower = new Set(DISALLOWED_PUBLIC_FIELDS.map((f) => f.toLowerCase()));
  const clean = {};
  for (const [key, value] of Object.entries(record)) {
    if (!disallowedLower.has(key.toLowerCase())) {
      clean[key] = value;
    }
  }
  return clean;
}

export function validateRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object'] };
  }

  const disallowedLower = new Set(DISALLOWED_PUBLIC_FIELDS.map((f) => f.toLowerCase()));
  for (const key of Object.keys(record)) {
    if (disallowedLower.has(key.toLowerCase())) {
      errors.push(`Disallowed personal/confidential field present: ${key}`);
    }
  }

  if (!record.id || typeof record.id !== 'string') errors.push('Missing string id');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing string title');
  if (!record.jurisdiction || typeof record.jurisdiction !== 'string') errors.push('Missing jurisdiction');
  if (!record.category || typeof record.category !== 'string') errors.push('Missing category');
  if (!isValidHttpsUrl(record.sourceUrl)) errors.push('sourceUrl must be a valid https:// URL');

  if (!parseIsoDate(record.publicationDate)) errors.push('Invalid publicationDate (expected YYYY-MM-DD)');
  if (!parseIsoDate(record.effectiveDate)) errors.push('Invalid effectiveDate (expected YYYY-MM-DD)');
  if (!parseIsoDate(record.lastVerifiedDate)) errors.push('Invalid lastVerifiedDate (expected YYYY-MM-DD)');

  const pub = parseIsoDate(record.publicationDate);
  const eff = parseIsoDate(record.effectiveDate);
  if (pub && eff && eff.getTime() < pub.getTime()) {
    errors.push('effectiveDate cannot be earlier than publicationDate');
  }

  return { valid: errors.length === 0, errors };
}

export function scanNotesForSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];

  if (/\b\d{4}\s?\d{4}\s?\d{4}\b/.test(text)) {
    findings.push('Possible 12-digit ID / Aadhaar-like number detected');
  }
  if (/(?:\+91[\s-]?)?[6-9]\d{9}\b/.test(text)) {
    findings.push('Possible personal mobile number detected');
  }
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) {
    findings.push('Possible email address detected');
  }
  if (/\b(FIR|CNR|case\s*(?:no|number|#))\b/i.test(text)) {
    findings.push('Possible case or FIR reference detected');
  }
  if (/\b(barrack|cell\s*(?:no|number|#)|prisoner\s*name|inmate\s*name)\b/i.test(text)) {
    findings.push('Possible prisoner identity or facility location detail detected');
  }
  return findings;
}

export function resolveFacilityJurisdiction(facility, asOfDate = CATALOG_LAST_REVIEWED) {
  if (!facility || typeof facility !== 'object') return null;
  const current = {
    facilityId: facility.id,
    name: facility.name,
    jurisdiction: facility.jurisdiction,
    authority: facility.authority,
    changed: false,
    changeNote: null,
    effectiveDate: null,
  };

  if (!Array.isArray(facility.jurisdictionHistory) || facility.jurisdictionHistory.length === 0) {
    return current;
  }

  const asOf = parseIsoDate(asOfDate);
  if (!asOf) return current;

  const sorted = [...facility.jurisdictionHistory]
    .filter((entry) => parseIsoDate(entry.effectiveDate))
    .sort((a, b) => parseIsoDate(a.effectiveDate).getTime() - parseIsoDate(b.effectiveDate).getTime());

  let resolved = { ...current };
  for (const entry of sorted) {
    const eff = parseIsoDate(entry.effectiveDate);
    if (eff.getTime() <= asOf.getTime()) {
      resolved = {
        ...resolved,
        jurisdiction: entry.toJurisdiction || resolved.jurisdiction,
        authority: entry.toAuthority || resolved.authority,
        changed: true,
        effectiveDate: entry.effectiveDate,
        changeNote: entry.reason || `Jurisdiction transferred to ${entry.toJurisdiction} effective ${entry.effectiveDate}`,
        sourceUrl: entry.sourceUrl || facility.sourceUrl,
      };
    }
  }
  return resolved;
}

export function detectActiveSuspensions(amendments = [], filters = {}, asOfDate = CATALOG_LAST_REVIEWED) {
  if (!Array.isArray(amendments)) return [];
  const jurisdiction = filters.jurisdiction || 'all';
  return amendments
    .filter((item) => item && item.amendmentType === 'temporary-suspension')
    .map((item) => ({
      ...item,
      computedStatus: evaluateNoticeStatus(item, asOfDate),
    }))
    .filter((item) => item.computedStatus === 'active')
    .filter((item) => {
      if (jurisdiction === 'all') return true;
      return item.jurisdiction === jurisdiction || item.jurisdiction === 'IN-UNION';
    });
}

export function detectConflicts(records = []) {
  if (!Array.isArray(records)) return [];
  return records.filter((r) => r && r.conflictFlag && r.conflictFlag.status === 'needs-human-review');
}

export function filterRecords(records = [], filters = {}, asOfDate = CATALOG_LAST_REVIEWED) {
  const {
    jurisdiction = 'all',
    category = 'all',
    query = '',
    onlyConflicts = false,
    onlyStale = false,
    onlyUnavailable = false,
    enquiryScope = 'all',
  } = filters;

  const q = query.trim().toLowerCase();

  return records.filter((record) => {
    if (!record) return false;
    if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction && record.jurisdiction !== 'IN-UNION') {
      return false;
    }
    if (category !== 'all' && record.category !== category) {
      return false;
    }
    if (enquiryScope !== 'all' && record.enquiryScope !== enquiryScope) {
      return false;
    }
    if (onlyConflicts && !(record.conflictFlag && record.conflictFlag.status === 'needs-human-review')) {
      return false;
    }
    if (onlyStale && evaluateFreshness(record, asOfDate).status !== 'stale') {
      return false;
    }
    if (onlyUnavailable && record.availabilityStatus !== 'unavailable' && record.availabilityStatus !== 'verify-at-source') {
      return false;
    }
    if (q) {
      const haystack = [
        record.title,
        record.summary,
        record.jurisdiction,
        record.officialContact,
        record.sourceTitle,
        ...(Array.isArray(record.tags) ? record.tags : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function normalizeCatalogPayload(payload, asOfDate = CATALOG_LAST_REVIEWED) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.records)) {
    return {
      records: [],
      amendments: [],
      facilities: [],
      rejectedCount: 0,
      staleCount: 0,
      conflictCount: 0,
      error: 'Invalid source payload: expected an object containing a records array.',
    };
  }

  const validRecords = [];
  let rejectedCount = 0;

  for (const raw of payload.records) {
    const check = validateRecord(raw);
    if (!check.valid) {
      rejectedCount += 1;
      continue;
    }
    validRecords.push(sanitizePublicRecord(raw));
  }

  const amendments = Array.isArray(payload.amendments)
    ? payload.amendments
        .map((a) => sanitizePublicRecord(a))
        .filter(Boolean)
        .map((a) => ({ ...a, computedStatus: evaluateNoticeStatus(a, asOfDate) }))
    : [];

  const facilities = Array.isArray(payload.facilities)
    ? payload.facilities
        .map((f) => sanitizePublicRecord(f))
        .filter(Boolean)
        .map((f) => ({ ...f, resolvedJurisdiction: resolveFacilityJurisdiction(f, asOfDate) }))
    : [];

  const staleCount = validRecords.filter((r) => evaluateFreshness(r, asOfDate).status === 'stale').length;
  const conflictCount = detectConflicts(validRecords).length;

  return {
    records: validRecords,
    amendments,
    facilities,
    rejectedCount,
    staleCount,
    conflictCount,
    error: null,
  };
}

export function buildPrintableSummary({
  title,
  asOfDate = CATALOG_LAST_REVIEWED,
  jurisdictionLabel = 'All jurisdictions',
  records = [],
  activeSuspensions = [],
  completedChecklistTitles = [],
}) {
  const lines = [
    title || 'Prison Legal Aid, Visit Rules & Family Information Contact Sheet',
    `Generated reference date: ${asOfDate}`,
    `Selected jurisdiction filter: ${jurisdictionLabel}`,
    'Privacy note: Contains NO prisoner names, cell/barrack locations, case numbers, or personal IDs.',
    '',
  ];

  if (activeSuspensions.length > 0) {
    lines.push('ACTIVE TEMPORARY VISITOR SUSPENSIONS');
    lines.push('------------------------------------');
    for (const s of activeSuspensions) {
      lines.push(`- [${s.jurisdiction}] ${s.title} (Effective: ${s.effectiveDate}${s.expiresOn ? ` to ${s.expiresOn}` : ''})`);
      if (s.sourceUrl) lines.push(`  Source: ${s.sourceUrl}`);
    }
    lines.push('');
  }

  lines.push('OFFICIAL AUTHORITIES, RULES & CONTACT CHANNELS');
  lines.push('----------------------------------------------');
  for (const r of records) {
    const freshness = evaluateFreshness(r, asOfDate);
    lines.push(`* ${r.title} [${r.jurisdiction}]`);
    if (r.officialContact) lines.push(`  Contact: ${r.officialContact}`);
    lines.push(`  Source: ${r.sourceUrl}`);
    lines.push(
      `  Published: ${r.publicationDate} | Effective: ${r.effectiveDate} | Last verified: ${r.lastVerifiedDate} (${freshness.status})`
    );
    if (r.conflictFlag && r.conflictFlag.status === 'needs-human-review') {
      lines.push(`  EDITORIAL REVIEW FLAG: ${r.conflictFlag.reason}`);
    }
    if (r.availabilityStatus === 'unavailable' && r.unavailableReason) {
      lines.push(`  UNAVAILABLE: ${r.unavailableReason}`);
    }
    lines.push('');
  }

  if (completedChecklistTitles.length > 0) {
    lines.push('LAWFUL INFORMATION REQUEST CHECKLIST PROGRESS');
    lines.push('---------------------------------------------');
    for (const item of completedChecklistTitles) {
      lines.push(`[x] ${item}`);
    }
    lines.push('');
  }

  lines.push('INFORMATION THAT CANNOT BE DISCLOSED PUBLICLY');
  lines.push('---------------------------------------------');
  for (const item of NON_DISCLOSABLE_ITEMS) {
    lines.push(`- ${item.title}`);
  }
  lines.push('');
  lines.push('Disclaimer: Always confirm current rules, holiday schedules, and clinic hours directly on the linked official portal.');

  return lines.join('\n');
}
