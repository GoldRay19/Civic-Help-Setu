import { logDiagnostic } from '../utils/diagnostics.js';

export const DEFAULT_FRESHNESS_POLICY = Object.freeze({
  freshMaxDays: 30,
  agingMaxDays: 90
});

export const MAX_FRESHNESS_THRESHOLD_DAYS = 3650;

export const FRESHNESS_STATUSES = Object.freeze({
  FRESH: Object.freeze({
    id: 'FRESH',
    label: 'Recently reviewed',
    isOverdue: false,
    isInaccurate: false,
    description: 'Reviewed within the configured freshness window.'
  }),
  DUE_SOON: Object.freeze({
    id: 'DUE_SOON',
    label: 'Review due soon',
    isOverdue: false,
    isInaccurate: false,
    description: 'Approaching the scheduled review threshold.'
  }),
  OVERDUE_REVIEW: Object.freeze({
    id: 'OVERDUE_REVIEW',
    label: 'Review overdue',
    isOverdue: true,
    isInaccurate: false,
    description: 'Scheduled review window has passed; this does not mean the guidance is confirmed inaccurate.'
  }),
  CONFIRMED_INACCURATE: Object.freeze({
    id: 'CONFIRMED_INACCURATE',
    label: 'Confirmed inaccuracy',
    isOverdue: false,
    isInaccurate: true,
    description: 'Maintainers confirmed an inaccuracy in this record; check the official source.'
  }),
  MISSING_DATE: Object.freeze({
    id: 'MISSING_DATE',
    label: 'Review date not recorded',
    isOverdue: false,
    isInaccurate: false,
    description: 'No valid review date is recorded for this entry.'
  }),
  UNAVAILABLE: Object.freeze({
    id: 'UNAVAILABLE',
    label: 'Freshness status unavailable',
    isOverdue: false,
    isInaccurate: false,
    description: 'Freshness could not be calculated from the provided data. Check the official source directly.'
  })
});

const MS_PER_DAY = 86_400_000;
const MAX_DATE_STRING_LENGTH = 64;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):(\d{2}))?$/i;

function isValidCalendarDate(year, month, day) {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Parses a strict YYYY-MM-DD string, ISO-8601 datetime string, or Date object
 * into a UTC midnight epoch (ms) so boundary comparisons are deterministic
 * across local timezones. Rejects non-ISO strings, impossible calendar dates,
 * and out-of-range times/offsets.
 */
export function parseUtcDateOnly(input) {
  if (!input) return null;
  if (input instanceof Date) {
    const time = input.getTime();
    if (!Number.isFinite(time)) return null;
    return Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate());
  }
  if (typeof input !== 'string') return null;

  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_DATE_STRING_LENGTH) return null;

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) return null;
    return Date.UTC(year, month - 1, day);
  }

  const isoMatch = ISO_DATETIME_PATTERN.exec(trimmed);
  if (!isoMatch) return null;

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const hour = Number(isoMatch[4]);
  const minute = Number(isoMatch[5]);
  const second = isoMatch[6] !== undefined ? Number(isoMatch[6]) : 0;
  const tzToken = isoMatch[8];
  const tzHour = isoMatch[10] !== undefined ? Number(isoMatch[10]) : 0;
  const tzMinute = isoMatch[11] !== undefined ? Number(isoMatch[11]) : 0;

  if (!isValidCalendarDate(year, month, day)) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (tzHour > 23 || tzMinute > 59) return null;

  // Treat timestamps without an explicit timezone designator as UTC for determinism.
  const normalizedIso = trimmed.replace(' ', 'T') + (tzToken ? '' : 'Z');
  const parsed = new Date(normalizedIso);
  if (!Number.isFinite(parsed.getTime())) return null;
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
}

export function formatUtcDateIso(utcMs) {
  if (typeof utcMs !== 'number' || !Number.isFinite(utcMs)) return null;
  return new Date(utcMs).toISOString().slice(0, 10);
}

function isValidThreshold(value) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_FRESHNESS_THRESHOLD_DAYS
  );
}

/**
 * Validates and normalizes a freshness policy override, falling back to
 * DEFAULT_FRESHNESS_POLICY when values are missing, invalid, or inverted.
 */
