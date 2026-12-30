/**
 * Pure, deterministic classification and cleanup engine for emergency public
 * notices (#8051).
 *
 * Core safety invariants:
 *   1. Never auto-expire a notice without an explicit official `sourceCondition`
 *      AND a timezone-qualified ISO-8601 `expiryTime`.
 *   2. Never discard or mutate historical records; removing an alert from the
 *      active view only stages it in the maintainer cleanup archive while keeping
 *      its full revision and supersession chain intact.
 *   3. Compare all timestamps in UTC epoch milliseconds so IST (+05:30), UTC (Z),
 *      and negative offsets evaluate identically across midnight boundaries.
 *   4. Surface missing expiry data, overdue reviews, stale verification dates,
 *      unavailable sources, and supersession conflicts explicitly.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DEFAULT_REFERENCE_TIME,
  DEFAULT_STALE_WINDOW_DAYS,
} from './catalog.js';
import { computeShortChecksum, redactMaintainerText, safeOfficialSourceUrl } from './privacy.js';
import {
  NOTICE_STATES,
  SOURCE_AVAILABILITY,
  isValidCalendarDate,
  parseZonedIsoTimestamp,
} from './schema.js';

const MS_PER_DAY = 86400000;

/**
 * Formats a zoned ISO timestamp for display in a chosen IANA timezone (e.g. Asia/Kolkata or UTC).
 */
export function formatTimestampInZone(isoString, timeZone = 'Asia/Kolkata') {
  const parsed = parseZonedIsoTimestamp(isoString);
  if (!parsed.valid) {
    if (!isoString) return 'Not provided';
    return `${sanitizePlainText(String(isoString), { multiline: false })} (timezone missing/invalid)`;
  }
  try {
    const formatter = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const suffix = timeZone === 'UTC' ? 'UTC' : timeZone === 'Asia/Kolkata' ? 'IST' : timeZone;
    return `${formatter.format(new Date(parsed.ms))} ${suffix}`;
  } catch {
    return `${parsed.isoNormalized} (UTC)`;
  }
}

/**
 * Calculates whole days between a YYYY-MM-DD verification date and reference epoch ms.
 */
export function daysSinceVerified(lastVerifiedDate, referenceMs) {
  if (!isValidCalendarDate(lastVerifiedDate)) return null;
  const verifiedMs = Date.parse(`${lastVerifiedDate}T00:00:00Z`);
  if (!Number.isFinite(verifiedMs) || !Number.isFinite(referenceMs)) return null;
  return Math.floor((referenceMs - verifiedMs) / MS_PER_DAY);
}

/**
 * Detects whether a notice's `supersededById` chain contains a cycle.
 */
export function hasSupersessionCycle(noticeId, noticeById) {
  const visited = new Set();
  let cursor = noticeId;
  while (cursor) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    const node = noticeById.get(cursor);
    if (!node || !node.supersededById) return false;
    cursor = node.supersededById;
  }
  return false;
}

/**
 * Applies local-only maintainer updates (revisions, withdrawals, supersessions,
 * review confirmations) without mutating the original catalog array.
 */
