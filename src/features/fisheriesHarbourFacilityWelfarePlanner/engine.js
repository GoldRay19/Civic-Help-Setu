/**
 * @file engine.js
 * @description Pure deterministic domain engine for the Fisheries Harbour Facility
 * Access and Welfare Service Planner (#7493).
 */

import {
  AUTHORITY_MATRIX,
  DOCUMENT_CHECKLIST_ITEMS,
  HARBOUR_CATALOG,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  ROLE_PROFILES,
  SERVICE_ITEMS,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  escapeCsvCell,
  isAllowlistedOfficialUrl,
  maskReferenceCode,
  redactSensitiveText,
} from './privacy.js';
import {
  CONFLICT_SEVERITIES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUS,
  FRESHNESS_THRESHOLDS,
  PROVENANCE_TYPES,
  REVIEW_STATES,
  isValidIsoDate,
  validateSourceRecord,
} from './schema.js';

/**
 * Computes whole elapsed days between verifiedDate and referenceDate (UTC).
 */
export function daysSince(verifiedDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(verifiedDate) || !isValidIsoDate(referenceDate)) return null;
  const start = Date.parse(`${verifiedDate}T00:00:00Z`);
  const end = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.max(0, Math.floor((end - start) / 86400000));
}

/**
 * Evaluates effective freshness state for an official source record.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: FRESHNESS_STATUS.UNAVAILABLE,
      reviewState: REVIEW_STATES.UNAVAILABLE_RECORD,
      ageDays: null,
      reason: 'Source record is missing.',
    };
  }

  if (source.declaredStatus === FRESHNESS_STATUS.CONFLICTING) {
    return {
      status: FRESHNESS_STATUS.CONFLICTING,
      reviewState: REVIEW_STATES.CONFLICT_UNDER_REVIEW,
      ageDays: daysSince(source.lastVerifiedDate, referenceDate),
      reason: source.conflictNote || 'Conflicting information across official notices.',
    };
  }

  if (source.declaredStatus === FRESHNESS_STATUS.UNAVAILABLE || !source.url) {
    return {
      status: FRESHNESS_STATUS.UNAVAILABLE,
      reviewState: REVIEW_STATES.UNAVAILABLE_RECORD,
      ageDays: null,
      reason: 'No verified public portal URL is currently available.',
    };
  }

  if (!isAllowlistedOfficialUrl(source.url)) {
    return {
      status: FRESHNESS_STATUS.INCOMPLETE,
      reviewState: REVIEW_STATES.UNVERIFIED_FALLBACK,
      ageDays: null,
      reason: 'Source URL failed the HTTPS .gov.in/.nic.in allowlist check.',
    };
  }

  if (source.declaredStatus === FRESHNESS_STATUS.INCOMPLETE) {
    return {
      status: FRESHNESS_STATUS.INCOMPLETE,
      reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      ageDays: daysSince(source.lastVerifiedDate, referenceDate),
      reason: 'Portal exists, but required public annexures or metadata are incomplete.',
    };
  }

  const ageDays = daysSince(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: FRESHNESS_STATUS.INCOMPLETE,
      reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      ageDays: null,
      reason: 'Verification date is missing or invalid.',
    };
  }

  if (ageDays > FRESHNESS_THRESHOLDS.staleAfterDays) {
    return {
      status: FRESHNESS_STATUS.STALE,
      reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${FRESHNESS_THRESHOLDS.staleAfterDays}-day threshold).`,
    };
  }

  if (ageDays > FRESHNESS_THRESHOLDS.agingAfterDays) {
    return {
      status: FRESHNESS_STATUS.AGING,
      reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      ageDays,
      reason: `Last verified ${ageDays} days ago (aging window ${FRESHNESS_THRESHOLDS.agingAfterDays + 1}–${FRESHNESS_THRESHOLDS.staleAfterDays} days).`,
    };
  }

  return {
    status: FRESHNESS_STATUS.VERIFIED,
    reviewState: REVIEW_STATES.VERIFIED_REFERENCE,
    ageDays,
    reason: `Verified ${ageDays} days ago on an allowlisted official domain.`,
  };
}

/**
 * Summarizes official catalogue health strictly across official source entries.
 */
