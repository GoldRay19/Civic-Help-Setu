/**
 * @file engine.js
 * @description Pure domain logic for freshness classification, topological DAG
 * dependency planning, transitive blocker impact analysis, authority grievance
 * routing, segregated official vs community filtering, redacted entry creation,
 * and safe JSON/CSV/TXT exports (#7490).
 */

import {
  AUTHORITY_TIERS,
  DEPENDENCY_NODES,
  EVIDENCE_CHECKLIST,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  SAMPLE_COMMUNITY_REPORTS,
  SUBSIDY_TRACKS,
} from './catalog.js';
import {
  maskReferenceCode,
  neutralizeCsvCell,
  redactSensitiveText,
  validateOfficialUrl,
} from './privacy.js';
import {
  REFERENCE_DATE,
  SCHEMA_VERSION,
  diffDaysIso,
  isValidIsoDate,
  validateCommunityReport,
  validateLocalLogEntry,
} from './schema.js';

export const DEFAULT_SCENARIO = Object.freeze({
  jurisdiction: 'MH',
  trackId: 'micro_irrigation',
  farmerCategory: 'small_marginal',
  season: 'kharif',
  applicationDate: '',
  purchaseDate: '',
  nodeStatuses: Object.freeze({}),
});

/**
 * Classifies an official source's freshness & confirmed-fact eligibility
 * relative to `referenceDate` (defaults to REFERENCE_DATE = '2026-12-29').
 */
export function evaluateSourceFreshness(source, referenceDate = REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      freshness: 'missing',
      ageDays: null,
      confirmedEligible: false,
      urlValid: false,
      reason: 'Source record is missing.',
    };
  }

  const urlCheck = validateOfficialUrl(source.sourceUrl || '');

  if (source.catalogStatus === 'unavailable') {
    return {
      freshness: 'unavailable',
      ageDays: null,
      confirmedEligible: false,
      urlValid: urlCheck.valid,
      reason:
        source.scopeNote ||
        'External live record or feed is not connected to this offline tool.',
    };
  }

  if (source.catalogStatus === 'conflicting') {
    const ageDays = source.lastVerifiedDate
      ? diffDaysIso(source.lastVerifiedDate, referenceDate)
      : null;
    return {
      freshness: 'conflicting',
      ageDays,
      confirmedEligible: false,
      urlValid: urlCheck.valid,
      reason:
        source.conflictDetail ||
        'Conflicting official disclosures detected; confirm locally in writing.',
    };
  }

  if (source.catalogStatus === 'missing' || !urlCheck.valid || !source.lastVerifiedDate) {
    return {
      freshness: 'missing',
      ageDays: null,
      confirmedEligible: false,
      urlValid: urlCheck.valid,
      reason: !urlCheck.valid
        ? urlCheck.reason
        : 'Last verification date is missing.',
    };
  }

  const ageDays = diffDaysIso(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      freshness: 'missing',
      ageDays: null,
      confirmedEligible: false,
      urlValid: urlCheck.valid,
      reason: 'Last verification date is invalid.',
    };
  }

  if (ageDays < 0) {
    return {
      freshness: 'conflicting',
      ageDays,
      confirmedEligible: false,
      urlValid: urlCheck.valid,
      reason: 'Verification date is in the future relative to reference date.',
    };
  }

  let freshness = 'expired';
  let reason = `Last verified ${ageDays} days ago (> 365 days). Re-verify before relying on this rule.`;
  if (ageDays <= 90) {
    freshness = 'verified';
    reason = `Verified ${ageDays} days ago (within 90-day freshness window).`;
  } else if (ageDays <= 180) {
    freshness = 'aging';
    reason = `Verified ${ageDays} days ago (91–180 days). Approaching review cycle.`;
  } else if (ageDays <= 365) {
    freshness = 'stale';
    reason = `Verified ${ageDays} days ago (181–365 days). Needs recheck against current circular.`;
  }

  const confirmedEligible =
    freshness === 'verified' &&
    source.reviewState === 'reviewed' &&
    urlCheck.valid &&
    source.provenance === 'official';

  return {
    freshness,
    ageDays,
    confirmedEligible,
    urlValid: urlCheck.valid,
    reason,
  };
}

/**
 * Evaluates all official sources strictly keeping community reports excluded.
 */
export function evaluateOfficialSourceCatalog(
  sources = OFFICIAL_SOURCES,
  referenceDate = REFERENCE_DATE,
) {
  return sources
    .filter((item) => item && item.provenance === 'official')
    .map((source) => {
      const evaluation = evaluateSourceFreshness(source, referenceDate);
      return {
        ...source,
        ...evaluation,
      };
    });
}