export function applyLocalUpdates(baseNotices = [], localUpdates = []) {
  const map = new Map(baseNotices.map((n) => [n.id, { ...n, revisions: [...(n.revisions || [])] }]));

  for (const update of localUpdates) {
    const target = map.get(update.noticeId);
    if (!target) continue;

    const nextVersion = (Number(target.revisionNumber) || target.revisions.length || 1) + 1;
    const revEntry = {
      version: nextVersion,
      timestamp: update.createdAt || new Date().toISOString(),
      note: `[Local staging — not published] ${redactMaintainerText(update.note || '', { max: 500 })}`,
      localOnly: true,
    };

    if (update.action === 'withdraw') {
      target.withdrawnAt = update.createdAt || DEFAULT_REFERENCE_TIME;
      target.withdrawalReason = redactMaintainerText(update.note || '', { max: 400 });
      target.sourceCondition = redactMaintainerText(update.sourceCondition || target.sourceCondition, { max: 400 });
      target.verificationStatus = 'verified';
    } else if (update.action === 'supersede') {
      target.supersededById = sanitizePlainText(update.supersededById || '', { max: 80, multiline: false });
      target.sourceCondition = redactMaintainerText(
        update.sourceCondition || `Superseded locally by ${target.supersededById}`,
        { max: 400 }
      );
      target.verificationStatus = 'verified';
    } else if (update.action === 'revision') {
      if (update.expiryTime) {
        target.expiryTime = update.expiryTime;
      }
      if (update.sourceCondition) {
        target.sourceCondition = redactMaintainerText(update.sourceCondition, { max: 400 });
      }
      if (update.sourceUrl && safeOfficialSourceUrl(update.sourceUrl)) {
        target.sourceUrl = safeOfficialSourceUrl(update.sourceUrl);
      }
      target.verificationStatus = 'verified';
    } else if (update.action === 'review_confirm') {
      target.verificationStatus = 'verified';
      target.lastVerifiedDate = (update.createdAt || DEFAULT_REFERENCE_TIME).slice(0, 10);
      target.sourceAvailability = SOURCE_AVAILABILITY.AVAILABLE;
    }

    target.revisionNumber = nextVersion;
    target.revisions = [...target.revisions, revEntry];
    target.hasLocalChanges = true;
  }

  return Array.from(map.values());
}

/**
 * Classifies one emergency public notice at a given reference timestamp.
 */