export function auditCatalogHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const counts = {
    verified: 0,
    aging: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
  };
  const issues = [];

  for (const source of sources) {
    const evalResult = evaluateSourceFreshness(source, referenceDate);
    counts[evalResult.status] = (counts[evalResult.status] || 0) + 1;
    issues.push(
      ...validateSourceRecord(source, { isAllowlistedUrl: isAllowlistedOfficialUrl })
    );
  }

  return {
    totalOfficialSources: sources.length,
    counts,
    validationIssues: issues,
    isHealthy: issues.length === 0,
  };
}

/**
 * Resolves a jurisdiction safely, always falling back to `other_ut` (unverified).
 */
export function resolveJurisdiction(jurisdictionId, jurisdictions = JURISDICTIONS) {
  const found = jurisdictions.find((item) => item.id === jurisdictionId);
  if (found) return found;
  return (
    jurisdictions.find((item) => item.id === 'other_ut') || {
      id: 'other_ut',
      name: 'Other Coastal State / UT (Unverified Fallback)',
      coast: 'unknown',
      primaryAuthority: 'Unverified — confirm locally',
      jurisdictionSplit: true,
      splitExplanation: 'Confirm local authority ownership directly.',
      banWindowNote: 'UNCERTAIN — confirm official gazette notice.',
      banConfirmed: false,
      welfareBoardLabel: 'Local Welfare Desk (Unverified)',
      sourceIds: [],
      reviewState: REVIEW_STATES.UNVERIFIED_FALLBACK,
      isUnverifiedFallback: true,
    }
  );
}

/**
 * Resolves a harbour profile belonging to the jurisdiction or returns the fallback.
 */
export function resolveHarbour(
  harbourId,
  jurisdictionId,
  harbours = HARBOUR_CATALOG
) {
  const direct = harbours.find((item) => item.id === harbourId);
  if (direct && (!jurisdictionId || direct.jurisdictionId === jurisdictionId)) {
    return direct;
  }
  const byJurisdiction = harbours.find((item) => item.jurisdictionId === jurisdictionId);
  if (byJurisdiction) return byJurisdiction;
  return (
    harbours.find((item) => item.id === 'hbr-other-fallback') || harbours[0]
  );
}

/**
 * Detects conflicting notices, stale records, unavailable tariffs, jurisdiction splits,
 * and role/facility mismatches. Every finding is framed for citizen review — never as fact.
 */
