/**
 * Pure domain engine for the Dam Release & Downstream Flood Warning Hub (#8096).
 *
 * Handles public-release gating, infrastructure/PII redaction, lifecycle &
 * staleness evaluation, revision chain tracing, overlapping jurisdictions,
 * duplicate dam-name disambiguation, contradictory-notice detection,
 * district-scoped source resolution, and safe plain-text offline export.
 */

import {
  isPubliclyApprovedNotice,
  sanitizePublicText,
  validateOfficialSourceUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  diffIsoDays,
  validateNoticeRecord,
} from './schema.js';
import {
  OFFICIAL_NATIONAL_SOURCES,
  STANDARD_CONTROL_ROOM_FORMATS,
  STATE_PROFILES,
} from './sources.js';

/**
 * Normalizes and filters raw notices through:
 *  1. Public-release gate (drops drafts/restricted/unapproved notices)
 *  2. Schema validation (drops malformed items)
 *  3. Plain-text, PII, and dam-security redaction
 *  4. Official HTTPS allowlist validation (downgrades missing/unsafe URLs to unavailable)
 */
export function filterPubliclyApprovedNotices(rawNotices) {
  if (!Array.isArray(rawNotices)) {
    return { notices: [], excludedCount: 0, redactedCount: 0 };
  }

  const notices = [];
  let excludedCount = 0;
  let redactedCount = 0;

  for (const raw of rawNotices) {
    if (!isPubliclyApprovedNotice(raw)) {
      excludedCount += 1;
      continue;
    }

    const validation = validateNoticeRecord(raw);
    if (!validation.valid) {
      excludedCount += 1;
      continue;
    }

    let wasRedacted = false;
    const redactedRules = [];

    const cleanField = (val, max = 200) => {
      const res = sanitizePublicText(val || '', max);
      if (res.piiRedacted || res.securityRedacted) {
        wasRedacted = true;
        redactedRules.push(...res.redactedRules);
      }
      return res.text;
    };

    const localizedSummary = {};
    if (raw.plainSummary && typeof raw.plainSummary === 'object') {
      for (const [lang, text] of Object.entries(raw.plainSummary)) {
        if (typeof text === 'string') {
          localizedSummary[lang] = cleanField(text, 480);
        }
      }
    } else if (typeof raw.plainSummary === 'string' && raw.plainSummary.trim()) {
      localizedSummary.en = cleanField(raw.plainSummary, 480);
    } else if (typeof raw.summary === 'string' && raw.summary.trim()) {
      localizedSummary.en = cleanField(raw.summary, 480);
    }

    const urlCheck = validateOfficialSourceUrl(raw.sourceUrl);
    const effectiveSourceStatus =
      urlCheck.valid && raw.sourceStatus !== 'unavailable'
        ? raw.sourceStatus || 'available'
        : 'unavailable';

    const revisionHistory = Array.isArray(raw.revisionHistory)
      ? raw.revisionHistory.slice(0, 20).map((entry, idx) => ({
          revision: Number.isInteger(entry?.revision) ? entry.revision : idx + 1,
          date: typeof entry?.date === 'string' ? entry.date : null,
          note: cleanField(entry?.note || '', 260),
          previousSourceUrl: entry?.previousSourceUrl
            ? validateOfficialSourceUrl(entry.previousSourceUrl).url
            : null,
          newSourceUrl: entry?.newSourceUrl
            ? validateOfficialSourceUrl(entry.newSourceUrl).url
            : null,
        }))
      : [];

    if (wasRedacted) redactedCount += 1;

    notices.push({
      id: cleanField(raw.id, 80),
      damId: cleanField(raw.damId, 60),
      damName: cleanField(raw.damName, 160),
      authority: cleanField(raw.authority, 160),
      riverBasin: cleanField(raw.riverBasin, 100),
      stateCode: cleanField(raw.stateCode, 8),
      district: cleanField(raw.district, 80),
      affectedDistricts: Array.isArray(raw.affectedDistricts)
        ? raw.affectedDistricts.slice(0, 16).map((d) => cleanField(String(d), 80)).filter(Boolean)
        : [cleanField(raw.district, 80)],
      jurisdiction: cleanField(raw.jurisdiction || `${raw.district}, ${raw.stateCode}`, 180),
      noticeType: raw.noticeType,
      alertLevel: raw.alertLevel,
      status: raw.status,
      evacuationRequired: Boolean(raw.evacuationRequired),
      releaseStatus: cleanField(raw.releaseStatus || 'unspecified', 48),
      revision: Number.isInteger(raw.revision) && raw.revision > 0 ? raw.revision : 1,
      supersedesNoticeId: raw.supersedesNoticeId ? cleanField(raw.supersedesNoticeId, 80) : null,
      supersededByNoticeId: raw.supersededByNoticeId ? cleanField(raw.supersededByNoticeId, 80) : null,
      withdrawalReason: raw.withdrawalReason ? cleanField(raw.withdrawalReason, 260) : null,
      publishedAt: raw.publishedAt,
      lastVerifiedDate: raw.lastVerifiedDate || null,
      expiresAt: raw.expiresAt || null,
      sourceUrl: urlCheck.valid ? urlCheck.url : null,
      sourceStatus: effectiveSourceStatus,
      sourceUrlRejectedReason: urlCheck.valid ? null : urlCheck.reason,
      approvalStatus: raw.approvalStatus,
      publicReleaseApproved: true,
      isIllustrative: Boolean(raw.isIllustrative),
      plainSummary: localizedSummary,
      revisionHistory,
      wasRedacted,
      redactedRules: [...new Set(redactedRules)],
    });
  }

  return { notices, excludedCount, redactedCount };
}

