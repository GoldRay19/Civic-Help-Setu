/**
 * @file engine.js
 * @description Pure domain logic for #8059: freshness/stale detection, linked-source
 * unavailability propagation, district-scoped conflict detection, offline contact
 * card formatting, maintainer status governance, and sanitized exports.
 *
 * Reuses repository modules:
 * - src/services/accessControl.js (can, requirePermission, actorLabel, roleOf)
 * - src/services/serviceAvailabilityNoticeService.js (NOTICE_TIME_ZONE, NOTICE_TIME_ZONE_LABEL)
 */

import { actorLabel, can, requirePermission, roleOf } from '../../services/accessControl.js';
import {
  NOTICE_TIME_ZONE,
  NOTICE_TIME_ZONE_LABEL,
} from '../../services/serviceAvailabilityNoticeService.js';
import {
  GUIDE_DISCLAIMER,
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactText,
  safeOfficialUrl,
  sanitizeForAuditLog,
} from './privacy.js';
import {
  CONTACT_OUTDATED_DAYS,
  CONTACT_STALE_DAYS,
  DATA_KINDS,
  DEFAULT_REFERENCE_TIME,
  OUTAGE_NOTICE_STALE_HOURS,
  SOURCE_STALE_DAYS,
  parseIsoTimestampMs,
  validateMaintainerStatusUpdate,
  validateOutageNotice,
} from './schema.js';

export const MAINTAINER_PERMISSION = 'availabilityNotices.manage';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export { NOTICE_TIME_ZONE, NOTICE_TIME_ZONE_LABEL };

export function buildSourceMap(sources = OFFICIAL_SOURCES) {
  const map = new Map();
  for (const src of sources) {
    if (src && typeof src.id === 'string') map.set(src.id, src);
  }
  return map;
}

export function canMaintainGuide(actor) {
  return can(MAINTAINER_PERMISSION, actor);
}

/**
 * Formats an ISO date or timestamp in both IST (consistent with repo notices)
 * and UTC so residents and maintainers can compare cross-source updates cleanly.
 */
