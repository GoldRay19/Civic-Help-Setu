/**
 * @file timelineEngine.js
 * @description Pure derivation engine that assembles normalized faculty vacancy notice
 * timelines, applies search/filters/jurisdiction matching, computes health rollups,
 * builds side-by-side comparison matrices, and provides summary metrics.
 *
 * Every assembled view explicitly marks derived fields with dataLayer: 'derived'
 * and isOfficialDecision: false.
 */

import { DATA_LAYERS, STAGE_LABELS, matchesJurisdiction, sumReservationBreakdown } from './schemas.js';
import { detectContradictions, evaluateSourceHealth } from './ingestion.js';

export function buildEntityMaps({
  authorities = [],
  locations = [],
  reportingPeriods = [],
  documents = [],
}) {
  return {
    authorityMap: new Map(authorities.map((a) => [a.id, a])),
    locationMap: new Map(locations.map((l) => [l.id, l])),
    periodMap: new Map(reportingPeriods.map((rp) => [rp.id, rp])),
    documentMap: new Map(documents.map((d) => [d.id, d])),
  };
}

/**
 * Joins normalized entities into derived notice timeline records, keeping official
 * document provenance, issuer links, checksums, and historical archives intact.
 */
export function buildProgrammeTimelines({
  authorities = [],
  locations = [],
  reportingPeriods = [],
  programmes = [],
  documents = [],
  communityItems = [],
  referenceDate = '2026-12-26',
}) {
  const maps = buildEntityMaps({ authorities, locations, reportingPeriods, documents });
  const contradictions = detectContradictions({
    programmes,
    documents,
    authorities,
    locations,
    reportingPeriods,
  });

  const contradictionsByProgramme = new Map();
  for (const c of contradictions) {
    if (!contradictionsByProgramme.has(c.programmeId)) {
      contradictionsByProgramme.set(c.programmeId, []);
    }
    contradictionsByProgramme.get(c.programmeId).push(c);
  }

  const communityByProgramme = new Map();
  for (const item of communityItems) {
    if (!communityByProgramme.has(item.programmeId)) {
      communityByProgramme.set(item.programmeId, []);
    }
    communityByProgramme.get(item.programmeId).push(item);
  }

  const timelines = programmes.map((prog) => {
    const authority = maps.authorityMap.get(prog.authorityId) || null;
    const location = maps.locationMap.get(prog.locationId) || null;
    const reportingPeriod = maps.periodMap.get(prog.reportingPeriodId) || null;
    const progConflicts = contradictionsByProgramme.get(prog.id) || [];
    const progCommunity = communityByProgramme.get(prog.id) || [];

    const stages = documents
      .filter((d) => d.programmeId === prog.id)
      .map((doc) => {
        const issuer = maps.authorityMap.get(doc.issuerAuthorityId) || null;
        const stageHealth = evaluateSourceHealth(doc, {
          referenceDate,
          hasConflict: progConflicts.some((c) => c.documentIds.includes(doc.id)),
          reportingPeriod,
        });
        return {
          ...doc,
          stageLabel: STAGE_LABELS[doc.stageType] || doc.stageType,
          issuerName: issuer?.name || doc.provenance?.sourceName || 'Unknown Issuer',
          issuerShortName: issuer?.shortName || issuer?.name || 'Unknown',
          issuerPortalUrl: issuer?.officialPortalUrl || doc.provenance?.sourceUrl || '',
          health: stageHealth,
        };
      })
      .sort((a, b) => {
        const dateA = a.provenance?.publishedAt || '';
        const dateB = b.provenance?.publishedAt || '';
        return dateA.localeCompare(dateB);
      });

    const progHealth = evaluateSourceHealth(prog, {
      referenceDate,
      hasConflict: progConflicts.length > 0,
      conflictSummary: progConflicts[0]?.summary || null,
      reportingPeriod,
    });

    // Surface worst stage health when programme itself looks healthy but a linked doc has an issue.
    const HEALTH_PRIORITY = {
      missing_provenance: 5,
      conflicting: 4,
      unavailable: 3,
      stale: 2,
      review_due_soon: 1,
      healthy: 0,
    };

    let rolledUpHealth = progHealth;
    for (const s of stages) {
      if (s.provenance?.retrievalStatus === 'archived') continue;
      if ((HEALTH_PRIORITY[s.health.status] || 0) > (HEALTH_PRIORITY[rolledUpHealth.status] || 0)) {
        rolledUpHealth = {
          status: s.health.status,
          ageDays: s.health.ageDays,
          reasons: [`Linked notice ${s.documentNumber}: ${s.health.reasons[0]}`],
        };
      }
    }

    const latestActiveDoc = [...stages]
      .reverse()
      .find((s) => s.provenance?.retrievalStatus !== 'archived') || stages[stages.length - 1] || null;

    const rosterSum = sumReservationBreakdown(prog.reservationBreakdown);

    return {
      programmeId: prog.id,
      logicalSeriesId: prog.logicalSeriesId || prog.id,
      dataLayer: prog.dataLayer,
      derivedSummaryLayer: DATA_LAYERS.DERIVED,
      isOfficialDecision: false,
      title: prog.title,
      postCategory: prog.postCategory,
      department: prog.department,
      cadre: prog.cadre,
      collegeName: location?.collegeName || 'Unknown College',
      institutionCode: location?.institutionCode || 'unavailable',
      district: location?.district || 'unknown',
      state: location?.state || 'unknown',
      publicAddress: location?.publicAddress || '',
      authorityId: prog.authorityId,
      issuerName: authority?.name || prog.provenance?.sourceName || 'Unknown Authority',
      issuerShortName: authority?.shortName || authority?.name || 'Unknown',
      issuerUrl: latestActiveDoc?.provenance?.sourceUrl || prog.provenance?.sourceUrl || '',
      reportingPeriodId: prog.reportingPeriodId,
      periodLabel: reportingPeriod?.periodLabel || 'Unspecified Cycle',
      applicationOpenAt: reportingPeriod?.applicationOpenAt || null,
      originalCloseAt: reportingPeriod?.originalCloseAt || null,
      extendedCloseAt: reportingPeriod?.extendedCloseAt || null,
      applicationCloseAt: reportingPeriod?.applicationCloseAt || null,
      examDate: reportingPeriod?.examDate || null,
      resultPublishedAt: reportingPeriod?.resultPublishedAt || null,
      cycleStatus: reportingPeriod?.cycleStatus || 'unavailable',
      sanctionedPosts: prog.sanctionedPosts ?? null,
      vacantPostsReported: prog.vacantPostsReported ?? null,
      aggregateSelectedCount: prog.aggregateSelectedCount ?? null,
      reservationBreakdown: prog.reservationBreakdown || null,
      reservationRosterTotal: rosterSum,
      currentStage: prog.currentStage,
      currentStageLabel: STAGE_LABELS[prog.currentStage] || prog.currentStage,
      stages,
      stageCount: stages.length,
      archivedHistory: Array.isArray(prog.archivedHistory) ? prog.archivedHistory : [],
      archivedVersionCount: Array.isArray(prog.archivedHistory) ? prog.archivedHistory.length : 0,
      latestDocumentVersion: prog.provenance?.documentVersion || '1.0.0',
      lastVerifiedDate: prog.provenance?.reviewedAt || '',
      retrievedAt: prog.provenance?.retrievedAt || '',
      latestChecksumSha256: latestActiveDoc?.provenance?.checksumSha256 || prog.provenance?.checksumSha256 || null,
      latestChecksumStatus: latestActiveDoc?.provenance?.checksumStatus || prog.provenance?.checksumStatus || 'unavailable',
      healthStatus: rolledUpHealth.status,
      healthReasons: rolledUpHealth.reasons,
      programmeHealth: progHealth,
      hasConflict: progConflicts.length > 0,
      conflicts: progConflicts,
      communityItems: progCommunity,
      rawProgramme: prog,
      location,
      authority,
      reportingPeriod,
    };
  });

  return { timelines, contradictions };
}

