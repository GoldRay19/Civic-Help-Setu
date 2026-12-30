/**
 * @file engine.js
 * @description Pure, deterministic logic for filtering notices, separating
 * confirmed estimates from unverified observations, detecting duplicate
 * incidents, flagging conflicting ETAs, surfacing missing/stale data feeds,
 * validating privacy-safe impact reports, and building offline summaries.
 */

import {
  HUB_META,
  IMPACT_CATEGORIES,
  RECORD_CLASSES,
  SCOPE_OPTIONS,
} from './catalog.js';
import { cleanText, detectSensitiveData, safeExternalUrl } from './privacy.js';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseMs(iso) {
  if (!iso || typeof iso !== 'string') return NaN;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function formatTimestamp(iso) {
  const ms = parseMs(iso);
  if (!Number.isFinite(ms)) return 'Timestamp unavailable';
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function evaluateFreshness(iso, referenceIso = HUB_META.referenceIso, maxAgeHours = HUB_META.noticeStaleAfterHours) {
  const ts = parseMs(iso);
  const ref = parseMs(referenceIso);
  if (!Number.isFinite(ts) || !Number.isFinite(ref)) {
    return { status: 'missing', ageHours: null };
  }
  const ageHours = Math.max(0, (ref - ts) / MS_PER_HOUR);
  return {
    status: ageHours > maxAgeHours ? 'stale' : 'fresh',
    ageHours: Math.round(ageHours * 10) / 10,
  };
}

export function evaluateSourceFreshness(
  lastVerifiedDate,
  referenceIso = HUB_META.referenceIso,
  maxAgeDays = HUB_META.sourceStaleAfterDays
) {
  const ts = parseMs(lastVerifiedDate);
  const ref = parseMs(referenceIso);
  if (!Number.isFinite(ts) || !Number.isFinite(ref)) {
    return { status: 'missing', ageDays: null };
  }
  const ageDays = Math.max(0, Math.floor((ref - ts) / MS_PER_DAY));
  return {
    status: ageDays > maxAgeDays ? 'stale' : 'verified',
    ageDays,
  };
}

export function separateVerifiedAndUnverified(notices = []) {
  const confirmedOfficial = [];
  const unverifiedObservations = [];
  for (const notice of notices) {
    if (
      notice &&
      notice.recordClass === RECORD_CLASSES.CONFIRMED_OFFICIAL &&
      Boolean(safeExternalUrl(notice.sourceUrl))
    ) {
      confirmedOfficial.push(notice);
    } else if (notice) {
      unverifiedObservations.push(notice);
    }
  }
  return { confirmedOfficial, unverifiedObservations };
}

export function filterNotices(notices = [], filters = {}) {
  const jurisdiction = filters.jurisdiction || 'ALL';
  const utility = filters.utility || 'ALL';
  const recordClass = filters.recordClass || 'ALL';
  const search = normalizeKey(filters.search);

  return notices.filter((notice) => {
    if (!notice) return false;
    if (jurisdiction !== 'ALL' && notice.jurisdiction !== jurisdiction) return false;
    if (utility !== 'ALL' && notice.utility !== utility) return false;
    if (recordClass !== 'ALL') {
      const effectiveClass =
        notice.recordClass === RECORD_CLASSES.CONFIRMED_OFFICIAL && safeExternalUrl(notice.sourceUrl)
          ? RECORD_CLASSES.CONFIRMED_OFFICIAL
          : RECORD_CLASSES.UNVERIFIED_OBSERVATION;
      if (effectiveClass !== recordClass) return false;
    }
    if (search) {
      const haystack = normalizeKey(
        `${notice.locality} ${notice.jurisdiction} ${notice.title} ${notice.summary} ${notice.corridorKey} ${notice.authority}`
      );
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

/**
 * Groups duplicate notices targeting the same normalized locality and utility
 * within the configured time window (or sharing the same corridorKey).
 */
export function detectDuplicateIncidents(
  notices = [],
  windowHours = HUB_META.duplicateWindowHours
) {
  const buckets = new Map();

  for (const notice of notices) {
    if (!notice) continue;
    const baseKey = `${normalizeKey(notice.utility)}::${normalizeKey(notice.locality)}`;
    if (!buckets.has(baseKey)) buckets.set(baseKey, []);
    buckets.get(baseKey).push(notice);
  }

  const duplicateGroups = [];
  const duplicateGroupByNoticeId = {};

  for (const [baseKey, items] of buckets.entries()) {
    if (items.length < 2) continue;
    const sorted = [...items].sort((a, b) => (parseMs(a.issuedAt) || 0) - (parseMs(b.issuedAt) || 0));
    const matchedIds = new Set();

    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        const a = sorted[i];
        const b = sorted[j];
        const sameCorridor =
          Boolean(a.corridorKey) &&
          Boolean(b.corridorKey) &&
          normalizeKey(a.corridorKey) === normalizeKey(b.corridorKey);
        const ta = parseMs(a.issuedAt);
        const tb = parseMs(b.issuedAt);
        const withinWindow =
          Number.isFinite(ta) &&
          Number.isFinite(tb) &&
          Math.abs(tb - ta) <= windowHours * MS_PER_HOUR;

        if (sameCorridor || withinWindow) {
          matchedIds.add(a.id);
          matchedIds.add(b.id);
        }
      }
    }

    if (matchedIds.size >= 2) {
      const groupId = `dup-${baseKey.replace(/[^a-z0-9]+/g, '-')}`;
      const members = sorted.filter((item) => matchedIds.has(item.id));
      const group = {
        groupId,
        utility: members[0].utility,
        locality: members[0].locality,
        noticeIds: members.map((m) => m.id),
        count: members.length,
        hasOfficialAndUnverified:
          members.some((m) => m.recordClass === RECORD_CLASSES.CONFIRMED_OFFICIAL) &&
          members.some((m) => m.recordClass !== RECORD_CLASSES.CONFIRMED_OFFICIAL),
      };
      duplicateGroups.push(group);
      for (const id of group.noticeIds) {
        duplicateGroupByNoticeId[id] = group;
      }
    }
  }

  return { duplicateGroups, duplicateGroupByNoticeId };
}

/**
 * Flags conflicting restoration ETAs or status disagreements within the same
 * normalized locality + utility group. Never guesses which estimate is true.
 */
export function detectConflictingEtas(
  notices = [],
  thresholdHours = HUB_META.etaConflictThresholdHours
) {
  const buckets = new Map();

  for (const notice of notices) {
    if (!notice) continue;
    const key = `${normalizeKey(notice.utility)}::${normalizeKey(notice.locality)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(notice);
  }

  const conflictGroups = [];
  const conflictGroupByNoticeId = {};

  for (const [key, items] of buckets.entries()) {
    if (items.length < 2) continue;

    const reasons = [];
    const etaItems = items
      .map((item) => ({ item, ms: parseMs(item.etaAt) }))
      .filter((entry) => Number.isFinite(entry.ms));

    let etaSpreadHours = 0;
    if (etaItems.length >= 2) {
      const minMs = Math.min(...etaItems.map((e) => e.ms));
      const maxMs = Math.max(...etaItems.map((e) => e.ms));
      etaSpreadHours = Math.round(((maxMs - minMs) / MS_PER_HOUR) * 10) / 10;
      if (etaSpreadHours > thresholdHours) {
        reasons.push(`Restoration ETAs differ by ${etaSpreadHours} hours across notices.`);
      }
    }

    const hasRestored = items.some((item) => item.status === 'restored');
    const hasOngoing = items.some((item) => item.status === 'active' || item.status === 'partial');
    if (hasRestored && hasOngoing) {
      reasons.push('One record reports supply restored while another reports an active or partial disruption.');
    }

    if (reasons.length > 0) {
      const groupId = `conflict-${key.replace(/[^a-z0-9]+/g, '-')}`;
      const group = {
        groupId,
        utility: items[0].utility,
        locality: items[0].locality,
        noticeIds: items.map((m) => m.id),
        etaSpreadHours,
        reasons,
        etas: etaItems.map((e) => ({
          noticeId: e.item.id,
          etaAt: e.item.etaAt,
          recordClass: e.item.recordClass,
        })),
      };
      conflictGroups.push(group);
      for (const id of group.noticeIds) {
        conflictGroupByNoticeId[id] = group;
      }
    }
  }

  return { conflictGroups, conflictGroupByNoticeId };
}

/**
 * Evaluates feed availability so missing URLs, unavailable upstream sources,
 * or stale snapshots surface explicitly as data gaps rather than silent blanks.
 */
export function detectMissingFeeds(
  feeds = [],
  referenceIso = HUB_META.referenceIso,
  maxAgeHours = HUB_META.noticeStaleAfterHours
) {
  const unavailableFeeds = [];
  const staleFeeds = [];
  const healthyFeeds = [];
  const evaluatedFeeds = [];

  for (const feed of feeds) {
    if (!feed) continue;
    const validUrl = safeExternalUrl(feed.sourceUrl);
    const freshness = evaluateFreshness(feed.lastFetchedAt, referenceIso, maxAgeHours);
    let health = 'available';
    let issue = null;

    if (feed.status === 'unavailable' || feed.status === 'missing') {
      health = 'unavailable';
      issue = feed.status === 'missing' ? 'Missing feed URL or upstream endpoint.' : 'Upstream source is currently unavailable.';
    } else if (!validUrl) {
      health = 'unavailable';
      issue = 'Source URL is missing or invalid.';
    } else if (freshness.status === 'missing') {
      health = 'unavailable';
      issue = 'Last-fetched timestamp is missing.';
    } else if (freshness.status === 'stale') {
      health = 'stale';
      issue = `Feed snapshot is stale (${freshness.ageHours}h old; limit ${maxAgeHours}h).`;
    }

    const enriched = { ...feed, validUrl, freshness, health, issue };
    evaluatedFeeds.push(enriched);

    if (health === 'unavailable') unavailableFeeds.push(enriched);
    else if (health === 'stale') staleFeeds.push(enriched);
    else healthyFeeds.push(enriched);
  }

  return { evaluatedFeeds, unavailableFeeds, staleFeeds, healthyFeeds };
}

/**
 * Runs full correlation, freshness, deduplication, ETA-conflict, and
 * feed-availability analysis for the hub workspace.
 */
export function analyzeNotices(
  notices = [],
  feeds = [],
  filters = {},
  options = {}
) {
  const referenceIso = options.referenceIso || HUB_META.referenceIso;
  const maxAgeHours = options.maxAgeHours || HUB_META.noticeStaleAfterHours;

  const filteredNotices = filterNotices(notices, filters);
  const { confirmedOfficial, unverifiedObservations } =
    separateVerifiedAndUnverified(filteredNotices);
  const { duplicateGroups, duplicateGroupByNoticeId } = detectDuplicateIncidents(filteredNotices);
  const { conflictGroups, conflictGroupByNoticeId } = detectConflictingEtas(filteredNotices);
  const feedHealth = detectMissingFeeds(feeds, referenceIso, maxAgeHours);

  const freshnessByNoticeId = {};
  const staleNotices = [];
  for (const notice of filteredNotices) {
    const freshness = evaluateFreshness(notice.lastVerifiedAt, referenceIso, maxAgeHours);
    freshnessByNoticeId[notice.id] = freshness;
    if (freshness.status === 'stale' || freshness.status === 'missing') {
      staleNotices.push(notice);
    }
  }

  return {
    filteredNotices,
    confirmedOfficial,
    unverifiedObservations,
    duplicateGroups,
    duplicateGroupByNoticeId,
    conflictGroups,
    conflictGroupByNoticeId,
    freshnessByNoticeId,
    staleNotices,
    feedHealth,
  };
}

/**
 * Validates a structured resident impact report draft.
 * Rejects PII, sensitive health details, and household vulnerability details.
 */
export function validateImpactReport(draft = {}, existingNotices = []) {
  const errors = [];
  const validUtilities = ['electricity', 'water', 'both'];
  const validCategories = IMPACT_CATEGORIES.map((c) => c.id);
  const validScopes = SCOPE_OPTIONS.map((s) => s.id);

  const utility = validUtilities.includes(draft.utility) ? draft.utility : '';
  const locality = cleanText(draft.locality, { max: 120, multiline: false });
  const jurisdiction = cleanText(draft.jurisdiction, { max: 80, multiline: false });
  const impactCategory = validCategories.includes(draft.impactCategory) ? draft.impactCategory : '';
  const scope = validScopes.includes(draft.scope) ? draft.scope : '';
  const observedAt = cleanText(draft.observedAt, { max: 40, multiline: false });
  const notes = cleanText(draft.notes, { max: 500, multiline: true });

  if (!utility) errors.push('Choose electricity, water, or both.');
  if (!jurisdiction) errors.push('Select a state or jurisdiction.');
  if (locality.length < 3) errors.push('Enter a general locality or ward name (at least 3 characters, no house number).');
  if (!impactCategory) errors.push('Choose the observed disruption type.');
  if (!scope) errors.push('Choose the approximate area scope.');
  if (!observedAt || !Number.isFinite(parseMs(observedAt))) {
    errors.push('Provide a valid date and time for when you observed the disruption.');
  }

  const privacyCheck = detectSensitiveData({ locality, notes });
  if (privacyCheck.hasBlockedData) {
    errors.push(
      `Remove sensitive details before saving: ${privacyCheck.findings.join(', ')}. Do not submit health, household vulnerability, or personal ID details.`
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors, privacyCheck, sanitizedReport: null, possibleDuplicates: [] };
  }

  const normalizedLoc = normalizeKey(locality);
  const possibleDuplicates = existingNotices.filter((n) => {
    if (!n) return false;
    const utilityMatches = utility === 'both' || n.utility === utility;
    const localityMatches =
      normalizeKey(n.locality).includes(normalizedLoc) ||
      normalizedLoc.includes(normalizeKey(n.locality));
    return utilityMatches && localityMatches;
  });

  const nowIso = new Date().toISOString();
  const sanitizedReport = {
    id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    utility,
    jurisdiction,
    locality,
    impactCategory,
    scope,
    observedAt: new Date(parseMs(observedAt)).toISOString(),
    notes,
    recordClass: RECORD_CLASSES.UNVERIFIED_OBSERVATION,
    status: 'active',
    issuedAt: nowIso,
    lastVerifiedAt: nowIso,
    etaAt: null,
    etaConfirmed: false,
    authority: 'Local draft — unverified resident observation',
    sourceUrl: '',
    isLocalDraft: true,
  };

  return {
    valid: true,
    errors: [],
    privacyCheck,
    sanitizedReport,
    possibleDuplicates,
  };
}

/**
 * Generates a plain-text, low-bandwidth offline summary separating confirmed
 * official estimates from unverified observations and listing all data-quality
 * caveats (duplicates, conflicting ETAs, stale notices, unavailable feeds).
 */
export function buildOfflineSummary({
  analysis,
  sources = [],
  referenceIso = HUB_META.referenceIso,
  filters = {},
}) {
  const lines = [
    'CIVIC HELP SETU — EMERGENCY ELECTRICITY & WATER OUTAGE OFFLINE SUMMARY',
    `Snapshot Reference: ${formatTimestamp(referenceIso)}`,
    `Filter: Utility=${filters.utility || 'ALL'} | Jurisdiction=${filters.jurisdiction || 'ALL'} | Search=${filters.search || 'none'}`,
    'NOTE: Offline snapshot only. Not a live government feed or dispatch confirmation. Call 112 for immediate hazards.',
    '',
    `CONFIRMED OFFICIAL ESTIMATES (${analysis.confirmedOfficial.length})`,
  ];

  if (analysis.confirmedOfficial.length === 0) {
    lines.push('- None matching current filters.');
  } else {
    for (const item of analysis.confirmedOfficial) {
      const freshness = analysis.freshnessByNoticeId[item.id]?.status || 'missing';
      const eta = item.etaAt ? formatTimestamp(item.etaAt) : 'Not published';
      lines.push(
        `- [${item.utility.toUpperCase()}] ${item.locality} — ${item.title} | Status: ${item.status} | ETA: ${eta} (official estimate) | Verified: ${formatTimestamp(item.lastVerifiedAt)} (${freshness}) | Source: ${item.authority} (${item.sourceUrl})`
      );
    }
  }

  lines.push('', `UNVERIFIED OBSERVATIONS (${analysis.unverifiedObservations.length})`);
  if (analysis.unverifiedObservations.length === 0) {
    lines.push('- None matching current filters.');
  } else {
    for (const item of analysis.unverifiedObservations) {
      lines.push(
        `- [${item.utility.toUpperCase()}] ${item.locality} — ${item.title} | Reported: ${formatTimestamp(item.issuedAt)} | UNVERIFIED (not an official ETA)`
      );
    }
  }

  lines.push('', 'DATA QUALITY & UNCERTAINTY FLAGS');
  lines.push(`- Duplicate incident groups: ${analysis.duplicateGroups.length}`);
  for (const g of analysis.duplicateGroups) {
    lines.push(`  * ${g.locality} (${g.utility}): ${g.count} overlapping notices (${g.noticeIds.join(', ')})`);
  }
  lines.push(`- Conflicting ETA groups: ${analysis.conflictGroups.length}`);
  for (const g of analysis.conflictGroups) {
    lines.push(`  * ${g.locality} (${g.utility}): ${g.reasons.join(' ')}`);
  }
  lines.push(`- Stale notices (> ${HUB_META.noticeStaleAfterHours}h): ${analysis.staleNotices.length}`);
  lines.push(`- Unavailable or missing feeds: ${analysis.feedHealth.unavailableFeeds.length}`);
  for (const f of analysis.feedHealth.unavailableFeeds) {
    lines.push(`  * ${f.label}: ${f.issue}`);
  }

  if (sources.length > 0) {
    lines.push('', 'OFFICIAL CHANNELS & HELPLINES');
    for (const s of sources) {
      const url = safeExternalUrl(s.sourceUrl) || 'URL unavailable';
      lines.push(`- ${s.authority} (${s.jurisdiction}) | Helpline: ${s.helpline} | URL: ${url} | Last verified: ${s.lastVerifiedDate}`);
    }
  }

  return lines.join('\n');
}