export function classifyNotice(
  notice,
  {
    referenceTime = DEFAULT_REFERENCE_TIME,
    staleAfterDays = DEFAULT_STALE_WINDOW_DAYS,
    sourceById = new Map(),
    noticeById = new Map(),
  } = {}
) {
  const refParsed = parseZonedIsoTimestamp(referenceTime);
  const referenceMs = refParsed.valid ? refParsed.ms : Date.now();
  const flags = [];
  const reasons = [];

  const source = notice.sourceId ? sourceById.get(notice.sourceId) : null;
  const safeUrl = safeHttpUrl(notice.sourceUrl || source?.url || '');
  const sourceAvailable =
    notice.sourceAvailability === SOURCE_AVAILABILITY.UNAVAILABLE ||
    source?.availability === SOURCE_AVAILABILITY.UNAVAILABLE
      ? SOURCE_AVAILABILITY.UNAVAILABLE
      : notice.sourceAvailability || source?.availability || SOURCE_AVAILABILITY.UNKNOWN;

  const pubParsed = parseZonedIsoTimestamp(notice.publicationTime);
  const expParsed = notice.expiryTime ? parseZonedIsoTimestamp(notice.expiryTime) : null;
  const revParsed = notice.reviewTime ? parseZonedIsoTimestamp(notice.reviewTime) : null;
  const wdParsed = notice.withdrawnAt ? parseZonedIsoTimestamp(notice.withdrawnAt) : null;
  const hasSourceCondition = Boolean(sanitizePlainText(notice.sourceCondition || '', { multiline: false }));

  if (!safeUrl) {
    flags.push('invalid_source_url');
    reasons.push('Missing or unsafe official source URL.');
  }

  if (sourceAvailable === SOURCE_AVAILABILITY.UNAVAILABLE) {
    flags.push('source_unavailable');
    reasons.push('Official source portal is currently marked unavailable; manual verification required.');
  }

  const ageDays = daysSinceVerified(notice.lastVerifiedDate || source?.lastVerifiedDate, referenceMs);
  if (ageDays === null || ageDays > staleAfterDays) {
    flags.push('stale_verification');
    reasons.push(
      ageDays === null
        ? 'Verification date is missing or invalid.'
        : `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day emergency alert window).`
    );
  }

  if (!pubParsed.valid) {
    flags.push('timezone_ambiguous');
    reasons.push(`Publication time invalid (${pubParsed.reason}).`);
  }

  const hasExpiryInput = notice.expiryTime !== null && notice.expiryTime !== undefined && notice.expiryTime !== '';
  if (!hasExpiryInput) {
    flags.push('missing_expiry_data');
    reasons.push('No expiry time published by authority; notice must not be auto-expired.');
  } else if (!expParsed.valid) {
    flags.push('timezone_ambiguous');
    reasons.push(`Expiry time cannot be evaluated safely (${expParsed.reason}); auto-expiry blocked.`);
  }

  if (hasExpiryInput && !hasSourceCondition) {
    flags.push('missing_source_condition');
    reasons.push('No explicit official source condition attached to expiry time; auto-expiry blocked.');
  }

  if (revParsed && revParsed.valid && referenceMs >= revParsed.ms) {
    flags.push('review_overdue');
    reasons.push('Scheduled maintainer review time has passed; review required (does not auto-expire).');
  }

  if (pubParsed.valid && referenceMs < pubParsed.ms) {
    flags.push('future_effective');
    reasons.push('Publication time is after the selected reference clock.');
  }

  const hasCycle = hasSupersessionCycle(notice.id, noticeById);
  if (hasCycle) {
    flags.push('supersession_cycle');
    reasons.push('Circular supersession link detected; verify revision chain manually.');
  }
  const hasMissingTarget = Boolean(notice.supersededById && !noticeById.has(notice.supersededById));
  if (hasMissingTarget) {
    flags.push('missing_superseding_notice');
    reasons.push(`References superseding notice "${notice.supersededById}", which is not in this snapshot.`);
  }

  let state;
  let autoExpiryBlocked = false;
  let eligibleForCleanup = false;

  // Priority order: explicit withdrawal -> explicit supersession -> explicit source-backed expiry
  // -> unverified uncertainty guards -> current active notice.
  if (notice.withdrawnAt && (!wdParsed || !wdParsed.valid || referenceMs >= wdParsed.ms)) {
    if (wdParsed && wdParsed.valid) {
      state = NOTICE_STATES.WITHDRAWN;
      eligibleForCleanup = true;
      reasons.unshift(notice.withdrawalReason || 'Withdrawn by the issuing authority.');
    } else {
      state = NOTICE_STATES.UNVERIFIED;
      autoExpiryBlocked = true;
      flags.push('timezone_ambiguous');
      reasons.unshift('Withdrawal timestamp lacks a valid timezone offset; confirm withdrawal manually.');
    }
  } else if (notice.supersededById) {
    if (hasCycle) {
      state = NOTICE_STATES.UNVERIFIED;
      autoExpiryBlocked = true;
      reasons.unshift('Cannot retire automatically because supersession chain contains a cycle.');
    } else {
      state = NOTICE_STATES.SUPERSEDED;
      eligibleForCleanup = true;
      reasons.unshift(`Superseded by notice ${notice.supersededById}.`);
    }
  } else if (notice.verificationStatus === 'unverified' || !safeUrl || !pubParsed.valid) {
    state = NOTICE_STATES.UNVERIFIED;
    autoExpiryBlocked = true;
    if (notice.verificationStatus === 'unverified') {
      reasons.unshift('Marked unverified; cannot be shown as confirmed current or auto-expired.');
    }
  } else if (hasExpiryInput && !expParsed.valid) {
    state = NOTICE_STATES.UNVERIFIED;
    autoExpiryBlocked = true;
    reasons.unshift('Expiry timestamp is missing a timezone offset or invalid; auto-expiry blocked.');
  } else if (hasExpiryInput && expParsed.valid && referenceMs >= expParsed.ms) {
    if (hasSourceCondition) {
      state = NOTICE_STATES.EXPIRED;
      eligibleForCleanup = true;
      reasons.unshift('Source-backed expiry condition has been reached.');
    } else {
      state = NOTICE_STATES.UNVERIFIED;
      autoExpiryBlocked = true;
      reasons.unshift('Past expiry timestamp lacks an official source condition; auto-expiry blocked.');
    }
  } else if (sourceAvailable === SOURCE_AVAILABILITY.UNAVAILABLE && flags.includes('stale_verification')) {
    state = NOTICE_STATES.UNVERIFIED;
    autoExpiryBlocked = true;
    reasons.unshift('Source unavailable and verification window exceeded; held for manual verification.');
  } else {
    state = NOTICE_STATES.CURRENT;
    if (!hasExpiryInput || !hasSourceCondition) {
      autoExpiryBlocked = true;
    }
  }

  return {
    ...notice,
    safeSourceUrl: safeUrl,
    sourceName: source?.name || notice.authority,
    sourceLastVerifiedDate: notice.lastVerifiedDate || source?.lastVerifiedDate || '',
    sourceAvailability: sourceAvailable,
    state,
    flags: Array.from(new Set(flags)),
    reasons,
    ageDays,
    eligibleForCleanup,
    autoExpiryBlocked,
    publicationDisplayIst: formatTimestampInZone(notice.publicationTime, 'Asia/Kolkata'),
    publicationDisplayUtc: formatTimestampInZone(notice.publicationTime, 'UTC'),
    expiryDisplayIst: formatTimestampInZone(notice.expiryTime, 'Asia/Kolkata'),
    expiryDisplayUtc: formatTimestampInZone(notice.expiryTime, 'UTC'),
    reviewDisplayIst: formatTimestampInZone(notice.reviewTime, 'Asia/Kolkata'),
  };
}