export function formatTimestamp(value) {
  const ms = parseIsoTimestampMs(value);
  if (!Number.isFinite(ms)) return 'Date not recorded';
  const text = String(value).trim();
  if (text.length === 10) return `${text} (date only)`;
  const date = new Date(ms);
  try {
    const ist = new Intl.DateTimeFormat('en-IN', {
      timeZone: NOTICE_TIME_ZONE,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    const utc = date.toISOString().replace('T', ' ').slice(0, 16);
    return `${ist} ${NOTICE_TIME_ZONE_LABEL} (${utc} UTC)`;
  } catch {
    return `${date.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
  }
}

export function resolveReferenceMs(referenceTime = DEFAULT_REFERENCE_TIME) {
  const ms = parseIsoTimestampMs(referenceTime);
  if (Number.isFinite(ms)) return ms;
  const fallback = Date.parse(DEFAULT_REFERENCE_TIME);
  return Number.isFinite(fallback) ? fallback : Date.now();
}

/**
 * Evaluates a single channel's effective status, age, source linkage, and flags.
 * Propagates linked-source unavailability and staleness so outdated or broken
 * references never masquerade as verified current contacts.
 */
export function evaluateChannel(channel, { sourceMap = buildSourceMap(), referenceTime = DEFAULT_REFERENCE_TIME } = {}) {
  const refMs = resolveReferenceMs(referenceTime);
  const linkedSource = channel?.sourceId ? sourceMap.get(channel.sourceId) || null : null;
  const resolvedUrl = safeOfficialUrl(channel?.sourceUrl || linkedSource?.officialUrl || '');
  const flags = [];
  const reasons = [];

  if (channel?.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE) {
    flags.push('demo');
  }
  if (channel?.isSuperseded) {
    return {
      ...channel,
      linkedSource,
      resolvedUrl,
      ageDays: null,
      effectiveStatus: 'superseded',
      flags: [...flags, 'superseded'],
      reasons: ['Superseded by a newer maintainer update; retained for history only.'],
      isUsableOnCard: false,
      isPrimaryVerified: false,
    };
  }

  let ageDays = null;
  let sourceAgeDays = null;
  if (channel?.lastVerifiedDate) {
    const verifiedMs = parseIsoTimestampMs(channel.lastVerifiedDate);
    if (Number.isFinite(verifiedMs)) {
      ageDays = Math.floor((refMs - verifiedMs) / DAY_MS);
    } else {
      flags.push('invalid_date');
      reasons.push('Verification date is invalid; confirm details directly.');
    }
  }
  if (linkedSource?.lastVerifiedDate) {
    const sMs = parseIsoTimestampMs(linkedSource.lastVerifiedDate);
    if (Number.isFinite(sMs)) {
      sourceAgeDays = Math.floor((refMs - sMs) / DAY_MS);
    }
  }

  const sourceUnavailable = linkedSource?.availabilityStatus === 'unavailable';
  const sourceStale = sourceAgeDays !== null && sourceAgeDays > SOURCE_STALE_DAYS;
  const futureDate = ageDays !== null && ageDays < 0;
  const isOutdated = ageDays !== null && ageDays > CONTACT_OUTDATED_DAYS;
  const isStale = ageDays !== null && ageDays > CONTACT_STALE_DAYS;

  if (!resolvedUrl) {
    flags.push('missing_official_url');
    reasons.push('No valid HTTPS official source URL is attached.');
  }
  if (sourceUnavailable) {
    flags.push('source_unavailable');
    reasons.push('Linked source reference is marked unavailable.');
  }
  if (sourceStale) {
    flags.push('source_stale');
    reasons.push(`Linked source has not been re-verified for ${sourceAgeDays} days.`);
  }
  if (futureDate) {
    flags.push('future_date');
    reasons.push('Verification date is in the future relative to reference clock; treated as unverified.');
  }
  if (channel?.verificationStatus === 'verified') {
    if (isOutdated) {
      flags.push('outdated');
      reasons.push(`Last verified ${ageDays} days ago (exceeds ${CONTACT_OUTDATED_DAYS}-day limit).`);
    } else if (isStale) {
      flags.push('stale');
      reasons.push(`Last verified ${ageDays} days ago (exceeds ${CONTACT_STALE_DAYS}-day review window).`);
    }
  }
  if (channel?.verificationStatus === 'unverified') {
    flags.push('unverified');
    reasons.push(channel.statusReason || 'Pending maintainer verification against an official circular.');
  }
  if (channel?.verificationStatus === 'unavailable') {
    flags.push('unavailable');
    reasons.push(channel.statusReason || 'Marked unavailable by a maintainer; do not rely on this channel.');
  }

  let effectiveStatus = 'verified';
  if (channel?.verificationStatus === 'unavailable' || sourceUnavailable) {
    effectiveStatus = 'unavailable';
  } else if (channel?.verificationStatus === 'unverified' || futureDate || !resolvedUrl || flags.includes('invalid_date') || !channel?.lastVerifiedDate) {
    effectiveStatus = 'unverified';
  } else if (isOutdated) {
    effectiveStatus = 'outdated';
  } else if (isStale || sourceStale) {
    effectiveStatus = 'stale';
  }

  const isPrimaryVerified =
    effectiveStatus === 'verified' &&
    channel?.dataKind !== DATA_KINDS.ILLUSTRATIVE_EDGE_CASE;

  return {
    ...channel,
    linkedSource,
    resolvedUrl,
    ageDays,
    sourceAgeDays,
    effectiveStatus,
    flags: [...new Set(flags)],
    reasons,
    isUsableOnCard: isPrimaryVerified && Boolean(channel?.offlineCardReady),
    isPrimaryVerified,
  };
}

/**
 * Computes latest version per notice series inside each district.
 * Earlier versions stay preserved in the input array for audit history.
 */
export function selectCurrentNotices(notices = []) {
  const latestBySeries = new Map();
  for (const notice of notices) {
    if (!notice || typeof notice !== 'object') continue;
    const key = `${notice.jurisdiction?.stateCode || ''}::${notice.jurisdiction?.district || ''}::${notice.seriesId || notice.id}`;
    const existing = latestBySeries.get(key);
    if (!existing || (notice.version || 1) >= (existing.version || 1)) {
      latestBySeries.set(key, notice);
    }
  }
  return [...latestBySeries.values()];
}

/**
 * Evaluates outage notices for staleness (>24h), unavailable linked sources,
 * future timestamps, and district+scope conflicts.
 * Never merges or compares notices across different districts or service scopes.
 */
export function evaluateOutageNotices(
  notices = [],
  { sourceMap = buildSourceMap(), referenceTime = DEFAULT_REFERENCE_TIME } = {}
) {
  const refMs = resolveReferenceMs(referenceTime);
  const current = selectCurrentNotices(notices);

  // Build conflict groups strictly scoped to state + district + groupId + serviceScope
  const groupBuckets = new Map();
  for (const notice of current) {
    if (notice.status === 'retracted') continue;
    const conflictKey = [
      notice.jurisdiction?.stateCode || 'UNKNOWN',
      notice.jurisdiction?.district || 'UNKNOWN',
      notice.groupId || notice.id,
      notice.serviceScope || 'unknown',
    ].join('::');
    if (!groupBuckets.has(conflictKey)) groupBuckets.set(conflictKey, []);
    groupBuckets.get(conflictKey).push(notice);
  }

  const conflictKeys = new Set();
  const conflictGroups = [];
  for (const [key, group] of groupBuckets.entries()) {
    const distinctStatuses = new Set(group.map((item) => item.status));
    if (group.length > 1 && distinctStatuses.size > 1) {
      conflictKeys.add(key);
      conflictGroups.push({
        key,
        jurisdictionLabel: group[0].jurisdiction?.label || `${group[0].jurisdiction?.stateCode} · ${group[0].jurisdiction?.district}`,
        groupId: group[0].groupId,
        serviceScope: group[0].serviceScope,
        statuses: [...distinctStatuses],
        noticeIds: group.map((item) => item.id),
        warning:
          'Conflicting updates exist for the same district and communication scope. Do not assume the network is operational; verify directly via official radio or district administration.',
      });
    }
  }

  const evaluated = current.map((notice) => {
    const linkedSource = notice.sourceId ? sourceMap.get(notice.sourceId) || null : null;
    const resolvedUrl = safeOfficialUrl(notice.sourceUrl || linkedSource?.officialUrl || '');
    const conflictKey = [
      notice.jurisdiction?.stateCode || 'UNKNOWN',
      notice.jurisdiction?.district || 'UNKNOWN',
      notice.groupId || notice.id,
      notice.serviceScope || 'unknown',
    ].join('::');

    const verifiedMs = parseIsoTimestampMs(notice.lastVerifiedAt);
    const ageHours = Number.isFinite(verifiedMs) ? (refMs - verifiedMs) / HOUR_MS : null;
    const isFuture = ageHours !== null && ageHours < 0;
    const isStale = ageHours !== null && ageHours > OUTAGE_NOTICE_STALE_HOURS;
    const isSourceUnavailable = linkedSource?.availabilityStatus === 'unavailable';
    const isConflicting = conflictKeys.has(conflictKey);

    const flags = [];
    if (notice.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE) flags.push('demo');
    if (isConflicting) flags.push('conflicting');
    if (isStale) flags.push('stale');
    if (isFuture) flags.push('future_timestamp');
    if (isSourceUnavailable) flags.push('source_unavailable');
    if (!resolvedUrl) flags.push('missing_official_url');

    return {
      ...notice,
      linkedSource,
      resolvedUrl,
      ageHours: ageHours === null ? null : Math.round(ageHours * 10) / 10,
      isStale,
      isFuture,
      isSourceUnavailable,
      isConflicting,
      conflictKey,
      flags,
    };
  });

  evaluated.sort((a, b) => {
    if (a.isConflicting !== b.isConflicting) return a.isConflicting ? -1 : 1;
    return (parseIsoTimestampMs(b.lastVerifiedAt) || 0) - (parseIsoTimestampMs(a.lastVerifiedAt) || 0);
  });

  return { evaluated, conflictGroups };
}

/**
 * Filters evaluated channels for a selected district (plus national channels when enabled).
 */
export function filterChannels(
  evaluatedChannels = [],
  {
    districtCode = 'OD-BAL',
    includeNational = true,
    channelType = 'all',
    status = 'all',
    includeSuperseded = false,
    includeDemo = true,
    query = '',
  } = {}
) {
  const [stateCode, districtPrefix] = districtCode === 'ALL' ? ['ALL', 'ALL'] : districtCode.split('-');
  const q = String(query || '').trim().toLowerCase();

  return evaluatedChannels.filter((ch) => {
    if (!includeSuperseded && ch.effectiveStatus === 'superseded') return false;
    if (!includeDemo && ch.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE) return false;

    if (districtCode !== 'ALL') {
      const isNational = ch.jurisdiction?.level === 'national';
      const matchesDistrict =
        ch.jurisdiction?.stateCode === stateCode &&
        String(ch.jurisdiction?.district || '')
          .toLowerCase()
          .startsWith((districtPrefix || '').toLowerCase());
      if (!(matchesDistrict || (includeNational && isNational))) return false;
    }

    if (channelType !== 'all' && ch.channelType !== channelType) return false;
    if (status !== 'all' && ch.effectiveStatus !== status) return false;

    if (q) {
      const haystack = [
        ch.title,
        ch.authority,
        ch.description,
        ch.jurisdiction?.label,
        ch.channelType,
        ch.shortcode,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters evaluated outage notices strictly within a district (or all districts).
 */
export function filterNotices(
  evaluatedNotices = [],
  { districtCode = 'OD-BAL', includeDemo = true, query = '' } = {}
) {
  const [stateCode, districtPrefix] = districtCode === 'ALL' ? ['ALL', 'ALL'] : districtCode.split('-');
  const q = String(query || '').trim().toLowerCase();

  return evaluatedNotices.filter((nt) => {
    if (!includeDemo && nt.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE) return false;
    if (districtCode !== 'ALL') {
      const matches =
        nt.jurisdiction?.stateCode === stateCode &&
        String(nt.jurisdiction?.district || '')
          .toLowerCase()
          .startsWith((districtPrefix || '').toLowerCase());
      if (!matches) return false;
    }
    if (q) {
      const hay = [nt.title, nt.summary, nt.authority, nt.groupId, nt.jurisdiction?.label]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Builds a structured district Offline Contact Card separating verified current
 * references from flagged (unverified, stale, outdated, or unavailable) entries.
 */
export function buildOfflineContactCard({
  districtProfile,
  evaluatedChannels = [],
  evaluatedNotices = [],
  localNotes = [],
  referenceTime = DEFAULT_REFERENCE_TIME,
} = {}) {
  const districtCode = districtProfile?.code || 'ALL';
  const scopedChannels = filterChannels(evaluatedChannels, {
    districtCode,
    includeNational: true,
    includeSuperseded: false,
    includeDemo: true,
  });

  const verifiedChannels = scopedChannels.filter((ch) => ch.effectiveStatus === 'verified' && ch.dataKind === DATA_KINDS.OFFICIAL_REFERENCE);
  const cautionChannels = scopedChannels.filter((ch) => !(ch.effectiveStatus === 'verified' && ch.dataKind === DATA_KINDS.OFFICIAL_REFERENCE));
  const scopedNotices = filterNotices(evaluatedNotices, { districtCode, includeDemo: true });
  const scopedNotes = localNotes
    .filter((note) => note.districtCode === districtCode || note.districtCode === 'ALL')
    .map((note) => ({
      ...note,
      label: redactText(note.label, { max: 80, multiline: false }).text,
      text: redactText(note.text, { max: 320 }).text,
      provenance: 'user_entered',
      isOfficialStatus: false,
    }));

  return {
    schemaVersion: 1,
    issueRef: GUIDE_META.issueRef,
    generatedAt: referenceTime,
    generatedDisplay: formatTimestamp(referenceTime),
    districtLabel: districtProfile?.label || 'All Listed Districts',
    districtCode,
    disclaimer: GUIDE_DISCLAIMER,
    verifiedChannels,
    cautionChannels,
    hasConflicts: scopedNotices.some((n) => n.isConflicting),
    hasStaleContacts: cautionChannels.some((c) => c.effectiveStatus === 'stale' || c.effectiveStatus === 'outdated'),
    localNotes: scopedNotes,
  };
}

/**
 * Formats an Offline Contact Card as accessible, low-bandwidth plain text.
 */
export function formatOfflineCardText(card) {
  const lines = [
    'CIVIC HELP SETU — OFFLINE EMERGENCY COMMUNICATION CARD',
    `Jurisdiction: ${card.districtLabel}`,
    `Generated: ${card.generatedDisplay}`,
    '',
    'IMPORTANT DISCLAIMER:',
    card.disclaimer,
    '',
  ];

  if (card.hasConflicts) {
    lines.push('ALERT: Conflicting outage notices exist for this district. Do not assume networks are operational.');
    lines.push('');
  }
  if (card.hasStaleContacts) {
    lines.push('CAUTION: Some listed entries are stale or outdated and are held out of the verified list below.');
    lines.push('');
  }

  lines.push('VERIFIED OFFICIAL REFERENCES (DOES NOT GUARANTEE LIVE REACHABILITY):');
  if (card.verifiedChannels.length === 0) {
    lines.push('- No current verified references available for this selection.');
  } else {
    for (const ch of card.verifiedChannels) {
      lines.push(`- ${ch.title}`);
      lines.push(`  Type: ${ch.channelType} | Jurisdiction: ${ch.jurisdiction.label}`);
      if (ch.shortcode) lines.push(`  Official Shortcode: ${ch.shortcode} (reachability depends on working phone path)`);
      lines.push(`  Authority: ${ch.authority}`);
      lines.push(`  Source URL: ${ch.resolvedUrl || 'Not recorded'}`);
      lines.push(`  Last Verified: ${ch.lastVerifiedDate || 'Unknown'}`);
      lines.push(`  Caveat: ${ch.availabilityCaveat || ch.uncertaintyNote}`);
    }
  }

  if (card.cautionChannels.length > 0) {
    lines.push('');
    lines.push('UNVERIFIED / STALE / UNAVAILABLE ENTRIES (CONFIRM BEFORE RELYING):');
    for (const ch of card.cautionChannels) {
      const demoTag = ch.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE ? ' [DEMO]' : '';
      lines.push(`- [${ch.effectiveStatus.toUpperCase()}]${demoTag} ${ch.title} (Last verified: ${ch.lastVerifiedDate || 'Not verified'})`);
    }
  }

  if (card.localNotes.length > 0) {
    lines.push('');
    lines.push('PERSONAL LOCAL NOTES (USER-ENTERED, NOT OFFICIAL):');
    for (const note of card.localNotes) {
      lines.push(`- ${note.label || 'Note'}: ${note.text}`);
    }
  }

  lines.push('');
  lines.push('Fill in locally before an outage (keep offline, no personal IDs):');
  lines.push('- Local Akashvani / Community Radio FM/AM frequency: ________________');
  lines.push('- Nearest official public notice board location: ________________');
  lines.push('- Family meeting point (non-public copy): ________________');
  return lines.join('\n');
}

/**
 * Exports a sanitized JSON snapshot of an Offline Contact Card.
 */
export function buildOfflineCardJson(card) {
  return JSON.stringify(
    {
      schemaVersion: card.schemaVersion,
      issueRef: card.issueRef,
      generatedAt: card.generatedAt,
      districtLabel: card.districtLabel,
      disclaimer: card.disclaimer,
      hasConflicts: card.hasConflicts,
      hasStaleContacts: card.hasStaleContacts,
      verifiedChannels: card.verifiedChannels.map((ch) => ({
        id: ch.id,
        title: ch.title,
        channelType: ch.channelType,
        jurisdiction: ch.jurisdiction.label,
        authority: ch.authority,
        shortcode: ch.shortcode || null,
        sourceUrl: ch.resolvedUrl,
        lastVerifiedDate: ch.lastVerifiedDate,
        effectiveStatus: ch.effectiveStatus,
        uncertaintyNote: ch.uncertaintyNote,
      })),
      flaggedChannels: card.cautionChannels.map((ch) => ({
        id: ch.id,
        title: ch.title,
        effectiveStatus: ch.effectiveStatus,
        lastVerifiedDate: ch.lastVerifiedDate,
        dataKind: ch.dataKind,
        reasons: ch.reasons,
      })),
      localNotes: card.localNotes.map((n) => ({
        label: redactText(n.label, { max: 80, multiline: false }).text,
        text: redactText(n.text, { max: 320 }).text,
        provenance: 'user_entered',
        isOfficialStatus: false,
      })),
    },
    null,
    2
  );
}

/**
 * Exports evaluated channels as formula-safe, PII-redacted CSV.
 */
export function exportChannelsCsv(evaluatedChannels = []) {
  const header = [
    'id',
    'title',
    'channel_type',
    'jurisdiction',
    'authority',
    'effective_status',
    'last_verified_date',
    'source_url',
    'data_kind',
    'uncertainty_note',
  ];
  const rows = evaluatedChannels.map((ch) =>
    [
      ch.id,
      ch.title,
      ch.channelType,
      ch.jurisdiction?.label || '',
      ch.authority,
      ch.effectiveStatus,
      ch.lastVerifiedDate || '',
      ch.resolvedUrl || '',
      ch.dataKind,
      ch.uncertaintyNote,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

/**
 * Safe non-PII actor label for local audit logs (never writes raw email addresses).
 */
function safeActorTag(actor) {
  const role = roleOf(actor);
  const raw = actor ? actor.username || actor.fullName || role : actorLabel(role);
  const redacted = redactText(raw, { max: 60, multiline: false }).text;
  return `${role}:${redacted || role}`;
}

/**
 * Role-gated maintainer operation: marks a channel verified, unverified, or unavailable.
 * Preserves the prior entry as a superseded version and appends a redacted audit event.
 */
export function updateChannelVerificationStatus({
  channels = [],
  auditLog = [],
  channelId,
  nextStatus,
  reason,
  sourceUrl = '',
  lastVerifiedDate = null,
  actor = undefined,
  nowIso = new Date().toISOString(),
  sourceMap = buildSourceMap(),
}) {
  requirePermission(MAINTAINER_PERMISSION, actor);

  const target = channels.find((item) => item.id === channelId && !item.isSuperseded);
  if (!target) {
    return { ok: false, errors: [`Active channel "${channelId}" was not found.`] };
  }

  const cleanReason = redactText(reason, { max: 300, multiline: false }).text;
  const effectiveSourceUrl = sourceUrl || target.sourceUrl || sourceMap.get(target.sourceId)?.officialUrl || '';
  const validation = validateMaintainerStatusUpdate(
    {
      channelId,
      sourceId: target.sourceId,
      nextStatus,
      reason: cleanReason,
      sourceUrl: effectiveSourceUrl,
      lastVerifiedDate,
    },
    { sourceMap }
  );
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }
  const nextVersion = (target.version || 1) + 1;
  const nextId = `${target.id.replace(/-v\d+$/, '')}-v${nextVersion}`;
  const updatedEntry = {
    ...target,
    id: nextId,
    version: nextVersion,
    supersedesId: target.id,
    isSuperseded: false,
    verificationStatus: nextStatus,
    sourceUrl: nextStatus === 'verified' ? safeOfficialUrl(effectiveSourceUrl) : target.sourceUrl,
    lastVerifiedDate:
      nextStatus === 'verified'
        ? lastVerifiedDate
        : nextStatus === 'unverified'
          ? null
          : target.lastVerifiedDate,
    statusReason: cleanReason,
    updatedAt: nowIso,
    updatedBy: safeActorTag(actor),
    offlineCardReady: nextStatus === 'verified' ? target.offlineCardReady : false,
  };

  const nextChannels = channels.map((item) =>
    item.id === target.id
      ? { ...item, isSuperseded: true, supersededById: nextId }
      : item
  );
  nextChannels.unshift(updatedEntry);

  const auditEntry = sanitizeForAuditLog({
    id: `aud-${Date.now().toString(36)}-${nextChannels.length}`,
    action: 'channel.status_changed',
    channelId: nextId,
    previousChannelId: target.id,
    previousStatus: target.verificationStatus,
    nextStatus,
    reason: cleanReason,
    actor: safeActorTag(actor),
    at: nowIso,
  });

  return {
    ok: true,
    errors: [],
    updatedEntry,
    channels: nextChannels,
    auditLog: [auditEntry, ...auditLog].slice(0, 200),
  };
}

/**
 * Role-gated maintainer operation: appends a validated outage notice update
 * (or new version for an existing series) without erasing earlier versions.
 */
export function addOrAmendOutageNotice({
  notices = [],
  auditLog = [],
  draftNotice,
  actor = undefined,
  nowIso = new Date().toISOString(),
  sourceMap = buildSourceMap(),
}) {
  requirePermission(MAINTAINER_PERMISSION, actor);

  const seriesMatches = notices
    .filter((item) => item.seriesId === draftNotice?.seriesId)
    .sort((a, b) => (b.version || 1) - (a.version || 1));
  const prior = seriesMatches[0] || null;
  const nextVersion = prior ? (prior.version || 1) + 1 : 1;

  const candidate = {
    ...draftNotice,
    id: draftNotice?.id || `nt-${Date.now().toString(36)}-v${nextVersion}`,
    seriesId: String(draftNotice?.seriesId || '').trim() || `SERIES-${Date.now().toString(36)}`,
    version: nextVersion,
    supersedesId: prior ? prior.id : null,
    summary: redactText(draftNotice?.summary || '', { max: 500 }).text,
    uncertaintyNote: redactText(draftNotice?.uncertaintyNote || '', { max: 320 }).text,
  };

  const validation = validateOutageNotice(candidate, { sourceMap });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const nextNotices = [candidate, ...notices];
  const auditEntry = sanitizeForAuditLog({
    id: `aud-nt-${Date.now().toString(36)}-${nextNotices.length}`,
    action: prior ? 'notice.amended' : 'notice.added',
    noticeId: candidate.id,
    seriesId: candidate.seriesId,
    status: candidate.status,
    jurisdiction: candidate.jurisdiction.label,
    actor: safeActorTag(actor),
    at: nowIso,
  });

  return {
    ok: true,
    errors: [],
    notice: candidate,
    notices: nextNotices,
    auditLog: [auditEntry, ...auditLog].slice(0, 200),
  };
}

/**
 * Builds a privacy-safe, local-only markdown correction draft for citizens or
 * contributors (never sent to any server).
 */
export function buildSanitizedCorrectionDraft({
  districtLabel = '',
  channelTitle = '',
  issueType = 'stale_contact',
  summary = '',
  officialUrl = '',
} = {}) {
  const cleanSummary = redactText(summary, { max: 500 });
  const cleanUrl = safeOfficialUrl(officialUrl);
  return {
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    redactionCount: cleanSummary.redactionCount,
    redactions: cleanSummary.redactions,
    markdown: [
      '### Suggested Directory Correction (Local Draft — Not Submitted)',
      `- **District:** ${redactText(districtLabel, { max: 100, multiline: false }).text || 'Not specified'}`,
      `- **Channel / Notice:** ${redactText(channelTitle, { max: 140, multiline: false }).text || 'Not specified'}`,
      `- **Issue Type:** ${redactText(issueType, { max: 60, multiline: false }).text}`,
      `- **Official HTTPS Reference:** ${cleanUrl || 'None attached (add official .gov.in / .nic.in link)'}`,
      `- **Summary (Redacted):** ${cleanSummary.text || 'Provide concise non-personal details.'}`,
      '',
      '> Civic Help Setu does not transmit this draft. Verify no personal data remains before sharing with maintainers.',
    ].join('\n'),
  };
}