/**
 * Filters timelines by search query, jurisdiction (state/district/authority),
 * post category, cycle status, health status, and conflict toggle.
 */
export function filterTimelines(
  timelines = [],
  filters = {},
  authorityMap = new Map(),
  locationMap = new Map()
) {
  const query = (filters.query || '').trim().toLowerCase();
  const state = (filters.state || '').trim();
  const district = (filters.district || '').trim();
  const postCategory = (filters.postCategory || '').trim();
  const cycleStatus = (filters.cycleStatus || '').trim();
  const healthStatus = (filters.healthStatus || '').trim();
  const authorityId = (filters.authorityId || '').trim();
  const onlyConflicts = Boolean(filters.onlyConflicts);

  return timelines.filter((tl) => {
    if (state || district || authorityId) {
      const j = matchesJurisdiction(tl.rawProgramme, { state, district, authorityId }, authorityMap, locationMap);
      if (!j.matches) return false;
    }

    if (postCategory && tl.postCategory !== postCategory) return false;
    if (cycleStatus && tl.cycleStatus !== cycleStatus) return false;
    if (healthStatus && tl.healthStatus !== healthStatus) return false;
    if (onlyConflicts && !tl.hasConflict) return false;

    if (query) {
      const haystack = [
        tl.title,
        tl.collegeName,
        tl.institutionCode,
        tl.district,
        tl.state,
        tl.postCategory,
        tl.department,
        tl.issuerName,
        tl.periodLabel,
        ...tl.stages.map((s) => `${s.documentNumber} ${s.title} ${s.summary || ''}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Extracts distinct filter facet values from assembled timelines.
 */
export function getFilterFacets(timelines = []) {
  const states = new Set();
  const districts = new Set();
  const postCategories = new Set();
  const cycleStatuses = new Set();
  const healthStatuses = new Set();
  const authorities = new Map();

  for (const tl of timelines) {
    if (tl.state && tl.state !== 'unknown') states.add(tl.state);
    if (tl.district && tl.district !== 'unknown') districts.add(tl.district);
    if (tl.postCategory) postCategories.add(tl.postCategory);
    if (tl.cycleStatus) cycleStatuses.add(tl.cycleStatus);
    if (tl.healthStatus) healthStatuses.add(tl.healthStatus);
    if (tl.authorityId && tl.issuerName) {
      authorities.set(tl.authorityId, tl.issuerName);
    }
  }

  return {
    states: Array.from(states).sort(),
    districts: Array.from(districts).sort(),
    postCategories: Array.from(postCategories).sort(),
    cycleStatuses: Array.from(cycleStatuses).sort(),
    healthStatuses: Array.from(healthStatuses).sort(),
    authorities: Array.from(authorities.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/**
 * Computes derived KPI metrics (explicitly non-official summaries).
 */
export function computeSummaryMetrics(timelines = [], contradictions = [], communityItems = []) {
  const totalProgrammes = timelines.length;
  const totalReportedVacancies = timelines.reduce(
    (sum, t) => sum + (Number.isInteger(t.vacantPostsReported) ? t.vacantPostsReported : 0),
    0
  );
  const totalStages = timelines.reduce((sum, t) => sum + t.stageCount, 0);
  const healthyCount = timelines.filter((t) => t.healthStatus === 'healthy').length;
  const attentionCount = timelines.filter((t) => t.healthStatus !== 'healthy').length;
  const conflictCount = contradictions.length;
  const archivedCount = timelines.reduce((sum, t) => sum + t.archivedVersionCount, 0);
  const pendingCommunityCount = communityItems.filter(
    (item) => item.status === 'pending_review' || item.status === 'under_review'
  ).length;
  const verifiedChecksums = timelines.filter((t) => t.latestChecksumStatus === 'verified').length;

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialDecision: false,
    totalProgrammes,
    totalReportedVacancies,
    totalStages,
    healthyCount,
    attentionCount,
    conflictCount,
    archivedCount,
    pendingCommunityCount,
    verifiedChecksums,
  };
}
