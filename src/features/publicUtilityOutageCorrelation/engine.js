/**
 * @file engine.js
 * @description Pure, deterministic domain engine for Public Utility Outage
 * Correlation & Multi-Department Incident Dashboard (#6963).
 *
 * Responsibilities:
 * - Source freshness evaluation (current / outdated >90d / unknown / unavailable)
 * - Transparent data-quality detection (incomplete, conflicting, unavailable, outdated)
 * - Cross-utility outage correlation & cascading dependency mapping
 * - Jurisdiction-aware Central / State / District / Local-Body authority resolution
 * - Document preparation checklist & PII-redacted multi-department summary export
 * - Local source-correction record creation (zero network calls)
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  GUIDE_META,
  JURISDICTION_TIERS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  SYNTHETIC_INCIDENT_CLUSTERS,
  UTILITY_TYPES,
} from './catalog.js';
import {
  cleanText,
  redactSensitiveText,
  safeExternalUrl,
  validateCorrectionDraft,
  validateIncidentDraft,
} from './privacy.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getUtilityMeta(utilityId) {
  return UTILITY_TYPES.find((u) => u.id === utilityId) || null;
}

export function getStateProfile(stateId) {
  return STATE_PROFILES.find((s) => s.id === stateId) || STATE_PROFILES.find((s) => s.id === 'IN-UNINDEXED');
}

export function buildSourceMap(sources = OFFICIAL_SOURCES) {
  const map = new Map();
  for (const src of sources) {
    map.set(src.id, src);
  }
  return map;
}

/**
 * Evaluates source freshness relative to `now` (defaults to GUIDE_META.referenceDateIso
 * when deterministic evaluation is desired, or caller-provided timestamp).
 */
export function evaluateSourceFreshness(
  source,
  { maxAgeDays = GUIDE_META.maxSourceAgeDays, now = GUIDE_META.referenceDateIso } = {}
) {
  if (!source) {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      reason: 'Source metadata record is missing.',
    };
  }

  if (source.availability === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      reason: 'Official portal or feed could not be verified during the latest review cycle.',
    };
  }

  if (source.availability === 'incomplete' || !safeExternalUrl(source.sourceUrl)) {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: computeAgeDays(source.lastVerifiedDate, now),
      reason: 'Official HTTPS portal URL or complete agency details are missing.',
    };
  }

  if (!source.lastVerifiedDate) {
    return {
      status: 'outdated',
      label: 'Unverified Date',
      ageDays: null,
      reason: 'No last-verified date is recorded; treat this source as outdated until checked.',
    };
  }

  const ageDays = computeAgeDays(source.lastVerifiedDate, now);
  if (ageDays === null) {
    return {
      status: 'outdated',
      label: 'Unverified Date',
      ageDays: null,
      reason: 'Recorded verification date could not be parsed.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      status: 'outdated',
      label: 'Outdated (>90d)',
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day review threshold).`,
    };
  }

  return {
    status: 'current',
    label: 'Current',
    ageDays,
    reason: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago (within ${maxAgeDays}-day window).`,
  };
}

function computeAgeDays(dateStr, now) {
  if (!dateStr) return null;
  const targetMs = new Date(dateStr).getTime();
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (!Number.isFinite(targetMs) || !Number.isFinite(nowMs)) return null;
  return Math.max(0, Math.floor((nowMs - targetMs) / MS_PER_DAY));
}

/**
 * Computes transparent data-quality flags for a single incident record.
 */
export function assessIncidentQuality(incident, sourceMap = buildSourceMap(), options = {}) {
  const source = sourceMap.get(incident?.sourceId);
  const freshness = evaluateSourceFreshness(source, options);
  const flags = new Set();
  const warnings = [];

  if (freshness.status === 'unavailable') {
    flags.add('unavailable');
    warnings.push(freshness.reason);
  }
  if (freshness.status === 'outdated') {
    flags.add('outdated');
    warnings.push(freshness.reason);
  }
  if (freshness.status === 'incomplete') {
    flags.add('incomplete');
    warnings.push(freshness.reason);
  }

  if (!incident?.etaText || String(incident.etaText).trim().length === 0) {
    flags.add('incomplete');
    warnings.push('No official restoration ETA provided for this record.');
  }

  if (incident?.conflictingClaim) {
    flags.add('conflicting');
    warnings.push(cleanText(incident.conflictingClaim, { max: 300 }));
  }

  return {
    source,
    freshness,
    safeSourceUrl: safeExternalUrl(source?.sourceUrl || ''),
    flags: Array.from(flags),
    warnings,
  };
}

/**
 * Correlates incidents sharing the same correlationKey (area corridor + event),
 * annotating cascading dependencies, involved tiers, conflicting statements,
 * and data-quality flags.
 */