export function normalizeFreshnessPolicy(rawPolicy) {
  if (rawPolicy === undefined || rawPolicy === null) {
    return {
      policy: DEFAULT_FRESHNESS_POLICY,
      usedFallbackPolicy: false,
      policyWarning: null
    };
  }

  if (typeof rawPolicy !== 'object' || Array.isArray(rawPolicy)) {
    return {
      policy: DEFAULT_FRESHNESS_POLICY,
      usedFallbackPolicy: true,
      policyWarning: 'Configured review threshold was invalid; using default 30/90-day thresholds.'
    };
  }

  const freshCandidate =
    rawPolicy.freshMaxDays === undefined ? DEFAULT_FRESHNESS_POLICY.freshMaxDays : rawPolicy.freshMaxDays;
  const agingCandidate =
    rawPolicy.agingMaxDays === undefined ? DEFAULT_FRESHNESS_POLICY.agingMaxDays : rawPolicy.agingMaxDays;

  if (
    !isValidThreshold(freshCandidate) ||
    !isValidThreshold(agingCandidate) ||
    agingCandidate < freshCandidate
  ) {
    return {
      policy: DEFAULT_FRESHNESS_POLICY,
      usedFallbackPolicy: true,
      policyWarning: 'Configured review threshold was invalid; using default 30/90-day thresholds.'
    };
  }

  return {
    policy: Object.freeze({
      freshMaxDays: freshCandidate,
      agingMaxDays: agingCandidate
    }),
    usedFallbackPolicy: false,
    policyWarning: null
  };
}

function collectReviewDateCandidates(service) {
  const candidates = [];
  const fields = ['lastReviewedAt', 'reviewDate', 'lastVerified'];

  for (const field of fields) {
    const value = service[field];
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && !value.trim()) continue;
    candidates.push({ value, sourceField: field });
  }

  if (Array.isArray(service.officialSources)) {
    for (const src of service.officialSources) {
      if (!src || typeof src !== 'object') continue;
      const value = src.lastVerified;
      if (value === undefined || value === null) continue;
      if (typeof value === 'string' && !value.trim()) continue;
      candidates.push({ value, sourceField: 'officialSources[].lastVerified' });
    }
  }

  return candidates;
}

/**
 * Resolves recorded review-date metadata without mutating the service or
 * exposing raw invalid input values.
 */
export function resolveReviewDateMetadata(service, options = {}) {
  if (!service || typeof service !== 'object' || Array.isArray(service)) {
    return {
      lastReviewedDate: null,
      reviewedMs: null,
      sourceField: null,
      metadataIssue: 'missing_service',
      ignoredInvalidDateCount: 0,
      ignoredFutureDateCount: 0
    };
  }

  const nowMs = typeof options?.nowMs === 'number' && Number.isFinite(options.nowMs)
    ? options.nowMs
    : null;
  const candidates = collectReviewDateCandidates(service);

  let latestMs = null;
  let sourceField = null;
  let ignoredInvalidDateCount = 0;
  let ignoredFutureDateCount = 0;

  for (const candidate of candidates) {
    const utcMs = parseUtcDateOnly(candidate.value);
    if (utcMs === null) {
      ignoredInvalidDateCount += 1;
      continue;
    }
    if (nowMs !== null && utcMs > nowMs) {
      ignoredFutureDateCount += 1;
      continue;
    }
    if (latestMs === null || utcMs > latestMs) {
      latestMs = utcMs;
      sourceField = candidate.sourceField;
    }
  }

  const lastReviewedDate = latestMs !== null ? formatUtcDateIso(latestMs) : null;
  let metadataIssue = null;

  if (lastReviewedDate === null) {
    if (ignoredFutureDateCount > 0) metadataIssue = 'future_date';
    else if (ignoredInvalidDateCount > 0) metadataIssue = 'invalid_date';
    else metadataIssue = 'missing_date';
  } else if (ignoredFutureDateCount > 0) {
    metadataIssue = 'future_date_ignored';
  } else if (ignoredInvalidDateCount > 0) {
    metadataIssue = 'invalid_date_ignored';
  }

  return {
    lastReviewedDate,
    reviewedMs: latestMs,
    sourceField,
    metadataIssue,
    ignoredInvalidDateCount,
    ignoredFutureDateCount
  };
}

/**
 * Reads recorded review metadata without mutating the service or
 * inventing a review date on page visits.
 */
export function resolveRecordedReviewDate(service, options = {}) {
  const safeOptions = options && typeof options === 'object' ? options : {};
  const nowMs = safeOptions.now !== undefined && safeOptions.now !== null
    ? parseUtcDateOnly(safeOptions.now)
    : null;
  return resolveReviewDateMetadata(service, { nowMs }).lastReviewedDate;
}

/**
 * Returns fixed, privacy-safe copy describing any validation or failure state.
 * Never includes raw field values, URLs, or exception messages.
 */
