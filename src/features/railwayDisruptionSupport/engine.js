/**
 * @file engine.js
 * @description Pure, deterministic logic for freshness evaluation, duplicate
 * notice detection/grouping, station/district filtering, unavailable station
 * contact fallback resolution, offline card text export, and local note
 * validation (#8037).
 */

import { NAVIGATOR_META } from './catalog.js';
import {
  hasSensitivePassengerData,
  redactPassengerText,
  safeOfficialUrl,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly parses a YYYY-MM-DD calendar date in UTC ms. Returns null if invalid.
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

/**
 * Days elapsed from `fromDate` to `referenceDate` (integer, UTC).
 * Returns null if either date is invalid.
 */
export function daysSince(fromDate, referenceDate = NAVIGATOR_META.referenceDate) {
  const fromMs = parseIsoDateUtc(fromDate);
  const refMs = parseIsoDateUtc(referenceDate);
  if (fromMs === null || refMs === null) return null;
  return Math.floor((refMs - fromMs) / 86400000);
}

/**
 * Evaluates source freshness and retrieval availability.
 * @returns {{ status: 'current'|'stale'|'unavailable'|'unverified', ageDays: number|null, staleAfterDays: number }}
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const staleAfterDays =
    typeof source?.staleAfterDays === 'number' && source.staleAfterDays > 0
      ? source.staleAfterDays
      : NAVIGATOR_META.operationalStaleAfterDays;

  if (!source) {
    return { status: 'unavailable', ageDays: null, staleAfterDays };
  }
  if (source.retrievalStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: daysSince(source.lastVerified, referenceDate),
      staleAfterDays,
    };
  }
  const ageDays = daysSince(source.lastVerified, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', ageDays, staleAfterDays };
  }
  return {
    status: ageDays > staleAfterDays ? 'stale' : 'current',
    ageDays,
    staleAfterDays,
  };
}

/**
 * Evaluates freshness for a station advisory, propagating unavailable/stale
 * status from its linked official source.
 */
export function evaluateRecordFreshness(
  record,
  sourceMap,
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const source = sourceMap instanceof Map ? sourceMap.get(record?.sourceId) : null;
  const sourceFreshness = evaluateSourceFreshness(source, referenceDate);
  const ageDays = daysSince(record?.lastVerified, referenceDate);

  if (sourceFreshness.status === 'unavailable') {
    return { status: 'unavailable', ageDays, sourceStatus: sourceFreshness.status };
  }
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', ageDays, sourceStatus: sourceFreshness.status };
  }
  if (
    ageDays > NAVIGATOR_META.operationalStaleAfterDays ||
    sourceFreshness.status === 'stale'
  ) {
    return { status: 'stale', ageDays, sourceStatus: sourceFreshness.status };
  }
  return { status: 'current', ageDays, sourceStatus: sourceFreshness.status };
}

/**
 * Computes canonical duplicate key for a disruption notice.
 */
