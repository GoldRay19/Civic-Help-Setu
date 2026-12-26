/**
 * @file engine.js
 * @description Core domain engine for the Government Industrial Estate Plot Allotment
 * and Infrastructure Service Disclosure Portal (#6218).
 *
 * Responsibilities:
 * - Timezone-safe ISO date parsing, leap-year validation, and inclusive boundary math
 * - Official URL validation (HTTPS, .gov.in/.nic.in allowlist with explicit non-gov flags)
 * - Source record validation (explicit jurisdiction, sourceUrl, effectiveDate,
 *   publicationDate, lastVerifiedDate + privacy key check)
 * - Notice version chain resolution (original, corrigendum, deadline_extension,
 *   revised_criteria, cancellation_notice, phase_release) with before/after diffs
 * - Inventory publication & staleness guard (never displays stale/unpublished counts as current)
 * - Source health evaluation (broken link, unavailable, cancelled, stale inventory,
 *   stale policy, conflicting notices, missing metadata, review due soon, current)
 * - Multi-facet filtering (authority, state/jurisdiction, district, category, window, health, search)
 * - Jurisdiction-aware filtering & summary
 * - Consistent-unit comparison row generation
 */

import { convertArea, formatArea, formatAreaRange } from './units.js';
import { findForbiddenPrivateKeys } from './privacy.js';

export const DEFAULT_CONFIG = Object.freeze({
  inventoryStaleAfterDays: 90,
  policyStaleAfterDays: 180,
  reviewDueSoonDays: 30,
  defaultAsOfDate: '2026-12-26',
  defaultAreaUnit: 'sqm',
  allowedOfficialDomainSuffixes: Object.freeze(['.gov.in', '.nic.in']),
});

export const INFRA_DIMENSIONS = Object.freeze([
  'water',
  'power',
  'road',
  'drainage',
  'waste',
]);

export const INFRA_DIMENSION_LABELS = Object.freeze({
  water: 'Water Supply',
  power: 'Power / Substation',
  road: 'Road & Connectivity',
  drainage: 'Stormwater & Drainage',
  waste: 'Waste / CETP',
});

export const INFRA_STATUS_LABELS = Object.freeze({
  operational: 'Operational',
  partial: 'Partial / Under Augmentation',
  under_development: 'Under Development',
  planned: 'Planned (Not Commissioned)',
  not_published: 'Not Published',
  stale_unverified: 'Stale — Verify on Portal',
});

export const WINDOW_STATUS_LABELS = Object.freeze({
  open: 'Open for Applications',
  extended: 'Open (Deadline Extended)',
  upcoming: 'Upcoming Release',
  closed: 'Window Closed',
  cancelled: 'Allotment Cancelled',
  phased: 'Phased Release',
  not_published: 'Dates Not Published',
  unavailable: 'Status Unavailable',
});

export const HEALTH_STATUS_LABELS = Object.freeze({
  current: 'Current & Verified',
  review_due_soon: 'Review Due Soon',
  stale_inventory: 'Stale Inventory',
  stale_source: 'Stale Policy Source',
  conflicting: 'Conflicting Notices',
  missing_metadata: 'Missing Required Metadata',
  broken_link: 'Broken Official Link',
  unavailable: 'Source Unavailable',
  cancelled: 'Allotment Cancelled',
});

export const DEFAULT_FILTERS = Object.freeze({
  search: '',
  authority: 'all',
  jurisdiction: 'all',
  district: 'all',
  category: 'all',
  windowStatus: 'all',
  healthStatus: 'all',
  inventoryOnly: false,
});

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse a strict YYYY-MM-DD date into UTC midnight milliseconds.
 * Rejects impossible calendar dates such as 2026-02-29 or 2026-13-01.
 */
export function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = ISO_DATE_RE.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Return signed integer day difference (laterDate - earlierDate).
 * Returns null if either date is invalid.
 */