/**
 * Summarizes review-queue counts across official sources.
 */
export function summarizeSourceReviewQueue(evaluatedSources) {
  const counts = {
    total: evaluatedSources.length,
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    missing: 0,
    conflicting: 0,
    unavailable: 0,
    confirmedEligible: 0,
    needsAction: 0,
  };
  evaluatedSources.forEach((src) => {
    if (Object.prototype.hasOwnProperty.call(counts, src.freshness)) {
      counts[src.freshness] += 1;
    }
    if (src.confirmedEligible) counts.confirmedEligible += 1;
    if (['stale', 'expired', 'missing', 'conflicting', 'unavailable'].includes(src.freshness)) {
      counts.needsAction += 1;
    }
  });
  return counts;
}

/**
 * Filters evaluated official sources by freshness, jurisdiction, and search query.
 * Explicitly enforces `provenance === 'official'` so community reports can never leak in.
 */
export function filterOfficialSources(
  evaluatedSources,
  { freshness = 'all', jurisdiction = 'all', query = '' } = {},
) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return evaluatedSources.filter((src) => {
    if (src.provenance !== 'official') return false;
    if (freshness !== 'all' && src.freshness !== freshness) return false;
    if (jurisdiction !== 'all' && src.jurisdiction !== jurisdiction && src.jurisdiction !== 'IN') {
      return false;
    }
    if (needle) {
      const haystack = `${src.title} ${src.authority} ${src.ruleVersion} ${src.scopeNote || ''}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

/**
 * Returns strictly unverified community reports matching filters.
 */
export function filterCommunityReports(
  reports = SAMPLE_COMMUNITY_REPORTS,
  { jurisdiction = 'all', trackId = 'all', query = '' } = {},
) {
  const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return reports.filter((rep) => {
    if (!rep || rep.officiallyConfirmed === true || rep.provenance !== 'unverified_community') {
      return false;
    }
    if (jurisdiction !== 'all' && rep.jurisdiction !== jurisdiction) return false;
    if (trackId !== 'all' && rep.trackId !== trackId) return false;
    if (needle) {
      const haystack = `${rep.summary} ${rep.category} ${rep.jurisdiction}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });
}

/**
 * Resolves the full dependency graph (DAG), critical blockers, transitive
 * downstream impacts, ready next steps, uncertainty/conflict warnings, and
 * matched grievance authority routing for the given scenario.
 */
