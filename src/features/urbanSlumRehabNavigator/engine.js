/**
 * @file engine.js
 * @description Pure domain logic for freshness evaluation, multi-jurisdiction
 * and ward-wise filtering, notice version-chain diffing, objection-window math,
 * checklist progress, anonymized draft-vs-final comparison, and segregated
 * PII-redacted exports (#6439).
 */

import {
  CATALOG_REFERENCE_DATE,
  CLOSING_SOON_DAYS,
  LOCAL_UPDATE_STALE_DAYS,
  NON_AUTHORITY_DISCLAIMER,
  RULE_TIERS,
  VERIFIED_RULE_STALE_DAYS,
} from './catalog.js';
import { maskReferenceCode, neutralizeCsvCell, redactSensitiveInfo } from './privacy.js';
import {
  addIsoDays,
  diffIsoDays,
  isValidIsoDate,
  validateObjectionWindowInput,
} from './schemas.js';

export const FRESHNESS_META = Object.freeze({
  current: { label: 'Verified & Current', tone: 'verified', isActionable: true },
  stale: { label: 'Stale — Re-verify Live Portal', tone: 'warn', isActionable: false },
  unavailable: { label: 'Source Unavailable', tone: 'error', isActionable: false },
  conflicting: { label: 'Conflicting Circulars', tone: 'error', isActionable: false },
  unverified: { label: 'Unverified — No Check Date', tone: 'warn', isActionable: false },
  superseded: { label: 'Superseded by Newer Version', tone: 'muted', isActionable: false },
});

function normText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * Evaluate the freshness and trustworthiness state of any jurisdiction, ward,
 * source, or notice record without silently dropping stale or unavailable entries.
 */
export function evaluateFreshness(record, asOfDate = CATALOG_REFERENCE_DATE) {
  const isLocal = record?.ruleTier === 'local_update';
  const thresholdDays = isLocal ? LOCAL_UPDATE_STALE_DAYS : VERIFIED_RULE_STALE_DAYS;
  const explicitStatus = record?.sourceStatus || '';
  const lastVerifiedAt = record?.lastVerifiedAt || null;

  if (explicitStatus === 'superseded') {
    return {
      status: 'superseded',
      ...FRESHNESS_META.superseded,
      ageDays: lastVerifiedAt ? diffIsoDays(lastVerifiedAt, asOfDate) : null,
      thresholdDays,
      isStale: false,
      reason: 'Replaced by a newer notice version; preserved for historical audit.',
    };
  }
  if (explicitStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ...FRESHNESS_META.unavailable,
      ageDays: lastVerifiedAt ? diffIsoDays(lastVerifiedAt, asOfDate) : null,
      thresholdDays,
      isStale: true,
      reason: 'Official PDF or circular could not be reached during the last check; do not infer dates from this entry.',
    };
  }
  if (explicitStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ...FRESHNESS_META.conflicting,
      ageDays: lastVerifiedAt ? diffIsoDays(lastVerifiedAt, asOfDate) : null,
      thresholdDays,
      isStale: true,
      reason: 'Overlapping notices disagree on a key term or date; verify the signed governing order directly with the authority.',
    };
  }
  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt) || explicitStatus === 'unverified') {
    return {
      status: 'unverified',
      ...FRESHNESS_META.unverified,
      ageDays: null,
      thresholdDays,
      isStale: true,
      reason: 'No verified check date is recorded yet. Confirm directly on the official .gov.in / .nic.in portal.',
    };
  }

  const ageDays = diffIsoDays(lastVerifiedAt, asOfDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'unverified',
      ...FRESHNESS_META.unverified,
      ageDays,
      thresholdDays,
      isStale: true,
      reason: 'Verification date is ahead of the selected reference date or invalid; confirm live.',
    };
  }
  if (explicitStatus === 'stale' || ageDays > thresholdDays) {
    return {
      status: 'stale',
      ...FRESHNESS_META.stale,
      ageDays,
      thresholdDays,
      isStale: true,
      reason: `Last checked ${ageDays} day(s) ago (over the ${thresholdDays}-day ${isLocal ? 'local-update' : 'verified-rule'} threshold). Re-verify before acting.`,
    };
  }

  return {
    status: 'current',
    ...FRESHNESS_META.current,
    ageDays,
    thresholdDays,
    isStale: false,
    reason: `Last verified ${ageDays} day(s) ago (within ${thresholdDays}-day threshold).`,
  };
}