/**
 * Evaluates a full collection of notices and computes lifecycle summaries.
 */
export function evaluateNoticeDataset(
  notices = [],
  {
    sources = [],
    referenceTime = DEFAULT_REFERENCE_TIME,
    staleAfterDays = DEFAULT_STALE_WINDOW_DAYS,
  } = {}
) {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const noticeById = new Map(notices.map((n) => [n.id, n]));

  const evaluated = notices.map((notice) =>
    classifyNotice(notice, { referenceTime, staleAfterDays, sourceById, noticeById })
  );

  const summary = {
    total: evaluated.length,
    current: 0,
    expired: 0,
    withdrawn: 0,
    superseded: 0,
    unverified: 0,
    cleanupEligible: 0,
    staleCount: 0,
    sourceUnavailableCount: 0,
    missingExpiryCount: 0,
    autoExpiryBlockedCount: 0,
  };

  for (const item of evaluated) {
    if (summary[item.state] !== undefined) summary[item.state] += 1;
    if (item.eligibleForCleanup) summary.cleanupEligible += 1;
    if (item.flags.includes('stale_verification')) summary.staleCount += 1;
    if (item.flags.includes('source_unavailable')) summary.sourceUnavailableCount += 1;
    if (item.flags.includes('missing_expiry_data')) summary.missingExpiryCount += 1;
    if (item.autoExpiryBlocked) summary.autoExpiryBlockedCount += 1;
  }

  return { evaluated, summary, referenceTime, staleAfterDays };
}

/**
 * Separates notices into Active View, Cleanup Queue (removable while preserving
 * history), Hold Queue (never auto-expire), and Complete History.
 */
