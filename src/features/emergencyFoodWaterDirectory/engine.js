/**
 * Pure domain logic for the Emergency Food & Drinking-Water Distribution
 * Verification Directory (#8040).
 *
 * Key invariants:
 * - Unverified review-queue reports NEVER alter confirmed availability counts
 *   or appear inside verified downloadable exports.
 * - Timing changes preserve previous windows for audit clarity without showing
 *   superseded hours as active.
 * - Conflicting official notices and conflicting queue reports are surfaced
 *   explicitly with plain-language uncertainty explanations.
 */

import {
  DIRECTORY_META,
  OFFICIAL_SOURCES,
  POINT_STATUS_META,
  REPORT_TYPE_LABELS,
  SERVICE_TYPE_LABELS,
} from './catalog.js';
import { escapeCsvCell, maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate, isValidIsoDateTime } from './schema.js';

const MS_PER_HOUR = 3600000;
const MS_PER_DAY = 86400000;

function parseUtcDateTime(value) {
  if (!isValidIsoDateTime(value)) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function parseUtcDate(value) {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Deterministic non-cryptographic checksum (FNV-1a 32-bit hex) for local draft integrity.
 */
export function fnv1aChecksum(text = '') {
  let hash = 0x811c9dc5;
  const str = String(text);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Evaluates confirmation freshness in hours for a distribution point timestamp.
 */
export function evaluateConfirmationFreshness(
  isoDateTime,
  {
    referenceDateTime = DIRECTORY_META.referenceDateTime,
    agingAfterHours = DIRECTORY_META.pointAgingAfterHours,
    staleAfterHours = DIRECTORY_META.pointStaleAfterHours,
  } = {},
) {
  const refMs = parseUtcDateTime(referenceDateTime);
  const confirmedMs = parseUtcDateTime(isoDateTime);

  if (refMs === null || confirmedMs === null) {
    return {
      state: 'unknown',
      ageHours: null,
      label: 'Confirmation time unavailable — verify locally',
      lastConfirmedAt: '',
    };
  }

  const ageHours = Math.max(0, Math.round((refMs - confirmedMs) / MS_PER_HOUR));
  if (ageHours > staleAfterHours) {
    const days = Math.floor(ageHours / 24);
    return {
      state: 'stale',
      ageHours,
      label: `Stale (${ageHours}h / ~${days}d ago — older than ${staleAfterHours}h window)`,
      lastConfirmedAt: isoDateTime,
    };
  }
  if (ageHours > agingAfterHours) {
    return {
      state: 'aging',
      ageHours,
      label: `Aging (${ageHours}h ago — re-check before travel)`,
      lastConfirmedAt: isoDateTime,
    };
  }
  return {
    state: 'fresh',
    ageHours,
    label: ageHours === 0 ? 'Confirmed within the last hour' : `Confirmed ${ageHours}h ago`,
    lastConfirmedAt: isoDateTime,
  };
}

/**
 * Evaluates policy/reference source freshness in days.
 */
export function evaluateSourceFreshness(
  source,
  { referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  if (!source) {
    return { state: 'unknown', ageDays: null, label: 'Source missing' };
  }
  if (source.sourceStatus === 'unavailable') {
    return {
      state: 'unavailable',
      ageDays: null,
      label: 'Source unavailable — feed unreachable',
    };
  }
  const refMs = parseUtcDate(referenceDate);
  const verifiedMs = parseUtcDate(source.lastVerifiedAt);
  if (refMs === null || verifiedMs === null) {
    return { state: 'unknown', ageDays: null, label: 'Date unavailable' };
  }
  const slaDays = source.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays;
  const ageDays = Math.max(0, Math.round((refMs - verifiedMs) / MS_PER_DAY));
  if (source.sourceStatus === 'stale' || ageDays > slaDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d ago — older than ${slaDays}d SLA)`,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Verified today' : `Fresh (${ageDays}d ago)`,
  };
}

/**
 * Computes combined freshness for a distribution point including stale or
 * unavailable linked official sources.
 */
export function getPointFreshness(
  point,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
    referenceDateTime = DIRECTORY_META.referenceDateTime,
  } = {},
) {
  const confirmation = evaluateConfirmationFreshness(point?.lastConfirmedAt, {
    referenceDateTime,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSourceTitles = [];
  const unavailableSourceTitles = [];

  for (const sid of point?.sourceIds || []) {
    const source = sourceMap.get(sid);
    if (!source) continue;
    const sf = evaluateSourceFreshness(source, { referenceDate });
    if (sf.state === 'unavailable') unavailableSourceTitles.push(source.title);
    else if (sf.state === 'stale' || sf.state === 'unknown') staleSourceTitles.push(source.title);
  }

  let effectiveState = confirmation.state;
  if (point?.status === 'unavailable' || unavailableSourceTitles.length > 0) {
    effectiveState = 'unavailable';
  } else if (confirmation.state === 'stale' || point?.status === 'stale') {
    effectiveState = 'stale';
  } else if (staleSourceTitles.length > 0 && effectiveState === 'fresh') {
    effectiveState = 'aging';
  }

  return {
    effectiveState,
    confirmation,
    staleSourceTitles,
    unavailableSourceTitles,
    hasSourceIssue: staleSourceTitles.length > 0 || unavailableSourceTitles.length > 0,
  };
}

/**
 * Summarizes timing changes for a point without overwriting active hours.
 */
export function analyzeTimingChanges(point) {
  const history = Array.isArray(point?.timingHistory) ? point.timingHistory : [];
  if (history.length === 0) {
    return {
      hasTimingChange: false,
      changeCount: 0,
      latestChange: null,
      activeWindow: point?.serviceWindow?.display || 'Not published',
    };
  }
  const sorted = [...history].sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt));
  return {
    hasTimingChange: true,
    changeCount: sorted.length,
    latestChange: sorted[0],
    activeWindow: point?.serviceWindow?.display || 'Not published',
  };
}

/**
 * Inspects unverified review-queue reports grouped by distribution point.
 * Detects conflicting reports (for example, `closed` alongside `timing_changed`,
 * or multiple distinct issue types / opposing windows) without altering the
 * point's confirmed availability status.
 */
export function detectReportConflicts(reports = [], points = []) {
  const pointMap = new Map(points.map((p) => [p.id, p]));
  const grouped = new Map();

  for (const report of reports) {
    if (!report || !report.pointId) continue;
    if (report.reviewState === 'archived_local') continue;
    if (!grouped.has(report.pointId)) grouped.set(report.pointId, []);
    grouped.get(report.pointId).push(report);
  }

  const byPoint = new Map();
  let conflictingPointCount = 0;

  for (const [pointId, items] of grouped.entries()) {
    const types = new Set(items.map((r) => r.reportType));
    const observedWindows = new Set(
      items.map((r) => (r.observedWindow || '').trim().toLowerCase()).filter(Boolean),
    );
    const point = pointMap.get(pointId);
    const officialWindow = (point?.serviceWindow?.display || '').trim().toLowerCase();
    const hasWindowMismatch =
      observedWindows.size > 0 &&
      [...observedWindows].some((w) => officialWindow && w !== officialWindow);

    const hasClosureVsOther = types.has('closed') && types.size > 1;
    const hasMultipleWindows = observedWindows.size > 1;
    const hasConflictingPointStatus = point?.status === 'conflicting';
    const isConflicting = hasClosureVsOther || hasMultipleWindows || hasConflictingPointStatus;

    if (isConflicting) conflictingPointCount += 1;

    const reasons = [];
    if (hasClosureVsOther) {
      reasons.push(
        `Opposing unverified claims: closed combined with ${[...types]
          .filter((t) => t !== 'closed')
          .map((t) => REPORT_TYPE_LABELS[t] || t)
          .join(', ')}.`,
      );
    }
    if (hasMultipleWindows) {
      reasons.push('Multiple reports cite different observed service windows.');
    }
    if (hasWindowMismatch) {
      reasons.push('Reported service window differs from the published official window.');
    }
    if (hasConflictingPointStatus) {
      reasons.push('Linked official notices already disagree on this site.');
    }

    byPoint.set(pointId, {
      pointId,
      reportCount: items.length,
      reportTypes: [...types],
      isConflicting,
      hasWindowMismatch,
      reasons,
      reports: items,
    });
  }

  return {
    byPoint,
    conflictingPointCount,
    totalActiveReports: [...grouped.values()].reduce((sum, list) => sum + list.length, 0),
  };
}

/**
 * Computes top-level directory audit metrics.
 * Note: `confirmedActiveCount` NEVER counts unverified reports or conflicting/stale/unavailable points.
 */
export function buildDirectoryAudit(
  points = [],
  sources = OFFICIAL_SOURCES,
  reports = [],
  options = {},
) {
  let confirmedActiveCount = 0;
  let staleCount = 0;
  let conflictingCount = 0;
  let unavailableCount = 0;
  let incompleteCount = 0;
  let supersededCount = 0;
  let changedTimingCount = 0;

  for (const point of points) {
    const freshness = getPointFreshness(point, { sources, ...options });
    if (analyzeTimingChanges(point).hasTimingChange && point.status !== 'superseded') {
      changedTimingCount += 1;
    }
    if (point.status === 'superseded') {
      supersededCount += 1;
    } else if (point.status === 'unavailable' || freshness.effectiveState === 'unavailable') {
      unavailableCount += 1;
    } else if (point.status === 'conflicting') {
      conflictingCount += 1;
    } else if (point.status === 'incomplete') {
      incompleteCount += 1;
    } else if (point.status === 'stale' || freshness.effectiveState === 'stale') {
      staleCount += 1;
    } else if (point.status === 'verified') {
      confirmedActiveCount += 1;
    }
  }

  const reportSummary = detectReportConflicts(reports, points);
  const staleSourcesCount = sources.filter(
    (s) => evaluateSourceFreshness(s, options).state === 'stale',
  ).length;
  const unavailableSourcesCount = sources.filter(
    (s) => evaluateSourceFreshness(s, options).state === 'unavailable',
  ).length;

  return {
    totalPoints: points.length,
    confirmedActiveCount,
    staleCount,
    conflictingCount,
    unavailableCount,
    incompleteCount,
    supersededCount,
    changedTimingCount,
    staleSourcesCount,
    unavailableSourcesCount,
    pendingReviewReports: reportSummary.totalActiveReports,
    conflictingReportPoints: reportSummary.conflictingPointCount,
  };
}

/**
 * Multi-facet filter for official distribution points.
 */
export function filterPoints(
  points = [],
  filters = {},
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
    referenceDateTime = DIRECTORY_META.referenceDateTime,
  } = {},
) {
  const q = String(filters.query || '').trim().toLowerCase();
  return points.filter((point) => {
    if (filters.hideSuperseded && point.status === 'superseded') return false;
    if (filters.stateId && filters.stateId !== 'all' && point.stateId !== filters.stateId) return false;
    if (filters.districtId && filters.districtId !== 'all' && point.districtId !== filters.districtId) return false;
    if (filters.serviceType && filters.serviceType !== 'all' && point.serviceType !== filters.serviceType) return false;
    if (filters.status && filters.status !== 'all' && point.status !== filters.status) return false;
    if (filters.requireStepFree && point.accessibility?.stepFree !== 'yes') return false;
    if (filters.requirePriorityQueue && point.accessibility?.priorityQueue !== 'yes') return false;
    if (filters.requireNoId && point.eligibility?.idRequired !== 'no') return false;
    if (filters.onlyChangedTimings && !analyzeTimingChanges(point).hasTimingChange) return false;

    if (filters.freshness && filters.freshness !== 'all') {
      const f = getPointFreshness(point, { sources, referenceDate, referenceDateTime });
      if (f.effectiveState !== filters.freshness) return false;
    }

    if (q) {
      const haystack = [
        point.name,
        point.areaLabel,
        point.jurisdiction,
        point.provider?.name,
        point.itemsSummary,
        point.eligibility?.summary,
        point.serviceWindow?.display,
        SERVICE_TYPE_LABELS[point.serviceType],
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

const STATUS_PRIORITY = {
  verified: 0,
  conflicting: 1,
  stale: 2,
  incomplete: 3,
  unavailable: 4,
  superseded: 5,
};

/**
 * Sorts points safely without mutating the input array.
 */
export function sortPoints(
  points = [],
  sortBy = 'status_priority',
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
    referenceDateTime = DIRECTORY_META.referenceDateTime,
  } = {},
) {
  const list = [...points];
  list.sort((a, b) => {
    if (sortBy === 'newest_confirmation') {
      return (parseUtcDateTime(b.lastConfirmedAt) || 0) - (parseUtcDateTime(a.lastConfirmedAt) || 0);
    }
    if (sortBy === 'name_asc') {
      return a.name.localeCompare(b.name);
    }
    if (sortBy === 'freshness') {
      const rank = { fresh: 0, aging: 1, stale: 2, unavailable: 3, unknown: 4 };
      const fa = getPointFreshness(a, { sources, referenceDate, referenceDateTime }).effectiveState;
      const fb = getPointFreshness(b, { sources, referenceDate, referenceDateTime }).effectiveState;
      return (rank[fa] ?? 9) - (rank[fb] ?? 9) || a.name.localeCompare(b.name);
    }
    const pa = STATUS_PRIORITY[a.status] ?? 9;
    const pb = STATUS_PRIORITY[b.status] ?? 9;
    return pa - pb || a.name.localeCompare(b.name);
  });
  return list;
}

/**
 * Builds a checksum-tagged, privacy-redacted local review-queue report packet.
 * Always keeps `confirmedAvailability: false` and `submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'`.
 */
export function buildLocalReportPacket(draft = {}, point = null) {
  const pointId = redactUserText(draft.pointId || point?.id || '', { max: 80, multiline: false });
  const pointName = redactUserText(point?.name || draft.pointName || pointId, { max: 160, multiline: false });
  const observedDate = isValidIsoDate(draft.observedDate)
    ? draft.observedDate
    : DIRECTORY_META.referenceDate;
  const observedAt = `${observedDate}T${new Date().toISOString().slice(11, 19)}Z`;
  const cleanSummary = redactUserText(draft.summary || '', { max: 900, multiline: true });
  const cleanWindow = redactUserText(draft.observedWindow || '', { max: 120, multiline: false });
  const evidenceUrl = safeOfficialUrl(draft.evidenceUrl || '');
  const referenceIdMasked = maskReferenceId(draft.referenceId || '');

  const payloadForHash = `${pointId}|${draft.reportType}|${observedDate}|${cleanWindow}|${cleanSummary}`;
  const checksum = fnv1aChecksum(payloadForHash);

  return {
    id: `local-rpt-${checksum}`,
    pointId,
    pointName,
    reportType: draft.reportType,
    reporterRole: redactUserText(draft.reporterRole || '', { max: 60, multiline: false }),
    observedAt,
    observedWindow: cleanWindow,
    summary: cleanSummary,
    referenceIdMasked,
    evidenceUrl,
    checksum,
    reviewState: 'pending_review',
    reviewerNote: '',
    origin: 'local_user_submission',
    dataKind: 'unverified_report',
    confirmedAvailability: false,
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

/**
 * Returns only verified, active (non-superseded) points suitable for confirmed-only exports.
 */
export function getExportableOfficialPoints(points = [], { verifiedOnly = false } = {}) {
  return points.filter((p) => {
    if (p.dataKind === 'unverified_report' || p.confirmedAvailability === false) return false;
    if (verifiedOnly) return p.status === 'verified';
    return p.status !== 'superseded';
  });
}

/**
 * Generates a compact, low-bandwidth plain-text directory list (.txt)
 * safe for 2G networks, SMS snippets, and offline printing.
 * Unverified review-queue reports are strictly excluded from confirmed entries.
 */
export function buildLowBandwidthTextExport(
  points = [],
  {
    sources = OFFICIAL_SOURCES,
    referenceDateTime = DIRECTORY_META.referenceDateTime,
    verifiedOnly = true,
  } = {},
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const rows = getExportableOfficialPoints(points, { verifiedOnly });
  const lines = [
    `${DIRECTORY_META.title} (Low-Bandwidth List)`,
    `Generated reference: ${referenceDateTime}`,
    `Scope: ${verifiedOnly ? 'Confirmed official notices only' : 'Active official records (superseded excluded)'}`,
    'IMPORTANT: Unverified review-queue reports are NOT included as confirmed availability.',
    'NOTE: Sample records are illustrative framework entries. Verify locally via SACHET / SDMA.',
    '---',
  ];

  if (rows.length === 0) {
    lines.push('No matching official records for this filter.');
  }

  for (const p of rows) {
    const statusLabel = POINT_STATUS_META[p.status]?.label || p.status;
    const typeLabel = SERVICE_TYPE_LABELS[p.serviceType] || p.serviceType;
    const timing = analyzeTimingChanges(p);
    const urls = (p.sourceIds || [])
      .map((id) => safeOfficialUrl(sourceMap.get(id)?.url || ''))
      .filter(Boolean)
      .join(', ');

    lines.push(`[${statusLabel}] ${p.name}`);
    lines.push(`  Type: ${typeLabel} | Jurisdiction: ${p.jurisdiction}`);
    lines.push(`  Provider: ${p.provider?.name || 'Not published'}`);
    lines.push(`  Window: ${timing.activeWindow}${timing.hasTimingChange ? ' (TIMING CHANGED)' : ''}`);
    lines.push(`  Access: step-free=${p.accessibility?.stepFree || 'unknown'}, priority-queue=${p.accessibility?.priorityQueue || 'unknown'}`);
    lines.push(`  Eligibility: ${p.eligibility?.summary || 'Verify locally'}`);
    lines.push(`  Last confirmed: ${p.lastConfirmedAt || 'Unavailable'}`);
    if (urls) lines.push(`  Sources: ${urls}`);
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Generates an RFC 4180 CSV export neutralized against spreadsheet formula injection.
 */
export function buildLowBandwidthCsvExport(
  points = [],
  { sources = OFFICIAL_SOURCES, verifiedOnly = true } = {},
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const rows = getExportableOfficialPoints(points, { verifiedOnly });
  const headers = [
    'id',
    'name',
    'service_type',
    'status',
    'jurisdiction',
    'provider',
    'service_window',
    'timing_changed',
    'step_free',
    'priority_queue',
    'id_required',
    'eligibility',
    'last_confirmed_utc',
    'official_source_urls',
    'data_kind',
  ];

  const lines = [headers.join(',')];
  for (const p of rows) {
    const urls = (p.sourceIds || [])
      .map((id) => safeOfficialUrl(sourceMap.get(id)?.url || ''))
      .filter(Boolean)
      .join(' | ');
    const cols = [
      p.id,
      p.name,
      SERVICE_TYPE_LABELS[p.serviceType] || p.serviceType,
      p.status,
      p.jurisdiction,
      p.provider?.name || '',
      p.serviceWindow?.display || '',
      analyzeTimingChanges(p).hasTimingChange ? 'yes' : 'no',
      p.accessibility?.stepFree || 'unknown',
      p.accessibility?.priorityQueue || 'unknown',
      p.eligibility?.idRequired || 'unknown',
      p.eligibility?.summary || '',
      p.lastConfirmedAt || '',
      urls,
      p.dataKind,
    ];
    lines.push(cols.map(escapeCsvCell).join(','));
  }

  return lines.join('\n') + '\n';
}

/**
 * Generates a compact JSON export with explicit provenance & exclusion metadata.
 */
export function buildLowBandwidthJsonExport(
  points = [],
  {
    sources = OFFICIAL_SOURCES,
    referenceDateTime = DIRECTORY_META.referenceDateTime,
    verifiedOnly = true,
  } = {},
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const rows = getExportableOfficialPoints(points, { verifiedOnly });
  return JSON.stringify(
    {
      directory: DIRECTORY_META.title,
      generatedReferenceUtc: referenceDateTime,
      scope: verifiedOnly ? 'confirmed_official_only' : 'active_official_records',
      unverifiedReportsExcluded: true,
      disclaimer:
        'Illustrative framework records only. Verify live food and drinking-water availability via official SDMA/SACHET notices.',
      records: rows.map((p) => ({
        id: p.id,
        name: p.name,
        serviceType: p.serviceType,
        status: p.status,
        jurisdiction: p.jurisdiction,
        provider: p.provider?.name || '',
        serviceWindow: p.serviceWindow?.display || '',
        timingChanged: analyzeTimingChanges(p).hasTimingChange,
        stepFree: p.accessibility?.stepFree || 'unknown',
        priorityQueue: p.accessibility?.priorityQueue || 'unknown',
        idRequired: p.eligibility?.idRequired || 'unknown',
        lastConfirmedAt: p.lastConfirmedAt || null,
        officialSources: (p.sourceIds || [])
          .map((id) => {
            const s = sourceMap.get(id);
            return s
              ? {
                  title: s.title,
                  url: safeOfficialUrl(s.url),
                  jurisdiction: s.jurisdiction,
                  lastVerifiedAt: s.lastVerifiedAt,
                }
              : null;
          })
          .filter(Boolean),
        dataKind: p.dataKind,
      })),
    },
    null,
    2,
  );
}