export function detectPlannerConflicts({
  jurisdiction,
  harbour,
  roleId,
  selectedServiceIds = [],
  checkedDocIds = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const flags = [];
  const sourceMap = new Map(sources.map((item) => [item.id, item]));
  const serviceMap = new Map(SERVICE_ITEMS.map((item) => [item.id, item]));

  if (jurisdiction?.isUnverifiedFallback || harbour?.provenance === PROVENANCE_TYPES.UNVERIFIED_FALLBACK) {
    flags.push({
      id: 'fallback-unverified',
      severity: CONFLICT_SEVERITIES.HIGH,
      title: 'Unverified fallback jurisdiction active',
      detail:
        'Rules, harbour fees, seasonal ban dates, and facility records for this state/UT are NOT confirmed in this catalogue. Verify everything directly with your local fisheries office.',
      reviewState: REVIEW_STATES.UNVERIFIED_FALLBACK,
    });
  }

  if (Array.isArray(harbour?.conflictFlags)) {
    for (const conflict of harbour.conflictFlags) {
      flags.push({
        id: `harbour-${conflict.code}`,
        severity: conflict.severity || CONFLICT_SEVERITIES.HIGH,
        title: `Conflicting harbour notice (${conflict.code})`,
        detail: `${conflict.summary} Review required — not a confirmed rule.`,
        reviewState: REVIEW_STATES.CONFLICT_UNDER_REVIEW,
      });
    }
  }

  if (jurisdiction?.jurisdictionSplit) {
    flags.push({
      id: 'jurisdiction-split',
      severity: CONFLICT_SEVERITIES.MEDIUM,
      title: 'Split harbour vs welfare authority',
      detail: jurisdiction.splitExplanation,
      reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
    });
  }

  if (harbour?.feeStatus === 'unavailable') {
    flags.push({
      id: 'fee-schedule-unavailable',
      severity: CONFLICT_SEVERITIES.MEDIUM,
      title: 'Official berth / facility fee tariff unavailable',
      detail:
        harbour.feeNote ||
        'Live fee schedules are not published here. Always request a printed tariff notice and official receipt.',
      reviewState: REVIEW_STATES.UNAVAILABLE_RECORD,
    });
  }

  const linkedSourceIds = new Set([
    ...(jurisdiction?.sourceIds || []),
    ...(harbour?.sourceIds || []),
  ]);

  for (const id of linkedSourceIds) {
    const src = sourceMap.get(id);
    if (!src) continue;
    const freshness = evaluateSourceFreshness(src, referenceDate);
    if (freshness.status === FRESHNESS_STATUS.CONFLICTING) {
      flags.push({
        id: `source-conflict-${id}`,
        severity: CONFLICT_SEVERITIES.HIGH,
        title: `Source conflict: ${src.title}`,
        detail: freshness.reason,
        reviewState: REVIEW_STATES.CONFLICT_UNDER_REVIEW,
      });
    } else if (freshness.status === FRESHNESS_STATUS.STALE) {
      flags.push({
        id: `source-stale-${id}`,
        severity: CONFLICT_SEVERITIES.MEDIUM,
        title: `Stale source snapshot: ${src.title}`,
        detail: freshness.reason,
        reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      });
    } else if (freshness.status === FRESHNESS_STATUS.AGING) {
      flags.push({
        id: `source-aging-${id}`,
        severity: CONFLICT_SEVERITIES.LOW,
        title: `Aging source snapshot: ${src.title}`,
        detail: freshness.reason,
        reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      });
    } else if (freshness.status === FRESHNESS_STATUS.INCOMPLETE) {
      flags.push({
        id: `source-incomplete-${id}`,
        severity: CONFLICT_SEVERITIES.LOW,
        title: `Incomplete source metadata: ${src.title}`,
        detail: freshness.reason,
        reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      });
    }
  }

  // Flag selected services that do not match the selected role
  const checkedSet = new Set(checkedDocIds);
  const missingDocs = new Set();
  for (const serviceId of selectedServiceIds) {
    const svc = serviceMap.get(serviceId);
    if (!svc) continue;
    if (roleId && !svc.roles.includes(roleId)) {
      flags.push({
        id: `role-mismatch-${serviceId}`,
        severity: CONFLICT_SEVERITIES.MEDIUM,
        title: `Role eligibility check: ${svc.title}`,
        detail:
          'This service typically applies to another harbour role. Confirm local eligibility before preparing documents.',
        reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
      });
    }
    if (svc.facilityKey && harbour?.facilities?.[svc.facilityKey] === 'unavailable_record') {
      flags.push({
        id: `facility-unavailable-${serviceId}`,
        severity: CONFLICT_SEVERITIES.MEDIUM,
        title: `Facility record unavailable: ${svc.title}`,
        detail:
          'This harbour reference has no confirmed record for the selected facility. Treat availability as unknown.',
        reviewState: REVIEW_STATES.UNAVAILABLE_RECORD,
      });
    }
    if (svc.facilityKey && harbour?.facilities?.[svc.facilityKey] === 'conflicting_notice') {
      flags.push({
        id: `facility-conflict-${serviceId}`,
        severity: CONFLICT_SEVERITIES.HIGH,
        title: `Facility status conflict: ${svc.title}`,
        detail:
          'Conflicting official notices exist for this facility. Do not treat it as confirmed open.',
        reviewState: REVIEW_STATES.CONFLICT_UNDER_REVIEW,
      });
    }
    for (const docId of svc.requiredDocs || []) {
      if (!checkedSet.has(docId)) missingDocs.add(docId);
    }
  }

  if (missingDocs.size > 0) {
    flags.push({
      id: 'checklist-incomplete',
      severity: CONFLICT_SEVERITIES.LOW,
      title: `${missingDocs.size} prerequisite checklist item${missingDocs.size === 1 ? '' : 's'} unchecked`,
      detail: 'Confirm missing offline documents or receipts before visiting the harbour desk.',
      reviewState: REVIEW_STATES.NEEDS_FRESHNESS_REVIEW,
    });
  }

  return flags;
}

/**
 * Builds the complete configured planner output for the selected profile.
 * Strictly uses official catalogue records — never merges community reports.
 */
export function buildPlannerWorkspace({
  jurisdictionId = 'maharashtra',
  harbourId = '',
  roleId = 'boat_owner_operator',
  selectedServiceIds = [],
  checkedDocIds = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction = resolveJurisdiction(jurisdictionId);
  const harbour = resolveHarbour(harbourId, jurisdiction.id);
  const role = ROLE_PROFILES.find((item) => item.id === roleId) || ROLE_PROFILES[0];
  const authorityMap = new Map(AUTHORITY_MATRIX.map((item) => [item.tier, item]));
  const sourceMap = new Map(OFFICIAL_SOURCES.map((item) => [item.id, item]));

  const roleChecklist = DOCUMENT_CHECKLIST_ITEMS.filter((item) =>
    item.roles.includes(role.id)
  );
  const activeServices = SERVICE_ITEMS.filter(
    (item) => selectedServiceIds.length === 0 || selectedServiceIds.includes(item.id)
  ).map((svc) => ({
    ...svc,
    roleEligible: svc.roles.includes(role.id),
    harbourFacilityStatus: svc.facilityKey
      ? harbour.facilities[svc.facilityKey] || 'unavailable_record'
      : null,
    authority: authorityMap.get(svc.authorityTier) || null,
    source: sourceMap.get(svc.sourceId) || null,
    sourceFreshness: evaluateSourceFreshness(sourceMap.get(svc.sourceId), referenceDate),
  }));

  const stages = WORKFLOW_STAGES.map((stage) => ({
    ...stage,
    authority: authorityMap.get(stage.authorityTier) || null,
    services: activeServices.filter((svc) => svc.stageId === stage.id),
    documents: roleChecklist.filter((doc) => doc.stageId === stage.id),
  }));

  const conflicts = detectPlannerConflicts({
    jurisdiction,
    harbour,
    roleId: role.id,
    selectedServiceIds,
    checkedDocIds,
    referenceDate,
  });

  const checkedCount = roleChecklist.filter((doc) => checkedDocIds.includes(doc.id)).length;
  const completionPct = roleChecklist.length
    ? Math.round((checkedCount / roleChecklist.length) * 100)
    : 0;

  return {
    jurisdiction,
    harbour,
    role,
    stages,
    activeServices,
    roleChecklist,
    checkedCount,
    completionPct,
    conflicts,
    linkedSources: [...new Set([...jurisdiction.sourceIds, ...harbour.sourceIds])]
      .map((id) => sourceMap.get(id))
      .filter(Boolean)
      .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate) })),
    officialCatalogCounts: {
      harbours: HARBOUR_CATALOG.length,
      services: SERVICE_ITEMS.length,
      sources: OFFICIAL_SOURCES.length,
    },
    includesCommunityReports: false,
  };
}

