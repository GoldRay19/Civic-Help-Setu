/**
 * @file engine.js
 * @description Pure domain logic for flooded road & underpass reporting,
 * validation, duplicate clustering, staleness & conflict detection,
 * safe-route refusal enforcement, and role-gated official closure publishing (#8056).
 */

import {
  AUTHORITY_ROLES,
  CLUSTER_DISTANCE_METERS,
  CLUSTER_WINDOW_HOURS,
  COMMUNITY_STALE_HOURS,
  DEFAULT_AS_OF_ISO,
  HAZARD_TYPES,
  OFFICIAL_CLOSURE_STATUSES,
  OFFICIAL_STALE_HOURS,
  SEVERITY_LEVELS,
} from './catalog.js';
import { coarsenCoordinate, isSafeHttpUrl, redactText, sanitizeCommunityReportInput } from './privacy.js';

const MS_PER_HOUR = 60 * 60 * 1000;
const EARTH_RADIUS_M = 6371000;
const HAZARD_IDS = new Set(HAZARD_TYPES.map((h) => h.id));
const SEVERITY_MAP = new Map(SEVERITY_LEVELS.map((s) => [s.id, s]));
const CLOSURE_STATUS_IDS = new Set(OFFICIAL_CLOSURE_STATUSES.map((s) => s.id));
const PUBLISHER_ROLE_IDS = new Set(AUTHORITY_ROLES.filter((r) => r.canPublish).map((r) => r.id));

/**
 * Parses an ISO timestamp (or datetime-local value interpreted in IST if no
 * timezone suffix is provided) safely.
 */
export function parseTimestamp(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+05:30`
    : trimmed;
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return null;
  return new Date(ms);
}

/**
 * Formats an ISO timestamp in IST (Asia/Kolkata) for unambiguous local display.
 */
export function formatIstTimestamp(value) {
  const dt = parseTimestamp(value);
  if (!dt) return 'Timestamp unavailable';
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);
    return `${formatted} IST`;
  } catch {
    return `${dt.toISOString()} UTC`;
  }
}

/**
 * Computes approximate spherical distance (meters) between two coordinate pairs.
 */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  if (
    lat1 === null || lng1 === null || lat2 === null || lng2 === null ||
    !Number.isFinite(lat1) || !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) || !Number.isFinite(lng2)
  ) {
    return Number.POSITIVE_INFINITY;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Normalizes a road or landmark label for text-based duplicate clustering on
 * low-bandwidth devices without GPS.
 */
export function normalizeCorridorKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\b(the|near|at|opposite|opp|beside|road|rd|lane|approach)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validates and minimizes a community flood observation draft.
 */
export function validateReportDraft(rawDraft, asOfIso = DEFAULT_AS_OF_ISO) {
  const errors = [];
  const { sanitized, redactedKinds, hadSensitiveData, coordinatesCoarsened } =
    sanitizeCommunityReportInput(rawDraft);

  if (!sanitized.jurisdictionId) {
    errors.push('Select a jurisdiction.');
  }
  if (!sanitized.corridor || sanitized.corridor.length < 4) {
    errors.push('Enter an approximate road, landmark, or underpass name (at least 4 characters).');
  }
  if (!HAZARD_IDS.has(sanitized.hazardType)) {
    errors.push('Select a valid hazard type.');
  }
  if (!SEVERITY_MAP.has(sanitized.severity)) {
    errors.push('Select the observed water depth or severity.');
  }

  const observedDate = parseTimestamp(sanitized.observedAt);
  const asOfDate = parseTimestamp(asOfIso) || new Date(DEFAULT_AS_OF_ISO);
  if (!observedDate) {
    errors.push('Provide a valid observation date and time.');
  } else if (observedDate.getTime() > asOfDate.getTime() + 5 * 60 * 1000) {
    errors.push('Observation timestamp cannot be in the future.');
  }

  const hasLat = rawDraft.approxLat !== '' && rawDraft.approxLat !== null && rawDraft.approxLat !== undefined;
  const hasLng = rawDraft.approxLng !== '' && rawDraft.approxLng !== null && rawDraft.approxLng !== undefined;
  if (hasLat !== hasLng) {
    errors.push('Provide both approximate latitude and longitude, or leave both blank.');
  } else if (hasLat && hasLng) {
    const rawLatNum = Number(rawDraft.approxLat);
    const rawLngNum = Number(rawDraft.approxLng);
    if (!Number.isFinite(rawLatNum) || rawLatNum < -90 || rawLatNum > 90) {
      errors.push('Latitude must be between -90 and 90.');
    }
    if (!Number.isFinite(rawLngNum) || rawLngNum < -180 || rawLngNum > 180) {
      errors.push('Longitude must be between -180 and 180.');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, redactedKinds, hadSensitiveData, coordinatesCoarsened };
  }

  const record = {
    id: `rpt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    dataKind: 'local_community_unverified',
    jurisdictionId: sanitized.jurisdictionId,
    corridor: sanitized.corridor,
    hazardType: sanitized.hazardType,
    severity: sanitized.severity,
    reportedPassable: Boolean(sanitized.reportedPassable),
    approxLat: hasLat ? coarsenCoordinate(rawDraft.approxLat) : null,
    approxLng: hasLng ? coarsenCoordinate(rawDraft.approxLng) : null,
    observedAt: observedDate.toISOString(),
    submittedAt: asOfDate.toISOString(),
    note: sanitized.note,
    verificationStatus: 'unverified',
  };

  return {
    ok: true,
    errors: [],
    record,
    redactedKinds,
    hadSensitiveData,
    coordinatesCoarsened,
  };
}

