/**
 * Pure domain logic for the Public Hospital Emergency Service Disruption and
 * Alternate Facility Notice Directory (#8054).
 *
 * Guarantees:
 * - Pure deterministic helpers (no DOM, no network fetches).
 * - Never infers bed, doctor, medicine, or ambulance availability.
 * - Flags stale closure notices (>48h), conflicting referrals, broken official
 *   links, unavailable source feeds, and stale parent sources.
 */

import {
  DIRECTORY_META,
  DISRUPTION_TYPE_LABELS,
  OFFICIAL_SOURCES,
  RECORD_STATUS_META,
} from './catalog.js';
import { redactUserText, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate, isValidIsoTimestamp } from './schema.js';

const MS_PER_HOUR = 3600000;
const MS_PER_DAY = 86400000;

export function fnv1aChecksum(text = '') {
  let hash = 0x811c9dc5;
  const str = String(text);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function formatReadableTimestamp(isoTimestamp = '') {
  if (!isValidIsoTimestamp(isoTimestamp)) return 'Timestamp unavailable';
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(isoTimestamp);
  if (!match) return isoTimestamp;
  const tzMatch = /(Z|[+-]\d{2}:\d{2})$/.exec(isoTimestamp);
  const tzLabel = tzMatch && tzMatch[1] === '+05:30' ? 'IST' : (tzMatch?.[1] || 'UTC');
  return `${match[1]} ${match[2]} ${tzLabel}`;
}

export function evaluateSourceFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterDays = DIRECTORY_META.sourceAgingAfterDays,
    staleAfterDays = DIRECTORY_META.sourceStaleAfterDays,
  } = {},
) {
  if (!isValidIsoDate(referenceDate) || !isValidIsoDate(isoDate)) {
    return {
      state: 'unknown',
      ageDays: null,
      label: 'Verification date unavailable',
    };
  }
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const [sy, sm, sd] = isoDate.split('-').map(Number);
  const ageDays = Math.max(
    0,
    Math.round((Date.UTC(ry, rm - 1, rd) - Date.UTC(sy, sm - 1, sd)) / MS_PER_DAY),
  );
  if (ageDays > staleAfterDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d old — SLA ${staleAfterDays}d)`,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: 'aging',
      ageDays,
      label: `Aging (${ageDays}d old)`,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Verified today' : `Fresh (${ageDays}d old)`,
  };
}

/**
 * Validates an official notice link without ever exposing broken or unsafe URLs
 * as active anchors.
 */
export function inspectOfficialLink(rawUrl = '', linkStatus = 'ok', fallbackSource = null) {
  const safeFallbackUrl = fallbackSource ? safeOfficialUrl(fallbackSource.url) : '';
  const fallback = fallbackSource && safeFallbackUrl
    ? {
        id: fallbackSource.id,
        title: fallbackSource.title,
        jurisdiction: fallbackSource.jurisdiction,
        lastVerifiedAt: fallbackSource.lastVerifiedAt,
        href: safeFallbackUrl,
      }
    : null;

  if (linkStatus === 'unavailable') {
    return {
      state: 'unavailable',
      usable: false,
      href: '',
      message: 'Upstream official source feed is unavailable. Use the verified parent portal or call 112 / 108.',
      fallback,
    };
  }
  if (linkStatus === 'broken') {
    return {
      state: 'broken',
      usable: false,
      href: '',
      message: 'Official notice link failed verification (broken or unreachable). Do not rely on cached details without checking the parent portal.',
      fallback,
    };
  }
  const safeHref = safeOfficialUrl(rawUrl);
  if (!rawUrl || !rawUrl.trim()) {
    return {
      state: 'missing',
      usable: false,
      href: '',
      message: 'No direct notice link published. Use the verified parent portal.',
      fallback,
    };
  }
  if (!safeHref) {
    return {
      state: 'unsafe',
      usable: false,
      href: '',
      message: 'Notice link blocked because it is malformed or uses an unsafe URL scheme.',
      fallback,
    };
  }
  return {
    state: 'ok',
    usable: true,
    href: safeHref,
    message: 'Verified official http(s) portal link.',
    fallback,
  };
}

/**
 * Evaluates hour-level freshness and operational risk flags for a notice.
 */
export function evaluateNoticeFreshness(
  notice,
  {
    sources = OFFICIAL_SOURCES,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterHours = DIRECTORY_META.noticeAgingAfterHours,
    staleAfterHours = DIRECTORY_META.noticeStaleAfterHours,
  } = {},
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const fallbackSource = notice?.fallbackSourceId ? sourceMap.get(notice.fallbackSourceId) : null;
  const linkHealth = inspectOfficialLink(notice?.officialNoticeUrl, notice?.linkStatus, fallbackSource);

  const staleSourceTitles = [];
  for (const sid of notice?.sourceIds || []) {
    const src = sourceMap.get(sid);
    if (!src) continue;
    const sf = evaluateSourceFreshness(src.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((src.freshnessSlaDays || DIRECTORY_META.sourceStaleAfterDays) / 2),
      staleAfterDays: src.freshnessSlaDays || DIRECTORY_META.sourceStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown' || src.linkStatus === 'stale') {
      staleSourceTitles.push(src.title);
    }
  }

  let state = 'unknown';
  let ageHours = null;
  let label = 'Timestamp unavailable — confirm locally';

  if (isValidIsoTimestamp(referenceTimestamp) && isValidIsoTimestamp(notice?.lastVerifiedAt)) {
    ageHours = Math.max(
      0,
      Math.round((Date.parse(referenceTimestamp) - Date.parse(notice.lastVerifiedAt)) / MS_PER_HOUR),
    );
    if (ageHours > staleAfterHours) {
      state = 'stale';
      const days = Math.floor(ageHours / 24);
      label = `Stale (${ageHours}h / ~${days}d ago — over ${staleAfterHours}h SLA)`;
    } else if (ageHours > agingAfterHours) {
      state = 'aging';
      label = `Aging (${ageHours}h ago — re-check before travel)`;
    } else {
      state = 'fresh';
      label = ageHours === 0 ? 'Verified within the last hour' : `Fresh (${ageHours}h ago)`;
    }
  }

  const isSuperseded = notice?.status === 'superseded';
  const isStaleNotice = !isSuperseded && (state === 'stale' || notice?.status === 'stale');
  const isStaleClosure = isStaleNotice && notice?.disruptionType === 'temporary_closure';
  const hasConflictingReferrals =
    notice?.status === 'conflicting' ||
    (Array.isArray(notice?.referralConflicts) && notice.referralConflicts.length >= 2);
  const hasBrokenLink = linkHealth.state === 'broken' || linkHealth.state === 'unsafe';
  const isUnavailableSource = notice?.status === 'unavailable' || linkHealth.state === 'unavailable';

  return {
    state,
    ageHours,
    label,
    isStaleNotice,
    isStaleClosure,
    hasConflictingReferrals,
    hasBrokenLink,
    isUnavailableSource,
    staleSourceCount: staleSourceTitles.length,
    staleSourceTitles,
    linkHealth,
    needsAttention:
      isStaleNotice ||
      hasConflictingReferrals ||
      hasBrokenLink ||
      isUnavailableSource ||
      staleSourceTitles.length > 0 ||
      ['incomplete', 'superseded'].includes(notice?.status),
  };
}

export function buildAvailabilityGuardrail() {
  return {
    policy: 'NEVER_INFER_LIVE_AVAILABILITY',
    items: [
      { key: 'beds', label: 'Bed availability', status: 'Not tracked — do not infer' },
      { key: 'doctors', label: 'On-duty doctor availability', status: 'Not tracked — do not infer' },
      { key: 'medicines', label: 'Medicine / supply stock', status: 'Not tracked — do not infer' },
      { key: 'ambulances', label: 'Ambulance dispatch availability', status: 'Not tracked — call 112 / 108' },
    ],
  };
}

export function filterNotices(notices = [], filters = {}, options = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const stateId = filters.stateId || 'all';
  const districtId = filters.districtId || 'all';
  const facilityType = filters.facilityType || 'all';
  const disruptionType = filters.disruptionType || 'all';
  const status = filters.status || 'all';
  const attentionFilter = filters.attention || 'all';
  const hideSuperseded = Boolean(filters.hideSuperseded);

  return notices.filter((n) => {
    if (hideSuperseded && n.status === 'superseded') return false;
    if (stateId !== 'all' && n.stateId !== stateId) return false;
    if (districtId !== 'all' && n.districtId !== districtId) return false;
    if (facilityType !== 'all' && n.facilityType !== facilityType) return false;
    if (disruptionType !== 'all' && n.disruptionType !== disruptionType) return false;
    if (status !== 'all' && n.status !== status) return false;

    if (attentionFilter !== 'all') {
      const f = evaluateNoticeFreshness(n, options);
      if (attentionFilter === 'current' && (f.needsAttention || n.status !== 'current')) return false;
      if (attentionFilter === 'needs_attention' && !f.needsAttention) return false;
      if (attentionFilter === 'stale' && !f.isStaleNotice) return false;
      if (attentionFilter === 'conflicting' && !f.hasConflictingReferrals) return false;
      if (attentionFilter === 'broken_link' && !f.hasBrokenLink && !f.isUnavailableSource) return false;
    }

    if (query) {
      const alternates = (n.alternateFacilities || []).map((a) => `${a.name} ${a.scope}`).join(' ');
      const conflicts = (n.referralConflicts || [])
        .map((c) => `${c.authority} ${c.designatedAlternate} ${c.claim}`)
        .join(' ');
      const haystack = [
        n.title,
        n.facilityName,
        n.jurisdiction,
        n.issuingAuthority,
        n.affectedService,
        n.summary,
        n.noticeCode,
        DISRUPTION_TYPE_LABELS[n.disruptionType] || '',
        alternates,
        conflicts,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function sortNotices(notices = [], sortBy = 'severity_priority', options = {}) {
  const rank = {
    conflicting: 1,
    broken_link: 2,
    unavailable: 3,
    stale: 4,
    current: 5,
    incomplete: 6,
    superseded: 7,
  };
  const copy = [...notices];
  copy.sort((a, b) => {
    if (sortBy === 'facility_name') {
      return a.facilityName.localeCompare(b.facilityName);
    }
    if (sortBy === 'newest') {
      const ta = isValidIsoTimestamp(a.lastVerifiedAt) ? Date.parse(a.lastVerifiedAt) : 0;
      const tb = isValidIsoTimestamp(b.lastVerifiedAt) ? Date.parse(b.lastVerifiedAt) : 0;
      return tb - ta || a.facilityName.localeCompare(b.facilityName);
    }
    const fa = evaluateNoticeFreshness(a, options);
    const fb = evaluateNoticeFreshness(b, options);
    const ra = rank[a.status] ?? 9;
    const rb = rank[b.status] ?? 9;
    if (ra !== rb) return ra - rb;
    return (fa.ageHours ?? 99999) - (fb.ageHours ?? 99999) || a.facilityName.localeCompare(b.facilityName);
  });
  return copy;
}

export function buildDirectoryAudit(
  notices = [],
  sources = OFFICIAL_SOURCES,
  options = {},
) {
  const referenceDate = options.referenceDate || DIRECTORY_META.referenceDate;
  const statusCounts = {
    current: 0,
    stale: 0,
    conflicting: 0,
    broken_link: 0,
    unavailable: 0,
    incomplete: 0,
    superseded: 0,
  };
  let staleClosures = 0;
  let brokenOrUnavailableLinks = 0;
  let staleSources = 0;

  for (const n of notices) {
    if (Object.hasOwn(statusCounts, n.status)) statusCounts[n.status] += 1;
    const f = evaluateNoticeFreshness(n, { ...options, sources });
    if (f.isStaleClosure) staleClosures += 1;
    if (f.hasBrokenLink || f.isUnavailableSource) brokenOrUnavailableLinks += 1;
  }

  for (const s of sources) {
    const sf = evaluateSourceFreshness(s.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((s.freshnessSlaDays || DIRECTORY_META.sourceStaleAfterDays) / 2),
      staleAfterDays: s.freshnessSlaDays || DIRECTORY_META.sourceStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown' || s.linkStatus === 'stale') {
      staleSources += 1;
    }
  }

  return {
    totalNotices: notices.length,
    totalSources: sources.length,
    staleClosures,
    brokenOrUnavailableLinks,
    staleSources,
    statusCounts,
  };
}

export function buildPrintableNoticeBrief(
  notice,
  sources = OFFICIAL_SOURCES,
  options = {},
) {
  const freshness = evaluateNoticeFreshness(notice, { ...options, sources });
  const statusMeta = RECORD_STATUS_META[notice.status] || RECORD_STATUS_META.incomplete;
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const lines = [
    `Facility: ${notice.facilityName}`,
    `Notice: ${notice.title} (${notice.noticeCode || 'unnumbered'})`,
    `Type: ${DISRUPTION_TYPE_LABELS[notice.disruptionType] || notice.disruptionType}`,
    `Status: ${statusMeta.label}`,
    `Jurisdiction: ${notice.jurisdiction}`,
    `Issuing Authority: ${notice.issuingAuthority}`,
    `Published: ${formatReadableTimestamp(notice.publishedAt)}`,
    `Last Verified: ${formatReadableTimestamp(notice.lastVerifiedAt)} (${freshness.label})`,
    `Affected Service: ${notice.affectedService}`,
    `Availability: Beds, doctors, medicines, and ambulances are NOT tracked here — never infer availability.`,
    `Emergency Escalation: Call 112 (ERSS) or 108 (ambulance dispatch where active) for urgent emergencies.`,
  ];

  if (freshness.isStaleClosure) {
    lines.push('WARNING: STALE CLOSURE NOTICE — verify directly before assuming closed or reopened.');
  }
  if (freshness.hasConflictingReferrals) {
    lines.push('WARNING: CONFLICTING REFERRAL NOTICES:');
    for (const c of notice.referralConflicts || []) {
      lines.push(`- ${c.authority} (${formatReadableTimestamp(c.timestamp)}): ${c.designatedAlternate} — ${c.claim}`);
    }
  }
  if ((notice.alternateFacilities || []).length > 0) {
    lines.push('Designated Alternate Facilities:');
    for (const alt of notice.alternateFacilities) {
      lines.push(`- ${alt.name}: ${alt.scope}`);
    }
  }
  if (freshness.linkHealth.usable) {
    lines.push(`Official Notice Link: ${freshness.linkHealth.href}`);
  } else {
    lines.push(`Official Notice Link Status: ${freshness.linkHealth.state.toUpperCase()} — ${freshness.linkHealth.message}`);
    if (freshness.linkHealth.fallback) {
      lines.push(`Verified Parent Portal: ${freshness.linkHealth.fallback.href}`);
    }
  }
  lines.push('Linked Official Sources:');
  for (const sid of notice.sourceIds || []) {
    const s = sourceMap.get(sid);
    if (s) {
      lines.push(`- ${s.title} (${s.jurisdiction}, verified ${s.lastVerifiedAt}): ${safeOfficialUrl(s.url)}`);
    }
  }
  return lines.join('\n');
}

export function buildLocalFlagPacket(draft = {}, notice = null, sources = OFFICIAL_SOURCES) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const fallback = notice?.fallbackSourceId ? sourceMap.get(notice.fallbackSourceId) : null;
  const payload = {
    packetType: 'LOCAL_HOSPITAL_NOTICE_FLAG_DRAFT',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    generatedAt: DIRECTORY_META.referenceDate,
    noticeId: notice?.id || draft.noticeId || '',
    facilityName: notice?.facilityName || 'Unspecified facility',
    jurisdiction: notice?.jurisdiction || 'Unspecified jurisdiction',
    issueType: redactUserText(draft.issueType || '', { max: 60, multiline: false }),
    description: redactUserText(draft.description || '', { max: 1000, multiline: true }),
    officialUrl: safeOfficialUrl(draft.officialUrl || ''),
    verifiedFallbackChannel: fallback
      ? { title: fallback.title, url: safeOfficialUrl(fallback.url) }
      : { title: 'CPGRAMS Public Grievance Portal', url: 'https://pgportal.gov.in/' },
    disclaimer:
      'Prepared locally in browser with automatic PII/health-ID redaction. Civic Help Setu has NOT transmitted or verified this report.',
  };
  return {
    ...payload,
    checksum: fnv1aChecksum(JSON.stringify(payload)),
  };
}
