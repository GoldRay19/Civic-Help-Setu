/**
 * Pure domain logic for parsing, validating, filtering, conflict detection,
 * duplicate-name detection, multi-state basin detection, freshness evaluation,
 * revision chains, and printable emergency card generation (#6210).
 */

import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLDS,
  PUBLIC_EMERGENCY_CONTACTS,
  SAMPLE_DAM_SAFETY_NOTICES,
} from './catalog.js';
import {
  isAllowedPublicPhone,
  sanitizePublicText,
  validateOfficialUrl,
} from './privacy.js';

export const NOTICE_CATEGORIES = Object.freeze([
  'routine_maintenance',
  'emergency_warning',
]);

export const NOTICE_STATUSES = Object.freeze([
  'active',
  'scheduled',
  'corrected',
  'superseded',
  'withdrawn',
]);

export const APPROVAL_STATUSES = Object.freeze([
  'approved_for_public_release',
  'pending_review',
  'internal_only',
  'restricted',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Parses an ISO YYYY-MM-DD date string strictly in UTC (rejecting impossible
 * dates such as 2026-02-30).
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Computes whole days from `fromDate` to `toDate` (toDate - fromDate).
 */
export function diffDaysUtc(fromDate, toDate) {
  const a = parseIsoDate(fromDate);
  const b = parseIsoDate(toDate);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

/**
 * Validates and normalizes a raw notice record while strictly separating
 * authoritative `sourceRecord` fields from `editorialExplanation`.
 * Returns `null` if required identifying fields are missing.
 */
export function normalizeNotice(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const src =
    raw.sourceRecord && typeof raw.sourceRecord === 'object'
      ? raw.sourceRecord
      : raw;

  const damId = typeof src.damId === 'string' ? src.damId.trim() : '';
  const damName = sanitizePublicText(src.damName || '', 160).text;
  if (!id || !damId || !damName) return null;

  const category = NOTICE_CATEGORIES.includes(src.noticeCategory)
    ? src.noticeCategory
    : 'routine_maintenance';
  const status = NOTICE_STATUSES.includes(src.status) ? src.status : 'active';
  const approvalStatus = APPROVAL_STATUSES.includes(src.approvalStatus)
    ? src.approvalStatus
    : 'pending_review';
  const publicReleaseApproved =
    Boolean(src.publicReleaseApproved) &&
    approvalStatus === 'approved_for_public_release';

  const sourceUrlCheck = validateOfficialUrl(src.sourceUrl);
  const sourceStatus =
    src.sourceStatus === 'unavailable' || !sourceUrlCheck.valid
      ? 'unavailable'
      : 'available';

  let officialBulletin = null;
  if (src.officialBulletin && typeof src.officialBulletin === 'object') {
    const bulletinUrlCheck = validateOfficialUrl(src.officialBulletin.url);
    const bulletinStatus =
      src.officialBulletin.status === 'unavailable' || !bulletinUrlCheck.valid
        ? 'unavailable'
        : 'available';
    officialBulletin = {
      name: sanitizePublicText(
        src.officialBulletin.name || 'Official reservoir / flood bulletin',
        180,
      ).text,
      url: bulletinUrlCheck.valid ? bulletinUrlCheck.url : null,
      status: bulletinStatus,
      issuedAt: parseIsoDate(src.officialBulletin.issuedAt)
        ? src.officialBulletin.issuedAt.trim()
        : null,
    };
  }

  const approvedSummaryRes = sanitizePublicText(src.approvedSummary || '', 600);
  const withdrawalRes = src.withdrawalReason
    ? sanitizePublicText(src.withdrawalReason, 350)
    : null;

  const revisionHistory = Array.isArray(src.revisionHistory)
    ? src.revisionHistory
        .filter((rev) => rev && typeof rev === 'object' && parseIsoDate(rev.date))
        .map((rev, idx) => {
          const prevCheck = validateOfficialUrl(rev.previousSourceUrl);
          const nextCheck = validateOfficialUrl(rev.newSourceUrl);
          return {
            revision:
              typeof rev.revision === 'number' && rev.revision > 0
                ? rev.revision
                : idx + 1,
            date: rev.date.trim(),
            changeType: String(rev.changeType || 'updated').slice(0, 40),
            summary: sanitizePublicText(rev.summary || '', 300).text,
            previousSourceUrl: prevCheck.valid ? prevCheck.url : null,
            newSourceUrl: nextCheck.valid ? nextCheck.url : null,
          };
        })
        .sort((a, b) => a.date.localeCompare(b.date) || a.revision - b.revision)
    : [];

  const localizedNames =
    src.damNameLocalized && typeof src.damNameLocalized === 'object'
      ? {
          hi: sanitizePublicText(src.damNameLocalized.hi || '', 160).text,
        }
      : {};

  const editorialRaw =
    raw.editorialExplanation && typeof raw.editorialExplanation === 'object'
      ? raw.editorialExplanation
      : {};

  return {
    id,
    sourceRecord: {
      damId,
      damName,
      damNameLocalized: localizedNames,
      authority:
        sanitizePublicText(src.authority || '', 180).text || 'Unspecified authority',
      riverBasin:
        sanitizePublicText(src.riverBasin || '', 140).text || 'Unspecified basin',
      district:
        sanitizePublicText(src.district || '', 120).text || 'Unspecified district',
      state: sanitizePublicText(src.state || '', 100).text || 'Unspecified state',
      jurisdiction:
        sanitizePublicText(src.jurisdiction || '', 180).text ||
        sanitizePublicText(src.state || '', 100).text ||
        'Unspecified jurisdiction',
      approvalStatus,
      publicReleaseApproved,
      noticeCategory: category,
      status,
      inspectionDate: parseIsoDate(src.inspectionDate)
        ? src.inspectionDate.trim()
        : null,
      noticeDate: parseIsoDate(src.noticeDate) ? src.noticeDate.trim() : null,
      effectiveDate: parseIsoDate(src.effectiveDate)
        ? src.effectiveDate.trim()
        : null,
      publicationDate: parseIsoDate(src.publicationDate)
        ? src.publicationDate.trim()
        : null,
      lastVerifiedDate: parseIsoDate(src.lastVerifiedDate)
        ? src.lastVerifiedDate.trim()
        : null,
      nextScheduledReviewDate: parseIsoDate(src.nextScheduledReviewDate)
        ? src.nextScheduledReviewDate.trim()
        : null,
      sourceName:
        sanitizePublicText(src.sourceName || '', 180).text || 'Official source',
      sourceUrl: sourceUrlCheck.valid ? sourceUrlCheck.url : null,
      sourceUrlInvalidReason: sourceUrlCheck.reason,
      sourceStatus,
      officialBulletin,
      approvedSummary: approvedSummaryRes.text,
      redactedOnImport:
        approvedSummaryRes.piiRedacted || approvedSummaryRes.securityRedacted,
      supersedesNoticeId:
        typeof src.supersedesNoticeId === 'string' && src.supersedesNoticeId.trim()
          ? src.supersedesNoticeId.trim()
          : null,
      supersededByNoticeId:
        typeof src.supersededByNoticeId === 'string' &&
        src.supersededByNoticeId.trim()
          ? src.supersededByNoticeId.trim()
          : null,
      withdrawalReason: withdrawalRes ? withdrawalRes.text : null,
      revisionHistory,
    },
    editorialExplanation: {
      en: sanitizePublicText(editorialRaw.en || '', 500).text,
      hi: sanitizePublicText(editorialRaw.hi || '', 500).text,
    },
  };
}

/**
 * Strictly excludes any record that is NOT explicitly approved for public
 * release by the responsible authority.
 */
export function filterPubliclyApprovedNotices(rawNotices) {
  if (!Array.isArray(rawNotices)) return [];
  return rawNotices
    .map(normalizeNotice)
    .filter(
      (notice) =>
        notice &&
        notice.sourceRecord.publicReleaseApproved === true &&
        notice.sourceRecord.approvalStatus === 'approved_for_public_release',
    );
}

/**
 * Returns localized dam name for UI display while keeping official English name
 * available for matching and verification.
 */
export function getLocalizedDamName(notice, language = 'en') {
  if (!notice) return '';
  const localized = notice.sourceRecord.damNameLocalized?.[language];
  return localized || notice.sourceRecord.damName;
}

/**
 * Evaluates verification freshness deterministically against `referenceDate`.
 * Emergency warnings use a stricter default threshold (3 days) than routine
 * maintenance notices (30 days).
 */
export function evaluateFreshness(
  notice,
  referenceDate = DEFAULT_REFERENCE_DATE,
  thresholds = DEFAULT_STALE_THRESHOLDS,
) {
  if (!notice) {
    return {
      state: 'missing_date',
      isStale: true,
      daysSinceVerified: null,
      thresholdDays: DEFAULT_STALE_THRESHOLDS.routine_maintenance,
      ageLabel: 'no date',
    };
  }

  const src = notice.sourceRecord;
  const thresholdDays =
    typeof thresholds === 'number'
      ? thresholds
      : thresholds?.[src.noticeCategory] ??
        DEFAULT_STALE_THRESHOLDS[src.noticeCategory] ??
        DEFAULT_STALE_THRESHOLDS.routine_maintenance;

  if (src.status === 'withdrawn') {
    return {
      state: 'withdrawn',
      isStale: false,
      daysSinceVerified: diffDaysUtc(src.lastVerifiedDate, referenceDate),
      thresholdDays,
      ageLabel: 'withdrawn',
    };
  }

  if (!src.lastVerifiedDate || !parseIsoDate(referenceDate)) {
    return {
      state: 'missing_date',
      isStale: true,
      daysSinceVerified: null,
      thresholdDays,
      ageLabel: 'missing date',
    };
  }

  const daysSinceVerified = diffDaysUtc(src.lastVerifiedDate, referenceDate);

  if (daysSinceVerified < 0) {
    return {
      state: 'future_date',
      isStale: true,
      daysSinceVerified,
      thresholdDays,
      ageLabel: `${Math.abs(daysSinceVerified)} day(s) ahead of reference date`,
    };
  }

  if (daysSinceVerified > thresholdDays) {
    return {
      state: 'stale',
      isStale: true,
      daysSinceVerified,
      thresholdDays,
      ageLabel: `${daysSinceVerified} days old (limit: ${thresholdDays} days)`,
    };
  }

  return {
    state: 'fresh',
    isStale: false,
    daysSinceVerified,
    thresholdDays,
    ageLabel: `${daysSinceVerified} day(s) old`,
  };
}

/**
 * Detects duplicate dam names across distinct `damId` values so users and
 * maintainers never confuse two different dams that share a name.
 */
export function detectDuplicateDamNames(notices) {
  const byName = new Map();
  for (const notice of Array.isArray(notices) ? notices : []) {
    const key = notice.sourceRecord.damName.trim().toLowerCase();
    if (!byName.has(key)) byName.set(key, new Map());
    const damMap = byName.get(key);
    if (!damMap.has(notice.sourceRecord.damId)) {
      damMap.set(notice.sourceRecord.damId, {
        damId: notice.sourceRecord.damId,
        damName: notice.sourceRecord.damName,
        district: notice.sourceRecord.district,
        state: notice.sourceRecord.state,
        authority: notice.sourceRecord.authority,
        riverBasin: notice.sourceRecord.riverBasin,
      });
    }
  }

  const duplicates = [];
  for (const [normalizedName, damMap] of byName.entries()) {
    if (damMap.size > 1) {
      const dams = Array.from(damMap.values());
      duplicates.push({
        normalizedName,
        displayName: dams[0].damName,
        damIds: dams.map((d) => d.damId),
        dams,
      });
    }
  }
  return duplicates;
}

/**
 * Detects river basins that span multiple states in the indexed directory.
 */
export function detectMultiStateBasins(notices) {
  const basinStates = new Map();
  for (const notice of Array.isArray(notices) ? notices : []) {
    const basin = notice.sourceRecord.riverBasin;
    const state = notice.sourceRecord.state;
    if (!basin || !state) continue;
    if (!basinStates.has(basin)) basinStates.set(basin, new Set());
    basinStates.get(basin).add(state);
  }

  const multiState = [];
  for (const [basin, stateSet] of basinStates.entries()) {
    if (stateSet.size > 1) {
      multiState.push({
        basin,
        states: Array.from(stateSet).sort((a, b) => a.localeCompare(b)),
      });
    }
  }
  return multiState.sort((a, b) => a.basin.localeCompare(b.basin));
}

/**
 * Detects conflicting current notices grouped by unique `damId` (never by name,
 * so duplicate dam names in different districts do NOT trigger false conflicts!).
 */
export function detectNoticeConflicts(notices) {
  const byDamId = new Map();
  for (const notice of Array.isArray(notices) ? notices : []) {
    const { status, damId } = notice.sourceRecord;
    if (status === 'superseded' || status === 'withdrawn') continue;
    if (!byDamId.has(damId)) byDamId.set(damId, []);
    byDamId.get(damId).push(notice);
  }

  const conflicts = [];
  for (const [damId, group] of byDamId.entries()) {
    if (group.length < 2) continue;
    const categories = new Set(group.map((n) => n.sourceRecord.noticeCategory));
    const statuses = new Set(group.map((n) => n.sourceRecord.status));
    if (categories.size > 1 || statuses.size > 1 || group.length > 1) {
      conflicts.push({
        damId,
        damName: group[0].sourceRecord.damName,
        noticeIds: group.map((n) => n.id),
        reason:
          categories.size > 1
            ? 'mixed_category'
            : statuses.size > 1
              ? 'mixed_status'
              : 'multiple_active_notices',
      });
    }
  }
  return conflicts;
}

export function getConflictForDamId(damId, conflicts) {
  return (Array.isArray(conflicts) ? conflicts : []).find(
    (c) => c.damId === damId,
  ) || null;
}

/**
 * Builds the ordered supersession chain for a given notice.
 */
export function buildNoticeChain(notice, allNotices) {
  if (!notice || !Array.isArray(allNotices)) return [];
  const byId = new Map(allNotices.map((n) => [n.id, n]));
  let root = notice;
  const visitedUp = new Set([root.id]);
  while (
    root.sourceRecord.supersedesNoticeId &&
    byId.has(root.sourceRecord.supersedesNoticeId) &&
    !visitedUp.has(root.sourceRecord.supersedesNoticeId)
  ) {
    root = byId.get(root.sourceRecord.supersedesNoticeId);
    visitedUp.add(root.id);
  }

  const chain = [];
  const visitedDown = new Set();
  let cur = root;
  while (cur && !visitedDown.has(cur.id)) {
    chain.push(cur);
    visitedDown.add(cur.id);
    const nextId = cur.sourceRecord.supersededByNoticeId;
    cur = nextId && byId.has(nextId) ? byId.get(nextId) : null;
  }
  return chain;
}

/**
 * Builds unique sorted filter facet options from publicly approved notices.
 */
export function buildFilterOptions(notices) {
  const safe = Array.isArray(notices) ? notices : [];
  const uniqueSorted = (selector) =>
    Array.from(new Set(safe.map(selector).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b),
    );

  return {
    authorities: uniqueSorted((n) => n.sourceRecord.authority),
    basins: uniqueSorted((n) => n.sourceRecord.riverBasin),
    states: uniqueSorted((n) => n.sourceRecord.state),
    districts: uniqueSorted((n) => n.sourceRecord.district),
    categories: NOTICE_CATEGORIES,
    statuses: NOTICE_STATUSES,
  };
}

/**
 * Filters notices by search query, authority, river basin, state, district,
 * notice category, status, staleness, and history inclusion.
 */
export function filterNotices(
  notices,
  filters = {},
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    thresholds = DEFAULT_STALE_THRESHOLDS,
  } = {},
) {
  const safe = Array.isArray(notices) ? notices : [];
  const query = String(filters.query || '').trim().toLowerCase();
  const authority = filters.authority || 'all';
  const basin = filters.basin || 'all';
  const state = filters.state || 'all';
  const district = filters.district || 'all';
  const category = filters.category || 'all';
  const status = filters.status || 'all';
  const staleOnly = Boolean(filters.staleOnly);
  const includeHistory =
    filters.includeHistory === undefined ? true : Boolean(filters.includeHistory);

  return safe.filter((notice) => {
    const src = notice.sourceRecord;
    const isHistorical =
      src.status === 'superseded' || src.status === 'withdrawn';

    if (!includeHistory && status === 'all' && isHistorical) {
      return false;
    }
    if (authority !== 'all' && src.authority !== authority) return false;
    if (basin !== 'all' && src.riverBasin !== basin) return false;
    if (state !== 'all' && src.state !== state) return false;
    if (district !== 'all' && src.district !== district) return false;
    if (category !== 'all' && src.noticeCategory !== category) return false;
    if (status !== 'all' && src.status !== status) return false;

    if (staleOnly) {
      const freshness = evaluateFreshness(notice, referenceDate, thresholds);
      if (!freshness.isStale) return false;
    }

    if (query) {
      const haystack = [
        notice.id,
        src.damId,
        src.damName,
        src.damNameLocalized?.hi || '',
        src.authority,
        src.riverBasin,
        src.district,
        src.state,
        src.jurisdiction,
        src.approvedSummary,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Computes summary dashboard metrics from publicly approved notices.
 */
export function computeSummaryMetrics(
  notices,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    thresholds = DEFAULT_STALE_THRESHOLDS,
    conflicts,
    duplicateNames,
    multiStateBasins,
  } = {},
) {
  const safe = Array.isArray(notices) ? notices : [];
  const resolvedConflicts = conflicts ?? detectNoticeConflicts(safe);
  const resolvedDuplicates = duplicateNames ?? detectDuplicateDamNames(safe);
  const resolvedMultiState = multiStateBasins ?? detectMultiStateBasins(safe);

  let emergencyActive = 0;
  let routineCurrent = 0;
  let staleCount = 0;
  let withdrawnCount = 0;
  let unavailableCount = 0;

  for (const notice of safe) {
    const src = notice.sourceRecord;
    const isHistorical =
      src.status === 'superseded' || src.status === 'withdrawn';
    if (src.status === 'withdrawn') withdrawnCount += 1;
    if (!isHistorical && src.noticeCategory === 'emergency_warning') {
      emergencyActive += 1;
    }
    if (!isHistorical && src.noticeCategory === 'routine_maintenance') {
      routineCurrent += 1;
    }
    const freshness = evaluateFreshness(notice, referenceDate, thresholds);
    if (freshness.isStale) staleCount += 1;
    if (
      src.sourceStatus === 'unavailable' ||
      (src.officialBulletin && src.officialBulletin.status === 'unavailable')
    ) {
      unavailableCount += 1;
    }
  }

  return {
    totalPublicNotices: safe.length,
    emergencyActive,
    routineCurrent,
    staleCount,
    withdrawnCount,
    conflictCount: resolvedConflicts.length,
    multiStateBasinCount: resolvedMultiState.length,
    duplicateDamNameCount: resolvedDuplicates.length,
    unavailableCount,
  };
}

/**
 * Returns verified public emergency contacts filtered by safe helpline rules.
 */
export function getVerifiedEmergencyContacts() {
  return PUBLIC_EMERGENCY_CONTACTS.filter(
    (c) =>
      isAllowedPublicPhone(c.number) && validateOfficialUrl(c.url).valid,
  );
}

/**
 * Builds a plain-text printable Emergency Information Card for a selected
 * notice. Safe for clipboard copy, `<pre>` preview, and `@media print`.
 */
export function buildPrintableEmergencyCard(
  notice,
  {
    referenceDate = DEFAULT_REFERENCE_DATE,
    thresholds = DEFAULT_STALE_THRESHOLDS,
    isDuplicateName = false,
  } = {},
) {
  const contacts = getVerifiedEmergencyContacts();
  const lines = [
    'PUBLIC DAM SAFETY — EMERGENCY INFORMATION CARD',
    '==============================================',
    'NOTICE: Illustrative sample data — verify live alerts with official authorities.',
    '',
  ];

  if (notice) {
    const src = notice.sourceRecord;
    const freshness = evaluateFreshness(notice, referenceDate, thresholds);
    lines.push(
      `Dam Name: ${src.damName}`,
      `Unique Dam ID: ${src.damId}`,
      `Notice ID: ${notice.id}`,
      `Category: ${
        src.noticeCategory === 'emergency_warning'
          ? 'EMERGENCY WARNING'
          : 'Routine maintenance / inspection'
      }`,
      `Status: ${src.status.toUpperCase()}`,
      `Authority: ${src.authority}`,
      `River Basin: ${src.riverBasin}`,
      `District / State: ${src.district}, ${src.state}`,
      `Effective Date: ${src.effectiveDate || 'Not recorded'}`,
      `Published Date: ${src.publicationDate || 'Not recorded'}`,
      `Last Verified Date: ${src.lastVerifiedDate || 'MISSING'}`,
      `Freshness Check (as of ${referenceDate}): ${freshness.state.toUpperCase()} (${freshness.ageLabel})`,
    );

    if (isDuplicateName) {
      lines.push(
        `DUPLICATE NAME WARNING: Confirm Dam ID ${src.damId} and district ${src.district}.`,
      );
    }
    if (src.status === 'withdrawn') {
      lines.push(
        `WITHDRAWN: Do NOT act on this notice. Reason: ${src.withdrawalReason || 'Withdrawn by authority.'}`,
      );
    }
    if (src.status === 'superseded') {
      lines.push(
        `SUPERSEDED: Replaced by ${src.supersededByNoticeId || 'a newer notice'}. Do NOT use as current guidance.`,
      );
    }
    if (src.sourceStatus === 'available' && src.sourceUrl) {
      lines.push(`Official Source URL: ${src.sourceUrl}`);
    } else {
      lines.push('Official Source URL: UNAVAILABLE — check parent authority portal.');
    }
    if (
      src.officialBulletin?.status === 'available' &&
      src.officialBulletin?.url
    ) {
      lines.push(`Official Bulletin URL: ${src.officialBulletin.url}`);
    } else {
      lines.push('Official Bulletin URL: UNAVAILABLE — check https://cwc.gov.in/');
    }
    lines.push('', `Approved Summary: ${src.approvedSummary}`);
  } else {
    lines.push('No specific dam notice selected. General emergency contacts below.');
  }

  lines.push('', 'OFFICIAL EMERGENCY CONTACTS (INDIA)');
  lines.push('-----------------------------------');
  for (const c of contacts) {
    lines.push(`- ${c.label.en}: ${c.number} (${c.url})`);
  }
  lines.push('- Official Alert Portal: https://sachet.ndma.gov.in/');
  lines.push('- Flood Forecasting / CWC: https://cwc.gov.in/');
  lines.push('- Non-emergency Grievance (CPGRAMS): https://pgportal.gov.in/');

  return lines.join('\n');
}

/**
 * Simulated async notice loader supporting failure testing & retry journeys.
 */
export async function fetchDamSafetyNotices({
  simulateFailure = false,
  dataset = SAMPLE_DAM_SAFETY_NOTICES,
} = {}) {
  if (simulateFailure) {
    throw new Error(
      'Unable to reach the dam safety notice feed (source timeout).',
    );
  }
  return filterPubliclyApprovedNotices(dataset);
}