/**
 * Evaluates freshness of a community report or official closure notice.
 * Returns state: 'fresh' | 'stale' | 'unavailable' | 'conflicting'
 */
export function evaluateFreshness(
  timestampIso,
  {
    asOfIso = DEFAULT_AS_OF_ISO,
    staleHours = COMMUNITY_STALE_HOURS,
    status = '',
  } = {},
) {
  if (status === 'unavailable') {
    return {
      state: 'unavailable',
      ageHours: null,
      label: 'Source unavailable',
      warning: 'Official source could not be verified. Treat road conditions as unknown.',
    };
  }

  const ts = parseTimestamp(timestampIso);
  const now = parseTimestamp(asOfIso) || new Date(DEFAULT_AS_OF_ISO);
  if (!ts) {
    return {
      state: 'stale',
      ageHours: null,
      label: 'Timestamp missing',
      warning: 'No valid timestamp available. Treat this observation as stale.',
    };
  }

  const ageHours = Math.max(0, Math.round(((now.getTime() - ts.getTime()) / MS_PER_HOUR) * 10) / 10);

  if (status === 'conflicting') {
    return {
      state: 'conflicting',
      ageHours,
      label: `Conflicting (${Math.floor(ageHours)}h old)`,
      warning: 'Conflicting reports or notices exist for this corridor. Do not assume passability.',
    };
  }

  if (ageHours > staleHours) {
    return {
      state: 'stale',
      ageHours,
      label: `Stale (${Math.floor(ageHours)}h old)`,
      warning: `Older than the ${staleHours}-hour freshness window. Re-verify with official authorities before any travel decision.`,
    };
  }

  return {
    state: 'fresh',
    ageHours,
    label: `Observed ${Math.floor(ageHours)}h ago`,
    warning: '',
  };
}

function recordsMatchForCluster(a, b, distanceMeters, windowHours) {
  if (a.jurisdictionId !== b.jurisdictionId) return false;
  if (a.hazardType !== b.hazardType) return false;

  const tA = parseTimestamp(a.observedAt)?.getTime();
  const tB = parseTimestamp(b.observedAt)?.getTime();
  if (!tA || !tB) return false;
  if (Math.abs(tA - tB) > windowHours * MS_PER_HOUR) return false;

  const keyA = normalizeCorridorKey(a.corridor);
  const keyB = normalizeCorridorKey(b.corridor);
  if (keyA && keyB && keyA === keyB) return true;

  const distance = haversineMeters(a.approxLat, a.approxLng, b.approxLat, b.approxLng);
  return distance <= distanceMeters;
}

function buildSafetyWarning(hazardType, hasConflict, isStale) {
  const parts = [];
  if (hazardType === 'submerged_underpass') {
    parts.push('Do not enter a flooded underpass. Submerged dips hide depth, stalled vehicles, and electrical risks.');
  } else {
    parts.push('Avoid entering flooded or waterlogged roads. Depth and open manholes are hidden.');
  }
  if (hasConflict) {
    parts.push('Conflicting observations detected — treat this location as unsafe until an official authority verifies it.');
  }
  if (isStale) {
    parts.push('Latest observation is stale — conditions may have worsened or changed.');
  }
  return parts.join(' ');
}