export function correlateIncidents(
  incidents = SYNTHETIC_INCIDENT_CLUSTERS,
  filters = {},
  options = {}
) {
  const {
    stateId = 'ALL',
    utilityType = 'ALL',
    tier = 'ALL',
    qualityFlag = 'ALL',
    search = '',
    sources = OFFICIAL_SOURCES,
  } = filters;

  const sourceMap = buildSourceMap(sources);
  const searchLower = cleanText(search, { max: 120, multiline: false }).toLowerCase();

  // Group all incidents by correlationKey first so cross-utility relationships
  // stay visible even when filtering down to a utility or tier.
  const clusterMap = new Map();
  for (const incident of incidents) {
    const key = incident.correlationKey || incident.id;
    const assessed = assessIncidentQuality(incident, sourceMap, options);
    const enriched = {
      ...incident,
      source: assessed.source,
      safeSourceUrl: assessed.safeSourceUrl,
      freshness: assessed.freshness,
      qualityFlags: assessed.flags,
      qualityWarnings: assessed.warnings,
    };

    if (!clusterMap.has(key)) {
      clusterMap.set(key, []);
    }
    clusterMap.get(key).push(enriched);
  }

  const clusters = [];
  for (const [correlationKey, rawItems] of clusterMap.entries()) {
    const items = [...rawItems].sort(
      (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
    );

    const utilitySet = new Set(items.map((i) => i.utilityType));
    const tierSet = new Set(items.map((i) => i.tier));
    const flagSet = new Set(items.flatMap((i) => i.qualityFlags));
    const departments = Array.from(new Set(items.map((i) => i.department)));
    const hasHazard = items.some((i) => i.isHazard);
    const primaryIncident = items[0];

    // Detect cascading utility dependencies across items in the same cluster
    const cascades = [];
    for (const item of items) {
      const meta = getUtilityMeta(item.utilityType);
      if (!meta) continue;
      for (const downstreamId of meta.downstreamEffects) {
        if (utilitySet.has(downstreamId)) {
          cascades.push({
            from: item.utilityType,
            to: downstreamId,
            reason: `${meta.shortLabel} disruption can impact ${getUtilityMeta(downstreamId)?.shortLabel || downstreamId}.`,
          });
        }
      }
      if (item.secondaryUtility && utilitySet.has(item.secondaryUtility)) {
        const exists = cascades.some(
          (c) => c.from === item.utilityType && c.to === item.secondaryUtility
        );
        if (!exists) {
          cascades.push({
            from: item.utilityType,
            to: item.secondaryUtility,
            reason: `Linked field dependency reported between ${item.department} and ${getUtilityMeta(item.secondaryUtility)?.shortLabel || item.secondaryUtility}.`,
          });
        }
      }
    }

    // Detect conflicting ETA notices across departments inside the cluster
    const distinctEtas = Array.from(
      new Set(
        items
          .map((i) => cleanText(i.etaText || '', { max: 80, multiline: false }))
          .filter((eta) => eta && !/unconfirmed|pending|verify/i.test(eta))
      )
    );
    const explicitConflicts = items.filter((i) => Boolean(i.conflictingClaim));
    const hasEtaConflict = distinctEtas.length > 1 || explicitConflicts.length > 0;
    if (hasEtaConflict) {
      flagSet.add('conflicting');
    }

    const cluster = {
      correlationKey,
      stateId: primaryIncident.stateId,
      stateName: getStateProfile(primaryIncident.stateId).name,
      corridor: primaryIncident.corridor,
      causeTag: primaryIncident.causeTag,
      isMultiDepartment: departments.length > 1,
      departments,
      utilityTypes: Array.from(utilitySet),
      tiersInvolved: Array.from(tierSet),
      hasHazard,
      hasEtaConflict,
      cascades,
      qualityFlags: Array.from(flagSet),
      earliestStartedAt: primaryIncident.startedAt,
      items,
      conflictNotes: explicitConflicts.map((i) => i.conflictingClaim),
      recommendedLead: primaryIncident.department,
      recommendedLeadTier: primaryIncident.tier,
    };

    // Apply filters
    if (stateId !== 'ALL' && cluster.stateId !== stateId) continue;
    if (utilityType !== 'ALL' && !utilitySet.has(utilityType)) continue;
    if (tier !== 'ALL' && !tierSet.has(tier)) continue;
    if (qualityFlag !== 'ALL' && !flagSet.has(qualityFlag)) continue;
    if (searchLower) {
      const haystack = [
        cluster.correlationKey,
        cluster.corridor,
        cluster.stateName,
        cluster.causeTag,
        ...cluster.departments,
        ...cluster.items.map((i) => `${i.reportedStatus} ${i.notes}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) continue;
    }

    clusters.push(cluster);
  }

  return clusters.sort((a, b) => {
    if (a.hasHazard !== b.hasHazard) return a.hasHazard ? -1 : 1;
    if (a.hasEtaConflict !== b.hasEtaConflict) return a.hasEtaConflict ? -1 : 1;
    return b.items.length - a.items.length;
  });
}

/**
 * Resolves the jurisdiction-aware authority matrix grouped across
 * Central, State, District, and Local-Body tiers with inline provenance.
 */
export function resolveAuthorityMatrix({
  stateId = 'IN-DL',
  selectedUtilities = ['electricity', 'water'],
  isEmergency = false,
  sources = OFFICIAL_SOURCES,
  now = GUIDE_META.referenceDateIso,
} = {}) {
  const profile = getStateProfile(stateId);
  const utilityList = selectedUtilities.length > 0 ? selectedUtilities : ['electricity'];
  const allowedSources = sources.filter((src) => profile.sourceIds.includes(src.id));

  const tiers = JURISDICTION_TIERS.map((tierMeta) => {
    const matchedSources = allowedSources
      .filter((src) => src.tier === tierMeta.id)
      .filter(
        (src) =>
          src.utilityTypes.some((u) => utilityList.includes(u)) ||
          src.id === 'src-central-cpgrams' ||
          src.id === 'src-central-ndma' ||
          src.id === 'src-unindexed-fallback'
      )
      .map((src) => ({
        ...src,
        safeSourceUrl: safeExternalUrl(src.sourceUrl),
        freshness: evaluateSourceFreshness(src, { now }),
      }));

    return {
      ...tierMeta,
      ruleSummary: profile.tierRules[tierMeta.id] || '',
      authorities: matchedSources,
      hasDataWarnings: matchedSources.some((a) => a.freshness.status !== 'current'),
    };
  });

  const emergencyGuidance = utilityList
    .map((uId) => getUtilityMeta(uId))
    .filter(Boolean)
    .map((meta) => ({
      utilityId: meta.id,
      label: meta.label,
      emergencyNumber: meta.emergencyNumber,
      safetyNotices: meta.safetyNotices,
    }));

  const suggestedCascades = [];
  for (const uId of utilityList) {
    const meta = getUtilityMeta(uId);
    if (!meta) continue;
    for (const target of meta.downstreamEffects) {
      if (utilityList.includes(target)) {
        suggestedCascades.push({
          from: meta.shortLabel,
          to: getUtilityMeta(target)?.shortLabel || target,
          guidance: `Coordinate restoration timing: ${meta.shortLabel} often blocks ${getUtilityMeta(target)?.shortLabel || target} recovery.`,
        });
      }
    }
  }

  return {
    profile,
    isEmergency: Boolean(isEmergency),
    isUnindexed: profile.id === 'IN-UNINDEXED',
    tiers,
    emergencyGuidance,
    suggestedCascades,
    hasMultipleUtilities: utilityList.length > 1,
    allFreshnessWarnings: tiers.flatMap((t) =>
      t.authorities
        .filter((a) => a.freshness.status !== 'current')
        .map((a) => ({ authority: a.authority, status: a.freshness.status, reason: a.freshness.reason }))
    ),
  };
}

/**
 * Builds a deduplicated, prioritized document preparation checklist for the
 * selected utilities and incident characteristics.
 */
export function buildDocumentChecklist({
  selectedUtilities = ['electricity'],
  hasHazard = false,
  isMultiDepartment = false,
} = {}) {
  const utilitySet = new Set(selectedUtilities.length > 0 ? selectedUtilities : ['electricity']);
  return DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    const utilityMatch = item.utilities.some((u) => utilitySet.has(u));
    if (!utilityMatch) return false;
    if (item.category === 'hazard' && !hasHazard) return false;
    if (item.category === 'multi_department' && !isMultiDepartment && utilitySet.size < 2) {
      return item.id === 'doc-dockets';
    }
    return true;
  });
}

/**
 * Produces a plain-text, PII-redacted multi-department incident summary for
 * residents to copy or download locally before contacting official channels.
 */
export function buildRedactedIncidentSummary({
  stateId = 'IN-DL',
  selectedUtilities = ['electricity'],
  isEmergency = false,
  draft = {},
  checkedDocs = {},
  now = GUIDE_META.referenceDateIso,
} = {}) {
  const validation = validateIncidentDraft(draft);
  const matrix = resolveAuthorityMatrix({ stateId, selectedUtilities, isEmergency, now });
  const checklist = buildDocumentChecklist({
    selectedUtilities,
    hasHazard: isEmergency,
    isMultiDepartment: selectedUtilities.length > 1,
  });

  const safeCorridor = redactSensitiveText(draft.corridor || '(Not specified — enter area/ward landmark only)');
  const safeObserved = cleanText(draft.observedSince || '(Not specified)', { max: 40, multiline: false });
  const safeNotes = redactSensitiveText(draft.notes || '(No notes added)');

  const authorityLines = matrix.tiers
    .filter((t) => t.authorities.length > 0)
    .map((t) => {
      const entries = t.authorities
        .map(
          (a) =>
            `  - ${a.authority} | Helpline: ${a.helpline || 'N/A'} | Freshness: ${a.freshness.label} | Rule: ${a.ruleVersion} | URL: ${a.safeSourceUrl || 'Unavailable'}`
        )
        .join('\n');
      return `${t.label}:\n${entries}`;
    })
    .join('\n');

  const readyDocs = checklist.filter((d) => checkedDocs[d.id]).map((d) => `  [x] ${d.label}`);
  const pendingDocs = checklist.filter((d) => !checkedDocs[d.id]).map((d) => `  [ ] ${d.label}`);

  const utilityLabels = selectedUtilities
    .map((id) => getUtilityMeta(id)?.label || id)
    .join(', ');

  const summaryText = [
    'CIVIC HELP SETU — PRIVACY-SAFE MULTI-DEPARTMENT INCIDENT BRIEF',
    'NOTICE: Information & preparation aid only. Not a government complaint filing or emergency dispatch.',
    `Generated locally: ${new Date(now).toISOString().slice(0, 10)} | Rule Bundle: ${GUIDE_META.ruleBundleVersion}`,
    '',
    `Jurisdiction: ${matrix.profile.name}`,
    `Affected Utilities: ${utilityLabels || 'None selected'}`,
    `Safety Triage: ${isEmergency ? 'POTENTIAL HAZARD — Contact 112 / 1906 / 1912 / 1916 immediately' : 'Routine / Non-emergency outage'}`,
    `Corridor / Landmark (area-level): ${safeCorridor}`,
    `Observed Since: ${safeObserved}`,
    `Redacted Notes: ${safeNotes}`,
    '',
    'APPLICABLE AUTHORITIES BY TIER:',
    authorityLines,
    '',
    'DOCUMENT PREPARATION CHECKLIST:',
    ...readyDocs,
    ...pendingDocs,
    '',
    'REMINDER: Keep personal documents, bills, Aadhaar, PAN, OTPs, and exact house addresses strictly inside official government portals.',
  ].join('\n');

  return {
    text: summaryText,
    validation,
    redactedCount: validation.piiFindings.length,
  };
}

/**
 * Summarizes overall data quality & source freshness across the catalog.
 */
export function summarizeDataHealth(
  sources = OFFICIAL_SOURCES,
  incidents = SYNTHETIC_INCIDENT_CLUSTERS,
  options = {}
) {
  const sourceStats = {
    total: sources.length,
    current: 0,
    outdated: 0,
    incomplete: 0,
    unavailable: 0,
  };

  for (const src of sources) {
    const f = evaluateSourceFreshness(src, options);
    if (f.status === 'current') sourceStats.current += 1;
    else if (f.status === 'outdated') sourceStats.outdated += 1;
    else if (f.status === 'incomplete') sourceStats.incomplete += 1;
    else sourceStats.unavailable += 1;
  }

  const clusters = correlateIncidents(incidents, { sources }, options);
  const conflictingClusters = clusters.filter((c) => c.hasEtaConflict).length;
  const hazardClusters = clusters.filter((c) => c.hasHazard).length;
  const multiDepartmentClusters = clusters.filter((c) => c.isMultiDepartment).length;

  return {
    sources: sourceStats,
    clusters: {
      total: clusters.length,
      multiDepartment: multiDepartmentClusters,
      conflicting: conflictingClusters,
      hazard: hazardClusters,
    },
  };
}

/**
 * Creates a validated, privacy-checked local correction report record.
 */
export function buildCorrectionReport(draft = {}, now = new Date().toISOString()) {
  const validation = validateCorrectionDraft(draft);
  if (!validation.valid) {
    return { ok: false, validation, record: null };
  }

  const record = {
    id: `cor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceId: cleanText(draft.sourceId, { max: 80, multiline: false }),
    issueType: cleanText(draft.issueType, { max: 40, multiline: false }),
    suggestedUrl: safeExternalUrl(draft.suggestedUrl || ''),
    details: redactSensitiveText(draft.details).slice(0, 600),
    createdAt: now,
    status: 'local_draft_only',
  };

  return { ok: true, validation, record };
}