/**
 * Filter multi-state authorities by state, district, department, service track, freshness, and query.
 */
export function filterJurisdictions(jurisdictions, filters = {}, asOfDate = CATALOG_REFERENCE_DATE) {
  const q = normText(filters.query);
  return jurisdictions.filter((item) => {
    if (filters.state && filters.state !== 'all' && item.state !== filters.state) return false;
    if (filters.district && filters.district !== 'all' && item.district !== filters.district) return false;
    if (filters.department && filters.department !== 'all' && item.department !== filters.department) return false;
    if (
      filters.serviceTrack &&
      filters.serviceTrack !== 'all' &&
      !item.serviceTracks.includes(filters.serviceTrack)
    ) {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const f = evaluateFreshness(item, asOfDate);
      if (f.status !== filters.freshness) return false;
    }
    if (q) {
      const haystack = [
        item.state,
        item.district,
        item.department,
        item.authorityName,
        item.jurisdictionLabel,
        item.scopeNote,
        ...(item.verifiedStatutes || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filter ward-wise official links by state, district, ward, authority, service track, freshness, and query.
 */
export function filterWardLinks(wards, filters = {}, asOfDate = CATALOG_REFERENCE_DATE) {
  const q = normText(filters.query);
  return wards.filter((ward) => {
    if (filters.state && filters.state !== 'all' && ward.state !== filters.state) return false;
    if (filters.district && filters.district !== 'all' && ward.district !== filters.district) return false;
    if (filters.ward && filters.ward !== 'all' && ward.wardLabel !== filters.ward) return false;
    if (filters.authorityId && filters.authorityId !== 'all' && ward.authorityId !== filters.authorityId) {
      return false;
    }
    if (
      filters.serviceTrack &&
      filters.serviceTrack !== 'all' &&
      !ward.serviceTracks.includes(filters.serviceTrack)
    ) {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const f = evaluateFreshness(ward, asOfDate);
      if (f.status !== filters.freshness) return false;
    }
    if (q) {
      const haystack = [
        ward.state,
        ward.district,
        ward.wardLabel,
        ward.officeRole,
        ward.note,
        ward.portalUrl,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filter versioned notices while keeping verified_rule and local_update clearly separable.
 */
export function filterNotices(notices, filters = {}, asOfDate = CATALOG_REFERENCE_DATE) {
  const q = normText(filters.query);
  return notices.filter((notice) => {
    if (filters.state && filters.state !== 'all' && notice.state !== filters.state) return false;
    if (filters.district && filters.district !== 'all' && notice.district !== filters.district) return false;
    if (filters.ward && filters.ward !== 'all' && notice.wardLabel !== filters.ward) return false;
    if (filters.stageId && filters.stageId !== 'all' && notice.stageId !== filters.stageId) return false;
    if (filters.ruleTier && filters.ruleTier !== 'all' && notice.ruleTier !== filters.ruleTier) return false;

    const fresh = evaluateFreshness(notice, asOfDate);
    if (!filters.includeSuperseded && fresh.status === 'superseded' && filters.freshness !== 'superseded') {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all' && fresh.status !== filters.freshness) {
      return false;
    }
    if (q) {
      const haystack = [
        notice.title,
        notice.summary,
        notice.versionLabel,
        notice.state,
        notice.district,
        notice.wardLabel,
        notice.jurisdictionLabel,
        notice.amendmentNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Group notices into ordered version chains and compute field-level diffs between
 * consecutive versions so superseded history is preserved transparently.
 */
export function buildNoticeVersionChains(notices, asOfDate = CATALOG_REFERENCE_DATE) {
  const groups = new Map();
  for (const notice of notices) {
    const key = notice.noticeSeriesId || notice.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(notice);
  }

  const chains = [];
  for (const [seriesId, items] of groups.entries()) {
    const ordered = [...items].sort((a, b) => {
      if (a.versionNumber !== b.versionNumber) return a.versionNumber - b.versionNumber;
      return String(a.publishedAt).localeCompare(String(b.publishedAt));
    });

    const versions = ordered.map((item, idx) => {
      const freshness = evaluateFreshness(item, asOfDate);
      const changesFromPrev = [];
      if (idx > 0) {
        const prev = ordered[idx - 1];
        if (prev.stageId !== item.stageId) {
          changesFromPrev.push(`Stage changed: ${prev.stageId} → ${item.stageId}`);
        }
        if ((prev.objectionDeadline || 'None') !== (item.objectionDeadline || 'None')) {
          changesFromPrev.push(
            `Illustrative deadline: ${prev.objectionDeadline || 'None'} → ${item.objectionDeadline || 'None'}`,
          );
        }
        if ((prev.objectionWindowDays ?? 'None') !== (item.objectionWindowDays ?? 'None')) {
          changesFromPrev.push(
            `Window days: ${prev.objectionWindowDays ?? 'None'} → ${item.objectionWindowDays ?? 'None'}`,
          );
        }
        if (prev.effectiveAt !== item.effectiveAt) {
          changesFromPrev.push(`Effective date: ${prev.effectiveAt || 'None'} → ${item.effectiveAt || 'None'}`);
        }
      }
      return {
        ...item,
        freshness,
        changesFromPrev,
      };
    });

    const hasConflict = versions.some((v) => v.freshness.status === 'conflicting');
    const supersededCount = versions.filter((v) => v.freshness.status === 'superseded').length;
    const latest = versions[versions.length - 1];

    chains.push({
      seriesId,
      title: latest.title,
      state: latest.state,
      wardLabel: latest.wardLabel,
      ruleTier: latest.ruleTier,
      latest,
      hasConflict,
      supersededCount,
      versions,
    });
  }

  return chains.sort((a, b) => String(b.latest.publishedAt).localeCompare(String(a.latest.publishedAt)));
}

/**
 * Compute an informational objection-window timeline from a user-supplied official
 * notice date and duration (plus optional extension/holiday buffer).
 */
export function computeObjectionWindow(input) {
  const check = validateObjectionWindowInput(input);
  if (!check.valid) {
    return {
      valid: false,
      fieldErrors: check.fieldErrors,
      windowState: 'invalid',
      computedDeadline: '',
      daysRemaining: null,
      elapsedDays: null,
      totalDays: null,
      advisory: '',
    };
  }

  const { noticeDate, asOfDate, windowDays, holidayBufferDays, explicitDeadline } = check.normalized;
  const derivedDeadline = addIsoDays(noticeDate, windowDays + holidayBufferDays);
  const computedDeadline = explicitDeadline || derivedDeadline;
  const totalDays = diffIsoDays(noticeDate, computedDeadline);
  const elapsedDays = diffIsoDays(noticeDate, asOfDate);
  const daysRemaining = diffIsoDays(asOfDate, computedDeadline);

  let windowState = 'open';
  if (elapsedDays < 0) {
    windowState = 'not_started';
  } else if (daysRemaining < 0) {
    windowState = 'passed';
  } else if (daysRemaining === 0) {
    windowState = 'due_today';
  } else if (daysRemaining <= CLOSING_SOON_DAYS) {
    windowState = 'closing_soon';
  }

  const diffNotice =
    explicitDeadline && explicitDeadline !== derivedDeadline
      ? `Explicit notice deadline (${explicitDeadline}) overrides formula date (${derivedDeadline}). `
      : '';

  return {
    valid: true,
    fieldErrors: {},
    windowState,
    computedDeadline,
    derivedDeadline,
    daysRemaining,
    elapsedDays,
    totalDays,
    advisory:
      `${diffNotice}Informational estimate only — Civic Help Setu does not verify official working days, gazetted holidays, or corrigenda. Confirm the exact closing time from the signed official notice.`,
  };
}

/**
 * Compute document checklist progress overall and for required items.
 */
export function computeChecklistProgress(items, checkedIds = [], stageFilter = 'all', trackFilter = 'all') {
  const checkedSet = new Set(checkedIds);
  const filtered = items.filter((item) => {
    if (stageFilter !== 'all' && item.stageId !== stageFilter) return false;
    if (trackFilter !== 'all' && !item.applicableTracks.includes(trackFilter)) return false;
    return true;
  });

  const required = filtered.filter((item) => item.requirementLevel === 'commonly_required');
  const checked = filtered.filter((item) => checkedSet.has(item.id)).length;
  const requiredChecked = required.filter((item) => checkedSet.has(item.id)).length;
  const total = filtered.length;
  const percent = total > 0 ? Math.round((checked / total) * 100) : 0;

  return {
    items: filtered,
    total,
    checked,
    remaining: total - checked,
    percent,
    requiredTotal: required.length,
    requiredChecked,
  };
}

/**
 * Compare user-entered records grouped by non-personal projectKey to surface
 * chronology jumps (draft -> objection -> final/allotment) safely.
 */
export function summarizeUserTimelineByProject(userEntries = []) {
  const groups = new Map();
  for (const entry of userEntries) {
    const key = normText(entry.projectKey) || 'unassigned-cluster';
    if (!groups.has(key)) {
      groups.set(key, {
        projectKey: redactSensitiveInfo(entry.projectKey || 'Unassigned Cluster'),
        entries: [],
      });
    }
    groups.get(key).entries.push({
      ...entry,
      maskedReference: maskReferenceCode(entry.referenceCode || ''),
      entrySource: 'user_entered',
    });
  }

  return [...groups.values()].map((group) => {
    const ordered = [...group.entries].sort((a, b) => {
      const da = a.eventDate || '9999-99-99';
      const db = b.eventDate || '9999-99-99';
      if (da !== db) return da.localeCompare(db);
      return String(a.id).localeCompare(String(b.id));
    });
    const types = new Set(ordered.map((e) => e.recordType));
    return {
      ...group,
      entries: ordered,
      hasDraftAndObjection: types.has('draft_list') && types.has('objection_filing'),
      hasAllotment: types.has('allotment_comm') || types.has('final_list'),
      undatedCount: ordered.filter((e) => !e.eventDate).length,
    };
  });
}

/**
 * Count freshness statuses across authorities and notices for dashboard summary banners.
 */
export function summarizeFreshnessCounts(records = [], asOfDate = CATALOG_REFERENCE_DATE) {
  const counts = {
    total: records.length,
    current: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    unverified: 0,
    superseded: 0,
    needsAttention: 0,
  };
  for (const record of records) {
    const status = evaluateFreshness(record, asOfDate).status;
    counts[status] = (counts[status] || 0) + 1;
    if (['stale', 'unavailable', 'conflicting', 'unverified'].includes(status)) {
      counts.needsAttention += 1;
    }
  }
  return counts;
}

/**
 * Build a strictly segregated export payload separating verified official rules,
 * local ward updates, and user-entered private notes (all PII-redacted).
 */
export function buildSegregatedExport({
  asOfDate = CATALOG_REFERENCE_DATE,
  filters = {},
  jurisdictions = [],
  wards = [],
  notices = [],
  checklistItems = [],
  checkedDocIds = [],
  userEntries = [],
}) {
  const checkedSet = new Set(checkedDocIds);

  const verifiedOfficialRules = notices
    .filter((n) => n.ruleTier === 'verified_rule')
    .map((n) => ({
      id: n.id,
      ruleTier: n.ruleTier,
      tierLabel: RULE_TIERS.verified_rule.label,
      title: n.title,
      state: n.state,
      jurisdictionLabel: n.jurisdictionLabel,
      versionLabel: n.versionLabel,
      publishedAt: n.publishedAt,
      lastVerifiedAt: n.lastVerifiedAt,
      freshnessStatus: evaluateFreshness(n, asOfDate).status,
      sourceUrl: n.sourceUrl,
    }));

  const localWardUpdates = notices
    .filter((n) => n.ruleTier === 'local_update')
    .map((n) => ({
      id: n.id,
      ruleTier: n.ruleTier,
      tierLabel: RULE_TIERS.local_update.label,
      title: n.title,
      state: n.state,
      wardLabel: n.wardLabel,
      versionLabel: n.versionLabel,
      publishedAt: n.publishedAt,
      objectionDeadline: n.objectionDeadline || null,
      lastVerifiedAt: n.lastVerifiedAt,
      freshnessStatus: evaluateFreshness(n, asOfDate).status,
      sourceUrl: n.sourceUrl,
      amendmentNote: n.amendmentNote,
    }));

  const officialAuthorities = jurisdictions.map((a) => ({
    id: a.id,
    authorityName: a.authorityName,
    state: a.state,
    district: a.district,
    department: a.department,
    freshnessStatus: evaluateFreshness(a, asOfDate).status,
    lastVerifiedAt: a.lastVerifiedAt,
    officialUrls: a.sources.map((s) => s.url),
  }));

  const wardLinks = wards.map((w) => ({
    id: w.id,
    state: w.state,
    district: w.district,
    wardLabel: w.wardLabel,
    officeRole: w.officeRole,
    portalUrl: w.portalUrl,
    statusUrl: w.statusUrl || null,
    verificationScope: w.verificationScope,
    freshnessStatus: evaluateFreshness(w, asOfDate).status,
    lastVerifiedAt: w.lastVerifiedAt,
  }));

  const userEnteredRecords = userEntries.map((entry) => ({
    id: entry.id,
    entrySource: 'user_entered',
    officialVerificationStatus: 'Not verified — user-entered private note only',
    isSyntheticSample: Boolean(entry.isSyntheticSample),
    label: redactSensitiveInfo(entry.label || ''),
    projectKey: redactSensitiveInfo(entry.projectKey || ''),
    maskedReference: maskReferenceCode(entry.referenceCode || ''),
    recordType: entry.recordType,
    stageId: entry.stageId,
    state: redactSensitiveInfo(entry.state || ''),
    wardLabel: redactSensitiveInfo(entry.wardLabel || ''),
    eventDate: entry.eventDate || null,
    deadlineDate: entry.deadlineDate || null,
    note: redactSensitiveInfo(entry.eligibilityNote || ''),
  }));

  const checklistSummary = {
    completedCount: checklistItems.filter((item) => checkedSet.has(item.id)).length,
    totalCount: checklistItems.length,
    completedLabels: checklistItems
      .filter((item) => checkedSet.has(item.id))
      .map((item) => item.label),
  };

  return {
    schema: 'civic-help-setu.urban-slum-rehab-navigator.export.v1',
    generatedAt: asOfDate,
    disclaimer: NON_AUTHORITY_DISCLAIMER,
    activeFilters: filters,
    verified_official_reference: {
      authorities: officialAuthorities,
      ward_links: wardLinks,
      rules: verifiedOfficialRules,
    },
    local_updates: localWardUpdates,
    user_entered_notes: {
      warning: 'User-entered notes are private resident reminders — NOT official government status.',
      checklist: checklistSummary,
      records: userEnteredRecords,
    },
  };
}

/**
 * Render a plain-text printable summary from the segregated export payload.
 */
export function buildTextSummary(payload) {
  const lines = [
    'URBAN SLUM REHABILITATION SURVEY, OBJECTION & ALLOTMENT NAVIGATOR SUMMARY',
    `Reference Date: ${payload.generatedAt}`,
    '',
    'DISCLAIMER:',
    payload.disclaimer,
    '',
    '=== 1. VERIFIED OFFICIAL RULES & AUTHORITIES ===',
  ];

  if (payload.verified_official_reference.rules.length === 0) {
    lines.push('  (No verified rule entries matched current filters.)');
  } else {
    for (const rule of payload.verified_official_reference.rules) {
      lines.push(
        `  - [${rule.freshnessStatus.toUpperCase()}] ${rule.title} (${rule.state}) | Verified: ${rule.lastVerifiedAt || 'Not yet verified'} | ${rule.sourceUrl}`,
      );
    }
  }

  lines.push('', '=== 2. LOCAL / WARD UPDATES (VERIFY LIVE SIGNED COPY) ===');
  if (payload.local_updates.length === 0) {
    lines.push('  (No local update entries matched current filters.)');
  } else {
    for (const upd of payload.local_updates) {
      lines.push(
        `  - [${upd.freshnessStatus.toUpperCase()}] ${upd.versionLabel}: ${upd.title} (${upd.wardLabel}) | Published: ${upd.publishedAt} | Last Checked: ${upd.lastVerifiedAt || 'Not yet verified'} | ${upd.sourceUrl}`,
      );
    }
  }

  lines.push('', '=== 3. USER-ENTERED PRIVATE NOTES (NOT OFFICIAL STATUS) ===');
  lines.push(
    `  Checklist progress: ${payload.user_entered_notes.checklist.completedCount} / ${payload.user_entered_notes.checklist.totalCount} items ticked.`,
  );
  if (payload.user_entered_notes.records.length === 0) {
    lines.push('  (No private reference records entered.)');
  } else {
    for (const rec of payload.user_entered_notes.records) {
      lines.push(
        `  - [USER-ENTERED${rec.isSyntheticSample ? ' / SYNTHETIC SAMPLE' : ''}] ${rec.label} | Ref: ${rec.maskedReference || 'None'} | Stage: ${rec.stageId} | Date: ${rec.eventDate || 'Undated'} | ${rec.note}`,
      );
    }
  }

  return lines.join('\n');
}

/**
 * Render a spreadsheet-safe CSV export with formula injection neutralization.
 */
export function buildCsvExport(payload) {
  const header = [
    'Section',
    'Trust Tier',
    'Freshness / Status',
    'Title / Label',
    'State / Jurisdiction',
    'Ward / Cluster',
    'Date',
    'Last Verified',
    'Masked Ref / Source URL',
    'Notes',
  ];

  const rows = [header.map(neutralizeCsvCell).join(',')];

  for (const rule of payload.verified_official_reference.rules) {
    rows.push(
      [
        'verified_official_reference',
        'Verified Official Rule',
        rule.freshnessStatus,
        rule.title,
        rule.state,
        rule.jurisdictionLabel,
        rule.publishedAt,
        rule.lastVerifiedAt || 'Unverified',
        rule.sourceUrl,
        '',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  for (const upd of payload.local_updates) {
    rows.push(
      [
        'local_updates',
        'Local / Ward Update',
        upd.freshnessStatus,
        `${upd.versionLabel}: ${upd.title}`,
        upd.state,
        upd.wardLabel,
        upd.publishedAt,
        upd.lastVerifiedAt || 'Unverified',
        upd.sourceUrl,
        upd.amendmentNote || '',
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  for (const rec of payload.user_entered_notes.records) {
    rows.push(
      [
        'user_entered_notes',
        rec.isSyntheticSample ? 'User-Entered (Synthetic Sample)' : 'User-Entered (Not Official)',
        'not_official_status',
        rec.label,
        rec.state,
        rec.wardLabel || rec.projectKey,
        rec.eventDate || '',
        'N/A',
        rec.maskedReference,
        rec.note,
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}
