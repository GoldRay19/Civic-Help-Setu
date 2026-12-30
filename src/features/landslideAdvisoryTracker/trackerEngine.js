/**
 * @file trackerEngine.js
 * @description Pure domain engine for Issue #8032:
 * - Freshness & time-bound expiry evaluation for advisories, closures, and references
 * - Automatic conflict detection across notices sharing the same district & corridor
 * - Accessible plain-language alert summary builder
 * - Time-bounded authority notice publishing (local demo, immutable version history)
 * - Privacy-safe resident flagging (segregated from official status, duplicate check)
 * - Low-bandwidth .txt, CWE-1236-safe .csv, and public-safe .json exports
 */

import {
  DEFAULT_AS_OF_DATE,
  DEFAULT_AS_OF_ISO,
  STALENESS_THRESHOLDS,
  normalizeCorridorKey,
  parseIsoDateStrict,
  parseIsoTimestampStrict,
  validateAuthorityNoticeDraft,
  validateResidentFlagDraft,
} from './schema.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  safeHttpUrl,
  safeOfficialUrl,
  sanitizePlainText,
} from './privacy.js';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export function formatIstTimestamp(isoString) {
  const dt = parseIsoTimestampStrict(isoString);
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

export function formatStatusLabel(status) {
  switch (status) {
    case 'active_advisory':
      return 'Active Advisory';
    case 'closed':
      return 'Closed';
    case 'restricted_single_lane':
      return 'Restricted (Single Lane)';
    case 'reopened_official':
      return 'Reopened (Official Order)';
    case 'superseded':
      return 'Superseded';
    case 'unavailable':
      return 'Source Unavailable';
    default:
      return String(status || 'Unknown');
  }
}

export function formatStatusGlyph(status) {
  switch (status) {
    case 'active_advisory':
      return '▲ Advisory';
    case 'closed':
      return '■ Closed';
    case 'restricted_single_lane':
      return '◆ Restricted';
    case 'reopened_official':
      return '● Reopened';
    case 'superseded':
      return '↺ Superseded';
    case 'unavailable':
      return '? Unavailable';
    default:
      return '• Status';
  }
}

/**
 * Evaluates staleness and time-bound expiry for a landslide advisory or road closure.
 * Returns one of: 'fresh' | 'aging' | 'stale' | 'expired' | 'superseded' | 'unavailable'
 */
export function evaluateNoticeFreshness(notice, asOfIso = DEFAULT_AS_OF_ISO) {
  if (!notice || notice.status === 'unavailable' || notice.verificationStatus === 'unavailable') {
    return {
      state: 'unavailable',
      ageHours: null,
      isExpired: false,
      isStale: true,
      label: 'Source unavailable',
      uncertaintyNote:
        notice?.uncertaintyNote ||
        'Official source could not be verified. Do not assume the road is open or closed.',
    };
  }

  if (notice.status === 'superseded' || notice.verificationStatus === 'superseded') {
    return {
      state: 'superseded',
      ageHours: null,
      isExpired: false,
      isStale: true,
      label: 'Superseded notice',
      uncertaintyNote:
        'This earlier notice has been replaced. Check newer entries for current official status.',
    };
  }

  const now = parseIsoTimestampStrict(asOfIso) || new Date(DEFAULT_AS_OF_ISO);
  const verifiedAt = parseIsoTimestampStrict(notice.lastVerifiedAt);
  const expiresAt = parseIsoTimestampStrict(notice.validUntil);
  const isExpired = Boolean(expiresAt && now.getTime() > expiresAt.getTime());

  if (!verifiedAt) {
    return {
      state: 'stale',
      ageHours: null,
      isExpired,
      isStale: true,
      label: 'Verification timestamp missing',
      uncertaintyNote:
        'Last-verified timestamp is missing. Confirm directly with the issuing authority or 1077.',
    };
  }

  if (verifiedAt.getTime() > now.getTime() + 5 * 60 * 1000) {
    return {
      state: 'stale',
      ageHours: null,
      isExpired,
      isStale: true,
      label: 'Future timestamp (unverified)',
      uncertaintyNote:
        'Verification timestamp is in the future relative to the reference clock and requires review.',
    };
  }

  const ageHours = Math.max(
    0,
    Math.round(((now.getTime() - verifiedAt.getTime()) / MS_PER_HOUR) * 10) / 10,
  );
  const thresholds =
    STALENESS_THRESHOLDS[notice.recordType] || STALENESS_THRESHOLDS.road_closure;

  if (isExpired) {
    return {
      state: 'expired',
      ageHours,
      isExpired: true,
      isStale: true,
      label: `Expired (${Math.floor(ageHours)}h since check)`,
      uncertaintyNote:
        'This time-bounded notice has passed its validUntil timestamp. Confirm whether it was extended or revoked.',
    };
  }

  if (notice.verificationStatus === 'stale' || ageHours > thresholds.staleHours) {
    return {
      state: 'stale',
      ageHours,
      isExpired: false,
      isStale: true,
      label: `Stale (${Math.floor(ageHours)}h old)`,
      uncertaintyNote: `Last verified over ${thresholds.staleHours} hours ago. Do not rely on this record without checking the official portal.`,
    };
  }

  if (ageHours > thresholds.agingHours) {
    return {
      state: 'aging',
      ageHours,
      isExpired: false,
      isStale: false,
      label: `Verify soon (${Math.floor(ageHours)}h old)`,
      uncertaintyNote: `Last verified ${Math.floor(ageHours)} hours ago. Confirm on-site signage and official bulletins before departure.`,
    };
  }

  return {
    state: 'fresh',
    ageHours,
    isExpired: false,
    isStale: false,
    label: `Recently verified (${Math.floor(ageHours)}h ago)`,
    uncertaintyNote: '',
  };
}

/**
 * Evaluates date-based freshness for control rooms, relief guidance, and static source links.
 */
export function evaluateDateFreshness(
  record,
  asOfDate = DEFAULT_AS_OF_DATE,
  kind = 'reference_days',
) {
  if (!record || record.verificationStatus === 'unavailable' || !record.lastVerifiedDate) {
    return {
      state: 'unavailable',
      ageDays: null,
      isStale: true,
      label: 'Unavailable / unverified date',
    };
  }
  const verified = parseIsoDateStrict(record.lastVerifiedDate);
  const now = parseIsoDateStrict(asOfDate);
  if (!verified || !now) {
    return {
      state: 'stale',
      ageDays: null,
      isStale: true,
      label: 'Invalid verification date',
    };
  }
  if (verified.getTime() > now.getTime()) {
    return {
      state: 'stale',
      ageDays: null,
      isStale: true,
      label: 'Future date (needs review)',
    };
  }
  const ageDays = Math.max(0, Math.floor((now.getTime() - verified.getTime()) / MS_PER_DAY));
  const { agingDays, staleDays } =
    STALENESS_THRESHOLDS[kind] || STALENESS_THRESHOLDS.reference_days;
  if (ageDays > staleDays) {
    return { state: 'stale', ageDays, isStale: true, label: `Stale (${ageDays}d old)` };
  }
  if (ageDays > agingDays) {
    return { state: 'aging', ageDays, isStale: false, label: `Review soon (${ageDays}d old)` };
  }
  return { state: 'fresh', ageDays, isStale: false, label: `Verified ${ageDays}d ago` };
}

/**
 * Detects conflicting non-superseded, non-unavailable notices sharing the same
 * district and normalized corridor whose statuses disagree.
 */
export function detectConflictingNotices(notices = []) {
  const groupsByKey = new Map();

  for (const notice of notices) {
    if (!notice || notice.status === 'superseded' || notice.status === 'unavailable') continue;
    const key = normalizeCorridorKey(notice.district, notice.corridor);
    if (!groupsByKey.has(key)) groupsByKey.set(key, []);
    groupsByKey.get(key).push(notice);
  }

  const conflictGroups = [];
  const conflictsByNoticeId = {};

  for (const [corridorKey, group] of groupsByKey.entries()) {
    if (group.length < 2) continue;
    const distinctStatuses = [...new Set(group.map((item) => item.status))];
    if (distinctStatuses.length > 1) {
      const ids = group.map((item) => item.id);
      const conflictEntry = {
        corridorKey,
        state: group[0].state,
        district: group[0].district,
        corridor: group[0].corridor,
        statuses: distinctStatuses,
        noticeCodes: group.map((item) => item.noticeCode),
        noticeIds: ids,
        explanation: `Conflicting statuses (${distinctStatuses.map(formatStatusLabel).join(' vs ')}) reported on the same corridor. Treat status as unconfirmed until reconciled by DDMA.`,
      };
      conflictGroups.push(conflictEntry);
      for (const id of ids) {
        conflictsByNoticeId[id] = conflictEntry;
      }
    }
  }

  // Also preserve explicit conflicting verificationStatus flags if standalone.
  for (const notice of notices) {
    if (
      notice?.verificationStatus === 'conflicting' &&
      !conflictsByNoticeId[notice.id]
    ) {
      const soloConflict = {
        corridorKey: normalizeCorridorKey(notice.district, notice.corridor),
        state: notice.state,
        district: notice.district,
        corridor: notice.corridor,
        statuses: [notice.status],
        noticeCodes: [notice.noticeCode],
        noticeIds: [notice.id],
        explanation:
          'This notice is flagged as conflicting with another source. Verify directly with DDMA (1077).',
      };
      conflictGroups.push(soloConflict);
      conflictsByNoticeId[notice.id] = soloConflict;
    }
  }

  return { conflictGroups, conflictsByNoticeId };
}

/**
 * Generates concise, plain-language accessible alert summaries without predictions
 * or unverified route advice.
 */
export function buildAccessibleAlertSummary(
  notices = [],
  conflictInfo = { conflictGroups: [], conflictsByNoticeId: {} },
  { district = 'all', asOfIso = DEFAULT_AS_OF_ISO } = {},
) {
  const scoped =
    district && district !== 'all'
      ? notices.filter((n) => n.district === district)
      : notices;

  let activeCount = 0;
  let staleOrExpiredCount = 0;
  let unavailableCount = 0;
  let supersededCount = 0;
  let conflictCount = 0;

  for (const notice of scoped) {
    const freshness = evaluateNoticeFreshness(notice, asOfIso);
    const hasConflict = Boolean(conflictInfo.conflictsByNoticeId?.[notice.id]);
    if (hasConflict) conflictCount += 1;
    if (freshness.state === 'unavailable') unavailableCount += 1;
    else if (freshness.state === 'superseded') supersededCount += 1;
    else if (freshness.state === 'stale' || freshness.state === 'expired') staleOrExpiredCount += 1;
    else activeCount += 1;
  }

  const scopeLabel = district && district !== 'all' ? `${district} district` : 'all tracked districts';
  const headlineParts = [
    `${activeCount} current time-bounded notice${activeCount === 1 ? '' : 's'}`,
    conflictCount > 0 ? `${conflictCount} conflicting` : null,
    staleOrExpiredCount > 0 ? `${staleOrExpiredCount} stale or expired` : null,
    unavailableCount > 0 ? `${unavailableCount} unavailable` : null,
  ].filter(Boolean);

  const summaryText = `Alert summary for ${scopeLabel}: ${headlineParts.join(', ')}. Live government feeds are not connected. Confirm travel safety directly via official district portals or 1077 / 112.`;

  return {
    scopeLabel,
    totalCount: scoped.length,
    activeCount,
    conflictCount,
    staleOrExpiredCount,
    unavailableCount,
    supersededCount,
    summaryText,
  };
}

export function filterNotices(
  notices = [],
  filters = {},
  conflictsByNoticeId = {},
  asOfIso = DEFAULT_AS_OF_ISO,
) {
  const query = String(filters.query || '').trim().toLowerCase();
  return notices.filter((notice) => {
    if (filters.state && filters.state !== 'all' && notice.state !== filters.state) return false;
    if (filters.district && filters.district !== 'all' && notice.district !== filters.district) {
      return false;
    }
    if (
      filters.recordType &&
      filters.recordType !== 'all' &&
      notice.recordType !== filters.recordType
    ) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && notice.status !== filters.status) {
      return false;
    }

    const freshness = evaluateNoticeFreshness(notice, asOfIso);
    const hasConflict = Boolean(conflictsByNoticeId[notice.id]);

    if (filters.freshness === 'current' && (freshness.isStale || hasConflict)) return false;
    if (filters.freshness === 'stale_or_expired') {
      if (freshness.state !== 'stale' && freshness.state !== 'expired') return false;
    }
    if (filters.freshness === 'conflicting' && !hasConflict) return false;
    if (filters.freshness === 'unavailable' && freshness.state !== 'unavailable') return false;

    if (query) {
      const haystack = [
        notice.noticeCode,
        notice.title,
        notice.state,
        notice.district,
        notice.corridor,
        notice.issuingAuthority,
        notice.summary,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function filterControlRelief(records = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  return records.filter((item) => {
    if (
      filters.category &&
      filters.category !== 'all' &&
      item.category !== filters.category
    ) {
      return false;
    }
    if (filters.district && filters.district !== 'all') {
      const isUniversal = item.district === 'All Districts';
      if (!isUniversal && item.district !== filters.district) return false;
    }
    if (query) {
      const haystack = [
        item.title,
        item.state,
        item.district,
        item.issuingAuthority,
        item.description,
        ...(item.phones || []),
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
 * Publishes a time-bounded local demo authority notice.
 * Optionally supersedes an existing notice while preserving its version history.
 */
export function publishTimeBoundedNotice(
  existingNotices = [],
  draft = {},
  { asOfIso = DEFAULT_AS_OF_ISO } = {},
) {
  const validation = validateAuthorityNoticeDraft(draft);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      notices: existingNotices,
      publishedNotice: null,
      conflicts: [],
    };
  }

  const nowIso = parseIsoTimestampStrict(asOfIso)?.toISOString() || DEFAULT_AS_OF_ISO;
  const cleanTitle = redactSensitiveText(draft.title, { maxLength: 160 }).text;
  const cleanSummary = redactSensitiveText(draft.summary, { maxLength: 600 }).text;
  const cleanCorridor = redactSensitiveText(draft.corridor, { maxLength: 140 }).text;
  const cleanAuthority = sanitizePlainText(draft.issuingAuthority, { max: 120, multiline: false });
  const cleanUncertainty = redactSensitiveText(
    draft.uncertaintyNote ||
      'Local demo authority notice — not published to a live government feed. Confirm directly on the linked official portal.',
    { maxLength: 320 },
  ).text;
  const safeUrl = safeOfficialUrl(draft.sourceUrl);

  const supersedesId = String(draft.supersedesNoticeId || '').trim();
  const prevTarget = supersedesId
    ? existingNotices.find((item) => item.id === supersedesId)
    : null;

  const baseNumber = existingNotices.length + 1;
  const suffix = String(baseNumber).padStart(3, '0');
  const distCode = String(draft.district || 'DIST')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'DST';

  const newNotice = {
    id: `local-auth-${Date.now()}-${suffix}`,
    noticeCode: `LOCAL-DEMO-${distCode}-${suffix}`,
    recordType: draft.recordType,
    title: cleanTitle,
    state: sanitizePlainText(draft.state, { max: 60, multiline: false }),
    district: sanitizePlainText(draft.district, { max: 60, multiline: false }),
    corridor: cleanCorridor,
    jurisdiction: draft.jurisdiction || 'district',
    issuingAuthority: `${cleanAuthority} (Local Demo)`,
    status: draft.status,
    verificationStatus: 'local_demo',
    dataKind: 'authority_local_draft',
    liveFeedStatus: 'not_connected',
    sourceUrl: safeUrl,
    secondarySourceUrl: null,
    issuedAt: nowIso,
    effectiveFrom: validation.normalizedEffectiveFrom,
    validUntil: validation.normalizedValidUntil,
    lastVerifiedAt: nowIso,
    summary: cleanSummary,
    uncertaintyNote: cleanUncertainty,
    supersedesNoticeId: prevTarget ? prevTarget.id : null,
    versions: [
      ...(prevTarget ? prevTarget.versions : []),
      {
        version: `v${(prevTarget ? prevTarget.versions.length : 0) + 1}`,
        recordedAt: nowIso,
        authority: `${cleanAuthority} (Local Demo)`,
        status: draft.status,
        changeSummary: prevTarget
          ? `Supersedes ${prevTarget.noticeCode}: ${cleanSummary}`
          : cleanSummary,
        sourceUrl: safeUrl,
      },
    ],
  };

  const updatedList = existingNotices.map((item) => {
    if (prevTarget && item.id === prevTarget.id) {
      return {
        ...item,
        status: 'superseded',
        verificationStatus: 'superseded',
        supersededByCode: newNotice.noticeCode,
        versions: [
          ...item.versions,
          {
            version: `v${item.versions.length + 1}`,
            recordedAt: nowIso,
            authority: `${cleanAuthority} (Local Demo)`,
            status: 'superseded',
            changeSummary: `Marked superseded by ${newNotice.noticeCode}.`,
            sourceUrl: safeUrl,
          },
        ],
      };
    }
    return item;
  });

  const nextNotices = [newNotice, ...updatedList];
  const conflictCheck = detectConflictingNotices(nextNotices);
  const noticeConflict = conflictCheck.conflictsByNoticeId[newNotice.id] || null;

  return {
    ok: true,
    errors: [],
    warnings: [
      ...validation.warnings,
      ...(noticeConflict
        ? [
            `Conflict detected with ${noticeConflict.noticeCodes.filter((c) => c !== newNotice.noticeCode).join(', ')} on the same corridor.`,
          ]
        : []),
    ],
    notices: nextNotices,
    publishedNotice: newNotice,
    conflict: noticeConflict,
  };
}

/**
 * Creates a privacy-sanitized resident flag highlighting missing or contradictory
 * public information. Strictly separate from official notices; never alters status.
 */
export function createResidentFlag(
  existingFlags = [],
  draft = {},
  { asOfIso = DEFAULT_AS_OF_ISO } = {},
) {
  const validation = validateResidentFlagDraft(draft);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      warnings: validation.warnings,
      flags: existingFlags,
      flag: null,
    };
  }

  const corridorRedaction = redactSensitiveText(draft.corridorOrTopic, { maxLength: 140 });
  const descRedaction = redactSensitiveText(draft.description, { maxLength: 600 });
  const refRedaction = redactSensitiveText(draft.conflictingNoticeRef || '', { maxLength: 80 });
  const allRedactedKinds = Array.from(
    new Set([
      ...corridorRedaction.redactedKinds,
      ...descRedaction.redactedKinds,
      ...refRedaction.redactedKinds,
    ]),
  );

  const nowIso = parseIsoTimestampStrict(asOfIso)?.toISOString() || DEFAULT_AS_OF_ISO;
  const flag = {
    id: `flag-${Date.now()}-${existingFlags.length + 1}`,
    flagCategory: draft.flagCategory,
    state: sanitizePlainText(draft.state, { max: 60, multiline: false }),
    district: sanitizePlainText(draft.district, { max: 60, multiline: false }),
    corridorOrTopic: corridorRedaction.text,
    conflictingNoticeRef: refRedaction.text,
    description: descRedaction.text,
    sourceReferenceUrl: draft.sourceReferenceUrl ? safeHttpUrl(draft.sourceReferenceUrl) || null : null,
    createdAt: nowIso,
    dataKind: 'resident_flag',
    verificationStatus: 'unverified_resident_flag',
    modifiesOfficialStatus: false,
    hadSensitiveDataRedacted: allRedactedKinds.length > 0,
    redactedKinds: allRedactedKinds,
  };

  // Duplicate check on same district + normalized corridor + category.
  const duplicateKey = normalizeCorridorKey(flag.district, flag.corridorOrTopic);
  const duplicateMatch = existingFlags.find(
    (item) =>
      normalizeCorridorKey(item.district, item.corridorOrTopic) === duplicateKey &&
      item.flagCategory === flag.flagCategory,
  );

  const warnings = [...validation.warnings];
  if (duplicateMatch) {
    warnings.push(
      'A similar local flag for this corridor and issue type already exists in your browser.',
    );
  }

  return {
    ok: true,
    errors: [],
    warnings,
    flags: [flag, ...existingFlags],
    flag,
    isPossibleDuplicate: Boolean(duplicateMatch),
  };
}

/**
 * Generates a compact, plain-text offline summary ideal for low-bandwidth devices.
 */
export function buildLowBandwidthTextSummary({
  notices = [],
  controlRelief = [],
  conflictInfo = { conflictGroups: [], conflictsByNoticeId: {} },
  district = 'all',
  asOfIso = DEFAULT_AS_OF_ISO,
}) {
  const alertSummary = buildAccessibleAlertSummary(notices, conflictInfo, { district, asOfIso });
  const lines = [
    'CIVIC HELP SETU — LANDSLIDE ADVISORY & ROAD CLOSURE SUMMARY',
    'Notice: Independent civic-information tool. NOT a government agency, dispatch desk, or hazard predictor.',
    'Live government feeds: NOT CONNECTED. Do not follow unverified detour suggestions.',
    `Reference clock: ${formatIstTimestamp(asOfIso)}`,
    `Scope: ${alertSummary.scopeLabel}`,
    `Summary: ${alertSummary.summaryText}`,
    '',
    'EMERGENCY NUMBERS (PAN-INDIA):',
    '- 112: Unified Rescue / Police / Fire / Ambulance (ERSS)',
    '- 1070: State Disaster Control Room (SDMA)',
    '- 1077: District Disaster Control Room (DDMA)',
    '- 108 / 101: Ambulance / Fire (where separate from 112)',
    '',
    'NOTICES & ROAD CLOSURES:',
  ];

  const scopedNotices =
    district && district !== 'all'
      ? notices.filter((n) => n.district === district)
      : notices;

  if (scopedNotices.length === 0) {
    lines.push('- No notices match the selected scope.');
  } else {
    scopedNotices.forEach((notice) => {
      const freshness = evaluateNoticeFreshness(notice, asOfIso);
      const conflict = conflictInfo.conflictsByNoticeId?.[notice.id];
      lines.push(
        `- [${notice.noticeCode}] ${notice.title}`,
        `  District: ${notice.state} / ${notice.district} | Corridor: ${notice.corridor}`,
        `  Type: ${notice.recordType} | Status: ${formatStatusLabel(notice.status)} | Freshness: ${freshness.label}`,
        conflict ? `  CONFLICT WARNING: ${conflict.explanation}` : null,
        `  Valid Window: ${notice.effectiveFrom ? formatIstTimestamp(notice.effectiveFrom) : 'Not set'} to ${notice.validUntil ? formatIstTimestamp(notice.validUntil) : 'Not set'}`,
        `  Last Verified: ${notice.lastVerifiedAt ? formatIstTimestamp(notice.lastVerifiedAt) : 'Unavailable'}`,
        `  Authority: ${notice.issuingAuthority}`,
        `  Source URL: ${notice.sourceUrl || 'Unavailable'}`,
        `  Note: ${notice.uncertaintyNote || 'Verify on official portal and on-site signage.'}`,
        '',
      );
    });
  }

  lines.push('CONTROL ROOMS & RELIEF GUIDANCE:');
  controlRelief.forEach((item) => {
    lines.push(
      `- ${item.title} (${item.state} / ${item.district})`,
      `  Contacts: ${item.phones?.length ? item.phones.join(', ') : 'No confirmed number listed'} | Source: ${item.sourceUrl || 'Unavailable'}`,
      `  Note: ${item.uncertaintyNote}`,
    );
  });

  return lines.filter((line) => line !== null).join('\n');
}

export function buildCsvExport(
  notices = [],
  conflictsByNoticeId = {},
  asOfIso = DEFAULT_AS_OF_ISO,
) {
  const headers = [
    'notice_code',
    'record_type',
    'state',
    'district',
    'corridor',
    'status',
    'freshness',
    'conflict_flagged',
    'data_kind',
    'issuing_authority',
    'effective_from',
    'valid_until',
    'last_verified_at',
    'source_url',
    'uncertainty_note',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  notices.forEach((notice) => {
    const freshness = evaluateNoticeFreshness(notice, asOfIso);
    const hasConflict = Boolean(conflictsByNoticeId[notice.id]);
    rows.push(
      [
        notice.noticeCode,
        notice.recordType,
        notice.state,
        notice.district,
        notice.corridor,
        notice.status,
        freshness.label,
        hasConflict ? 'YES' : 'NO',
        notice.dataKind,
        notice.issuingAuthority,
        notice.effectiveFrom || '',
        notice.validUntil || '',
        notice.lastVerifiedAt || '',
        notice.sourceUrl || '',
        notice.uncertaintyNote || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });
  return rows.join('\n');
}

export function buildJsonExport({
  notices = [],
  controlRelief = [],
  conflictInfo = { conflictGroups: [] },
  asOfIso = DEFAULT_AS_OF_ISO,
}) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.landslide-advisory-tracker.v1',
      generatedAtReferenceClock: asOfIso,
      liveFeedStatus: 'not_connected',
      disclaimer:
        'Independent civic-information tracker. Contains no hazard predictions, no unverified route recommendations, and no personal submissions.',
      conflictGroups: conflictInfo.conflictGroups,
      notices: notices.map((notice) => ({
        ...notice,
        freshness: evaluateNoticeFreshness(notice, asOfIso),
      })),
      controlRoomsAndRelief: controlRelief,
    },
    null,
    2,
  );
}