/**
 * Clusters duplicate or nearby community reports within the same jurisdiction,
 * hazard type, corridor/radius, and rolling time window. Never auto-verifies
 * a cluster and never discards conflicting observations.
 */
export function clusterCommunityReports(
  reports = [],
  {
    asOfIso = DEFAULT_AS_OF_ISO,
    distanceMeters = CLUSTER_DISTANCE_METERS,
    windowHours = CLUSTER_WINDOW_HOURS,
    staleHours = COMMUNITY_STALE_HOURS,
  } = {},
) {
  const sorted = [...reports].sort((a, b) => {
    const tA = parseTimestamp(a.observedAt)?.getTime() || 0;
    const tB = parseTimestamp(b.observedAt)?.getTime() || 0;
    return tB - tA;
  });

  const groups = [];
  for (const report of sorted) {
    let targetGroup = null;
    for (const group of groups) {
      if (group.some((member) => recordsMatchForCluster(member, report, distanceMeters, windowHours))) {
        targetGroup = group;
        break;
      }
    }
    if (targetGroup) {
      targetGroup.push(report);
    } else {
      groups.push([report]);
    }
  }

  return groups.map((members, idx) => {
    const latest = members[0];
    const earliest = members[members.length - 1];
    const hasPassableClaim = members.some((m) => m.reportedPassable === true);
    const hasSevereOrUnsafeClaim = members.some(
      (m) =>
        m.reportedPassable === false ||
        m.severity === 'waist_severe' ||
        m.severity === 'knee_moderate' ||
        m.severity === 'unknown_unsafe',
    );
    const hasInternalConflict = hasPassableClaim && hasSevereOrUnsafeClaim;

    let highestSeverity = latest.severity;
    let highestRank = SEVERITY_MAP.get(highestSeverity)?.rank || 0;
    for (const m of members) {
      const rank = SEVERITY_MAP.get(m.severity)?.rank || 0;
      if (rank > highestRank) {
        highestRank = rank;
        highestSeverity = m.severity;
      }
    }

    const freshness = evaluateFreshness(latest.observedAt, { asOfIso, staleHours });
    const isStale = freshness.state === 'stale';
    const clusterKey = normalizeCorridorKey(latest.corridor) || `cluster-${idx + 1}`;
    const id = `cluster-${latest.jurisdictionId}-${clusterKey.replace(/\s+/g, '-')}-${idx + 1}`;

    return {
      id,
      jurisdictionId: latest.jurisdictionId,
      corridor: latest.corridor,
      corridorKey: clusterKey,
      hazardType: latest.hazardType,
      reportCount: members.length,
      highestSeverity,
      approxLat: latest.approxLat,
      approxLng: latest.approxLng,
      earliestObservedAt: earliest.observedAt,
      latestObservedAt: latest.observedAt,
      freshness,
      isStale,
      hasInternalConflict,
      verificationStatus: 'unverified',
      // Hard invariant: community clusters NEVER generate safe routes.
      safeRouteAllowed: false,
      safetyWarning: buildSafetyWarning(latest.hazardType, hasInternalConflict, isStale),
      reports: members,
    };
  });
}

/**
 * Cross-checks community clusters against official closures to detect conflicts
 * (e.g., official "verified_cleared" vs fresh unverified flooding report, or
 * community "passable" claim vs official "verified_closed").
 */
export function annotateConflicts(clusters = [], officialClosures = [], asOfIso = DEFAULT_AS_OF_ISO) {
  const activeClosures = officialClosures.filter((c) => c.status !== 'superseded');

  return clusters.map((cluster) => {
    const matchedOfficial = activeClosures.find(
      (c) =>
        c.jurisdictionId === cluster.jurisdictionId &&
        normalizeCorridorKey(c.corridor) === cluster.corridorKey,
    );

    const officialConflictReasons = [];
    if (matchedOfficial) {
      if (matchedOfficial.status === 'conflicting') {
        officialConflictReasons.push('Official notices for this corridor conflict with each other.');
      }
      if (
        matchedOfficial.status === 'verified_cleared' &&
        !cluster.isStale &&
        cluster.reports.some((r) => !r.reportedPassable)
      ) {
        officialConflictReasons.push('Official notice marks this corridor cleared, but a fresh community report still indicates flooding.');
      }
      if (
        matchedOfficial.status === 'verified_closed' &&
        cluster.reports.some((r) => r.reportedPassable)
      ) {
        officialConflictReasons.push('An unverified report claims this corridor is passable, conflicting with an official closure notice.');
      }
    }

    const hasConflict = cluster.hasInternalConflict || officialConflictReasons.length > 0;
    const conflictReasons = [
      ...(cluster.hasInternalConflict
        ? ['Reports in this cluster disagree on whether the corridor is passable or flooded.']
        : []),
      ...officialConflictReasons,
    ];

    const officialFreshness = matchedOfficial
      ? evaluateFreshness(matchedOfficial.lastVerifiedAt, {
          asOfIso,
          staleHours: OFFICIAL_STALE_HOURS,
          status: matchedOfficial.status,
        })
      : null;

    return {
      ...cluster,
      hasConflict,
      conflictReasons,
      matchedOfficialClosureId: matchedOfficial?.id || null,
      matchedOfficialStatus: matchedOfficial?.status || null,
      matchedOfficialFreshness: officialFreshness,
      safetyWarning: buildSafetyWarning(cluster.hazardType, hasConflict, cluster.isStale),
    };
  });
}

