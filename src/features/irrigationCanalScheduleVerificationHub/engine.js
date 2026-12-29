/**
 * @file engine.js
 * @description Pure deterministic verification engine for freshness evaluation,
 * conflict & superseding chain detection, jurisdiction fallback resolution,
 * segregated community/correction builders, filtering, and safe CSV/JSON exports
 * (#7492).
 */

import {
  AUTHORITY_TIERS,
  CANAL_SYSTEMS,
  JURISDICTIONS,
  NON_GOVERNMENT_DISCLAIMER,
  OFFICIAL_NOTICES,
  OFFICIAL_SOURCES,
  VERIFICATION_CHECKLIST,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  redactSensitiveText,
  sanitizeCsvCell,
  sanitizePlainExportText,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  VERIFICATION_STATES,
  diffDaysUtc,
  isValidIsoDate,
} from './schema.js';

export function evaluateNoticeVerification(notice, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (!notice || notice.isUnavailable) {
    return {
      status: 'unavailable_record',
      meta: VERIFICATION_STATES.unavailable_record,
      daysSinceVerified: null,
      isExpired: false,
      isConfirmedFact: false,
      reviewReason: 'Official notice file or schedule dates could not be verified. Do not infer release dates.',
    };
  }

  if (notice.supersededByNoticeId) {
    return {
      status: 'superseded',
      meta: VERIFICATION_STATES.superseded,
      daysSinceVerified: diffDaysUtc(notice.lastVerifiedDate, refDate),
      isExpired: false,
      isConfirmedFact: false,
      reviewReason: `Superseded by notice ${notice.supersededByNoticeId}. Use the newer notice instead.`,
    };
  }

  if (Array.isArray(notice.conflictWithNoticeIds) && notice.conflictWithNoticeIds.length > 0) {
    return {
      status: 'conflicting_notices',
      meta: VERIFICATION_STATES.conflicting_notices,
      daysSinceVerified: diffDaysUtc(notice.lastVerifiedDate, refDate),
      isExpired: false,
      isConfirmedFact: false,
      reviewReason: `Conflicts with ${notice.conflictWithNoticeIds.join(', ')}. Hold reliance until reconciled by the division.`,
    };
  }

  const daysSinceVerified = diffDaysUtc(notice.lastVerifiedDate, refDate);
  if (daysSinceVerified === null || daysSinceVerified < 0) {
    return {
      status: 'stale_needs_reverification',
      meta: VERIFICATION_STATES.stale_needs_reverification,
      daysSinceVerified,
      isExpired: false,
      isConfirmedFact: false,
      reviewReason: 'Verification timestamp is missing or inconsistent with the reference date.',
    };
  }

  const isExpired =
    isValidIsoDate(notice.effectiveTo) &&
    diffDaysUtc(notice.effectiveTo, refDate) > FRESHNESS_THRESHOLDS.expiryGraceDays;

  if (daysSinceVerified > FRESHNESS_THRESHOLDS.staleDays || isExpired) {
    return {
      status: 'stale_needs_reverification',
      meta: VERIFICATION_STATES.stale_needs_reverification,
      daysSinceVerified,
      isExpired,
      isConfirmedFact: false,
      reviewReason: isExpired
        ? `Schedule window ended on ${notice.effectiveTo}. Check for a newer seasonal notice.`
        : `Last verified ${daysSinceVerified} days ago (exceeds ${FRESHNESS_THRESHOLDS.staleDays}-day threshold).`,
    };
  }

  if (daysSinceVerified > FRESHNESS_THRESHOLDS.agingDays) {
    return {
      status: 'aging_review_due',
      meta: VERIFICATION_STATES.aging_review_due,
      daysSinceVerified,
      isExpired: false,
      isConfirmedFact: false,
      reviewReason: `Last verified ${daysSinceVerified} days ago (re-check recommended after ${FRESHNESS_THRESHOLDS.agingDays} days).`,
    };
  }

  return {
    status: 'verified_current',
    meta: VERIFICATION_STATES.verified_current,
    daysSinceVerified,
    isExpired: false,
    isConfirmedFact: true,
    reviewReason: `Verified ${daysSinceVerified} day(s) ago against official HTTPS portal reference.`,
  };
}