export function diffDaysIso(earlierDate, laterDate) {
  const a = parseIsoDateUtc(earlierDate);
  const b = parseIsoDateUtc(laterDate);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Validate whether a URL is a safe HTTPS official government portal URL.
 */
export function validateOfficialUrl(url, suffixes = DEFAULT_CONFIG.allowedOfficialDomainSuffixes) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, isHttps: false, isOfficialDomain: false, hostname: null, reason: 'URL is missing' };
  }
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return { valid: false, isHttps: false, isOfficialDomain: false, hostname: null, reason: 'Malformed URL' };
  }

  const isHttps = parsed.protocol === 'https:';
  const hostname = parsed.hostname.toLowerCase();
  const isOfficialDomain = suffixes.some((suffix) => hostname.endsWith(suffix.toLowerCase()));

  if (!isHttps) {
    return { valid: false, isHttps, isOfficialDomain, hostname, reason: 'Must use HTTPS' };
  }
  if (!isOfficialDomain) {
    return { valid: false, isHttps, isOfficialDomain, hostname, reason: 'Domain is not in official .gov.in/.nic.in allowlist' };
  }
  return { valid: true, isHttps, isOfficialDomain, hostname, reason: null };
}

/**
 * Parse a raw estate record and validate required explicit disclosure fields
 * (`jurisdiction`, `sourceUrl`, `effectiveDate`, `publicationDate`, `lastVerifiedDate`),
 * privacy constraints, and chronological ordering.
 */