export function describeFreshnessMetadataIssue(evaluation) {
  if (!evaluation || typeof evaluation !== 'object') return null;

  switch (evaluation.metadataIssue) {
    case 'invalid_clock':
      return 'Could not compare the review date because the reference date was invalid.';
    case 'evaluation_failed':
      return 'Could not read review metadata for this service. Check the official source directly.';
    case 'future_date':
      return 'Recorded review date was in the future and was ignored because it cannot prove past review.';
    case 'invalid_date':
      return 'Recorded review date was invalid and was ignored.';
    case 'future_date_ignored':
      return evaluation.ignoredFutureDateCount === 1
        ? '1 future-dated review entry was ignored; showing the latest valid past review date.'
        : `${evaluation.ignoredFutureDateCount} future-dated review entries were ignored; showing the latest valid past review date.`;
    case 'invalid_date_ignored':
      return evaluation.ignoredInvalidDateCount === 1
        ? '1 invalid review entry was ignored; showing the latest valid review date.'
        : `${evaluation.ignoredInvalidDateCount} invalid review entries were ignored; showing the latest valid review date.`;
    case 'missing_date':
    case 'missing_service':
      return 'No recorded review date is available for this guide.';
    default:
      return null;
  }
}

function buildUnavailableEvaluation({
  lastReviewedDate = null,
  sourceField = null,
  policy = DEFAULT_FRESHNESS_POLICY,
  usedFallbackPolicy = false,
  policyWarning = null,
  metadataIssue = 'evaluation_failed'
} = {}) {
  return {
    status: FRESHNESS_STATUSES.UNAVAILABLE,
    lastReviewedDate,
    ageDays: null,
    policy,
    sourceField,
    metadataIssue,
    ignoredInvalidDateCount: 0,
    ignoredFutureDateCount: 0,
    usedFallbackPolicy,
    policyWarning,
    evaluationError: true
  };
}

export function evaluateContentFreshness(service, options = {}) {
  try {
    const safeOptions = options && typeof options === 'object' ? options : {};
    const { policy, usedFallbackPolicy, policyWarning } = normalizeFreshnessPolicy(safeOptions.policy);

    const hasExplicitNow = safeOptions.now !== undefined && safeOptions.now !== null;
    const nowMs = parseUtcDateOnly(hasExplicitNow ? safeOptions.now : new Date());

    if (nowMs === null) {
      const metadata = resolveReviewDateMetadata(service, { nowMs: null });
      return buildUnavailableEvaluation({
        lastReviewedDate: metadata.lastReviewedDate,
        sourceField: metadata.sourceField,
        policy,
        usedFallbackPolicy,
        policyWarning,
        metadataIssue: 'invalid_clock'
      });
    }

    const metadata = resolveReviewDateMetadata(service, { nowMs });
    const ageDays = metadata.reviewedMs !== null
      ? Math.floor((nowMs - metadata.reviewedMs) / MS_PER_DAY)
      : null;

    const baseResult = {
      lastReviewedDate: metadata.lastReviewedDate,
      ageDays,
      policy,
      sourceField: metadata.sourceField,
      metadataIssue: metadata.metadataIssue,
      ignoredInvalidDateCount: metadata.ignoredInvalidDateCount,
      ignoredFutureDateCount: metadata.ignoredFutureDateCount,
      usedFallbackPolicy,
      policyWarning,
      evaluationError: false
    };

    const isConfirmedInaccurate =
      service !== null &&
      typeof service === 'object' &&
      !Array.isArray(service) &&
      (service.confirmedInaccurate === true || service.accuracyStatus === 'confirmed_inaccurate');

    if (isConfirmedInaccurate) {
      return {
        ...baseResult,
        status: FRESHNESS_STATUSES.CONFIRMED_INACCURATE
      };
    }

    // Missing, invalid, or future-dated review metadata is never treated as fresh.
    if (metadata.reviewedMs === null || ageDays === null || ageDays < 0) {
      return {
        ...baseResult,
        lastReviewedDate: null,
        ageDays: null,
        status: FRESHNESS_STATUSES.MISSING_DATE
      };
    }

    if (ageDays <= policy.freshMaxDays) {
      return {
        ...baseResult,
        status: FRESHNESS_STATUSES.FRESH
      };
    }

    if (ageDays <= policy.agingMaxDays) {
      return {
        ...baseResult,
        status: FRESHNESS_STATUSES.DUE_SOON
      };
    }

    return {
      ...baseResult,
      status: FRESHNESS_STATUSES.OVERDUE_REVIEW
    };
  } catch (err) {
    logDiagnostic('Failed to evaluate content freshness', err);
    return buildUnavailableEvaluation({ metadataIssue: 'evaluation_failed' });
  }
}