export function evaluateSourceHealth(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (!source || source.isUnavailable || source.recordStatus === 'unavailable') {
    return {
      status: 'unavailable_record',
      meta: VERIFICATION_STATES.unavailable_record,
      daysSinceVerified: null,
      reason: 'Source record or PDF attachment could not be retrieved.',
    };
  }

  if (source.recordStatus === 'superseded') {
    return {
      status: 'superseded',
      meta: VERIFICATION_STATES.superseded,
      daysSinceVerified: diffDaysUtc(source.lastVerifiedDate, refDate),
      reason: 'Archived for traceability; follow the superseding official source.',
    };
  }

  if (source.hasConflict) {
    return {
      status: 'conflicting_notices',
      meta: VERIFICATION_STATES.conflicting_notices,
      daysSinceVerified: diffDaysUtc(source.lastVerifiedDate, refDate),
      reason: 'Source hosts conflicting official notices pending reconciliation.',
    };
  }

  const daysSinceVerified = diffDaysUtc(source.lastVerifiedDate, refDate);
  if (daysSinceVerified === null || daysSinceVerified < 0 || daysSinceVerified > FRESHNESS_THRESHOLDS.staleDays) {
    return {
      status: 'stale_needs_reverification',
      meta: VERIFICATION_STATES.stale_needs_reverification,
      daysSinceVerified,
      reason:
        daysSinceVerified === null
          ? 'Last-verified date is missing.'
          : `Last verified ${daysSinceVerified} days ago (stale > ${FRESHNESS_THRESHOLDS.staleDays} days).`,
    };
  }

  if (daysSinceVerified > FRESHNESS_THRESHOLDS.agingDays) {
    return {
      status: 'aging_review_due',
      meta: VERIFICATION_STATES.aging_review_due,
      daysSinceVerified,
      reason: `Last verified ${daysSinceVerified} days ago (aging > ${FRESHNESS_THRESHOLDS.agingDays} days).`,
    };
  }

  return {
    status: 'verified_current',
    meta: VERIFICATION_STATES.verified_current,
    daysSinceVerified,
    reason: `Checked ${daysSinceVerified} day(s) ago with no recorded conflicts.`,
  };
}

export function resolveJurisdiction(stateCode) {
  return (
    JURISDICTIONS.find((j) => j.id === stateCode) ||
    JURISDICTIONS.find((j) => j.id === 'OTHER')
  );
}

export function getCanalSystemsForState(stateCode) {
  const matches = CANAL_SYSTEMS.filter((c) => c.stateCode === stateCode);
  return matches.length > 0
    ? matches
    : CANAL_SYSTEMS.filter((c) => c.stateCode === 'OTHER');
}

export function resolveCanalSystem(canalSystemId, stateCode) {
  const exact = CANAL_SYSTEMS.find((c) => c.id === canalSystemId);
  if (exact) return exact;
  const forState = getCanalSystemsForState(stateCode);
  return forState[0];
}

export function auditCatalogHealth(referenceDate = DEFAULT_REFERENCE_DATE) {
  const noticeCounts = {
    verified_current: 0,
    aging_review_due: 0,
    stale_needs_reverification: 0,
    conflicting_notices: 0,
    superseded: 0,
    unavailable_record: 0,
  };
  for (const notice of OFFICIAL_NOTICES) {
    const ev = evaluateNoticeVerification(notice, referenceDate);
    noticeCounts[ev.status] = (noticeCounts[ev.status] || 0) + 1;
  }

  const sourceCounts = {
    verified_current: 0,
    aging_review_due: 0,
    stale_needs_reverification: 0,
    conflicting_notices: 0,
    superseded: 0,
    unavailable_record: 0,
  };
  for (const source of OFFICIAL_SOURCES) {
    const ev = evaluateSourceHealth(source, referenceDate);
    sourceCounts[ev.status] = (sourceCounts[ev.status] || 0) + 1;
  }

  return {
    totalOfficialNotices: OFFICIAL_NOTICES.length,
    totalOfficialSources: OFFICIAL_SOURCES.length,
    totalCanalSystems: CANAL_SYSTEMS.length,
    noticeCounts,
    sourceCounts,
    hasActiveConflicts: noticeCounts.conflicting_notices > 0,
    hasUnavailableRecords: noticeCounts.unavailable_record > 0,
  };
}