/**
 * Filters official sources by query, authority tier, and evaluated freshness status.
 */
export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { query = '', tier = 'all', status = 'all', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const q = query.trim().toLowerCase();
  return sources
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate) }))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (status !== 'all' && src.freshness.status !== status) return false;
      if (!q) return true;
      const haystack = `${src.title} ${src.authority} ${src.summary} ${src.jurisdictionId}`.toLowerCase();
      return haystack.includes(q);
    });
}

/**
 * Filters harbour/service catalogue items safely (official/illustrative only).
 */
export function filterServiceCatalog({
  domain = 'all',
  roleId = 'all',
  query = '',
} = {}) {
  const q = query.trim().toLowerCase();
  return SERVICE_ITEMS.filter((item) => {
    if (domain !== 'all' && item.domain !== domain) return false;
    if (roleId !== 'all' && !item.roles.includes(roleId)) return false;
    if (!q) return true;
    const text = `${item.title} ${item.summary} ${item.uncertaintyNote}`.toLowerCase();
    return text.includes(q);
  });
}

/**
 * Creates a strictly segregated, PII-redacted community report record.
 * Always pinned to `isOfficialFact: false`.
 */
export function buildCommunityReportRecord(draft, nowIso = new Date().toISOString()) {
  const summaryClean = redactSensitiveText(draft.summary, { keepNewlines: true });
  const maskedRef = draft.maskedRef ? maskReferenceCode(draft.maskedRef) : '';
  return {
    id: `cr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    harbourId: draft.harbourId,
    category: draft.category,
    observedDate: draft.observedDate,
    summary: summaryClean.text,
    redactionsApplied: summaryClean.redactions,
    maskedRef,
    createdAt: nowIso,
    provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    reviewState: REVIEW_STATES.UNVERIFIED_COMMUNITY_REPORT,
    isOfficialFact: false,
  };
}

/**
 * Creates a local source-correction draft with redacted description and safe URL.
 */
export function buildCorrectionDraftRecord(draft, nowIso = new Date().toISOString()) {
  const cleaned = redactSensitiveText(draft.description, { keepNewlines: true });
  return {
    id: `cd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sourceId: draft.sourceId,
    issueType: draft.issueType,
    evidenceUrl: draft.evidenceUrl.trim(),
    description: cleaned.text,
    redactionsApplied: cleaned.redactions,
    createdAt: nowIso,
    reviewState: 'local_draft_pending_submission',
    isOfficialFact: false,
  };
}