export function resolveDependencyPlan(scenarioInput = DEFAULT_SCENARIO, options = {}) {
  const referenceDate = options.referenceDate || REFERENCE_DATE;
  const sources = evaluateOfficialSourceCatalog(
    options.sources || OFFICIAL_SOURCES,
    referenceDate,
  );
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const tierById = new Map(AUTHORITY_TIERS.map((t) => [t.id, t]));

  const scenario = { ...DEFAULT_SCENARIO, ...(scenarioInput || {}) };
  const track =
    SUBSIDY_TRACKS.find((t) => t.id === scenario.trackId) || SUBSIDY_TRACKS[0];
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.code === scenario.jurisdiction) ||
    JURISDICTION_PROFILES[0];

  const trackNodes = DEPENDENCY_NODES.filter((node) =>
    node.tracks.includes(track.id),
  ).sort((a, b) => a.order - b.order);

  const trackNodeIds = new Set(trackNodes.map((n) => n.id));
  const rawStatuses = scenario.nodeStatuses || {};

  // Build adjacency map for transitive downstream impact analysis (cycle-safe BFS).
  const dependentsMap = new Map();
  trackNodes.forEach((n) => dependentsMap.set(n.id, []));
  trackNodes.forEach((n) => {
    n.dependsOn
      .filter((depId) => trackNodeIds.has(depId))
      .forEach((depId) => {
        dependentsMap.get(depId).push(n.id);
      });
  });

  const getTransitiveDependents = (startId) => {
    const visited = new Set();
    const queue = [...(dependentsMap.get(startId) || [])];
    while (queue.length > 0) {
      const current = queue.shift();
      if (visited.has(current)) continue;
      visited.add(current);
      (dependentsMap.get(current) || []).forEach((next) => {
        if (!visited.has(next)) queue.push(next);
      });
    }
    return Array.from(visited);
  };

  const BLOCKER_STATES = new Set(['blocked', 'missing_record', 'conflicting']);
  const SATISFIED_STATES = new Set(['completed', 'not_applicable']);

  const statusById = new Map();
  trackNodes.forEach((node) => {
    const chosen = rawStatuses[node.id];
    statusById.set(node.id, chosen || 'unknown');
  });

  const resolvedNodes = trackNodes.map((node) => {
    const activeDeps = node.dependsOn.filter((depId) => trackNodeIds.has(depId));
    const userStatus = statusById.get(node.id);
    const upstreamBlockers = activeDeps.filter((depId) =>
      BLOCKER_STATES.has(statusById.get(depId)),
    );
    const upstreamUnsatisfied = activeDeps.filter(
      (depId) => !SATISFIED_STATES.has(statusById.get(depId)),
    );
    const transitiveDependents = getTransitiveDependents(node.id);

    const isBlocker = BLOCKER_STATES.has(userStatus);
    const isSatisfied = SATISFIED_STATES.has(userStatus);
    const isReady = !isSatisfied && !isBlocker && upstreamUnsatisfied.length === 0;
    const isDownstreamBlocked = !isSatisfied && upstreamBlockers.length > 0;

    let computedState = 'waiting_upstream';
    if (userStatus === 'not_applicable') computedState = 'not_applicable';
    else if (userStatus === 'completed') computedState = 'completed';
    else if (isBlocker) computedState = 'active_blocker';
    else if (isDownstreamBlocked) computedState = 'blocked_by_upstream';
    else if (isReady) computedState = 'ready';
    else if (userStatus === 'pending') computedState = 'in_progress_waiting';

    const source = sourceById.get(node.sourceId) || null;
    const effectiveSource =
      jurisdiction.code === 'OTHER' && node.id === 'land_record_link'
        ? sourceById.get('src-missing-state-circular') || source
        : source;

    const authorityTier = tierById.get(node.authorityTierId) || AUTHORITY_TIERS[1];

    return {
      ...node,
      activeDeps,
      userStatus,
      computedState,
      upstreamBlockers,
      upstreamUnsatisfied,
      transitiveDependents,
      isBlocker,
      isSatisfied,
      isReady,
      isDownstreamBlocked,
      source: effectiveSource,
      sourceConfirmed: Boolean(effectiveSource && effectiveSource.confirmedEligible),
      authorityTier,
    };
  });

  const activeBlockers = resolvedNodes.filter((n) => n.isBlocker);
  const readyNextActions = resolvedNodes.filter((n) => n.isReady);
  const completedCount = resolvedNodes.filter((n) => n.isSatisfied).length;
  const unconfirmedNodes = resolvedNodes.filter(
    (n) => !n.sourceConfirmed || n.userStatus === 'unknown',
  );

  // Determine earliest active blocker for targeted grievance routing.
  const primaryBlocker = activeBlockers.length > 0 ? activeBlockers[0] : null;
  const recommendedGrievanceTier = primaryBlocker
    ? primaryBlocker.authorityTier
    : tierById.get('tier_0');

  // Collect transparent uncertainty / conflict / missing / unavailable banners.
  const warnings = [];
  if (jurisdiction.ruleCertainty === 'unconfirmed') {
    warnings.push({
      id: 'warn-unmapped-jurisdiction',
      severity: 'high',
      title: 'Unconfirmed State / UT rules',
      message:
        'This State/UT is not mapped in our curated catalog. Baseline central concepts are shown only as a reference — verify portals, quotas, and subsidy caps against your state circular.',
    });
  }
  if (scenario.farmerCategory === 'tenant_lessee') {
    warnings.push({
      id: 'warn-tenant-conflict',
      severity: 'high',
      title: 'Conflicting tenant / sharecropper eligibility rules',
      message:
        'Central scheme notes and state portals conflict on whether non-owner lessees/sharecroppers qualify for input subsidies. Obtain written confirmation from your Block Agriculture Officer before purchase.',
    });
  }
  if (
    track.id === 'micro_irrigation' &&
    isValidIsoDate(scenario.purchaseDate) &&
    (!isValidIsoDate(scenario.applicationDate) ||
      diffDaysIso(scenario.applicationDate, scenario.purchaseDate) < 0)
  ) {
    warnings.push({
      id: 'warn-purchase-before-application',
      severity: 'high',
      title: 'Purchase recorded before portal application date',
      message:
        'For micro-irrigation (PDMC), buying equipment before pre-sanction / work-order approval commonly disqualifies claims in several states. Check your state circular before proceeding.',
    });
  }
  if (
    track.id === 'fertilizer_dbt'
  ) {
    warnings.push({
      id: 'warn-fertilizer-pos-model',
      severity: 'info',
      title: 'Fertiliser DBT pays companies, not farmer bank accounts',
      message:
        'Under DBT-Fertiliser, farmers pay the subsidised MRP at the PoS counter and must receive a printed PoS bill. Grievances focus on overcharging, forced bundling, or stock refusal rather than bank credit.',
    });
  }
  if (resolvedNodes.some((n) => n.source && n.source.freshness === 'unavailable')) {
    warnings.push({
      id: 'warn-unavailable-live-feeds',
      severity: 'medium',
      title: 'Live quotas & treasury scrolls are unavailable',
      message:
        'District budget ceilings, active quota slots, and live PFMS scroll statuses are external records not connected here. Never treat pending status in this planner as confirmed approval.',
    });
  }
  const staleOrExpiredNodes = resolvedNodes.filter(
    (n) => n.source && ['stale', 'expired', 'missing'].includes(n.source.freshness),
  );
  if (staleOrExpiredNodes.length > 0) {
    warnings.push({
      id: 'warn-stale-sources',
      severity: 'medium',
      title: `${staleOrExpiredNodes.length} step(s) rely on stale, expired, or missing official sources`,
      message: `Re-verify current circulars for: ${staleOrExpiredNodes.map((n) => n.title).join(', ')}.`,
    });
  }

  const applicableTotal = resolvedNodes.filter(
    (n) => n.userStatus !== 'not_applicable',
  ).length;
  const completedApplicable = resolvedNodes.filter(
    (n) => n.userStatus === 'completed',
  ).length;
  const readinessPercent =
    applicableTotal === 0
      ? 0
      : Math.round((completedApplicable / applicableTotal) * 100);

  const checklist = EVIDENCE_CHECKLIST.filter((item) =>
    item.tracks.includes(track.id),
  );

  return {
    referenceDate,
    scenario,
    track,
    jurisdiction,
    nodes: resolvedNodes,
    activeBlockers,
    primaryBlocker,
    readyNextActions,
    recommendedGrievanceTier,
    unconfirmedNodes,
    warnings,
    checklist,
    summary: {
      totalSteps: resolvedNodes.length,
      applicableTotal,
      completedCount,
      completedApplicable,
      blockedCount: activeBlockers.length,
      readyCount: readyNextActions.length,
      unconfirmedCount: unconfirmedNodes.length,
      readinessPercent,
      isConfirmedOutcome: false, // Never represent planner output as guaranteed approval.
    },
    authorityLadder: AUTHORITY_TIERS,
    portalSource: sourceById.get(jurisdiction.portalSourceId) || null,
  };
}