/**
 * Evaluates lifecycle state, freshness, expiry, and uncertainty message for a notice.
 */
export function evaluateNoticeLifecycle(
  notice,
  referenceDate = DEFAULT_REFERENCE_DATE,
  thresholds = FRESHNESS_THRESHOLDS_DAYS,
) {
  const daysSincePublished = diffIsoDays(referenceDate, notice?.publishedAt);
  const daysSinceVerified = diffIsoDays(referenceDate, notice?.lastVerifiedDate);
  const daysUntilExpiry = notice?.expiresAt ? diffIsoDays(notice.expiresAt, referenceDate) : null;

  const isWithdrawn = notice?.status === 'withdrawn';
  const isSuperseded = notice?.status === 'superseded';
  const isExpired =
    notice?.status === 'expired' || (daysUntilExpiry !== null && daysUntilExpiry < 0);
  const isUnavailableSource = notice?.sourceStatus === 'unavailable' || !notice?.sourceUrl;

  const cfg = thresholds[notice?.noticeType] || thresholds.dam_release_notice;
  const ageForFreshness = daysSinceVerified !== null ? daysSinceVerified : daysSincePublished;

  let freshnessState = 'unknown';
  if (ageForFreshness !== null) {
    if (ageForFreshness >= cfg.staleDays) freshnessState = 'stale';
    else if (ageForFreshness >= cfg.agingDays) freshnessState = 'aging';
    else freshnessState = 'fresh';
  }

  const isCurrentCandidate = !isWithdrawn && !isSuperseded && !isExpired;
  const isStale = isCurrentCandidate && freshnessState === 'stale';

  let lifecycleState = notice?.status || 'active';
  if (isWithdrawn) lifecycleState = 'withdrawn';
  else if (isSuperseded) lifecycleState = 'superseded';
  else if (isExpired) lifecycleState = 'expired';

  let uncertaintyNote = 'Confirm current instructions directly with the issuing authority or District Control Room.';
  if (isWithdrawn) {
    uncertaintyNote = notice.withdrawalReason || 'This notice was withdrawn by the issuing authority.';
  } else if (isSuperseded) {
    uncertaintyNote = notice.supersededByNoticeId
      ? `Replaced by newer revision ${notice.supersededByNoticeId}. Do not rely on this earlier version.`
      : 'Replaced by a newer revision. Check the latest official notice.';
  } else if (isExpired) {
    uncertaintyNote = `Expired on ${notice.expiresAt}. Do not treat this notice as current guidance.`;
  } else if (isUnavailableSource) {
    uncertaintyNote = 'Official source URL is unavailable or unconfirmed. Verify directly with your state portal or call 112 in immediate danger.';
  } else if (isStale) {
    uncertaintyNote = `Last verified ${ageForFreshness} day(s) ago (exceeds ${cfg.staleDays}-day threshold). Conditions can change rapidly — re-verify officially.`;
  } else if (freshnessState === 'unknown') {
    uncertaintyNote = 'Verification date is missing or invalid; treat as unconfirmed until checked on the official portal.';
  }

  return {
    lifecycleState,
    freshnessState,
    daysSincePublished,
    daysSinceVerified,
    daysUntilExpiry,
    isWithdrawn,
    isSuperseded,
    isExpired,
    isStale,
    isUnavailableSource,
    isCurrentCandidate,
    staleThresholdDays: cfg.staleDays,
    uncertaintyNote,
  };
}