/**
 * Hard safety gate for route guidance.
 * - Never generates a safe route from unverified community reports.
 * - Blocks advisories for closed, conflicting, stale, or unavailable notices.
 * - Never guarantees passability for flooded roads or submerged underpasses.
 */
export function evaluateRouteGuidance({
  cluster = null,
  officialClosure = null,
  sourceAvailable = true,
  asOfIso = DEFAULT_AS_OF_ISO,
} = {}) {
  if (!sourceAvailable) {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Route guidance blocked (source unavailable)',
      reason: 'Official closure source is unavailable. Do not rely on this tool to choose a route.',
    };
  }

  if (!officialClosure) {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Unverified — safe route blocked',
      reason: 'Community submissions are unverified and never generate safe routes. Check official traffic or municipal advisories.',
    };
  }

  if (cluster?.hasConflict || officialClosure.status === 'conflicting') {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Blocked — conflicting updates',
      reason: 'Conflicting reports or official notices exist for this corridor. Wait for official reconciliation and obey on-site barricades.',
    };
  }

  const freshness = evaluateFreshness(officialClosure.lastVerifiedAt, {
    asOfIso,
    staleHours: OFFICIAL_STALE_HOURS,
    status: officialClosure.status,
  });

  if (freshness.state === 'unavailable' || officialClosure.status === 'unavailable') {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Blocked — official source unavailable',
      reason: 'Official closure feed is unavailable. Do not assume this route or any diversion is safe.',
    };
  }

  if (freshness.state === 'stale') {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Blocked — stale official notice',
      reason: freshness.warning,
    };
  }

  if (officialClosure.status === 'superseded') {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Blocked — superseded notice',
      reason: 'This notice was replaced by a newer official update. Inspect the latest notice.',
    };
  }

  if (officialClosure.status === 'verified_closed' || officialClosure.status === 'verified_restricted') {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label:
        officialClosure.status === 'verified_closed'
          ? 'Road officially closed — do not enter'
          : 'Restricted corridor — obey on-site authority instructions',
      reason: officialClosure.officialAdvisoryNote
        ? `No route is generated by this tool. Official note: ${officialClosure.officialAdvisoryNote}`
        : 'Follow on-site traffic police barricades and local signage. No route is generated by this tool.',
    };
  }

  if (officialClosure.status === 'verified_cleared') {
    return {
      safeRouteGenerated: false,
      allowed: false,
      label: 'Officially marked cleared (verify on-site — no route generated)',
      reason: 'Verify current weather, rainfall warnings, and physical road conditions before travelling. This tool does not generate routes.',
    };
  }

  return {
    safeRouteGenerated: false,
    allowed: false,
    label: 'Blocked — unverified status',
    reason: 'Unknown status; do not enter flooded roads or underpasses.',
  };
}

/**
 * Publishes or updates an official closure record (local demo simulation).
 * Rejects non-authority roles and invalid URLs, flags duplicate active notices
 * unless explicitly superseding, and preserves an immutable version history.
 */