export function findConflictPairs(notices = OFFICIAL_NOTICES) {
  const seen = new Set();
  const pairs = [];
  const byId = new Map(notices.map((n) => [n.id, n]));

  for (const notice of notices) {
    for (const otherId of notice.conflictWithNoticeIds || []) {
      const other = byId.get(otherId);
      if (!other) continue;
      const key = [notice.id, other.id].sort().join('::');
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push({
        key,
        left: notice,
        right: other,
        disagreements: buildDisagreementList(notice, other),
      });
    }
  }
  return pairs;
}

function buildDisagreementList(a, b) {
  const diffs = [];
  if (a.plannedDischargeCusecs !== b.plannedDischargeCusecs) {
    diffs.push(
      `Discharge: ${a.plannedDischargeCusecs ?? 'Unavailable'} cusecs vs ${b.plannedDischargeCusecs ?? 'Unavailable'} cusecs`,
    );
  }
  if (a.effectiveFrom !== b.effectiveFrom || a.effectiveTo !== b.effectiveTo) {
    diffs.push(
      `Dates: ${a.effectiveFrom ?? 'Unknown'}–${a.effectiveTo ?? 'Unknown'} vs ${b.effectiveFrom ?? 'Unknown'}–${b.effectiveTo ?? 'Unknown'}`,
    );
  }
  if (a.reachAffected !== b.reachAffected) {
    diffs.push(`Reach affected: ${a.reachAffected} vs ${b.reachAffected}`);
  }
  if (a.bindingScope !== b.bindingScope) {
    diffs.push(`Notice scope: ${a.bindingScope} vs ${b.bindingScope}`);
  }
  return diffs;
}