export function buildCleanupPlan(evaluated = [], archivedIds = []) {
  const archivedSet = new Set(archivedIds);

  const activeView = evaluated.filter(
    (item) => item.state === NOTICE_STATES.CURRENT && !archivedSet.has(item.id)
  );
  const cleanupPending = evaluated.filter(
    (item) => item.eligibleForCleanup && !archivedSet.has(item.id)
  );
  const archivedFromActive = evaluated.filter((item) => archivedSet.has(item.id));
  const holdForManualReview = evaluated.filter(
    (item) =>
      item.state === NOTICE_STATES.UNVERIFIED ||
      (item.state === NOTICE_STATES.CURRENT &&
        (item.flags.includes('missing_expiry_data') ||
          item.flags.includes('review_overdue') ||
          item.flags.includes('stale_verification') ||
          item.flags.includes('source_unavailable')))
  );

  return {
    activeView,
    cleanupPending,
    archivedFromActive,
    holdForManualReview,
    historyAll: evaluated,
  };
}

/**
 * Multi-facet filter across state, jurisdiction, hazard, and plain-text query.
 */
export function filterNotices(
  items = [],
  { query = '', state = 'all', jurisdictionCode = 'all', flag = 'all' } = {}
) {
  const q = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();
  return items.filter((item) => {
    if (state !== 'all' && item.state !== state) return false;
    if (jurisdictionCode !== 'all' && item.jurisdictionCode !== jurisdictionCode) return false;
    if (flag !== 'all' && !item.flags.includes(flag)) return false;
    if (q) {
      const hay = `${item.id} ${item.title} ${item.authority} ${item.jurisdiction} ${item.hazardType} ${item.summary}`
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Builds a privacy-redacted local audit entry for staging actions.
 */
export function buildLocalAuditEntry({
  noticeId,
  action,
  note,
  sourceCondition = '',
  sourceUrl = '',
  supersededById = '',
  expiryTime = '',
  createdAt = new Date().toISOString(),
}) {
  const cleanNote = redactMaintainerText(note, { max: 1000, multiline: true });
  const cleanCondition = redactMaintainerText(sourceCondition, { max: 400, multiline: true });
  const safeUrl = sourceUrl ? safeOfficialSourceUrl(sourceUrl) : '';
  const entryCore = {
    id: `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    noticeId: sanitizePlainText(noticeId || '', { max: 80, multiline: false }),
    action: sanitizePlainText(action || '', { max: 40, multiline: false }),
    note: cleanNote,
    sourceCondition: cleanCondition,
    sourceUrl: safeUrl,
    supersededById: sanitizePlainText(supersededById || '', { max: 80, multiline: false }),
    expiryTime: sanitizePlainText(expiryTime || '', { max: 60, multiline: false }),
    createdAt,
    submissionState: 'NOT_PUBLISHED_LOCAL_ONLY',
  };
  return {
    ...entryCore,
    checksum: computeShortChecksum(JSON.stringify(entryCore)),
  };
}

/**
 * Generates a plain-text, low-bandwidth maintainer cleanup summary brief.
 */
export function buildHistoryExportBrief(evaluated = [], archivedIds = [], referenceTime = DEFAULT_REFERENCE_TIME) {
  const plan = buildCleanupPlan(evaluated, archivedIds);
  const lines = [
    'Civic Help Setu — Emergency Public Notice Expiry & Cleanup Brief',
    `Reference clock: ${referenceTime} (${formatTimestampInZone(referenceTime, 'UTC')})`,
    'Scope: Local maintainer review snapshot — NOT an official government alert feed.',
    '',
    `Active alerts: ${plan.activeView.length}`,
    `Pending cleanup (expired/withdrawn/superseded): ${plan.cleanupPending.length}`,
    `Removed from active view (history preserved): ${plan.archivedFromActive.length}`,
    `Held for manual review (never auto-expired): ${plan.holdForManualReview.length}`,
    '',
    'Notices:',
    ...evaluated.map(
      (n) =>
        `- [${n.state.toUpperCase()}] ${n.title} | Authority: ${n.authority} | Jurisdiction: ${n.jurisdiction} | ` +
        `Published: ${n.publicationDisplayIst} | Expiry: ${n.expiryDisplayIst} | Source: ${n.safeSourceUrl || 'invalid'}`
    ),
  ];
  return lines.join('\n');
}
