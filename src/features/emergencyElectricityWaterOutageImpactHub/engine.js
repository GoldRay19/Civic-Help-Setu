/**
 * @file engine.js
 * @description Pure deterministic logic for the Emergency Electricity & Water
 * Outage Impact Reporting Hub (#8041).
 *
 * Handles:
 * - Source freshness & notice staleness checks
 * - Duplicate incident / observation detection & grouping
 * - Conflicting ETA detection (without averaging or guessing)
 * - Missing / unavailable data feed assessment
 * - Confirmed vs unverified separation
 * - Locality / utility / notice-type / search filtering
 * - Low-bandwidth offline plain-text summary generation
 */

import { evaluateContactFreshness } from '../../services/utilityOutageAssistanceService.js';
import { HUB_META } from './catalog.js';
import { cleanText, redactSensitiveText, safeExternalUrl } from './privacy.js';

const HOUR_MS = 60 * 60 * 1000;
const DUPLICATE_WINDOW_MINUTES = 45;

function normalizeKey(value) {
  return cleanText(value || '', { max: 160, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function toMs(iso) {
  if (!iso) return null;
  const ts = new Date(iso).getTime();
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Evaluates whether a notice snapshot is stale relative to a reference timestamp.
 */
export function evaluateNoticeFreshness(
  updatedAt,
  staleAfterHours = HUB_META.noticeStaleHours,
  nowMs = Date.parse(HUB_META.referenceAsOf)
) {
  const ts = toMs(updatedAt);
  if (ts === null) {
    return { isStale: true, ageHours: null, status: 'unknown' };
  }
  const ageHours = Math.max(0, Math.floor((nowMs - ts) / HOUR_MS));
  const isStale = ageHours > staleAfterHours;
  return {
    isStale,
    ageHours,
    status: isStale ? 'stale' : 'current',
  };
}

/**
 * Detects duplicate incidents/observations without silently deleting them.
 * Two records match as duplicates if:
 * 1. They share the same non-empty referenceCode + utility + jurisdictionId, OR
 * 2. They share utility + jurisdictionId + normalized locality + verificationStatus
 *    within a 45-minute window of each other.
 *
 * @param {Array<object>} notices
 * @returns {{ annotated: Array<object>, duplicateGroups: Array<{ groupKey: string, canonicalId: string, duplicateIds: string[], reason: string }> }}
 */
export function detectDuplicateNotices(notices = []) {
  const list = Array.isArray(notices) ? notices.filter(Boolean) : [];
  const annotated = list.map((item) => ({
    ...item,
    isDuplicate: false,
    duplicateOfId: null,
    duplicateReason: null,
  }));

  const duplicateGroups = [];
  const refSeen = new Map();
  const groupByCanonical = new Map();

  // Pass 1: exact reference code duplicates
  for (const record of annotated) {
    const ref = normalizeKey(record.referenceCode);
    if (!ref) continue;
    const key = `ref:${record.utility}:${record.jurisdictionId}:${ref}`;
    if (!refSeen.has(key)) {
      refSeen.set(key, record);
    } else {
      const canonical = refSeen.get(key);
      record.isDuplicate = true;
      record.duplicateOfId = canonical.id;
      record.duplicateReason = `Same reference code (${canonical.referenceCode})`;
      if (!groupByCanonical.has(canonical.id)) {
        groupByCanonical.set(canonical.id, {
          groupKey: key,
          canonicalId: canonical.id,
          duplicateIds: [],
          reason: record.duplicateReason,
        });
      }
      groupByCanonical.get(canonical.id).duplicateIds.push(record.id);
    }
  }

  // Pass 2: overlapping unverified/unreferenced reports for same utility + locality
  const unreferencedBuckets = new Map();
  for (const record of annotated) {
    if (record.isDuplicate || normalizeKey(record.referenceCode)) continue;
    const bucketKey = `loc:${record.utility}:${record.jurisdictionId}:${normalizeKey(record.locality)}:${record.verificationStatus}`;
    const issuedMs = toMs(record.issuedAt);
    const existing = unreferencedBuckets.get(bucketKey) || [];
    const match = existing.find((candidate) => {
      if (issuedMs === null || candidate.issuedMs === null) return false;
      return Math.abs(issuedMs - candidate.issuedMs) <= DUPLICATE_WINDOW_MINUTES * 60 * 1000;
    });

    if (match) {
      record.isDuplicate = true;
      record.duplicateOfId = match.record.id;
      record.duplicateReason = `Same utility, locality, and status within ${DUPLICATE_WINDOW_MINUTES} minutes`;
      if (!groupByCanonical.has(match.record.id)) {
        groupByCanonical.set(match.record.id, {
          groupKey: bucketKey,
          canonicalId: match.record.id,
          duplicateIds: [],
          reason: record.duplicateReason,
        });
      }
      groupByCanonical.get(match.record.id).duplicateIds.push(record.id);
    } else {
      existing.push({ record, issuedMs });
      unreferencedBuckets.set(bucketKey, existing);
    }
  }

  for (const group of groupByCanonical.values()) {
    duplicateGroups.push(group);
  }

  return { annotated, duplicateGroups };
}

/**
 * Detects conflicting restoration ETAs across confirmed non-duplicate notices
 * for the same utility + jurisdiction + locality. Unverified rumour ETAs are
 * flagged separately and NEVER mixed into official conflict counts.
 *
 * @param {Array<object>} notices
 * @returns {Array<{ conflictKey: string, utility: string, jurisdictionId: string, locality: string, etaValues: string[], noticeIds: string[], summary: string }>}
 */
export function detectConflictingEtas(notices = []) {
  const buckets = new Map();

  for (const record of Array.isArray(notices) ? notices : []) {
    if (!record || record.verificationStatus !== 'confirmed' || record.isDuplicate) continue;
    const etaMs = toMs(record.etaAt);
    if (etaMs === null) continue;
    const key = `${record.utility}::${record.jurisdictionId}::${normalizeKey(record.locality)}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        conflictKey: key,
        utility: record.utility,
        jurisdictionId: record.jurisdictionId,
        locality: record.locality,
        entries: [],
      });
    }
    buckets.get(key).entries.push({
      id: record.id,
      etaAt: record.etaAt,
      etaLabel: record.etaLabel || record.etaAt,
      etaMs,
      sourceUrl: safeExternalUrl(record.sourceUrl),
      updatedAt: record.updatedAt,
    });
  }

  const conflicts = [];
  for (const bucket of buckets.values()) {
    const distinctEtas = new Set(bucket.entries.map((e) => e.etaMs));
    if (distinctEtas.size > 1) {
      const sorted = [...bucket.entries].sort((a, b) => a.etaMs - b.etaMs);
      conflicts.push({
        conflictKey: bucket.conflictKey,
        utility: bucket.utility,
        jurisdictionId: bucket.jurisdictionId,
        locality: bucket.locality,
        etaValues: sorted.map((e) => e.etaLabel),
        entries: sorted,
        noticeIds: sorted.map((e) => e.id),
        summary: `Conflicting confirmed ETAs for ${bucket.utility} in ${bucket.locality}. Both timestamps are kept visible; confirm directly with the utility.`,
      });
    }
  }

  return conflicts;
}

/**
 * Assesses feed health across all configured utility feeds and source records.
 */
export function summarizeFeedHealth(
  feeds = [],
  sources = [],
  { maxSourceAgeDays = HUB_META.staleThresholdDays, nowMs = Date.parse(HUB_META.referenceAsOf) } = {}
) {
  const safeFeeds = Array.isArray(feeds) ? feeds : [];
  const safeSources = Array.isArray(sources) ? sources : [];

  const enrichedSources = safeSources.map((source) => ({
    ...source,
    safeSourceUrl: safeExternalUrl(source.sourceUrl),
    safePortalUrl: safeExternalUrl(source.complaintPortalUrl),
    freshness: evaluateContactFreshness(source.lastVerifiedAt, maxSourceAgeDays, nowMs),
  }));

  const unavailableFeeds = safeFeeds.filter((f) => f.status === 'unavailable' || f.status === 'missing_feed');
  const staleFeeds = safeFeeds.filter((f) => f.status === 'stale');
  const availableFeeds = safeFeeds.filter((f) => f.status === 'available');
  const staleSources = enrichedSources.filter((s) => s.freshness.isStale);

  return {
    totalFeeds: safeFeeds.length,
    availableCount: availableFeeds.length,
    staleFeedCount: staleFeeds.length,
    unavailableFeedCount: unavailableFeeds.length,
    staleSourceCount: staleSources.length,
    hasMissingOrUnavailableFeeds: unavailableFeeds.length > 0,
    hasStaleData: staleFeeds.length > 0 || staleSources.length > 0,
    unavailableFeeds,
    staleFeeds,
    enrichedSources,
  };
}

/**
 * Filters notices by jurisdiction, locality, utility, notice type, and search
 * query, then annotates freshness, duplicates, and ETA conflicts, and strictly
 * separates confirmed estimates from unverified observations.
 */
export function buildHubView(
  notices = [],
  feeds = [],
  sources = [],
  filters = {},
  options = {}
) {
  const nowMs = options.nowMs ?? Date.parse(HUB_META.referenceAsOf);
  const jurisdictionId = filters.jurisdictionId || 'ALL';
  const locality = filters.locality || 'ALL';
  const utility = filters.utility || 'ALL';
  const noticeType = filters.noticeType || 'ALL';
  const query = normalizeKey(filters.search || '');

  const filteredRaw = (Array.isArray(notices) ? notices : []).filter((item) => {
    if (!item) return false;
    if (jurisdictionId !== 'ALL' && item.jurisdictionId !== jurisdictionId) return false;
    if (locality !== 'ALL' && item.locality !== locality) return false;
    if (utility !== 'ALL' && item.utility !== utility) return false;
    if (noticeType !== 'ALL' && item.noticeType !== noticeType) return false;
    if (query) {
      const haystack = normalizeKey(
        `${item.title} ${item.summary} ${item.locality} ${item.jurisdiction} ${item.referenceCode || ''} ${(item.tags || []).join(' ')}`
      );
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const { annotated, duplicateGroups } = detectDuplicateNotices(filteredRaw);
  const etaConflicts = detectConflictingEtas(annotated);
  const conflictIds = new Set(etaConflicts.flatMap((c) => c.noticeIds));

  const enriched = annotated.map((item) => ({
    ...item,
    safeSourceUrl: safeExternalUrl(item.sourceUrl),
    freshness: evaluateNoticeFreshness(item.updatedAt, HUB_META.noticeStaleHours, nowMs),
    hasEtaConflict: conflictIds.has(item.id),
  }));

  const confirmedNotices = enriched
    .filter((item) => item.verificationStatus === 'confirmed')
    .sort((a, b) => (toMs(b.updatedAt) || 0) - (toMs(a.updatedAt) || 0));

  const unverifiedObservations = enriched
    .filter((item) => item.verificationStatus !== 'confirmed')
    .sort((a, b) => (toMs(b.issuedAt) || 0) - (toMs(a.issuedAt) || 0));

  const relevantFeeds = (Array.isArray(feeds) ? feeds : []).filter((feed) => {
    if (jurisdictionId !== 'ALL' && feed.jurisdictionId !== jurisdictionId) return false;
    if (utility !== 'ALL' && feed.utility !== utility) return false;
    return true;
  });

  const relevantSources = (Array.isArray(sources) ? sources : []).filter((source) => {
    if (jurisdictionId !== 'ALL' && source.jurisdictionId !== 'ALL' && source.jurisdictionId !== jurisdictionId) {
      return false;
    }
    if (utility !== 'ALL' && source.utility !== 'both' && source.utility !== utility) {
      return false;
    }
    return true;
  });

  const feedHealth = summarizeFeedHealth(relevantFeeds, relevantSources, { nowMs });

  return {
    totalMatched: enriched.length,
    confirmedNotices,
    unverifiedObservations,
    duplicateGroups,
    etaConflicts,
    relevantFeeds,
    relevantSources: feedHealth.enrichedSources,
    feedHealth,
    hasStaleNotices: enriched.some((item) => item.freshness.isStale),
  };
}

/**
 * Generates a concise, plain-text offline summary suitable for copying,
 * SMS/notes saving, or downloading as a lightweight .txt file on low-bandwidth devices.
 */
export function buildOfflineSummaryText({
  jurisdictionLabel = 'All jurisdictions',
  utilityLabel = 'Electricity & Water',
  localityLabel = 'All localities',
  hubView,
  localReports = [],
  generatedAt = HUB_META.referenceAsOf,
} = {}) {
  const lines = [
    'CIVIC HELP SETU — EMERGENCY ELECTRICITY & WATER OUTAGE SUMMARY',
    `Generated: ${generatedAt}`,
    `Scope: ${cleanText(jurisdictionLabel, { max: 80, multiline: false })} | ${cleanText(utilityLabel, { max: 40, multiline: false })} | ${cleanText(localityLabel, { max: 100, multiline: false })}`,
    'Notice: Illustrative sample feed. Always verify live status with official utility portals or call 112 for hazards.',
    '',
  ];

  const confirmed = (hubView?.confirmedNotices || []).filter((n) => !n.isDuplicate);
  lines.push(`CONFIRMED ESTIMATES & ANNOUNCEMENTS (${confirmed.length}):`);
  if (confirmed.length === 0) {
    lines.push('- None indexed for the selected filter.');
  } else {
    for (const item of confirmed) {
      const staleFlag = item.freshness?.isStale ? ' [STALE]' : '';
      const conflictFlag = item.hasEtaConflict ? ' [CONFLICTING ETA]' : '';
      lines.push(
        `- [${item.utility.toUpperCase()}] ${item.locality}: ${item.title}${staleFlag}${conflictFlag}`
      );
      lines.push(
        `  Updated: ${item.updatedAt} | ETA: ${item.etaLabel || 'Not published'} | Source: ${item.safeSourceUrl || 'N/A'} (verified ${item.lastVerifiedDate || 'unknown'})`
      );
    }
  }

  lines.push('');
  const etaConflicts = hubView?.etaConflicts || [];
  if (etaConflicts.length > 0) {
    lines.push(`CONFLICTING ETAS (${etaConflicts.length}):`);
    for (const conflict of etaConflicts) {
      lines.push(`- ${conflict.summary} Values: ${conflict.etaValues.join(' vs ')}`);
    }
    lines.push('');
  }

  const unavailable = hubView?.feedHealth?.unavailableFeeds || [];
  if (unavailable.length > 0) {
    lines.push(`UNAVAILABLE / MISSING FEEDS (${unavailable.length}):`);
    for (const feed of unavailable) {
      lines.push(`- ${feed.label} (${feed.status}): ${feed.message} Official URL: ${safeExternalUrl(feed.sourceUrl) || 'N/A'}`);
    }
    lines.push('');
  }

  const unverified = (hubView?.unverifiedObservations || []).filter((n) => !n.isDuplicate);
  lines.push(`UNVERIFIED OBSERVATIONS — DO NOT TREAT AS OFFICIAL (${unverified.length}):`);
  if (unverified.length === 0) {
    lines.push('- None.');
  } else {
    for (const obs of unverified) {
      lines.push(`- [${obs.utility.toUpperCase()}] ${obs.locality}: ${obs.title} (${obs.issuedAt})`);
    }
  }

  if (localReports.length > 0) {
    lines.push('');
    lines.push(`LOCAL REDACTED IMPACT DRAFTS (${localReports.length}, NOT SUBMITTED):`);
    for (const report of localReports) {
      lines.push(
        `- [${report.utility.toUpperCase()}] ${redactSensitiveText(report.locality)} (${report.impactScope}): ${redactSensitiveText(report.summary)}`
      );
    }
  }

  lines.push('');
  lines.push('OFFICIAL COMPLAINT & EMERGENCY CHANNELS:');
  for (const src of hubView?.relevantSources || []) {
    lines.push(
      `- ${src.providerName} (${src.jurisdiction}): Helpline ${src.helpline} | URL: ${src.safeSourceUrl || 'N/A'} | Verified: ${src.lastVerifiedDate}`
    );
  }
  lines.push('- Immediate life-safety emergency: 112');

  return lines.join('\n');
}