export function publishOfficialClosure({
  actorRole = 'community',
  draft = {},
  existingClosures = [],
  supersedesId = '',
  asOfIso = DEFAULT_AS_OF_ISO,
} = {}) {
  if (!PUBLISHER_ROLE_IDS.has(actorRole)) {
    return {
      ok: false,
      errors: ['Only traffic, municipal, highway, or disaster-management authority roles can publish official closures. Community entries remain unverified.'],
      closures: existingClosures,
    };
  }

  const errors = [];
  const corridor = redactText(draft.corridor, { maxLength: 140, multiline: false }).text;
  const authorityName = redactText(draft.authorityName, { maxLength: 120, multiline: false }).text;
  const summary = redactText(draft.summary, { maxLength: 400, multiline: true }).text;
  const officialAdvisoryNote = redactText(draft.officialAdvisoryNote, { maxLength: 300, multiline: true }).text;
  const sourceUrl = isSafeHttpUrl(draft.sourceUrl) ? draft.sourceUrl.trim() : '';

  if (!draft.jurisdictionId) errors.push('Select a jurisdiction.');
  if (!corridor || corridor.length < 4) errors.push('Enter the corridor or underpass name.');
  if (!HAZARD_IDS.has(draft.hazardType)) errors.push('Select a valid hazard type.');
  if (!CLOSURE_STATUS_IDS.has(draft.status)) errors.push('Select a valid official closure status.');
  if (!authorityName || authorityName.length < 3) errors.push('Enter the verifying authority name.');
  if (!summary || summary.length < 10) errors.push('Enter a clear status summary (at least 10 characters).');
  if (!sourceUrl) errors.push('Provide a valid official http(s) source URL.');

  if (errors.length > 0) {
    return { ok: false, errors, closures: existingClosures };
  }

  const key = normalizeCorridorKey(corridor);
  const matchingActive = existingClosures.find(
    (c) =>
      c.status !== 'superseded' &&
      c.jurisdictionId === draft.jurisdictionId &&
      normalizeCorridorKey(c.corridor) === key,
  );

  if (matchingActive && !supersedesId) {
    return {
      ok: false,
      errors: [
        `An active official notice (${matchingActive.noticeCode}) already exists for this corridor. Select "Supersede existing notice" to record a replacement and preserve history.`,
      ],
      closures: existingClosures,
    };
  }

  const nowDate = parseTimestamp(asOfIso) || new Date(DEFAULT_AS_OF_ISO);
  const recordedAt = nowDate.toISOString();
  const supersededNotice = supersedesId
    ? existingClosures.find((c) => c.id === supersedesId)
    : null;

  const priorHistory = Array.isArray(supersededNotice?.history) ? supersededNotice.history : [];
  const nextVersion = `v${priorHistory.length + 1}`;
  const newHistoryEntry = {
    version: nextVersion,
    recordedAt,
    authorityName,
    authorityRole: actorRole,
    status: draft.status,
    summary,
    sourceUrl,
  };

  const newClosure = {
    id: `off-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    noticeCode: draft.noticeCode?.trim() || `DEMO-${String(existingClosures.length + 1).padStart(3, '0')}`,
    dataKind: 'local_official_demo',
    jurisdictionId: draft.jurisdictionId,
    corridor,
    hazardType: draft.hazardType,
    status: draft.status,
    authorityRole: actorRole,
    authorityName,
    sourceUrl,
    lastVerifiedAt: recordedAt,
    summary,
    officialAdvisoryNote,
    linkedClusterIds: draft.linkedClusterId ? [draft.linkedClusterId] : [],
    history: [...priorHistory, newHistoryEntry],
  };

  const updated = existingClosures.map((c) =>
    supersededNotice && c.id === supersededNotice.id
      ? { ...c, status: 'superseded' }
      : c,
  );

  return {
    ok: true,
    errors: [],
    published: newClosure,
    closures: [newClosure, ...updated],
  };
}

/**
 * Filters clusters or official closures by free-text query, jurisdiction,
 * hazard type, and status/freshness filter.
 */
export function filterItems(items = [], filters = {}) {
  const q = String(filters.query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (filters.jurisdictionId && filters.jurisdictionId !== 'all' && item.jurisdictionId !== filters.jurisdictionId) {
      return false;
    }
    if (filters.hazardType && filters.hazardType !== 'all' && item.hazardType !== filters.hazardType) {
      return false;
    }
    if (filters.status && filters.status !== 'all') {
      const status = item.status || item.verificationStatus;
      if (filters.status === 'stale') {
        const isStale = item.isStale || item.freshness?.state === 'stale';
        if (!isStale) return false;
      } else if (filters.status === 'conflicting') {
        const hasConflict = item.hasConflict || item.status === 'conflicting';
        if (!hasConflict) return false;
      } else if (status !== filters.status) {
        return false;
      }
    }
    if (q) {
      const text = [
        item.corridor,
        item.noticeCode,
        item.authorityName,
        item.summary,
        ...(item.reports || []).map((r) => r.note),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}