export function buildDuplicateKey(record) {
  if (!record) return '';
  const station = String(record.stationCode || '').trim().toUpperCase();
  const status = String(record.serviceStatus || '').trim().toLowerCase();
  const corridor = String(record.corridor || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  const date = String(record.effectiveDate || '').trim();
  return `${station}|${status}|${corridor}|${date}`;
}

/**
 * Detects duplicate notices while preserving provenance of every grouped ID.
 * Keeps the most recently verified record (ties broken by deterministic id).
 */
export function deduplicateNotices(records = []) {
  const groups = new Map();

  for (const record of records) {
    const key = buildDuplicateKey(record);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }

  const deduped = [];
  let duplicateRecordsCount = 0;
  let duplicateClustersCount = 0;

  for (const [key, items] of groups.entries()) {
    const sorted = [...items].sort((a, b) => {
      const dateA = parseIsoDateUtc(a.lastVerified) ?? -1;
      const dateB = parseIsoDateUtc(b.lastVerified) ?? -1;
      if (dateB !== dateA) return dateB - dateA;
      return String(a.id).localeCompare(String(b.id));
    });
    const primary = sorted[0];
    const duplicates = sorted.slice(1);
    if (duplicates.length > 0) {
      duplicateClustersCount += 1;
      duplicateRecordsCount += duplicates.length;
    }
    deduped.push({
      ...primary,
      duplicateKey: key,
      duplicateCount: duplicates.length,
      duplicateNoticeIds: duplicates.map((d) => d.id),
      isPrimaryOfGroup: true,
    });
  }

  return {
    records: deduped,
    duplicateClustersCount,
    duplicateRecordsCount,
  };
}

/**
 * Resolves station contact availability and non-fabricated fallback channels.
 */
export function resolveStationSupport(record, sourceMap) {
  const source = sourceMap instanceof Map ? sourceMap.get(record?.sourceId) : null;
  const sourceUrl = safeOfficialUrl(source?.url);
  const available =
    record?.stationContactStatus === 'available' &&
    Boolean(record?.stationDeskLabel);

  return {
    contactAvailable: available,
    deskLabel: available ? record.stationDeskLabel : null,
    fallbackChannels: Object.freeze([
      { label: 'Integrated Railway Helpline (RailMadad)', value: '139', kind: 'phone' },
      { label: 'National Emergency Response (life-safety)', value: '112', kind: 'phone' },
      { label: 'Official Train Enquiry (NTES)', value: 'https://enquiry.indianrail.gov.in/', kind: 'url' },
      { label: 'RailMadad Complaint Portal', value: 'https://railmadad.indianrailways.gov.in/', kind: 'url' },
    ]),
    verifiedSourceUrl: sourceUrl,
  };
}

/**
 * Filters notices by search query, state, district, station, serviceStatus,
 * category, freshness, and accessibility focus.
 */
export function filterAdvisories(
  records = [],
  filters = {},
  { sourceMap = new Map(), referenceDate = NAVIGATOR_META.referenceDate } = {},
) {
  const q = String(filters.query || '').trim().toLowerCase();
  const state = filters.state || 'all';
  const district = filters.district || 'all';
  const stationCode = filters.stationCode || 'all';
  const serviceStatus = filters.serviceStatus || 'all';
  const category = filters.category || 'all';
  const freshness = filters.freshness || 'all';
  const accessibilityOnly = Boolean(filters.accessibilityOnly);

  return records.filter((rec) => {
    if (state !== 'all' && rec.state !== state) return false;
    if (district !== 'all' && rec.district !== district) return false;
    if (stationCode !== 'all' && rec.stationCode !== stationCode) return false;
    if (serviceStatus !== 'all' && rec.serviceStatus !== serviceStatus) return false;
    if (category !== 'all' && rec.category !== category) return false;

    if (accessibilityOnly && !String(rec.accessibilitySupport || '').trim()) {
      return false;
    }

    if (freshness !== 'all') {
      const f = evaluateRecordFreshness(rec, sourceMap, referenceDate);
      if (f.status !== freshness) return false;
    }

    if (q) {
      const haystack = [
        rec.stationCode,
        rec.stationName,
        rec.district,
        rec.state,
        rec.zone,
        rec.corridor,
        rec.serviceStatus,
        rec.category,
        rec.title,
        rec.summary,
        rec.accessibilitySupport,
        rec.refundGuidance,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Validates and redacts a local passenger preparedness checklist note.
 */
export function validateLocalNote(rawText) {
  const raw = typeof rawText === 'string' ? rawText : '';
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Enter a short non-sensitive note (for example: "Check NTES at 07:00; carry water and charger") before saving.',
      sanitized: '',
      redacted: false,
    };
  }
  if (trimmed.length > 800) {
    return {
      ok: false,
      error: 'Keep local notes under 800 characters for low-bandwidth offline storage.',
      sanitized: '',
      redacted: false,
    };
  }
  const hadSensitive = hasSensitivePassengerData(trimmed);
  const sanitized = redactPassengerText(trimmed, { max: 800 });
  return {
    ok: true,
    error: '',
    sanitized,
    redacted: hadSensitive,
  };
}

/**
 * Summarises dataset health, cancelled services, duplicate clusters,
 * unavailable station contacts, and stale/unavailable official sources.
 */
export function buildDatasetAudit(
  records = [],
  sources = [],
  referenceDate = NAVIGATOR_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const deduped = deduplicateNotices(records);

  let cancelledCount = 0;
  let unavailableContactsCount = 0;
  let staleOrUnavailableRecordsCount = 0;

  for (const rec of deduped.records) {
    if (rec.serviceStatus === 'cancelled') cancelledCount += 1;
    if (rec.stationContactStatus !== 'available' || !rec.stationDeskLabel) {
      unavailableContactsCount += 1;
    }
    const f = evaluateRecordFreshness(rec, sourceMap, referenceDate);
    if (f.status === 'stale' || f.status === 'unavailable') {
      staleOrUnavailableRecordsCount += 1;
    }
  }

  let staleSourcesCount = 0;
  let unavailableSourcesCount = 0;
  for (const src of sources) {
    const f = evaluateSourceFreshness(src, referenceDate);
    if (f.status === 'stale') staleSourcesCount += 1;
    if (f.status === 'unavailable') unavailableSourcesCount += 1;
  }

  return {
    totalRawRecords: records.length,
    uniqueRecords: deduped.records.length,
    cancelledCount,
    duplicateClustersCount: deduped.duplicateClustersCount,
    duplicateRecordsCount: deduped.duplicateRecordsCount,
    unavailableContactsCount,
    staleOrUnavailableRecordsCount,
    staleSourcesCount,
    unavailableSourcesCount,
  };
}

/**
 * Formats compact, low-bandwidth plain-text offline reference cards.
 */
export function buildOfflineReferenceText(cards = [], sources = [], options = {}) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const referenceDate = options.referenceDate || NAVIGATOR_META.referenceDate;
  const note = redactPassengerText(options.localNote || '', { max: 800 });

  const lines = [
    'CIVIC HELP SETU — RAILWAY DISRUPTION OFFLINE REFERENCE CARDS',
    `Snapshot review date: ${referenceDate}`,
    'IMPORTANT: NO live train status feed connected. Always verify live status on NTES (https://enquiry.indianrail.gov.in/), Helpline 139, or the Station Master desk.',
    'Emergencies: 112 (ERSS life-safety) | 139 (RailMadad / Indian Railways 24x7)',
    'Privacy: Never share OTPs, UPI PINs, PNR numbers, or Aadhaar/PAN with unverified callers.',
    '',
  ];

  for (const card of cards) {
    const src = sourceMap.get(card.sourceId);
    const url = safeOfficialUrl(src?.url) || 'Unavailable';
    lines.push(`=== ${card.title} ===`);
    lines.push(`Jurisdiction: ${card.jurisdiction} | Last verified: ${card.lastVerified}`);
    lines.push(`Official source: ${url}`);
    for (const bullet of card.bullets || []) {
      lines.push(`- ${bullet}`);
    }
    lines.push('');
  }

  if (note) {
    lines.push('=== Personal Checklist Note (local, redacted) ===');
    lines.push(note);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Validates the bundled source catalog has HTTPS official URLs, jurisdictions,
 * owners, and valid ISO lastVerified dates.
 */
export function validateSourceCatalog(sources = []) {
  const issues = [];
  const seen = new Set();

  for (const src of sources) {
    if (!src?.id || seen.has(src.id)) {
      issues.push(`Duplicate or missing source id: ${src?.id}`);
    }
    seen.add(src?.id);
    if (!safeOfficialUrl(src?.url)) {
      issues.push(`Unsafe or non-HTTPS URL for source ${src?.id}: ${src?.url}`);
    }
    if (!src?.jurisdiction) {
      issues.push(`Missing jurisdiction for source ${src?.id}`);
    }
    if (!src?.owner) {
      issues.push(`Missing owner for source ${src?.id}`);
    }
    if (parseIsoDateUtc(src?.lastVerified) === null) {
      issues.push(`Invalid lastVerified date for source ${src?.id}: ${src?.lastVerified}`);
    }
  }

  return { valid: issues.length === 0, issues };
}