/**
 * Creates a local desk-visit reminder note with redacted text and masked token.
 */
export function buildPlanNoteRecord(draft, nowIso = new Date().toISOString()) {
  const cleaned = redactSensitiveText(draft.note, { keepNewlines: true });
  return {
    id: `pn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    plannedDate: draft.plannedDate || '',
    maskedToken: draft.maskedToken ? maskReferenceCode(draft.maskedToken) : '',
    note: cleaned.text,
    redactionsApplied: cleaned.redactions,
    createdAt: nowIso,
  };
}

/**
 * Exports role checklist & conflict review summary as formula-safe CSV (CWE-1236).
 */
export function exportPlannerChecklistCsv(workspace, checkedDocIds = []) {
  const checkedSet = new Set(checkedDocIds);
  const header = [
    'Section',
    'Item',
    'Stage',
    'Status',
    'Provenance',
    'Review State',
    'Official Fact',
  ].map(escapeCsvCell);

  const rows = [header.join(',')];

  for (const doc of workspace.roleChecklist) {
    rows.push(
      [
        'Checklist',
        doc.label,
        doc.stageId,
        checkedSet.has(doc.id) ? 'Ready (Self-checked)' : 'Pending',
        workspace.harbour.provenance,
        workspace.harbour.reviewState,
        'no_planning_aid',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const flag of workspace.conflicts) {
    rows.push(
      [
        'ReviewFlag',
        `${flag.title}: ${flag.detail}`,
        flag.severity,
        'Confirm at harbour desk',
        workspace.harbour.provenance,
        flag.reviewState,
        'no_review_required',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

/**
 * Exports planner state as JSON keeping community reports strictly separated.
 */
export function exportPlannerJson({ workspace, checkedDocIds = [], communityReports = [] }) {
  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      disclaimer:
        'Informational planning aid only. Not a government record, berth booking, or welfare claim.',
      jurisdiction: {
        id: workspace.jurisdiction.id,
        name: workspace.jurisdiction.name,
        isUnverifiedFallback: workspace.jurisdiction.isUnverifiedFallback,
        reviewState: workspace.jurisdiction.reviewState,
      },
      harbourReference: {
        id: workspace.harbour.id,
        maskedCode: workspace.harbour.maskedCode,
        provenance: workspace.harbour.provenance,
        reviewState: workspace.harbour.reviewState,
        feeStatus: workspace.harbour.feeStatus,
      },
      role: workspace.role.id,
      checkedDocIds,
      reviewFlags: workspace.conflicts,
      officialCatalogCounts: workspace.officialCatalogCounts,
      unverifiedCommunityReports: communityReports.map((entry) => ({
        ...entry,
        provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
        reviewState: REVIEW_STATES.UNVERIFIED_COMMUNITY_REPORT,
        isOfficialFact: false,
      })),
    },
    null,
    2
  );
}
