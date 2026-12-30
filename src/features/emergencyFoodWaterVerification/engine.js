/**
 * Pure domain logic for the Emergency Food and Drinking-Water Distribution
 * Verification Directory (#8040).
 *
 * Guarantees:
 * - Unverified review-queue reports (including `reopened_claim`) are NEVER
 *   promoted to confirmed availability.
 * - Conflicting official notices and opposing reports visibly downgrade
 *   effective availability to caution/conflict status.
 * - Changed timings remain traceable with previous window, updated window, and
 *   timestamp.
 * - Low-bandwidth CSV/TXT/JSON exports contain zero scripts, images, or raw PII
 *   and neutralize CSV spreadsheet formula injection.
 */

import {
  DEPARTMENTS,
  DIRECTORY_META,
  OFFICIAL_SOURCES,
  QUEUE_STATUS_META,
  RECORD_STATUS_META,
  REPORT_TYPE_LABELS,
  SERVICE_TYPE_LABELS,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceId,
  redactUserText,
  safeDownloadFilename,
  safeOfficialUrl,
} from './privacy.js';
import {
  ALLOWED_QUEUE_STATUSES,
  isValidIsoDate,
  isValidIsoTimestamp,
} from './schema.js';

const MS_PER_HOUR = 3600000;
const MS_PER_DAY = 86400000;

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function parseTimestamp(isoTimestamp) {
  if (!isValidIsoTimestamp(isoTimestamp)) return null;
  const ms = Date.parse(isoTimestamp);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Deterministic non-cryptographic checksum (FNV-1a 32-bit hex) for local draft
 * and low-bandwidth export integrity tags.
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
 * Estimates UTF-8 byte length cleanly across browser, jsdom, and Node runtimes.
 */
export function getByteLength(text = '') {
  const str = String(text);
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

/**
 * Evaluates freshness of an official source reference (day-level SLA).
 */
export function evaluateSourceFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    staleAfterDays = DIRECTORY_META.policyStaleAfterDays,
  } = {},
) {
  const refMs = parseUtcDate(referenceDate);
  const dateMs = parseUtcDate(isoDate);
  if (refMs === null || dateMs === null) {
    return {
      state: 'unknown',
      ageDays: null,
      label: 'Verification date unavailable',
      lastVerifiedAt: '',
    };
  }
  const ageDays = Math.max(0, Math.round((refMs - dateMs) / MS_PER_DAY));
  const agingAfterDays = Math.floor(staleAfterDays / 2);
  if (ageDays > staleAfterDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d ago — older than ${staleAfterDays}d SLA)`,
      lastVerifiedAt: isoDate,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: 'aging',
      ageDays,
      label: `Aging (${ageDays}d ago — review due soon)`,
      lastVerifiedAt: isoDate,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Verified today' : `Fresh (${ageDays}d ago)`,
    lastVerifiedAt: isoDate,
  };
}

/**
 * Evaluates freshness of an emergency distribution point (hour-level SLA).
 */
export function evaluatePointFreshness(
  isoTimestamp,
  {
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    agingAfterHours = DIRECTORY_META.pointAgingAfterHours,
    staleAfterHours = DIRECTORY_META.pointStaleAfterHours,
  } = {},
) {
  const refMs = parseTimestamp(referenceTimestamp);
  const tsMs = parseTimestamp(isoTimestamp);

  if (refMs === null || tsMs === null) {
    return {
      state: 'unknown',
      ageHours: null,
      label: 'Confirmation time unavailable — verify officially',
      lastConfirmedAt: '',
    };
  }

  const ageHours = Math.max(0, Math.round(((refMs - tsMs) / MS_PER_HOUR) * 10) / 10);
  if (ageHours > staleAfterHours) {
    const approxDays = Math.floor(ageHours / 24);
    return {
      state: 'stale',
      ageHours,
      label: `Stale (${ageHours}h / ~${approxDays}d ago — older than ${staleAfterHours}h window)`,
      lastConfirmedAt: isoTimestamp,
    };
  }
  if (ageHours > agingAfterHours) {
    return {
      state: 'aging',
      ageHours,
      label: `Aging (${ageHours}h ago — re-check before travel)`,
      lastConfirmedAt: isoTimestamp,
    };
  }
  const rounded = ageHours < 1 ? '<1h ago' : `${ageHours}h ago`;
  return {
    state: 'fresh',
    ageHours,
    label: `Confirmed ${rounded}`,
    lastConfirmedAt: isoTimestamp,
  };
}

/**
 * Combines distribution-point freshness with linked official source freshness.
 */
export function getPointFreshness(
  point,
  {
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const pointFreshness = evaluatePointFreshness(point?.lastConfirmedAt, {
    referenceTimestamp,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSourceTitles = [];

  for (const sid of point?.sourceIds || []) {
    const src = sourceMap.get(sid);
    if (!src) continue;
    const sf = evaluateSourceFreshness(src.lastVerifiedAt, {
      referenceDate,
      staleAfterDays: src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') {
      staleSourceTitles.push(src.title);
    }
  }

  return {
    ...pointFreshness,
    staleSourceCount: staleSourceTitles.length,
    staleSourceTitles,
    needsAttention:
      pointFreshness.state === 'stale' ||
      pointFreshness.state === 'unknown' ||
      staleSourceTitles.length > 0 ||
      ['conflicting', 'incomplete', 'unavailable', 'superseded'].includes(point?.status),
  };
}

/**
 * Inspects official schedule-change history for a distribution point.
 */
export function inspectScheduleChanges(point) {
  const changes = Array.isArray(point?.scheduleChanges)
    ? [...point.scheduleChanges].filter((c) => c && c.previousWindow && c.updatedWindow)
    : [];
  changes.sort((a, b) => (parseTimestamp(b.changedAt) ?? 0) - (parseTimestamp(a.changedAt) ?? 0));
  return {
    hasChangedTiming: changes.length > 0,
    changeCount: changes.length,
    latestChange: changes[0] || null,
    changes,
  };
}

const DISRUPTION_REPORT_TYPES = new Set([
  'closed',
  'inaccessible',
  'timing_changed',
  'water_depleted',
  'provider_mismatch',
]);

/**
 * Inspects unverified review-queue reports linked to a single distribution point.
 * Dismissed items remain in history but do not raise active conflict flags.
 */
export function inspectPointReports(pointId, reports = []) {
  const linked = reports.filter((r) => r && r.pointId === pointId);
  const active = linked.filter((r) => r.queueStatus !== 'dismissed');
  const activeDisruptions = active.filter((r) => DISRUPTION_REPORT_TYPES.has(r.reportType));
  const activeReopenedClaims = active.filter((r) => r.reportType === 'reopened_claim');
  const activeTimingReports = active.filter((r) => r.reportType === 'timing_changed');
  const hasOpposingReports = activeDisruptions.length > 0 && activeReopenedClaims.length > 0;

  return {
    totalCount: linked.length,
    activeCount: active.length,
    activeDisruptionCount: activeDisruptions.length,
    activeReopenedClaimCount: activeReopenedClaims.length,
    activeTimingReportCount: activeTimingReports.length,
    hasUnverifiedWarning: activeDisruptions.length > 0,
    hasUnverifiedTimingReport: activeTimingReports.length > 0,
    hasOpposingReports,
    activeReports: active,
  };
}

/**
 * Hard safety invariant: resolves the effective public availability view of a
 * distribution point while guaranteeing unverified review-queue reports NEVER
 * appear as confirmed availability.
 */
export function resolvePublicAvailability(
  point,
  reports = [],
  {
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const freshness = getPointFreshness(point, {
    sources,
    referenceTimestamp,
    referenceDate,
  });
  const reportInfo = inspectPointReports(point?.id, reports);
  const scheduleInfo = inspectScheduleChanges(point);
  const officialStatusMeta = RECORD_STATUS_META[point?.status] || RECORD_STATUS_META.incomplete;
  const reasons = [];

  if (point?.status !== 'verified') {
    reasons.push(`Official status is "${officialStatusMeta.label}".`);
  }
  if (freshness.state === 'stale') {
    reasons.push(`Last confirmation is stale (${freshness.ageHours}h ago).`);
  } else if (freshness.state === 'unknown') {
    reasons.push('Last confirmation timestamp is missing or invalid.');
  }
  if (freshness.staleSourceCount > 0) {
    reasons.push(`${freshness.staleSourceCount} linked official source(s) are stale.`);
  }
  if (reportInfo.hasOpposingReports) {
    reasons.push(
      `Conflicting unverified reports in Review Queue (${reportInfo.activeDisruptionCount} disruption vs ${reportInfo.activeReopenedClaimCount} reopened claim).`,
    );
  } else if (reportInfo.hasUnverifiedWarning) {
    reasons.push(
      `${reportInfo.activeDisruptionCount} unverified report(s) under review flag closure, barrier, or timing issues.`,
    );
  }
  if (reportInfo.activeReopenedClaimCount > 0 && point?.status !== 'verified') {
    reasons.push(
      'Unverified "reopened" report is NOT treated as confirmed availability without an official notice.',
    );
  }

  const confirmedAvailable =
    point?.status === 'verified' &&
    (freshness.state === 'fresh' || freshness.state === 'aging') &&
    freshness.staleSourceCount === 0 &&
    !reportInfo.hasUnverifiedWarning;

  let effectiveBadge = officialStatusMeta.label;
  let effectiveTone = officialStatusMeta.tone;
  if (!confirmedAvailable && point?.status === 'verified') {
    if (reportInfo.hasOpposingReports) {
      effectiveBadge = 'Conflicting unverified reports — verify before travel';
      effectiveTone = 'danger';
    } else if (reportInfo.hasUnverifiedWarning) {
      effectiveBadge = 'Under review — unverified issue reported';
      effectiveTone = 'warning';
    } else if (freshness.state === 'stale' || freshness.state === 'unknown') {
      effectiveBadge = 'Stale confirmation — re-verify officially';
      effectiveTone = 'warning';
    } else if (freshness.staleSourceCount > 0) {
      effectiveBadge = 'Stale official source — verify directly';
      effectiveTone = 'warning';
    }
  }

  return {
    confirmedAvailable,
    effectiveBadge,
    effectiveTone,
    reasons,
    freshness,
    reportInfo,
    scheduleInfo,
    unverifiedReportsNeverPromoted: true,
  };
}

/**
 * Validates a local triage status transition in the Review Queue.
 * Explicitly blocks promoting any unverified citizen report to "verified" or
 * "confirmed_open".
 */
export function validateQueueTransition(nextStatus) {
  if (['verified', 'confirmed_open', 'confirmed'].includes(String(nextStatus || '').toLowerCase())) {
    return {
      allowed: false,
      reason:
        'Unverified review-queue reports can never be promoted directly to confirmed availability. Publish an official source update instead.',
    };
  }
  if (!ALLOWED_QUEUE_STATUSES.includes(nextStatus)) {
    return {
      allowed: false,
      reason: `Unsupported queue status: ${String(nextStatus || '')}.`,
    };
  }
  return { allowed: true, reason: '' };
}

/**
 * Filters distribution points across text query, jurisdiction, service type,
 * status, freshness, changed timings, conflict warnings, and accessibility needs.
 */
export function filterPoints(
  points = [],
  filters = {},
  reports = [],
  {
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const serviceType = filters.serviceType || 'all';
  const stateId = filters.stateId || 'all';
  const districtId = filters.districtId || 'all';
  const status = filters.status || 'all';
  const freshnessFilter = filters.freshness || 'all';
  const requireStepFree = Boolean(filters.requireStepFree);
  const requirePriorityQueue = Boolean(filters.requirePriorityQueue);
  const requireNoId = Boolean(filters.requireNoId);
  const onlyChangedTimings = Boolean(filters.onlyChangedTimings);
  const onlyFlaggedConflicts = Boolean(filters.onlyFlaggedConflicts);
  const onlyConfirmedAvailable = Boolean(filters.onlyConfirmedAvailable);
  const hideSuperseded = Boolean(filters.hideSuperseded);

  return points.filter((pt) => {
    if (hideSuperseded && pt.status === 'superseded') return false;
    if (serviceType !== 'all' && pt.serviceType !== serviceType) return false;
    if (stateId !== 'all' && pt.stateId !== stateId) return false;
    if (districtId !== 'all' && pt.districtId !== districtId) return false;
    if (status !== 'all' && pt.status !== status) return false;
    if (requireStepFree && pt.accessibility?.stepFreeAccess !== 'yes') return false;
    if (requirePriorityQueue && pt.accessibility?.priorityQueue !== 'yes') return false;
    if (requireNoId && pt.eligibility?.idRequired !== 'no') return false;

    const availability = resolvePublicAvailability(pt, reports, {
      sources,
      referenceTimestamp,
      referenceDate,
    });

    if (onlyConfirmedAvailable && !availability.confirmedAvailable) return false;
    if (
      onlyChangedTimings &&
      !availability.scheduleInfo.hasChangedTiming &&
      !availability.reportInfo.hasUnverifiedTimingReport
    ) {
      return false;
    }
    if (
      onlyFlaggedConflicts &&
      pt.status !== 'conflicting' &&
      !availability.reportInfo.hasUnverifiedWarning &&
      !availability.reportInfo.hasOpposingReports
    ) {
      return false;
    }

    if (freshnessFilter !== 'all') {
      if (freshnessFilter === 'needs_attention' && !availability.freshness.needsAttention) return false;
      if (freshnessFilter === 'fresh' && availability.freshness.state !== 'fresh') return false;
      if (
        freshnessFilter === 'stale' &&
        availability.freshness.state !== 'stale' &&
        availability.freshness.state !== 'unknown'
      ) {
        return false;
      }
    }

    if (query) {
      const haystack = [
        pt.name,
        pt.providerName,
        pt.providerType,
        pt.wardLabel,
        pt.jurisdiction,
        SERVICE_TYPE_LABELS[pt.serviceType] || '',
        pt.serviceWindow,
        pt.accessibility?.notes,
        pt.eligibility?.summary,
        pt.waterSafety?.qualityCheckStatus,
        pt.conflictSummary,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Deterministic sorting prioritising confirmed available points first, then
 * flagged/conflicting notices, stale, unavailable, and superseded sites.
 */
export function sortPoints(
  points = [],
  sortBy = 'availability_priority',
  reports = [],
  {
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const rank = {
    verified: 1,
    conflicting: 2,
    incomplete: 3,
    stale: 4,
    unavailable: 5,
    superseded: 6,
  };
  const copy = [...points];
  copy.sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'recent_confirmation') {
      return (parseTimestamp(b.lastConfirmedAt) ?? -1) - (parseTimestamp(a.lastConfirmedAt) ?? -1) || a.name.localeCompare(b.name);
    }
    if (sortBy === 'changed_timings_first') {
      const ca = inspectScheduleChanges(a).hasChangedTiming ? 0 : 1;
      const cb = inspectScheduleChanges(b).hasChangedTiming ? 0 : 1;
      return ca - cb || a.name.localeCompare(b.name);
    }
    const aa = resolvePublicAvailability(a, reports, { sources, referenceTimestamp, referenceDate });
    const bb = resolvePublicAvailability(b, reports, { sources, referenceTimestamp, referenceDate });
    if (aa.confirmedAvailable !== bb.confirmedAvailable) {
      return aa.confirmedAvailable ? -1 : 1;
    }
    const ra = rank[a.status] ?? 9;
    const rb = rank[b.status] ?? 9;
    return ra - rb || a.name.localeCompare(b.name);
  });
  return copy;
}

/**
 * Resolves responsible state, district, and department authority plus official links.
 */
export function resolveAuthority({
  stateId = 'odisha',
  districtId = '',
  departmentId = 'ddma-revenue',
  states = STATE_PROFILES,
  departments = DEPARTMENTS,
  sources = OFFICIAL_SOURCES,
} = {}) {
  const state = states.find((s) => s.id === stateId) || states[0];
  const district = state.districts.find((d) => d.id === districtId) || state.districts[0];
  const department = departments.find((d) => d.id === departmentId) || departments[0];

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const ids = new Set([state.sdmaSourceId, 'sachet-ndma', 'ndma-main', 'cpgrams-main']);
  if (department.id === 'civil-supplies') ids.add('nfsa-gov');
  if (department.id === 'water-utility') ids.add('jalshakti-jjm');
  if (department.id === 'lsgd-municipal') {
    ids.add('fssai-main');
    ids.add('depwd-accessibility');
  }

  const officialLinks = [...ids].map((id) => sourceMap.get(id)).filter(Boolean);
  return { state, district, department, officialLinks };
}

/**
 * Dataset-level audit summary for UI cards and verification tests.
 */
export function buildDatasetAudit(
  points = [],
  reports = [],
  sources = OFFICIAL_SOURCES,
  {
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  let confirmedAvailableCount = 0;
  let flaggedConflictCount = 0;
  let changedTimingCount = 0;
  let staleOrUnknownPointCount = 0;
  let unavailableCount = 0;
  let staleSourceCount = 0;

  for (const pt of points) {
    const av = resolvePublicAvailability(pt, reports, {
      sources,
      referenceTimestamp,
      referenceDate,
    });
    if (av.confirmedAvailable) confirmedAvailableCount += 1;
    if (
      pt.status === 'conflicting' ||
      av.reportInfo.hasOpposingReports ||
      av.reportInfo.hasUnverifiedWarning
    ) {
      flaggedConflictCount += 1;
    }
    if (av.scheduleInfo.hasChangedTiming) changedTimingCount += 1;
    if (av.freshness.state === 'stale' || av.freshness.state === 'unknown') {
      staleOrUnknownPointCount += 1;
    }
    if (pt.status === 'unavailable') unavailableCount += 1;
  }

  for (const src of sources) {
    const sf = evaluateSourceFreshness(src.lastVerifiedAt, {
      referenceDate,
      staleAfterDays: src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') staleSourceCount += 1;
  }

  const activeQueueCount = reports.filter((r) => r.queueStatus !== 'dismissed').length;

  return {
    totalPoints: points.length,
    totalSources: sources.length,
    confirmedAvailableCount,
    flaggedConflictCount,
    changedTimingCount,
    staleOrUnknownPointCount,
    unavailableCount,
    staleSourceCount,
    activeQueueCount,
    totalQueueCount: reports.length,
  };
}

/**
 * Builds a privacy-redacted local Review Queue report object.
 * Never claims submission to a government server or official verification.
 */
export function buildLocalReviewReport(draft = {}, point = null) {
  const observedDate = draft.observedDate || DIRECTORY_META.referenceDate;
  const observedTime = draft.observedTime || '11:30';
  const observedAt = `${observedDate}T${observedTime}:00+05:30`;

  const payload = {
    id: `rev-local-${fnv1aChecksum(`${draft.pointId}|${observedAt}|${draft.summary || ''}`)}`,
    pointId: point?.id || redactUserText(draft.pointId || '', { max: 80, multiline: false }),
    pointName: point?.name || 'Unspecified distribution point',
    reportType: draft.reportType || 'closed',
    queueStatus: 'pending_review',
    observedAt,
    summary: redactUserText(draft.summary || '', { max: 1000, multiline: true }),
    accessibilityImpact: redactUserText(draft.accessibilityImpact || '', {
      max: 400,
      multiline: true,
    }),
    evidenceUrl: safeOfficialUrl(draft.evidenceUrl || ''),
    referenceIdMasked: maskReferenceId(draft.referenceId || ''),
    dataKind: 'illustrative_demo',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    verifiedByAuthority: false,
  };

  return {
    ...payload,
    checksum: fnv1aChecksum(JSON.stringify(payload)),
  };
}

/**
 * Builds a concise plain-text printable brief for a single distribution point.
 */
export function buildPrintablePointBrief(
  point,
  reports = [],
  sources = OFFICIAL_SOURCES,
  {
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const av = resolvePublicAvailability(point, reports, {
    sources,
    referenceTimestamp,
    referenceDate,
  });
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const lines = [
    `Point: ${point.name}`,
    `Service: ${SERVICE_TYPE_LABELS[point.serviceType] || point.serviceType}`,
    `Provider: ${point.providerName} (${point.providerType})`,
    `Jurisdiction: ${point.jurisdiction} | Area: ${point.wardLabel}`,
    `Confirmed Available: ${av.confirmedAvailable ? 'YES (sample official notice)' : 'NO — verify before travel'}`,
    `Effective Status: ${av.effectiveBadge}`,
    `Service Window: ${point.serviceWindow}`,
    ...(av.scheduleInfo.latestChange
      ? [
          `Changed Timing: was "${av.scheduleInfo.latestChange.previousWindow}" -> now "${av.scheduleInfo.latestChange.updatedWindow}" (at ${av.scheduleInfo.latestChange.changedAt})`,
        ]
      : []),
    `Accessibility: step-free=${point.accessibility?.stepFreeAccess}, counter=${point.accessibility?.accessibleCounter}, priority queue=${point.accessibility?.priorityQueue}`,
    `Eligibility: ${point.eligibility?.summary}`,
    `Last Confirmation: ${point.lastConfirmedAt || 'Unavailable'} (${av.freshness.label})`,
    `Active Unverified Queue Reports: ${av.reportInfo.activeCount} (NEVER shown as confirmed availability)`,
    'Official Sources:',
    ...(point.sourceIds || []).map((id) => {
      const s = sourceMap.get(id);
      return s
        ? `- ${s.title} [${s.jurisdiction}, verified ${s.lastVerifiedAt}]: ${safeOfficialUrl(s.url)}`
        : `- ${id}`;
    }),
    `Notice: ${DIRECTORY_META.disclaimer}`,
  ];
  return lines.join('\n');
}

function selectExportPoints(points, reports, options) {
  if (!options?.confirmedOnly) return points;
  return points.filter(
    (pt) => resolvePublicAvailability(pt, reports, options).confirmedAvailable,
  );
}

/**
 * Generates a formula-injection-hardened, low-bandwidth CSV export.
 */
export function buildLowBandwidthCsv(
  points = [],
  reports = [],
  {
    confirmedOnly = false,
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const opts = { sources, referenceTimestamp, referenceDate };
  const selected = selectExportPoints(points, reports, { ...opts, confirmedOnly });
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const header = [
    'id',
    'name',
    'service_type',
    'provider',
    'jurisdiction',
    'service_window',
    'timing_changed',
    'accessibility_step_free',
    'eligibility',
    'confirmed_available',
    'effective_status',
    'last_confirmed_at',
    'active_unverified_reports',
    'primary_source_url',
    'data_kind',
  ];

  const rows = selected.map((pt) => {
    const av = resolvePublicAvailability(pt, reports, opts);
    const primarySource = (pt.sourceIds || []).map((id) => sourceMap.get(id)).find(Boolean);
    return [
      pt.id,
      pt.name,
      SERVICE_TYPE_LABELS[pt.serviceType] || pt.serviceType,
      pt.providerName,
      pt.jurisdiction,
      pt.serviceWindow,
      av.scheduleInfo.hasChangedTiming ? 'yes' : 'no',
      pt.accessibility?.stepFreeAccess || 'unknown',
      pt.eligibility?.summary || '',
      av.confirmedAvailable ? 'yes_sample' : 'no',
      av.effectiveBadge,
      pt.lastConfirmedAt || 'unavailable',
      String(av.reportInfo.activeCount),
      primarySource ? safeOfficialUrl(primarySource.url) : '',
      pt.dataKind,
    ].map(escapeCsvCell).join(',');
  });

  const content = [header.join(','), ...rows].join('\n');
  return {
    content,
    rowCount: selected.length,
    bytes: getByteLength(content),
    mimeType: 'text/csv;charset=utf-8',
    filename: safeDownloadFilename(
      `food-water-${confirmedOnly ? 'confirmed-only' : 'directory'}-${referenceDate}.csv`,
    ),
    checksum: fnv1aChecksum(content),
  };
}

/**
 * Generates an ultra-compact plain-text bulletin for low-bandwidth sharing or printing.
 */
export function buildLowBandwidthText(
  points = [],
  reports = [],
  {
    confirmedOnly = false,
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const opts = { sources, referenceTimestamp, referenceDate };
  const selected = selectExportPoints(points, reports, { ...opts, confirmedOnly });
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const lines = [
    'EMERGENCY FOOD & DRINKING-WATER DIRECTORY (LOW-BANDWIDTH TEXT)',
    `Scope: ${confirmedOnly ? 'Confirmed sample announcements only' : 'All filtered sample records (check warnings)'}`,
    `Generated reference: ${referenceTimestamp}`,
    `Disclaimer: ${DIRECTORY_META.disclaimer}`,
    `Official alert portal: https://sachet.ndma.gov.in/`,
    `Records included: ${selected.length}`,
    '---',
  ];

  if (selected.length === 0) {
    lines.push('No records match this export filter. Check SACHET / SDMA directly.');
  }

  selected.forEach((pt, idx) => {
    const av = resolvePublicAvailability(pt, reports, opts);
    const primarySource = (pt.sourceIds || []).map((id) => sourceMap.get(id)).find(Boolean);
    lines.push(
      `${idx + 1}. ${pt.name} [${SERVICE_TYPE_LABELS[pt.serviceType] || pt.serviceType}]`,
      `   Status: ${av.effectiveBadge} | Confirmed available: ${av.confirmedAvailable ? 'YES (sample)' : 'NO'}`,
      `   Provider: ${pt.providerName} | Jurisdiction: ${pt.jurisdiction}`,
      `   Window: ${pt.serviceWindow}`,
      ...(av.scheduleInfo.latestChange
        ? [`   Timing changed: prev="${av.scheduleInfo.latestChange.previousWindow}" -> updated="${av.scheduleInfo.latestChange.updatedWindow}"`]
        : []),
      `   Access: step-free=${pt.accessibility?.stepFreeAccess}, priority-queue=${pt.accessibility?.priorityQueue}`,
      `   Eligibility: ${pt.eligibility?.summary}`,
      `   Last confirmed: ${pt.lastConfirmedAt || 'unavailable'} (${av.freshness.label})`,
      ...(av.reportInfo.activeCount > 0
        ? [`   Review queue note: ${av.reportInfo.activeCount} unverified report(s) under review — NOT confirmed availability.`]
        : []),
      `   Source: ${primarySource ? `${safeOfficialUrl(primarySource.url)} (verified ${primarySource.lastVerifiedAt})` : 'unavailable'}`,
      '',
    );
  });

  if (!confirmedOnly && reports.length > 0) {
    const activeReports = reports.filter((r) => r.queueStatus !== 'dismissed');
    lines.push(
      `---`,
      `UNVERIFIED REVIEW QUEUE SUMMARY (${activeReports.length} active; NOT confirmed availability):`,
      ...activeReports.map(
        (r) =>
          `- [${QUEUE_STATUS_META[r.queueStatus]?.label || r.queueStatus}] ${r.pointName}: ${REPORT_TYPE_LABELS[r.reportType] || r.reportType} (${r.observedAt})`,
      ),
    );
  }

  const content = lines.join('\n');
  return {
    content,
    rowCount: selected.length,
    bytes: getByteLength(content),
    mimeType: 'text/plain;charset=utf-8',
    filename: safeDownloadFilename(
      `food-water-${confirmedOnly ? 'confirmed-only' : 'directory'}-${referenceDate}.txt`,
    ),
    checksum: fnv1aChecksum(content),
  };
}