export function validateEstateRecord(estate, config = DEFAULT_CONFIG) {
  const errors = [];
  const warnings = [];

  if (!estate || typeof estate !== 'object') {
    return { valid: false, errors: ['Estate record must be an object'], warnings: [] };
  }
  const src = estate.sourceRecord;
  if (!src || typeof src !== 'object') {
    return { valid: false, errors: ['Estate must separate sourceRecord from editorialExplanation'], warnings: [] };
  }

  // Privacy guard: forbid private applicant / allottee records
  const forbiddenPaths = findForbiddenPrivateKeys(estate);
  if (forbiddenPaths.length > 0) {
    errors.push(`Forbidden private field(s) detected: ${forbiddenPaths.join(', ')}`);
  }

  const requiredStringFields = ['id', 'name', 'jurisdiction', 'district', 'sourceUrl'];
  for (const field of requiredStringFields) {
    if (typeof src[field] !== 'string' || !src[field].trim()) {
      errors.push(`Missing required sourceRecord.${field}`);
    }
  }

  const requiredDateFields = ['effectiveDate', 'publicationDate', 'lastVerifiedDate'];
  for (const field of requiredDateFields) {
    if (!src[field]) {
      errors.push(`Missing required sourceRecord.${field}`);
    } else if (parseIsoDateUtc(src[field]) === null) {
      errors.push(`Invalid ISO date in sourceRecord.${field}: ${src[field]}`);
    }
  }

  if (src.publicationDate && src.lastVerifiedDate) {
    const gap = diffDaysIso(src.publicationDate, src.lastVerifiedDate);
    if (gap !== null && gap < 0) {
      warnings.push('lastVerifiedDate precedes publicationDate');
    }
  }

  if (src.sourceUrl) {
    const urlCheck = validateOfficialUrl(src.sourceUrl, config.allowedOfficialDomainSuffixes);
    if (!urlCheck.valid) {
      warnings.push(`sourceUrl check: ${urlCheck.reason}`);
    }
  }

  // Ensure all five infrastructure dimensions exist as separate keys
  for (const dim of INFRA_DIMENSIONS) {
    if (!src.infrastructure || !src.infrastructure[dim]) {
      warnings.push(`Missing separate infrastructure entry for "${dim}"`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Compare semantic versions like "1.0", "1.1", "2.0.1" ascending.
 */
function compareVersions(a, b) {
  const pa = String(a || '0').split('.').map((n) => Number(n) || 0);
  const pb = String(b || '0').split('.').map((n) => Number(n) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Resolve linked notice versions (original notices, corrigenda, deadline extensions,
 * revised criteria, cancellation notices, phase releases) into an active head,
 * superseded archive, cancellation flag, conflicts, and deterministic field diffs.
 */
export function resolveNoticeChain(notices = []) {
  const list = Array.isArray(notices) ? [...notices] : [];
  if (list.length === 0) {
    return {
      allNotices: [],
      activeNotice: null,
      supersededNotices: [],
      hasCorrection: false,
      hasExtension: false,
      hasRevisedCriteria: false,
      isCancelled: false,
      cancellationNotice: null,
      conflicts: [],
    };
  }

  const sortedAsc = [...list].sort((a, b) => {
    const pubDiff = (parseIsoDateUtc(a.publicationDate) ?? 0) - (parseIsoDateUtc(b.publicationDate) ?? 0);
    if (pubDiff !== 0) return pubDiff;
    return compareVersions(a.version, b.version);
  });

  const supersededIds = new Set();
  for (const notice of sortedAsc) {
    if (notice.supersedesNoticeId) {
      supersededIds.add(notice.supersedesNoticeId);
    }
  }

  const annotated = sortedAsc.map((notice) => {
    const isSuperseded = supersededIds.has(notice.id) || notice.explicitStatus === 'superseded';
    const isCancelled = notice.noticeType === 'cancellation_notice';
    let versionState = 'active';
    if (isSuperseded) versionState = 'superseded';
    else if (isCancelled) versionState = 'cancelled';
    else if (notice.retrievalStatus === 'unavailable') versionState = 'unavailable';

    return {
      ...notice,
      versionState,
    };
  });

  const activeCandidates = annotated.filter(
    (n) => n.versionState === 'active' || n.versionState === 'cancelled'
  );

  // Detect conflicting active notices in the same series (disagreeing close dates or criteria tags)
  const conflicts = [];
  const activeBySeries = new Map();
  for (const n of activeCandidates) {
    const series = n.noticeSeriesId || 'default';
    if (!activeBySeries.has(series)) activeBySeries.set(series, []);
    activeBySeries.get(series).push(n);
  }
  for (const [series, group] of activeBySeries.entries()) {
    if (group.length > 1) {
      const deadlines = new Set(group.map((g) => g.effectiveCloseDate).filter(Boolean));
      const types = new Set(group.map((g) => g.noticeType));
      if (deadlines.size > 1) {
        conflicts.push({
          series,
          field: 'effectiveCloseDate',
          values: [...deadlines],
          noticeIds: group.map((g) => g.id),
          message: `Multiple active notices in series "${series}" report different closing dates (${[...deadlines].join(' vs ')}).`,
        });
      } else if (group.length > 1 && !types.has('phase_release')) {
        conflicts.push({
          series,
          field: 'activeHead',
          values: group.map((g) => g.version),
          noticeIds: group.map((g) => g.id),
          message: `Multiple unsuperseded notices exist in series "${series}". Verify latest circular on the official portal.`,
        });
      }
    }
  }

  const cancellationNotice = activeCandidates.find((n) => n.noticeType === 'cancellation_notice') || null;
  const activeNotice = cancellationNotice || activeCandidates[activeCandidates.length - 1] || annotated[annotated.length - 1];
  const supersededNotices = annotated.filter((n) => n.versionState === 'superseded');

  return {
    allNotices: [...annotated].reverse(),
    activeNotice,
    supersededNotices,
    hasCorrection: annotated.some((n) => n.noticeType === 'corrigendum'),
    hasExtension: annotated.some((n) => n.noticeType === 'deadline_extension'),
    hasRevisedCriteria: annotated.some((n) => n.noticeType === 'revised_criteria'),
    isCancelled: Boolean(cancellationNotice),
    cancellationNotice,
    conflicts,
  };
}

/**
 * Evaluate the application window status relative to an explicit reference date.
 * Boundary rules:
 * - openDate and effectiveCloseDate are BOTH inclusive.
 * - On the exact effectiveCloseDate, the window is still open/extended.
 * - One day after effectiveCloseDate, the window is closed.
 */
export function evaluateApplicationWindow(src, noticeChain, asOfDate) {
  if (noticeChain.isCancelled) {
    return {
      status: 'cancelled',
      label: WINDOW_STATUS_LABELS.cancelled,
      openDate: src.applicationWindow?.openDate || null,
      originalCloseDate: src.applicationWindow?.originalCloseDate || null,
      effectiveCloseDate: noticeChain.cancellationNotice?.effectiveDate || null,
      daysRemaining: null,
      isExtended: false,
    };
  }

  if (src.retrievalStatus === 'unavailable' || src.linkStatus === 'broken') {
    return {
      status: 'unavailable',
      label: WINDOW_STATUS_LABELS.unavailable,
      openDate: src.applicationWindow?.openDate || null,
      originalCloseDate: src.applicationWindow?.originalCloseDate || null,
      effectiveCloseDate: null,
      daysRemaining: null,
      isExtended: false,
    };
  }

  const openDate = src.applicationWindow?.openDate || null;
  const originalCloseDate = src.applicationWindow?.originalCloseDate || null;
  const effectiveCloseDate =
    noticeChain.activeNotice?.effectiveCloseDate ||
    src.applicationWindow?.effectiveCloseDate ||
    originalCloseDate ||
    null;

  if (src.isPhased && Array.isArray(src.phases) && src.phases.length > 0 && !openDate && !effectiveCloseDate) {
    return {
      status: 'phased',
      label: WINDOW_STATUS_LABELS.phased,
      openDate: null,
      originalCloseDate: null,
      effectiveCloseDate: null,
      daysRemaining: null,
      isExtended: false,
    };
  }

  if (!openDate || !effectiveCloseDate) {
    return {
      status: 'not_published',
      label: WINDOW_STATUS_LABELS.not_published,
      openDate,
      originalCloseDate,
      effectiveCloseDate,
      daysRemaining: null,
      isExtended: false,
    };
  }

  const daysFromOpen = diffDaysIso(openDate, asOfDate);
  const daysRemaining = diffDaysIso(asOfDate, effectiveCloseDate);
  const isExtended = Boolean(
    originalCloseDate &&
    effectiveCloseDate &&
    diffDaysIso(originalCloseDate, effectiveCloseDate) > 0
  );

  if (daysFromOpen === null || daysRemaining === null) {
    return {
      status: 'not_published',
      label: WINDOW_STATUS_LABELS.not_published,
      openDate,
      originalCloseDate,
      effectiveCloseDate,
      daysRemaining: null,
      isExtended,
    };
  }

  if (daysFromOpen < 0) {
    return {
      status: 'upcoming',
      label: WINDOW_STATUS_LABELS.upcoming,
      openDate,
      originalCloseDate,
      effectiveCloseDate,
      daysRemaining,
      isExtended,
    };
  }

  if (daysRemaining >= 0) {
    return {
      status: isExtended ? 'extended' : 'open',
      label: isExtended ? WINDOW_STATUS_LABELS.extended : WINDOW_STATUS_LABELS.open,
      openDate,
      originalCloseDate,
      effectiveCloseDate,
      daysRemaining,
      isExtended,
    };
  }

  return {
    status: 'closed',
    label: WINDOW_STATUS_LABELS.closed,
    openDate,
    originalCloseDate,
    effectiveCloseDate,
    daysRemaining,
    isExtended,
  };
}

/**
 * Guard available plot inventory so stale, unpublished, unavailable, or cancelled
 * inventory is NEVER silently displayed as current availability.
 */
export function evaluateInventory(src, noticeChain, asOfDate, config = DEFAULT_CONFIG) {
  if (noticeChain.isCancelled) {
    return {
      hasCurrentData: false,
      isPublished: false,
      isStale: false,
      availablePlots: null,
      totalPlots: src.publishedPlotInventory?.totalPlots ?? null,
      ageDays: null,
      status: 'cancelled',
      statusLabel: 'Allotment Cancelled',
      displayText: 'Withheld — Allotment cancelled',
      recoveryGuidance: 'Review the linked cancellation notice and refund rule before taking action.',
    };
  }

  if (src.retrievalStatus === 'unavailable' || src.linkStatus === 'broken') {
    return {
      hasCurrentData: false,
      isPublished: Boolean(src.publishedPlotInventory),
      isStale: false,
      availablePlots: null,
      totalPlots: null,
      ageDays: null,
      status: 'unavailable',
      statusLabel: 'Source Unavailable',
      displayText: 'Withheld — Official source unavailable',
      recoveryGuidance: 'Official source link is broken or unreachable. Check the authority homepage directly.',
    };
  }

  const inv = src.publishedPlotInventory;
  if (!inv || inv.availablePlots === null || inv.availablePlots === undefined) {
    return {
      hasCurrentData: false,
      isPublished: false,
      isStale: false,
      availablePlots: null,
      totalPlots: inv?.totalPlots ?? null,
      ageDays: null,
      status: 'not_published',
      statusLabel: 'Not Published by Authority',
      displayText: 'Not published',
      recoveryGuidance: 'The authority has not published current plot-level counts. Check the latest portal notice for future releases.',
    };
  }

  const ageDays = diffDaysIso(inv.lastVerifiedDate, asOfDate);
  if (ageDays === null) {
    return {
      hasCurrentData: false,
      isPublished: true,
      isStale: true,
      availablePlots: null,
      totalPlots: inv.totalPlots ?? null,
      ageDays: null,
      status: 'missing_date',
      statusLabel: 'Verification Date Missing',
      displayText: 'Withheld — Missing verification date',
      recoveryGuidance: 'Inventory lacks a valid last-verified date. Treat count as unverified until confirmed on the official portal.',
    };
  }

  if (ageDays < 0) {
    return {
      hasCurrentData: false,
      isPublished: true,
      isStale: true,
      availablePlots: null,
      totalPlots: inv.totalPlots ?? null,
      ageDays,
      status: 'future_date_anomaly',
      statusLabel: 'Date Anomaly (Future Verified Date)',
      displayText: 'Withheld — Future verification date',
      recoveryGuidance: 'Verify the authority publication date manually before relying on this count.',
    };
  }

  if (ageDays > config.inventoryStaleAfterDays) {
    return {
      hasCurrentData: false,
      isPublished: true,
      isStale: true,
      availablePlots: null,
      lastPublishedCount: inv.availablePlots,
      totalPlots: inv.totalPlots ?? null,
      lastVerifiedDate: inv.lastVerifiedDate,
      ageDays,
      status: 'stale',
      statusLabel: `Stale (${ageDays} days old)`,
      displayText: `Stale — withheld (last verified ${inv.lastVerifiedDate})`,
      recoveryGuidance: `Inventory exceeds the ${config.inventoryStaleAfterDays}-day freshness limit. Check the official portal for live vacancy counts.`,
    };
  }

  return {
    hasCurrentData: true,
    isPublished: true,
    isStale: false,
    availablePlots: inv.availablePlots,
    totalPlots: inv.totalPlots ?? null,
    lastVerifiedDate: inv.lastVerifiedDate,
    ageDays,
    status: 'current',
    statusLabel: `Current (verified ${ageDays}d ago)`,
    displayText: `${inv.availablePlots} plots available${inv.totalPlots ? ` (of ${inv.totalPlots})` : ''}`,
    recoveryGuidance: null,
  };
}

/**
 * Evaluate separated infrastructure dimensions with staleness checking.
 */
export function evaluateInfrastructure(src, asOfDate, config = DEFAULT_CONFIG) {
  const result = {};
  for (const dim of INFRA_DIMENSIONS) {
    const entry = src.infrastructure?.[dim];
    if (!entry) {
      result[dim] = {
        dimension: dim,
        label: INFRA_DIMENSION_LABELS[dim],
        status: 'not_published',
        statusLabel: INFRA_STATUS_LABELS.not_published,
        sourceDetail: null,
        editorialNote: null,
        sourceUrl: null,
        lastVerifiedDate: null,
        isStale: false,
        linkBroken: false,
      };
      continue;
    }

    const ageDays = entry.lastVerifiedDate ? diffDaysIso(entry.lastVerifiedDate, asOfDate) : null;
    const isStale = ageDays !== null && ageDays > config.policyStaleAfterDays;
    const status = isStale && entry.status !== 'not_published' ? 'stale_unverified' : entry.status || 'not_published';

    result[dim] = {
      dimension: dim,
      label: INFRA_DIMENSION_LABELS[dim],
      publishedStatus: entry.status || 'not_published',
      status,
      statusLabel: INFRA_STATUS_LABELS[status] || status,
      sourceDetail: entry.sourceDetail || null,
      capacityLabel: entry.capacityLabel || null,
      editorialNote: entry.editorialNote || null,
      policyRef: entry.policyRef || null,
      sourceUrl: entry.sourceUrl || null,
      effectiveDate: entry.effectiveDate || null,
      publicationDate: entry.publicationDate || null,
      lastVerifiedDate: entry.lastVerifiedDate || null,
      ageDays,
      isStale,
      linkBroken: entry.linkStatus === 'broken',
    };
  }
  return result;
}

/**
 * Evaluate overall source health in priority order so critical warnings
 * (broken link, unavailable, cancelled, conflicting, missing metadata, stale)
 * are never masked by normal status.
 */
export function evaluateSourceHealth(src, noticeChain, inventory, validation, asOfDate, config = DEFAULT_CONFIG) {
  const issues = [];

  if (src.linkStatus === 'broken') {
    issues.push({
      severity: 'critical',
      code: 'broken_link',
      message: 'Primary official source link returned a broken/dead status.',
      recovery: 'Use the authority root portal or district industries centre helpline to find the moved circular.',
    });
  } else {
    const urlCheck = validateOfficialUrl(src.sourceUrl, config.allowedOfficialDomainSuffixes);
    if (!urlCheck.valid) {
      issues.push({
        severity: 'critical',
        code: 'broken_link',
        message: `Official source URL failed verification: ${urlCheck.reason}.`,
        recovery: 'Confirm the official HTTPS .gov.in/.nic.in URL before relying on this record.',
      });
    }
  }

  if (src.retrievalStatus === 'unavailable') {
    issues.push({
      severity: 'critical',
      code: 'unavailable',
      message: 'Official source document could not be retrieved during the latest check.',
      recovery: 'Retry later or verify directly on the development authority portal.',
    });
  }

  if (noticeChain.isCancelled) {
    issues.push({
      severity: 'warning',
      code: 'cancelled',
      message: `Allotment cancelled by ${noticeChain.cancellationNotice?.title || 'official notice'}.`,
      recovery: 'Do not submit new applications. Review published EMD/fee refund rules.',
    });
  }

  if (noticeChain.conflicts.length > 0) {
    for (const conflict of noticeChain.conflicts) {
      issues.push({
        severity: 'critical',
        code: 'conflicting',
        message: conflict.message,
        recovery: 'Cross-check notice publication timestamps on the official authority portal.',
      });
    }
  }

  if (!validation.valid) {
    issues.push({
      severity: 'warning',
      code: 'missing_metadata',
      message: validation.errors.join('; '),
      recovery: 'Maintainers must populate jurisdiction, sourceUrl, effectiveDate, publicationDate, and lastVerifiedDate.',
    });
  }

  if (inventory.isStale) {
    issues.push({
      severity: 'warning',
      code: 'stale_inventory',
      message: `Plot availability inventory is stale (${inventory.ageDays ?? 'unknown'} days since last verification).`,
      recovery: inventory.recoveryGuidance,
    });
  }

  const policyAgeDays = diffDaysIso(src.lastVerifiedDate, asOfDate);
  const policyStale = policyAgeDays !== null && policyAgeDays > config.policyStaleAfterDays;
  const reviewDueSoon =
    policyAgeDays !== null &&
    policyAgeDays <= config.policyStaleAfterDays &&
    policyAgeDays >= config.policyStaleAfterDays - config.reviewDueSoonDays;

  if (policyStale) {
    issues.push({
      severity: 'warning',
      code: 'stale_source',
      message: `Estate policy record has not been verified in ${policyAgeDays} days (threshold: ${config.policyStaleAfterDays} days).`,
      recovery: 'Re-verify allotment criteria, fees, and grievance contacts on the official portal.',
    });
  } else if (reviewDueSoon) {
    issues.push({
      severity: 'info',
      code: 'review_due_soon',
      message: `Policy verification due in ${config.policyStaleAfterDays - policyAgeDays} day(s).`,
      recovery: 'Schedule routine maintainer verification against the authority portal.',
    });
  }

  // Flag any broken links on child criteria, fees, or notices
  const brokenChildLinks = [];
  for (const notice of noticeChain.allNotices) {
    if (notice.linkStatus === 'broken') brokenChildLinks.push(notice.title);
  }
  for (const dim of INFRA_DIMENSIONS) {
    if (src.infrastructure?.[dim]?.linkStatus === 'broken') {
      brokenChildLinks.push(`${INFRA_DIMENSION_LABELS[dim]} source`);
    }
  }
  if (brokenChildLinks.length > 0 && src.linkStatus !== 'broken') {
    issues.push({
      severity: 'warning',
      code: 'broken_link',
      message: `Broken link(s) detected on: ${brokenChildLinks.join(', ')}.`,
      recovery: 'Maintainers should replace dead deep links with archived notices or updated portal URLs.',
    });
  }

  let overallStatus = 'current';
  const priorityOrder = [
    'broken_link',
    'unavailable',
    'cancelled',
    'conflicting',
    'missing_metadata',
    'stale_inventory',
    'stale_source',
    'review_due_soon',
  ];
  for (const code of priorityOrder) {
    if (issues.some((i) => i.code === code)) {
      overallStatus = code;
      break;
    }
  }

  return {
    overallStatus,
    overallLabel: HEALTH_STATUS_LABELS[overallStatus] || overallStatus,
    issues,
    policyAgeDays,
    brokenChildLinks,
    hasCriticalIssue: issues.some((i) => i.severity === 'critical'),
    isStale: overallStatus === 'stale_inventory' || overallStatus === 'stale_source' || inventory.isStale || policyStale,
    isUnavailable: overallStatus === 'broken_link' || overallStatus === 'unavailable',
  };
}

/**
 * Enrich a single estate record with all derived statuses, diffs, health flags,
 * and unit-normalized area values. Derived fields remain cleanly separated from `sourceRecord`.
 */
export function enrichEstate(estate, options = {}) {
  const config = { ...DEFAULT_CONFIG, ...(options.config || {}) };
  const asOfDate = options.asOfDate || config.defaultAsOfDate;
  const areaUnit = options.areaUnit || config.defaultAreaUnit;
  const src = estate.sourceRecord || {};

  const validation = validateEstateRecord(estate, config);
  const noticeChain = resolveNoticeChain(src.notices || []);
  const window = evaluateApplicationWindow(src, noticeChain, asOfDate);
  const inventory = evaluateInventory(src, noticeChain, asOfDate, config);
  const infrastructure = evaluateInfrastructure(src, asOfDate, config);
  const health = evaluateSourceHealth(src, noticeChain, inventory, validation, asOfDate, config);

  const totalAreaConverted = src.totalArea
    ? convertArea(src.totalArea.value, src.totalArea.unit, areaUnit)
    : null;
  const plotRangeFormatted = formatAreaRange(src.plotAreaRange, areaUnit);

  return {
    id: src.id,
    sourceRecord: src,
    editorialExplanation: estate.editorialExplanation || null,
    validation,
    noticeChain,
    window,
    inventory,
    infrastructure,
    health,
    totalAreaConverted,
    totalAreaDisplay: totalAreaConverted !== null
      ? formatArea(totalAreaConverted, areaUnit)
      : 'Not published',
    plotRangeFormatted,
  };
}

/**
 * Enrich all estates in a catalog.
 */
export function enrichCatalog(estates = [], options = {}) {
  return estates.map((estate) => enrichEstate(estate, options));
}

/**
 * Collect unique filter facets from enriched estates.
 */
export function buildFilterFacets(enrichedEstates = []) {
  const authorities = new Map();
  const jurisdictions = new Set();
  const districts = new Set();
  const categories = new Set();

  for (const e of enrichedEstates) {
    if (e.sourceRecord.authority?.code) {
      authorities.set(e.sourceRecord.authority.code, e.sourceRecord.authority.name);
    }
    if (e.sourceRecord.jurisdiction) jurisdictions.add(e.sourceRecord.jurisdiction);
    if (e.sourceRecord.district) districts.add(e.sourceRecord.district);
    for (const cat of e.sourceRecord.categories || []) {
      categories.add(cat);
    }
  }

  return {
    authorities: [...authorities.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    jurisdictions: [...jurisdictions].sort(),
    districts: [...districts].sort(),
    categories: [...categories].sort(),
  };
}

/**
 * Filter enriched estates by search text, authority, jurisdiction, district,
 * industrial category, application window status, source health, and current inventory.
 */
export function filterEstates(enrichedEstates = [], filters = DEFAULT_FILTERS) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  const query = f.search.trim().toLowerCase();

  return enrichedEstates.filter((e) => {
    const src = e.sourceRecord;
    if (f.authority !== 'all' && src.authority?.code !== f.authority) return false;
    if (f.jurisdiction !== 'all' && src.jurisdiction !== f.jurisdiction) return false;
    if (f.district !== 'all' && src.district !== f.district) return false;
    if (f.category !== 'all' && !(src.categories || []).includes(f.category)) return false;
    if (f.windowStatus !== 'all' && e.window.status !== f.windowStatus) return false;
    if (f.healthStatus !== 'all' && e.health.overallStatus !== f.healthStatus) return false;
    if (f.inventoryOnly && !e.inventory.hasCurrentData) return false;

    if (query) {
      const haystack = [
        src.name,
        src.id,
        src.district,
        src.jurisdiction,
        src.authority?.name,
        src.authority?.code,
        ...(src.categories || []),
        e.editorialExplanation?.summary || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Build unit-normalized comparison rows for selected estate IDs.
 */
export function buildComparisonRows(enrichedEstates = [], selectedIds = [], areaUnit = 'sqm') {
  const idSet = new Set(selectedIds);
  return enrichedEstates
    .filter((e) => idSet.has(e.id))
    .map((e) => {
      const src = e.sourceRecord;
      const plotRangeFormatted = formatAreaRange(src.plotAreaRange, areaUnit);
      const totalConverted = src.totalArea
        ? convertArea(src.totalArea.value, src.totalArea.unit, areaUnit)
        : null;

      return {
        id: e.id,
        name: src.name,
        authorityCode: src.authority?.code || '',
        authorityName: src.authority?.name || 'Unknown',
        jurisdiction: src.jurisdiction,
        district: src.district,
        categoryLabel: (src.categories || []).join(', '),
        windowStatus: e.window.status,
        windowLabel: e.window.label,
        effectiveDeadline: e.window.effectiveCloseDate,
        displayInventoryCount: e.inventory.hasCurrentData
          ? String(e.inventory.availablePlots)
          : e.inventory.status === 'stale'
            ? 'Stale (withheld)'
            : e.inventory.status === 'cancelled'
              ? 'Cancelled'
              : 'Not published',
        inventoryStatusLabel: e.inventory.statusLabel,
        hasCurrentInventory: e.inventory.hasCurrentData,
        plotRangeFormatted,
        plotRangeOriginalUnit: src.plotAreaRange?.unit || null,
        totalAreaConverted: totalConverted,
        totalAreaDisplay: totalConverted !== null ? formatArea(totalConverted, areaUnit) : 'Not published',
        originalTotalAreaDisplay: src.totalArea ? formatArea(src.totalArea.value, src.totalArea.unit) : 'Not published',
        infraStatuses: {
          water: e.infrastructure.water.status,
          power: e.infrastructure.power.status,
          road: e.infrastructure.road.status,
          drainage: e.infrastructure.drainage.status,
          waste: e.infrastructure.waste.status,
        },
        infraLabels: {
          water: e.infrastructure.water.statusLabel,
          power: e.infrastructure.power.statusLabel,
          road: e.infrastructure.road.statusLabel,
          drainage: e.infrastructure.drainage.statusLabel,
          waste: e.infrastructure.waste.statusLabel,
        },
        feesCount: (src.feesAndDeposits || []).length,
        primaryFeeSummary: (src.feesAndDeposits || [])
          .filter((item) => item.category === 'application_fee')
          .map((item) => item.amountDisplay)
          .join('; ') || 'Not published',
        healthStatus: e.health.overallStatus,
        healthLabel: e.health.overallLabel,
        lastVerifiedDate: src.lastVerifiedDate,
        sourceUrl: src.sourceUrl,
        activeNoticeVersion: e.noticeChain.activeNotice?.version || '—',
        isPhased: Boolean(src.isPhased),
      };
    });
}