/**
 * Evaluates portal link freshness for official national/state sources.
 */
export function evaluatePortalFreshness(
  lastVerifiedDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  thresholds = FRESHNESS_THRESHOLDS_DAYS.official_portal,
) {
  const days = diffIsoDays(referenceDate, lastVerifiedDate);
  if (days === null) return { state: 'unknown', daysSinceVerified: null };
  if (days >= thresholds.staleDays) return { state: 'stale', daysSinceVerified: days };
  if (days >= thresholds.agingDays) return { state: 'aging', daysSinceVerified: days };
  return { state: 'fresh', daysSinceVerified: days };
}

/**
 * Detects contradictory active/revised (non-expired, non-withdrawn, non-superseded)
 * notices that share either the same `damId` OR an overlapping downstream district,
 * and disagree on `evacuationRequired` or `alertLevel`.
 * Never picks a winner automatically.
 */
export function detectNoticeConflicts(
  notices,
  referenceDate = DEFAULT_REFERENCE_DATE,
  thresholds = FRESHNESS_THRESHOLDS_DAYS,
) {
  const active = (Array.isArray(notices) ? notices : []).filter(
    (n) => evaluateNoticeLifecycle(n, referenceDate, thresholds).isCurrentCandidate,
  );

  const conflicts = [];
  const seenPairs = new Set();

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      const pairKey = [a.id, b.id].sort().join('::');
      if (seenPairs.has(pairKey)) continue;

      const sameDam = a.damId === b.damId;
      const aDistricts = new Set([a.district, ...(a.affectedDistricts || [])].map((d) => d.toLowerCase()));
      const bDistricts = new Set([b.district, ...(b.affectedDistricts || [])].map((d) => d.toLowerCase()));
      const sharedDistricts = [...aDistricts].filter((d) => bDistricts.has(d));

      if (!sameDam && sharedDistricts.length === 0) continue;

      const evacuationMismatch = Boolean(a.evacuationRequired) !== Boolean(b.evacuationRequired);
      const alertMismatch = a.alertLevel !== b.alertLevel;
      const releaseMismatch =
        a.releaseStatus &&
        b.releaseStatus &&
        a.releaseStatus !== 'unspecified' &&
        b.releaseStatus !== 'unspecified' &&
        a.releaseStatus !== b.releaseStatus;

      if (evacuationMismatch || alertMismatch || (sameDam && releaseMismatch)) {
        seenPairs.add(pairKey);
        const reasons = [];
        if (evacuationMismatch) {
          reasons.push(`evacuation guidance disagrees (${a.evacuationRequired ? 'required' : 'not required'} vs ${b.evacuationRequired ? 'required' : 'not required'})`);
        }
        if (alertMismatch) {
          reasons.push(`alert level differs (${a.alertLevel} vs ${b.alertLevel})`);
        }
        if (sameDam && releaseMismatch) {
          reasons.push(`release status differs (${a.releaseStatus} vs ${b.releaseStatus})`);
        }

        conflicts.push({
          id: `conflict-${pairKey}`,
          noticeIds: [a.id, b.id],
          damIds: [...new Set([a.damId, b.damId])],
          sharedDistricts,
          scope: sameDam ? 'same_dam' : 'overlapping_district',
          reasons,
          summary: `${a.id} and ${b.id} conflict on ${sameDam ? a.damId : sharedDistricts.join(', ')}: ${reasons.join('; ')}.`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Detects multi-state / multi-district overlapping jurisdictions and duplicate
 * dam names sharing different `damId` values.
 */
export function detectOverlappingJurisdictions(notices) {
  const list = Array.isArray(notices) ? notices : [];
  const multiDistrictNotices = [];
  const basinStates = new Map();
  const nameToDamIds = new Map();

  for (const n of list) {
    const affected = new Set([n.district, ...(n.affectedDistricts || [])].filter(Boolean));
    if (affected.size > 1) {
      multiDistrictNotices.push({
        noticeId: n.id,
        damId: n.damId,
        riverBasin: n.riverBasin,
        affectedDistricts: [...affected],
      });
    }

    const basinKey = (n.riverBasin || '').toLowerCase();
    if (basinKey) {
      if (!basinStates.has(basinKey)) basinStates.set(basinKey, new Set());
      basinStates.get(basinKey).add(n.stateCode);
    }

    const normName = (n.damName || '').trim().toLowerCase();
    if (normName) {
      if (!nameToDamIds.has(normName)) nameToDamIds.set(normName, new Set());
      nameToDamIds.get(normName).add(n.damId);
    }
  }

  const multiStateBasins = [...basinStates.entries()]
    .filter(([, states]) => states.size > 1)
    .map(([basinKey, states]) => ({
      riverBasin: basinKey,
      states: [...states].sort(),
    }));

  const duplicateDamNames = [...nameToDamIds.entries()]
    .filter(([, ids]) => ids.size > 1)
    .map(([damName, ids]) => ({
      damName,
      damIds: [...ids].sort(),
    }));

  return {
    multiDistrictNotices,
    multiStateBasins,
    duplicateDamNames,
    hasOverlap:
      multiDistrictNotices.length > 0 ||
      multiStateBasins.length > 0 ||
      duplicateDamNames.length > 0,
  };
}

/**
 * Traces the full revision / supersession chain for a selected notice.
 */
export function buildRevisionChain(notice, allNotices) {
  if (!notice) return [];
  const byId = new Map((Array.isArray(allNotices) ? allNotices : []).map((n) => [n.id, n]));
  const visited = new Set();

  // Walk backwards to root revision
  let root = notice;
  while (root.supersedesNoticeId && byId.has(root.supersedesNoticeId) && !visited.has(root.id)) {
    visited.add(root.id);
    root = byId.get(root.supersedesNoticeId);
  }

  // Walk forwards along supersededByNoticeId
  const chain = [];
  const seen = new Set();
  let cur = root;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.push(cur);
    cur = cur.supersededByNoticeId ? byId.get(cur.supersededByNoticeId) : null;
  }

  return chain;
}

/**
 * Returns unique filter dropdown options derived from state profiles and notices.
 */
export function getBasinOptions(notices) {
  const basins = new Set();
  for (const state of STATE_PROFILES) {
    for (const b of state.basins || []) basins.add(b);
  }
  for (const n of notices || []) {
    if (n.riverBasin) basins.add(n.riverBasin);
  }
  return [...basins].sort();
}

/**
 * Filters notices by state, district (matching primary OR downstream affected districts),
 * river basin, notice type, search query, history toggle, and stale-only toggle.
 */
export function filterNoticesForDistrict(
  notices,
  filters = {},
  { referenceDate = DEFAULT_REFERENCE_DATE, thresholds = FRESHNESS_THRESHOLDS_DAYS } = {},
) {
  const stateCode = filters.stateCode || 'ALL';
  const district = filters.district || 'ALL';
  const basin = filters.basin || 'ALL';
  const noticeType = filters.noticeType || 'ALL';
  const query = (filters.query || '').trim().toLowerCase();
  const includeHistory = filters.includeHistory !== false;
  const staleOnly = Boolean(filters.staleOnly);

  return (Array.isArray(notices) ? notices : []).filter((n) => {
    const lifecycle = evaluateNoticeLifecycle(n, referenceDate, thresholds);

    if (!includeHistory && !lifecycle.isCurrentCandidate) return false;
    if (staleOnly && !lifecycle.isStale) return false;

    if (district !== 'ALL') {
      const target = district.toLowerCase();
      const matchesDistrict =
        n.district.toLowerCase() === target ||
        (n.affectedDistricts || []).some((d) => d.toLowerCase() === target);
      if (!matchesDistrict) return false;
    } else if (stateCode !== 'ALL' && stateCode !== 'OTHER') {
      const stateProfile = STATE_PROFILES.find((p) => p.code === stateCode);
      const stateDistricts = new Set((stateProfile?.districts || []).map((d) => d.toLowerCase()));
      const matchesState = n.stateCode === stateCode;
      const affectsStateDistrict = (n.affectedDistricts || []).some((d) =>
        stateDistricts.has(d.toLowerCase()),
      );
      if (!matchesState && !affectsStateDistrict) return false;
    }

    if (basin !== 'ALL' && n.riverBasin.toLowerCase() !== basin.toLowerCase()) return false;
    if (noticeType !== 'ALL' && n.noticeType !== noticeType) return false;

    if (query) {
      const haystack = [
        n.id,
        n.damId,
        n.damName,
        n.authority,
        n.riverBasin,
        n.district,
        ...(n.affectedDistricts || []),
        n.plainSummary?.en || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Resolves authoritative portals and helpline formats scoped to a state/district.
 */
export function resolveDistrictContext(stateCode = 'ALL', district = 'ALL', referenceDate = DEFAULT_REFERENCE_DATE) {
  const profile = STATE_PROFILES.find((p) => p.code === stateCode) || null;
  const scopedStateSources = profile
    ? profile.sources
    : STATE_PROFILES.filter((p) => p.code !== 'OTHER').flatMap((p) => p.sources.slice(0, 1));

  const mapSource = (src) => {
    const urlCheck = validateOfficialSourceUrl(src.sourceUrl);
    const freshness = evaluatePortalFreshness(src.lastVerifiedDate, referenceDate);
    return {
      ...src,
      sourceUrl: urlCheck.valid ? urlCheck.url : null,
      sourceStatus: urlCheck.valid ? src.sourceStatus : 'unavailable',
      freshness,
    };
  };

  return {
    stateProfile: profile,
    selectedDistrict: district !== 'ALL' ? district : null,
    nationalSources: OFFICIAL_NATIONAL_SOURCES.map(mapSource),
    stateSources: scopedStateSources.map(mapSource),
    controlRoomFormats: STANDARD_CONTROL_ROOM_FORMATS,
    hasUnavailableSources: scopedStateSources.some(
      (s) => !validateOfficialSourceUrl(s.sourceUrl).valid || s.sourceStatus === 'unavailable',
    ),
  };
}

/**
 * Aggregates status counters for visible and full notice sets.
 */
export function buildHubSummaryMetrics(
  visibleNotices,
  allNotices,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    thresholds = FRESHNESS_THRESHOLDS_DAYS,
    conflicts = [],
    excludedCount = 0,
    redactedCount = 0,
  } = {},
) {
  let stale = 0;
  let expired = 0;
  let unavailable = 0;
  let historical = 0;

  for (const n of visibleNotices || []) {
    const lc = evaluateNoticeLifecycle(n, referenceDate, thresholds);
    if (lc.isStale) stale += 1;
    if (lc.isExpired) expired += 1;
    if (lc.isUnavailableSource) unavailable += 1;
    if (lc.isSuperseded || lc.isWithdrawn) historical += 1;
  }

  return {
    visible: (visibleNotices || []).length,
    totalApproved: (allNotices || []).length,
    stale,
    expired,
    historical,
    unavailable,
    conflicts: conflicts.length,
    excludedCount,
    redactedCount,
  };
}

/**
 * Generates a plain-text, low-bandwidth offline summary suitable for download
 * or printing. Contains zero HTML and explicit provenance & disclaimer headers.
 */
export function buildOfflinePlainTextExport({
  context,
  notices,
  referenceDate = DEFAULT_REFERENCE_DATE,
  datasetMode = 'official',
  exportedAt = new Date().toISOString(),
  language = 'en',
}) {
  const lines = [
    'CIVIC HELP SETU — DAM RELEASE & DOWNSTREAM FLOOD WARNING HUB',
    'NOT A FORECASTING OR WARNING AUTHORITY. Follow District Control Room / DDMA / NDMA SACHET.',
    `Mode: ${datasetMode === 'illustrative' ? 'ILLUSTRATIVE DEMO SCENARIOS (NOT LIVE ALERTS)' : 'Official Sources Only (No live feed connected)'}`,
    `Reference Date: ${referenceDate}`,
    `Exported At: ${exportedAt}`,
    `Scope: ${context?.stateProfile?.name || 'All States & UTs'}${context?.selectedDistrict ? ` / ${context.selectedDistrict}` : ''}`,
    '',
    'EMERGENCY HELPLINE FORMATS (Confirm local availability):',
    ...STANDARD_CONTROL_ROOM_FORMATS.map((c) => `- ${c.number}: ${c.label.en} (${c.sourceUrl})`),
    '',
    'OFFICIAL PORTALS:',
    ...(context?.stateSources || []).map(
      (s) => `- ${s.name} [${s.jurisdiction}] — ${s.sourceUrl || 'URL UNAVAILABLE'} (verified: ${s.lastVerifiedDate})`,
    ),
    ...(context?.nationalSources || []).slice(0, 4).map(
      (s) => `- ${s.name} [${s.jurisdiction}] — ${s.sourceUrl || 'URL UNAVAILABLE'} (verified: ${s.lastVerifiedDate})`,
    ),
    '',
    'NOTICES:',
  ];

  if (!notices || notices.length === 0) {
    lines.push('- No notices loaded for this selection.');
  } else {
    for (const n of notices) {
      const lc = evaluateNoticeLifecycle(n, referenceDate);
      const summary = n.plainSummary?.[language] || n.plainSummary?.en || '';
      lines.push(
        `- [${n.id}] ${n.damName} (${n.damId}) | ${lc.lifecycleState.toUpperCase()}${lc.isStale ? ' / STALE' : ''}${lc.isUnavailableSource ? ' / SOURCE UNAVAILABLE' : ''}`,
        `  Authority: ${n.authority} | Jurisdiction: ${n.jurisdiction}`,
        `  Published: ${n.publishedAt} | Last Verified: ${n.lastVerifiedDate || 'unknown'} | Expires: ${n.expiresAt || 'none'}`,
        `  Source: ${n.sourceUrl || 'UNAVAILABLE'}`,
        `  Summary: ${summary}`,
        `  Uncertainty: ${lc.uncertaintyNote}`,
      );
    }
  }

  return lines.join('\n');
}

/**
 * Default async loader seam (no live government feed exists in this static app).
 * Returns an empty array so the UI honestly renders the unavailable-live-feed state.
 */
export async function fetchOfficialNoticesFeed() {
  return [];
}