/**
 * Generates a structured, privacy-safe JSON export with checksum and disclaimers.
 */
export function buildLowBandwidthJson(
  points = [],
  reports = [],
  {
    confirmedOnly = false,
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const opts = { sources, referenceTimestamp, referenceDate };
  const selected = selectExportPoints(points, reports, { ...opts, confirmedOnly });
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const body = {
    schema: 'chs.emergency_food_water_verification.v1',
    generatedAt: referenceTimestamp,
    confirmedOnly,
    unverifiedReportsExcludedFromConfirmedAvailability: true,
    disclaimer: DIRECTORY_META.disclaimer,
    points: selected.map((pt) => {
      const av = resolvePublicAvailability(pt, reports, opts);
      return {
        id: pt.id,
        name: pt.name,
        serviceType: pt.serviceType,
        providerName: pt.providerName,
        jurisdiction: pt.jurisdiction,
        serviceWindow: pt.serviceWindow,
        timingChanged: av.scheduleInfo.hasChangedTiming,
        latestScheduleChange: av.scheduleInfo.latestChange,
        accessibility: pt.accessibility,
        eligibility: pt.eligibility,
        lastConfirmedAt: pt.lastConfirmedAt || null,
        confirmedAvailable: av.confirmedAvailable,
        effectiveStatus: av.effectiveBadge,
        activeUnverifiedReports: av.reportInfo.activeCount,
        dataKind: pt.dataKind,
        sources: (pt.sourceIds || [])
          .map((id) => sourceMap.get(id))
          .filter(Boolean)
          .map((s) => ({
            title: s.title,
            jurisdiction: s.jurisdiction,
            lastVerifiedAt: s.lastVerifiedAt,
            url: safeOfficialUrl(s.url),
          })),
      };
    }),
  };

  const payloadText = JSON.stringify(body, null, 2);
  const checksum = fnv1aChecksum(payloadText);
  const content = JSON.stringify({ ...body, checksum }, null, 2);

  return {
    content,
    rowCount: selected.length,
    bytes: getByteLength(content),
    mimeType: 'application/json;charset=utf-8',
    filename: safeDownloadFilename(
      `food-water-${confirmedOnly ? 'confirmed-only' : 'directory'}-${referenceDate}.json`,
    ),
    checksum,
  };
}