/**
 * Creates a strictly validated, PII-redacted, UNVERIFIED community report object.
 */
export function createRedactedCommunityReport(input) {
  const redaction = redactSensitiveText(input?.summary || '', { maxLength: 500 });
  const candidate = {
    id: `comm-local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    provenance: 'unverified_community',
    officiallyConfirmed: false,
    reviewState: 'unverified',
    isSyntheticSample: false,
    jurisdiction: input?.jurisdiction || 'IN',
    trackId: input?.trackId || 'certified_seed',
    category: input?.category || 'portal_sync_delay',
    observedDate: input?.observedDate || REFERENCE_DATE,
    summary: redaction.text,
    redactedFlags: redaction.redactedFlags,
  };

  // Enforce schema guard — reject if caller tried to smuggle official flags.
  if (input?.officiallyConfirmed === true || input?.provenance === 'official') {
    return {
      ok: false,
      errors: ['Community reports cannot be promoted to officiallyConfirmed or official provenance.'],
      report: null,
    };
  }

  const validation = validateCommunityReport(candidate);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, report: null };
  }
  return { ok: true, errors: [], report: candidate };
}

/**
 * Creates a strictly validated, PII-redacted local log entry.
 */
export function createRedactedLogEntry(input) {
  if (input?.officiallyConfirmed === true || input?.provenance === 'official') {
    return {
      ok: false,
      errors: ['Local log entries cannot be marked officiallyConfirmed or official provenance.'],
      entry: null,
    };
  }

  const labelRedaction = redactSensitiveText(input?.label || '', { maxLength: 140 });
  const notesRedaction = redactSensitiveText(input?.notes || '', { maxLength: 500 });
  const maskedRef = maskReferenceCode(input?.maskedRef || '');
  const flags = Array.from(
    new Set([...labelRedaction.redactedFlags, ...notesRedaction.redactedFlags]),
  );

  const candidate = {
    id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    provenance: 'user_local_note',
    officiallyConfirmed: false,
    entryType: input?.entryType || 'application_token',
    label: labelRedaction.text,
    maskedRef,
    entryDate: input?.entryDate || REFERENCE_DATE,
    notes: notesRedaction.text,
    redactedFlags: flags,
  };

  const validation = validateLocalLogEntry(candidate);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, entry: null };
  }
  return { ok: true, errors: [], entry: candidate };
}

/**
 * Serializes local planner state to safe, redacted JSON.
 */
export function exportPlanAsJson({ plan, localLogs = [], communityReports = [] }) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: REFERENCE_DATE,
    disclaimer:
      'Independent Civic Help Setu planning export. NOT an official government submission, sanction order, or eligibility confirmation.',
    jurisdiction: plan.jurisdiction.code,
    trackId: plan.track.id,
    farmerCategory: plan.scenario.farmerCategory,
    summary: plan.summary,
    activeBlockers: plan.activeBlockers.map((b) => ({
      id: b.id,
      title: b.title,
      status: b.userStatus,
      impactsCount: b.transitiveDependents.length,
      grievanceTier: b.authorityTier.level,
      sourceFreshness: b.source?.freshness || 'missing',
    })),
    localLogs: localLogs.map((l) => ({
      ...l,
      officiallyConfirmed: false,
      provenance: 'user_local_note',
      label: redactSensitiveText(l.label).text,
      notes: redactSensitiveText(l.notes || '').text,
      maskedRef: maskReferenceCode(l.maskedRef || ''),
    })),
    unverifiedCommunityNotesCount: communityReports.filter((r) => !r.isSyntheticSample).length,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Serializes dependency plan and local log entries to CWE-1236 formula-safe CSV.
 */
export function exportPlanAsCsv({ plan, localLogs = [] }) {
  const header = [
    'record_type',
    'step_or_entry',
    'status_or_type',
    'masked_ref',
    'date',
    'source_freshness',
    'authority_tier',
    'officially_confirmed',
    'notes',
  ]
    .map(neutralizeCsvCell)
    .join(',');

  const depRows = plan.nodes.map((node) =>
    [
      'dependency_step',
      node.title,
      node.computedState,
      '',
      '',
      node.source?.freshness || 'missing',
      `Tier ${node.authorityTier.level}`,
      node.sourceConfirmed ? 'source_reviewed_only' : 'no',
      node.activeDeps.length > 0 ? `Depends on: ${node.activeDeps.join('; ')}` : 'Root prerequisite',
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );

  const logRows = localLogs.map((entry) =>
    [
      'user_local_note',
      redactSensitiveText(entry.label).text,
      entry.entryType,
      maskReferenceCode(entry.maskedRef || ''),
      entry.entryDate || '',
      'not_applicable',
      '',
      'no',
      redactSensitiveText(entry.notes || '').text,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );

  return [header, ...depRows, ...logRows].join('\n');
}

/**
 * Formats a concise printable plain-text summary.
 */
export function exportPlanAsText({ plan, localLogs = [] }) {
  const lines = [
    'CIVIC HELP SETU — AGRICULTURAL INPUT SUBSIDY DEPENDENCY PLANNER (#7490)',
    'INDEPENDENT CITIZEN AID — NOT A GOVERNMENT PORTAL OR OFFICIAL APPROVAL',
    `Reference Date: ${plan.referenceDate}`,
    `Jurisdiction: ${plan.jurisdiction.name}`,
    `Subsidy Track: ${plan.track.label}`,
    `Farmer Category: ${plan.scenario.farmerCategory}`,
    `Progress: ${plan.summary.completedApplicable}/${plan.summary.applicableTotal} applicable steps marked complete (${plan.summary.readinessPercent}%)`,
    `Active Blockers: ${plan.summary.blockedCount}`,
    '',
    '--- RECOMMENDED GRIEVANCE ROUTING ---',
    `Tier ${plan.recommendedGrievanceTier.level}: ${plan.recommendedGrievanceTier.title}`,
    `Roles: ${plan.recommendedGrievanceTier.roles}`,
    '',
    '--- DEPENDENCY STEPS ---',
    ...plan.nodes.map(
      (n) =>
        `[${n.computedState}] ${n.title} | Source freshness: ${n.source?.freshness || 'missing'} | Impacts: ${n.transitiveDependents.length} downstream step(s)`,
    ),
  ];

  if (localLogs.length > 0) {
    lines.push('', '--- LOCAL MASKED LOG ENTRIES (UNVERIFIED USER NOTES) ---');
    localLogs.forEach((l) => {
      lines.push(
        `- ${l.entryDate} | ${l.entryType} | ${redactSensitiveText(l.label).text} | Ref: ${maskReferenceCode(l.maskedRef || '') || 'none'}`,
      );
    });
  }

  return lines.join('\n');
}