export function buildVerificationWorkspace({
  stateCode = 'MH',
  canalSystemId = 'mh-mula-left',
  roleId = 'farmer',
  seasonFilter = 'all',
  noticeTypeFilter = 'all',
  reachFilter = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction = resolveJurisdiction(stateCode);
  const canalSystem = resolveCanalSystem(canalSystemId, jurisdiction.id);
  const relevantNotices = OFFICIAL_NOTICES.filter(
    (n) => n.canalSystemId === canalSystem.id,
  ).map((n) => ({
    ...n,
    verification: evaluateNoticeVerification(n, referenceDate),
  }));

  const flags = [];
  if (jurisdiction.isVerifiedFallback) {
    flags.push({
      severity: 'warn',
      code: 'unverified_jurisdiction',
      message:
        'Selected state/UT has no verified rule summary in this local catalog. Confirm local irrigation law and active schedule directly.',
    });
  }
  if (relevantNotices.length === 0) {
    flags.push({
      severity: 'info',
      code: 'no_mapped_notices',
      message:
        'No illustrative official notices are mapped for this canal system yet. Missing records are never treated as confirmed open or closed.',
    });
  }
  if (relevantNotices.some((n) => n.verification.status === 'conflicting_notices')) {
    flags.push({
      severity: 'danger',
      code: 'active_conflict',
      message:
        'Conflicting official notices exist for this canal system. Hold reliance and compare both references side-by-side.',
    });
  }
  if (relevantNotices.some((n) => n.verification.status === 'unavailable_record')) {
    flags.push({
      severity: 'warn',
      code: 'unavailable_record',
      message:
        'At least one official record attachment is unavailable or draft-only. Its dates and discharge are intentionally withheld.',
    });
  }
  if (relevantNotices.some((n) => n.verification.status === 'stale_needs_reverification')) {
    flags.push({
      severity: 'danger',
      code: 'stale_notice',
      message:
        'At least one notice is stale (>30 days since verification or past window). Re-check with the division office.',
    });
  }
  if (relevantNotices.some((n) => n.verification.status === 'aging_review_due')) {
    flags.push({
      severity: 'warn',
      code: 'aging_notice',
      message:
        'At least one notice is aging (15–30 days since verification). Verify before committing field work.',
    });
  }
  if (roleId === 'tail_end_user') {
    flags.push({
      severity: 'info',
      code: 'tail_end_advisory',
      message:
        'Tail-end focus enabled: head-reach releases often take additional transit time and are most affected by unannounced curtailments.',
    });
  }

  const filteredNotices = filterNotices({
    notices: OFFICIAL_NOTICES,
    stateCode: jurisdiction.id === 'OTHER' ? 'all' : jurisdiction.id,
    seasonFilter,
    noticeTypeFilter,
    reachFilter,
    referenceDate,
  });

  const checklist = VERIFICATION_CHECKLIST.filter(
    (item) =>
      item.roleRelevance.includes(roleId) || item.roleRelevance.includes('farmer'),
  );

  const primaryAuthority =
    AUTHORITY_TIERS.find((t) => t.id === canalSystem.authorityTier) || AUTHORITY_TIERS[3];

  return {
    jurisdiction,
    canalSystem,
    primaryAuthority,
    stages: WORKFLOW_STAGES,
    systemNotices: relevantNotices,
    filteredNotices,
    conflictPairs: findConflictPairs(relevantNotices),
    reviewFlags: flags,
    checklist,
    health: auditCatalogHealth(referenceDate),
    derivedSummary: {
      isOfficialFact: false,
      activeNoticeCount: relevantNotices.filter(
        (n) => n.verification.status !== 'superseded',
      ).length,
      confirmedCurrentCount: relevantNotices.filter(
        (n) => n.verification.status === 'verified_current',
      ).length,
      requiresCautionCount: relevantNotices.filter(
        (n) =>
          n.verification.status !== 'verified_current' &&
          n.verification.status !== 'superseded',
      ).length,
    },
  };
}

export function filterNotices({
  notices = OFFICIAL_NOTICES,
  query = '',
  stateCode = 'all',
  seasonFilter = 'all',
  noticeTypeFilter = 'all',
  reachFilter = 'all',
  statusFilter = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();

  return notices
    .map((notice) => ({
      ...notice,
      verification: evaluateNoticeVerification(notice, referenceDate),
    }))
    .filter((n) => {
      if (stateCode !== 'all' && n.stateCode !== stateCode) return false;
      if (seasonFilter !== 'all' && n.season !== seasonFilter) return false;
      if (noticeTypeFilter !== 'all' && n.noticeType !== noticeTypeFilter) return false;
      if (
        reachFilter !== 'all' &&
        n.reachAffected !== 'all' &&
        n.reachAffected !== reachFilter
      ) {
        return false;
      }
      if (statusFilter !== 'all' && n.verification.status !== statusFilter) return false;
      if (q) {
        const haystack = [
          n.title,
          n.referenceCode,
          n.issuingAuthority,
          n.summary,
          n.caveat,
          n.stateCode,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
}

export function filterSources({
  sources = OFFICIAL_SOURCES,
  query = '',
  statusFilter = 'all',
  stateCode = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => ({
      ...source,
      health: evaluateSourceHealth(source, referenceDate),
    }))
    .filter((s) => {
      if (stateCode !== 'all' && s.stateCode !== 'ALL' && s.stateCode !== stateCode) {
        return false;
      }
      if (statusFilter !== 'all' && s.health.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.notes} ${s.url} ${s.stateCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function buildCommunityReportRecord({ draft, canalSystemName = 'Unlisted Canal' }) {
  const redacted = redactSensitiveText(draft.note);
  return {
    id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    canalSystemId: draft.canalSystemId,
    canalSystemName: sanitizePlainExportText(canalSystemName),
    category: draft.category,
    reach: draft.reach,
    observedDate: draft.observedDate,
    note: redacted.text,
    hadRedactions: redacted.hadRedactions,
    redactedCategories: redacted.redactedCategories,
    createdAt: new Date().toISOString(),
    provenanceType: 'community_unverified',
    reviewState: 'unverified_community_report',
    isOfficialFact: false,
    verifiedOfficial: false,
  };
}

export function buildCorrectionDraftRecord({ draft, canalSystemName = 'Unlisted Canal' }) {
  const redacted = redactSensitiveText(draft.summary);
  return {
    id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    canalSystemId: draft.canalSystemId,
    canalSystemName: sanitizePlainExportText(canalSystemName),
    issueType: draft.issueType,
    officialUrl: draft.officialUrl ? draft.officialUrl.trim() : '',
    noticeDate: draft.noticeDate ? draft.noticeDate.trim() : '',
    summary: redacted.text,
    hadRedactions: redacted.hadRedactions,
    redactedCategories: redacted.redactedCategories,
    createdAt: new Date().toISOString(),
    status: 'local_draft_pending_review',
    isOfficialFact: false,
  };
}

export function buildVerificationNoteRecord({ noteText }) {
  const redacted = redactSensitiveText(noteText);
  return {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: redacted.text,
    hadRedactions: redacted.hadRedactions,
    redactedCategories: redacted.redactedCategories,
    createdAt: new Date().toISOString(),
    isOfficialFact: false,
  };
}

export function exportVerificationCsv({
  notices,
  checklist,
  checkedIds = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const checkedSet = new Set(checkedIds);
  const rows = [
    [
      'RecordType',
      'ReferenceCodeOrId',
      'State',
      'TitleOrItem',
      'Status',
      'LastVerifiedDate',
      'EffectiveFrom',
      'EffectiveTo',
      'DischargeCusecs',
      'IsConfirmedOfficialFact',
      'SourceUrlOrNote',
    ],
  ];

  for (const notice of notices || []) {
    const ev = notice.verification || evaluateNoticeVerification(notice, referenceDate);
    rows.push([
      'official_reference_notice',
      notice.referenceCode,
      notice.stateCode,
      notice.title,
      ev.status,
      notice.lastVerifiedDate || 'UNAVAILABLE',
      notice.effectiveFrom || 'UNAVAILABLE',
      notice.effectiveTo || 'UNAVAILABLE',
      notice.plannedDischargeCusecs === null ? 'UNAVAILABLE' : String(notice.plannedDischargeCusecs),
      ev.isConfirmedFact ? 'true' : 'false',
      notice.sourceUrl,
    ]);
  }

  for (const item of checklist || []) {
    rows.push([
      'verification_checklist_item',
      item.id,
      'N/A',
      item.label,
      checkedSet.has(item.id) ? 'checked' : 'pending',
      'N/A',
      'N/A',
      'N/A',
      'N/A',
      'false',
      'Citizen verification checklist aid',
    ]);
  }

  return rows.map((row) => row.map(sanitizeCsvCell).join(',')).join('\n');
}

export function exportVerificationJson({
  workspace,
  checkedIds = [],
  verificationNotes = [],
  communityReports = [],
  correctionDrafts = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      referenceDate,
      disclaimer: NON_GOVERNMENT_DISCLAIMER,
      selectedJurisdiction: {
        stateCode: workspace.jurisdiction.id,
        stateName: workspace.jurisdiction.stateName,
        isVerifiedFallback: workspace.jurisdiction.isVerifiedFallback,
      },
      selectedCanalSystem: {
        id: workspace.canalSystem.id,
        name: workspace.canalSystem.name,
        basin: workspace.canalSystem.basin,
      },
      derivedSummary: {
        ...workspace.derivedSummary,
        isOfficialFact: false,
      },
      officialReferenceNotices: workspace.systemNotices.map((n) => ({
        id: n.id,
        referenceCode: n.referenceCode,
        title: n.title,
        status: n.verification.status,
        isConfirmedFact: n.verification.isConfirmedFact,
        lastVerifiedDate: n.lastVerifiedDate,
        effectiveFrom: n.effectiveFrom,
        effectiveTo: n.effectiveTo,
        plannedDischargeCusecs: n.plannedDischargeCusecs,
        sourceUrl: n.sourceUrl,
        supersedesNoticeId: n.supersedesNoticeId,
        supersededByNoticeId: n.supersededByNoticeId,
        conflictWithNoticeIds: n.conflictWithNoticeIds,
      })),
      checklistProgress: {
        checkedIds: [...checkedIds],
        totalItems: workspace.checklist.length,
      },
      localVerificationNotes: verificationNotes.map((n) => ({
        id: n.id,
        text: sanitizePlainExportText(n.text),
        createdAt: n.createdAt,
        isOfficialFact: false,
      })),
      correctionDrafts: correctionDrafts.map((d) => ({
        id: d.id,
        issueType: d.issueType,
        summary: sanitizePlainExportText(d.summary),
        officialUrl: d.officialUrl,
        status: 'local_draft_pending_review',
        isOfficialFact: false,
      })),
      // Strictly separated from officialReferenceNotices
      unverifiedCommunityReports: communityReports.map((r) => ({
        ...r,
        note: sanitizePlainExportText(r.note),
        provenanceType: 'community_unverified',
        reviewState: 'unverified_community_report',
        isOfficialFact: false,
        verifiedOfficial: false,
      })),
    },
    null,
    2,
  );
}
